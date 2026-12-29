# Booking demo

A concept demo: a Telegram bot with a Mini App for booking a salon visit, plus an admin page. The salon is fictional.

## Run without Telegram

```bash
pnpm install
pnpm run build
pnpm run demo
```

`demo` starts a local copy of the Telegram Bot API and a chat page. The bot code is the same as in production.

## Run with Telegram

Copy `.env.example` to `.env`, set `BOT_TOKEN`, `WEBAPP_URL` (https) and `ADMIN_KEY`, then:

```bash
pnpm run build
node --env-file=.env server/index.ts
```

## Checks

```bash
pnpm run typecheck
pnpm run check
```

`check` tests the sign-in signature, double booking, parallel booking and admin access.
