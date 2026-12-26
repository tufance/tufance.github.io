export interface Rates {
  usdtry: number;
  eurtry: number;
  gramAltin: number;
  btcTRY: number;
  ethTRY: number;
  bist100: number;
}

export interface RatesWithPrevious {
  rates: Rates;
  /** Same rates at the previous close; null when Yahoo omits one of them. */
  previous: Rates | null;
}

export interface PriceEntry {
  price: number;
  currency: "TRY" | "USD" | "EUR" | "GBP";
  source: "yahoo" | "tefas";
  tryEquiv?: number;
  /** Close of the trading day before `priceDate`, in `currency`. */
  prevClose?: number;
  /** `prevClose` converted with the previous close of the FX rate. */
  prevTryEquiv?: number;
  /** Trading day of `price` (YYYY-MM-DD, exchange time). */
  priceDate?: string;
}

export interface PricesResponse {
  updatedAt: string;
  rates: Rates | null;
  prevRates: Rates | null;
  prices: Record<string, PriceEntry>;
  errors: Record<string, string>;
}

export interface YahooQuote {
  price: number;
  currency: "TRY" | "USD" | "EUR" | "GBP";
  prevClose?: number;
  priceDate?: string;
}

export interface TefasQuote {
  price: number;
  prevClose?: number;
  priceDate: string;
}

export interface Env {
  ALLOWED_ORIGIN: string;
  CF_TEAM_NAME: string;
  CF_ACCESS_AUD: string;
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  DB: D1Database;
}

export interface PortfolioRow {
  email: string;
  data: string;
  updated_at: string;
}

export interface PortfolioResponse {
  email: string;
  data: Record<string, unknown> | null;
  updatedAt: string | null;
}
