import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Busboy from "busboy";
import { fillFormTemplate } from "./catalog.js";
import {
  getImageRecord,
  getSubmissionByReference,
  insertSubmission,
  listSubmissions,
  openDatabase,
} from "./db.js";
import {
  MAX_FILE_BYTES,
  MAX_FILES,
  cleanOriginalName,
  extensionFor,
  readHeader,
  sniffImage,
} from "./files.js";
import { renderDetailPage, renderListPage, renderNotFound } from "./pages.js";
import { toInquiry } from "./present.js";
import { validateSubmission } from "./validate.js";
import { dispatchWebhook } from "./webhook.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const dataDir = path.resolve(process.env.DATA_DIR || path.join(root, "data"));
const uploadRoot = path.join(dataDir, "uploads");
const db = openDatabase(dataDir);

const PORT = Number(process.env.PORT) || 3000;
const REFERENCE_RE = /^HH-\d{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/;
const STORED_RE = /^[a-f0-9]{8}\.(jpg|png|webp|gif|heic|heif)$/;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const HOUR = 60 * 60 * 1000;

const STATIC = {
  "/styles.css": "text/css; charset=utf-8",
  "/form.js": "text/javascript; charset=utf-8",
  "/desk.js": "text/javascript; charset=utf-8",
  "/favicon.svg": "image/svg+xml",
  "/robots.txt": "text/plain; charset=utf-8",
};

const hits = new Map();

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim().slice(0, 64);
  }
  return req.socket.remoteAddress || "unknown";
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((time) => now - time < HOUR);
  if (recent.length >= 30) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

export function originOf(req) {
  const configured = process.env.PUBLIC_BASE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  const proto = String(req.headers["x-forwarded-proto"] || "http").split(",")[0].trim() || "http";
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || `localhost:${PORT}`)
    .split(",")[0]
    .trim();
  return `${proto}://${host}`;
}

function baseHeaders(extra = {}) {
  return {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Cache-Control": "no-store",
    // Embeddable on handhemporium.com. Do not set X-Frame-Options or frame-ancestors.
    ...extra,
  };
}

function send(req, res, status, body, headers = {}) {
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(body);
  res.writeHead(status, baseHeaders({ "Content-Length": payload.length, ...headers }));
  if (req.method === "HEAD") res.end();
  else res.end(payload);
}

