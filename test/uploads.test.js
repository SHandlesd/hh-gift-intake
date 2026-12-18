import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test, { after, before } from "node:test";
import { MAX_FILE_BYTES, sniffImage } from "../src/files.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "hh-intake-"));

let port = 0;
let child;
let logs = "";
let ipSeq = 1;

function jpeg(size = 32) {
  const body = Buffer.alloc(size, 0x11);
  body[0] = 0xff;
  body[1] = 0xd8;
  body[2] = 0xff;
  return body;
}

function png() {
  return Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);
}

function gif() {
  return Buffer.concat([Buffer.from("GIF89a"), Buffer.alloc(16, 0x21)]);
}

function webp() {
  const body = Buffer.alloc(20, 0);
  body.write("RIFF", 0);
  body.writeUInt32LE(12, 4);
  body.write("WEBP", 8);
  return body;
}

function ftyp(brand, extra = "") {
  const brands = `${brand}${extra}`;
  const body = Buffer.alloc(16 + brands.length);
  body.writeUInt32BE(body.length, 0);
  body.write("ftyp", 4);
  body.write(brand, 8);
  if (extra) body.write(extra, 16);
  return body;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const { port: chosen } = server.address();
      server.close((error) => (error ? reject(error) : resolve(chosen)));
    });
  });
}

function textPart(name, value) {
  return { name, value: String(value) };
}

function filePart(filename, body, type) {
  return { name: "inspiration", filename, body, type };
}

function multipart(parts) {
  const boundary = "----hhformtest";
  const chunks = [];
  for (const part of parts) {
    let header = `Content-Disposition: form-data; name="${part.name}"`;
    if (part.body !== undefined && !part.bare) header += `; filename="${part.filename ?? ""}"`;
    header += "\r\n";
    if (part.type) header += `Content-Type: ${part.type}\r\n`;
    header += "\r\n";
    chunks.push(Buffer.from(`--${boundary}\r\n${header}`));
    chunks.push(part.body === undefined ? Buffer.from(part.value ?? "") : part.body);
    chunks.push(Buffer.from("\r\n"));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    body: Buffer.concat(chunks),
  };
}

function baseFields() {
  return {
    name: "Ada Lovelace",
    email: "ada@example.com",
    contactMethod: "email",
    giftTypes: "tumblers",
    description: "A forest green tumbler with a holly sprig.",
    deliveryMethod: "pickup",
    wrapping: "no",
    budgetTier: "under_50",
    budgetScope: "per_gift",
    quantityMode: "single",
  };
}

function formParts(files = [], { count = files.length, includeCount = true } = {}) {
  const parts = Object.entries(baseFields()).map(([name, value]) => textPart(name, value));
  if (includeCount) parts.push(textPart("inspirationCount", String(count)));
  parts.push(...files);
  return parts;
}

async function post(parts) {
  const payload = multipart(parts);
  const response = await fetch(`http://127.0.0.1:${port}/api/submissions`, {
    method: "POST",
    headers: {
      "content-type": payload.contentType,
      "content-length": String(payload.body.length),
      accept: "application/json",
      "x-forwarded-for": `203.0.113.${(ipSeq++ % 250) + 1}`,
    },
    body: payload.body,
  });
  return { status: response.status, data: await response.json() };
}

async function submissionCount() {
  const response = await fetch(`http://127.0.0.1:${port}/api/submissions`);
  const data = await response.json();
  return data.count;
}

async function expectRejected(parts, pattern) {
  const beforeCount = await submissionCount();
  const result = await post(parts);
  assert.equal(result.status, 400, JSON.stringify(result.data));
  assert.equal(result.data.ok, false);
  const message = result.data.errors?.inspiration || result.data.error || "";
  assert.match(message, pattern);
  assert.equal(await submissionCount(), beforeCount);
  return result;
}

