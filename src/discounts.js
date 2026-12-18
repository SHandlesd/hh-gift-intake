export const INTAKE_URL = "https://hh-gift-intake.onrender.com";

export const REF15 = {
  code: "REF15",
  percent: 15,
  note: "First customer referral (referred by Shelby's husband)",
};

export function normalizeCode(raw) {
  return String(raw ?? "")
    .replace(/\s+/g, "")
    .trim()
    .toUpperCase();
}

export function referralWelcomeEmail({
  code = REF15.code,
  percent = REF15.percent,
  orderNote = "your custom hoodie and socks",
  formUrl = INTAKE_URL,
} = {}) {
  const note = String(orderNote || "your custom order").trim() || "your custom order";
  return [
    "Hi there,",
    "",
    `Shelby at H & H Emporium & Designs wanted you to have a referral welcome for ${note}.`,
    "",
    "Start your custom request on the intake form:",
    formUrl,
    "",
    `Enter code ${code} for ${percent}% off your estimate. Shelby confirms the final quote before anything is made.`,
    "",
    "Phone or email only — no texting.",
    "844-979-7283",
    "info@handhemporium.com",
    "",
    "— H & H Emporium & Designs",
  ].join("\n");
}

export function parsePercent(value, { allowBlank = false } = {}) {
  if (value === "" || value === null || value === undefined) {
    return allowBlank ? { percent: 0 } : { error: "Enter a percent off." };
  }
  const percent = Number(value);
  if (!Number.isInteger(percent) || percent < 1 || percent > 100) {
    return { error: "Enter a whole percent from 1 to 100." };
  }
  return { percent };
}

export function parsePromo(body) {
  const enabled = Boolean(body?.enabled);
  const parsed = parsePercent(body?.percent, { allowBlank: !enabled });
  if (parsed.error) return { error: parsed.error };
  if (enabled && parsed.percent < 1) return { error: "Enter a percent off." };
  const label = String(body?.label ?? "").replace(/\s+/g, " ").trim();
  if (label.length > 80) return { error: "That promo label is a bit too long." };
  return { promo: { enabled, percent: parsed.percent, label } };
}

export function parseReferralInput(body) {
  const code = normalizeCode(body?.code);
  if (!/^[A-Z0-9]{2,20}$/.test(code)) return { error: "Use 2–20 letters or numbers for the code." };
  const parsed = parsePercent(body?.percent);
  if (parsed.error) return { error: parsed.error };
  const note = String(body?.note ?? "").replace(/\r\n/g, "\n").trim();
  if (note.length > 200) return { error: "That note is a bit too long." };
  return {
    referral: {
      code,
      percent: parsed.percent,
      note,
      active: body?.active === undefined ? true : Boolean(body.active),
      singleUse: Boolean(body?.singleUse),
    },
  };
}
