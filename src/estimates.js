import { GROUP_CALLOUT, formatMoney, formatRange, quoteApparel } from "./pricing.js";
import { GROUP_QUANTITY, TUMBLER_DISCLAIMER } from "./tumbler.js";

export const ESTIMATE_DISCLAIMER = TUMBLER_DISCLAIMER;
export const QUOTE_ONLY_NOTE = "Custom quote (confirmed by Shelby)";

export const SOCK_PRICES = { adult: 15, youth: 12, personalization: 3 };
export const HAT_PRICES = { base: 22, patch: 5 };
export const TOTE_PRICES = { standard: 18, zippered: 24, personalization: 5 };
export const JOURNAL_PRICES = { spiral: 18, book: 24, personalization: 5 };
export const BOOKMARK_PRICES = { standard: 6, laminated: 8, personalization: 2 };

export const SOCK_SIZES = [
  { value: "adult", label: "Adult", price: SOCK_PRICES.adult },
  { value: "youth", label: "Youth", price: SOCK_PRICES.youth },
];

export const HAT_STYLES = [
  { value: "trucker", label: "Trucker / dad hat", price: HAT_PRICES.base },
  { value: "beanie", label: "Beanie", price: HAT_PRICES.base },
];

export const TOTE_STYLES = [
  { value: "standard", label: "Standard canvas tote", price: TOTE_PRICES.standard },
  { value: "zippered", label: "Large zippered tote", price: TOTE_PRICES.zippered },
];

export const JOURNAL_TYPES = [
  { value: "spiral", label: "Spiral-bound", price: JOURNAL_PRICES.spiral },
  { value: "book", label: "Book-bound", price: JOURNAL_PRICES.book },
];

export const JOURNAL_SIZES = [
  { value: "small", label: "Small (A6)" },
  { value: "medium", label: "Medium (A5)" },
  { value: "large", label: "Large (letter)" },
];

export const BOOKMARK_STYLES = [
  { value: "standard", label: "Standard", price: BOOKMARK_PRICES.standard },
  { value: "laminated", label: "Laminated or acrylic with tassel", price: BOOKMARK_PRICES.laminated },
];

function round2(amount) {
  return Math.round(Number(amount) * 100) / 100;
}

function percentOf(amount, percent) {
  if (!percent || !amount) return 0;
  return round2(Math.round(amount * percent) / 100);
}

function fixedLine({ product, label, summary, quantity, total }) {
  return {
    product,
    label,
    summary,
    quantity,
    min: total,
    max: total,
    totalLabel: formatMoney(total),
  };
}

function optionQuote({ options, value, quantity, errorKey, optionError, quantityError, personalization = false, personalizationPrice = 0, extra = 0 }) {
  const errors = {};
  const item = options.find((option) => option.value === value);
  if (!item) errors[errorKey] = optionError;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9999) errors[`${errorKey.replace(/Style$|Size$|Type$/, "")}Quantity`] = quantityError;
  if (Object.keys(errors).length) return { ok: false, errors, product: null, line: null };
  const unit = item.price + (personalization ? personalizationPrice : 0) + extra;
  const total = unit * quantity;
  return { ok: true, errors: {}, item, unit, total, quantity };
}

export function quoteSocks({ size = "adult", personalization = false, quantity = 1 } = {}) {
  const parsed = optionQuote({
    options: SOCK_SIZES,
    value: size,
    quantity,
    errorKey: "socksSize",
    optionError: "Please choose a sock size.",
    quantityError: "Please enter how many pairs you need.",
    personalization: Boolean(personalization),
    personalizationPrice: SOCK_PRICES.personalization,
  });
  if (!parsed.ok) return parsed;
  const summary = [
    parsed.item.label,
    `quantity ${parsed.quantity}`,
    personalization ? "name/monogram" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    ok: true,
    errors: {},
    product: {
      size: parsed.item.value,
      sizeLabel: parsed.item.label,
      personalization: Boolean(personalization),
      quantity: parsed.quantity,
      unitPrice: parsed.unit,
      totalPrice: parsed.total,
    },
    line: fixedLine({
      product: "socks",
      label: "Custom Socks",
      summary,
      quantity: parsed.quantity,
      total: parsed.total,
    }),
  };
}

