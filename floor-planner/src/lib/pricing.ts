const PRICES: Record<string, { input: number; output: number }> = {
  "glm-5.2": { input: 1.4, output: 4.4 },
  "glm-5.3-flash": { input: 0.15, output: 0.5 },
  "deepseek-v4-flash": { input: 0.045, output: 0.14 },
  "qwen3.5-397b": { input: 0.55, output: 3.5 },
  "qwen3.8-27b": { input: 0.039, output: 1.25 },
  "gemma-4-31b-it": { input: 0.09, output: 0.34 },
};

export function estimateCredits(model: string, input: number, output: number): number {
  const p = PRICES[model];
  return p ? (input * p.input + output * p.output) / 1_000_000 : 0;
}
