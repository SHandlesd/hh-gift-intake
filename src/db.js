import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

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
`;

export function openDatabase(dataDir) {
  fs.mkdirSync(path.join(dataDir, "uploads"), { recursive: true });
  fs.mkdirSync(path.join(dataDir, "tmp"), { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, "intake.sqlite"));
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(SCHEMA);
  ensureChristmasRushColumn(db);
  return db;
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
