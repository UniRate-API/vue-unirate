import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { describe, expect, it } from "vitest";
import { UniRateClient, UniRateError } from "../src/client.js";
import { useExchangeRate } from "../src/composables.js";
import { createUniRate, provideUniRate, useUniRateClient } from "../src/plugin.js";
import { makeFetch } from "./mock-fetch.js";
import { flush } from "./with-setup.js";

describe("createUniRate plugin", () => {
  it("provides a client that composables pick up via injection", async () => {
    const { fetch } = makeFetch({ "/api/rates": { body: { rate: "1.5" } } });
    let captured: number | undefined;
    const Child = defineComponent({
      setup() {
        const { data } = useExchangeRate("USD", "EUR");
        return () => {
          captured = data.value;
          return h("div", String(data.value ?? ""));
        };
      },
    });
    mount(Child, {
      global: { plugins: [createUniRate({ apiKey: "k", fetch })] },
    });
    await flush();
    expect(captured).toBe(1.5);
  });

  it("accepts an already-constructed client", async () => {
    const { fetch } = makeFetch({ "/api/rates": { body: { rate: "2" } } });
    const client = new UniRateClient({ apiKey: "k", fetch });
    let captured: number | undefined;
    const Child = defineComponent({
      setup() {
        const { data } = useExchangeRate("USD", "EUR");
        return () => {
          captured = data.value;
          return h("div");
        };
      },
    });
    mount(Child, { global: { plugins: [createUniRate(client)] } });
    await flush();
    expect(captured).toBe(2);
  });
});

describe("useUniRateClient", () => {
  it("throws if no plugin is installed and no override is passed", () => {
    const Bad = defineComponent({
      setup() {
        useUniRateClient();
        return () => h("div");
      },
    });
    expect(() => mount(Bad)).toThrow(/no UniRate plugin installed/);
  });

  it("an explicit override beats injection", async () => {
    const { fetch } = makeFetch({ "/api/rates": { body: { rate: "9" } } });
    const override = new UniRateClient({ apiKey: "x", fetch });
    let captured: number | undefined;
    const Child = defineComponent({
      setup() {
        const { data } = useExchangeRate("USD", "EUR", { client: override });
        return () => {
          captured = data.value;
          return h("div");
        };
      },
    });
    // No plugin installed; the override carries the call.
    mount(Child);
    await flush();
    expect(captured).toBe(9);
  });
});

describe("provideUniRate", () => {
  it("wires a client from a parent setup for descendants", async () => {
    const { fetch } = makeFetch({ "/api/rates": { body: { rate: "3.3" } } });
    let captured: number | undefined;
    const Child = defineComponent({
      setup() {
        const { data } = useExchangeRate("USD", "EUR");
        return () => {
          captured = data.value;
          return h("div");
        };
      },
    });
    const Parent = defineComponent({
      setup() {
        provideUniRate({ apiKey: "k", fetch });
        return () => h(Child);
      },
    });
    mount(Parent);
    await flush();
    expect(captured).toBe(3.3);
  });
});

describe("UniRateError export", () => {
  it("is the base error class", () => {
    expect(new UniRateError("x")).toBeInstanceOf(Error);
  });
});
