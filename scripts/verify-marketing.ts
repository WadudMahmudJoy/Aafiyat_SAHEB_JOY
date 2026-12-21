import assert from "node:assert/strict";
import { allocate, couponInput } from "../src/lib/offer-pricing";
import { parseCopy } from "../src/lib/storefront-settings";
import { offerPreview, parseOfferValue } from "../src/lib/business-rules";
import { delivery, shippingQuote } from "../src/lib/delivery-classification";

// No database or gateway access. Run with pnpm exec tsx scripts/verify-marketing.ts.
const money = BigInt;
for (let n=1;n<=30;n++) {
  const items=Array.from({length:n},(_,i)=>({id:String(i),gross:money(1+i*i)}));
  const base=items.reduce((sum,line)=>sum+line.gross,money(0));
  for(const savings of [money(1),base,base/money(3)+money(1)]) {
    const parts=allocate(items,savings,base);
    assert.deepEqual(parts,allocate([...items].reverse(),savings,base));
    assert.equal([...parts.values()].reduce((sum,d)=>sum+d),savings);
    for(const item of items) {
      const share=parts.get(item.id)!;
      assert(share>=money(0) && share<=item.gross);
    }
  }
}
assert.throws(()=>allocate([],money(1),money(1)));
assert.throws(()=>allocate([{id:"a",gross:money(1)}],money(2),money(1)));
assert.equal(couponInput.parse("  test-12_A "),"TEST-12_A");
for (const code of ["","a b","_a","a".repeat(41),"test*"]) assert(!couponInput.safeParse(code).success);
const eligible=money(325000);
assert.equal(offerPreview(eligible,"percentage",parseOfferValue("percentage","12.34")),money(40105));
assert.equal(offerPreview(eligible,"fixed",money(900000)),eligible);
const terms={threshold:money(500000),inside:money(10000),outside:money(15000),enabled:true,inclusive:false};
for(const discount of [89999,90000,90001]){
  const quote=shippingQuote(money(590000),money(discount),terms);
  assert.equal(quote.free,discount<90000);
  assert.equal(delivery(quote,"outside").payable,String(590000-discount+(discount<90000?0:15000)));
}
for(const url of ["javascript:test","https://facebook.com.other.invalid/user","https://facebook.com/user?x=1"])
  assert.throws(()=>parseCopy({facebook:url}));
assert.throws(()=>parseCopy({announcement:"<script>"}));
assert.equal(parseCopy({instagram:"https://www.instagram.com/example/"}).instagram,"https://www.instagram.com/example/");
console.log("PASS 90 line allocations, coupon normalization, fixed and percentage savings, net shipping and storefront copy");
