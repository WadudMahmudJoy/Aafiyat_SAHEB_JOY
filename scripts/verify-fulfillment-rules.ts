import assert from "node:assert/strict";
import { available, steps, trackingPrefix } from "../src/lib/fulfillment-rules";
import { fulfillmentStates, parseOrderFilters } from "../src/lib/order-validation";

for (const status of fulfillmentStates) {
  assert.equal(parseOrderFilters({fulfillment:status}).fulfillment, status);
  const cod = available(status,true,false,[]);
  const prepaid = available(status,false,true,[]);
  for (const [action, [from]] of Object.entries(steps)) {
    assert.equal(cod.some(a=>a===action),status===from);
    assert.equal(prepaid.some(a=>a===action),status===from);
  }
  assert.equal(cod.includes("cancel"),["unfulfilled","confirmed","processing","packed"].includes(status));
  assert.equal(cod.includes("collect"),status==="delivered");
  assert(!prepaid.includes("collect"));
  assert.deepEqual(available(status,true,false,[],"sku"),[]);
}
const options = (action:string) => available("delivered",false,true,
  [{variantId:"other",action:"approve"},{variantId:"sku",action}],"sku");
assert.deepEqual(available("delivered",false,true,[],"sku"),["request_return","request_exchange"]);
for (const kind of ["request_exchange","request_return"]) assert.deepEqual(options(kind),["approve","reject"]);
assert.deepEqual(options("approve"),["restock","quarantine"]);
for (const end of ["reject","restock","quarantine"]) assert.deepEqual(options(end),[]);
assert(trackingPrefix("https://parcel.example.invalid/track/"));
for (const base of ["http://example.invalid/", "https://127.0.0.1/", "https://example.invalid/?url=",
  "https://user@example.invalid/", "https://example.invalid/../", "javascript:void(0)"]) assert(!trackingPrefix(base));
console.log("PASS transitions, COD collection, line decisions, filters and courier prefix rules");
