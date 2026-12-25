# Contributing to Nova

Thanks for helping. Nova is free and open source, and small, focused pull requests are the easiest to review.

## Run it locally

```bash
npm install
npm run assets         # downloads fonts and makes the app icons (one time)
npm run dev:server     # Buffy proxy on http://localhost:8787 (optional)
npm run dev:client     # Vite dev server on http://localhost:5173
```

`npm run build` runs the assets step for you. Fonts and icons are generated, not committed.

The app works without the server. Without `GEMINI_API_KEY`, Buffy uses the built-in local parser in `client/src/lib/buffyLocal.ts`.

## Ways to help

- Add or improve a phrase in the local Buffy parser (`client/src/lib/buffyLocal.ts`).
- Add a theme in `client/src/styles.css`. Keep body text contrast at 4.5:1 or better and run `npm run check:contrast`.
- Fix a layout bug on phone or laptop. Check both widths before you open a pull request.
- Improve the docs or fix a typo.

## Rules

- Keep copy plain and warm. No em dashes, no jargon, no provider names in the UI.
- Never commit secrets, `.env` files or API keys.
- New app behaviour goes through the action layer (`client/src/lib/actions.ts`) so Buffy and the buttons stay in sync.
- Run `npm run build` before you open a pull request.

## Commit style

Short sentences, one change per commit. For example: `Add water card to Today` or `Fix drag on mobile for Map bubbles`.

## Reporting issues

Open an issue with what you did, what you expected, and what happened. A screenshot helps.
