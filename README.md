# Themis

Live group bill splitter for dinner tables. Guests join a shared room from a QR/link, claim dishes with optional portion weights, pay the host via PromptPay / uploaded QR / bank transfer, and see exact per-person totals update in realtime — no accounts required.

## Engineering highlights

- **Cloudflare Workers + Durable Objects + SQLite + R2** — each dinner is an isolated `BillRoom` with persistent SQLite state, WebSocket hibernation (PartyServer), and 24h auto-expiring R2 payment QR assets.
- **Deterministic money math** — all amounts are **integer minor units** (cents, or whole units for 0-decimal currencies like JPY/KRW/MMK/VND). Shares use the **Largest Remainder Method** so totals always reconcile with zero float drift.
- **Zod contracts** — every REST and WebSocket payload is validated against shared schemas in `shared/`.
- **Hybrid AI** — dish translation and dinner recaps use Chrome Built-in AI on-device when available (with stub/unavailable guards and pooling) and fall back to Gemini on the Worker; receipt OCR uses Gemini Vision with client-side image compression and a deterministic review step.

## Stack

React 19 + Vite + Tailwind CSS v4 · Hono · Cloudflare Workers · Durable Objects · R2 · PartySocket · Zod · Zustand · Vitest

## Local setup

```bash
npm install
cp .dev.vars.example .dev.vars   # optional: add GEMINI_API_KEY for OCR / cloud AI
npm run dev                      # http://localhost:5173
npm test                         # split, currency, receipt, and payment tests
```

Local Worker secrets use **`.dev.vars` only** (Wrangler’s format).

Optional smoke checks against a running dev server:

```bash
node scripts/correctness-check.mjs
node scripts/hybrid-ai-smoke.mjs
```

## Production deploy (Cloudflare)

1. **Authenticate Wrangler** (`npx wrangler login`).
2. **Create R2 buckets** matching `wrangler.jsonc`:

   ```bash
   npx wrangler r2 bucket create themis-payment-assets
   npx wrangler r2 bucket create themis-payment-assets-preview
   ```

3. **Set production secrets** (never commit them or place them in `vars`):

   ```bash
   npx wrangler secret put GEMINI_API_KEY
   ```

4. **Verify, build, and deploy:**

   ```bash
   npm run lint && npm test && npm run check
   npm run deploy
   ```

Regenerate Worker types after changing bindings in `wrangler.jsonc`:

```bash
npm run cf-typegen
```

## Project layout

| Path | Role |
|------|------|
| `shared/` | Pure TS: money math, currencies, Zod schemas (no React / Workers I/O) |
| `src/lib/` | Hybrid on-device + cloud AI client utilities |
| `src/worker/` | Hono API, `BillRoom` Durable Object, Gemini Vision/AI, R2 payment QR routes |
| `src/react-app/` | Mobile-first live UI (home flow + lazy-loaded room page) |
| `scripts/` | Live API + WebSocket correctness & hybrid AI smoke scripts |

## License

Private / portfolio — all rights reserved unless otherwise noted.
