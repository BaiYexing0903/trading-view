# Pulse — Exness live market chart

React, TypeScript and TradingView Lightweight Charts with a server-side Exness ticks proxy.

## Local development

Create `.env` from `.env.example`, then add credentials from Exness Key Management. The API key needs Trading read access to the account. The Gateway URL is the HTTPS host shown in the Key Management DNS widget.

```sh
npm install
npm run dev:server
```

In a second terminal:

```sh
npm run dev
```

The server resolves and caches the account Access Point, signs requests and the WebSocket handshake with Ed25519, then relays live bid/ask ticks to the browser. The private key stays server-side. Configure `EXNESS_INSTRUMENTS` with instruments available for your account.

The Exness ticks stream does not provide historical candles or traded volume. The chart aggregates candles locally from the first tick received for the selected interval; after changing intervals or instruments it starts a new local candle series.

## Production

```sh
npm run build
npm start
```

Set the same environment variables for the production server. `PORT` defaults to `3000`.
