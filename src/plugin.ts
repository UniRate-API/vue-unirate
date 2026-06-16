import { inject, provide, type App, type InjectionKey } from "vue";
import { UniRateClient, UniRateError, type UniRateClientOptions } from "./client.js";

// Injection key carrying the shared UniRateClient down the component
// tree. Exported so advanced consumers can `provide`/`inject` it by
// hand, but most apps just `app.use(createUniRate({ apiKey }))`.
export const uniRateClientKey: InjectionKey<UniRateClient> = Symbol("unirate-client");

export interface UniRatePlugin {
  install(app: App): void;
}

// Install once at the app root:
//
//   app.use(createUniRate({ apiKey: import.meta.env.VITE_UNIRATE_API_KEY }))
//
// Every composable below reads its client from this provide; you can
// also pass `client` to a composable directly to override per-call
// (handy for tests or for hitting a second UniRate base URL). Accepts
// either client options or an already-constructed UniRateClient.
export function createUniRate(
  options: UniRateClientOptions | UniRateClient,
): UniRatePlugin {
  const client = options instanceof UniRateClient ? options : new UniRateClient(options);
  return {
    install(app: App) {
      app.provide(uniRateClientKey, client);
    },
  };
}

// `provide`-side helper for apps that wire the client inside a setup()
// (e.g. a layout component) rather than at the app root. Must be called
// from a component setup; returns the client so the same setup can use
// it immediately.
export function provideUniRate(
  options: UniRateClientOptions | UniRateClient,
): UniRateClient {
  const client = options instanceof UniRateClient ? options : new UniRateClient(options);
  provide(uniRateClientKey, client);
  return client;
}

// `inject`-side counterpart, used by every composable. Pass `override`
// to bypass injection entirely (tests, or a second account/proxy).
export function useUniRateClient(override?: UniRateClient): UniRateClient {
  if (override) return override;
  const client = inject(uniRateClientKey, null);
  if (!client) {
    throw new UniRateError(
      "useUniRateClient: no UniRate plugin installed — call app.use(createUniRate({ apiKey })) " +
        "(or provideUniRate(...) in a parent setup), or pass `client` to the composable directly.",
    );
  }
  return client;
}
