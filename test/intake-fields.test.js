import assert from "node:assert/strict";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const secret = "desk-secret";
const jpeg = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01,
  0x00, 0x00, 0xff, 0xd9,
]);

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
    giftTypes: "journals",
    description: "A linen journal with her initials on the cover.",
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

async function postFields(values, files = []) {
  const built = multipart([...textParts(values), ...files]);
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

  dataDir = await mkdtemp(path.join(tmpdir(), "hh-intake-fields-"));
  const port = 18000 + Math.floor(Math.random() * 20000);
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

test("persists the tumbler estimate and project notes through the desk and signed webhook", async () => {
  const { status, data } = await postFields(
    fields({
      email: "team@example.com",
      giftTypes: ["tumblers", "apparel", "hats", "vinyl", "journals"],
      description: "Team tumblers, hats, and a banner for Saturday.",
      tumblerEstimate: "yes",
      tumblerSize: "custom",
      tumblerFinish: "laser",
      tumblerGlitter: "yes",
      tumblerRhinestones: "accent",
      tumblerMonogram: "yes",
      tumblerQuantity: "12",
      designReadiness: "design",
      itemSource: "customer",
      apparelNotes: "Four adult L, two youth M",
      hatNotes: "Navy dad hats",
      bannerNotes: "3 ft by 8 ft, outdoor",
      inspirationCount: "1",
    }),
    [
      {
        headers:
          'Content-Disposition: form-data; name="inspiration"; filename="palette.jpg"\r\nContent-Type: image/jpeg',
        body: jpeg,
      },
    ],
  );
  assert.equal(status, 201, JSON.stringify(data));
  const tumbler = data.inquiry.tumbler;
  assert.equal(tumbler.unitPrice, 70);
  assert.equal(tumbler.totalPrice, 840);
  assert.equal(tumbler.summary, "$70 each · $840 estimated total");
  assert.equal(tumbler.customSize, true);
  assert.equal(tumbler.groupDiscount, true);
  assert.equal(tumbler.extraCraftTime, true);
  assert.equal(tumbler.glitter, true);
  assert.equal(tumbler.rhinestones, "accent");
  assert.equal(tumbler.monogram, true);
  assert.deepEqual(tumbler.addOns, [
    "Glitter Finish (epoxy sealed) (+$15)",
    "Accent Rhinestones (+$20)",
    "Custom Name / Monogram (+$5)",
  ]);
  assert.equal(data.inquiry.details.designReadiness, "design");
  assert.equal(data.inquiry.details.designReadinessLabel, "Please design it for me");
  assert.equal(data.inquiry.details.itemSourceLabel, "I'm providing my own item to customize");
  assert.equal(data.inquiry.details.apparelNotes, "Four adult L, two youth M");
  assert.equal(data.inquiry.details.hatNotes, "Navy dad hats");
  assert.equal(data.inquiry.details.bannerNotes, "3 ft by 8 ft, outdoor");
  assert.equal(data.inquiry.images.length, 1);
  assert.ok(data.inquiry.request.giftTypeLabels.includes("Custom Tumblers & Drinkware"));
  assert.ok(data.inquiry.request.giftTypeLabels.includes("Vinyl Banners & Signs"));

  const saved = await (await fetch(`${base}/api/submissions/${data.reference}`)).json();
  assert.equal(saved.submission.tumbler.summaryText.includes("$70 each · $840 estimated total"), true);
  assert.match(saved.submission.tumbler.summaryText, /Estimate only/);
  assert.match(saved.submission.tumbler.summaryText, /20 oz starting estimate/);
  assert.match(saved.submission.tumbler.summaryText, /group\/team discount/);

  const desk = await (await fetch(`${base}/submissions/${data.reference}`)).text();
  assert.match(desk, /Tumbler estimate/);
  assert.match(desk, /\$70/);
  assert.match(desk, /\$840/);
  assert.match(desk, /Other size — custom sourced/);
  assert.match(desk, /Laser Engraved/);
  assert.match(desk, /Accent Rhinestones/);
  assert.match(desk, /Four adult L, two youth M/);
  assert.match(desk, /Navy dad hats/);
  assert.match(desk, /3 ft by 8 ft, outdoor/);
  assert.match(desk, /Please design it for me/);
  assert.match(desk, /providing my own item/);
  const list = await (await fetch(`${base}/submissions`)).text();
  assert.match(list, /Tumbler est\. \$840/);

  const hookBody = await hookFor(data.reference);
  const payload = JSON.parse(hookBody.raw);
  assert.equal(payload.event, "gift_inquiry.created");
  assert.equal(payload.inquiry.reference, data.reference);
  assert.equal(payload.inquiry.tumbler.totalPrice, 840);
  assert.match(payload.inquiry.tumbler.summaryText, /Custom tumbler estimate/);
  assert.equal(payload.inquiry.details.bannerNotes, "3 ft by 8 ft, outdoor");
  const signature = crypto.createHmac("sha256", secret).update(hookBody.raw).digest("hex");
  assert.equal(hookBody.headers["x-hh-signature"], `sha256=${signature}`);
  assert.equal(hookBody.headers["x-hub-signature-256"], `sha256=${signature}`);
  assert.equal(hookBody.headers["x-webhook-secret"], secret);
  assert.equal(hookBody.headers.authorization, `Bearer ${secret}`);
});

test("a journal request does not invent tumbler pricing, and a legacy category still saves", async () => {
  const quiet = await postFields(fields({ email: "quiet@example.com", apparelNotes: "do not keep" }));
  assert.equal(quiet.status, 201, JSON.stringify(quiet.data));
  assert.equal(quiet.data.inquiry.tumbler, null);
  assert.equal(quiet.data.inquiry.details.apparelNotes, "");
  assert.equal(quiet.data.inquiry.details.itemSource, "studio");
  const quietDesk = await (await fetch(`${base}/submissions/${quiet.data.reference}`)).text();
  assert.doesNotMatch(quietDesk, /Tumbler estimate/);

  const legacy = await postFields(
    fields({
      email: "legacy@example.com",
      giftTypes: ["decor", "ornaments"],
      description: "A small engraved sign from the previous form.",
    }),
  );
  assert.equal(legacy.status, 201, JSON.stringify(legacy.data));
  assert.deepEqual(legacy.data.inquiry.request.giftTypeLabels, ["Home decor & signs", "Ornaments & keepsakes"]);
  assert.equal(legacy.data.inquiry.tumbler, null);
});

test("an older sqlite row still renders with its original category names", async () => {
  const db = new DatabaseSync(path.join(dataDir, "intake.sqlite"));
  const payload = {
    christmasRush: true,
    contact: { name: "Grace Hopper", email: "grace@example.com", phone: "555-0199", method: "phone" },
    request: {
      giftTypes: ["apparel", "tumblers", "decor", "engraving"],
      giftTypeOther: "",
      recipientNotes: "A coworker",
      personalization: "GH",
      description: "A tote and a tumbler from the old form.",
    },
    delivery: {
      method: "pickup",
      wrapping: "yes",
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
      colors: "navy",
      theme: "classic",
      themeOther: "",
      eventDate: "",
      anythingElse: "",
    },
  };
  db.prepare(
    "INSERT INTO submissions (reference, created_at, payload, christmas_rush) VALUES (?, ?, ?, ?)",
  ).run("HH-2024-ABCD", "2024-11-02T12:00:00.000Z", JSON.stringify(payload), 1);
  db.close();

  const body = await (await fetch(`${base}/api/submissions/HH-2024-ABCD`)).json();
  assert.equal(body.ok, true);
  assert.equal(body.submission.tumbler, null);
  assert.deepEqual(body.submission.request.giftTypeLabels, [
    "Custom apparel & totes",
    "Personalized tumblers & drinkware",
    "Home decor & signs",
    "Engraving & monogramming",
  ]);
  const desk = await (await fetch(`${base}/submissions/HH-2024-ABCD`)).text();
  assert.match(desk, /Custom apparel &amp; totes/);
  assert.match(desk, /Personalized tumblers &amp; drinkware/);
  assert.match(desk, /Home decor &amp; signs/);
  assert.match(desk, /Engraving &amp; monogramming/);
  assert.match(desk, /Christmas Rush/);
  assert.doesNotMatch(desk, /Tumbler estimate/);
});

test("a new request must include the explicit rights acknowledgment", async () => {
  const missing = fields({ email: "rights-test@example.com" });
  delete missing.rightsAcknowledgment;
  for (const payload of [missing, { ...missing, rightsAcknowledgment: "0" }]) {
    const { status, data } = await postFields(payload);
    assert.equal(status, 400);
    assert.match(data.errors.rightsAcknowledgment, /acknowledge/i);
  }
  const accepted = await postFields({ ...missing, rightsAcknowledgment: "1" });
  assert.equal(accepted.status, 201);
});