export function quoteHats({ style = "trucker", patch = false, quantity = 1 } = {}) {
  const parsed = optionQuote({
    options: HAT_STYLES,
    value: style,
    quantity,
    errorKey: "hatsStyle",
    optionError: "Please choose a hat style.",
    quantityError: "Please enter how many hats you need.",
    extra: patch ? HAT_PRICES.patch : 0,
  });
  if (!parsed.ok) return parsed;
  const summary = [
    parsed.item.label,
    patch ? "leatherette/custom patch or extra placement" : "",
    `quantity ${parsed.quantity}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    ok: true,
    errors: {},
    product: {
      style: parsed.item.value,
      styleLabel: parsed.item.label,
      patch: Boolean(patch),
      quantity: parsed.quantity,
      unitPrice: parsed.unit,
      totalPrice: parsed.total,
    },
    line: fixedLine({
      product: "hats",
      label: "Hats & Headwear",
      summary,
      quantity: parsed.quantity,
      total: parsed.total,
    }),
  };
}

export function quoteTotes({ style = "standard", personalization = false, quantity = 1 } = {}) {
  const parsed = optionQuote({
    options: TOTE_STYLES,
    value: style,
    quantity,
    errorKey: "totesStyle",
    optionError: "Please choose a tote style.",
    quantityError: "Please enter how many totes you need.",
    personalization: Boolean(personalization),
    personalizationPrice: TOTE_PRICES.personalization,
  });
  if (!parsed.ok) return { ok: false, errors: fixQtyKey(parsed.errors, "totes"), product: null, line: null };
  const summary = [
    parsed.item.label,
    personalization ? "name/monogram" : "",
    `quantity ${parsed.quantity}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    ok: true,
    errors: {},
    product: {
      style: parsed.item.value,
      styleLabel: parsed.item.label,
      personalization: Boolean(personalization),
      quantity: parsed.quantity,
      unitPrice: parsed.unit,
      totalPrice: parsed.total,
    },
    line: fixedLine({
      product: "totes",
      label: "Totes & Bags",
      summary,
      quantity: parsed.quantity,
      total: parsed.total,
    }),
  };
}

export function quoteJournals({ type = "spiral", size = "medium", personalization = false, quantity = 1 } = {}) {
  const errors = {};
  const typeItem = JOURNAL_TYPES.find((item) => item.value === type);
  const sizeItem = JOURNAL_SIZES.find((item) => item.value === size);
  if (!typeItem) errors.journalType = "Please choose spiral-bound or book-bound.";
  if (!sizeItem) errors.journalSize = "Please choose a journal size.";
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9999) {
    errors.journalsQuantity = "Please enter how many journals you need.";
  }
  if (Object.keys(errors).length) return { ok: false, errors, product: null, line: null };
  const unit = typeItem.price + (personalization ? JOURNAL_PRICES.personalization : 0);
  const total = unit * quantity;
  const summary = [
    typeItem.label,
    sizeItem.label,
    personalization ? "personalization/monogram" : "",
    `quantity ${quantity}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    ok: true,
    errors: {},
    product: {
      type: typeItem.value,
      typeLabel: typeItem.label,
      size: sizeItem.value,
      sizeLabel: sizeItem.label,
      personalization: Boolean(personalization),
      quantity,
      unitPrice: unit,
      totalPrice: total,
    },
    line: fixedLine({
      product: "journals",
      label: "Journals",
      summary,
      quantity,
      total,
    }),
  };
}

export function quoteBookmarks({ style = "standard", personalization = false, quantity = 1 } = {}) {
  const parsed = optionQuote({
    options: BOOKMARK_STYLES,
    value: style,
    quantity,
    errorKey: "bookmarksStyle",
    optionError: "Please choose a bookmark style.",
    quantityError: "Please enter how many bookmarks you need.",
    personalization: Boolean(personalization),
    personalizationPrice: BOOKMARK_PRICES.personalization,
  });
  if (!parsed.ok) return { ok: false, errors: fixQtyKey(parsed.errors, "bookmarks"), product: null, line: null };
  const summary = [
    parsed.item.label,
    personalization ? "name/monogram" : "",
    `quantity ${parsed.quantity}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    ok: true,
    errors: {},
    product: {
      style: parsed.item.value,
      styleLabel: parsed.item.label,
      personalization: Boolean(personalization),
      quantity: parsed.quantity,
      unitPrice: parsed.unit,
      totalPrice: parsed.total,
    },
    line: fixedLine({
      product: "bookmarks",
      label: "Bookmarks",
      summary,
      quantity: parsed.quantity,
      total: parsed.total,
    }),
  };
}

