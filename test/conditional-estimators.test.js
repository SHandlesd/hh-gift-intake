import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fillFormTemplate, ESTIMATED_PRODUCTS, QUOTE_ONLY_PRODUCTS, GIFT_TYPES} from "../src/catalog.js";
import {quoteApparel, feeByLabel, tumblerPriceRows} from "../src/pricing.js";
import {collectProducts} from "../src/products.js";

test("all catalog items have a priced or quote-only conditional treatment", () => {
  const html=fillFormTemplate(readFileSync(new URL("../public/index.html", import.meta.url), "utf8"));
  assert.equal(new Set([...ESTIMATED_PRODUCTS, ...QUOTE_ONLY_PRODUCTS]).size, GIFT_TYPES.length);
  for(const product of ESTIMATED_PRODUCTS){
    assert.match(html,new RegExp(`name="giftTypes" value="${product}" data-estimate="true"`));
    assert.ok(html.includes(product==="tumblers" ? 'id="tumbler-calc" hidden' : `id="item-estimate-${product}"`));
  }
  for(const product of QUOTE_ONLY_PRODUCTS){
    assert.match(html,new RegExp(`name="giftTypes" value="${product}" data-quote-only="true"`));
    const {estimate}=collectProducts({},[product],null);
    assert.equal(estimate.totalLabel,"Custom quote (confirmed by Shelby)");
    assert.equal(estimate.quoteOnly[0].product,product);
    assert.equal(estimate.lines.length,0);
  }
  assert.doesNotMatch(html,/id="tumbler-toggle"|id="tumblerGlitter"|epoxy/i);
  assert.ok(tumblerPriceRows().every(row=>!row.label.toLowerCase().includes("epoxy")));
});

test("all listed apparel fees use the price table; HTV and sleeve options are conditional",()=>{
  const input={method:"htv",quantity:2,fullBack:true,fullFront:true,leftChest:true,rightChest:true,sleeves:2,personalizedName:true,personalizedNumber:true,oversized:true,specialtyVinyl:true,extraHtvColors:2,customDesign:true,rush:true};
  const extra=["Full back design","Additional full front design","Left chest design","Right chest design","Sleeve design (per sleeve)","Sleeve design (per sleeve)","Personalized name","Personalized number","Oversized design","Glitter or specialty vinyl","Additional HTV color","Additional HTV color"];
  const quote=quoteApparel(input).quote;
  for (const key of ["min","max"]){
    const expected=2*(24+extra.reduce((sum,label)=>sum+feeByLabel(label)[key],0))+feeByLabel("Custom design creation")[key]+feeByLabel("Rush order")[key];
    assert.equal(key==="min"?quote.totalMin:quote.totalMax,expected);
  }
  assert.equal(quoteApparel({method:"dtf",specialtyVinyl:true,extraHtvColors:5}).quote.totalMin,25);
  assert.equal(quoteApparel({garment:"tank",sleeves:2}).quote.totalMin,25);
  assert.equal(quoteApparel({method:"htv",extraHtvColors:10}).ok,false);
  assert.equal(quoteApparel({sleeves:3}).ok,false);
});

test("server calculates selected items and ignores hidden extras; mixed quote-only items stay separate",()=>{
  const result=collectProducts({
    apparelCategory:"adult",apparelMethod:"htv",apparelGarment:"short_sleeve",apparelSize:"sxl",apparelQuantity:"2",
    apparelNameRequested:"yes",apparelName:"Alex",apparelNumberRequested:"yes",apparelNumber:"41",apparelFullFront:"yes",
    apparelSleeves:"1",apparelExtraHtvColors:"1",apparelSpecialtyVinyl:"yes",apparelDesign:"yes",
    socksQuantity:"100",bookmarksQuantity:"100",
  },["apparel","memorial_light","keepsakes"],null);
  assert.deepEqual(result.errors,{});
  assert.equal(result.estimate.lines.length,1);
  const expected=quoteApparel({method:"htv",quantity:2,personalizedName:true,personalizedNumber:true,fullFront:true,sleeves:1,extraHtvColors:1,specialtyVinyl:true,customDesign:true}).quote;
  assert.equal(result.estimate.totalLabel,expected.totalLabel);
  assert.deepEqual(result.estimate.quoteOnly.map(p=>p.product).sort(),["keepsakes","memorial_light"]);
  assert.equal(result.products.apparel.personalizationText,"Alex · 41");
  assert.match(result.estimate.lines[0].summary,/Alex · 41/);
});
