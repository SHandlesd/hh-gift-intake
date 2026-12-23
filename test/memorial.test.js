import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import { fillFormTemplate, MEMORIAL_PRODUCTS, giftTypeLabel } from "../src/catalog.js";
import { renderPriceListPage } from "../src/price-list-page.js";
import { validateSubmission } from "../src/validate.js";

const fields = {
  name: "Sample Customer", email: "sample@example.test",
  contactMethod: "email", giftTypes: MEMORIAL_PRODUCTS.map(item => item.value),
  description: "A memorial light with personalized remembrance keepsakes",
  deliveryMethod: "pickup", wrapping: "no", budgetTier: "flexible",
  budgetScope: "total", quantityMode: "single", rightsAcknowledgment: "1"
};

test("Omega memorial group and price list display the same four choices", () => {
  const form = fillFormTemplate(fs.readFileSync(new URL("../public/index.html", import.meta.url), "utf8"));
  const prices = renderPriceListPage();
  assert.match(form, /Omega Everlasting · Memorial Gifts/);
  assert.match(prices, /id="price-memorial"/);
  for (const item of MEMORIAL_PRODUCTS) {
    assert.match(form, new RegExp('name="giftTypes" value="' + item.value + '" data-quote-only="true"'));
    assert.ok(prices.includes(item.label.replaceAll("&", "&amp;")));
    assert.match(giftTypeLabel(item.value), /Omega Everlasting/);
  }
  assert.match(form, /id="rightsAcknowledgment" name="rightsAcknowledgment"\s+type="checkbox" value="1" required/);
});

test("Memorial-only request requires rights acknowledgment and quotes no numerical price", () => {
  const validated = validateSubmission(fields);
  assert.equal(validated.ok, true, JSON.stringify(validated.errors));
  const estimate = validated.value.estimate;
  assert.equal(estimate.lines.length, 0);
  assert.equal(estimate.quoteOnly.length, 4);
  assert.equal(estimate.subtotalLabel, "");
  for (const item of estimate.quoteOnly) assert.match(item.label, /Omega Everlasting/);
  assert.equal(validateSubmission({...fields, rightsAcknowledgment:""}).ok, false);
});

test("Existing standard products retain their price estimate alongside the Omega quote", () => {
  const validated = validateSubmission({...fields, giftTypes:["memorial_light", "tumblers"]});
  assert.equal(validated.ok, true, JSON.stringify(validated.errors));
  assert.equal(validated.value.estimate.lines.length, 1);
  assert.equal(validated.value.estimate.quoteOnly.length, 1);
  assert.equal(validated.value.estimate.subtotalLabel, "$25");
});
