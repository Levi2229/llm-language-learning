export type EntryStatus = "new" | "learning" | "learned";

export type StudyMode = "source-to-target" | "target-to-source" | "mixed";

export type ReviewRating = "again" | "hard" | "good" | "easy";

export interface Token {
  id: string;
  surface: string;
  transliteration: string | null;
  meaning: string;
  partOfSpeech: string | null;
  notes: string;
  /** Neural TTS clip (e.g. WAV) as raw base64; optional for older entries. */
  ttsAudioBase64?: string | null;
  ttsAudioMimeType?: string | null;
}

export interface Entry {
  id: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceText: string;
  translatedText: string;
  transliteration: string | null;
  /** Full-phrase neural TTS (same text as mandarin speech line); optional. */
  phraseTtsAudioBase64?: string | null;
  phraseTtsAudioMimeType?: string | null;
  tokens: Token[];
  notes: string;
  tags: string[];
  status: EntryStatus;
  createdAt: string;
  updatedAt: string;
  nextReviewAt: string | null;
  lastReviewedAt: string | null;
  reviewCount: number;
}

export interface Settings {
  defaultSourceLanguage: string;
  defaultTargetLanguage: string;
  showTransliteration: boolean;
  studyMode: StudyMode;
  /** Uses the browser Web Speech API for zh targets (pinyin text; quality varies by device). */
  mandarinBrowserSpeechEnabled: boolean;
}

export interface ReviewEvent {
  id: string;
  entryId: string;
  rating: ReviewRating;
  reviewedAt: string;
  previousNextReviewAt: string | null;
  newNextReviewAt: string | null;
}

export interface TranslateRequest {
  sourceText: string;
  sourceLanguage: string;
  targetLanguage: string;
}

export interface TranslateResult {
  translatedText: string;
  transliteration: string | null;
  tokens: Omit<Token, "id" | "notes">[];
}

export interface ReviewRequestBody {
  rating: ReviewRating;
}

export interface ExportBundle {
  version: 1;
  exportedAt: string;
  entries: Entry[];
  settings: Settings;
  reviews: ReviewEvent[];
}

export const EXPORT_BUNDLE_VERSION = 1 as const;
