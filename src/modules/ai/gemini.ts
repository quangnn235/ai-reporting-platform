import { z } from "zod";
import { narrativeSchema, type AiProvider, type ProviderResult } from "./provider";
import type { AiPayload } from "./payload";

const tokenCount = z.number().int().nonnegative().max(10_000_000).optional();
const responseSchema = z.object({
  candidates: z.array(z.object({
    finishReason: z.string().optional(),
    content: z.object({ parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() })) }).optional(),
  })).optional(),
  usageMetadata: z.object({
    promptTokenCount: tokenCount, candidatesTokenCount: tokenCount, thoughtsTokenCount: tokenCount,
  }).optional(),
});

const systemInstruction = [
  "Viết nhận xét thận trọng bằng tiếng Việt từ các tín hiệu thống kê đã làm thô trong đầu vào.",
  "Các xu hướng là số nhóm cột, không chỉ ra biến cụ thể, đơn vị, giá trị hay nguyên nhân.",
  "Không đưa số liệu, thực thể hoặc nguyên nhân chưa quan sát được. Nếu thiếu bằng chứng hãy nói rõ.",
  "Tách nhận định, giả thuyết chưa kiểm chứng và hành động đề xuất. Mỗi mục tối đa 4 câu ngắn.",
  "Chỉ trả về đối tượng JSON theo cấu trúc yêu cầu. Có thể để danh sách trống khi thiếu dữ kiện.",
].join(" ");

const responseJsonSchema = {
  type: "object",
  properties: {
    summary: { type: "string" },
    interpretations: { type: "array", items: { type: "string" }, maxItems: 4 },
    hypotheses: { type: "array", items: { type: "string" }, maxItems: 4 },
    actions: { type: "array", items: { type: "string" }, maxItems: 4 },
  },
  required: ["summary", "interpretations", "hypotheses", "actions"],
  additionalProperties: false,
};

const MAX_RESPONSE_BYTES = 32_768;

async function readJson(response: Response, maxBytes: number): Promise<unknown> {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let contents = "";

  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return null;
      }
      contents += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(contents + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

export class GeminiProvider implements AiProvider {
  constructor(
    private readonly key: string,
    private readonly model: string,
    private readonly request: typeof fetch = fetch,
    private readonly timeoutMs = 10_000,
  ) {}

  async generate(data: AiPayload): Promise<ProviderResult> {
    if (!/^gemini-[a-z0-9][a-z0-9.-]{1,79}$/.test(this.model)) return { status: "provider_error" };
    const facts = JSON.stringify(data);
    if (Buffer.byteLength(facts, "utf8") > 1_024) return { status: "invalid_output" };

    const signal = AbortSignal.timeout(this.timeoutMs);
    try {
      const response = await this.request(
        "https://generativelanguage.googleapis.com/v1beta/models/" + this.model + ":generateContent",
        {
          method: "POST",
          cache: "no-store",
          redirect: "error",
          signal,
          headers: { "Content-Type": "application/json", "x-goog-api-key": this.key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: "user", parts: [{ text: facts }] }],
            generationConfig: {
              temperature: 0.2, maxOutputTokens: 1024,
              responseMimeType: "application/json", responseJsonSchema,
            },
          }),
        },
      );
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        return { status: response.status === 429 ? "rate_limited" : "provider_error" };
      }

      const parsed = responseSchema.safeParse(await readJson(response, MAX_RESPONSE_BYTES));
      if (!parsed.success) return { status: "invalid_output" };

      const usage = parsed.data.usageMetadata;
      const inputTokens = usage?.promptTokenCount;
      const outputTokens = usage?.candidatesTokenCount === undefined && usage?.thoughtsTokenCount === undefined
        ? undefined : (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0);
      const candidate = parsed.data.candidates?.[0];
      const text = candidate?.content?.parts.filter((part) => !part.thought).map((part) => part.text ?? "").join("") ?? "";
      if (candidate?.finishReason === "STOP") {
        try {
          const narrative = narrativeSchema.safeParse(JSON.parse(text));
          if (narrative.success) return { status: "succeeded", narrative: narrative.data, inputTokens, outputTokens };
        } catch {
          // The model can return malformed JSON even when the API accepts the request.
        }
      }

      return { status: "invalid_output", inputTokens, outputTokens };
    } catch (error) {
      return { status: signal.aborted ? "timeout" : error instanceof SyntaxError ? "invalid_output" : "provider_error" };
    }
  }
}
