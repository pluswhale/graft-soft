import { env, type ProgressInfo } from "@huggingface/transformers";
import { embed, loadEmbedder, loadReranker, rerank } from "@/lib/ml/models";
import type { MlRequest, MlResponse } from "@/lib/ml/protocol";

env.allowLocalModels = false;

const post = (message: MlResponse) => self.postMessage(message);

function progressFor(model: "embedder" | "reranker") {
  return (info: ProgressInfo) => {
    if (info.status === "progress_total") post({ type: "progress", model, progress: info.progress / 100 });
    if (info.status === "ready") post({ type: "progress", model, progress: 1 });
  };
}

self.onmessage = async (event: MessageEvent<MlRequest>) => {
  const request = event.data;
  try {
    switch (request.type) {
      case "load":
        await Promise.all([loadEmbedder(progressFor("embedder")), loadReranker(progressFor("reranker"))]);
        post({ type: "result", id: request.id, value: null });
        break;
      case "embed": {
        const vectors = await embed(request.texts, request.kind);
        post({ type: "result", id: request.id, value: vectors });
        break;
      }
      case "rerank":
        post({ type: "result", id: request.id, value: await rerank(request.query, request.passages) });
        break;
    }
  } catch (error) {
    post({ type: "error", id: request.id, message: error instanceof Error ? error.message : String(error) });
  }
};
