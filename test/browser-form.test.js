import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const jpeg = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9];

let server;
let chrome;
let base;
let dataDir;
let send;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(check, label) {
  const started = Date.now();
  let last = "";
  while (Date.now() - started < 8000) {
    last = await evaluate(check);
    if (last) return last;
    await delay(40);
  }
  throw new Error(`Timed out waiting for ${label}: ${last}`);
}

async function evaluate(expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || JSON.stringify(result.exceptionDetails));
  }
  return result.result.value;
}

before(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "hh-intake-browser-"));
  const port = 20000 + Math.floor(Math.random() * 20000);
  let logs = "";
  server = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "src/server.js"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, RATE_LIMIT_PER_HOUR: "500" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (chunk) => {
    logs += chunk;
  });
  server.stderr.on("data", (chunk) => {
    logs += chunk;
  });
  const started = Date.now();
  while (!logs.includes("listening") && Date.now() - started < 8000) await delay(40);
  if (!logs.includes("listening")) throw new Error(logs || "server did not start");
  base = `http://127.0.0.1:${port}`;

  const debugPort = 22000 + Math.floor(Math.random() * 10000);
  chrome = spawn(
    "/usr/local/bin/google-chrome",
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      `--remote-debugging-port=${debugPort}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let version;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      version = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json();
      break;
    } catch {
      await delay(100);
    }
  }
  if (!version?.webSocketDebuggerUrl) throw new Error("Chrome DevTools did not start");
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (!message.id || !pending.has(message.id)) return;
    const waiter = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) waiter.reject(new Error(JSON.stringify(message.error)));
    else waiter.resolve(message.result);
  });
  const call = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const msgId = ++id;
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params, sessionId }));
    });
  const { targetId } = await call("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
  send = (method, params) => call(method, params, sessionId);
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: `${base}/` });
  await waitFor(
    "document.getElementById('photo-count') && document.getElementById('photo-count').textContent.includes('No photos') ? 'ready' : ''",
    "form script",
  );
});

after(async () => {
  chrome?.kill();
  server?.kill();
  if (dataDir) await rm(dataDir, { recursive: true, force: true });
});

function attachExpression(name, type, bytes = jpeg) {
  return `(() => {
    const bytes = Uint8Array.from(${JSON.stringify(bytes)});
    const file = new File([bytes], ${JSON.stringify(name)}, { type: ${JSON.stringify(type)} });
    const input = document.getElementById("inspiration");
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`;
}

async function resetForm() {
  await evaluate("document.getElementById('another').click(), 'reset'");
  await waitFor("document.getElementById('layout').hidden ? '' : 'form'", "form reset");
}

async function fillRequired() {
  await evaluate(`(() => {
    const set = (id, value) => { document.getElementById(id).value = value; };
    set("name", "Ada Lovelace");
    set("email", "ada@example.com");
    set("description", "A forest green tumbler with her initials.");
    const pick = (name, value) => {
      const input = document.querySelector('input[name="' + name + '"][value="' + value + '"]');
      input.checked = true;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    };
    pick("contactMethod", "email");
    pick("giftTypes", "tumblers");
    pick("deliveryMethod", "pickup");
    pick("wrapping", "no");
    pick("budgetTier", "under_50");
    pick("budgetScope", "total");
    pick("quantityMode", "single");
    return "filled";
  })()`);
}

test("a chosen desktop JPEG is still attached after the file input is cleared", async () => {
  await evaluate(attachExpression("Holiday Desk.JPG", "image/jpeg"));
  const count = await waitFor(
    "document.getElementById('photo-count').textContent.includes('1 of 10') ? document.getElementById('photo-count').textContent : ''",
    "jpeg preview",
  );
  assert.match(count, /1 of 10/);
  assert.equal(await evaluate("document.getElementById('inspiration').files.length"), 0);
  assert.equal(await evaluate("document.getElementById('inspiration-error').hidden"), true);
});

test("a blank filename gets a typed fallback and is saved", async () => {
  await fillRequired();
  await evaluate(attachExpression("", "image/jpeg"));
  await waitFor(
    "document.getElementById('photo-count').textContent.includes('2 of 10') ? 'two' : ''",
    "blank-name photo",
  );
  await evaluate("document.getElementById('request').requestSubmit(), 'send'");
  const reference = await waitFor("document.getElementById('ref-code').textContent", "confirmation");
  const payload = await (await fetch(`${base}/api/submissions/${reference}`)).json();
  assert.equal(payload.submission.images.length, 2);
  assert.deepEqual(
    payload.submission.images.map((image) => image.fileName).sort(),
    ["Holiday Desk.JPG", "photo.jpg"],
  );
  const warning = await evaluate("document.getElementById('thanks-warning').hidden ? 'hidden' : document.getElementById('thanks-warning').textContent");
  assert.equal(warning, "hidden");
});

test("drag-and-drop and a JFIF file with no MIME type both attach", async () => {
  await resetForm();
  await evaluate(`(() => {
    const bytes = Uint8Array.from(${JSON.stringify(jpeg)});
    const file = new File([bytes], "from-desktop.png", { type: "image/png" });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    document.getElementById("field-inspiration").dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: transfer }));
    return true;
  })()`);
  await waitFor(
    "document.getElementById('photo-count').textContent.includes('1 of 10') ? 'one' : ''",
    "dropped photo",
  );
  await evaluate(attachExpression("scan.jfif", ""));
  await waitFor(
    "document.getElementById('photo-count').textContent.includes('2 of 10') ? 'two' : ''",
    "jfif photo",
  );
  assert.equal(await evaluate("document.getElementById('inspiration-error').hidden"), true);
});

test("an unsupported PDF stays visible and blocks submit", async () => {
  await evaluate(attachExpression("notes.pdf", "application/pdf", [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0x25, 0x45]));
  const message = await waitFor(
    "document.getElementById('inspiration-error').hidden ? '' : document.getElementById('inspiration-error').textContent",
    "pdf error",
  );
  assert.match(message, /notes\.pdf/);
  assert.match(message, /JPG, PNG, WebP, GIF, HEIC, AVIF, BMP, or TIFF/);
  assert.equal(await evaluate("document.getElementById('inspiration-dismiss').hidden"), false);
  await fillRequired();
  await evaluate("document.getElementById('request').requestSubmit(), 'send'");
  await delay(200);
  assert.equal(await evaluate("document.getElementById('thanks').hidden"), true);
  assert.equal(await evaluate("document.getElementById('inspiration-error').hidden"), false);
  const before = await (await fetch(`${base}/api/submissions`)).json();
  await evaluate("document.getElementById('inspiration-dismiss').click(), 'dismiss'");
  await waitFor("document.getElementById('inspiration-error').hidden ? 'cleared' : ''", "dismissed pdf error");
  await evaluate("document.getElementById('request').requestSubmit(), 'send'");
  const reference = await waitFor("document.getElementById('ref-code').textContent", "submit without pdf");
  const payload = await (await fetch(`${base}/api/submissions/${reference}`)).json();
  assert.equal(payload.submission.images.length, 2);
  assert.equal(payload.submission.images.some((image) => /pdf/i.test(image.fileName)), false);
  assert.equal(before.count + 1, (await (await fetch(`${base}/api/submissions`)).json()).count);
});

test("a photo over 10 MB is kept off the request until the warning is dismissed", async () => {
  await resetForm();
  await evaluate(`(() => {
    const bytes = new Uint8Array(${10 * 1024 * 1024 + 32});
    bytes[0] = 0xff; bytes[1] = 0xd8; bytes[2] = 0xff;
    const file = new File([bytes], "huge-camera.JPG", { type: "image/jpeg" });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const input = document.getElementById("inspiration");
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
  const message = await waitFor(
    "document.getElementById('inspiration-error').hidden ? '' : document.getElementById('inspiration-error').textContent",
    "size error",
  );
  assert.match(message, /huge-camera\.JPG/);
  assert.match(message, /10 MB/);
  assert.equal(
    await evaluate("document.getElementById('photo-count').textContent"),
    "No photos attached yet.",
  );
});
