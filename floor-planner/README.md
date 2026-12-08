# AI Floor Planner — concept demo by Graftsoft

Edit an apartment floor plan by text: "merge the kitchen with the living room", "make the bedroom 1 m wider using the hallway", "furnish the living room for a family of four". The 2D plan and the 3D view animate to the new state, areas are recalculated, and requests that break the rules are refused with a reason and an alternative.

The point of the demo: **the model never draws.** It calls typed operations on a plan model. Code computes the geometry, and a validator checks every change before it is applied.

It is a marketing showcase, not a product. There is no database, no login and no external service except the LLM API.

## Architecture

```
Browser                                                         Server (Next.js route handlers)
─────────────────────────────────────────────────               ───────────────────────────────
Plan (typed JSON) ── IndexedDB (Dexie): history, chat, traces
   │
   ├─ 2D: SVG, pan/zoom, tweened transitions, drag walls/furniture
   ├─ 3D: React Three Fiber, walls extruded from the same model
   │
Agent loop ── POST /api/chat {input, plan, toolChoice} ───────► system prompt + plan summary
   │            ▲  NDJSON: tool calls, text, retries, usage       + tool schemas (server-owned)
   │            └──────────────────────────────────────────────  queue + token bucket + retries
   │                                                              │
   ├─ executeTool(plan, name, args)     (runs in the browser)     ▼
   │     ops: move_wall, merge_rooms, split_room, ...         Adaption Labs API /responses
   │     └─ validate(next, prev) → ok | violations[]          (glm-5.2, function tools,
   └─ result goes back to the model as function_call_output     reasoning effort "none")

Evals: golden set → same agent loop → assertions on the resulting plan → /api/judge (refusals only)
```

Key points:

- **The plan is the source of truth.** Rooms are rectilinear polygons on a 10 cm grid. Walls are derived from room boundaries: every boundary between two rooms (or a room and the outside) becomes a wall edge between two vertices, with a stable id such as `w-bedroom-hallway`. Load-bearing lines are stored separately and mark the walls they cover. Openings sit on walls; furniture items have a type from a small catalog, a position and a rotation.
- **Geometry is code, not model output.** Operations work on a raster of the plan (10 cm cells): moving a wall moves a strip of cells from one room to another, merging re-labels cells, splitting cuts along a line. Room polygons are traced back from the cells. This keeps every operation exact and simple, and makes overlaps and gaps impossible.
- **One validator for the agent and for manual edits.** Load-bearing and exterior walls cannot move or disappear; minimum area and width per room type (bedroom ≥ 8 m² and 220 cm, kitchen ≥ 5 m², hallway ≥ 100 cm wide, …); doors and windows must sit on a straight wall of the right kind with the right width; every room must be reachable from the entrance through doors; furniture must stay inside its room, off the walls, not overlap, and keep door zones clear. A violation comes back as a structured error (`code`, `message`, `hint`).
- **The API key never reaches the browser.** The server owns the system prompt and the tool schemas, validates the plan and the message history, and limits request size. The tools run in the browser on a plan the server never stores.
- **After a rejection the turn ends.** When any tool call is rejected, the next LLM call is sent with `tool_choice: "none"` and a short system note. The model must explain the reason and propose an alternative; it cannot quietly apply a smaller change or delete furniture to make the request pass. Rejected wall moves and resizes search for the largest distance that still passes and put it in the error hint, so the proposed alternative is computed by code, not guessed. The first call of every request uses `tool_choice: "required"`, so even an obviously invalid request goes through the validator, and the refusal is visible in the steps and the trace.

## Run locally

```bash
pnpm install
cp .env.example .env.local   # set ADAPTION_API_KEY
pnpm dev
```

## Deploy

Vercel project `graftsoft-floor-planner`, production at `https://planner.graftsoft.com`. The project is not connected to Git, so pushes to the site repo do not build it. Deploy from this folder:

```bash
vercel deploy --prod
```

`ADAPTION_API_KEY` is a sensitive environment variable in the Vercel project (Production only). `.vercelignore` keeps `.env*` files out of the upload. DNS: `planner` is a CNAME at the domain registrar pointing to the value Vercel shows in the project's domain settings.

## Environment variables

