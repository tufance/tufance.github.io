import type { YahooQuote } from "./types";

const YAHOO_BASE = "https://query1.finance.yahoo.com/v8/finance/chart";

interface YahooMeta {
  regularMarketPrice: number;
  currency: string;
  // Only the previous trading day's close when the request has no `range`;
  // with a range, Yahoo returns the close before that range instead.
  previousClose?: number;
  regularMarketTime?: number;
  gmtoffset?: number;
}

export async function fetchYahooQuote(symbol: string): Promise<YahooQuote> {
  const url = `${YAHOO_BASE}/${encodeURIComponent(symbol)}`;
  const res = await fetch(url, {
    headers: { "user-agent": "portfoy-api/1.0" },
  });
  if (!res.ok) throw new Error(`yahoo_http_${res.status}`);
  const data = (await res.json()) as {
    chart: { result: Array<{ meta: YahooMeta }> | null; error: unknown };
  };
  if (!data.chart.result?.[0]) throw new Error("symbol_not_found");
  const meta = data.chart.result[0].meta;
  const SUPPORTED: YahooQuote["currency"][] = ["TRY", "USD", "EUR", "GBP"];
  if (!SUPPORTED.includes(meta.currency as YahooQuote["currency"])) {
    throw new Error(`yahoo_unsupported_currency_${meta.currency}`);
  }
  return {
    price: meta.regularMarketPrice,
    currency: meta.currency as YahooQuote["currency"],
    ...(meta.previousClose && meta.previousClose > 0 ? { prevClose: meta.previousClose } : {}),
    ...(meta.regularMarketTime
      ? { priceDate: new Date((meta.regularMarketTime + (meta.gmtoffset ?? 0)) * 1000).toISOString().slice(0, 10) }
      : {}),
  };
}

const DAY_SEC = 86400;
// Yahoo stamps daily FX bars at midnight London time: 00:00 UTC in winter, 23:00 UTC
// of the day before in summer. Two hours later is the bar's own date in both cases.
const FX_BAR_SHIFT_SEC = 2 * 3600;

/** USD/TRY close on `date` (YYYY-MM-DD), or on the last trading day before it. */
export async function fetchUsdTryClose(date: string): Promise<{ rate: number; rateDate: string }> {
  const day = Date.parse(`${date}T00:00:00Z`) / 1000;
  const url = `${YAHOO_BASE}/TRY=X?period1=${day - 10 * DAY_SEC}&period2=${day + 2 * DAY_SEC}&interval=1d`;
  const res = await fetch(url, { headers: { "user-agent": "portfoy-api/1.0" } });
  if (!res.ok) throw new Error(`yahoo_http_${res.status}`);
  const data = (await res.json()) as {
    chart: { result: Array<{ timestamp?: number[]; indicators: { quote: Array<{ close?: Array<number | null> }> } }> | null };
  };
  const result = data.chart.result?.[0];
  const closes = result?.indicators.quote[0]?.close ?? [];
  const stamps = result?.timestamp ?? [];
  for (let i = stamps.length - 1; i >= 0; i--) {
    const rateDate = new Date((stamps[i] + FX_BAR_SHIFT_SEC) * 1000).toISOString().slice(0, 10);
    const rate = closes[i];
    if (rate && rateDate <= date) return { rate, rateDate };
  }
  throw new Error("rate_not_found");
}
