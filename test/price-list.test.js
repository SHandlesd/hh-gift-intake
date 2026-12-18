import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { fillFormTemplate } from "../src/catalog.js";
import { escapeHtml } from "../src/pages.js";
import { renderPriceListPage } from "../src/price-list-page.js";
import {
  ADULT_GARMENTS,
  ADULT_METHODS,
  ADULT_SIZES,
  CUSTOM_SERVICES,
  EXTRA_FEES,
  GROUP_CALLOUT,
  YOUTH_GARMENTS,
  formatRange,
  quoteApparel,
  tumblerPriceRows,
} from "../src/pricing.js";
import { GLITTER_PRICE, MONOGRAM_PRICE, TUMBLER_FINISHES, TUMBLER_RHINESTONES } from "../src/tumbler.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GROUP_SENTENCE =
  "Group and team discounts are available on orders of 12 or more pieces for schools, churches, teams, businesses, and events \u2014 reach out for a custom bulk quote.";
const SKIP_LABEL = "Skip pricing \u2014 just send in my request for a quote";
const NO_TEXTING = "Phone or Email only \u2014 no texting.";

const ADULT_EXPECTED = {
  short_sleeve: {
    label: "Short-sleeve T-shirt",
    dtf: [25, 28, 30, 35],
    sublimation: [27, 30, 32, 37],
    htv: [24, 27, 29, 34],
  },
  long_sleeve: {
    label: "Long-sleeve T-shirt",
    dtf: [30, 33, 35, 40],
    sublimation: [32, 35, 37, 42],
    htv: [29, 32, 34, 39],
  },
  crewneck: {
    label: "Crewneck sweatshirt",
    dtf: [35, 38, 40, 45],
    sublimation: [38, 41, 43, 48],
    htv: [35, 38, 40, 45],
  },
  pullover: {
    label: "Pullover hoodie",
    dtf: [45, 48, 50, 55],
    sublimation: [48, 51, 53, 58],
    htv: [45, 48, 50, 55],
  },
  full_zip: {
    label: "Full-zip hoodie",
    dtf: [50, 53, 55, 60],
    sublimation: [53, 56, 58, 63],
    htv: [50, 53, 55, 60],
  },
  polo: {
    label: "Polo (left chest)",
    dtf: [30, 33, 35, 40],
    sublimation: [32, 35, 37, 42],
    htv: [30, 33, 35, 40],
  },
  tank: {
    label: "Tank top",
    dtf: [25, 28, 30, 35],
    sublimation: [27, 30, 32, 37],
    htv: [24, 27, 29, 34],
  },
};

const YOUTH_EXPECTED = [
  ["infant_bodysuit", "Infant bodysuit", 15, 16, 15],
  ["infant_tee", "Infant T-shirt", 15, 16, 15],
  ["toddler_tee", "Toddler T-shirt", 18, 19, 18],
  ["toddler_long", "Toddler long-sleeve", 23, 24, 23],
  ["toddler_sweatshirt", "Toddler sweatshirt", 28, 30, 28],
  ["toddler_hoodie", "Toddler hoodie", 35, 37, 35],
  ["youth_tee", "Youth T-shirt", 20, 22, 20],
  ["youth_long", "Youth long-sleeve", 25, 27, 25],
  ["youth_sweatshirt", "Youth sweatshirt", 30, 33, 30],
  ["youth_hoodie", "Youth pullover hoodie", 35, 38, 35],
];

const FEE_EXPECTED = [
  ["Full back design", 8, 12],
  ["Additional full front design", 8, 12],
  ["Left chest design", 5, 10],
  ["Right chest design", 5, 10],
  ["Sleeve design (per sleeve)", 5, 10],
  ["Personalized name", 5, 5],
  ["Personalized number", 5, 5],
  ["Name and number", 10, 10],
  ["Oversized design", 5, 10],
  ["Glitter or specialty vinyl", 5, 10],
  ["Additional HTV color", 5, 5],
  ["Custom design creation", 15, 35],
  ["Rush order", 15, 25],
];

let child;
let base;
let dataDir;

function section(html, id) {
  const match = html.match(new RegExp(`<section\\b[^>]*\\bid="${id}"[\\s\\S]*?</section>`));
  assert.ok(match, id);
  return match[0];
}

function rowCells(html, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = html.match(new RegExp(`<th scope="row">${escaped}</th>([\\s\\S]*?)</tr>`));
  assert.ok(match, label);
  return match[1];
}

