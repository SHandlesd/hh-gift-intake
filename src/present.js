import {
  BUDGET_SCOPES,
  BUDGETS,
  CONTACT_METHODS,
  DELIVERY_METHODS,
  GIFT_TYPES,
  QUANTITIES,
  THEMES,
  WRAPPING,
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

export function toInquiry(record, origin, { internal = false } = {}) {
  const payload = record.payload;
  const delivery = payload.delivery;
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
      giftTypeLabels: payload.request.giftTypes.map((value) => labelFor(GIFT_TYPES, value)),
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
      quantityMode: payload.details.quantityMode,
      quantityExact: payload.details.quantityExact,
      quantityLabel: quantityLabel(payload.details.quantityMode, payload.details.quantityExact),
      colors: payload.details.colors || "",
      theme: payload.details.theme || "",
      themeLabel: labelFor(THEMES, payload.details.theme),
      themeOther: payload.details.themeOther || "",
      eventDate: payload.details.eventDate || "",
      eventDateLabel: formatDay(payload.details.eventDate),
      anythingElse: payload.details.anythingElse || "",
    },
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
