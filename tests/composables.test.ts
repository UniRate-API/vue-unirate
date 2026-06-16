import { describe, expect, it } from "vitest";
import { ref } from "vue";
import { UniRateClient } from "../src/client.js";
import {
  useConvert,
  useCurrencies,
  useExchangeRate,
  useHistoricalRate,
  useRates,
} from "../src/composables.js";
import { makeFetch } from "./mock-fetch.js";
import { flush, withSetup } from "./with-setup.js";

const clientFor = (routes: Parameters<typeof makeFetch>[0]) => {
  const { fetch, calls } = makeFetch(routes);
  return { client: new UniRateClient({ apiKey: "k", fetch }), calls };
};

describe("useExchangeRate", () => {
  it("resolves to a number", async () => {
    const { client } = clientFor({ "/api/rates": { body: { rate: "0.92" } } });
    const { result, unmount } = withSetup(() =>
      useExchangeRate("USD", "EUR", { client }),
    );
    expect(result.isLoading.value).toBe(true);
    await flush();
    expect(result.isLoading.value).toBe(false);
    expect(result.data.value).toBe(0.92);
    expect(result.error.value).toBeUndefined();
    unmount();
  });

  it("surfaces errors with the right subclass name", async () => {
    const { client } = clientFor({
      "/api/rates": { status: 401, body: { error: "bad" } },
    });
    const { result, unmount } = withSetup(() =>
      useExchangeRate("USD", "EUR", { client }),
    );
    await flush();
    expect(result.isLoading.value).toBe(false);
    expect(result.error.value?.name).toBe("AuthenticationError");
    expect(result.data.value).toBeUndefined();
    unmount();
  });

  it("respects enabled=false (no fetch fires)", async () => {
    const { client, calls } = clientFor({ "/api/rates": { body: { rate: "1" } } });
    const { result, unmount } = withSetup(() =>
      useExchangeRate("USD", "EUR", { client, enabled: false }),
    );
    await flush(30);
    expect(calls).toHaveLength(0);
    expect(result.isLoading.value).toBe(true);
    unmount();
  });

  it("refetches reactively when a ref arg changes", async () => {
    const { client, calls } = clientFor({ "/api/rates": { body: { rate: "0.92" } } });
    const to = ref("EUR");
    const { unmount } = withSetup(() => useExchangeRate("USD", to, { client }));
    await flush();
    expect(calls).toHaveLength(1);
    to.value = "GBP";
    await flush();
    expect(calls).toHaveLength(2);
    expect(calls[0]).toMatch(/to=EUR/);
    expect(calls[1]).toMatch(/to=GBP/);
    unmount();
  });

  it("starts fetching when enabled flips true", async () => {
    const { client, calls } = clientFor({ "/api/rates": { body: { rate: "1" } } });
    const enabled = ref(false);
    const { unmount } = withSetup(() =>
      useExchangeRate("USD", "EUR", { client, enabled }),
    );
    await flush(20);
    expect(calls).toHaveLength(0);
    enabled.value = true;
    await flush();
    expect(calls).toHaveLength(1);
    unmount();
  });
});

describe("useRates", () => {
  it("returns the full map for a base", async () => {
    const { client } = clientFor({
      "/api/rates": { body: { rates: { EUR: "0.92", GBP: "0.80" } } },
    });
    const { result, unmount } = withSetup(() => useRates("USD", { client }));
    await flush();
    expect(result.data.value).toEqual({ EUR: 0.92, GBP: 0.8 });
    unmount();
  });
});

describe("useConvert", () => {
  it("returns the converted amount", async () => {
    const { client } = clientFor({ "/api/convert": { body: { result: "92.50" } } });
    const { result, unmount } = withSetup(() =>
      useConvert("USD", "EUR", 100, { client }),
    );
    await flush();
    expect(result.data.value).toBe(92.5);
    unmount();
  });

  it("reacts to an amount ref", async () => {
    const { client, calls } = clientFor({
      "/api/convert": { body: { result: "92.50" } },
    });
    const amount = ref(100);
    const { unmount } = withSetup(() =>
      useConvert("USD", "EUR", amount, { client }),
    );
    await flush();
    amount.value = 250;
    await flush();
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatch(/amount=250/);
    unmount();
  });
});

describe("useCurrencies", () => {
  it("returns the array", async () => {
    const { client } = clientFor({
      "/api/currencies": { body: { currencies: ["USD", "EUR"] } },
    });
    const { result, unmount } = withSetup(() => useCurrencies({ client }));
    await flush();
    expect(result.data.value).toEqual(["USD", "EUR"]);
    unmount();
  });
});

describe("useHistoricalRate", () => {
  it("returns the rate at a date", async () => {
    const { client } = clientFor({
      "/api/historical/rates": { body: { rate: "0.85" } },
    });
    const { result, unmount } = withSetup(() =>
      useHistoricalRate("2024-01-01", "USD", "EUR", 1, { client }),
    );
    await flush();
    expect(result.data.value).toBe(0.85);
    unmount();
  });

  it("propagates Pro-required errors", async () => {
    const { client } = clientFor({
      "/api/historical/rates": { status: 403, body: { error: "Pro only" } },
    });
    const { result, unmount } = withSetup(() =>
      useHistoricalRate("2020-01-01", "USD", "EUR", 1, { client }),
    );
    await flush();
    expect(result.error.value?.name).toBe("ProRequiredError");
    unmount();
  });
});

describe("refetch()", () => {
  it("re-runs the request when called", async () => {
    let counter = 0;
    const sequentialFetch = (async () => {
      counter += 1;
      return new Response(JSON.stringify({ rate: counter }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof globalThis.fetch;
    const client = new UniRateClient({ apiKey: "k", fetch: sequentialFetch });
    const { result, unmount } = withSetup(() =>
      useExchangeRate("USD", "EUR", { client }),
    );
    await flush();
    expect(result.data.value).toBe(1);
    result.refetch();
    await flush();
    expect(result.data.value).toBe(2);
    unmount();
  });
});

describe("scope disposal", () => {
  it("aborts the in-flight request on unmount", async () => {
    const { client, calls } = clientFor({
      "/api/rates": { delay: 5_000, body: { rate: "1" } },
    });
    const { result, unmount } = withSetup(() =>
      useExchangeRate("USD", "EUR", { client }),
    );
    expect(calls).toHaveLength(1);
    unmount();
    await flush(20);
    // Request was aborted before it resolved: state never settled.
    expect(result.isLoading.value).toBe(true);
    expect(result.data.value).toBeUndefined();
  });
});
