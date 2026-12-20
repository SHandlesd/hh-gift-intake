import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { fillFormTemplate } from "../src/catalog.js";
import { renderDetailPage } from "../src/pages.js";
import { toInquiry } from "../src/present.js";
import { quoteTumbler, tumblerFromFields } from "../src/tumbler.js";
import { validateSubmission } from "../src/validate.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function baseFields(extra = {}) {
  return {
    name: "Ada Lovelace",
    email: "ada@example.com",
    phone: "555-0100",
    contactMethod: "email",
    giftTypes: "journals",
    description: "A linen journal with her initials on the cover.",
    rightsAcknowledgment: "1",
    deliveryMethod: "pickup",
    wrapping: "no",
    budgetTier: "50_100",
    budgetScope: "total",
    quantityMode: "single",
    ...extra,
  };
}

describe("tumbler calculator", () => {
  test("starts at the 20 oz sublimation price", () => {
    const { quote } = quoteTumbler();
    assert.equal(quote.unitPrice, 25);
    assert.equal(quote.totalPrice, 25);
    assert.equal(quote.summary, "$25 each · $25 estimated total");
    assert.equal(quote.addOns.length, 0);
    assert.equal(quote.groupDiscount, false);
    assert.equal(quote.extraCraftTime, false);
    assert.equal(quote.customSize, false);
    assert.match(quote.disclaimer, /Estimate only/);
    assert.match(quote.market, /Millington/);
  });

  test("prices one rhinestone tier, glitter, and a monogram without stacking both bling levels", () => {
    const accent = quoteTumbler({
      finish: "sublimation",
      glitter: true,
      rhinestones: "accent",
      monogram: true,
      quantity: 2,
    }).quote;
    assert.equal(accent.unitPrice, 25 + 15 + 20 + 5);
    assert.equal(accent.totalPrice, 65 * 2);
    assert.deepEqual(accent.addOns, [
      "Glitter Finish (epoxy sealed) (+$15)",
      "Accent Rhinestones (+$20)",
      "Custom Name / Monogram (+$5)",
    ]);
    assert.equal(accent.extraCraftTime, true);
    assert.match(accent.craftNote, /extra cure/);

    const full = quoteTumbler({ finish: "laser", rhinestones: "full", quantity: 1 }).quote;
    assert.equal(full.unitPrice, 30 + 55);
    assert.equal(full.rhinestonesPrice, 55);
    assert.equal(full.addOns.some((item) => item.startsWith("Accent")), false);

    const laserOnly = quoteTumbler({ finish: "laser" }).quote;
    assert.equal(laserOnly.unitPrice, 30);
    assert.equal(laserOnly.extraCraftTime, false);
  });

  test("keeps the 20 oz ballpark for a custom size and flags group pricing at 12", () => {
    const custom = quoteTumbler({ size: "custom", finish: "sublimation", quantity: 12 }).quote;
    const stock = quoteTumbler({ size: "skinny_20", finish: "sublimation", quantity: 12 }).quote;
    assert.equal(custom.unitPrice, stock.unitPrice);
    assert.equal(custom.totalPrice, 25 * 12);
    assert.equal(custom.customSize, true);
    assert.match(custom.sizeNote, /20 oz starting estimate/);
    assert.equal(custom.groupDiscount, true);
    assert.match(custom.groupNote, /12\+/);
    assert.match(custom.summaryText, /Other size — custom sourced/);
    assert.match(custom.summaryText, /group\/team discount/);
    assert.equal(quoteTumbler({ quantity: 11 }).quote.groupDiscount, false);
  });

  test("rejects an unknown finish or a quantity that is not a whole tumbler count", () => {
    assert.equal(quoteTumbler({ finish: "gold" }).ok, false);
    assert.equal(tumblerFromFields({ tumblerFinish: "gold", tumblerQuantity: "2" }).ok, false);
    assert.match(tumblerFromFields({ tumblerQuantity: "0" }).errors.tumblerQuantity, /how many/i);
    assert.match(tumblerFromFields({ tumblerQuantity: "1.5" }).errors.tumblerQuantity, /how many/i);
    assert.match(tumblerFromFields({ tumblerQuantity: "10000" }).errors.tumblerQuantity, /how many/i);
    const blank = tumblerFromFields({});
    assert.equal(blank.ok, true);
    assert.equal(blank.quote.totalPrice, 25);
  });
});