function assertPricesInOrder(html, label, prices) {
  let rest = rowCells(html, label);
  for (const amount of prices) {
    const token = `<td>$${amount}</td>`;
    const at = rest.indexOf(token);
    assert.notEqual(at, -1, `${label} ${token}`);
    rest = rest.slice(at + token.length);
  }
}

before(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "hh-price-list-"));
  const port = 23000 + Math.floor(Math.random() * 10000);
  let logs = "";
  child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "src/server.js"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), DATA_DIR: dataDir },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => {
    logs += chunk;
  });
  child.stderr.on("data", (chunk) => {
    logs += chunk;
  });
  const started = Date.now();
  while (!logs.includes("listening") && Date.now() - started < 8000) {
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  if (!logs.includes("listening")) throw new Error(logs || "server did not start");
  base = `http://127.0.0.1:${port}`;
});

after(async () => {
  child?.kill();
  if (dataDir) await rm(dataDir, { recursive: true, force: true });
});

test("adult, youth, and add-on prices match the published list", () => {
  assert.equal(GROUP_CALLOUT, GROUP_SENTENCE);
  assert.deepEqual(
    ADULT_SIZES.map((size) => size.label),
    ["S\u2013XL", "2XL", "3XL", "4XL\u20135XL"],
  );
  assert.deepEqual(
    ADULT_METHODS.map((method) => method.value),
    ["dtf", "sublimation", "htv"],
  );

  for (const [value, expected] of Object.entries(ADULT_EXPECTED)) {
    const garment = ADULT_GARMENTS.find((item) => item.value === value);
    assert.equal(garment.label, expected.label);
    assert.deepEqual(garment.prices.dtf, expected.dtf);
    assert.deepEqual(garment.prices.sublimation, expected.sublimation);
    assert.deepEqual(garment.prices.htv, expected.htv);
    for (const method of ["dtf", "sublimation", "htv"]) {
      expected[method].forEach((amount, index) => {
        const quote = quoteApparel({
          category: "adult",
          method,
          garment: value,
          size: ADULT_SIZES[index].value,
          quantity: 1,
        }).quote;
        assert.equal(quote.baseRate, amount, `${value} ${method} ${ADULT_SIZES[index].label}`);
        assert.equal(quote.perItemLabel, `$${amount}`);
        assert.equal(quote.totalLabel, `$${amount}`);
      });
    }
  }

  assert.equal(YOUTH_GARMENTS.length, YOUTH_EXPECTED.length);
  for (const [value, label, dtf, sublimation, htv] of YOUTH_EXPECTED) {
    const garment = YOUTH_GARMENTS.find((item) => item.value === value);
    assert.equal(garment.label, label);
    assert.deepEqual(garment.prices, { dtf, sublimation, htv });
    for (const [method, amount] of [
      ["dtf", dtf],
      ["sublimation", sublimation],
      ["htv", htv],
    ]) {
      const quote = quoteApparel({ category: "youth", method, garment: value, size: "4xl" }).quote;
      assert.equal(quote.baseRate, amount, `${label} ${method}`);
      assert.equal(quote.size, "");
    }
  }

  assert.deepEqual(
    EXTRA_FEES.map((fee) => [fee.label, fee.min, fee.max]),
    FEE_EXPECTED,
  );
});

test("the apparel estimate keeps per-piece fees apart from one-time fees", () => {
  const plain = quoteApparel().quote;
  assert.equal(plain.baseRate, 25);
  assert.equal(plain.totalPrice ?? plain.totalMin, 25);
  assert.equal(plain.groupDiscount, false);

  const back = quoteApparel({ fullBack: true }).quote;
  assert.equal(back.baseLabel, "$25");
  assert.equal(back.perItemLabel, "$33\u2013$37");
  assert.equal(back.totalLabel, "$33\u2013$37");

  const named = quoteApparel({ personalizedName: true, quantity: 4 }).quote;
  assert.equal(named.perItemLabel, "$30");
  assert.equal(named.totalLabel, "$120");

  const once = quoteApparel({ customDesign: true, rush: true, quantity: 2 }).quote;
  assert.equal(once.baseLabel, "$25");
  assert.equal(once.perItemLabel, "$25");
  assert.equal(once.totalMin, 50 + 15 + 15);
  assert.equal(once.totalMax, 50 + 35 + 25);
  assert.equal(once.totalLabel, "$80\u2013$110");

  const stacked = quoteApparel({
    category: "adult",
    method: "sublimation",
    garment: "full_zip",
    size: "4xl",
    quantity: 2,
    fullBack: true,
    personalizedName: true,
    customDesign: true,
    rush: true,
  }).quote;
  assert.equal(stacked.baseRate, 63);
  assert.equal(stacked.perItemMin, 76);
  assert.equal(stacked.perItemMax, 80);
  assert.equal(stacked.totalMin, 182);
  assert.equal(stacked.totalMax, 220);
  assert.equal(stacked.totalLabel, "$182\u2013$220");
  assert.equal(stacked.groupDiscount, false);

  const group = quoteApparel({ quantity: 12 }).quote;
  assert.equal(group.totalLabel, "$300");
  assert.equal(group.groupDiscount, true);
  assert.equal(group.groupNote, GROUP_SENTENCE);
  assert.equal(quoteApparel({ quantity: 11 }).quote.groupDiscount, false);

  assert.equal(quoteApparel({ quantity: 0 }).ok, false);
  assert.equal(quoteApparel({ quantity: 10000 }).ok, false);
  assert.equal(quoteApparel({ category: "youth", garment: "short_sleeve" }).ok, false);
  assert.equal(quoteApparel({ method: "screen" }).ok, false);
  assert.equal(quoteApparel({ size: "6xl" }).ok, false);
});

