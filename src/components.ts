import { defineComponent, type PropType, type VNodeChild } from "vue";
import { useConvert, useExchangeRate } from "./composables.js";

function formatMoney(
  amount: number,
  currency: string,
  decimals: number,
  locale?: string,
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

// Inline conversion display:
//   <Currency :amount="100" from="USD" to="EUR" />
// renders "€92.50" once the rate arrives. Useful for product prices,
// totals, and anywhere a single converted value needs to land in a
// template.
//
// Slots:
//   #loading           — shown while the conversion is in flight (default "…")
//   #error="{ error }" — shown on failure; if omitted, falls back to the
//                        unconverted amount in `from` so layouts don't collapse
export const Currency = defineComponent({
  name: "Currency",
  props: {
    amount: { type: Number, required: true },
    from: { type: String, default: "USD" },
    to: { type: String, required: true },
    decimals: { type: Number, default: 2 },
    locale: { type: String as PropType<string | undefined>, default: undefined },
  },
  setup(props, { slots }) {
    const { data, error, isLoading } = useConvert(
      () => props.from,
      () => props.to,
      () => props.amount,
    );
    return (): VNodeChild => {
      if (isLoading.value) return slots.loading ? slots.loading() : "…";
      if (error.value) {
        if (slots.error) return slots.error({ error: error.value });
        return formatMoney(props.amount, props.from, props.decimals, props.locale);
      }
      if (data.value === undefined) return slots.loading ? slots.loading() : "…";
      return formatMoney(data.value, props.to, props.decimals, props.locale);
    };
  },
});

// Renders a bare exchange-rate number:
//   <Rate from="EUR" to="USD" />
// renders "1.0823" once it arrives. Use this for ticker / dashboard
// surfaces where you want the raw rate, not a converted amount.
//
// Slots:
//   #loading           — shown while loading (default "…")
//   #error="{ error }" — shown on failure; if omitted, keeps showing the
//                        loading placeholder
export const Rate = defineComponent({
  name: "Rate",
  props: {
    from: { type: String, required: true },
    to: { type: String, required: true },
    decimals: { type: Number, default: 4 },
    locale: { type: String as PropType<string | undefined>, default: undefined },
  },
  setup(props, { slots }) {
    const { data, error, isLoading } = useExchangeRate(
      () => props.from,
      () => props.to,
    );
    const placeholder = (): VNodeChild => (slots.loading ? slots.loading() : "…");
    return (): VNodeChild => {
      if (isLoading.value) return placeholder();
      if (error.value) {
        if (slots.error) return slots.error({ error: error.value });
        return placeholder();
      }
      if (data.value === undefined) return placeholder();
      return new Intl.NumberFormat(props.locale, {
        minimumFractionDigits: props.decimals,
        maximumFractionDigits: props.decimals,
      }).format(data.value);
    };
  },
});
