import assert from "node:assert/strict";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { fillFormTemplate } from "../src/catalog.js";
import { COLOR_SWATCHES } from "../src/colors.js";
import {
  deleteReferral,
  getPromo,
  listReferrals,
  openDatabase,
  resolveReferral,
  setPromo,
  setReferralActive,
} from "../src/db.js";
import { REF15, referralWelcomeEmail } from "../src/discounts.js";
import {
  composeEstimate,
  quoteApparelLine,
  quoteBookmarks,
  quoteHats,
  quoteJournals,
  quoteSocks,
  quoteTotes,
} from "../src/estimates.js";
import { renderPriceListPage } from "../src/price-list-page.js";
import { quoteTumbler } from "../src/tumbler.js";
import { validateSubmission } from "../src/validate.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const secret = "upgrade-secret";

let child;
let base;
let dataDir;
let hook;
let received = [];

function fields(extra = {}) {
  return {
    name: "Ada Lovelace",
    email: "ada@example.com",
    phone: "555-0100",
    contactMethod: "email",
    giftTypes: "socks",
    description: "Custom socks for the team.",
    rightsAcknowledgment: "1",
    deliveryMethod: "pickup",
    wrapping: "no",
    budgetTier: "50_100",
    budgetScope: "per_gift",
    quantityMode: "small",
    theme: "classic",
    inspirationCount: "0",
    ...extra,
  };
}

function multipart(parts) {
  const boundary = `----HhBoundary${Math.random().toString(16).slice(2)}`;
  const chunks = [];
  for (const part of parts) {
    chunks.push(Buffer.from(`--${boundary}\r\n${part.headers}\r\n\r\n`));
    chunks.push(Buffer.isBuffer(part.body) ? part.body : Buffer.from(String(part.body)));
    chunks.push(Buffer.from("\r\n"));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return { body: Buffer.concat(chunks), type: `multipart/form-data; boundary=${boundary}` };
}

function textParts(values) {
  const parts = [];
  for (const [name, value] of Object.entries(values)) {
    const list = Array.isArray(value) ? value : [value];
    for (const item of list) {
      parts.push({
        headers: `Content-Disposition: form-data; name="${name}"`,
        body: item ?? "",
      });
    }
  }
  return parts;
}

async function postFields(values) {
  const built = multipart(textParts(values));
  const response = await fetch(`${base}/api/submissions`, {
    method: "POST",
    headers: { "content-type": built.type, accept: "application/json" },
    body: built.body,
  });
  return { status: response.status, data: await response.json() };
}

async function hookFor(reference) {
  const started = Date.now();
  while (Date.now() - started < 4000) {
    const found = received.find((item) => item.raw.includes(reference));
    if (found) return found;
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  throw new Error(`webhook for ${reference} did not arrive`);
}

before(async () => {
  received = [];
  hook = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      received.push({ raw: Buffer.concat(chunks).toString("utf8"), headers: req.headers });
      res.writeHead(204);
      res.end();
    });
  });
  const hookPort = await new Promise((resolve) => {
    hook.listen(0, "127.0.0.1", () => resolve(hook.address().port));
  });
  dataDir = await mkdtemp(path.join(tmpdir(), "hh-upgrades-"));
  const port = 25000 + Math.floor(Math.random() * 10000);
  let logs = "";
  child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "src/server.js"], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: dataDir,
      RATE_LIMIT_PER_HOUR: "500",
      WEBHOOK_URL: `http://127.0.0.1:${hookPort}/hooks/gift`,
      WEBHOOK_SECRET: secret,
    },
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
  hook?.close();
  if (dataDir) await rm(dataDir, { recursive: true, force: true });
});

