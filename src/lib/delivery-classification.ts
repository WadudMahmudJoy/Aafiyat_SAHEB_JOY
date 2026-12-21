import { freeShippingEligible } from "./business-rules";

// The district is a customer declaration, never inferred from address text.
export type District = "inside" | "outside";
type Terms = { enabled: boolean; inclusive: boolean; threshold: bigint; inside: bigint; outside: bigint };

export function shippingQuote(subtotal: bigint, discount: bigint, terms: Terms) {
  if (discount < BigInt(0) || discount > subtotal) throw new RangeError("Invalid merchandise discount");
  const net = subtotal - discount;
  const { enabled, inclusive, threshold, inside, outside } = terms;
  const free = (enabled && freeShippingEligible(net, threshold, inclusive)) ||
    (inside === BigInt(0) && outside === BigInt(0));
  return {
    subtotal: String(subtotal), discount: String(discount), free,
    fees: { inside: String(free ? 0 : inside), outside: String(free ? 0 : outside) },
    shipping: free ? "0" : null, payable: free ? String(net) : null,
  };
}

export function delivery(quote: Pick<ReturnType<typeof shippingQuote>, "free" | "fees" | "subtotal" | "discount">, district?: District) {
  const shipping = quote.free ? "0" : district ? quote.fees[district] : null;
  const net = BigInt(quote.subtotal) - BigInt(quote.discount);
  return { shipping, payable: shipping === null ? null : String(net + BigInt(shipping)) };
}
