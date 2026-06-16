// Mount a throwaway component so a composable runs inside a real
// component instance + effect scope (so onScopeDispose / inject work).
// Returns the composable's result plus an `unmount` to trigger cleanup.
// Pattern from the Vue docs' "Testing Composables" guide.

import { createApp, type App } from "vue";

export function withSetup<T>(composable: () => T): {
  result: T;
  app: App;
  unmount: () => void;
} {
  let result!: T;
  const app = createApp({
    setup() {
      result = composable();
      return () => null;
    },
  });
  const root = document.createElement("div");
  app.mount(root);
  return { result, app, unmount: () => app.unmount() };
}

// Let pending microtasks (the fetch promise chain) flush.
export const flush = (ms = 0): Promise<void> =>
  new Promise((r) => setTimeout(r, ms));
