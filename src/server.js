import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import Busboy from "busboy";
import { fillFormTemplate } from "./catalog.js";
import { parsePromo, parseReferralInput } from "./discounts.js";
import {
  deleteReferral,
  getPromo,
  getReferral,
  getImageRecord,
  getSubmissionByReference,
  incrementReferralUse,
  insertSubmission,
  listReferrals,
  listSubmissions,
  openDatabase,
  resolveReferral,
  saveReferral,
  setPromo,
  setReferralActive,
} from "./db.js";
import {
  MAX_FILE_BYTES,
  MAX_FILES,
  cleanOriginalName,
  extensionFor,
  readHeader,
  sniffImage,
} from "./files.js";
import { renderPriceListPage } from "./price-list-page.js";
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
const STORED_RE = /^[a-f0-9]{8}\.(jpg|png|webp|gif|heic|heif|avif|bmp|tif)$/;
const RATE_LIMIT_PER_HOUR = Number(process.env.RATE_LIMIT_PER_HOUR || 30);
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const HOUR = 60 * 60 * 1000;

const STATIC = {
  "/styles.css": "text/css; charset=utf-8",
  "/form.js": "text/javascript; charset=utf-8",
  "/business-quote.js": "text/javascript; charset=utf-8",
  "/business-quote.css": "text/css; charset=utf-8",
  "/price-list.js": "text/javascript; charset=utf-8",
  "/desk.js": "text/javascript; charset=utf-8",
  "/favicon.svg": "image/svg+xml",
  "/hh-logo.png": "image/png",
  "/robots.txt": "text/plain; charset=utf-8",
};

