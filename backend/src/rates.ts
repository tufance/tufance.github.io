import type { Rates, RatesWithPrevious, YahooQuote } from "./types";

export type YahooFetcher = (symbol: string) => Promise<YahooQuote>;

const OUNCE_TO_GRAM = 31.1035;

export async function buildRates(fetchQuote: YahooFetcher): Promise<RatesWithPrevious> {
  const symbols = ["TRY=X", "EURTRY=X", "GC=F", "BTC-USD", "ETH-USD", "XU100.IS"] as const;
  const quotes = await Promise.all(symbols.map((s) => fetchQuote(s)));
  const previous = quotes.map((q) => q.prevClose);

  return {
    rates: toRates(quotes.map((q) => q.price)),
    previous: previous.every((p): p is number => p !== undefined) ? toRates(previous) : null,
  };
}

function toRates([usd, eur, goldOz, btc, eth, bist]: number[]): Rates {
  return {
    usdtry: usd,
    eurtry: eur,
    gramAltin: (goldOz / OUNCE_TO_GRAM) * usd,
    btcTRY: btc * usd,
    ethTRY: eth * usd,
    bist100: bist,
  };
}
