import "server-only";

const num = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export const config = {
  baseUrl: process.env.ADAPTION_BASE_URL || "https://api.prod.adaptionlabs.ai/api/v1",
  apiKey: process.env.ADAPTION_API_KEY ?? "",
  chatModel: process.env.CHAT_MODEL || "glm-5.2",
  judgeModel: process.env.JUDGE_MODEL || "deepseek-v4-flash",
  rpm: num(process.env.ADAPTION_RPM, 40),
  concurrency: num(process.env.ADAPTION_CONCURRENCY, 2),
  timeoutMs: num(process.env.ADAPTION_TIMEOUT_MS, 45_000),
  maxRetries: num(process.env.ADAPTION_MAX_RETRIES, 4),
  maxRetryWaitMs: num(process.env.ADAPTION_MAX_RETRY_WAIT_MS, 65_000),
  ipLimitPerMinute: num(process.env.IP_LIMIT_PER_MINUTE, 30),
};
