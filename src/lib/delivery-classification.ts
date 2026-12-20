// The district is a customer declaration, never inferred from address text.
// An unconfirmed address can only be quoted when delivery is free.
export type District = "inside" | "outside";
export function delivery(quote: { free: boolean; fees: Record<District, string>; subtotal: string }, district?: District) {
  const shipping = quote.free ? "0" : district ? quote.fees[district] : null;
  return { shipping, payable: shipping === null ? null : String(BigInt(quote.subtotal) + BigInt(shipping)) };
}
