import type { Request, Response } from "express";
import type { Entry, ReviewEvent, Settings } from "@phrasebook/shared";
import type { ImportExportService } from "../services/ImportExportService.js";

export function createImportExportController(importExport: ImportExportService) {
  return {
    exportAll: async (_req: Request, res: Response) => {
      const bundle = await importExport.exportAll();
      res.json(bundle);
    },

    importReplace: async (req: Request, res: Response) => {
      const body = req.body as {
        entries?: Entry[];
        settings?: Settings;
        reviews?: ReviewEvent[];
      };
      try {
        await importExport.importReplace(body);
        res.json({ ok: true });
      } catch (e) {
        res.status(400).json({ error: "IMPORT_FAILED" });
      }
    },
  };
}