const MODULES = {
  "/modules/pricing.js": path.join(root, "src", "pricing.js"),
  "/modules/tumbler.js": path.join(root, "src", "tumbler.js"),
  "/modules/estimates.js": path.join(root, "src", "estimates.js"),
  "/modules/colors.js": path.join(root, "src", "colors.js"),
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
  if (recent.length >= RATE_LIMIT_PER_HOUR) {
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

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 100_000) {
      const error = new Error("too big");
      error.status = 413;
      error.publicMessage = "That update is too large.";
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    const error = new Error("bad json");
    error.status = 400;
    error.publicMessage = "We couldn't read that update.";
    throw error;
  }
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

function rememberField(fields, name, value) {
  if (fields[name] === undefined) fields[name] = value;
  else if (Array.isArray(fields[name])) fields[name].push(value);
  else fields[name] = [fields[name], value];
}

async function parseMultipart(req, tmpDir) {
  let busboy;
  try {
    busboy = Busboy({
      headers: req.headers,
      defParamCharset: "utf8",
      limits: {
        files: MAX_FILES + 1,
        // busboy marks a part truncated when it lands exactly on fileSize.
        // Allow one extra byte so a photo of exactly 10 MB is kept intact.
        fileSize: MAX_FILE_BYTES + 1,
        fields: 200,
        fieldSize: 100_000,
        parts: 250,
      },
    });
  } catch (error) {
    error.status = 400;
    error.publicMessage = "We couldn't read that upload. Please try again.";
    throw error;
  }

  const fields = {};
  const files = [];
  const writes = [];
  let filesLimited = false;
  let fieldsLimited = false;
  let partsLimited = false;
  let discardedAttachments = 0;

  busboy.on("field", (name, value, info) => {
    const mime = String(info?.mimeType || "").toLowerCase();
    // An empty or missing filename makes busboy emit a file part as a field
    // whenever its Content-Type is not application/octet-stream. Never keep
    // that payload — it is a photo that would otherwise be saved as images: 0.
    if (name === "inspiration" || (mime.startsWith("image/") && mime !== "image/svg+xml")) {
      discardedAttachments += 1;
      return;
    }
    rememberField(fields, name, value);
  });

  busboy.on("file", (name, stream, info) => {
    const dest = path.join(tmpDir, crypto.randomBytes(8).toString("hex"));
    const output = fs.createWriteStream(dest);
    const record = {
      field: name,
      filename: typeof info.filename === "string" ? info.filename : "",
      mime: info.mimeType,
      path: dest,
      size: 0,
      truncated: false,
    };
    files.push(record);
    let truncated = false;
    stream.on("limit", () => {
      truncated = true;
    });
    writes.push(
      pipeline(stream, output)
        .then(() => {
          record.size = fs.statSync(dest).size;
          record.truncated = truncated || Boolean(stream.truncated);
        })
        .catch((error) => {
          record.error = error;
        }),
    );
  });

  busboy.on("filesLimit", () => {
    filesLimited = true;
  });
  busboy.on("fieldsLimit", () => {
    fieldsLimited = true;
  });
  busboy.on("partsLimit", () => {
    partsLimited = true;
  });
  busboy.on("error", (error) => {
    error.status = 400;
    error.publicMessage = "We couldn't read that upload. Please try again.";
  });

  let parseError = null;
  try {
    await pipeline(req, busboy);
  } catch (error) {
    parseError = error;
  }
  await Promise.all(writes);
  const writeError = files.find((file) => file.error)?.error;
  const failure = parseError || writeError;
  if (failure) {
    if (!failure.status) failure.status = 400;
    if (!failure.publicMessage) failure.publicMessage = "We couldn't read that upload. Please try again.";
    throw failure;
  }

  return { fields, files, filesLimited, fieldsLimited, partsLimited, discardedAttachments };
}

function photoCount(raw) {
  if (raw === undefined || raw === null) return null;
  const value = String(Array.isArray(raw) ? raw[0] : raw).trim();
  if (!value) return null;
  if (!/^\d+$/.test(value)) return -1;
  const count = Number(value);
  if (count > MAX_FILES) return -1;
  return count;
}

async function createSubmission(req, res, { businessQuote = false } = {}) {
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
        error: "We couldn't read everything in that upload. Please try again with up to 10 photos.",
      });
      return;
    }
    if (String(parsed.fields.hh_leave_blank || "").trim()) {
      sendJson(req, res, 201, { ok: true, reference: makeReference(), inquiry: null });
      return;
    }

    if (businessQuote) {
      const { businessName, projectType, description, budgetTier } = parsed.fields;
      const allowedTypes = new Set(["Name badges", "Team apparel", "Promotional items", "Signs and displays", "Corporate gifts", "Multiple items or something else"]);
      const errors = {};
      if (typeof businessName !== "string" || !businessName.trim() || businessName.trim().length > 120) errors.businessName = "Enter a business or organization name.";
      if (!allowedTypes.has(projectType)) errors.projectType = "Choose a project type.";
      if (typeof description !== "string" || description.trim().length < 8 || description.trim().length > 3500) errors.description = "Enter between 8 and 3,500 characters of project detail.";
      if (Object.keys(errors).length) {
        sendJson(req, res, 400, { ok: false, errors });
        return;
      }
      Object.assign(parsed.fields, {
        contactMethod: "email", giftTypes: "other", giftTypeOther: "Business quote: " + projectType,
        budgetScope: "total", budgetTier: budgetTier || "flexible", quantityMode: "exact",
        wrapping: "no", referralCode: "", deliveryMethod: "",
        description: "Business: " + businessName.trim().replace(/\s+/g, " ") + "\nProject: " + projectType + "\n\n" + description.trim(),
      });
    }

    const resolved = resolveReferral(db, parsed.fields.referralCode);
    const { errors, value } = validateSubmission(parsed.fields, {
      promo: getPromo(db),
      referral: resolved.referral,
      referralError: resolved.error,
      businessQuote,
    });
    const uploads = parsed.files.filter((file) => file.field === "inspiration");
    const expectedCount = photoCount(parsed.fields.inspirationCount);
    if (parsed.files.some((file) => file.field !== "inspiration") || parsed.filesLimited || uploads.length > MAX_FILES) {
      errors.inspiration = "You can attach up to 10 inspiration photos.";
    } else if (parsed.discardedAttachments > 0) {
      errors.inspiration =
        "A photo didn't come through because its file name was missing. Please choose the photo again.";
    } else if (expectedCount !== null && expectedCount !== uploads.length) {
      errors.inspiration = "A photo didn't come through. Please attach it again and resend.";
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
        if (!mime || !extensionFor(mime)) {
          errors.inspiration = `${label} needs to be a JPG, PNG, WebP, GIF, HEIC, AVIF, BMP, or TIFF photo.`;
          break;
        }
        accepted.push({ ...file, mime, originalName: label });
      }
    }

    if (Object.keys(errors).length) {
      if (errors.inspiration) {
        console.log(
          JSON.stringify({
            event: "submission.photos_rejected",
            files: uploads.length,
            discarded: parsed.discardedAttachments,
            expected: expectedCount,
            limited: Boolean(parsed.filesLimited),
          }),
        );
      }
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
      if (value.discount?.referral?.code) incrementReferralUse(db, value.discount.referral.code);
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
    "Cache-Control": "private, no-store",
  });
  return true;
}