function sendJson(req, res, status, data, headers = {}) {
  send(req, res, status, JSON.stringify(data), {
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
}

function sendHtml(req, res, status, html, headers = {}) {
  send(req, res, status, html, { "Content-Type": "text/html; charset=utf-8", ...headers });
}

function discard(req) {
  req.resume();
}

function makeReference() {
  const bytes = crypto.randomBytes(4);
  let code = "";
  for (const byte of bytes) code += ALPHABET[byte % ALPHABET.length];
  return `HH-${new Date().getFullYear()}-${code}`;
}

function contentDisposition(kind, filename) {
  const ascii = String(filename).replace(/[^\w.\- ]+/g, "") || "photo";
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

function readInspirationCount(raw) {
  if (raw === undefined) return null;
  const value = Array.isArray(raw) ? raw[0] : raw;
  const count = Number(String(value ?? "").trim());
  if (!Number.isInteger(count) || count < 0) return Number.NaN;
  return count;
}

function parseMultipart(req, tmpDir) {
  return new Promise((resolve, reject) => {
    let busboy;
    try {
      busboy = Busboy({
        headers: req.headers,
        limits: {
          files: MAX_FILES + 2,
          // busboy marks a part truncated when it lands exactly on fileSize.
          // Allow one extra byte so a photo of exactly 10 MB is kept intact.
          fileSize: MAX_FILE_BYTES + 1,
          fields: 60,
          fieldSize: 100_000,
          parts: 80,
        },
      });
    } catch (error) {
      error.status = 400;
      error.publicMessage = "We couldn't read that upload. Please try again.";
      reject(error);
      return;
    }

    const fields = {};
    const files = [];
    let pending = 0;
    let finished = false;
    let settled = false;
    let filesLimited = false;
    let partsLimited = false;
    let fieldsLimited = false;
    let malformedInspiration = 0;

    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    const done = () => {
      if (settled || !finished || pending > 0) return;
      settled = true;
      resolve({ fields, files, filesLimited, partsLimited, fieldsLimited, malformedInspiration });
    };

    busboy.on("field", (name, value) => {
      // A file part with an empty filename is parsed as a text field unless
      // its Content-Type is application/octet-stream. Keep it out of the
      // saved fields and refuse the submission instead of dropping the photo.
      if (name === "inspiration") {
        malformedInspiration += 1;
        return;
      }
      if (fields[name] === undefined) fields[name] = value;
      else if (Array.isArray(fields[name])) fields[name].push(value);
      else fields[name] = [fields[name], value];
    });

    busboy.on("file", (name, stream, info) => {
      pending += 1;
      const dest = path.join(tmpDir, crypto.randomBytes(8).toString("hex"));
      const output = fs.createWriteStream(dest);
      let truncated = false;
      stream.on("limit", () => {
        truncated = true;
      });
      stream.pipe(output);
      output.on("finish", () => {
        files.push({
          field: name,
          filename: info.filename,
          mime: info.mimeType,
          path: dest,
          size: fs.existsSync(dest) ? fs.statSync(dest).size : 0,
          truncated,
        });
        pending -= 1;
        done();
      });
      output.on("error", fail);
      stream.on("error", fail);
    });

    busboy.on("filesLimit", () => {
      filesLimited = true;
    });
    busboy.on("partsLimit", () => {
      partsLimited = true;
    });
    busboy.on("fieldsLimit", () => {
      fieldsLimited = true;
    });
    busboy.on("error", (error) => {
      error.status = 400;
      error.publicMessage = "We couldn't read that upload. Please try again.";
      fail(error);
    });
    busboy.on("finish", () => {
      finished = true;
      done();
    });
    req.on("error", fail);
    req.pipe(busboy);
  });
}

async function createSubmission(req, res) {
  if (rateLimited(clientIp(req))) {
    discard(req);
    sendJson(req, res, 429, {
      ok: false,
      error: "Too many requests just now. Please wait a little while and try again.",
    });
    return;
  }

  const length = Number(req.headers["content-length"] || 0);
  if (length > 105 * 1024 * 1024) {
    discard(req);
    sendJson(req, res, 413, {
      ok: false,
      error: "Those photos are too large to send together. Please keep each image under 10 MB.",
    });
    return;
  }

  if (!String(req.headers["content-type"] || "").includes("multipart/form-data")) {
    discard(req);
    sendJson(req, res, 415, { ok: false, error: "Please send the form from the gift request page." });
    return;
  }

  const tmpDir = fs.mkdtempSync(path.join(dataDir, "tmp", "up-"));
  try {
    const parsed = await parseMultipart(req, tmpDir);
    if (parsed.partsLimited || parsed.fieldsLimited) {
      sendJson(req, res, 400, {
        ok: false,
        error: "We couldn't read the whole form. Please try again.",
      });
      return;
    }
    if (String(parsed.fields.hh_leave_blank || "").trim()) {
      sendJson(req, res, 201, { ok: true, reference: makeReference(), inquiry: null });
      return;
    }

    const { errors, value } = validateSubmission(parsed.fields);
    const uploads = parsed.files.filter((file) => file.field === "inspiration");
    if (parsed.files.some((file) => file.field !== "inspiration") || parsed.filesLimited || uploads.length > MAX_FILES) {
      errors.inspiration = "You can attach up to 10 inspiration photos.";
    }

    const expectedCount = readInspirationCount(parsed.fields.inspirationCount);
    const countMismatch = expectedCount !== null && expectedCount !== uploads.length;
    const attachmentFailed = parsed.malformedInspiration > 0 || countMismatch;
    if (attachmentFailed) {
      errors.inspiration =
        "A photo didn't come through. Please refresh the page, add the photo again, and resend.";
      console.log(
        JSON.stringify({
          event: "submission.rejected",
          reason: "inspiration",
          malformed: parsed.malformedInspiration,
          received: uploads.length,
          expected: Number.isInteger(expectedCount) ? expectedCount : null,
        }),
      );
    }

    const accepted = [];
    if (!errors.inspiration) {
      for (const file of uploads) {
        const label = cleanOriginalName(file.filename);
        if (file.truncated || file.size > MAX_FILE_BYTES) {
          errors.inspiration = `${label} is over 10 MB. Please choose a smaller photo.`;
          break;
        }
        if (!file.size) {
          errors.inspiration = `${label} is empty. Please choose a different photo.`;
          break;
        }
        const mime = sniffImage(readHeader(file.path));
        if (!mime) {
          errors.inspiration = `${label} needs to be a JPG, PNG, WebP, GIF, or HEIC photo.`;
          break;
        }
        accepted.push({ ...file, mime, originalName: label });
      }
    }

    if (Object.keys(errors).length) {
      sendJson(req, res, 400, { ok: false, errors });
      return;
    }

    let reference = "";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = makeReference();
      if (!getSubmissionByReference(db, candidate)) {
        reference = candidate;
        break;
      }
    }
    if (!reference) {
      sendJson(req, res, 500, {
        ok: false,
        error: "Something went wrong on our side. Please try again in a moment.",
      });
      return;
    }

    const folder = path.join(uploadRoot, reference);
    fs.mkdirSync(folder, { recursive: true });
    const images = [];
    try {
      for (const file of accepted) {
        const storedName = `${crypto.randomBytes(4).toString("hex")}${extensionFor(file.mime)}`;
        fs.renameSync(file.path, path.join(folder, storedName));
        images.push({
          originalName: file.originalName,
          storedName,
          mimeType: file.mime,
          sizeBytes: file.size,
        });
      }
      insertSubmission(db, {
        reference,
        createdAt: new Date().toISOString(),
        payload: value,
        images,
      });
    } catch (error) {
      fs.rmSync(folder, { recursive: true, force: true });
      throw error;
    }

    const inquiry = toInquiry(getSubmissionByReference(db, reference), originOf(req));
    sendJson(req, res, 201, { ok: true, reference, inquiry });
    console.log(
      JSON.stringify({
        event: "submission.created",
        reference,
        images: images.length,
        webhook: Boolean(process.env.WEBHOOK_URL),
      }),
    );
    dispatchWebhook(db, inquiry);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function serveFile(req, res, filePath, contentType, cache) {
  const body = fs.readFileSync(filePath);
  send(req, res, 200, body, { "Content-Type": contentType, "Cache-Control": cache });
}

function serveFont(req, res, pathname) {
  const name = pathname.slice("/fonts/".length);
  if (!/^[a-z0-9.-]+$/i.test(name)) return false;
  const full = path.resolve(publicDir, "fonts", name);
  const fontRoot = path.resolve(publicDir, "fonts");
  if (!full.startsWith(`${fontRoot}${path.sep}`) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
    return false;
  }
  const type = name.endsWith(".woff2") ? "font/woff2" : "text/plain; charset=utf-8";
  serveFile(req, res, full, type, "public, max-age=86400");
  return true;
}

function serveUpload(req, res, url) {
  const match = /^\/uploads\/([^/]+)\/([^/]+)$/.exec(url.pathname);
  if (!match) return false;
  const reference = match[1];
  const storedName = match[2];
  if (!REFERENCE_RE.test(reference) || !STORED_RE.test(storedName)) return false;
  const record = getImageRecord(db, reference, storedName);
  const full = path.resolve(uploadRoot, reference, storedName);
  const root = path.resolve(uploadRoot);
  if (!record || !full.startsWith(`${root}${path.sep}`) || !fs.existsSync(full)) return false;
  const download = url.searchParams.get("download") === "1";
  const body = fs.readFileSync(full);
  send(req, res, 200, body, {
    "Content-Type": record.mime_type,
    "Content-Disposition": contentDisposition(download ? "attachment" : "inline", record.original_name),
    "X-Robots-Tag": "noindex",
    "Cache-Control": "private, max-age=3600",
  });
  return true;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    let pathname = "/";
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      sendHtml(req, res, 404, renderNotFound());
      return;
    }
    const method = req.method || "GET";
    const read = method === "GET" || method === "HEAD";

    if (pathname === "/" && read) {
      const html = fillFormTemplate(fs.readFileSync(path.join(publicDir, "index.html"), "utf8"));
      sendHtml(req, res, 200, html);
      return;
    }

    if (read && STATIC[pathname]) {
      serveFile(req, res, path.join(publicDir, pathname.slice(1)), STATIC[pathname], "public, max-age=300");
      return;
    }

    if (read && pathname.startsWith("/fonts/")) {
      if (!serveFont(req, res, pathname)) sendHtml(req, res, 404, renderNotFound());
      return;
    }

    if ((pathname === "/submissions" || pathname === "/submissions/") && read) {
      const inquiries = listSubmissions(db).map((record) => toInquiry(record, originOf(req), { internal: true }));
      sendHtml(req, res, 200, renderListPage(inquiries, originOf(req)), { "X-Robots-Tag": "noindex" });
      return;
    }

    const detail = /^\/submissions\/([^/]+)\/?$/.exec(pathname);
    if (detail && read) {
      if (!REFERENCE_RE.test(detail[1])) {
        sendHtml(req, res, 404, renderNotFound(), { "X-Robots-Tag": "noindex" });
        return;
      }
      const record = getSubmissionByReference(db, detail[1]);
      if (!record) {
        sendHtml(req, res, 404, renderNotFound(), { "X-Robots-Tag": "noindex" });
        return;
      }
      sendHtml(req, res, 200, renderDetailPage(toInquiry(record, originOf(req), { internal: true })), {
        "X-Robots-Tag": "noindex",
      });
      return;
    }

    if (pathname === "/api/health" && read) {
      sendJson(req, res, 200, { ok: true, service: "hh-christmas-gift-intake" });
      return;
    }

    if (pathname === "/api/submissions" && read) {
      const submissions = listSubmissions(db).map((record) =>
        toInquiry(record, originOf(req), { internal: true }),
      );
      sendJson(req, res, 200, { ok: true, count: submissions.length, submissions }, { "X-Robots-Tag": "noindex" });
      return;
    }

    const apiDetail = /^\/api\/submissions\/([^/]+)$/.exec(pathname);
    if (apiDetail && read) {
      if (!REFERENCE_RE.test(apiDetail[1])) {
        sendJson(req, res, 404, { ok: false, error: "No request found with that reference." }, { "X-Robots-Tag": "noindex" });
        return;
      }
      const record = getSubmissionByReference(db, apiDetail[1]);
      if (!record) {
        sendJson(req, res, 404, { ok: false, error: "No request found with that reference." }, { "X-Robots-Tag": "noindex" });
        return;
      }
      sendJson(
        req,
        res,
        200,
        { ok: true, submission: toInquiry(record, originOf(req), { internal: true }) },
        { "X-Robots-Tag": "noindex" },
      );
      return;
    }

    if (pathname === "/api/submissions" && method === "POST") {
      await createSubmission(req, res);
      return;
    }

    if (read && pathname.startsWith("/uploads/")) {
      if (!serveUpload(req, res, url)) {
        sendJson(req, res, 404, { ok: false, error: "That photo could not be found." }, { "X-Robots-Tag": "noindex" });
      }
      return;
    }

    if (method !== "GET" && method !== "HEAD") {
      discard(req);
      sendJson(req, res, 405, { ok: false, error: "That action isn't available." });
      return;
    }

    sendHtml(req, res, 404, renderNotFound());
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      const status = error.status || 500;
      sendJson(req, res, status, {
        ok: false,
        error: error.publicMessage || "Something went wrong on our side. Please try again in a moment.",
      });
    }
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`H & H gift intake listening on http://0.0.0.0:${PORT}`);
});
