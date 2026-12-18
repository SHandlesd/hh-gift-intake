import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { REF15 } from "./discounts.js";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY,
    reference TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    payload TEXT NOT NULL,
    christmas_rush INTEGER NOT NULL DEFAULT 0,
    webhook_status TEXT,
    webhook_error TEXT
  );
  CREATE TABLE IF NOT EXISTS images (
    id INTEGER PRIMARY KEY,
    submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_submissions_created ON submissions (created_at DESC);
  CREATE TABLE IF NOT EXISTS discount_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    promo_enabled INTEGER NOT NULL DEFAULT 0,
    promo_percent INTEGER NOT NULL DEFAULT 0,
    promo_label TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS referral_codes (
    code TEXT PRIMARY KEY COLLATE NOCASE,
    percent INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    single_use INTEGER NOT NULL DEFAULT 0,
    usage_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
`;

export function openDatabase(dataDir) {
  fs.mkdirSync(path.join(dataDir, "uploads"), { recursive: true });
  fs.mkdirSync(path.join(dataDir, "tmp"), { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, "intake.sqlite"));
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(SCHEMA);
  ensureChristmasRushColumn(db);
  ensureDiscountDefaults(db);
  return db;
}

function ensureDiscountDefaults(db) {
  db.prepare(
    "INSERT INTO discount_settings (id, promo_enabled, promo_percent, promo_label) VALUES (1, 0, 0, '') ON CONFLICT(id) DO NOTHING",
  ).run();
  const existing = db.prepare("SELECT code FROM referral_codes WHERE code = ?").get(REF15.code);
  if (!existing) {
    db.prepare(
      `INSERT INTO referral_codes (code, percent, note, active, single_use, usage_count, created_at)
       VALUES (?, ?, ?, 1, 0, 0, ?)`,
    ).run(REF15.code, REF15.percent, REF15.note, new Date().toISOString());
  }
}

function mapReferral(row) {
  if (!row) return null;
  return {
    code: row.code,
    percent: row.percent,
    note: row.note || "",
    active: Boolean(row.active),
    singleUse: Boolean(row.single_use),
    usageCount: row.usage_count,
    createdAt: row.created_at,
  };
}

export function getPromo(db) {
  const row = db
    .prepare("SELECT promo_enabled, promo_percent, promo_label FROM discount_settings WHERE id = 1")
    .get();
  return {
    enabled: Boolean(row?.promo_enabled),
    percent: Number(row?.promo_percent || 0),
    label: row?.promo_label || "",
  };
}

export function setPromo(db, { enabled, percent, label }) {
  db.prepare(
    "UPDATE discount_settings SET promo_enabled = ?, promo_percent = ?, promo_label = ? WHERE id = 1",
  ).run(enabled ? 1 : 0, percent, label || "");
  return getPromo(db);
}

export function listReferrals(db) {
  return db
    .prepare("SELECT * FROM referral_codes ORDER BY created_at ASC, code ASC")
    .all()
    .map(mapReferral);
}

export function getReferral(db, code) {
  return mapReferral(db.prepare("SELECT * FROM referral_codes WHERE code = ?").get(code));
}

export function resolveReferral(db, rawCode) {
  const code = String(rawCode ?? "")
    .replace(/\s+/g, "")
    .trim()
    .toUpperCase();
  if (!code) return { empty: true, referral: null, error: "" };
  if (!/^[A-Z0-9]{2,20}$/.test(code)) {
    return { empty: false, referral: null, error: "Use letters and numbers only." };
  }
  const referral = getReferral(db, code);
  if (!referral || !referral.active) {
    return { empty: false, referral: null, error: "That code isn't active." };
  }
  if (referral.singleUse && referral.usageCount >= 1) {
    return { empty: false, referral: null, error: "That code has already been used." };
  }
  return { empty: false, referral, error: "" };
}

export function saveReferral(db, { code, percent, note, active, singleUse }) {
  const existing = getReferral(db, code);
  if (existing) {
    db.prepare(
      "UPDATE referral_codes SET percent = ?, note = ?, active = ?, single_use = ? WHERE code = ?",
    ).run(percent, note || "", active ? 1 : 0, singleUse ? 1 : 0, existing.code);
  } else {
    db.prepare(
      `INSERT INTO referral_codes (code, percent, note, active, single_use, usage_count, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`,
    ).run(code, percent, note || "", active ? 1 : 0, singleUse ? 1 : 0, new Date().toISOString());
  }
  return getReferral(db, code);
}

export function setReferralActive(db, code, active) {
  const existing = getReferral(db, code);
  if (!existing) return null;
  db.prepare("UPDATE referral_codes SET active = ? WHERE code = ?").run(active ? 1 : 0, existing.code);
  return getReferral(db, code);
}

export function deleteReferral(db, code) {
  const existing = getReferral(db, code);
  if (!existing) return false;
  db.prepare("DELETE FROM referral_codes WHERE code = ?").run(existing.code);
  return true;
}

export function incrementReferralUse(db, code) {
  const existing = getReferral(db, code);
  if (!existing) return null;
  db.prepare("UPDATE referral_codes SET usage_count = usage_count + 1 WHERE code = ?").run(existing.code);
  return getReferral(db, code);
}

function ensureChristmasRushColumn(db) {
  const columns = db.prepare("PRAGMA table_info(submissions)").all();
  if (!columns.some((column) => column.name === "christmas_rush")) {
    db.exec("ALTER TABLE submissions ADD COLUMN christmas_rush INTEGER NOT NULL DEFAULT 0");
  }
}

function hydrate(db, rows) {
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const placeholders = ids.map(() => "?").join(",");
  const images = db
    .prepare(
      `SELECT * FROM images WHERE submission_id IN (${placeholders}) ORDER BY id ASC`,
    )
    .all(...ids);
  const bySubmission = new Map();
  for (const image of images) {
    const list = bySubmission.get(image.submission_id) || [];
    list.push(image);
    bySubmission.set(image.submission_id, list);
  }
  return rows.map((row) => ({
    ...row,
    payload: JSON.parse(row.payload),
    images: bySubmission.get(row.id) || [],
  }));
}

export function insertSubmission(db, { reference, createdAt, payload, images }) {
  db.exec("BEGIN");
  try {
    const result = db
      .prepare(
        "INSERT INTO submissions (reference, created_at, payload, christmas_rush) VALUES (?, ?, ?, ?)",
      )
      .run(reference, createdAt, JSON.stringify(payload), payload?.christmasRush ? 1 : 0);
    const id = Number(result.lastInsertRowid);
    const insertImage = db.prepare(
      `INSERT INTO images (submission_id, original_name, stored_name, mime_type, size_bytes)
       VALUES (?, ?, ?, ?, ?)`,
    );
    for (const image of images) {
      insertImage.run(
        id,
        image.originalName,
        image.storedName,
        image.mimeType,
        image.sizeBytes,
      );
    }
    db.exec("COMMIT");
    return id;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      /* the transaction may already be closed */
    }
    throw error;
  }
}

export function listSubmissions(db) {
  const rows = db
    .prepare("SELECT * FROM submissions ORDER BY created_at DESC, id DESC")
    .all();
  return hydrate(db, rows);
}

export function getSubmissionByReference(db, reference) {
  const row = db.prepare("SELECT * FROM submissions WHERE reference = ?").get(reference);
  if (!row) return null;
  return hydrate(db, [row])[0];
}

export function getImageRecord(db, reference, storedName) {
  return db
    .prepare(
      `SELECT images.*
       FROM images
       JOIN submissions ON submissions.id = images.submission_id
       WHERE submissions.reference = ? AND images.stored_name = ?`,
    )
    .get(reference, storedName);
}

export function setWebhookStatus(db, reference, status, error) {
  db.prepare(
    "UPDATE submissions SET webhook_status = ?, webhook_error = ? WHERE reference = ?",
  ).run(status, error, reference);
}
