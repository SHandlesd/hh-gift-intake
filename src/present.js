import {
  BUDGET_SCOPES,
  BUDGETS,
  CONTACT_METHODS,
  DELIVERY_METHODS,
  DESIGN_READINESS,
  ITEM_SOURCES,
  QUANTITIES,
  THEMES,
  WRAPPING,
  giftTypeLabel,
  isLegacyPayload,
  labelFor,
} from "./catalog.js";

function formatDay(iso) {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function quantityLabel(mode, exact) {
  if (mode === "exact" && exact) return exact === 1 ? "1 item" : `${exact} items`;
  return labelFor(QUANTITIES, mode);
}

export function daysUntil(iso) {
  if (!iso) return null;
  const [year, month, day] = iso.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day);
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((target - today) / 86400000);
}

function presentTumbler(tumbler) {
  if (!tumbler || typeof tumbler !== "object" || !Number.isFinite(tumbler.totalPrice)) return null;
  return {
    estimateOnly: true,
    disclaimer: tumbler.disclaimer || "Estimate only — final quote confirmed by Shelby.",
    market: tumbler.market || "",
    summary: tumbler.summary || "",
    summaryText: tumbler.summaryText || "",
    size: tumbler.size || "",
    sizeLabel: tumbler.sizeLabel || "",
    customSize: Boolean(tumbler.customSize),
    sizeNote: tumbler.sizeNote || "",
    finish: tumbler.finish || "",
    finishLabel: tumbler.finishLabel || "",
    finishPrice: tumbler.finishPrice,
    glitter: Boolean(tumbler.glitter),
    glitterPrice: tumbler.glitterPrice || 0,
    rhinestones: tumbler.rhinestones || "none",
    rhinestonesLabel: tumbler.rhinestonesLabel || "",
    rhinestonesPrice: tumbler.rhinestonesPrice || 0,
    monogram: Boolean(tumbler.monogram),
    monogramPrice: tumbler.monogramPrice || 0,
    addOns: Array.isArray(tumbler.addOns) ? tumbler.addOns : [],
    quantity: tumbler.quantity,
    unitPrice: tumbler.unitPrice,
    totalPrice: tumbler.totalPrice,
    unitLabel: tumbler.unitLabel || "",
    totalLabel: tumbler.totalLabel || "",
    groupDiscount: Boolean(tumbler.groupDiscount),
    groupNote: tumbler.groupNote || "",
    extraCraftTime: Boolean(tumbler.extraCraftTime),
    craftNote: tumbler.craftNote || "",
    color: tumbler.color || "",
    colorLabel: tumbler.colorLabel || "",
    colorCustom: tumbler.colorCustom || "",
    colorClosest: Boolean(tumbler.colorClosest),
  };
}

function presentEstimate(estimate) {
  if (!estimate || typeof estimate !== "object") return null;
  return {
    estimateOnly: true,
    disclaimer: estimate.disclaimer || "Estimate only — final quote confirmed by Shelby.",
    lines: Array.isArray(estimate.lines) ? estimate.lines : [],
    quoteOnly: Array.isArray(estimate.quoteOnly) ? estimate.quoteOnly : [],
    subtotalMin: estimate.subtotalMin,
    subtotalMax: estimate.subtotalMax,
    subtotalLabel: estimate.subtotalLabel || "",
    promo: estimate.promo || null,
    referral: estimate.referral || null,
    totalMin: estimate.totalMin,
    totalMax: estimate.totalMax,
    totalLabel: estimate.totalLabel || "",
    groupDiscount: Boolean(estimate.groupDiscount),
    groupNote: estimate.groupNote || "",
  };
}

export function toInquiry(record, origin, { internal = false } = {}) {
  const payload = record.payload;
  const delivery = payload.delivery;
  const details = payload.details || {};
  const originalLabels = isLegacyPayload(payload);
  const address =
    delivery.method === "pickup"
      ? null
      : {
          shipToName: delivery.shipToName || "",
          line1: delivery.address1 || "",
          line2: delivery.address2 || "",
          city: delivery.city || "",
          region: delivery.region || "",
          postalCode: delivery.postalCode || "",
        };

  const inquiry = {
    reference: record.reference,
    submittedAt: record.created_at,
    christmasRush: Boolean(record.christmas_rush ?? payload.christmasRush),
    contact: {
      name: payload.contact.name,
      email: payload.contact.email,
      phone: payload.contact.phone || "",
      preferredMethod: payload.contact.method,
      preferredMethodLabel: labelFor(CONTACT_METHODS, payload.contact.method),
    },
    request: {
      giftTypes: payload.request.giftTypes,
      giftTypeLabels: payload.request.giftTypes.map((value) => giftTypeLabel(value, { original: originalLabels })),
      giftTypeOther: payload.request.giftTypeOther || "",
      recipientNotes: payload.request.recipientNotes || "",
      personalization: payload.request.personalization || "",
      description: payload.request.description || "",
    },
    delivery: {
      method: delivery.method,
      methodLabel: labelFor(DELIVERY_METHODS, delivery.method),
      address,
      wrapping: delivery.wrapping,
      wrappingLabel: labelFor(WRAPPING, delivery.wrapping),
      receiveBy: delivery.receiveBy || "",
      receiveByLabel: formatDay(delivery.receiveBy),
    },
    budget: {
      tier: payload.budget.tier,
      tierLabel: labelFor(BUDGETS, payload.budget.tier),
      scope: payload.budget.scope,
      scopeLabel: labelFor(BUDGET_SCOPES, payload.budget.scope),
      note: payload.budget.note || "",
    },
    details: {
      quantityMode: details.quantityMode,
      quantityExact: details.quantityExact,
      quantityLabel: quantityLabel(details.quantityMode, details.quantityExact),
      colors: details.colors || "",
      theme: details.theme || "",
      themeLabel: labelFor(THEMES, details.theme),
      themeOther: details.themeOther || "",
      eventDate: details.eventDate || "",
      eventDateLabel: formatDay(details.eventDate),
      anythingElse: details.anythingElse || "",
      designReadiness: details.designReadiness || "",
      designReadinessLabel: labelFor(DESIGN_READINESS, details.designReadiness),
      itemSource: details.itemSource || "",
      itemSourceLabel: labelFor(ITEM_SOURCES, details.itemSource),
      apparelNotes: details.apparelNotes || "",
      hatNotes: details.hatNotes || "",
      bannerNotes: details.bannerNotes || "",
    },
    tumbler: presentTumbler(payload.tumbler),
    products: payload.products && typeof payload.products === "object" ? payload.products : null,
    estimate: presentEstimate(payload.estimate),
    discount: payload.discount && typeof payload.discount === "object" ? payload.discount : null,
    images: record.images.map((image) => ({
      fileName: image.original_name,
      storedName: image.stored_name,
      mimeType: image.mime_type,
      size: image.size_bytes,
      url: `${origin}/uploads/${record.reference}/${image.stored_name}`,
      downloadUrl: `${origin}/uploads/${record.reference}/${image.stored_name}?download=1`,
    })),
    links: {
      inquiry: `${origin}/submissions/${record.reference}`,
      dashboard: `${origin}/submissions`,
      form: `${origin}/`,
    },
  };

  if (internal) {
    inquiry.notification = record.webhook_status
      ? { status: record.webhook_status, error: record.webhook_error || "" }
      : null;
  }

  return inquiry;
}
