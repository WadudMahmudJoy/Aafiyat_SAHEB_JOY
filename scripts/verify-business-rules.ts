import assert from "node:assert/strict";
import { minorUnits,freeShippingEligible,publicStockStatus,plainText,internalDestination,strictBusinessFields,parseOfferValue,offerPreview,withinOfferSchedule,INITIAL_BUSINESS_POLICY } from "../src/lib/business-rules";
import { delivery, shippingQuote } from "../src/lib/delivery-classification";
let passed=0;
function check(name:string,run:()=>void){run();passed++;console.log("PASS: "+name);}
check("strict greater-than shipping boundary and configurable exact threshold",()=>{
  const threshold=minorUnits("5000");
  assert.equal(threshold.toString(),"500000");
  assert(!freeShippingEligible(minorUnits("4999.99"),threshold));
  assert(!freeShippingEligible(minorUnits("5000.00"),threshold));
  assert(freeShippingEligible(minorUnits("5000.01"),threshold));
  assert(!freeShippingEligible(BigInt(0),BigInt(0)));
});
check("paid delivery requires explicit district and preserves exact configured fees",()=>{
  const quote={free:false,subtotal:"500000",discount:"0",fees:{inside:"10000",outside:"15000"}};
  assert.deepEqual(delivery(quote),{shipping:null,payable:null});
  assert.deepEqual(delivery(quote,"inside"),{shipping:"10000",payable:"510000"});
  assert.deepEqual(delivery(quote,"outside"),{shipping:"15000",payable:"515000"});
  assert.deepEqual(delivery({...quote,free:true}),{shipping:"0",payable:"500000"});
  assert.equal(delivery({...quote,fees:{...quote.fees,outside:"8911"}},"outside").payable,"508911");
  assert(freeShippingEligible(minorUnits("5000"),minorUnits("5000"),true));
  assert(!freeShippingEligible(minorUnits("4999.99"),minorUnits("5000"),true));
});
check("both payment methods use configured rates on discounted merchandise",()=>{
  const terms={inside:minorUnits("100"),outside:minorUnits("150"),enabled:true,inclusive:false,threshold:minorUnits("5000")};
  const q=shippingQuote(minorUnits("2700"),BigInt(0),terms);
  assert.equal(delivery(q,"inside").payable,"280000");
  assert.equal(delivery(q,"outside").payable,"285000");
  const gross=minorUnits("5500");
  const discount=offerPreview(gross,"fixed",minorUnits("500"));
  const equal=shippingQuote(gross,discount,terms);
  assert.equal(delivery(equal,"outside").payable,"515000");
  assert.equal(delivery(shippingQuote(gross,discount+BigInt(1),terms),"inside").payable,"509999");
  assert.equal(delivery(shippingQuote(gross,discount-BigInt(1),terms)).payable,"500001");
  assert.equal(delivery(shippingQuote(gross,discount,{...terms,inclusive:true})).payable,"500000");
  assert.equal(delivery(shippingQuote(gross,BigInt(0),{...terms,enabled:false}),"outside").payable,"565000");
  assert.throws(()=>shippingQuote(gross,gross+BigInt(1),terms));
});
check("minor-unit validation and BIGINT limit",()=>{
  assert.equal(minorUnits("92233720368547758.07").toString(),"9223372036854775807");
  for(const v of ["92233720368547758.08","-1","1e3","1.001","1x",".01",1])assert.throws(()=>minorUnits(v));
});
check("low-stock inheritance and per-variant overrides",()=>{
  assert.equal(publicStockStatus(null,5),"Out of Stock");
  assert.equal(publicStockStatus({onHand:4,reserved:4,lowStockThreshold:null},5),"Out of Stock");
  assert.equal(publicStockStatus({onHand:4,reserved:0,lowStockThreshold:null},5),"Low Stock");
  assert.equal(publicStockStatus({onHand:4,reserved:0,lowStockThreshold:2},5),"In Stock");
  assert.equal(publicStockStatus({onHand:4,reserved:0,lowStockThreshold:0},5),"In Stock");
});
check("plain text and internal destinations reject executable content and redirects",()=>{
  assert.equal(plainText(" cafe\u0301 ",20),"café");
  for(const x of ["<script>alert(1)</script>","\u0000"])assert.throws(()=>plainText(x,100));
  for(const x of ["https://evil.invalid","//evil.invalid","/\\evil","/admin","/products/%2e%2e","/products?a=javascript:alert(1)"])assert.throws(()=>internalDestination(x));
  assert.equal(internalDestination("/products/test-shirt"),"/products/test-shirt");
});
check("form allowlist preserves repeated-field and actor-injection rejection",()=>{
  const f=new FormData();f.set("name","TEST");assert.equal(strictBusinessFields(f,["name"]).name,"TEST");
  f.append("name","another");assert.throws(()=>strictBusinessFields(f,["name"]));f.delete("name");f.set("actorId","forged");assert.throws(()=>strictBusinessFields(f,["name"]));
});
check("offer preview uses checked integer arithmetic and caps at subtotal",()=>{
  for(const [input,bps] of [["0.01",1],["1",100],["12.34",1234],["100.00",10000]] as const){
    const stored=parseOfferValue("percentage",input);
    assert.equal(stored,BigInt(bps));
    assert.equal(offerPreview(BigInt(10000),"percentage",stored),stored);
  }
  assert.equal(offerPreview(BigInt(999),"percentage",BigInt(1000)),BigInt(99));
  assert.equal(offerPreview(BigInt(1),"percentage",BigInt(9999)),BigInt(0));
  assert.equal(offerPreview(BigInt(0),"percentage",BigInt(1)),BigInt(0));
  const max=BigInt("9223372036854775807");
  assert.equal(offerPreview(max,"percentage",BigInt(10000)),max);
  assert.equal(offerPreview(max,"percentage",BigInt(5000)),BigInt("4611686018427387903"));
  assert.equal(offerPreview(BigInt(100),"fixed",parseOfferValue("fixed","2")),BigInt(100));
  for(const input of ["0","-1","1.001","100.01","1e2",""])assert.throws(()=>parseOfferValue("percentage",input));
  for(const value of [0,-1,10001])assert.throws(()=>offerPreview(BigInt(100),"percentage",BigInt(value)));
  assert.throws(()=>offerPreview(max+BigInt(1),"fixed",BigInt(1)));
  assert.throws(()=>parseOfferValue("other","1"));
  const gross=BigInt(1000001);
  assert(freeShippingEligible(gross-offerPreview(gross,"percentage",BigInt(5000)),BigInt(500000)));
});
check("offer schedule includes start and excludes end",()=>{
  const s="2026-10-30T00:00:00.789Z",e="2026-10-31T00:00:00.789Z";
  assert(!withinOfferSchedule("2026-10-30T00:00:00.788Z",s,e));
  assert(withinOfferSchedule(s,s,e));assert(!withinOfferSchedule(e,s,e));assert.throws(()=>withinOfferSchedule(s,e,s));
});
check("delivery anchors exchanges while consent and reviews stay inactive",()=>{
  assert.equal(INITIAL_BUSINESS_POLICY.promotionalConsentVisible,false);
  assert.equal(INITIAL_BUSINESS_POLICY.consentNoticeVersion,0);
  assert.equal(INITIAL_BUSINESS_POLICY.exchangeDays,3);
  assert.equal(INITIAL_BUSINESS_POLICY.exchangeStartEvent,"delivery");
  assert.equal(INITIAL_BUSINESS_POLICY.reviewsEnabled,false);
});
console.log(passed+" business-rule groups passed; no database access.");
