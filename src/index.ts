export {
  AuthenticationError,
  InvalidCurrencyError,
  InvalidRequestError,
  ProRequiredError,
  RateLimitError,
  UniRateClient,
  UniRateError,
  type HistoricalLimitsResponse,
  type UniRateClientOptions,
  type VATEntry,
  type VATRateOne,
  type VATRatesAll,
} from "./client.js";

export {
  createUniRate,
  provideUniRate,
  uniRateClientKey,
  useUniRateClient,
  type UniRatePlugin,
} from "./plugin.js";

export {
  useConvert,
  useCurrencies,
  useExchangeRate,
  useHistoricalRate,
  useRates,
  type QueryState,
  type UseQueryOptions,
} from "./composables.js";

export { Currency, Rate } from "./components.js";