test("tumbler rows on the price list match the intake calculator", () => {
  const rows = tumblerPriceRows();
  assert.deepEqual(
    rows.map((row) => [row.label, row.addon ? `+$${row.amount}` : `$${row.amount}`]),
    [
      ["Sublimation / Full Wrap / Vinyl base", "$25"],
      ["Laser Engraved base", "$30"],
      ["Glitter finish (epoxy sealed)", "+$15"],
      ["Accent rhinestones (rim, band, or name highlight)", "+$20"],
      ["Full rhinestone / bling coverage", "+$55"],
      ["Custom name / monogram", "+$5"],
    ],
  );
  assert.equal(rows[0].amount, TUMBLER_FINISHES.find((item) => item.value === "sublimation").price);
  assert.equal(rows[1].amount, TUMBLER_FINISHES.find((item) => item.value === "laser").price);
  assert.equal(rows[2].amount, GLITTER_PRICE);
  assert.equal(rows[3].amount, TUMBLER_RHINESTONES.find((item) => item.value === "accent").price);
  assert.equal(rows[4].amount, TUMBLER_RHINESTONES.find((item) => item.value === "full").price);
  assert.equal(rows[5].amount, MONOGRAM_PRICE);
});

test("the public price list renders every table, the calculator, and the quote path", () => {
  const html = renderPriceListPage();
  assert.match(html, /<title>Custom Apparel &amp; Services Price List/);
  assert.doesNotMatch(html, /noindex|type="password"|log in|sign in/i);
  assert.equal(html.includes(GROUP_SENTENCE), true);
  assert.equal(html.includes(NO_TEXTING), true);
  assert.match(html, /href="tel:8449797283"/);
  assert.match(html, /844-979-7283/);
  assert.match(html, /href="mailto:info@handhemporium.com"/);
  assert.match(html, /href="https:\/\/handhemporium.com"/);
  assert.match(html, />handhemporium\.com</);
  assert.equal((html.match(/Start a Custom Quote Request/g) || []).length, 2);
  assert.equal((html.match(/href="\/#inquiry-form"/g) || []).length, 2);
  assert.match(html, /id="start-quote-top"/);
  assert.match(html, /id="start-quote-bottom"/);
  assert.match(html, /Quick Apparel Estimate Calculator/);
  assert.match(html, /id="apparel-base">\$25</);
  assert.match(html, /id="apparel-each">\$25</);
  assert.match(html, /id="apparel-total">\$25</);
  assert.match(html, /Full back \+\$8\u2013\$12\/item/);
  assert.match(html, /Personalized name \+\$5\/item/);
  assert.match(html, /Custom design \+\$15\u2013\$35/);
  assert.match(html, /Rush \+\$15\u2013\$25/);
  assert.match(html, /data-filter="all"/);
  assert.match(html, /data-filter="dtf"/);
  assert.match(html, /data-filter="sublimation"/);
  assert.match(html, /data-filter="htv"/);
  assert.match(html, />All</);
  assert.match(html, /Other sizes can be custom sourced/);
  assert.match(html, /Custom quote/);

  for (const method of ADULT_METHODS) {
    const block = section(html, `price-${method.value}`);
    assert.equal(block.includes(`data-adult-method="${method.value}"`), true);
    assert.equal(block.includes(escapeHtml(method.title)), true);
    assert.equal(block.includes(escapeHtml(method.note)), true);
    for (const garment of ADULT_GARMENTS) {
      assertPricesInOrder(
        block,
        garment.label,
        garment.prices[method.value],
      );
    }
  }

  const youth = section(html, "price-youth");
  assert.equal(youth.includes(escapeHtml("4. Infant, Toddler & Youth Apparel")), true);
  assert.match(youth, /DTF \/ Sublimation \/ HTV/);
  for (const garment of YOUTH_GARMENTS) {
    assertPricesInOrder(youth, garment.label, ADULT_METHODS.map((method) => garment.prices[method.value]));
  }

  const fees = section(html, "price-fees");
  assert.equal(fees.includes("5. Additional Customization Fees"), true);
  for (const fee of EXTRA_FEES) {
    assert.equal(rowCells(fees, fee.label).includes(`<td>${formatRange(fee.min, fee.max)}</td>`), true);
  }

  const tumblers = section(html, "price-tumblers");
  assert.equal(tumblers.includes("6. Custom 20 oz Skinny Tumblers &amp; Add-Ons"), true);
  for (const row of tumblerPriceRows()) {
    const price = row.addon ? `+$${row.amount}` : `$${row.amount}`;
    assert.equal(rowCells(tumblers, row.label).includes(`<td>${price}</td>`), true);
  }

  const services = section(html, "price-services");
  assert.equal(services.includes(escapeHtml("7. 3D Design, Laser Design & Vinyl Banners")), true);
  for (const item of CUSTOM_SERVICES) {
    assert.equal(services.includes(escapeHtml(item.title)), true);
    assert.equal(services.includes(escapeHtml(item.detail)), true);
  }
  assert.equal(services.includes("Custom 3D-printed gifts, signage, personalized items, and prototypes"), true);
  assert.equal(
    services.includes("Laser-cut and engraved wood, acrylic, leatherette, tumblers, ornaments, and plaques"),
    true,
  );
  assert.equal(
    services.includes(escapeHtml("Indoor & outdoor custom vinyl banners for events, schools, teams, and businesses")),
    true,
  );
});

