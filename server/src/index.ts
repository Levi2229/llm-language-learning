import path from "node:path";
import os from "node:os";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import fs from "node:fs";
import { getDefaultDataDir, getMonorepoRoot } from "./utils/paths.js";

dotenv.config({ path: path.join(getMonorepoRoot(), ".env") });
import { JsonFileEntryRepository } from "./repositories/JsonFileEntryRepository.js";
import { JsonFileReviewRepository } from "./repositories/JsonFileReviewRepository.js";
import { JsonFileSettingsRepository } from "./repositories/JsonFileSettingsRepository.js";
import { EntryService } from "./services/EntryService.js";
import { ImportExportService } from "./services/ImportExportService.js";
import { ReviewService } from "./services/ReviewService.js";
import { SettingsService } from "./services/SettingsService.js";
import { createApiRouter } from "./routes/apiRouter.js";

const PORT = Number(process.env.PORT ?? 8787);
/** Bind to all interfaces so other devices on your LAN can use the app (set to 127.0.0.1 to disable). */
const HOST = process.env.HOST ?? "0.0.0.0";

function ipv4LanAddresses(): string[] {
  const out: string[] = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    if (!list) continue;
    for (const net of list) {
      const v4 = net.family === "IPv4" || String(net.family) === "4";
      if (v4 && !net.internal) out.push(net.address);
    }
  }
  return out;
}
const dataDir = getDefaultDataDir();

const entryRepo = new JsonFileEntryRepository(dataDir);
const reviewRepo = new JsonFileReviewRepository(dataDir);
const settingsRepo = new JsonFileSettingsRepository(dataDir);

const entryService = new EntryService(entryRepo);
const reviewService = new ReviewService(entryRepo, reviewRepo);
const settingsService = new SettingsService(settingsRepo);
const importExportService = new ImportExportService(entryRepo, settingsRepo, reviewRepo);

const app = express();
app.use(cors());
app.use(express.json({ limit: "32mb" }));

app.use(
  "/api",
  createApiRouter({
    entries: entryService,
    reviews: reviewService,
    settings: settingsService,
    importExport: importExportService,
  }),
);

const clientDist = path.join(getMonorepoRoot(), "client", "dist");
if (process.env.NODE_ENV === "production" && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

async function warmup(): Promise<void> {
  await entryRepo.list();
  await settingsRepo.get();
  await reviewRepo.list();
}

warmup()
  .then(() => {
    app.listen(PORT, HOST, () => {
      console.log(`API listening on http://127.0.0.1:${PORT} (host ${HOST})`);
      console.log(`DATA_DIR=${dataDir}`);
      if (HOST !== "127.0.0.1" && HOST !== "::1") {
        const ips = ipv4LanAddresses();
        if (ips.length > 0) {
          console.log("On your phone or other devices, try:");
          for (const ip of ips) {
            console.log(`  http://${ip}:${PORT}`);
          }
        }
      }
    });
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
