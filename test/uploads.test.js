import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { MAX_FILE_BYTES, sniffImage } from "../src/files.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const jpeg = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01,
  0x00, 0x00, 0xff, 0xd9,
]);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00]);
const gif = Buffer.from("GIF89a0123456789", "ascii");
const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]);
const bmp = Buffer.concat([Buffer.from("BM"), Buffer.alloc(16)]);
const tiff = Buffer.concat([Buffer.from("II*\u0000", "ascii"), Buffer.alloc(12)]);

function ftyp(brand, extra = "") {
  const payload = Buffer.concat([Buffer.from(brand, "ascii"), Buffer.alloc(4), Buffer.from(extra, "ascii")]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(8 + payload.length);
  return Buffer.concat([size, Buffer.from("ftyp"), payload]);
}

const heic = ftyp("heic", "mif1heic");
const avif = ftyp("avif", "mif1avif");
const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF");

let child;
let base;
let dataDir;

function fields(extra = {}) {
  return {
    name: "Ada Lovelace",
    email: "ada@example.com",
    phone: "555-0100",
    contactMethod: "email",
    giftTypes: "tumblers",
    description: "A forest green tumbler with her initials.",
    rightsAcknowledgment: "1",
    deliveryMethod: "pickup",
    wrapping: "no",
    budgetTier: "under_50",
    budgetScope: "total",
    quantityMode: "single",
    theme: "classic",
    hh_leave_blank: "",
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
  return Object.entries(values).map(([name, value]) => ({
    headers: `Content-Disposition: form-data; name="${name}"`,
    body: value,
  }));
}

async function postMultipart(parts) {
  const built = multipart(parts);
  const response = await fetch(`${base}/api/submissions`, {
    method: "POST",
    headers: { "content-type": built.type, accept: "application/json" },
    body: built.body,
  });
  return { status: response.status, data: await response.json() };
}

async function submissionCount() {
  const response = await fetch(`${base}/api/submissions`);
  const data = await response.json();
  return data.count;
}

before(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "hh-intake-"));
  const port = 18000 + Math.floor(Math.random() * 20000);
  let logs = "";
  child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "src/server.js"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, RATE_LIMIT_PER_HOUR: "500" },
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

