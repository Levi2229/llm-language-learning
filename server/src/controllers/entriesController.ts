import type { Request, Response } from "express";
import type { Entry, EntryStatus, ReviewRating } from "@phrasebook/shared";
import type { EntryService } from "../services/EntryService.js";
import type { ReviewService } from "../services/ReviewService.js";

function isEntryStatus(v: unknown): v is EntryStatus {
  return v === "new" || v === "learning" || v === "learned";
}

function isReviewRating(v: unknown): v is ReviewRating {
  return v === "again" || v === "hard" || v === "good" || v === "easy";
}

export function createEntriesController(entries: EntryService, reviews: ReviewService) {
  return {
    list: async (_req: Request, res: Response) => {
      const list = await entries.list();
      res.json(list);
    },

    getById: async (req: Request, res: Response) => {
      const row = await entries.getById(req.params.id);
      if (!row) {
        res.status(404).json({ error: "NOT_FOUND" });
        return;
      }
      res.json(row);
    },

    create: async (req: Request, res: Response) => {
      const body = req.body as Partial<Entry>;
      const phraseLen =
        typeof body.phraseTtsAudioBase64 === "string" ? body.phraseTtsAudioBase64.length : 0;
      const tokenCount = Array.isArray(body.tokens) ? body.tokens.length : 0;
      console.log(
        `[entries:create] sourceTextLen=${String(body.sourceText ?? "").length} tokens=${tokenCount} phraseTtsB64Len=${phraseLen} target=${String(body.targetLanguage ?? "")}`,
      );
      try {
        const now = new Date().toISOString();
        const phraseB64 =
          typeof body.phraseTtsAudioBase64 === "string" && body.phraseTtsAudioBase64.length > 0
            ? body.phraseTtsAudioBase64
            : null;
        const phraseMime = phraseB64
          ? typeof body.phraseTtsAudioMimeType === "string" && body.phraseTtsAudioMimeType.length > 0
            ? body.phraseTtsAudioMimeType
            : "audio/wav"
          : null;

        const row = await entries.create({
          sourceLanguage: String(body.sourceLanguage ?? "en"),
          targetLanguage: String(body.targetLanguage ?? "zh"),
          sourceText: String(body.sourceText ?? ""),
          translatedText: String(body.translatedText ?? ""),
          transliteration: body.transliteration ?? null,
          phraseTtsAudioBase64: phraseB64,
          phraseTtsAudioMimeType: phraseMime,
          tokens: Array.isArray(body.tokens) ? (body.tokens as Entry["tokens"]) : [],
          notes: String(body.notes ?? ""),
          tags: Array.isArray(body.tags) ? (body.tags as string[]) : [],
          status: isEntryStatus(body.status) ? body.status : "new",
          nextReviewAt: body.nextReviewAt === undefined ? now : body.nextReviewAt,
          lastReviewedAt: body.lastReviewedAt ?? null,
        });
        res.status(201).json(row);
        console.log(`[entries:create] ok id=${row.id}`);
      } catch (e) {
        console.error("[entries:create] error", e);
        res.status(400).json({ error: "CREATE_FAILED" });
      }
    },

    update: async (req: Request, res: Response) => {
      const existing = await entries.getById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: "NOT_FOUND" });
        return;
      }
      const body = req.body as Partial<Entry>;
      try {
        const next: Entry = {
          ...existing,
          sourceLanguage: typeof body.sourceLanguage === "string" ? body.sourceLanguage : existing.sourceLanguage,
          targetLanguage: typeof body.targetLanguage === "string" ? body.targetLanguage : existing.targetLanguage,
          sourceText: typeof body.sourceText === "string" ? body.sourceText : existing.sourceText,
          translatedText: typeof body.translatedText === "string" ? body.translatedText : existing.translatedText,
          transliteration:
            body.transliteration === undefined ? existing.transliteration : (body.transliteration as string | null),
          phraseTtsAudioBase64:
            body.phraseTtsAudioBase64 === undefined && body.phraseTtsAudioMimeType === undefined
              ? (existing.phraseTtsAudioBase64 ?? null)
              : typeof body.phraseTtsAudioBase64 === "string" && body.phraseTtsAudioBase64.length > 0
                ? body.phraseTtsAudioBase64
                : null,
          phraseTtsAudioMimeType:
            body.phraseTtsAudioBase64 === undefined && body.phraseTtsAudioMimeType === undefined
              ? (existing.phraseTtsAudioMimeType ?? null)
              : typeof body.phraseTtsAudioBase64 === "string" && body.phraseTtsAudioBase64.length > 0
                ? typeof body.phraseTtsAudioMimeType === "string" && body.phraseTtsAudioMimeType.length > 0
                  ? body.phraseTtsAudioMimeType
                  : "audio/wav"
                : null,
          tokens: Array.isArray(body.tokens) ? (body.tokens as Entry["tokens"]) : existing.tokens,
          notes: typeof body.notes === "string" ? body.notes : existing.notes,
          tags: Array.isArray(body.tags) ? (body.tags as string[]) : existing.tags,
          status: isEntryStatus(body.status) ? body.status : existing.status,
          nextReviewAt:
            body.nextReviewAt === undefined ? existing.nextReviewAt : (body.nextReviewAt as string | null),
          lastReviewedAt:
            body.lastReviewedAt === undefined ? existing.lastReviewedAt : (body.lastReviewedAt as string | null),
          reviewCount: typeof body.reviewCount === "number" ? body.reviewCount : existing.reviewCount,
        };
        const saved = await entries.update(next);
        res.json(saved);
      } catch (e) {
        console.error(`[entries:update] id=${req.params.id} error`, e);
        res.status(400).json({ error: "UPDATE_FAILED" });
      }
    },

    remove: async (req: Request, res: Response) => {
      const ok = await entries.delete(req.params.id);
      if (!ok) {
        res.status(404).json({ error: "NOT_FOUND" });
        return;
      }
      res.status(204).send();
    },

    review: async (req: Request, res: Response) => {
      const rating = (req.body as { rating?: unknown }).rating;
      if (!isReviewRating(rating)) {
        res.status(400).json({ error: "INVALID_RATING" });
        return;
      }
      try {
        const result = await reviews.recordReview(req.params.id, rating);
        res.json(result);
      } catch (e) {
        const err = e as Error;
        if (err.message === "ENTRY_NOT_FOUND") {
          res.status(404).json({ error: "NOT_FOUND" });
          return;
        }
        res.status(500).json({ error: "REVIEW_FAILED" });
      }
    },
  };
}