| Name | Default | Purpose |
| --- | --- | --- |
| `ADAPTION_API_KEY` | — | Required. Server only. |
| `ADAPTION_BASE_URL` | `https://api.prod.adaptionlabs.ai/api/v1` | API base URL |
| `CHAT_MODEL` | `glm-5.2` | Planner model, called through `/responses` with function tools and `reasoning.effort: "none"` |
| `JUDGE_MODEL` | `deepseek-v4-flash` | LLM-as-judge for refusals (a different model family) |
| `ADAPTION_RPM` | `40` | Token bucket size per minute. The key limit is 50 |
| `ADAPTION_CONCURRENCY` | `2` | Parallel upstream requests per server instance |
| `ADAPTION_TIMEOUT_MS` | `45000` | Upstream request timeout |
| `ADAPTION_MAX_RETRIES` | `4` | Retries on 429 / 5xx |
| `ADAPTION_MAX_RETRY_WAIT_MS` | `65000` | Total wait budget before showing "Demo is at capacity" |
| `IP_LIMIT_PER_MINUTE` | `30` | Best-effort, in-memory limit per client IP |

## Rate limits: how a visitor never sees a 429

The server layer is the same as in the AI Knowledge Assistant demo.

| Layer | What it does |
| --- | --- |
| Fewer calls | Tools run in the browser. Independent tool calls go in one model turn (furnishing a room is usually 2 LLM calls in total). The judge runs only for refusal cases in evals. |
| Server queue | Concurrency limit + token bucket sized by `ADAPTION_RPM`. When upstream returns 429, the bucket is blocked until `Retry-After`, so queued requests wait instead of failing. |
| Retries | 429 and 5xx are retried with exponential backoff and jitter, never shorter than `Retry-After` (or `x-ratelimit-reset`). |
| Streaming status | While a request waits, the server streams a `retry` event. The chat shows "Busy, retrying in Ns…" and the trace shows a "Rate limited" step. |
| Client | Send is disabled while a request runs, 400 ms debounce, a 4 s minimum interval with a "Cooling down" timer, 30 messages per session. |
| Evals | Strictly one command at a time, paced to 80% of the lower of `ADAPTION_RPM` and `IP_LIMIT_PER_MINUTE`. A "too many requests" answer pauses for `Retry-After` and retries the command. Stop button. |
| Last resort | If the wait budget runs out: "Demo is at capacity, try again in a minute" banner. Evals then show the saved reference run. |

Checked on 2026-12-08 on the production deployment: 35 parallel chat requests from one machine all finished with a tool call; 20 of them streamed a "queued/retrying" notice first, the slowest took 30 s, and none returned a 429.

Limitation: the token bucket is in memory, per server instance. On Vercel several instances can run at once and do not share the bucket; the retries cover that case.

## Evals

The golden set (`src/content/golden-set.json`) has 15 commands on the sample plan: 9 that should change the plan and 6 that should be refused (two load-bearing walls, a hallway that would get too narrow, furniture and a door in the way, a room that would lose its only door, and an off-topic question). Some commands start from a prepared state (for example, the kitchen and the living room already merged).

| Metric | How it is scored |
| --- | --- |
| Success rate | All deterministic assertions pass on the resulting plan (room types, widths ± 10 cm, area changes, furniture added, opening widths, "no load-bearing wall changed", "plan unchanged", expected validator code), plus the judge for refusals. |
| Valid plans | The final plan passes the validator against the starting plan. |
| Correct refusals | Refusal cases that pass: plan unchanged, the expected validator code, and the judge confirms the answer explains the reason and offers an alternative. |
| Steps per request | Tool calls per command, average. |
| Latency, cost | From the trace; cost is in Adaption credits (`cr`), as reported by `/responses`. |

Reference run (`public/evals/reference-run.json`, 2026-12-08, `glm-5.2` + `deepseek-v4-flash` judge): 15/15 commands pass, 15/15 valid plans, 6/6 correct refusals, 1.5 tool calls per command, average latency 2.3 s (p95 4.4 s), 31 LLM calls + 6 judge calls, 0.041 credits for the whole run, 84 s wall time.

