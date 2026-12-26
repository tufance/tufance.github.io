import { describe, it, expect, vi } from "vitest";
import { buildRates } from "../src/rates";
import type { YahooQuote } from "../src/types";

describe("buildRates", () => {
  it("assembles all six rates from the right Yahoo symbols", async () => {
    const yahoo = vi.fn(async (symbol: string): Promise<YahooQuote> => {
      const map: Record<string, YahooQuote> = {
        "TRY=X":    { price: 46.46,    currency: "TRY" },
        "EURTRY=X": { price: 52.95,    currency: "TRY" },
        "GC=F":     { price: 4127.5,   currency: "USD" },
        "BTC-USD":  { price: 64000,    currency: "USD" },
        "ETH-USD":  { price: 1745,     currency: "USD" },
        "XU100.IS": { price: 14620,    currency: "TRY" },
      };
      const q = map[symbol];
      if (!q) throw new Error("symbol_not_found");
      return q;
    });

    const { rates, previous } = await buildRates(yahoo);

    expect(rates.usdtry).toBe(46.46);
    expect(rates.eurtry).toBe(52.95);
    expect(rates.bist100).toBe(14620);
    expect(rates.gramAltin).toBeCloseTo((4127.5 / 31.1035) * 46.46, 2);
    expect(rates.btcTRY).toBe(64000 * 46.46);
    expect(rates.ethTRY).toBe(1745 * 46.46);

    expect(yahoo).toHaveBeenCalledTimes(6);
    expect(previous).toBeNull();
  });

  it("builds previous-close rates with the previous close of the dollar", async () => {
    const prev: Record<string, number> = {
      "TRY=X": 40, "EURTRY=X": 50, "GC=F": 3110.35, "BTC-USD": 1000, "ETH-USD": 100, "XU100.IS": 9000,
    };
    const { previous } = await buildRates(async (s) => ({ price: 1, currency: "USD", prevClose: prev[s] }));
    expect(previous).toMatchObject({ usdtry: 40, eurtry: 50, btcTRY: 40000, ethTRY: 4000, bist100: 9000 });
    expect(previous!.gramAltin).toBeCloseTo(4000, 6);
  });

  it("propagates failure if usdtry fails (rates unusable without it)", async () => {
    const yahoo = vi.fn(async (sym: string): Promise<YahooQuote> => {
      if (sym === "TRY=X") throw new Error("yahoo_http_503");
      return { price: 100, currency: "USD" };
    });
    await expect(buildRates(yahoo)).rejects.toThrow();
  });
});
