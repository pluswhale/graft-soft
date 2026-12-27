import "server-only";

type Limit = { windowMs: number; max: number };

export class SlidingWindow {
  private hits = new Map<string, number[]>();
  private readonly longest: number;

  constructor(
    private readonly limits: Limit[],
    private readonly maxKeys = 5_000,
  ) {
    this.longest = Math.max(...limits.map((limit) => limit.windowMs));
  }

  take(key: string): number {
    const now = Date.now();
    const recent = (this.hits.get(key) ?? []).filter((time) => now - time < this.longest);
    let waitMs = 0;
    for (const { windowMs, max } of this.limits) {
      const inside = recent.filter((time) => now - time < windowMs);
      if (inside.length >= max) waitMs = Math.max(waitMs, windowMs - (now - inside[inside.length - max]));
    }
    if (waitMs === 0) recent.push(now);
    this.hits.delete(key);
    this.hits.set(key, recent);
    if (this.hits.size > this.maxKeys) this.hits.delete(this.hits.keys().next().value!);
    return Math.ceil(waitMs / 1000);
  }
}
