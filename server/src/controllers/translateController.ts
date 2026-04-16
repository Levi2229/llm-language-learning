import type { Request, Response } from "express";
import type { TranslateRequest } from "@phrasebook/shared";
import { TranslationService } from "../services/TranslationService.js";
import { OllamaChatTranslationProvider } from "../services/translation/OllamaChatTranslationProvider.js";

const translation = new TranslationService(new OllamaChatTranslationProvider());

export function createTranslateController() {
  return async (req: Request, res: Response) => {
    const body = req.body as Partial<TranslateRequest>;
    if (!body.sourceText || typeof body.sourceText !== "string") {
      res.status(400).json({ error: "sourceText is required" });
      return;
    }
    const payload: TranslateRequest = {
      sourceText: body.sourceText,
      sourceLanguage: typeof body.sourceLanguage === "string" ? body.sourceLanguage : "en",
      targetLanguage: typeof body.targetLanguage === "string" ? body.targetLanguage : "zh",
    };
    try {
      const result = await translation.translateAndAnalyze(payload);
      res.json(result);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (
        msg === "OLLAMA_INVALID_RESPONSE" ||
        msg === "OLLAMA_EMPTY_TRANSLATION" ||
        msg === "OLLAMA_INVALID_TRANSLATION_JSON" ||
        msg.startsWith("OLLAMA_HTTP_")
      ) {
        res.status(502).json({ error: "TRANSLATE_PROVIDER_FAILED", detail: msg });
        return;
      }
      res.status(500).json({ error: "TRANSLATE_FAILED" });
    }
  };
}
