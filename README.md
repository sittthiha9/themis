# Themis

Live group bill splitter for dinner tables. Guests join a shared room from a QR/link, claim dishes with optional portion weights, and see exact per-person totals update in realtime — no accounts required.

## Engineering highlights

- **Cloudflare Durable Objects + SQLite** — each dinner is an isolated `BillRoom` with persistent SQLite state and **WebSocket hibernation** (PartyServer), so idle rooms cost nothing while reconnects restore the live split.
- **Deterministic money math** — all amounts are **integer minor units** (cents). Shares use the **Largest Remainder Method** so line items, tax, service, and discount always sum exactly to the bill total (no float drift).
- **Zod contracts** — every REST and WebSocket payload is validated against shared schemas in `shared/`.
- **Gemini Vision path (production)** — receipt OCR is designed around Gemini structured outputs, followed by a deterministic math audit in host review before the room goes live. Locally you can use the built-in sample dinner to exercise the full claim/paid flow without an API key.

## Stack

React + Vite + Tailwind · Hono · Cloudflare Workers · Durable Objects · PartySocket · Zod · Vitest

## Local setup

```bash
npm install
cp .dev.vars.example .dev.vars   # optional until you wire Gemini OCR
npm run dev                      # http://localhost:5173
npm test                         # Largest Remainder / split unit tests
```

Local Worker secrets use **`.dev.vars` only** (Wrangler’s format). Do not mix with `.env` for the same keys.

Optional end-to-end check against a running dev server:

```bash
npm run dev                      # in one terminal
node scripts/correctness-check.mjs
```

## Production deploy (Cloudflare)

1. **Create an R2 bucket** for receipt images (e.g. `themis-receipts`), then bind it in `wrangler.jsonc` when you enable the OCR upload path.
2. **Set secrets** (never commit them; never put them under `vars` in `wrangler.jsonc`):

   ```bash
   npx wrangler secret put GEMINI_API_KEY
   ```

3. **Build and deploy:**

   ```bash
   npm run build
   npm run deploy
   ```

Regenerate Worker types after binding changes:

```bash
npm run cf-typegen   # wrangler types
```

## Project layout

| Path | Role |
|------|------|
| `shared/` | Pure TS: money math, Zod schemas (no React / Workers I/O) |
| `src/worker/` | Hono API + `BillRoom` Durable Object |
| `src/react-app/` | Mobile-first live UI |
| `scripts/correctness-check.mjs` | Live API + WebSocket correctness harness |

## License

Private / portfolio — all rights reserved unless otherwise noted.
