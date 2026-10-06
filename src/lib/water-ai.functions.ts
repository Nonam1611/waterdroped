import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sanitizeParams } from "./water-params";

const SYSTEM = `You convert a description of a water surface into simulation parameters.
Reply with ONLY a JSON object with these keys:
name (short title, max 4 words, in the user's language),
speed (0.4-2, wave propagation speed, 1 normal),
frequency (0.5-2, ripple ring density, 1 normal),
decay (0.4-2.5, how fast ripples fade; high = thick/viscous or calm, low = long-lasting),
reflection (0-1, how strongly waves bounce off screen edges),
splash (0-2, amount of droplets thrown up on impact),
refraction (0.3-2.5, distortion of the floor seen through water),
tint ([r,g,b] each 0-0.4, color added to the water, default [0.018,0.105,0.119]),
rain (0.3-3, rain frequency multiplier).`;

const OPENROUTER_MODEL = "google/gemini-2.5-flash";

export const generateWaterParams = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ prompt: z.string().trim().min(2).max(500) }).parse(d))
  .handler(async ({ data }) => {
    const apiKey = process.env["OPENROUTER_API_KEY"];
    if (!apiKey) throw new Error("AI is not configured.");
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText } = await import("ai");
    const provider = createOpenAI({
      baseURL: "https://openrouter.ai/api/v1",
      apiKey,
      name: "openrouter",
    });
    let failure: unknown = null;
    const result = streamText({
      model: provider.chat(OPENROUTER_MODEL),
      system: SYSTEM,
      prompt: data.prompt,
      maxOutputTokens: 800,
      maxRetries: 0,
      onError: ({ error }) => { failure = error; },
    });
    const text = await result.text;
    if (failure || !text) {
      const status = (failure as { statusCode?: number } | null)?.statusCode;
      if (status === 429) throw new Error("Too many requests, please wait a moment.");
      if (status === 401 || status === 402 || status === 403) throw new Error("OpenRouter key is invalid or out of credit.");
      throw new Error("The AI could not create settings. Please try again.");
    }
    const match = text.match(/\{[\s\S]*\}/);
    let raw: Record<string, unknown> = {};
    try { raw = match ? JSON.parse(match[0]) : {}; } catch { /* fall back to defaults */ }
    return sanitizeParams(raw);
  });
