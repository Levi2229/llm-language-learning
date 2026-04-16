import type { TranslateRequest, TranslateResult } from "@phrasebook/shared";
import type { ITranslationProvider } from "./ITranslationProvider.js";

const DEFAULT_BASE = "http://127.0.0.1:11434";

/** Local Ollama path is fixed to this DeepSeek model only. */
const OLLAMA_DEEPSEEK_MODEL = "deepseek-r1:8b";

const SYSTEM_EN_TO_ZH = `You are a professional translator.
Translate from English to Simplified Chinese.
Preserve meaning, tone, and formatting.
Use natural Mandarin.

Return ONLY one JSON object with exactly two string keys, no markdown, no code fences, no text before or after the JSON:
{"hanzi":"...","pinyin":"..."}
- "hanzi": the translation using Simplified Chinese characters only (no Latin letters).
- "pinyin": the full phrase in Hanyu Pinyin with tone marks on vowels (e.g. wǒ méiyǒu); use lowercase Latin letters only; use spaces between words where natural; do not omit tones or use plain ASCII syllables.`;

function isZh(code: string): boolean {
  const c = code.toLowerCase();
  return c === "zh" || c.startsWith("zh-");
}

function isEn(code: string): boolean {
  const c = code.toLowerCase();
  return c === "en" || c.startsWith("en-");
}

const SYSTEM_TO_ZH_JSON = `You are a professional translator.
Translate to Simplified Chinese.
Preserve meaning, tone, and formatting.
Use natural Mandarin.

Return ONLY one JSON object with exactly two string keys, no markdown, no code fences, no text before or after the JSON:
{"hanzi":"...","pinyin":"..."}
- "hanzi": the translation using Simplified Chinese characters only (no Latin letters).
- "pinyin": the full phrase in Hanyu Pinyin with tone marks on vowels; use lowercase Latin letters only; use spaces between words where natural; do not omit tones or use plain ASCII syllables.`;

function buildSystemPrompt(req: TranslateRequest): string {
  if (isZh(req.targetLanguage) && isEn(req.sourceLanguage)) {
    return SYSTEM_EN_TO_ZH;
  }
  if (isZh(req.targetLanguage)) {
    return SYSTEM_TO_ZH_JSON.replace("Translate to Simplified Chinese.", `Translate from ${req.sourceLanguage} to Simplified Chinese.`);
  }
  return `You are a professional translator.
Translate from ${req.sourceLanguage} to ${req.targetLanguage}.
Preserve meaning, tone, and formatting.
Return only the translation as plain text (no quotes, no markdown).`;
}

function stripNoise(text: string): string {
  let t = text.trim();
  const fence = /^```(?:\w*)?\s*([\s\S]*?)```$/m;
  const m = t.match(fence);
  if (m) {
    t = m[1].trim();
  }
  return t.replace(/^\s*["']|["']\s*$/g, "").trim();
}

function parseJsonObjectWithKeys(raw: string, keys: readonly string[]): Record<string, unknown> {
  const t = stripNoise(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(t);
  } catch {
    const start = t.indexOf("{");
    const end = t.lastIndexOf("}");
    if (start < 0 || end <= start) {
      throw new Error("OLLAMA_INVALID_TRANSLATION_JSON");
    }
    try {
      parsed = JSON.parse(t.slice(start, end + 1));
    } catch {
      throw new Error("OLLAMA_INVALID_TRANSLATION_JSON");
    }
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("OLLAMA_INVALID_TRANSLATION_JSON");
  }
  const o = parsed as Record<string, unknown>;
  for (const k of keys) {
    if (typeof o[k] !== "string" || !(o[k] as string).trim()) {
      throw new Error("OLLAMA_INVALID_TRANSLATION_JSON");
    }
  }
  return o;
}

function parseZhHanziPinyin(content: string): { hanzi: string; pinyin: string } {
  const o = parseJsonObjectWithKeys(content, ["hanzi", "pinyin"]);
  return {
    hanzi: stripNoise(o.hanzi as string),
    pinyin: stripNoise(o.pinyin as string),
  };
}

function parseEnvFloat(key: string, fallback: number): number {
  const raw = process.env[key]?.trim();
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

/** Ollama sampling options: low temperature + fixed seed improves repeatability for the same phrase. */
function buildOllamaSamplingOptions(): Record<string, number> {
  const temperature = parseEnvFloat("OLLAMA_TEMPERATURE", 0);
  const opts: Record<string, number> = { temperature };

  const seedRaw = process.env.OLLAMA_SEED?.trim();
  if (seedRaw?.toLowerCase() === "none") {
    return opts;
  }
  if (seedRaw === undefined || seedRaw === "") {
    opts.seed = 42;
    return opts;
  }
  const seed = parseInt(seedRaw, 10);
  opts.seed = Number.isFinite(seed) ? seed : 42;
  return opts;
}

export class OllamaChatTranslationProvider implements ITranslationProvider {
  async translateAndAnalyze(req: TranslateRequest): Promise<TranslateResult> {
    const base = (process.env.OLLAMA_BASE_URL ?? DEFAULT_BASE).replace(/\/$/, "");
    const url = `${base}/api/chat`;
    const think = process.env.OLLAMA_THINK === "1";

    const body: Record<string, unknown> = {
      model: OLLAMA_DEEPSEEK_MODEL,
      stream: false,
      think,
      options: buildOllamaSamplingOptions(),
      messages: [
        { role: "system", content: buildSystemPrompt(req) },
        { role: "user", content: req.sourceText },
      ],
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const rawText = await res.text();
    if (!res.ok) {
      throw new Error(`OLLAMA_HTTP_${res.status}:${rawText.slice(0, 400)}`);
    }

    let data: unknown;
    try {
      data = JSON.parse(rawText) as unknown;
    } catch {
      throw new Error("OLLAMA_INVALID_RESPONSE");
    }

    const content = extractMessageContent(data);

    if (isZh(req.targetLanguage)) {
      const { hanzi, pinyin } = parseZhHanziPinyin(content);
      if (!hanzi || !pinyin) {
        throw new Error("OLLAMA_EMPTY_TRANSLATION");
      }
      return {
        translatedText: hanzi,
        transliteration: pinyin,
        tokens: [
          {
            surface: hanzi,
            transliteration: pinyin,
            meaning: req.sourceText.trim(),
            partOfSpeech: null,
          },
        ],
      };
    }

    const translatedText = stripNoise(content);
    if (!translatedText) {
      throw new Error("OLLAMA_EMPTY_TRANSLATION");
    }

    return {
      translatedText,
      transliteration: null,
      tokens: [
        {
          surface: translatedText,
          transliteration: null,
          meaning: req.sourceText.trim(),
          partOfSpeech: null,
        },
      ],
    };
  }
}

function extractMessageContent(payload: unknown): string {
  if (typeof payload !== "object" || payload === null) {
    throw new Error("OLLAMA_INVALID_RESPONSE");
  }
  const message = (payload as { message?: { content?: unknown } }).message;
  const content = message?.content;
  if (typeof content !== "string") {
    throw new Error("OLLAMA_INVALID_RESPONSE");
  }
  return content;
}