async function savedImage(result, index = 0) {
  assert.equal(result.status, 201, JSON.stringify(result.data));
  assert.equal(result.data.ok, true);
  const image = result.data.inquiry.images[index];
  assert.ok(image?.url);
  const downloaded = await fetch(image.url);
  assert.equal(downloaded.status, 200);
  return {
    image,
    bytes: Buffer.from(await downloaded.arrayBuffer()),
    contentType: downloaded.headers.get("content-type"),
  };
}

before(async () => {
  port = await freePort();
  child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "src/server.js"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, WEBHOOK_URL: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => {
    logs += chunk;
  });
  child.stderr.on("data", (chunk) => {
    logs += chunk;
  });
  const started = Date.now();
  while (Date.now() - started < 8000) {
    if (child.exitCode !== null) break;
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (response.ok) return;
    } catch {
      /* the server is still booting */
    }
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  throw new Error(`server did not start\n${logs}`);
});

after(async () => {
  if (child && child.exitCode === null) {
    child.kill("SIGTERM");
    await once(child, "exit").catch(() => {});
  }
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test("sniffs phone and desktop image signatures", () => {
  assert.equal(sniffImage(jpeg()), "image/jpeg");
  assert.equal(sniffImage(png()), "image/png");
  assert.equal(sniffImage(gif()), "image/gif");
  assert.equal(sniffImage(webp()), "image/webp");
  assert.equal(sniffImage(ftyp("heic", "mif1")), "image/heic");
  assert.equal(sniffImage(ftyp("mif1", "heic")), "image/heic");
  assert.equal(sniffImage(ftyp("mif1", "mif1")), "image/heif");
  assert.equal(sniffImage(ftyp("avif", "mif1")), null);
  assert.equal(sniffImage(Buffer.from("not an image!!")), null);
  assert.equal(sniffImage(jpeg(8)), null);
});

test("saves a normal photo and serves it from the studio", async () => {
  const body = jpeg();
  const result = await post(formParts([filePart("tree.jpg", body, "image/jpeg")]));
  const saved = await savedImage(result);
  assert.equal(saved.image.fileName, "tree.jpg");
  assert.equal(saved.image.mimeType, "image/jpeg");
  assert.equal(saved.contentType, "image/jpeg");
  assert.deepEqual(saved.bytes, body);
  assert.equal(result.data.inquiry.images.length, 1);

  const detail = await fetch(result.data.inquiry.links.inquiry);
  const html = await detail.text();
  assert.equal(detail.status, 200);
  assert.match(html, /tree\.jpg/);
  assert.doesNotMatch(html, /No inspiration photos were attached/);
});

test("saves jpg, png, webp, gif, heic, and heif photos", async () => {
  const samples = [
    ["holiday.jpg", jpeg(), "image/jpeg", "image/jpeg"],
    ["idea.png", png(), "image/png", "image/png"],
    ["layout.webp", webp(), "image/webp", "image/webp"],
    ["card.gif", gif(), "image/gif", "image/gif"],
    ["IMG_1234.HEIC", ftyp("heic", "mif1"), "", "image/heic"],
    ["still.heif", ftyp("mif1", "heic"), "image/heic", "image/heic"],
  ];
  const result = await post(
    formParts(samples.map(([name, body, type]) => filePart(name, body, type))),
  );
  assert.equal(result.data.inquiry.images.length, samples.length);
  for (let index = 0; index < samples.length; index += 1) {
    const [name, body, , mime] = samples[index];
    const saved = await savedImage(result, index);
    assert.equal(saved.image.fileName, name);
    assert.equal(saved.image.mimeType, mime);
    assert.equal(saved.contentType, mime);
    assert.deepEqual(saved.bytes, body);
  }
});

test("accepts a jpeg sent with a nonstandard image/jpg type", async () => {
  const body = jpeg();
  const result = await post(formParts([filePart("phone.jpg", body, "image/jpg")]));
  const saved = await savedImage(result);
  assert.equal(saved.image.mimeType, "image/jpeg");
  assert.deepEqual(saved.bytes, body);
});

test("keeps a photo of exactly 10 MB and rejects one byte more", { timeout: 20000 }, async () => {
  const exact = jpeg(MAX_FILE_BYTES);
  const exactResult = await post(formParts([filePart("exact.jpg", exact, "image/jpeg")]));
  const saved = await savedImage(exactResult);
  assert.equal(saved.bytes.length, MAX_FILE_BYTES);
  assert.equal(saved.image.mimeType, "image/jpeg");

  await expectRejected(
    formParts([filePart("big.jpg", jpeg(MAX_FILE_BYTES + 1), "image/jpeg")]),
    /big\.jpg is over 10 MB/,
  );
});

test("rejects an empty filename instead of saving zero photos", async () => {
  const result = await expectRejected(
    formParts([filePart("", jpeg(), "image/jpeg")], { count: 1 }),
    /didn't come through/,
  );
  assert.equal(result.data.inquiry, undefined);
});

test("rejects a file part that omits the filename parameter", async () => {
  await expectRejected(
    formParts([{ name: "inspiration", bare: true, type: "image/png", body: png() }], { count: 1 }),
    /didn't come through/,
  );
});

test("does not keep the valid photos when another photo arrives malformed", async () => {
  await expectRejected(
    formParts(
      [filePart("tree.jpg", jpeg(), "image/jpeg"), filePart("", png(), "image/png")],
      { count: 2 },
    ),
    /didn't come through/,
  );
});

test("rejects a count that does not match the photos received", async () => {
  await expectRejected(
    formParts([filePart("tree.jpg", jpeg(), "image/jpeg")], { count: 2 }),
    /didn't come through/,
  );
});

test("still accepts a named photo when an older client omits the count", async () => {
  const body = png();
  const result = await post(
    formParts([filePart("legacy.png", body, "image/png")], { includeCount: false }),
  );
  const saved = await savedImage(result);
  assert.equal(saved.image.fileName, "legacy.png");
  assert.deepEqual(saved.bytes, body);
});

test("saves an octet-stream photo whose filename is empty by sniffing the bytes", async () => {
  const body = jpeg();
  const result = await post(formParts([filePart("", body, "application/octet-stream")]));
  const saved = await savedImage(result);
  assert.equal(saved.image.fileName, "photo");
  assert.equal(saved.image.mimeType, "image/jpeg");
  assert.deepEqual(saved.bytes, body);
});

test("rejects a named file that is not a photo", async () => {
  await expectRejected(
    formParts([filePart("notes.jpg", Buffer.from("this is not a photo"), "image/jpeg")]),
    /needs to be a JPG, PNG, WebP, GIF, or HEIC photo/,
  );
});

test("rejects an empty photo", async () => {
  await expectRejected(
    formParts([filePart("empty.jpg", Buffer.alloc(0), "image/jpeg")]),
    /empty\.jpg is empty/,
  );
});

test("rejects an AVIF file instead of storing it as HEIF", async () => {
  await expectRejected(
    formParts([filePart("shot.avif", ftyp("avif", "mif1"), "image/avif")]),
    /needs to be a JPG, PNG, WebP, GIF, or HEIC photo/,
  );
});

test("rejects the eleventh photo and saves nothing", async () => {
  const files = Array.from({ length: 11 }, (_, index) =>
    filePart(`photo-${index}.jpg`, jpeg(24 + index), "image/jpeg"),
  );
  await expectRejected(formParts(files, { count: 11 }), /up to 10 inspiration photos/);
});

test("saves a request that has no photos", async () => {
  const result = await post(formParts([], { count: 0 }));
  assert.equal(result.status, 201);
  assert.equal(result.data.inquiry.images.length, 0);
  const detail = await fetch(result.data.inquiry.links.inquiry);
  const html = await detail.text();
  assert.match(html, /No inspiration photos were attached/);

  const withoutCount = await post(formParts([], { includeCount: false }));
  assert.equal(withoutCount.status, 201);
  assert.equal(withoutCount.data.inquiry.images.length, 0);
});
