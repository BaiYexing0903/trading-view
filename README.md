# Aurum Terminal

Personal XAUUSD chart and market research dashboard.

## Start locally

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env`.
3. Fill in the provider credentials described below.
4. Start the API with `npm run server`.
5. In another terminal, start Vite with `npm run dev` and open the URL it prints.

For production, run `npm run build` then `npm start`. The Node server serves `dist/` and the API on the same port.

## Providers

- **Market candles:** Twelve Data `time_series` API. Set `TWELVE_DATA_API_KEY`. The default symbol is `XAU/USD`; set `TWELVE_DATA_SYMBOL` if your plan provides a different gold symbol. Candles refresh every 60 seconds when the chart is open. Check the selected plan's XAU/USD coverage, request limits, and delay before relying on the quote for execution.
- **News:** GDELT DOC API, queried for gold, XAU, bullion, Federal Reserve, and inflation stories from the last 24 hours. No key is required. Each result links to its publisher. This is a news search, not a verified economic calendar.
- **AI:** OpenAI-compatible Chat Completions endpoint. Set `OPENAI_API_KEY`, `OPENAI_BASE_URL` (defaults to `https://api.openai.com/v1`), and `OPENAI_MODEL`. The key stays on the server. The model receives recent candles and news metadata and returns research notes, not orders.
- **Trade plans:** Stored in this browser's localStorage. They persist across reloads in the same browser profile but are not synced across devices and are cleared if browser site data is removed.

Never commit `.env`. Do not treat model output or third-party spot quotes as broker execution prices.