test("grouped tabs and the color swatch chart are on the intake form", () => {
  const html = fillFormTemplate(fs.readFileSync(path.join(root, "public", "index.html"), "utf8"));
  assert.match(html, /role="tablist"/);
  assert.match(html, /id="gift-selected-count"/);
  for (const label of [
    "Custom Apparel",
    "Tumblers & Drinkware",
    "Journals & Bookmarks",
    "Totes, Gifts & Keepsakes",
    "3D, Laser & Vinyl Banners",
    "Custom Socks",
    "Bookmarks",
    "Spiral-bound",
    "Book-bound",
    "Have a referral or promo code?",
    "Running estimate",
    "Estimate only — final quote confirmed by Shelby.",
  ]) {
    assert.equal(html.includes(label.replaceAll("&", "&amp;")), true, label);
  }
  assert.match(html, /name="giftTypes" value="socks"[^>]*data-estimate="true"/);
  assert.match(html, /name="giftTypes" value="printing"[^>]*data-quote-only="true"/);
  assert.match(html, /name="giftTypes" value="engraving"[^>]*data-quote-only="true"/);
  assert.match(html, /name="giftTypes" value="vinyl"[^>]*data-quote-only="true"/);
  for (const swatch of COLOR_SWATCHES) {
    assert.equal(html.includes(swatch.label), true, swatch.label);
    assert.match(html, new RegExp(`title="${swatch.label.replace("/", "\\/")}"`));
  }
  assert.equal((html.match(/Closest available/g) || []).length > 1, true);
  assert.match(html, /name="apparelColorCustom"/);
  assert.match(html, /name="tumblerColor"/);
  assert.match(html, /name="journalType"/);
  assert.match(html, /name="bookmarksStyle"/);
  const printing = html.slice(html.indexOf('id="product-printing"'), html.indexOf('id="product-engraving"'));
  const engraving = html.slice(html.indexOf('id="product-engraving"'), html.indexOf('id="product-vinyl"'));
  const vinyl = html.slice(html.indexOf('id="product-vinyl"'), html.indexOf('id="other-gift"'));
  for (const panel of [printing, engraving, vinyl]) {
    assert.match(panel, /Custom quote \(confirmed by Shelby\)/);
    assert.doesNotMatch(panel, /data-price=|type="number"/);
  }
});

