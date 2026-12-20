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
    process.env.CHROME_BIN || "/usr/local/bin/google-chrome",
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
    pick("rightsAcknowledgment", "1");
    return "filled";
  })()`);
}

test("the acknowledgment starts unchecked, fits on mobile, and blocks sending", async () => {
  assert.equal(await evaluate("document.getElementById('rightsAcknowledgment').checked"), false);
  await send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 1, mobile: true });
  try {
    assert.equal(await evaluate(`(() => {
      const label = document.querySelector('label[for="rightsAcknowledgment"]');
      const box = label.getBoundingClientRect();
      const text = label.querySelector("small");
      return box.left >= 0 && box.right <= innerWidth && text.scrollWidth <= text.clientWidth;
    })()`), true);
    await fillRequired();
    assert.equal(await evaluate("new FormData(document.getElementById('inquiry-form')).get('rightsAcknowledgment')"), "1");
    await evaluate("document.getElementById('rightsAcknowledgment').checked = false; document.getElementById('inquiry-form').requestSubmit(); true");
    await waitFor("!document.getElementById('rightsAcknowledgment-error').hidden", "acknowledgment error");
    assert.equal(await evaluate("document.getElementById('thanks').hidden"), true);
  } finally {
    await send("Emulation.clearDeviceMetricsOverride");
  }
});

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
  await evaluate("document.getElementById('inquiry-form').requestSubmit(), 'send'");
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
  await evaluate("document.getElementById('inquiry-form').requestSubmit(), 'send'");
  await delay(200);
  assert.equal(await evaluate("document.getElementById('thanks').hidden"), true);
  assert.equal(await evaluate("document.getElementById('inspiration-error').hidden"), false);
  const before = await (await fetch(`${base}/api/submissions`)).json();
  await evaluate("document.getElementById('inspiration-dismiss').click(), 'dismiss'");
  await waitFor("document.getElementById('inspiration-error').hidden ? 'cleared' : ''", "dismissed pdf error");
  await evaluate("document.getElementById('inquiry-form').requestSubmit(), 'send'");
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

test("the catalog, tumbler calculator, and project notes work on a phone-sized screen", async () => {
  await resetForm();
  await send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  try {
    const catalog = await evaluate(`(() => {
      const text = document.body.innerText;
      const source = document.body.textContent;
      const visible = [
        "What we customize",
        "Browse the price list",
        "Vinyl Banners",
        "Hats & Headwear",
        "Custom Socks",
        "Journals & Bookmarks",
        "3D, Laser & Vinyl Banners",
        "Nothing goes into production",
      ].every((label) => text.includes(label));
      const catalogText = [
        "Custom Tumblers & Drinkware",
        "3D Design & Printing",
        "Laser Engraving",
        "Bookmarks",
        "Closest available",
        "Heather Gray",
      ].every((label) => source.includes(label));
      return visible && catalogText && !text.includes("Custom apparel & totes") ? "catalog" : text.slice(0, 200);
    })()`);
    assert.equal(catalog, "catalog");
    assert.equal(await evaluate("document.getElementById('tumbler-calc').hidden"), true);

    await evaluate("document.getElementById('tumbler-toggle').click(), 'open'");
    await waitFor("document.getElementById('tumbler-calc').hidden ? '' : 'open'", "tumbler calculator");
    assert.equal(await evaluate("document.getElementById('tumbler-total').textContent"), "$25");
    assert.equal(await evaluate("document.getElementById('tumbler-each').textContent"), "$25 each");

    await evaluate(`(() => {
      const pick = (name, value) => {
        const input = document.querySelector('#tumbler-calc input[name="' + name + '"][value="' + value + '"]');
        input.checked = true;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      };
      pick("tumblerSize", "custom");
      pick("tumblerFinish", "laser");
      pick("tumblerRhinestones", "accent");
      const glitter = document.getElementById("tumblerGlitter");
      glitter.checked = true;
      glitter.dispatchEvent(new Event("change", { bubbles: true }));
      const monogram = document.getElementById("tumblerMonogram");
      monogram.checked = true;
      monogram.dispatchEvent(new Event("change", { bubbles: true }));
      const quantity = document.getElementById("tumblerQuantity");
      quantity.value = "12";
      quantity.dispatchEvent(new Event("input", { bubbles: true }));
      const gift = (value) => {
        const input = document.querySelector('input[name="giftTypes"][value="' + value + '"]');
        input.checked = true;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      };
      gift("apparel");
      gift("hats");
      gift("vinyl");
      return "set";
    })()`);
    assert.equal(await evaluate("document.getElementById('tumbler-total').textContent"), "$840");
    assert.equal(await evaluate("document.getElementById('tumbler-each').textContent"), "$70 each");
    assert.equal(await evaluate("document.getElementById('tumbler-size-note').hidden"), false);
    assert.equal(await evaluate("document.getElementById('tumbler-group-note').hidden"), false);
    assert.equal(await evaluate("document.getElementById('tumbler-craft-note').hidden"), false);
    assert.equal(await evaluate("document.getElementById('apparel-notes').hidden"), false);
    assert.equal(await evaluate("document.getElementById('hat-notes').hidden"), false);
    assert.equal(await evaluate("document.getElementById('banner-notes').hidden"), false);
    const overflow = await evaluate(
      "document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 ? 'ok' : String(document.documentElement.scrollWidth)",
    );
    assert.equal(overflow, "ok");

    await fillRequired();
    await evaluate(`(() => {
      const set = (id, value) => {
        const input = document.getElementById(id);
        input.value = value;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      };
      set("apparelNotes", "Two adult large");
      set("hatNotes", "Stone dad hats");
      set("bannerNotes", "2 ft by 4 ft, indoor");
      const design = document.querySelector('input[name="designReadiness"][value="artwork"]');
      design.checked = true;
      design.dispatchEvent(new Event("change", { bubbles: true }));
      const source = document.querySelector('input[name="itemSource"][value="customer"]');
      source.checked = true;
      source.dispatchEvent(new Event("change", { bubbles: true }));
      return "details";
    })()`);
    await evaluate("document.getElementById('ref-code').textContent = ''");
    await evaluate("document.getElementById('thanks').hidden = true");
    await evaluate("document.getElementById('inquiry-form').requestSubmit(), 'send'");
    const reference = await waitFor(
      "document.getElementById('thanks').hidden ? '' : document.getElementById('ref-code').textContent",
      "tumbler confirmation",
    );
    const thanks = await evaluate("document.getElementById('thanks-tumbler').innerText");
    assert.match(thanks, /\$70 each · \$840 estimated total/);
    assert.match(thanks, /Estimate only/);
    assert.match(thanks, /group\/team discount/);
    const facts = await evaluate("document.getElementById('thanks-facts').innerText");
    assert.match(facts, /Two adult large/);
    assert.match(facts, /Stone dad hats/);
    assert.match(facts, /2 ft by 4 ft, indoor/);
    assert.match(facts, /artwork \/ a logo ready/);
    assert.match(facts, /providing my own item/);

    const payload = await (await fetch(`${base}/api/submissions/${reference}`)).json();
    assert.equal(payload.submission.tumbler.totalPrice, 840);
    assert.equal(payload.submission.tumbler.finish, "laser");
    assert.equal(payload.submission.tumbler.rhinestones, "accent");
    assert.equal(payload.submission.details.apparelNotes, "Two adult large");
    assert.equal(payload.submission.details.bannerNotes, "2 ft by 4 ft, indoor");
    assert.equal(payload.submission.images.length, 0);
  } finally {
    await send("Emulation.clearDeviceMetricsOverride");
  }
});

test("the two paths sit under what we customize and the quote path focuses the form", async () => {
  await send("Page.navigate", { url: `${base}/` });
  await waitFor(
    "document.getElementById('path-choice') && document.getElementById('photo-count') && document.getElementById('photo-count').textContent.includes('No photos') ? 'ready' : ''",
    "home with paths",
  );
  const order = await evaluate(`(() => {
    const offer = document.getElementById('offer-title');
    const choice = document.getElementById('path-choice');
    const form = document.getElementById('inquiry-form');
    const browse = choice.querySelector('a[href="/price-list"]');
    const skip = choice.querySelector('a[href="#inquiry-form"]');
    const offerFirst = (offer.compareDocumentPosition(choice) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    const formAfter = (choice.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    const outsideForm = !form.contains(choice);
    const visible = browse.getBoundingClientRect().height > 40 && skip.getBoundingClientRect().height > 40;
    const labels = browse.querySelector('strong').textContent + '|' + skip.querySelector('strong').textContent;
    const expected = 'Browse the price list|Skip pricing \\u2014 just send in my request for a quote';
    return offerFirst && formAfter && outsideForm && visible && labels === expected ? 'ready' : labels;
  })()`);
  assert.equal(order, "ready");

  await evaluate(`document.querySelector('#path-choice a[href="#inquiry-form"]').click()`);
  const focused = await waitFor(
    `(() => {
      const form = document.getElementById('inquiry-form');
      if (!form || document.activeElement !== form) return '';
      const top = form.getBoundingClientRect().top;
      return location.hash === '#inquiry-form' && top < 220 && top > -40 ? 'focused' : '';
    })()`,
    "inquiry form focus",
  );
  assert.equal(focused, "focused");
});

test("the price list calculator, adult filter, and quote button work on a phone-sized screen", async () => {
  await send("Page.navigate", { url: `${base}/price-list` });
  await waitFor("document.documentElement.dataset.priceList === 'ready' ? 'ready' : ''", "price list script");
  assert.equal(await evaluate("document.getElementById('apparel-base').textContent"), "$25");
  assert.equal(await evaluate("document.getElementById('apparel-each').textContent"), "$25");
  assert.equal(await evaluate("document.getElementById('apparel-total').textContent"), "$25");
  assert.equal(await evaluate("document.getElementById('group-callout').innerText.includes('orders of 12 or more')"), true);
  assert.equal(await evaluate("document.body.innerText.includes('Phone or Email only')"), true);
  assert.equal(await evaluate("document.body.innerText.includes('no texting')"), true);
  assert.equal(await evaluate("document.body.innerText.includes('844-979-7283')"), true);
  assert.equal(await evaluate("document.body.innerText.includes('info@handhemporium.com')"), true);

  await evaluate(`(() => {
    const quantity = document.getElementById('apparel-quantity');
    quantity.value = '12';
    quantity.dispatchEvent(new Event('input', { bubbles: true }));
    return document.getElementById('apparel-total').textContent;
  })()`);
  assert.equal(await evaluate("document.getElementById('apparel-total').textContent"), "$300");
  assert.equal(await evaluate("document.getElementById('apparel-group-note').hidden"), false);

  await evaluate(`(() => {
    const pick = (name, value) => {
      const input = document.querySelector('#apparel-estimate input[name="' + name + '"][value="' + value + '"]');
      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const setSelect = (id, value) => {
      const input = document.getElementById(id);
      input.value = value;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    pick('apparelMethod', 'sublimation');
    setSelect('apparel-garment', 'full_zip');
    setSelect('apparel-size', '4xl');
    const quantity = document.getElementById('apparel-quantity');
    quantity.value = '2';
    quantity.dispatchEvent(new Event('input', { bubbles: true }));
    for (const id of ['addon-full-back', 'addon-name', 'addon-design', 'addon-rush']) {
      const input = document.getElementById(id);
      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return 'set';
  })()`);
  assert.equal(await evaluate("document.getElementById('apparel-base').textContent"), "$63");
  assert.equal(await evaluate("document.getElementById('apparel-each').textContent"), "$76\u2013$80");
  assert.equal(await evaluate("document.getElementById('apparel-total').textContent"), "$182\u2013$220");
  assert.equal(await evaluate("document.getElementById('apparel-group-note').hidden"), true);

  await evaluate(`(() => {
    for (const id of ['addon-full-back', 'addon-name', 'addon-design', 'addon-rush']) {
      const input = document.getElementById(id);
      input.checked = false;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const quantity = document.getElementById('apparel-quantity');
    quantity.value = '1';
    quantity.dispatchEvent(new Event('input', { bubbles: true }));
    const youth = document.querySelector('#apparel-estimate input[name="apparelCategory"][value="youth"]');
    youth.checked = true;
    youth.dispatchEvent(new Event('change', { bubbles: true }));
    const htv = document.querySelector('#apparel-estimate input[name="apparelMethod"][value="htv"]');
    htv.checked = true;
    htv.dispatchEvent(new Event('change', { bubbles: true }));
    return document.getElementById('apparel-garment').value;
  })()`);
  assert.equal(await evaluate("document.getElementById('apparel-garment').value"), "infant_bodysuit");
  assert.equal(await evaluate("document.getElementById('apparel-size-field').hidden"), true);
  assert.equal(await evaluate("document.getElementById('apparel-base').textContent"), "$15");
  assert.equal(await evaluate("document.getElementById('apparel-each').textContent"), "$15");
  assert.equal(await evaluate("document.getElementById('apparel-total').textContent"), "$15");

  await evaluate(`document.querySelector('#adult-filter button[data-filter="dtf"]').click()`);
  assert.equal(await evaluate("document.getElementById('price-dtf').hidden"), false);
  assert.equal(await evaluate("document.getElementById('price-sublimation').hidden"), true);
  assert.equal(await evaluate("document.getElementById('price-htv').hidden"), true);
  assert.equal(await evaluate("document.getElementById('price-youth').hidden"), false);
  assert.equal(
    await evaluate(`document.querySelector('#adult-filter button[data-filter="dtf"]').getAttribute('aria-pressed')`),
    "true",
  );
  await evaluate(`document.querySelector('#adult-filter button[data-filter="all"]').click()`);
  assert.equal(await evaluate("document.getElementById('price-sublimation').hidden"), false);
  assert.equal(await evaluate("document.getElementById('price-htv').hidden"), false);

  await send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  try {
    const overflow = await evaluate(
      "document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 ? 'ok' : String(document.documentElement.scrollWidth)",
    );
    assert.equal(overflow, "ok");
    const quote = await evaluate(`(() => {
      const link = document.getElementById('start-quote-top');
      const bottom = document.getElementById('start-quote-bottom');
      return link.textContent === 'Start a Custom Quote Request' && bottom.textContent === 'Start a Custom Quote Request' && link.getBoundingClientRect().width > 200 ? 'shown' : link.textContent;
    })()`);
    assert.equal(quote, "shown");
  } finally {
    await send("Emulation.clearDeviceMetricsOverride");
  }

  await send("Page.navigate", { url: `${base}/#inquiry-form` });
  const focused = await waitFor(
    `(() => {
      try {
        const form = document.getElementById('inquiry-form');
        if (!form || document.activeElement !== form) return '';
        const top = form.getBoundingClientRect().top;
        return location.pathname === '/' && location.hash === '#inquiry-form' && top < 220 && top > -40 ? 'focused' : '';
      } catch (error) {
        return '';
      }
    })()`,
    "return to inquiry form",
  );
  assert.equal(focused, "focused");
});
