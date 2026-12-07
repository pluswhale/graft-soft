import "server-only";
import { config } from "./config";
import { IpWindow, Semaphore, TokenBucket } from "./limiter";

const bucket = new TokenBucket(config.rpm);
const semaphore = new Semaphore(config.concurrency);
export const ipWindow = new IpWindow(config.ipLimitPerMinute);

export class CapacityError extends Error {
  constructor(public readonly retryAfterSec: number) {
    super("Demo is at capacity");
  }
}

export class UpstreamError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export interface CallStats {
  retries: number;
  retryWaitMs: number;
  queueMs: number;
}

export interface CallOptions {
  signal?: AbortSignal;
  /** Called before each wait caused by a rate limit or a transient upstream error. */
  onRetry?: (info: { attempt: number; waitMs: number; reason: string }) => void;
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (ms <= 0) return resolve();
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });

function retryAfterMs(res: Response): number | null {
  const header = res.headers.get("retry-after");
  if (header) {
    const sec = Number(header);
    if (Number.isFinite(sec)) return sec * 1000;
    const date = Date.parse(header);
    if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  }
  const reset = Number(res.headers.get("x-ratelimit-reset"));
  if (res.status === 429 && Number.isFinite(reset) && reset > 0) return Math.max(0, reset * 1000 - Date.now());
  return null;
}

const backoff = (attempt: number) => Math.min(30_000, 1000 * 2 ** attempt) * (0.75 + Math.random() * 0.5);

/**
 * POSTs to the Adaption API through one shared queue: a concurrency limit, a token bucket
 * sized by ADAPTION_RPM, and retries on 429/5xx that honor Retry-After.
 * Returns an ok Response; the caller must call `release()` when it has read the body.
 */
export async function adaptionPost(
  path: string,
  body: unknown,
  options: CallOptions = {},
): Promise<{ res: Response; stats: CallStats; release: () => void }> {
  const stats: CallStats = { retries: 0, retryWaitMs: 0, queueMs: 0 };
  let waitedForLimits = 0;

  for (let attempt = 0; ; attempt++) {
    const queueStart = Date.now();
    const release = await semaphore.acquire();
    const wait = bucket.reserve();
    try {
      await sleep(wait, options.signal);
    } catch (error) {
      release();
      throw error;
    }
    stats.queueMs += Date.now() - queueStart;

    let res: Response;
    try {
      res = await fetch(`${config.baseUrl}${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(config.timeoutMs)]) : AbortSignal.timeout(config.timeoutMs),
      });
    } catch (error) {
      release();
      if (options.signal?.aborted) throw error;
      res = new Response(null, { status: 504 });
    }

    if (res.ok) return { res, stats, release };
    release();

    const retryable = res.status === 429 || res.status >= 500;
    const detail = await res.text().catch(() => "");
    if (!retryable) throw new UpstreamError(res.status, parseError(detail) ?? `Upstream error ${res.status}`);

    const hinted = retryAfterMs(res);
    const waitMs = Math.max(hinted ?? 0, backoff(attempt)) + Math.random() * 400;
    if (res.status === 429) bucket.block(Date.now() + waitMs);
    if (attempt >= config.maxRetries || waitedForLimits + waitMs > config.maxRetryWaitMs) {
      if (res.status === 429) throw new CapacityError(Math.ceil(waitMs / 1000));
      throw new UpstreamError(res.status, "The model provider is not responding. Please try again.");
    }
    options.onRetry?.({ attempt: attempt + 1, waitMs, reason: res.status === 429 ? "rate_limit" : `upstream_${res.status}` });
    stats.retries++;
    stats.retryWaitMs += waitMs;
    waitedForLimits += waitMs;
    await sleep(waitMs, options.signal);
  }
}

function parseError(text: string): string | null {
  try {
    const json = JSON.parse(text) as { error?: { message?: string } };
    return json.error?.message ?? null;
  } catch {
    return null;
  }
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}
