import { Router } from "express";
import type { EntryService } from "../services/EntryService.js";
import type { ImportExportService } from "../services/ImportExportService.js";
import type { ReviewService } from "../services/ReviewService.js";
import type { SettingsService } from "../services/SettingsService.js";
import { createEntriesController } from "../controllers/entriesController.js";
import { createImportExportController } from "../controllers/importExportController.js";
import { createSettingsController } from "../controllers/settingsController.js";
import { createQwenTtsController } from "../controllers/qwenTtsController.js";
import { createTranslateController } from "../controllers/translateController.js";

export function createApiRouter(deps: {
  entries: EntryService;
  reviews: ReviewService;
  settings: SettingsService;
  importExport: ImportExportService;
}): Router {
  const r = Router();

  const translate = createTranslateController();
  const qwenTts = createQwenTtsController();
  const entryCtl = createEntriesController(deps.entries, deps.reviews);
  const settingsCtl = createSettingsController(deps.settings);
  const ioCtl = createImportExportController(deps.importExport);

  r.post("/translate", translate);
  r.post("/tts/qwen", qwenTts);
  r.get("/entries", entryCtl.list);
  r.post("/entries", entryCtl.create);
  r.get("/entries/:id", entryCtl.getById);
  r.put("/entries/:id", entryCtl.update);
  r.delete("/entries/:id", entryCtl.remove);
  r.post("/entries/:id/review", entryCtl.review);
  r.get("/settings", settingsCtl.get);
  r.put("/settings", settingsCtl.put);
  r.post("/export", ioCtl.exportAll);
  r.post("/import", ioCtl.importReplace);

  return r;
}
