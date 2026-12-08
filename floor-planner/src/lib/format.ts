export const fmtMs = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`);

export const fmtCost = (credits: number) =>
  credits === 0 ? "0 cr" : credits < 0.0001 ? "<0.0001 cr" : `${credits.toFixed(4)} cr`;

export const fmtTokens = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

export const fmtBytes = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export const fmtScore = (n: number | null, digits = 3) => (n === null ? "—" : n.toFixed(digits));
