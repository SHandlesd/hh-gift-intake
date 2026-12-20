import {
  ACCEPTED_GIFT_TYPES,
  BUDGET_SCOPES,
  BUDGETS,
  CONTACT_METHODS,
  DELIVERY_METHODS,
  DESIGN_READINESS,
  ITEM_SOURCES,
  QUANTITIES,
  THEMES,
  WRAPPING,
} from "./catalog.js";
import { collectProducts, paletteLabel } from "./products.js";
import { tumblerFromFields, tumblerRequested } from "./tumbler.js";

const KNOWN = {
  giftTypes: new Set(ACCEPTED_GIFT_TYPES),
  contactMethod: new Set(CONTACT_METHODS.map((item) => item.value)),
  deliveryMethod: new Set(DELIVERY_METHODS.map((item) => item.value)),
  wrapping: new Set(WRAPPING.map((item) => item.value)),
  budgetTier: new Set(BUDGETS.map((item) => item.value)),
  budgetScope: new Set(BUDGET_SCOPES.map((item) => item.value)),
  quantityMode: new Set(QUANTITIES.map((item) => item.value)),
  theme: new Set(THEMES.map((item) => item.value)),
  designReadiness: new Set(DESIGN_READINESS.map((item) => item.value)),
  itemSource: new Set(ITEM_SOURCES.map((item) => item.value)),
};

function asList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item));
  if (value === undefined || value === null || value === "") return [];
  return [String(value)];
}

function clean(value) {
  return String(value ?? "").replace(/\r\n/g, "\n").trim();
}

function noteFor(errors, raw, key, message, active) {
  const value = clean(raw);
  if (!active) return "";
  if (value.length > 400) errors[key] = message;
  return value;
}

function readFlag(raw) {
  const value = clean(Array.isArray(raw) ? raw.at(-1) : raw).toLowerCase();
  return value === "1" || value === "true" || value === "yes" || value === "on";
}

function readDate(errors, raw, key, label) {
  const value = clean(raw);
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    errors[key] = `Please choose a valid ${label}.`;
    return "";
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  const real =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (!real || year < 2024 || year > 2100) {
    errors[key] = `Please choose a valid ${label}.`;
    return "";
  }
  return value;
}

