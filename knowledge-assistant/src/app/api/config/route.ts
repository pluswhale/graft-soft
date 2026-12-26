import type { AppConfig } from "@/lib/chat-protocol";
import { config } from "@/server/config";

export function GET() {
  const body: AppConfig = {
    chatModel: config.chatModel,
    judgeModel: config.judgeModel,
    rpm: config.rpm,
    webSearch: false,
    codeExecution: true,
  };
  return Response.json(body);
}
