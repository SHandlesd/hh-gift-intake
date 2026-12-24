import { isSwatchValue, swatchByValue } from "./colors.js";
import {
  composeEstimate,
  quoteApparelLine,
  quoteBookmarks,
  quoteHats,
  quoteJournals,
  quoteSocks,
  quoteTotes,
  tumblerLine,
} from "./estimates.js";
import { QUOTE_ONLY_NOTE } from "./pricing.js";
import { GIFT_TYPES, QUOTE_ONLY_PRODUCTS } from "./catalog.js";

const QUOTE_ONLY = GIFT_TYPES.filter(item => QUOTE_ONLY_PRODUCTS.includes(item.value));

function last(value) {
  const raw = Array.isArray(value) ? value.at(-1) : value;
  return String(raw ?? "").replace(/\r\n/g, "\n").trim();
}

function flag(raw) {
  const value = last(raw).toLowerCase();
  return value === "1" || value === "true" || value === "yes" || value === "on";
}

function readQuantity(raw) {
  const value = last(raw);
  if (!value) return 1;
  if (!/^\d{1,4}$/.test(value)) return null;
  const quantity = Number(value);
  if (quantity < 1 || quantity > 9999) return null;
  return quantity;
}

function readText(raw, max) {
  const value = last(raw);
  if (value.length > max) return { error: true, value };
  return { error: false, value };
}

export function readColor(fields, prefix, { customField, maxCustom = 80 } = {}) {
  const selected = last(fields?.[`${prefix}Color`]);
  const customKey = customField || `${prefix}ColorCustom`;
  const custom = readText(fields?.[customKey], maxCustom);
  const closest = flag(fields?.[`${prefix}ColorClosest`]);
  if (selected && !isSwatchValue(selected)) {
    return { error: "Please choose a color from the chart.", color: blankColor() };
  }
  if (custom.error) {
    return { error: "That color name is a bit too long.", color: blankColor() };
  }
  const swatch = swatchByValue(selected);
  return {
    error: "",
    color: {
      color: swatch?.value || "",
      colorLabel: swatch?.label || "",
      colorCustom: custom.value,
      colorClosest: closest,
    },
  };
}

function blankColor() {
  return { color: "", colorLabel: "", colorCustom: "", colorClosest: false };
}

function colorSummary(color) {
  if (!color) return "";
  const bits = [
    color.colorLabel,
    color.colorCustom,
    color.colorClosest ? "closest available" : "",
  ].filter(Boolean);
  return bits.length ? ` · ${bits.join(" · ")}` : "";
}

function paint(line, color) {
  if (!line) return null;
  const extra = colorSummary(color);
  const personalization = color?.personalizationText ? ` · Personalization: ${color.personalizationText}` : "";
  return extra || personalization ? { ...line, summary: `${line.summary}${extra}${personalization}` } : line;
}

function quoteOnlyLine(value) {
  const known = QUOTE_ONLY.find((item) => item.value === value);
  return {
    product: value,
    label: known?.label || value,
    note: QUOTE_ONLY_NOTE,
  };
}

