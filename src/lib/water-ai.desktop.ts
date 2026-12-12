import { z } from "zod";
import { sanitizeParams, type WaterParams } from "./water-params";

const InputSchema = z.object({ prompt: z.string().trim().min(2).max(500) });

export async function generateWaterParams(input: {
  data: { prompt: string };
}): Promise<WaterParams> {
  const { prompt } = InputSchema.parse(input.data);
  const apiUrl = import.meta.env["VITE_STILLWATER_AI_API_URL"];

  if (!apiUrl) {
    throw new Error(
      "Chưa cấu hình máy chủ AI (VITE_STILLWATER_AI_API_URL). Bạn có thể chọn Bối cảnh hoặc chỉnh Physics thủ công.",
    );
  }

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    throw new Error(`Máy chủ AI phản hồi lỗi (${response.status}). Vui lòng thử lại sau.`);
  }

  const payload = (await response.json()) as Record<string, unknown>;
  return sanitizeParams(payload);
}
