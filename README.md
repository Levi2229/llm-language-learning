# Phrasebook Study (local-first PWA)

Curiosity-driven phrase lookup and study. Translation always goes through the Express API to local Ollama (`deepseek-r1:8b`), returning **Simplified Chinese (Hanzi)** for zh targets. Data stays in local JSON files under `data/`.

## Requirements

- Node.js 20+

## Install

```bash
npm install
```

This builds the `@phrasebook/shared` package once so the client and server can import it.

## Development

Run the API and the Vite dev server together:

```bash
npm run dev
```

- Web UI: `http://localhost:5173` (proxies `/api` to the server)
- API: `http://localhost:8787`

Data directory defaults to `<repo>/data`. Override with `DATA_DIR` if needed.

## Production (single process)

Build everything and start Express (serves `client/dist` and `/api`):

```bash
npm run build
set NODE_ENV=production
npm start
```

On Windows PowerShell:

```powershell
$env:NODE_ENV="production"; npm start
```

Open `http://localhost:8787`.

## PWA install

Use Chrome or Edge on desktop, or Chrome on Android: install from the browser menu. You need **HTTPS or localhost** for install prompts. The service worker precaches the app shell; live translation still requires the API.

## Export and import

Settings page can export a JSON bundle (`entries`, `settings`, `reviews`). Import **replaces all local data** with the file contents.

## Persistence files

| File            | Contents        |
|-----------------|-----------------|
| `data/entries.json`  | Saved phrases |
| `data/settings.json` | App settings  |
| `data/reviews.json`  | Review events |

JSON files are gitignored after first run. Seeded sample entries appear when `entries.json` is missing or empty.

## Translation (Ollama)

The Express server calls `POST ${OLLAMA_BASE_URL}/api/chat` (not the browser). Model **`deepseek-r1:8b`** is fixed in code. For Mandarin targets the model returns JSON `{"hanzi":"...","pinyin":"..."}`; the API stores Hanzi in `translatedText`, pinyin in `transliteration`, and the UI prefers pinyin for reading while Web Speech uses Hanzi when present. Optional `OLLAMA_THINK=1` in `.env`. Configure `OLLAMA_BASE_URL` in [`.env.example`](.env.example).

## Phase summary (MVP)

1. **Scaffold**: npm workspaces, Vue client, Express server, shared types, dev proxy, production static hosting.
2. **PWA**: `vite-plugin-pwa`, manifest, icons, offline shell for static assets.
3. **Storage**: JSON repositories, atomic writes, mutex per file, startup warmup seed.
4. **API**: translate (local Ollama), entries CRUD, review scheduling, settings, import/export.
5. **UI**: lookup, library with filters, entry detail with token sheet, study queue, settings.
6. **Translation**: Ollama chat (`deepseek-r1:8b` + `/api/chat` via the backend only).