test("the price list has care instructions, live estimators, and quote-only studio work", () => {
  const html = renderPriceListPage();
  const css = fs.readFileSync(path.join(root, "public", "styles.css"), "utf8");
  assert.match(html, /id="care-instructions"/);
  assert.match(html, /Care Instructions/);
  assert.match(html, /Wash cold, inside out/);
  assert.match(html, /mild detergent/);
  assert.match(html, /No bleach or fabric softener/);
  assert.match(html, /Tumble dry low, or hang dry/);
  assert.match(html, /Do not iron directly on the design/);
  assert.match(html, /Hand wash only/);
  assert.match(html, /Do not soak/);
  assert.match(html, /Not dishwasher or microwave safe/);
  assert.match(html, /glitter, epoxy, and rhinestone finishes/);
  assert.match(html, /Spot clean fabric and hats/);
  assert.match(html, /soft damp cloth/);
  assert.match(html, /prolonged high heat/);
  assert.match(html, /id="price-live-estimates"/);
  assert.match(html, /id="est-socks-total">\$15</);
  assert.match(html, /id="est-hats-total">\$22</);
  assert.match(html, /id="est-totes-total">\$18</);
  assert.match(html, /id="est-journals-total">\$18</);
  assert.match(html, /id="est-bookmarks-total">\$6</);
  assert.match(html, /id="est-tumblers-total">\$25</);
  assert.match(html, /Other size — custom sourced, quote upon request/);
  const services = html.slice(html.indexOf('id="price-services"'), html.indexOf('id="price-live-estimates"'));
  assert.match(services, /Custom quote \(confirmed by Shelby\)/);
  assert.doesNotMatch(services, /estimate-total|type="number"/);
  assert.equal((services.match(/class="quote-pill"/g) || []).length, 3);
  assert.match(css, /#price-services,\s*#price-live-estimates,\s*#care-instructions\s*\{[^}]*margin-top:\s*44px/);
  assert.match(css, /font-family:\s*Fraunces/);
  assert.match(css, /font-family:\s*Outfit/);
  assert.match(css, /select,\s*option\s*\{[^}]*font-family:\s*var\(--sans\)/);
});

test("all seven estimators and stacked discounts use starter prices", () => {
  assert.equal(quoteTumbler().quote.totalPrice, 25);
  assert.equal(quoteTumbler({ finish: "laser", glitter: true, rhinestones: "accent", monogram: true, quantity: 2 }).quote.totalPrice, 140);
  const apparel = quoteApparelLine({
    fullBack: true,
    personalizedName: true,
    customDesign: true,
    rush: true,
    quantity: 1,
  });
  assert.equal(apparel.ok, true);
  assert.equal(apparel.line.min, 25 + 8 + 5 + 15 + 15);
  assert.equal(apparel.line.max, 25 + 12 + 5 + 35 + 25);
  assert.equal(quoteSocks().line.totalLabel, "$15");
  assert.equal(quoteSocks({ size: "youth", personalization: true, quantity: 2 }).product.totalPrice, 30);
  assert.equal(quoteHats().product.totalPrice, 22);
  assert.equal(quoteHats({ patch: true, quantity: 3 }).product.totalPrice, 81);
  assert.equal(quoteTotes().product.totalPrice, 18);
  assert.equal(quoteTotes({ style: "zippered", personalization: true }).product.totalPrice, 29);
  assert.equal(quoteJournals().product.totalPrice, 18);
  assert.equal(quoteJournals({ type: "book", personalization: true, quantity: 2 }).product.totalPrice, 58);
  assert.equal(quoteBookmarks().product.totalPrice, 6);
  assert.equal(quoteBookmarks({ style: "laminated", personalization: true, quantity: 4 }).product.totalPrice, 40);
  assert.equal(quoteSocks({ quantity: 12 }).line.quantity, 12);

  const socks = quoteSocks({ quantity: 2 }).line;
  const both = composeEstimate([socks], [], {
    promo: { enabled: true, percent: 10, label: "Holiday Special" },
    referral: { code: "REF15", percent: 15, note: REF15.note },
  });
  assert.equal(both.subtotalLabel, "$30");
  assert.equal(both.promo.amountLabel, "$3");
  assert.equal(both.referral.amountLabel, "$4.50");
  assert.equal(both.totalLabel, "$22.50");
  assert.equal(both.disclaimer, "Estimate only — final quote confirmed by Shelby.");
  assert.match(both.groupNote, /12 or more/);

  const onlyCode = composeEstimate([quoteBookmarks({ style: "laminated", quantity: 1 }).line], [], {
    referral: { code: "REF15", percent: 15, note: REF15.note },
  });
  assert.equal(onlyCode.totalLabel, "$6.80");
  const quoteOnly = composeEstimate([], [{ product: "printing", label: "3D Design & Printing", note: "Custom quote (confirmed by Shelby)" }]);
  assert.equal(quoteOnly.totalLabel, "Custom quote (confirmed by Shelby)");
  assert.equal(quoteOnly.promo, null);
});

test("REF15 is seeded in SQLite, survives restart, and comes back only if deleted", () => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), "hh-discount-"));
  try {
    const db = openDatabase(dir);
    const seeded = listReferrals(db).find((code) => code.code === "REF15");
    assert.equal(seeded.percent, 15);
    assert.equal(seeded.active, true);
    assert.equal(seeded.note, REF15.note);
    setReferralActive(db, "ref15", false);
    setPromo(db, { enabled: true, percent: 20, label: "Holiday Special" });
    db.close();

    const again = openDatabase(dir);
    assert.equal(resolveReferral(again, "REF15").error, "That code isn't active.");
    assert.deepEqual(getPromo(again), { enabled: true, percent: 20, label: "Holiday Special" });
    deleteReferral(again, "REF15");
    again.close();

    const reseeded = openDatabase(dir);
    const restored = resolveReferral(reseeded, "ref15");
    assert.equal(restored.referral.code, "REF15");
    assert.equal(restored.referral.percent, 15);
    assert.equal(restored.referral.note, REF15.note);
    reseeded.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("studio desk saves the promo, validates REF15, and keeps the discount on the submission and webhook", async () => {
  const desk = await (await fetch(`${base}/submissions`)).text();
  assert.match(desk, /Discounts &amp; Referrals/);
  assert.match(desk, /id="discounts"/);
  assert.match(desk, /Promotional discount/);
  assert.match(desk, /Per-customer referral codes/);
  assert.match(desk, /REF15/);
  assert.match(desk, /15% off/);
  assert.match(desk, /First customer referral \(referred by Shelby's husband\)/);
  assert.match(desk, /https:\/\/hh-gift-intake\.onrender\.com/);
  assert.match(desk, /your custom hoodie and socks/);
  assert.equal(referralWelcomeEmail().includes("https://hh-gift-intake.onrender.com"), true);
  assert.match(referralWelcomeEmail({ orderNote: "a linen journal" }), /a linen journal/);

  const promo = await fetch(`${base}/api/discounts/promo`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ enabled: true, percent: 10, label: "Holiday Special" }),
  });
  assert.equal(promo.status, 200);
  const savedPromo = await (await fetch(`${base}/api/discounts/public`)).json();
  assert.deepEqual(savedPromo.promo, { enabled: true, percent: 10, label: "Holiday Special" });

  const checked = await (await fetch(`${base}/api/discounts/validate?code=ref15`)).json();
  assert.equal(checked.ok, true);
  assert.equal(checked.code, "REF15");
  assert.equal(checked.percent, 15);
  const missing = await (await fetch(`${base}/api/discounts/validate?code=NOPE`)).json();
  assert.equal(missing.ok, false);

  const { status, data } = await postFields(
    fields({
      email: "referral@example.com",
      giftTypes: ["socks", "printing"],
      socksSize: "adult",
      socksQuantity: "2",
      socksPersonalization: "Ada",
      socksColor: "navy",
      referralCode: "ref15",
      description: "Navy socks with a name, plus a small 3D charm.",
    }),
  );
  assert.equal(status, 201, JSON.stringify(data));
  const estimate = data.inquiry.estimate;
  assert.equal(estimate.lines[0].label, "Custom Socks");
  assert.equal(estimate.lines[0].min, 36);
  assert.equal(estimate.subtotalLabel, "$36");
  assert.equal(estimate.promo.label, "Holiday Special");
  assert.equal(estimate.promo.percent, 10);
  assert.equal(estimate.promo.amountLabel, "$3.60");
  assert.equal(estimate.referral.code, "REF15");
  assert.equal(estimate.referral.percent, 15);
  assert.equal(estimate.referral.amountLabel, "$5.40");
  assert.equal(estimate.totalLabel, "$27");
  assert.equal(estimate.quoteOnly[0].label, "3D Design & Printing");
  assert.equal(estimate.quoteOnly[0].note, "Custom quote (confirmed by Shelby)");
  assert.equal(data.inquiry.products.socks.colorLabel, "Navy");
  assert.equal(data.inquiry.products.socks.personalizationText, "Ada");
  assert.equal(data.inquiry.discount.referral.code, "REF15");

  const detail = await (await fetch(`${base}/submissions/${data.reference}`)).text();
  assert.match(detail, /Running estimate/);
  assert.match(detail, /Custom Socks/);
  assert.match(detail, /\$27/);
  assert.match(detail, /Holiday Special/);
  assert.match(detail, /REF15/);
  assert.match(detail, /3D Design &amp; Printing/);
  assert.match(detail, /Custom quote \(confirmed by Shelby\)/);
  assert.match(detail, /Navy/);

  const hookBody = await hookFor(data.reference);
  const payload = JSON.parse(hookBody.raw);
  assert.equal(payload.inquiry.estimate.totalLabel, "$27");
  assert.equal(payload.inquiry.estimate.referral.code, "REF15");
  assert.equal(payload.inquiry.products.socks.size, "adult");
  const signature = crypto.createHmac("sha256", secret).update(hookBody.raw).digest("hex");
  assert.equal(hookBody.headers["x-hh-signature"], `sha256=${signature}`);

  const local = validateSubmission(
    fields({
      giftTypes: "bookmarks",
      bookmarksStyle: "laminated",
      bookmarksQuantity: "1",
      bookmarksPersonalization: "HL",
      referralCode: "REF15",
    }),
    { referral: { code: "REF15", percent: 15, note: REF15.note }, promo: { enabled: false, percent: 0, label: "" } },
  );
  assert.equal(local.ok, true, JSON.stringify(local.errors));
  assert.equal(local.value.estimate.totalLabel, "$8.50");
});
