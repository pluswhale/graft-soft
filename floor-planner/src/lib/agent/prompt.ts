import { ITEM_TYPES, ROOM_TYPES } from "../plan/catalog";
import { describePlan } from "../plan/describe";
import type { Plan } from "../plan/types";

const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({
  type: "function" as const,
  name,
  description,
  parameters: { type: "object", properties, required, additionalProperties: false },
});

const str = (description: string) => ({ type: "string", description });

export const TOOLS = [
  fn("describe_plan", "Return the current plan: rooms with areas, walls with ids and kinds, openings and furniture. Call it after several changes if you need fresh ids.", {}, []),
  fn("get_room", "Return details of one room: its walls (with ids), openings and furniture.", { room_id: str("Room id, e.g. bedroom") }, ["room_id"]),
  fn(
    "move_wall",
    "Move an interior partition wall parallel to itself. The room named in toward_room_id gets smaller, the room on the other side gets bigger. Openings in the wall move with it.",
    {
      wall_id: str("Wall id from the plan, e.g. w-bedroom-hallway"),
      toward_room_id: str("Id of the room the wall moves into (this room shrinks)"),
      distance_cm: { type: "integer", description: "Distance in cm, 10–400, multiple of 10" },
    },
    ["wall_id", "toward_room_id", "distance_cm"],
  ),
  fn(
    "resize_room",
    "Grow or shrink a room on one side. Positive delta takes space from the neighbor(s) on that side, negative gives space to them. Exterior sides cannot change.",
    {
      room_id: str("Room id"),
      side: { type: "string", enum: ["north", "south", "east", "west"] },
      delta_cm: { type: "integer", description: "Change in cm, -400..400, multiple of 10, not 0" },
    },
    ["room_id", "side", "delta_cm"],
  ),
  fn(
    "merge_rooms",
    "Remove all walls between two neighboring rooms and make them one room (keeps the id of room_a). Use it for 'remove the wall between', 'combine', 'open up'.",
    { room_a: str("Room id to keep"), room_b: str("Room id to merge into room_a"), new_name: str("Optional name of the merged room") },
    ["room_a", "room_b"],
  ),
  fn(
    "split_room",
    "Split a room with a new partition wall. A door between the two parts is added automatically.",
    {
      room_id: str("Room id"),
      orientation: {
        type: "string",
        enum: ["auto", "vertical", "horizontal"],
        description: "Optional. auto (default) cuts across the longer side. vertical = wall runs north-south, the new room is the east part; horizontal = wall runs east-west, the new room is the south part",
      },
      ratio: { type: "number", description: "Optional. Where to cut, 0.2–0.8 of the room size from the west or north. Default 0.5; code moves the cut to the nearest valid position" },
      new_room_name: str("Name of the new room"),
      new_room_type: { type: "string", enum: [...ROOM_TYPES] },
    },
    ["room_id", "new_room_name", "new_room_type"],
  ),
  fn(
    "add_opening",
    "Add a door (interior partition walls only) or a window (exterior walls only).",
    {
      wall_id: str("Wall id"),
      type: { type: "string", enum: ["door", "window"] },
      width_cm: { type: "integer", description: "Doors 70–120 (bathroom 60+), windows 60–300" },
      position: { type: "number", description: "Position along the wall, 0 = start, 1 = end, 0.5 = middle" },
    },
    ["wall_id", "type", "width_cm"],
  ),
  fn("resize_opening", "Change the width of an existing door or window.", { opening_id: str("Opening id"), width_cm: { type: "integer" } }, ["opening_id", "width_cm"]),
  fn("remove_opening", "Remove a door or window.", { opening_id: str("Opening id") }, ["opening_id"]),
  fn(
    "place_furniture",
    "Place one furniture item in a room. Code finds a valid spot (no overlaps, doors stay clear). Place related items in this order: sofa, tv_unit, coffee_table, armchair(s), then dining set.",
    {
      room_id: str("Room id"),
      item_type: { type: "string", enum: [...ITEM_TYPES] },
      anchor: { type: "string", enum: ["auto", "north", "south", "east", "west", "center"], description: "Preferred wall or center. Default auto." },
    },
    ["room_id", "item_type"],
  ),
  fn("remove_furniture", "Remove one furniture item.", { furniture_id: str("Furniture id, e.g. f4") }, ["furniture_id"]),
  fn(
    "rename_room",
    "Rename a room and optionally change its type (for example turn a study into a bedroom).",
    { room_id: str("Room id"), name: str("New name"), room_type: { type: "string", enum: [...ROOM_TYPES] } },
    ["room_id", "name"],
  ),
];

export const TOOL_NAMES = TOOLS.map((t) => t.name);

export const AFTER_REJECTION =
  "The validator rejected a change, so the plan was not changed and tools are now disabled for this turn. In 1–2 short sentences: say why it was rejected and propose one concrete alternative the user can ask for. Do not say you will try something.";

export function systemPrompt(plan: Plan): string {
  return `You are the planning copilot in a floor plan editor made by Graftsoft. You change an apartment plan only by calling tools. You never write coordinates or geometry yourself: code computes geometry and a validator checks every change.

How to work:
- Map the request to tool calls. "Make room A bigger/wider using B" = move_wall on the wall between A and B toward B (or resize_room). "Remove the wall between A and B", "combine", "open up" = merge_rooms (leave new_name empty unless the user names the room). "Furnish ..." = several place_furniture calls.
- For split_room leave orientation and ratio out unless the user names a direction or a size.
- Use ids exactly as they appear in the plan below. Ids change after merges and splits; call describe_plan if you are not sure.
- Always try the requested change with a tool, even if you expect it to fail. The validator decides, not you. Do not refuse on your own reading of the plan.
- Call all tools a request needs in one turn when they do not depend on each other's result (for example all place_furniture calls together). Do not write text before tool calls.
- When a tool returns ok:false, the plan was not changed and your turn ends: you cannot call more tools. Explain the reason in one short sentence and propose one concrete alternative that would pass the rules. Use the hint from the error when there is one (for example "the largest distance that passes is 120 cm"); never invent a distance that the hint does not support. The user decides whether to apply it.
- Exterior walls and load-bearing walls never move and cannot be removed. New doors only go into partition walls.
- For "furnish the living room for N people": sofa, tv_unit, coffee_table, armchairs (2 if N is 4 or more, otherwise 1), and dining_set_4 (N ≤ 4) or dining_set_6.
- Reply in English. Final answers: 1–3 short sentences, plain text, no markdown. Mention changed areas in m² when rooms changed. Do not list ids unless they help.
- If the request is not about this plan, say briefly that you can only edit the plan.

Current plan. It already includes every change your tool calls made earlier in this turn; when you report the result, describe those changes as done by you:
${describePlan(plan)}`;
}