describe("submission fields", () => {
  test("stores a calculator estimate when tumblers are selected, even without extra fields", () => {
    const result = validateSubmission(baseFields({ giftTypes: "tumblers" }));
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    assert.equal(result.value.tumbler.totalPrice, 25);
    assert.equal(result.value.tumbler.size, "skinny_20");
    assert.equal(result.value.details.itemSource, "studio");
    assert.equal(result.value.details.designReadiness, "");
  });

  test("stores structured options, practical notes, and ignores notes for categories that were not chosen", () => {
    const result = validateSubmission(
      baseFields({
        giftTypes: ["tumblers", "apparel", "hats", "vinyl"],
        tumblerEstimate: "yes",
        tumblerSize: "custom",
        tumblerFinish: "laser",
        tumblerGlitter: "yes",
        tumblerRhinestones: "full",
        tumblerMonogram: "yes",
        tumblerQuantity: "12",
        designReadiness: "artwork",
        itemSource: "customer",
        apparelNotes: "Two adult large, one youth M",
        hatNotes: "Black trucker hats with a patch",
        bannerNotes: "About 2 ft by 6 ft, outdoor",
        description: "Team tumblers, hats, and a banner for the tournament.",
      }),
    );
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    assert.equal(result.value.tumbler.unitPrice, 30 + 15 + 55 + 5);
    assert.equal(result.value.tumbler.totalPrice, 105 * 12);
    assert.equal(result.value.tumbler.groupDiscount, true);
    assert.equal(result.value.tumbler.customSize, true);
    assert.equal(result.value.tumbler.extraCraftTime, true);
    assert.equal(result.value.details.designReadiness, "artwork");
    assert.equal(result.value.details.itemSource, "customer");
    assert.equal(result.value.details.apparelNotes, "Two adult large, one youth M");
    assert.equal(result.value.details.hatNotes, "Black trucker hats with a patch");
    assert.equal(result.value.details.bannerNotes, "About 2 ft by 6 ft, outdoor");
  });

  test("drops conditional notes when that product is not selected and skips the calculator otherwise", () => {
    const result = validateSubmission(
      baseFields({
        apparelNotes: "This should not be kept",
        hatNotes: "Neither should this",
        bannerNotes: "Or this",
      }),
    );
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    assert.equal(result.value.tumbler, null);
    assert.equal(result.value.details.apparelNotes, "");
    assert.equal(result.value.details.hatNotes, "");
    assert.equal(result.value.details.bannerNotes, "");
  });

  test("stores an estimate opened from the calculator without a tumbler category", () => {
    const result = validateSubmission(
      baseFields({ tumblerEstimate: "yes", tumblerFinish: "laser", tumblerQuantity: "3" }),
    );
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    assert.equal(result.value.request.giftTypes.includes("tumblers"), false);
    assert.equal(result.value.tumbler.totalPrice, 90);
  });

  test("still accepts the previous category names and rejects an unknown one", () => {
    const legacy = validateSubmission(
      baseFields({ giftTypes: ["decor", "baskets", "ornaments", "engraving", "apparel"] }),
    );
    assert.equal(legacy.ok, true, JSON.stringify(legacy.errors));
    assert.deepEqual(legacy.value.request.giftTypes, ["decor", "baskets", "ornaments", "engraving", "apparel"]);
    assert.equal(legacy.value.tumbler, null);

    const unknown = validateSubmission(baseFields({ giftTypes: "spaceships" }));
    assert.equal(unknown.ok, false);
    assert.match(unknown.errors.giftTypes, /from the list/i);
  });

  test("rejects an impossible calculator option and an overlong garment note", () => {
    const badOption = validateSubmission(
      baseFields({ giftTypes: "tumblers", tumblerRhinestones: "both", tumblerQuantity: "2" }),
    );
    assert.equal(badOption.ok, false);
    assert.match(badOption.errors.tumblerRhinestones, /rhinestone/i);

    const longNote = validateSubmission(
      baseFields({ giftTypes: "apparel", apparelNotes: "x".repeat(401) }),
    );
    assert.equal(longNote.ok, false);
    assert.match(longNote.errors.apparelNotes, /too long/i);
  });
});

