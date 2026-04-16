export function isMandarinTargetLanguage(code: string): boolean {
  const c = code.toLowerCase();
  return c === "zh" || c.startsWith("zh-");
}

const HAN_RE = /[\u3400-\u9FFF\uF900-\uFAFF]/;

export function containsHanScript(s: string): boolean {
  return HAN_RE.test(s);
}

/** Primary learning line for Mandarin entries: prefer pinyin when present. */
export function mandarinDisplayLine(translatedText: string, transliteration: string | null | undefined): string {
  const p = transliteration?.trim();
  if (p) return p;
  return translatedText;
}

/** Text for zh-CN speech: prefer stored Hanzi when available. */
export function mandarinSpeechLine(
  translatedText: string,
  transliteration: string | null | undefined,
  targetLanguage: string,
): string {
  if (!isMandarinTargetLanguage(targetLanguage)) return translatedText;
  if (containsHanScript(translatedText)) return translatedText;
  const p = transliteration?.trim();
  return p || translatedText;
}

export function mandarinTokenSpeechLine(
  surface: string,
  transliteration: string | null | undefined,
  targetLanguage: string,
): string {
  if (!isMandarinTargetLanguage(targetLanguage)) return surface;
  if (containsHanScript(surface)) return surface;
  return transliteration?.trim() || surface;
}

export function mandarinTokenChipLabel(
  surface: string,
  transliteration: string | null | undefined,
  targetLanguage: string,
): string {
  if (!isMandarinTargetLanguage(targetLanguage)) return surface;
  const p = transliteration?.trim();
  if (p) return p;
  return surface;
}
