import type { Entry, Settings } from "@phrasebook/shared";
import { newId } from "../utils/ids.js";

export function defaultSettings(): Settings {
  return {
    defaultSourceLanguage: "en",
    defaultTargetLanguage: "zh",
    showTransliteration: true,
    studyMode: "source-to-target",
    mandarinBrowserSpeechEnabled: true,
  };
}

export function coerceSettings(raw: Partial<Settings> & Record<string, unknown>): Settings {
  const d = defaultSettings();
  const studyMode =
    raw.studyMode === "source-to-target" || raw.studyMode === "target-to-source" || raw.studyMode === "mixed"
      ? raw.studyMode
      : d.studyMode;
  return {
    defaultSourceLanguage:
      typeof raw.defaultSourceLanguage === "string" ? raw.defaultSourceLanguage : d.defaultSourceLanguage,
    defaultTargetLanguage:
      typeof raw.defaultTargetLanguage === "string" ? raw.defaultTargetLanguage : d.defaultTargetLanguage,
    showTransliteration:
      typeof raw.showTransliteration === "boolean" ? raw.showTransliteration : d.showTransliteration,
    studyMode,
    mandarinBrowserSpeechEnabled:
      typeof raw.mandarinBrowserSpeechEnabled === "boolean"
        ? raw.mandarinBrowserSpeechEnabled
        : d.mandarinBrowserSpeechEnabled,
  };
}

export function seedEntries(nowIso: string): Entry[] {
  const recommendation: Entry = {
    id: newId(),
    sourceLanguage: "en",
    targetLanguage: "zh",
    sourceText: "What is your recommendation?",
    translatedText: "Nǐ yǒu shénme jiànyì ma?",
    transliteration: "Nǐ yǒu shénme jiànyì ma?",
    tokens: [
      {
        id: newId(),
        surface: "Nǐ",
        transliteration: "Nǐ",
        meaning: "you",
        partOfSpeech: null,
        notes: "",
      },
      {
        id: newId(),
        surface: "yǒu",
        transliteration: "yǒu",
        meaning: "have",
        partOfSpeech: null,
        notes: "",
      },
      {
        id: newId(),
        surface: "shénme",
        transliteration: "shénme",
        meaning: "what",
        partOfSpeech: null,
        notes: "",
      },
      {
        id: newId(),
        surface: "jiànyì",
        transliteration: "jiànyì",
        meaning: "recommendation, suggestion",
        partOfSpeech: null,
        notes: "",
      },
      {
        id: newId(),
        surface: "ma",
        transliteration: "ma",
        meaning: "question particle",
        partOfSpeech: null,
        notes: "",
      },
    ],
    notes: "",
    tags: ["sample"],
    status: "new",
    createdAt: nowIso,
    updatedAt: nowIso,
    nextReviewAt: nowIso,
    lastReviewedAt: null,
    reviewCount: 0,
  };

  const hello: Entry = {
    id: newId(),
    sourceLanguage: "en",
    targetLanguage: "zh",
    sourceText: "Hello, how are you?",
    translatedText: "Nǐ hǎo, nǐ hǎo ma?",
    transliteration: "Nǐ hǎo, nǐ hǎo ma?",
    tokens: [
      {
        id: newId(),
        surface: "Nǐ hǎo",
        transliteration: null,
        meaning: "hello",
        partOfSpeech: null,
        notes: "",
      },
      {
        id: newId(),
        surface: "nǐ",
        transliteration: "nǐ",
        meaning: "you",
        partOfSpeech: null,
        notes: "",
      },
      {
        id: newId(),
        surface: "hǎo ma",
        transliteration: null,
        meaning: "how are you (literally: good question particle)",
        partOfSpeech: null,
        notes: "",
      },
    ],
    notes: "",
    tags: ["sample"],
    status: "learning",
    createdAt: nowIso,
    updatedAt: nowIso,
    nextReviewAt: nowIso,
    lastReviewedAt: null,
    reviewCount: 0,
  };

  return [recommendation, hello];
}
