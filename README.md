# @unirate/vue

[![npm](https://img.shields.io/npm/v/@unirate/vue.svg)](https://www.npmjs.com/package/@unirate/vue)
[![ci](https://github.com/UniRate-API/vue-unirate/actions/workflows/ci.yml/badge.svg)](https://github.com/UniRate-API/vue-unirate/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Vue 3 composables and components for the [UniRate](https://unirateapi.com) currency-exchange API.

- `useExchangeRate(from, to)` — single rate
- `useRates(from)` — full rate table for a base
- `useConvert(from, to, amount)` — converted amount
- `useCurrencies()` — list of supported codes (~600)
- `useHistoricalRate(date, from, to)` — historical rate (Pro)
- `<Currency :amount from to />` — drop-in `€92.50`
- `<Rate from to />` — drop-in `1.0823`
- `createUniRate()` — one client for the whole app
- Zero runtime deps. Native `fetch`. AbortController cleanup on unmount.

Every composable argument may be a plain value, a `ref`, or a getter — the
request re-runs reactively when any of them change.

## Install

```sh
npm install @unirate/vue
# or
pnpm add @unirate/vue
# or
yarn add @unirate/vue
```

Peer dep: `vue ^3.3` (needs `toValue`, shipped in 3.3+). Requires Node 18.17+
for build/server use.

## Quickstart

Install the plugin once at the app root:

```ts
// main.ts
import { createApp } from "vue";
import { createUniRate } from "@unirate/vue";
import App from "./App.vue";

createApp(App)
  .use(createUniRate({ apiKey: import.meta.env.VITE_UNIRATE_API_KEY }))
  .mount("#app");
```

Then use composables and components anywhere in the tree:

```vue
<script setup lang="ts">
import { useExchangeRate, Currency } from "@unirate/vue";

const { data: rate, isLoading, error } = useExchangeRate("USD", "EUR");
</script>

<template>
  <p v-if="isLoading">Loading…</p>
  <p v-else-if="error">Couldn't load the rate.</p>
  <p v-else>
    1 USD = {{ rate }} EUR. Your total:
    <Currency :amount="42.99" from="USD" to="EUR" />
  </p>
</template>
```

Get a free API key at [unirateapi.com](https://unirateapi.com) — the free tier
covers latest rates and conversions for ~600 currencies including crypto.
Historical rates, time-series, and commodity feeds require Pro.

> **Where does the key live?** `@unirate/vue` runs in the browser, so the API
> key ships to the client. UniRate keys are scoped to the free/Pro tier you
> choose; if you need the key kept server-side, put a UniRate package that
> proxies it (`@unirate/nuxt`, `@unirate/next`, `@unirate/sveltekit`) in front,
> or pass a custom `baseUrl` pointing at your own proxy.

## Composables

Every composable returns the same shape — refs, so your template re-renders
when the request settles:

```ts
interface QueryState<T> {
  data: Ref<T | undefined>;     // settled value, undefined until first success
  error: Ref<Error | undefined>; // last error, undefined while healthy
  isLoading: Ref<boolean>;       // true until the first settle (first-paint skeletons)
  isFetching: Ref<boolean>;      // true whenever a request is in flight, incl. refetch
  refetch: () => void;           // imperatively re-run
}
```

### `useExchangeRate(from, to, options?)`

```ts
const { data: rate } = useExchangeRate("EUR", "USD");
// rate.value === 1.0823
```

### `useRates(from, options?)`

```ts
const { data: rates } = useRates("USD");
// rates.value === { EUR: 0.92, GBP: 0.80, JPY: 149.3, ... }
```

### `useConvert(from, to, amount, options?)`

```ts
const amount = ref(100);
const { data: converted } = useConvert("USD", "EUR", amount);
// converted.value === 92.5 — recomputes when amount.value changes
```

### `useCurrencies(options?)`

```ts
const { data: codes } = useCurrencies();
// codes.value === ["USD", "EUR", "GBP", ...] (~600 incl. crypto)
```

### `useHistoricalRate(date, from, to, amount?, options?)` — Pro

```ts
const { data, error } = useHistoricalRate("2024-01-01", "USD", "EUR");
// On the free tier this resolves error.value to a ProRequiredError.
```

### Reactive args + `enabled`

Arguments accept refs or getters, and `options.enabled` (also reactive) defers
the request until dependent state is ready:

```ts
const base = ref("USD");
const ready = ref(false);
const { data } = useRates(base, { enabled: ready });
// fires once ready.value flips true, and refires whenever base.value changes
```

`options.client` overrides the injected client for a single call (tests, or a
second UniRate account/proxy).

## Components

```vue
<template>
  <!-- "€92.50" once the rate arrives -->
  <Currency :amount="100" from="USD" to="EUR" />

  <!-- "1.0823" -->
  <Rate from="EUR" to="USD" />
</template>
```

Both accept `:decimals` and `:locale`. `<Currency>` defaults `from` to `"USD"`.
Customize the loading and error states with slots:

```vue
<Currency :amount="100" from="USD" to="EUR">
  <template #loading><Spinner /></template>
  <template #error="{ error }">—</template>
</Currency>
```

When `<Currency>` errors and no `#error` slot is given, it falls back to the
unconverted amount in `from` so layouts don't collapse. `<Rate>` falls back to
the loading placeholder.

## Imperative client

Need a rate outside a component (a Pinia action, a route guard)? Import the
zero-dep client directly:

```ts
import { UniRateClient } from "@unirate/vue/client";

const client = new UniRateClient({ apiKey: process.env.UNIRATE_API_KEY! });
const rate = await client.getRate("USD", "EUR"); // 0.92
```

## Errors

The client maps HTTP status codes to typed errors, all extending `UniRateError`:

| Status | Error | Meaning |
|---|---|---|
| 400 | `InvalidRequestError` | Bad parameters |
| 401 | `AuthenticationError` | Missing/invalid API key |
| 403 | `ProRequiredError` | Endpoint requires Pro |
| 404 | `InvalidCurrencyError` | Unknown currency / no data |
| 429 | `RateLimitError` | Rate limit exceeded |

## Security

- Zero runtime dependencies; `vue` is a peer provided by your app.
- Native `fetch` only — no transitive HTTP-client supply-chain surface.
- In-flight requests are aborted via `AbortController` on unmount.
- Published to npm with [provenance attestation](https://docs.npmjs.com/generating-provenance-statements).

## Part of the UniRate ecosystem

Official UniRate clients & framework integrations:
[Python](https://github.com/UniRate-API/unirate-api-python) ·
[Node](https://github.com/UniRate-API/unirate-api-nodejs) ·
[React](https://github.com/UniRate-API/react-unirate) ·
[Vue](https://github.com/UniRate-API/vue-unirate) ·
[Nuxt](https://github.com/UniRate-API/nuxt-unirate) ·
[Next.js](https://github.com/UniRate-API/next-unirate) ·
[SvelteKit](https://github.com/UniRate-API/sveltekit-unirate) ·
[NestJS](https://github.com/UniRate-API/nestjs-unirate) ·
[Astro](https://github.com/UniRate-API/astro-unirate) ·
[Eleventy](https://github.com/UniRate-API/eleventy-unirate) ·
[MCP server](https://github.com/UniRate-API/unirate-mcp)

<!-- unirate-ecosystem-footer:start -->
## UniRate ecosystem

UniRate ships official integrations for 40+ ecosystems, all maintained under the
[UniRate-API](https://github.com/UniRate-API) org.

**Core clients (9 languages)**
[Python](https://github.com/UniRate-API/unirate-api-python) ·
[Node.js / TypeScript](https://github.com/UniRate-API/unirate-api-nodejs) ·
[Go](https://github.com/UniRate-API/unirate-api-go) ·
[Rust](https://github.com/UniRate-API/unirate-api-rust) ·
[Java](https://github.com/UniRate-API/unirate-api-java) ·
[Ruby](https://github.com/UniRate-API/unirate-api-ruby) ·
[PHP](https://github.com/UniRate-API/unirate-api-php) ·
[.NET](https://github.com/UniRate-API/unirate-api-dotnet) ·
[Swift](https://github.com/UniRate-API/unirate-api-swift)

**JavaScript / TypeScript**
[React](https://github.com/UniRate-API/react-unirate) ·
[Next.js](https://github.com/UniRate-API/next-unirate) ·
[Remix](https://github.com/UniRate-API/remix-unirate) ·
[SvelteKit](https://github.com/UniRate-API/sveltekit-unirate) ·
[Vue](https://github.com/UniRate-API/vue-unirate) ·
[Angular](https://github.com/UniRate-API/angular-unirate) ·
[Nuxt](https://github.com/UniRate-API/nuxt-unirate) ·
[NestJS](https://github.com/UniRate-API/nestjs-unirate) ·
[tRPC](https://github.com/UniRate-API/trpc-unirate)

**Static-site generators**
[Astro](https://github.com/UniRate-API/astro-unirate) ·
[Eleventy](https://github.com/UniRate-API/eleventy-unirate) ·
[Hugo](https://github.com/UniRate-API/hugo-unirate) ·
[Jekyll](https://github.com/UniRate-API/jekyll-unirate)

**CMS & e-commerce**
[Wagtail](https://github.com/UniRate-API/wagtail-unirate) ·
[WordPress](https://github.com/UniRate-API/unirate-currency-converter) ·
[WooCommerce](https://github.com/UniRate-API/unirate-woocs) ·
[Drupal](https://github.com/UniRate-API/drupal-unirate) ·
[Strapi](https://github.com/UniRate-API/strapi-plugin-unirate) ·
[Medusa](https://github.com/UniRate-API/medusa-plugin-unirate) ·
[Symfony](https://github.com/UniRate-API/unirate-bundle) ·
[Laravel](https://github.com/UniRate-API/laravel-money-unirate) ·
[Directus](https://github.com/UniRate-API/directus-extension-unirate)

**Data, AI & backend**
[LangChain (Python)](https://github.com/UniRate-API/langchain-unirate) ·
[LangChain.js](https://github.com/UniRate-API/langchain-js-unirate) ·
[FastAPI](https://github.com/UniRate-API/fastapi-unirate) ·
[Flask](https://github.com/UniRate-API/flask-unirate) ·
[Django REST Framework](https://github.com/UniRate-API/djangorestframework-unirate) ·
[Apache Airflow](https://github.com/UniRate-API/airflow-provider-unirate) ·
[dbt](https://github.com/UniRate-API/dbt-unirate)

**Platform & tools**
[MCP server](https://github.com/UniRate-API/unirate-mcp) ·
[CLI](https://github.com/UniRate-API/unirate-cli) ·
[Cloudflare Workers](https://github.com/UniRate-API/cloudflare-workers-unirate) ·
[Home Assistant](https://github.com/UniRate-API/unirate-home-assistant) ·
[n8n](https://github.com/UniRate-API/n8n-nodes-unirate) ·
[Google Sheets](https://github.com/UniRate-API/unirate-sheets) ·
[VS Code](https://github.com/UniRate-API/vscode-unirate) ·
[Obsidian](https://github.com/UniRate-API/obsidian-currency)

**Money library bridges**
[money gem (Ruby)](https://github.com/UniRate-API/money-unirate-api) ·
[NodaMoney (.NET)](https://github.com/UniRate-API/UniRateApi.NodaMoney)

Get a free API key at [unirateapi.com](https://unirateapi.com).
<!-- unirate-ecosystem-footer:end -->

## License

MIT © [UniRate](https://unirateapi.com)