// Public quote submission and read-only price helpers do not require a desk login.
function privateDeskRoute(pathname, method, read) {
  if (/^\/(?:submissions|uploads)(?:\/|$)/.test(pathname)) return true;
  if (/^\/api\/submissions(?:\/|$)/.test(pathname)) {
    return !(pathname === "/api/submissions" && method === "POST");
  }
  if (/^\/api\/discounts(?:\/|$)/.test(pathname)) {
    return !(read && ["/api/discounts/public", "/api/discounts/validate"].includes(pathname));
  }
  return false;
}

function requireDeskLogin(req, res, read) {
  const headers = { "X-Robots-Tag": "noindex", "Cache-Control": "private, no-store" };
  const user = process.env.STUDIO_DESK_USER;
  const password = process.env.STUDIO_DESK_PASSWORD;
  if (!/^[A-Za-z0-9_.@-]{1,80}$/.test(user || "") || !password || password.length < 20) {
    discard(req);
    sendJson(req, res, 503, { ok: false, error: "The Studio Desk is temporarily unavailable." }, headers);
    return false;
  }
  const authorized = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(req.headers.authorization || "");
  // Hash to equal-length buffers for Node's constant-time comparison.
  const digest = (value) => crypto.createHash("sha256").update(value).digest();
  if (!authorized || !crypto.timingSafeEqual(
    digest(Buffer.from(authorized[1], "base64")),
    digest(Buffer.from(user + ":" + password, "utf8")),
  )) {
    discard(req);
    sendJson(req, res, 401, { ok: false, error: "Studio Desk sign-in required." }, {
      ...headers, "WWW-Authenticate": 'Basic realm="H & H Studio Desk", charset="UTF-8"',
    });
    return false;
  }
  if (!read) {
    const origin = req.headers.origin;
    const site = req.headers["sec-fetch-site"];
    let sameOrigin = !origin;
    if (origin) {
      try {
        const parsedOrigin = new URL(origin);
        sameOrigin = ["https:", "http:"].includes(parsedOrigin.protocol) &&
          parsedOrigin.host === req.headers.host;
      } catch { sameOrigin = false; }
    }
    if (!sameOrigin || (site && !["same-origin", "none"].includes(site))) {
      discard(req);
      sendJson(req, res, 403, { ok: false, error: "Open the Studio Desk to make this change." }, headers);
      return false;
    }
  }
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
    if (privateDeskRoute(pathname, method, read) && !requireDeskLogin(req, res, read)) return;

    if (pathname === "/" && read) {
      const html = fillFormTemplate(fs.readFileSync(path.join(publicDir, "index.html"), "utf8"));
      sendHtml(req, res, 200, html);
      return;
    }

    if ((pathname === "/business-quote" || pathname === "/business-quote/") && read) {
      if (process.env.BUSINESS_QUOTE_ENABLED !== "1") {
        sendHtml(req, res, 404, renderNotFound());
        return;
      }
      sendHtml(req, res, 200, fs.readFileSync(path.join(publicDir, "business-quote.html"), "utf8"));
      return;
    }

    if ((pathname === "/price-list" || pathname === "/price-list/") && read) {
      sendHtml(req, res, 200, renderPriceListPage());
      return;
    }

    if (read && STATIC[pathname]) {
      serveFile(req, res, path.join(publicDir, pathname.slice(1)), STATIC[pathname], "public, max-age=300");
      return;
    }

    if (read && MODULES[pathname]) {
      serveFile(req, res, MODULES[pathname], "text/javascript; charset=utf-8", "public, max-age=300");
      return;
    }

    if (read && pathname.startsWith("/fonts/")) {
      if (!serveFont(req, res, pathname)) sendHtml(req, res, 404, renderNotFound());
      return;
    }

    if ((pathname === "/submissions" || pathname === "/submissions/") && read) {
      const inquiries = listSubmissions(db).map((record) => toInquiry(record, originOf(req), { internal: true }));
      sendHtml(
        req,
        res,
        200,
        renderListPage(inquiries, originOf(req), { promo: getPromo(db), codes: listReferrals(db) }),
        { "X-Robots-Tag": "noindex" },
      );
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
      sendJson(req, res, 200, { ok: true, service: "hh-gift-intake" });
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

    if (pathname === "/api/discounts/public" && read) {
      const promo = getPromo(db);
      sendJson(req, res, 200, {
        ok: true,
        promo: promo.enabled ? promo : { enabled: false, percent: 0, label: "" },
      });
      return;
    }

    if (pathname === "/api/discounts/validate" && read) {
      const resolved = resolveReferral(db, url.searchParams.get("code"));
      if (resolved.empty || resolved.error) {
        sendJson(req, res, 200, { ok: false, error: resolved.error || "Enter a code." });
        return;
      }
      sendJson(req, res, 200, {
        ok: true,
        code: resolved.referral.code,
        percent: resolved.referral.percent,
        note: resolved.referral.note,
      });
      return;
    }

    if (pathname === "/api/discounts" && read) {
      sendJson(
        req,
        res,
        200,
        { ok: true, promo: getPromo(db), codes: listReferrals(db) },
        { "X-Robots-Tag": "noindex" },
      );
      return;
    }

    if (pathname === "/api/discounts/promo" && method === "POST") {
      const body = await readJson(req);
      const parsed = parsePromo(body);
      if (parsed.error) {
        sendJson(req, res, 400, { ok: false, error: parsed.error });
        return;
      }
      sendJson(req, res, 200, { ok: true, promo: setPromo(db, parsed.promo) }, { "X-Robots-Tag": "noindex" });
      return;
    }

    if (pathname === "/api/discounts/codes" && method === "POST") {
      const body = await readJson(req);
      const parsed = parseReferralInput(body);
      if (parsed.error) {
        sendJson(req, res, 400, { ok: false, error: parsed.error });
        return;
      }
      const saved = saveReferral(db, parsed.referral);
      sendJson(req, res, 200, { ok: true, code: saved, codes: listReferrals(db) }, { "X-Robots-Tag": "noindex" });
      return;
    }

    const codeAction = /^\/api\/discounts\/codes\/([A-Za-z0-9]{2,20})$/.exec(pathname);
    if (codeAction && method === "POST") {
      const body = await readJson(req);
      const current = getReferral(db, codeAction[1]);
      if (!current) {
        sendJson(req, res, 404, { ok: false, error: "That code was not found." }, { "X-Robots-Tag": "noindex" });
        return;
      }
      if (Object.hasOwn(body, "active") && Object.keys(body).length === 1) {
        const updated = setReferralActive(db, current.code, Boolean(body.active));
        sendJson(req, res, 200, { ok: true, code: updated, codes: listReferrals(db) }, { "X-Robots-Tag": "noindex" });
        return;
      }
      const parsed = parseReferralInput({ ...current, singleUse: current.singleUse, ...body, code: current.code });
      if (parsed.error) {
        sendJson(req, res, 400, { ok: false, error: parsed.error });
        return;
      }
      const saved = saveReferral(db, parsed.referral);
      sendJson(req, res, 200, { ok: true, code: saved, codes: listReferrals(db) }, { "X-Robots-Tag": "noindex" });
      return;
    }

    if (codeAction && method === "DELETE") {
      discard(req);
      const removed = deleteReferral(db, codeAction[1]);
      if (!removed) {
        sendJson(req, res, 404, { ok: false, error: "That code was not found." }, { "X-Robots-Tag": "noindex" });
        return;
      }
      sendJson(req, res, 200, { ok: true, codes: listReferrals(db) }, { "X-Robots-Tag": "noindex" });
      return;
    }

    if (pathname === "/api/business-quotes" && method === "POST") {
      if (process.env.BUSINESS_QUOTE_ENABLED !== "1") {
        discard(req);
        sendJson(req, res, 404, { ok: false, error: "Business quote requests are not open yet." });
        return;
      }
      await createSubmission(req, res, { businessQuote: true });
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
