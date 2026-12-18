import { renderTumblerCalculator } from "./tumbler.js";

export const GIFT_TYPES = [
  { value: "tumblers", label: "Custom Tumblers & Drinkware", hint: "20 oz skinny & custom-sourced sizes" },
  { value: "apparel", label: "Custom Apparel", hint: "Tees, crewnecks, hoodies, youth & adult" },
  { value: "hats", label: "Hats & Headwear", hint: "Trucker hats, dad hats, beanies, patches" },
  { value: "totes", label: "Totes & Bags", hint: "Canvas totes, gift bags, everyday bags" },
  { value: "journals", label: "Journals & Bookmarks", hint: "Personalized notebooks, planners, bookmarks" },
  { value: "engraving", label: "Laser Engraving & 3D Printing", hint: "Engraved gifts, signs, custom 3D pieces" },
  { value: "vinyl", label: "Vinyl Banners & Signs", hint: "Small-to-large banners, home & event decor" },
  { value: "keepsakes", label: "Gift Baskets, Ornaments & Keepsakes", hint: "Gathered sets and small keepsakes" },
  { value: "other", label: "Something else", hint: "Describe anything else you have in mind" },
];

// Categories removed from the form. Saved submissions and older cached forms
// can still send these values; they keep their original labels.
export const LEGACY_GIFT_TYPES = [
  { value: "decor", label: "Home decor & signs", hint: "Wall pieces, shelves, and seasonal decor" },
  { value: "baskets", label: "Gift baskets & bundles", hint: "A gathered set, ready to give" },
  { value: "ornaments", label: "Ornaments & keepsakes", hint: "Small pieces meant to be kept" },
];

// Labels shown on submissions saved before the catalog expanded. Reused values
// (`tumblers`, `apparel`, `engraving`, `other`) display these only for those
// older records.
export const ORIGINAL_GIFT_LABELS = {
  tumblers: "Personalized tumblers & drinkware",
  apparel: "Custom apparel & totes",
  decor: "Home decor & signs",
  baskets: "Gift baskets & bundles",
  ornaments: "Ornaments & keepsakes",
  engraving: "Engraving & monogramming",
  other: "Something else",
};

export const ACCEPTED_GIFT_TYPES = [
  ...new Set([
    ...GIFT_TYPES.map((item) => item.value),
    ...LEGACY_GIFT_TYPES.map((item) => item.value),
    ...Object.keys(ORIGINAL_GIFT_LABELS),
  ]),
];

export const CONTACT_METHODS = [
  { value: "email", label: "Email", hint: "A written reply you can keep" },
  { value: "phone", label: "Phone", hint: "A phone call" },
];

export const DELIVERY_METHODS = [
  { value: "pickup", label: "Local Pickup", hint: "You collect it from Shelby" },
  { value: "local_delivery", label: "Local Delivery", hint: "Brought to a nearby address" },
  { value: "shipping", label: "Shipping", hint: "Packed and sent to you" },
];

export const WRAPPING = [
  { value: "yes", label: "Yes", hint: "Ready to give" },
  { value: "no", label: "No", hint: "No wrapping needed" },
  { value: "more", label: "Tell me more", hint: "I would like to hear the options" },
];

export const BUDGETS = [
  { value: "under_50", label: "Under $50" },
  { value: "50_100", label: "$50–$100" },
  { value: "100_250", label: "$100–$250" },
  { value: "250_500", label: "$250–$500" },
  { value: "500_plus", label: "$500+" },
  { value: "flexible", label: "Flexible / Not sure yet" },
];

export const BUDGET_SCOPES = [
  { value: "per_gift", label: "Per gift", hint: "This range is for each gift" },
  { value: "total", label: "Total order", hint: "This range covers the whole order" },
];

export const QUANTITIES = [
  { value: "single", label: "Single item", hint: "Just one" },
  { value: "small", label: "Small batch", hint: "A few, about 2–12" },
  { value: "bulk", label: "Bulk / group", hint: "A team, class, or larger set" },
  { value: "exact", label: "Exact number", hint: "I know the count" },
];

export const THEMES = [
  { value: "classic", label: "Classic & Timeless", hint: "Traditional, tailored, enduring" },
  { value: "farmhouse", label: "Cozy Farmhouse / Rustic", hint: "Wood, cream, and soft plaids" },
  { value: "modern", label: "Modern & Minimal", hint: "Clean lines and quiet color" },
  { value: "glam", label: "Glam / Gold & Ivory", hint: "Shine, ribbon, a little luxury" },
  { value: "romantic", label: "Romantic / Floral", hint: "Blooms, blush, and soft ribbon" },
  { value: "whimsical", label: "Whimsical / Fun", hint: "Playful, colorful, unexpected" },
  { value: "seasonal", label: "Seasonal / Holiday", hint: "Christmas and other holidays" },
  { value: "custom", label: "Custom / Other", hint: "Something uniquely theirs" },
];

export const DESIGN_READINESS = [
  { value: "artwork", label: "I have artwork / a logo ready" },
  { value: "design", label: "Please design it for me" },
  { value: "unsure", label: "Not sure yet" },
];

export const ITEM_SOURCES = [
  { value: "studio", label: "H & H supplies the item", checked: true },
  { value: "customer", label: "I'm providing my own item to customize" },
];

const CHOICES = {
  giftTypes: { name: "giftTypes", type: "checkbox", items: GIFT_TYPES },
  contactMethod: { name: "contactMethod", type: "radio", items: CONTACT_METHODS },
  deliveryMethod: { name: "deliveryMethod", type: "radio", items: DELIVERY_METHODS },
  wrapping: { name: "wrapping", type: "radio", items: WRAPPING },
  budgetTier: { name: "budgetTier", type: "radio", items: BUDGETS },
  budgetScope: { name: "budgetScope", type: "radio", items: BUDGET_SCOPES },
  quantityMode: { name: "quantityMode", type: "radio", items: QUANTITIES },
  theme: { name: "theme", type: "radio", items: THEMES },
  designReadiness: { name: "designReadiness", type: "radio", items: DESIGN_READINESS },
  itemSource: { name: "itemSource", type: "radio", items: ITEM_SOURCES },
};

export function labelFor(list, value) {
  return list.find((item) => item.value === value)?.label || "";
}

export function giftTypeLabel(value, { original = false } = {}) {
  if (original && ORIGINAL_GIFT_LABELS[value]) return ORIGINAL_GIFT_LABELS[value];
  return labelFor(GIFT_TYPES, value) || labelFor(LEGACY_GIFT_TYPES, value) || ORIGINAL_GIFT_LABELS[value] || "";
}

export function isLegacyPayload(payload) {
  if (!payload || typeof payload !== "object") return false;
  return !Object.hasOwn(payload, "tumbler") && payload.details?.itemSource === undefined;
}

export function renderChoices(kind) {
  const spec = CHOICES[kind];
  if (!spec) return "";
  return spec.items
    .map((item) => {
      const hint = item.hint ? `<small>${escapeHtml(item.hint)}</small>` : "";
      const checked = item.checked ? " checked" : "";
      return `<label class="choice">
        <input type="${spec.type}" name="${spec.name}" value="${escapeHtml(item.value)}"${checked}>
        <span><strong>${escapeHtml(item.label)}</strong>${hint}</span>
      </label>`;
    })
    .join("\n");
}

export function fillFormTemplate(html) {
  return html
    .replace(/<!--CHOICES:([a-zA-Z]+)-->/g, (_, kind) => renderChoices(kind))
    .replaceAll("<!--TUMBLER_CALCULATOR-->", renderTumblerCalculator());
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