export function validateSubmission(fields, context = {}) {
  const errors = {};
  const rightsAcknowledgment = fields.rightsAcknowledgment === "1";
if (!rightsAcknowledgment) {
  errors.rightsAcknowledgment = "Please acknowledge the policy on inspiration images and design changes.";
}
  const name = clean(fields.name).replace(/\s+/g, " ");
  if (name.length < 2 || !/\p{L}/u.test(name)) errors.name = "Please add your name.";
  else if (name.length > 80) errors.name = "That name is a bit too long.";

  const email = clean(fields.email).toLowerCase();
  if (!email) errors.email = "Please add your email so Shelby can reply.";
  else if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "That email doesn't look quite right.";
  }

  const contactMethod = clean(fields.contactMethod);
  if (!KNOWN.contactMethod.has(contactMethod)) {
    errors.contactMethod = "Please choose how you would like Shelby to reply.";
  }

  const phone = clean(fields.phone);
  const digits = phone.replace(/\D/g, "");
  if (contactMethod === "phone" && !phone) errors.phone = "Please add a phone number for a call.";
  else if (phone && (phone.length > 40 || digits.length < 7 || digits.length > 15)) {
    errors.phone = "Please check that phone number.";
  }

  const giftTypes = [...new Set(asList(fields.giftTypes).map((item) => item.trim()).filter(Boolean))];
  if (!giftTypes.length) errors.giftTypes = "Please choose at least one kind of gift.";
  else if (giftTypes.some((value) => !KNOWN.giftTypes.has(value))) {
    errors.giftTypes = "Please choose a gift type from the list.";
  }

  const giftTypeOther = clean(fields.giftTypeOther);
  if (giftTypes.includes("other") && giftTypeOther.length < 2) {
    errors.giftTypeOther = "Tell us what else you have in mind.";
  } else if (giftTypeOther.length > 160) {
    errors.giftTypeOther = "That note is a bit too long.";
  }

  const recipientNotes = clean(fields.recipientNotes);
  if (recipientNotes.length > 2000) errors.recipientNotes = "The recipient notes are too long.";
  const personalization = clean(fields.personalization);
  if (personalization.length > 2000) errors.personalization = "The personalization notes are too long.";

  const description = clean(fields.description);
  if (description.length < 8) {
    errors.description = "Share a few words about what you would like made.";
  } else if (description.length > 4000) {
    errors.description = "The description is too long. Please keep it under 4,000 characters.";
  }

  const deliveryMethod = clean(fields.deliveryMethod);
  if (!(context.businessQuote && !deliveryMethod) && !KNOWN.deliveryMethod.has(deliveryMethod)) {
    errors.deliveryMethod = "Please choose local pickup, local delivery, or shipping.";
  }

  const needsAddress = deliveryMethod === "local_delivery" || deliveryMethod === "shipping";
  const shipToName = clean(fields.shipToName).replace(/\s+/g, " ");
  const address1 = clean(fields.address1);
  const address2 = clean(fields.address2);
  const city = clean(fields.city);
  const region = clean(fields.region);
  const postalCode = clean(fields.postalCode).toUpperCase();

  if (needsAddress) {
    if (shipToName.length > 80) errors.shipToName = "That name is a bit too long.";
    if (address1.length < 4 || address1.length > 120) errors.address1 = "Please add the street address.";
    if (address2.length > 120) errors.address2 = "The apartment or suite line is too long.";
    if (city.length < 2 || city.length > 80) errors.city = "Please add the city.";
    if (region.length < 2 || region.length > 40) errors.region = "Please add the state.";
    if (!/^[A-Z0-9][A-Z0-9 -]{2,12}$/.test(postalCode)) {
      errors.postalCode = "Please add a postal code.";
    }
  }

  const wrapping = clean(fields.wrapping);
  if (!KNOWN.wrapping.has(wrapping)) {
    errors.wrapping = "Please tell us if you would like gift wrapping.";
  }

  const receiveBy = readDate(errors, fields.receiveBy, "receiveBy", "receive-by date");
  const budgetTier = clean(fields.budgetTier);
  if (!KNOWN.budgetTier.has(budgetTier)) errors.budgetTier = "Please choose a budget range.";
  const budgetScope = clean(fields.budgetScope);
  if (!KNOWN.budgetScope.has(budgetScope)) {
    errors.budgetScope = "Please say whether that budget is per gift or for the whole order.";
  }
  const budgetNote = clean(fields.budgetNote);
  if (budgetNote.length > 400) errors.budgetNote = "The budget note is too long.";

  const quantityMode = clean(fields.quantityMode);
  if (!KNOWN.quantityMode.has(quantityMode)) {
    errors.quantityMode = "Please tell us how many you need.";
  }
  let quantityExact = null;
  if (quantityMode === "exact") {
    const parsed = Number(clean(fields.quantityExact));
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 9999) {
      errors.quantityExact = "Please enter how many you need.";
    } else {
      quantityExact = parsed;
    }
  }

  const referralCode = clean(fields.referralCode).replace(/\s+/g, "").toUpperCase();
  if (referralCode && !/^[A-Z0-9]{2,20}$/.test(referralCode)) {
    errors.referralCode = "Use letters and numbers only.";
  } else if (referralCode && context.referralError) {
    errors.referralCode = context.referralError;
  }

  const theme = clean(fields.theme);
  if (theme && !KNOWN.theme.has(theme)) errors.theme = "Please choose a style from the list.";
  const themeOther = clean(fields.themeOther);
  if (theme === "custom" && themeOther.length < 2) {
    errors.themeOther = "Tell us a little about the style you want.";
  } else if (themeOther.length > 200) {
    errors.themeOther = "The style note is too long.";
  }

  const designReadiness = clean(fields.designReadiness);
  if (designReadiness && !KNOWN.designReadiness.has(designReadiness)) {
    errors.designReadiness = "Please choose a design option from the list.";
  }
  const itemSourceRaw = clean(fields.itemSource);
  const itemSource = itemSourceRaw || "studio";
  if (itemSourceRaw && !KNOWN.itemSource.has(itemSourceRaw)) {
    errors.itemSource = "Please tell us who is supplying the item.";
  }

  const apparelNotes = noteFor(
    errors,
    fields.apparelNotes,
    "apparelNotes",
    "The size note is a bit too long.",
    giftTypes.includes("apparel"),
  );
  const hatNotes = noteFor(
    errors,
    fields.hatNotes,
    "hatNotes",
    "The hat note is a bit too long.",
    giftTypes.includes("hats"),
  );
  const bannerNotes = noteFor(
    errors,
    fields.bannerNotes,
    "bannerNotes",
    "The banner note is a bit too long.",
    giftTypes.includes("vinyl"),
  );

  let tumbler = null;
  if (tumblerRequested(fields, giftTypes)) {
    const parsed = tumblerFromFields(fields);
    if (!parsed.ok) Object.assign(errors, parsed.errors);
    else tumbler = parsed.quote;
  }

  const collected = collectProducts(fields, giftTypes, tumbler, {
    promo: context.promo || null,
    referral: referralCode && !errors.referralCode ? context.referral || null : null,
  });
  Object.assign(errors, collected.errors);
  if (tumbler && collected.products.tumblers) {
    tumbler = { ...tumbler, ...collected.products.tumblers };
  }
  const colors = paletteLabel(collected.palette);
  if (colors.length > 160) errors.colors = "The color note is too long.";

  const eventDate = readDate(errors, fields.eventDate, "eventDate", "event date");
  const anythingElse = clean(fields.anythingElse);
  if (anythingElse.length > 4000) errors.anythingElse = "That note is too long.";

  const value = {
    christmasRush: readFlag(fields.christmasRush),
    rightsAcknowledgment,
    contact: {
      name,
      email,
      phone,
      method: contactMethod,
    },
    request: {
      giftTypes,
      giftTypeOther: giftTypes.includes("other") ? giftTypeOther : "",
      recipientNotes,
      personalization,
      description,
    },
    delivery: {
      method: deliveryMethod,
      shipToName: needsAddress ? shipToName : "",
      address1: needsAddress ? address1 : "",
      address2: needsAddress ? address2 : "",
      city: needsAddress ? city : "",
      region: needsAddress ? region : "",
      postalCode: needsAddress ? postalCode : "",
      wrapping,
      receiveBy,
    },
    budget: {
      tier: budgetTier,
      scope: budgetScope,
      note: budgetNote,
    },
    details: {
      quantityMode,
      quantityExact,
      colors,
      theme,
      themeOther: theme === "custom" ? themeOther : themeOther,
      eventDate,
      anythingElse,
      designReadiness,
      itemSource,
      apparelNotes,
      hatNotes,
      bannerNotes,
    },
    tumbler,
    products: collected.products,
    estimate: null,
    discount: { promo: null, referral: null },
  };

  if (theme !== "custom") value.details.themeOther = "";
  if (Object.keys(errors).length === 0) {
    value.estimate = collected.estimate;
    value.discount = {
      promo: collected.estimate?.promo || null,
      referral: collected.estimate?.referral || null,
    };
  }

  return { ok: Object.keys(errors).length === 0, errors, value };
}
