import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

const output = z.strictObject({ total: z.literal(12) });
export const model = "gemini-2.5-flash";

// Fixed synthetic input only. Never append user or issue text to the probe.
export async function probe(apiKey: string, reserve: () => Promise<void>) {
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 5500, retryOptions: { attempts: 1 } },
  });
  for (let attempt = 0; ; attempt++) {
    await reserve();
    try {
      const response = await client.models.generateContent({
        model,
        contents:
          "A synthetic release has 7 completed and 5 open tasks. Return the total number of tasks as JSON.",
        config: {
          temperature: 0.2,
          maxOutputTokens: 1024,
          responseMimeType: "application/json",
          responseJsonSchema: {
            type: "object",
            properties: { total: { type: "integer" } },
            required: ["total"],
          },
        },
      });
      output.parse(JSON.parse(response.text ?? ""));
      return {
        model: response.modelVersion ?? model,
        tokens: response.usageMetadata?.totalTokenCount ?? null,
      };
    } catch (error) {
      const status = (error as { status?: number })?.status;
      if (
        attempt >= 2 ||
        !status ||
        ![429, 500, 502, 503, 504].includes(status)
      )
        throw new Error("Inference unavailable");
      await new Promise((resolve) => setTimeout(resolve, 300 * 2 ** attempt));
    }
  }
}
