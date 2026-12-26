import { describe, it, expect } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "./setup";
import { fetchUsdTryClose, fetchYahooQuote } from "../src/yahoo";

describe("fetchYahooQuote", () => {
  it("returns price and currency for a valid Yahoo symbol", async () => {
    server.use(
      http.get("https://query1.finance.yahoo.com/v8/finance/chart/THYAO.IS", () =>
        HttpResponse.json({
          chart: {
            result: [
              {
                meta: {
                  regularMarketPrice: 332.0,
                  currency: "TRY",
                },
              },
            ],
            error: null,
          },
        })
      )
    );

    const quote = await fetchYahooQuote("THYAO.IS");
    expect(quote).toEqual({ price: 332.0, currency: "TRY" });
  });

  it("returns the previous close and the trading day in exchange time", async () => {
    server.use(
      http.get("https://query1.finance.yahoo.com/v8/finance/chart/AAPL", () =>
        HttpResponse.json({
          chart: {
            result: [{ meta: {
              regularMarketPrice: 345.67, currency: "USD", previousClose: 342.43,
              regularMarketTime: Date.UTC(2026, 11, 25, 1) / 1000, gmtoffset: -18000,
            } }],
            error: null,
          },
        })
      )
    );
    expect(await fetchYahooQuote("AAPL")).toEqual({
      price: 345.67, currency: "USD", prevClose: 342.43, priceDate: "2026-12-24",
    });
  });

  it("throws symbol_not_found when Yahoo returns empty result", async () => {
    server.use(
      http.get("https://query1.finance.yahoo.com/v8/finance/chart/XYZ.IS", () =>
        HttpResponse.json({ chart: { result: null, error: { code: "Not Found" } } })
      )
    );
    await expect(fetchYahooQuote("XYZ.IS")).rejects.toThrow("symbol_not_found");
  });

  it("throws yahoo_http_429 when rate-limited", async () => {
    server.use(
      http.get("https://query1.finance.yahoo.com/v8/finance/chart/RATE.IS", () =>
        HttpResponse.json({}, { status: 429 })
      )
    );
    await expect(fetchYahooQuote("RATE.IS")).rejects.toThrow("yahoo_http_429");
  });

  it("throws on unsupported currency", async () => {
    server.use(
      http.get("https://query1.finance.yahoo.com/v8/finance/chart/JPY.T", () =>
        HttpResponse.json({
          chart: {
            result: [{ meta: { regularMarketPrice: 100, currency: "JPY" } }],
            error: null,
          },
        })
      )
    );
    await expect(fetchYahooQuote("JPY.T")).rejects.toThrow("yahoo_unsupported_currency_JPY");
  });
});

describe("fetchUsdTryClose", () => {
  const bars = (timestamp: number[], close: Array<number | null>) =>
    server.use(
      http.get("https://query1.finance.yahoo.com/v8/finance/chart/TRY=X", () =>
        HttpResponse.json({ chart: { result: [{ timestamp, indicators: { quote: [{ close }] } }] } })
      )
    );
  const at = (iso: string) => Date.parse(iso) / 1000;

  it("uses the close of the trade date, not a later one", async () => {
    bars([at("2026-12-17T00:00Z"), at("2026-12-18T00:00Z"), at("2026-12-21T00:00Z")], [51.2, 51.4, 51.3]);
    expect(await fetchUsdTryClose("2026-12-18")).toEqual({ rate: 51.4, rateDate: "2026-12-18" });
  });

  it("falls back to the last trading day on weekends and skips empty bars", async () => {
    bars([at("2026-12-17T00:00Z"), at("2026-12-18T00:00Z"), at("2026-12-21T00:00Z")], [51.2, null, 51.3]);
    expect(await fetchUsdTryClose("2026-12-20")).toEqual({ rate: 51.2, rateDate: "2026-12-17" });
  });

  it("reads summer bars, stamped 23:00 UTC the day before, as their own date", async () => {
    bars([at("2026-07-13T23:00Z"), at("2026-07-14T23:00Z")], [46.1, 46.2]);
    expect(await fetchUsdTryClose("2026-07-14")).toEqual({ rate: 46.1, rateDate: "2026-07-14" });
  });

  it("throws when there is no close on or before the date", async () => {
    bars([], []);
    await expect(fetchUsdTryClose("2026-12-18")).rejects.toThrow("rate_not_found");
  });
});