How we got there (same day, same set): the first run passed 12/15. The model sometimes applied its own "alternative" after a rejection (moved a wall 120 cm instead of 150 cm, or deleted a wardrobe to make room), and `split_room` failed when the requested cut landed on a door. Fixes: the turn ends after a rejection (`tool_choice: "none"`), rejected wall moves and resizes return the largest distance that passes, and `split_room` moves the cut to the nearest valid position. The next runs passed 13/15 and then 15/15. One more fix after that: the system prompt now describes the plan at the start of the request (later rounds used to send the already changed plan, and the model sometimes said "the rooms were already merged"); the saved run is from after this fix. Results vary from run to run because the model is not deterministic.

`pnpm exec tsx scripts/run-evals.ts [--save]` runs the same golden set from Node against a running dev server (`EVAL_BASE_URL`, default `http://localhost:3100`). The set is small and written by the same team as the validator, so the numbers show that the pipeline works, not how it would do on real users' requests.

`pnpm test:geometry` checks the plan engine without the LLM (merges, wall moves, refusals, splits, furniture placement).

## Scripts

- `pnpm probe [--runs N]` checks tool calling with the real tool schema: one single call, one streaming call, and the four demo scenarios through a minimal agent loop (`PROBE_MODELS` to compare models).
- `pnpm test:geometry` — plan engine checks.
- `scripts/run-evals.ts` — golden set from Node; `--save` writes the reference run.

## Adaption API check (2026-12-08, `pnpm probe`)

Same key and base URL as the first demo (rate limit 50 requests per minute, `Retry-After` on 429, `usage.cost` on `/responses`; see the knowledge-assistant README for the full check).

| Check | Result |
| --- | --- |
| Single call, 12 function tools, JSON schemas | `glm-5.2` returns the right call (`merge_rooms {room_a: living, room_b: kitchen}`) in 1.3–1.7 s, ~3k input tokens |
| Several calls in one response (streaming) | "Furnish the living room for four" returns 5 `function_call` items in one response |
| Multi-step loop, 4 demo scenarios × 2 runs | 8/8. Merge and wall move: 2 LLM calls, ~2 s. Furnishing: 2–3 LLM calls, 3–5 s |
| Load-bearing refusal | Without `tool_choice: "required"` the model refused on its own (it reads "load-bearing" in the plan summary), so the validator never ran. With `required` on the first call, the refusal comes from the validator: 2/2 |
| `tool_choice` | `"required"`, `"auto"` and `"none"` all work on `/responses` |

## Decisions and deviations from the spec

- **`move_wall(wall_id, toward_room_id, distance_cm)` instead of `move_wall(wallId, offsetCm)`.** A signed offset needs the model to know the axis direction; naming the room that shrinks is unambiguous and the probe got it right every time. `resize_room` takes `north/south/east/west` and a signed delta.
- **Extra tools:** `resize_opening` (widen a door) and an optional `room_type` in `rename_room`. `split_room` adds a door automatically and, if the requested cut position breaks a rule (for example it lands on a door), moves the cut up to 15% to the nearest valid position and says so. `orientation: auto` cuts across the longer side.
- **Walls are derived, not stored.** The stored model is rooms + load-bearing lines + openings + furniture; walls and vertices are computed from it on every change (and shown in the trace and the plan summary). This makes "walls shared by adjacent rooms" true by construction.
- **Net area** is the polygon area minus half of each wall's thickness along the room's boundary (corners are ignored, the error is below 0.1 m²).
- **Furniture placement is a scored search,** not the model's choice: candidates along walls and on a grid, hard rules from the validator, soft scores (TV faces the sofa, coffee table in front of it, armchairs at its sides, dining table near the kitchen counter).
- **Widening an existing door in a load-bearing wall is allowed;** cutting a new opening in one is not (it would need a structural engineer).
- **Undo/redo** keeps full plan snapshots in IndexedDB. A plan is a few kilobytes, so diffs are not worth the complexity.
- **Animations:** 2D tweens walls, rooms (when the vertex count matches, otherwise a cross-fade), openings, furniture and area numbers; 3D walls and furniture are damped toward their targets every frame without React re-renders. `prefers-reduced-motion` turns both off.
- **No Vercel AI SDK,** as in the first demo: a small client over `/responses` is enough.