function fixQtyKey(errors, prefix) {
  const next = { ...errors };
  const generated = Object.keys(next).find((key) => key.endsWith("Quantity") && key !== `${prefix}Quantity`);
  if (generated) {
    next[`${prefix}Quantity`] = next[generated];
    delete next[generated];
  }
  return next;
}

const APPAREL_ERRORS = {
  category: "apparelCategory",
  method: "apparelMethod",
  garment: "apparelGarment",
  size: "apparelSize",
  quantity: "apparelQuantity",
  sleeves: "apparelSleeves",
  extraHtvColors: "apparelExtraHtvColors",
};

export function quoteApparelLine(input = {}) {
  const result = quoteApparel(input);
  if (!result.ok) {
    const errors = {};
    for (const [key, message] of Object.entries(result.errors)) {
      errors[APPAREL_ERRORS[key] || key] = message;
    }
    return { ok: false, errors, product: null, line: null };
  }
  const quote = result.quote;
  const summary = [
    quote.methodLabel,
    quote.garmentLabel,
    quote.sizeLabel,
    `quantity ${quote.quantity}`,
    input.fullBack ? "full back" : "",
    input.personalizedName ? "name" : "",
    ...quote.extraAddOns,
    input.customDesign ? "custom design" : "",
    input.rush ? "rush" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    ok: true,
    errors: {},
    product: quote,
    line: {
      product: "apparel",
      label: "Custom Apparel",
      summary,
      quantity: quote.quantity,
      min: quote.totalMin,
      max: quote.totalMax,
      totalLabel: quote.totalLabel,
    },
  };
}

export function tumblerLine(quote) {
  if (!quote || !Number.isFinite(quote.totalPrice)) return null;
  return {
    product: "tumblers",
    label: "Custom Tumblers",
    summary: quote.summary,
    quantity: quote.quantity,
    min: quote.totalPrice,
    max: quote.totalPrice,
    totalLabel: quote.totalLabel || formatMoney(quote.totalPrice),
  };
}

function discountSide(subtotal, promoPercent, codePercent) {
  let promoAmount = percentOf(subtotal, promoPercent);
  let codeAmount = percentOf(subtotal, codePercent);
  if (promoAmount + codeAmount > subtotal) codeAmount = round2(subtotal - promoAmount);
  return {
    promoAmount,
    codeAmount,
    total: round2(Math.max(0, subtotal - promoAmount - codeAmount)),
  };
}

export function composeEstimate(lines, quoteOnly = [], { promo = null, referral = null } = {}) {
  const priced = (lines || []).filter(Boolean);
  const quotes = Array.isArray(quoteOnly) ? quoteOnly.filter(Boolean) : [];
  if (!priced.length && !quotes.length) return null;

  const subtotalMin = round2(priced.reduce((sum, line) => sum + line.min, 0));
  const subtotalMax = round2(priced.reduce((sum, line) => sum + line.max, 0));
  const promoOn = Boolean(promo?.enabled && Number(promo.percent) > 0 && priced.length);
  const codeOn = Boolean(referral?.code && Number(referral.percent) > 0 && priced.length);
  const promoPercent = promoOn ? Number(promo.percent) : 0;
  const codePercent = codeOn ? Number(referral.percent) : 0;
  const low = discountSide(subtotalMin, promoPercent, codePercent);
  const high = discountSide(subtotalMax, promoPercent, codePercent);
  const quantity = priced.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);

  return {
    estimateOnly: true,
    disclaimer: ESTIMATE_DISCLAIMER,
    lines: priced,
    quoteOnly: quotes,
    subtotalMin,
    subtotalMax,
    subtotalLabel: priced.length ? formatRange(subtotalMin, subtotalMax) : "",
    promo: promoOn
      ? {
          label: String(promo.label || "Promotional discount").trim() || "Promotional discount",
          percent: promoPercent,
          amountMin: low.promoAmount,
          amountMax: high.promoAmount,
          amountLabel: formatRange(low.promoAmount, high.promoAmount),
        }
      : null,
    referral: codeOn
      ? {
          code: referral.code,
          percent: codePercent,
          note: referral.note || "",
          amountMin: low.codeAmount,
          amountMax: high.codeAmount,
          amountLabel: formatRange(low.codeAmount, high.codeAmount),
        }
      : null,
    totalMin: low.total,
    totalMax: high.total,
    totalLabel: priced.length ? formatRange(low.total, high.total) : QUOTE_ONLY_NOTE,
    groupDiscount: quantity >= GROUP_QUANTITY,
    groupNote: GROUP_CALLOUT,
  };
}