describe("saved submissions", () => {
  test("older rows keep their original category names and do not invent a tumbler estimate", () => {
    const record = {
      reference: "HH-2024-ABCD",
      created_at: "2024-12-01T15:00:00.000Z",
      christmas_rush: 0,
      images: [],
      payload: {
        christmasRush: false,
        contact: { name: "Grace Hopper", email: "grace@example.com", phone: "", method: "email" },
        request: {
          giftTypes: ["tumblers", "apparel", "decor", "baskets", "ornaments", "engraving"],
          giftTypeOther: "",
          recipientNotes: "",
          personalization: "",
          description: "A monogrammed tumbler and a small sign.",
        },
        delivery: {
          method: "pickup",
          wrapping: "no",
          receiveBy: "",
          shipToName: "",
          address1: "",
          address2: "",
          city: "",
          region: "",
          postalCode: "",
        },
        budget: { tier: "under_50", scope: "total", note: "" },
        details: {
          quantityMode: "single",
          quantityExact: null,
          colors: "",
          theme: "",
          themeOther: "",
          eventDate: "",
          anythingElse: "",
        },
      },
    };
    const inquiry = toInquiry(record, "http://localhost:3000", { internal: true });
    assert.equal(inquiry.tumbler, null);
    assert.equal(inquiry.details.itemSourceLabel, "");
    assert.deepEqual(inquiry.request.giftTypeLabels, [
      "Personalized tumblers & drinkware",
      "Custom apparel & totes",
      "Home decor & signs",
      "Gift baskets & bundles",
      "Ornaments & keepsakes",
      "Engraving & monogramming",
    ]);
    const html = renderDetailPage(inquiry);
    assert.match(html, /Personalized tumblers &amp; drinkware/);
    assert.match(html, /Custom apparel &amp; totes/);
    assert.match(html, /Home decor &amp; signs/);
    assert.match(html, /Engraving &amp; monogramming/);
    assert.doesNotMatch(html, /Tumbler estimate/);
  });

  test("the public form offers the expanded catalog and the calculator", () => {
    const html = fillFormTemplate(fs.readFileSync(path.join(root, "public", "index.html"), "utf8"));
    for (const label of [
      "What we customize",
      "Apparel",
      "Tumblers",
      "Laser Engraving",
      "Vinyl Banners",
      "Custom Tumblers & Drinkware",
      "Custom Apparel",
      "Hats & Headwear",
      "Totes & Bags",
      "Journals & Bookmarks",
      "3D Design & Printing",
      "Laser Engraving",
      "Custom Socks",
      "Bookmarks",
      "Closest available",
      "Heather Gray",
      "Vinyl Banners & Signs",
      "Gift Baskets, Ornaments & Keepsakes",
      "Something else",
      "Custom Tumbler Calculator",
      "Glitter Finish (epoxy sealed)",
      "Full Rhinestone / Bling Coverage",
      "I have artwork / a logo ready",
      "H & H supplies the item",
      "I'm providing my own item to customize",
      "Nothing goes into production",
    ]) {
      const expected = label.replaceAll("&", "&amp;").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      assert.match(html, new RegExp(expected), label);
    }
    assert.match(html, /data-price="25"/);
    assert.match(html, /data-price="30"/);
    assert.match(html, /data-price="15"/);
    assert.match(html, /data-price="20"/);
    assert.match(html, /data-price="55"/);
    assert.match(html, /data-price="5"/);
    assert.doesNotMatch(html, /Custom apparel & totes/);
    assert.doesNotMatch(html, /Home decor & signs/);
  });
});
