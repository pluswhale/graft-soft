import "server-only";

export class TokenBucket {
  private tokens: number;
  private last = Date.now();
  private blockedUntil = 0;

  constructor(private readonly perMinute: number) {
    this.tokens = perMinute;
  }

  private refill() {
    const now = Date.now();
    this.tokens = Math.min(this.perMinute, this.tokens + ((now - this.last) / 60_000) * this.perMinute);
    this.last = now;
  }

  /** Reserves one token and returns how long the caller must wait before using it. */
  reserve(): number {
    this.refill();
    this.tokens -= 1;
    const deficitWait = this.tokens >= 0 ? 0 : (-this.tokens / this.perMinute) * 60_000;
    return Math.max(deficitWait, this.blockedUntil - Date.now(), 0);
  }

  /** Upstream said we are over the limit: nobody calls before `until`. */
  block(until: number) {
    this.blockedUntil = Math.max(this.blockedUntil, until);
    this.tokens = Math.min(this.tokens, 0);
  }
}

export class Semaphore {
  private active = 0;
  private queue: (() => void)[] = [];

  constructor(private readonly limit: number) {}

  async acquire(): Promise<() => void> {
    if (this.active >= this.limit) await new Promise<void>((resolve) => this.queue.push(resolve));
    this.active++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.active--;
      this.queue.shift()?.();
    };
  }
}

export class IpWindow {
  private hits = new Map<string, number[]>();

  constructor(private readonly perMinute: number) {}

  /** Returns seconds to wait, or 0 if the request is allowed. */
  check(ip: string): number {
    const now = Date.now();
    const recent = (this.hits.get(ip) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= this.perMinute) {
      this.hits.set(ip, recent);
      return Math.ceil((60_000 - (now - recent[0])) / 1000);
    }
    recent.push(now);
    this.hits.set(ip, recent);
    if (this.hits.size > 5_000) this.hits.delete(this.hits.keys().next().value!);
    return 0;
  }
}
