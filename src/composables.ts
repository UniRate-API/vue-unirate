import {
  onScopeDispose,
  ref,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
} from "vue";
import type { UniRateClient } from "./client.js";
import { useUniRateClient } from "./plugin.js";

// Same shape every composable returns. Refs, not plain values, so a
// template re-renders when the request settles. Mirrors the ergonomics
// of @unirate/react's hooks (data/error/isLoading/isFetching/refetch),
// adapted to Vue's reactivity: arguments may be plain values, refs, or
// getters, and the request re-runs reactively when any of them change.
export interface QueryState<T> {
  // The settled value, or undefined until the first success.
  data: Ref<T | undefined>;
  // The last error, or undefined while healthy.
  error: Ref<Error | undefined>;
  // true until the first request settles (success or error). Stays
  // false across subsequent refetches — use it for first-paint skeletons.
  isLoading: Ref<boolean>;
  // true whenever a request is in flight, including refetches.
  isFetching: Ref<boolean>;
  // Imperatively re-run the current request.
  refetch: () => void;
}

export interface UseQueryOptions {
  // Override the client for this call. Useful in tests, or when you
  // genuinely need to hit two different UniRate accounts/proxies from
  // the same component tree.
  client?: UniRateClient;
  // While false, skip the request entirely. Reactive — flip it to true
  // once dependent state is ready (e.g. another query's `data` arrives).
  enabled?: MaybeRefOrGetter<boolean>;
}

function useQuery<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  source: () => unknown,
  enabled: MaybeRefOrGetter<boolean> = true,
): QueryState<T> {
  const data = shallowRef<T | undefined>(undefined);
  const error = shallowRef<Error | undefined>(undefined);
  const isLoading = ref(true);
  const isFetching = ref(false);

  let controller: AbortController | undefined;

  const run = () => {
    controller?.abort();
    const ctrl = new AbortController();
    controller = ctrl;
    isFetching.value = true;
    error.value = undefined;
    fetcher(ctrl.signal).then(
      (result) => {
        if (ctrl.signal.aborted) return;
        data.value = result;
        error.value = undefined;
        isLoading.value = false;
        isFetching.value = false;
      },
      (err: unknown) => {
        if (ctrl.signal.aborted) return;
        error.value = err instanceof Error ? err : new Error(String(err));
        isLoading.value = false;
        isFetching.value = false;
      },
    );
  };

  // Re-run whenever a tracked source value or `enabled` changes. The
  // getter reads both so watch tracks them; returning a fresh array is
  // fine — watch still only fires when a tracked dep actually changes.
  watch(
    () => [source(), toValue(enabled)] as const,
    () => {
      if (!toValue(enabled)) {
        controller?.abort();
        controller = undefined;
        data.value = undefined;
        error.value = undefined;
        isLoading.value = true;
        isFetching.value = false;
        return;
      }
      run();
    },
    { immediate: true },
  );

  // Abort an in-flight request when the owning component unmounts (or
  // the effect scope is otherwise disposed).
  onScopeDispose(() => controller?.abort());

  const refetch = () => {
    if (toValue(enabled)) run();
  };

  return { data, error, isLoading, isFetching, refetch };
}

export function useExchangeRate(
  from: MaybeRefOrGetter<string>,
  to: MaybeRefOrGetter<string>,
  options: UseQueryOptions = {},
): QueryState<number> {
  const client = useUniRateClient(options.client);
  return useQuery<number>(
    async (signal) => (await client.getRate(toValue(from), toValue(to), signal)) as number,
    () => [toValue(from), toValue(to)],
    options.enabled,
  );
}

export function useRates(
  from: MaybeRefOrGetter<string>,
  options: UseQueryOptions = {},
): QueryState<Record<string, number>> {
  const client = useUniRateClient(options.client);
  return useQuery<Record<string, number>>(
    async (signal) =>
      (await client.getRate(toValue(from), undefined, signal)) as Record<string, number>,
    () => [toValue(from)],
    options.enabled,
  );
}

export function useConvert(
  from: MaybeRefOrGetter<string>,
  to: MaybeRefOrGetter<string>,
  amount: MaybeRefOrGetter<number>,
  options: UseQueryOptions = {},
): QueryState<number> {
  const client = useUniRateClient(options.client);
  return useQuery<number>(
    (signal) => client.convert(toValue(to), toValue(amount), toValue(from), signal),
    () => [toValue(from), toValue(to), toValue(amount)],
    options.enabled,
  );
}

export function useCurrencies(options: UseQueryOptions = {}): QueryState<string[]> {
  const client = useUniRateClient(options.client);
  return useQuery<string[]>(
    (signal) => client.listCurrencies(signal),
    () => [],
    options.enabled,
  );
}

export function useHistoricalRate(
  date: MaybeRefOrGetter<string>,
  from: MaybeRefOrGetter<string>,
  to: MaybeRefOrGetter<string>,
  amount: MaybeRefOrGetter<number> = 1,
  options: UseQueryOptions = {},
): QueryState<number> {
  const client = useUniRateClient(options.client);
  return useQuery<number>(
    async (signal) =>
      (await client.getHistoricalRate(
        toValue(date),
        toValue(amount),
        toValue(from),
        toValue(to),
        signal,
      )) as number,
    () => [toValue(date), toValue(from), toValue(to), toValue(amount)],
    options.enabled,
  );
}
