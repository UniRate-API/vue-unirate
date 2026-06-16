import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { describe, expect, it } from "vitest";
import { UniRateClient } from "../src/client.js";
import { Currency, Rate } from "../src/components.js";
import { createUniRate } from "../src/plugin.js";
import { makeFetch } from "./mock-fetch.js";
import { flush } from "./with-setup.js";

// Intl.NumberFormat with style:"currency" inserts U+00A0 (NBSP) between
// symbol and amount. Normalize to a plain space so assertions stay readable.
const norm = (s: string) => s.replace(/ /g, " ");

const mountWith = (
  routes: Parameters<typeof makeFetch>[0],
  render: () => ReturnType<typeof h>,
) => {
  const { fetch, calls } = makeFetch(routes);
  const client = new UniRateClient({ apiKey: "k", fetch });
  const wrapper = mount(defineComponent({ render }), {
    global: { plugins: [createUniRate(client)] },
  });
  return { wrapper, calls };
};

describe("<Currency />", () => {
  it("renders the loading placeholder, then the converted amount", async () => {
    const { wrapper } = mountWith(
      { "/api/convert": { body: { result: "92.50" } } },
      () => h(Currency, { amount: 100, from: "USD", to: "EUR", locale: "en-US" }),
    );
    expect(norm(wrapper.text())).toBe("…");
    await flush();
    expect(norm(wrapper.text())).toBe("€92.50");
  });

  it("defaults from to USD", async () => {
    const { wrapper, calls } = mountWith(
      { "/api/convert": { body: { result: "92.50" } } },
      () => h(Currency, { amount: 100, to: "EUR", locale: "en-US" }),
    );
    await flush();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatch(/from=USD/);
    expect(norm(wrapper.text())).toBe("€92.50");
  });

  it("renders the unconverted amount as a graceful fallback on error", async () => {
    const { wrapper } = mountWith(
      { "/api/convert": { status: 401, body: { error: "bad" } } },
      () => h(Currency, { amount: 100, from: "USD", to: "EUR", locale: "en-US" }),
    );
    await flush();
    expect(norm(wrapper.text())).toBe("$100.00");
  });

  it("uses the #error slot when provided", async () => {
    const { wrapper } = mountWith(
      { "/api/convert": { status: 401, body: { error: "bad" } } },
      () =>
        h(
          Currency,
          { amount: 100, from: "USD", to: "EUR" },
          { error: ({ error }: { error: Error }) => h("span", `err:${error.name}`) },
        ),
    );
    await flush();
    expect(wrapper.text()).toBe("err:AuthenticationError");
  });

  it("respects a custom #loading slot", async () => {
    const { wrapper } = mountWith(
      { "/api/convert": { delay: 1000, body: { result: "1" } } },
      () =>
        h(
          Currency,
          { amount: 1, from: "USD", to: "EUR" },
          { loading: () => h("span", "spin") },
        ),
    );
    expect(wrapper.text()).toBe("spin");
  });

  it("respects decimals override", async () => {
    const { wrapper } = mountWith(
      { "/api/convert": { body: { result: "92.567" } } },
      () =>
        h(Currency, {
          amount: 100,
          from: "USD",
          to: "EUR",
          decimals: 3,
          locale: "en-US",
        }),
    );
    await flush();
    expect(norm(wrapper.text())).toBe("€92.567");
  });
});

describe("<Rate />", () => {
  it("renders the formatted rate", async () => {
    const { wrapper } = mountWith(
      { "/api/rates": { body: { rate: "1.0823" } } },
      () => h(Rate, { from: "EUR", to: "USD", locale: "en-US" }),
    );
    await flush();
    expect(wrapper.text()).toBe("1.0823");
  });

  it("respects decimals", async () => {
    const { wrapper } = mountWith(
      { "/api/rates": { body: { rate: "1.082345" } } },
      () => h(Rate, { from: "EUR", to: "USD", decimals: 2, locale: "en-US" }),
    );
    await flush();
    expect(wrapper.text()).toBe("1.08");
  });

  it("keeps the placeholder on error by default", async () => {
    const { wrapper } = mountWith(
      { "/api/rates": { status: 401, body: { error: "bad" } } },
      () => h(Rate, { from: "EUR", to: "USD", locale: "en-US" }),
    );
    await flush();
    expect(wrapper.text()).toBe("…");
  });
});
