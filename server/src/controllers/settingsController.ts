import type { Request, Response } from "express";
import type { Settings, StudyMode } from "@phrasebook/shared";
import type { SettingsService } from "../services/SettingsService.js";

function isStudyMode(v: unknown): v is StudyMode {
  return v === "source-to-target" || v === "target-to-source" || v === "mixed";
}

export function createSettingsController(settings: SettingsService) {
  return {
    get: async (_req: Request, res: Response) => {
      const row = await settings.get();
      res.json(row);
    },

    put: async (req: Request, res: Response) => {
      const current = await settings.get();
      const body = req.body as Partial<Settings>;
      const next: Settings = {
        defaultSourceLanguage:
          typeof body.defaultSourceLanguage === "string"
            ? body.defaultSourceLanguage
            : current.defaultSourceLanguage,
        defaultTargetLanguage:
          typeof body.defaultTargetLanguage === "string"
            ? body.defaultTargetLanguage
            : current.defaultTargetLanguage,
        showTransliteration:
          typeof body.showTransliteration === "boolean" ? body.showTransliteration : current.showTransliteration,
        studyMode: isStudyMode(body.studyMode) ? body.studyMode : current.studyMode,
        mandarinBrowserSpeechEnabled:
          typeof body.mandarinBrowserSpeechEnabled === "boolean"
            ? body.mandarinBrowserSpeechEnabled
            : current.mandarinBrowserSpeechEnabled,
      };
      const saved = await settings.save(next);
      res.json(saved);
    },
  };
}