describe("upload handling", { concurrency: 1 }, () => {
test("sniffs common phone and desktop image formats", () => {
  assert.equal(sniffImage(jpeg), "image/jpeg");
  assert.equal(sniffImage(png), "image/png");
  assert.equal(sniffImage(gif), "image/gif");
  assert.equal(sniffImage(webp), "image/webp");
  assert.equal(sniffImage(bmp), "image/bmp");
  assert.equal(sniffImage(tiff), "image/tiff");
  assert.equal(sniffImage(heic), "image/heic");
  assert.equal(sniffImage(avif), "image/avif");
  assert.equal(sniffImage(pdf), null);
  assert.equal(sniffImage(Buffer.from("hello world!!")), null);
});

test("saves a normal desktop JPEG and serves the same bytes", async () => {
  const { status, data } = await postMultipart([
    ...textParts(fields({ inspirationCount: "1" })),
    {
      headers: 'Content-Disposition: form-data; name="inspiration"; filename="desk photo.JPG"\r\nContent-Type: image/jpeg',
      body: jpeg,
    },
  ]);
  assert.equal(status, 201, JSON.stringify(data));
  assert.equal(data.inquiry.images.length, 1);
  assert.equal(data.inquiry.images[0].fileName, "desk photo.JPG");
  assert.equal(data.inquiry.images[0].mimeType, "image/jpeg");
  assert.match(data.inquiry.images[0].storedName, /^[a-f0-9]{8}\.jpg$/);
  const downloaded = Buffer.from(await (await fetch(data.inquiry.images[0].url)).arrayBuffer());
  assert.deepEqual(downloaded, jpeg);
  const desk = await (await fetch(`${base}/submissions/${data.reference}`)).text();
  assert.match(desk, /desk photo\.JPG/);
});

test("saves JFIF, HEIC, AVIF, BMP, TIFF, PNG, GIF, and WebP", async () => {
  const samples = [
    ["scan.jfif", "application/octet-stream", jpeg, "image/jpeg", ".jpg"],
    ["IMG_2048.HEIC", "", heic, "image/heic", ".heic"],
    ["phone.avif", "image/avif", avif, "image/avif", ".avif"],
    ["paint.bmp", "image/bmp", bmp, "image/bmp", ".bmp"],
    ["scan.tiff", "image/tiff", tiff, "image/tiff", ".tif"],
    ["snap.png", "image/png", png, "image/png", ".png"],
    ["anim.gif", "image/gif", gif, "image/gif", ".gif"],
    ["idea.webp", "image/webp", webp, "image/webp", ".webp"],
  ];
  for (const [name, type, body, mime, ext] of samples) {
    const headers = [
      `Content-Disposition: form-data; name="inspiration"; filename="${name}"`,
      type ? `Content-Type: ${type}` : "",
    ]
      .filter(Boolean)
      .join("\r\n");
    const { status, data } = await postMultipart([
      ...textParts(fields({ inspirationCount: "1", email: `${name}@example.com` })),
      { headers, body },
    ]);
    assert.equal(status, 201, `${name} ${JSON.stringify(data)}`);
    assert.equal(data.inquiry.images.length, 1, name);
    assert.equal(data.inquiry.images[0].mimeType, mime, name);
    assert.match(data.inquiry.images[0].storedName, new RegExp(`${ext.replace(".", "\\.")}$`), name);
  }
});

test("rejects a photo whose filename is missing instead of saving images 0", async () => {
  const beforeCount = await submissionCount();
  const cases = [
    'Content-Disposition: form-data; name="inspiration"; filename=""\r\nContent-Type: image/jpeg',
    'Content-Disposition: form-data; name="inspiration"\r\nContent-Type: image/jpeg',
    'Content-Disposition: form-data; name="inspiration"; filename="cafe.jpg"; filename*="UTF-8\'\'cafe.jpg"\r\nContent-Type: image/jpeg',
  ];
  for (const headers of cases) {
    const { status, data } = await postMultipart([
      ...textParts(fields({ inspirationCount: "1" })),
      { headers, body: jpeg },
    ]);
    assert.equal(status, 400, headers);
    assert.equal(data.ok, false);
    assert.match(data.errors.inspiration, /photo didn't come through/i);
  }
  assert.equal(await submissionCount(), beforeCount);
});

test("still accepts an octet-stream upload with an empty filename when the bytes are a photo", async () => {
  const { status, data } = await postMultipart([
    ...textParts(fields({ inspirationCount: "1" })),
    {
      headers: 'Content-Disposition: form-data; name="inspiration"; filename=""\r\nContent-Type: application/octet-stream',
      body: jpeg,
    },
  ]);
  assert.equal(status, 201, JSON.stringify(data));
  assert.equal(data.inquiry.images.length, 1);
  assert.equal(data.inquiry.images[0].mimeType, "image/jpeg");
  assert.equal(data.inquiry.images[0].fileName, "photo");
});

test("rejects pdf, text renamed as jpg, empty files, and files over 10 MB without saving", async () => {
  const beforeCount = await submissionCount();
  const tooBig = Buffer.concat([jpeg.subarray(0, 3), Buffer.alloc(10 * 1024 * 1024)]);
  const cases = [
    ["notes.pdf", "application/pdf", pdf],
    ["photo.jpg", "image/jpeg", Buffer.from("this is not really a photo!!")],
    ["empty.jpg", "image/jpeg", Buffer.alloc(0)],
    ["huge.jpg", "image/jpeg", tooBig],
  ];
  for (const [name, type, body] of cases) {
    const { status, data } = await postMultipart([
      ...textParts(fields({ inspirationCount: "1" })),
      {
        headers: `Content-Disposition: form-data; name="inspiration"; filename="${name}"\r\nContent-Type: ${type}`,
        body,
      },
    ]);
    assert.equal(status, 400, `${name} ${JSON.stringify(data)}`);
    assert.match(data.errors.inspiration, /photo|empty|10 MB/i, name);
  }
  assert.equal(await submissionCount(), beforeCount);
});

test("keeps a photo of exactly 10 MB", { timeout: 20000 }, async () => {
  const exact = Buffer.alloc(MAX_FILE_BYTES);
  jpeg.copy(exact);
  const { status, data } = await postMultipart([
    ...textParts(fields({ inspirationCount: "1" })),
    {
      headers: 'Content-Disposition: form-data; name="inspiration"; filename="exact.jpg"\r\nContent-Type: image/jpeg',
      body: exact,
    },
  ]);
  assert.equal(status, 201, JSON.stringify(data));
  assert.equal(data.inquiry.images.length, 1);
  assert.equal(data.inquiry.images[0].size, MAX_FILE_BYTES);
  assert.equal(data.inquiry.images[0].mimeType, "image/jpeg");
});

test("does not keep a valid photo when another attached photo fails", async () => {
  const beforeCount = await submissionCount();
  const { status, data } = await postMultipart([
    ...textParts(fields({ inspirationCount: "2" })),
    {
      headers: 'Content-Disposition: form-data; name="inspiration"; filename="ok.jpg"\r\nContent-Type: image/jpeg',
      body: jpeg,
    },
    {
      headers: 'Content-Disposition: form-data; name="inspiration"; filename="notes.pdf"\r\nContent-Type: application/pdf',
      body: pdf,
    },
  ]);
  assert.equal(status, 400, JSON.stringify(data));
  assert.match(data.errors.inspiration, /notes\.pdf/);
  assert.equal(await submissionCount(), beforeCount);
});

test("rejects a count mismatch when a file part is dropped", async () => {
  const beforeCount = await submissionCount();
  const { status, data } = await postMultipart(textParts(fields({ inspirationCount: "1" })));
  assert.equal(status, 400, JSON.stringify(data));
  assert.match(data.errors.inspiration, /didn't come through/);
  assert.equal(await submissionCount(), beforeCount);
});

test("still allows a request with no photos", async () => {
  const { status, data } = await postMultipart(textParts(fields({ inspirationCount: "0" })));
  assert.equal(status, 201, JSON.stringify(data));
  assert.equal(data.inquiry.images.length, 0);
});

test("keeps a photo that arrives after a long list of fields", async () => {
  const extra = {};
  for (let index = 0; index < 100; index += 1) extra[`note${index}`] = `detail ${index}`;
  const { status, data } = await postMultipart([
    ...textParts(fields({ inspirationCount: "1", ...extra })),
    {
      headers: 'Content-Disposition: form-data; name="inspiration"; filename="after-fields.jpg"\r\nContent-Type: image/jpeg',
      body: jpeg,
    },
  ]);
  assert.equal(status, 201, JSON.stringify(data));
  assert.equal(data.inquiry.images.length, 1);
  assert.equal(data.inquiry.images[0].fileName, "after-fields.jpg");
});

test("saves several photos in the order they were attached", async () => {
  const { status, data } = await postMultipart([
    ...textParts(fields({ inspirationCount: "3" })),
    {
      headers: 'Content-Disposition: form-data; name="inspiration"; filename="one.jpg"\r\nContent-Type: image/jpeg',
      body: jpeg,
    },
    {
      headers: 'Content-Disposition: form-data; name="inspiration"; filename="two.png"\r\nContent-Type: image/png',
      body: png,
    },
    {
      headers: 'Content-Disposition: form-data; name="inspiration"; filename="three.gif"\r\nContent-Type: image/gif',
      body: gif,
    },
  ]);
  assert.equal(status, 201, JSON.stringify(data));
  assert.deepEqual(
    data.inquiry.images.map((image) => image.fileName),
    ["one.jpg", "two.png", "three.gif"],
  );
});
});
