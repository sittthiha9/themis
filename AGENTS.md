# Agent rules

## Money

- Store and calculate all money as **integer minor units** (e.g. cents). Never use floating-point for currency.

## Shared module

- Keep `shared/` **pure TypeScript**: schemas, types, and math only. No React, Hono, Durable Objects, or I/O.

## Validation

- Use **Zod** to validate all API and WebSocket payloads.