test("the home page offers both paths immediately after what we customize", () => {
  const html = fillFormTemplate(fs.readFileSync(path.join(root, "public", "index.html"), "utf8"));
  const offer = html.indexOf('id="offer-title"');
  const choice = html.indexOf('id="path-choice"');
  const layout = html.indexOf('id="layout"');
  const form = html.indexOf('id="inquiry-form"');
  assert.ok(offer !== -1 && choice !== -1 && layout !== -1 && form !== -1);
  assert.ok(offer < choice && choice < layout && layout < form);
  assert.match(html, /id="offer-title"[\s\S]*?<\/section>\s*<section class="path-choice" id="path-choice"/);
  assert.match(html, /<a class="path-card" href="\/price-list">[\s\S]*?<strong>Browse the price list<\/strong>/);
  assert.match(html, new RegExp(`<a class="path-card path-card-quote" href="#inquiry-form">[\\s\\S]*?<strong>${SKIP_LABEL}</strong>`));
  assert.match(html, /id="inquiry-form"[^>]*tabindex="-1"/);
  assert.doesNotMatch(html.slice(0, choice), /id="inquiry-form"/);
});

test("the price list and pricing module are public routes", async () => {
  const page = await fetch(`${base}/price-list`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type"), /text\/html/);
  assert.equal(page.headers.get("x-robots-tag"), null);
  assert.equal(page.headers.get("x-frame-options"), null);
  assert.equal(await page.text(), renderPriceListPage());

  const slash = await fetch(`${base}/price-list/`);
  assert.equal(slash.status, 200);

  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  const homeHtml = await home.text();
  assert.equal(homeHtml.includes("Browse the price list"), true);
  assert.equal(homeHtml.includes(SKIP_LABEL), true);
  assert.match(homeHtml, /href="\/price-list"/);

  const pricing = await fetch(`${base}/modules/pricing.js`);
  assert.equal(pricing.status, 200);
  assert.match(pricing.headers.get("content-type"), /javascript/);
  assert.equal(await pricing.text(), fs.readFileSync(path.join(root, "src", "pricing.js"), "utf8"));

  const tumbler = await fetch(`${base}/modules/tumbler.js`);
  assert.equal(tumbler.status, 200);
  assert.equal(await tumbler.text(), fs.readFileSync(path.join(root, "src", "tumbler.js"), "utf8"));

  const script = await fetch(`${base}/price-list.js`);
  assert.equal(script.status, 200);
  assert.match(await script.text(), /from "\/modules\/pricing\.js"/);

  const missing = await fetch(`${base}/price-list/nope`);
  assert.equal(missing.status, 404);
});