export function collectProducts(fields, giftTypes, tumblerQuote, discounts = {}) {
  const errors = {};
  const products = {};
  const lines = [];
  const quoteOnly = [];
  const selected = new Set(giftTypes || []);

  const take = (key, result, color) => {
    if (!result.ok) {
      Object.assign(errors, result.errors);
      return;
    }
    products[key] = { ...result.product, ...color };
    lines.push(paint(result.line, color));
  };

  if (selected.has("apparel")) {
    const color = readColor(fields, "apparel");
    if (color.error) errors.apparelColor = color.error;
    const quantity = readQuantity(fields?.apparelQuantity);
    const result = quoteApparelLine({
      category: last(fields?.apparelCategory) || "adult",
      method: last(fields?.apparelMethod) || "dtf",
      garment: last(fields?.apparelGarment) || undefined,
      size: last(fields?.apparelSize) || undefined,
      quantity: quantity === null ? Number.NaN : quantity,
      fullBack: flag(fields?.apparelFullBack),
      personalizedName: flag(fields?.apparelNameRequested) || Boolean(last(fields?.apparelName)),
      personalizedNumber: flag(fields?.apparelNumberRequested),
      fullFront: flag(fields?.apparelFullFront),
      leftChest: flag(fields?.apparelLeftChest),
      rightChest: flag(fields?.apparelRightChest),
      oversized: flag(fields?.apparelOversized),
      sleeves: Number(last(fields?.apparelSleeves) || 0),
      specialtyVinyl: flag(fields?.apparelSpecialtyVinyl),
      extraHtvColors: Number(last(fields?.apparelExtraHtvColors) || 0),
      customDesign: flag(fields?.apparelDesign),
      rush: flag(fields?.apparelRush),
    });
    if (last(fields?.apparelName).length > 80) errors.apparelName = "That name is a bit too long.";
    if (last(fields?.apparelNumber).length > 20) errors.apparelNumber = "That number is a bit too long.";
    take("apparel", result, {
      ...color.color,
      personalizationText: [last(fields?.apparelName), flag(fields?.apparelNumberRequested) ? last(fields?.apparelNumber) : ""].filter(Boolean).join(" · "),
    });
  }

  if (selected.has("socks")) {
    const color = readColor(fields, "socks");
    if (color.error) errors.socksColor = color.error;
    const personalization = readText(fields?.socksPersonalization, 160);
    if (personalization.error) errors.socksPersonalization = "That personalization is a bit too long.";
    const quantity = readQuantity(fields?.socksQuantity);
    take(
      "socks",
      quoteSocks({
        size: last(fields?.socksSize) || "adult",
        personalization: Boolean(personalization.value),
        quantity: quantity === null ? Number.NaN : quantity,
      }),
      { ...color.color, personalizationText: personalization.value },
    );
  }

  if (selected.has("hats")) {
    const color = readColor(fields, "hats");
    if (color.error) errors.hatsColor = color.error;
    const quantity = readQuantity(fields?.hatsQuantity);
    take(
      "hats",
      quoteHats({
        style: last(fields?.hatsStyle) || "trucker",
        patch: flag(fields?.hatsPatch),
        quantity: quantity === null ? Number.NaN : quantity,
      }),
      color.color,
    );
  }

  if (selected.has("totes")) {
    const color = readColor(fields, "totes");
    if (color.error) errors.totesColor = color.error;
    const personalization = readText(fields?.totesPersonalization, 160);
    if (personalization.error) errors.totesPersonalization = "That personalization is a bit too long.";
    const quantity = readQuantity(fields?.totesQuantity);
    take(
      "totes",
      quoteTotes({
        style: last(fields?.totesStyle) || "standard",
        personalization: Boolean(personalization.value),
        quantity: quantity === null ? Number.NaN : quantity,
      }),
      { ...color.color, personalizationText: personalization.value },
    );
  }

  if (selected.has("journals")) {
    const color = readColor(fields, "journals");
    if (color.error) errors.journalsColor = color.error;
    const personalization = readText(fields?.journalsPersonalization, 160);
    if (personalization.error) errors.journalsPersonalization = "That personalization is a bit too long.";
    const quantity = readQuantity(fields?.journalsQuantity);
    take(
      "journals",
      quoteJournals({
        type: last(fields?.journalType) || "spiral",
        size: last(fields?.journalSize) || "medium",
        personalization: Boolean(personalization.value),
        quantity: quantity === null ? Number.NaN : quantity,
      }),
      { ...color.color, personalizationText: personalization.value },
    );
  }

  if (selected.has("bookmarks")) {
    const color = readColor(fields, "bookmarks");
    if (color.error) errors.bookmarksColor = color.error;
    const personalization = readText(fields?.bookmarksPersonalization, 160);
    if (personalization.error) errors.bookmarksPersonalization = "That personalization is a bit too long.";
    const quantity = readQuantity(fields?.bookmarksQuantity);
    take(
      "bookmarks",
      quoteBookmarks({
        style: last(fields?.bookmarksStyle) || "standard",
        personalization: Boolean(personalization.value),
        quantity: quantity === null ? Number.NaN : quantity,
      }),
      { ...color.color, personalizationText: personalization.value },
    );
  }

  if (selected.has("keepsakes")) {
    const color = readColor(fields, "keepsakes");
    if (color.error) errors.keepsakesColor = color.error;
    products.keepsakes = { ...color.color };
  }

  if (tumblerQuote) {
    const color = readColor(fields, "tumbler");
    if (color.error) errors.tumblerColor = color.error;
    products.tumblers = {
      size: tumblerQuote.size,
      sizeLabel: tumblerQuote.sizeLabel,
      finish: tumblerQuote.finish,
      finishLabel: tumblerQuote.finishLabel,
      quantity: tumblerQuote.quantity,
      totalPrice: tumblerQuote.totalPrice,
      ...color.color,
    };
    lines.push(paint(tumblerLine(tumblerQuote), color.color));
  }

  for (const item of QUOTE_ONLY) {
    if (selected.has(item.value)) quoteOnly.push(quoteOnlyLine(item.value));
  }

  const palette = readColor(fields, "palette", { customField: "colors", maxCustom: 160 });
  if (palette.error && palette.error.includes("chart")) errors.paletteColor = palette.error;
  else if (palette.error) errors.colors = palette.error;

  const estimate = Object.keys(errors).length
    ? null
    : composeEstimate(lines, quoteOnly, {
        promo: discounts.promo || null,
        referral: discounts.referral || null,
      });

  return { errors, products, quoteOnly, estimate, palette: palette.color };
}

export function paletteLabel(palette, legacyText = "") {
  const bits = [
    palette?.colorLabel,
    palette?.colorClosest ? "Closest available" : "",
    legacyText || palette?.colorCustom || "",
  ].filter(Boolean);
  return bits.join(" · ");
}
