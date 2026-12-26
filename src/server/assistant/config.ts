import "server-only";

export const config = {
  baseUrl: process.env.ADAPTION_BASE_URL || "https://api.prod.adaptionlabs.ai/api/v1",
  apiKey: process.env.ADAPTION_API_KEY ?? "",
  model: process.env.ASSISTANT_MODEL || "glm-5.2",
  requestsPerMinute: 25,
  visitorPerMinute: 8,
  visitorPerHour: 40,
  timeoutMs: 45_000,
  maxRetryWaitMs: 5_000,
  maxOutputTokens: 700,
};

export const assistantEnabled = Boolean(config.apiKey);
