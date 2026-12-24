import { renderSwatchField } from "./colors.js";
import { ESTIMATE_DISCLAIMER, QUOTE_ONLY_NOTE } from "./estimates.js";
import {
  ADULT_GARMENTS,
  ADULT_METHODS,
  ADULT_SIZES,
  feeByLabel,
  formatRange,
} from "./pricing.js";
import { renderTumblerCalculator } from "./tumbler.js";

export const ESTIMATED_PRODUCTS = ["apparel", "hats", "socks", "tumblers", "journals", "bookmarks", "totes"];
export const MEMORIAL_PRODUCTS = [
  { value: "memorial_light", label: "Light & Remembrance", hint: "Illuminated photo lithophanes, memorial nightlights and LED photo lanterns" },
  { value: "memorial_keepsakes", label: "Forever Keepsakes", hint: "Engraved memorial plaques, angel wings, personalized ornaments, photo keepsakes and keychains" },
  { value: "memorial_legacy", label: "Memory & Legacy", hint: "Remembrance journals, personalized keepsake boxes and memory cards" },
  { value: "memorial_celebration", label: "Celebration of Life", hint: "Memorial apparel, personalized tumblers, tribute displays and remembrance gifts" },
];
export const QUOTE_ONLY_PRODUCTS = ["keepsakes", "other", "printing", "engraving", "vinyl", ...MEMORIAL_PRODUCTS.map(item => item.value)];

export const GIFT_TYPES = [
  ...MEMORIAL_PRODUCTS.map(item => ({ ...item, label: "Omega Everlasting · " + item.label })),
  { value: "apparel", label: "Custom Apparel", hint: "Tees, crewnecks, hoodies, polos, and tanks" },
  { value: "hats", label: "Hats & Headwear", hint: "Trucker hats, dad hats, beanies, patches" },
  { value: "socks", label: "Custom Socks", hint: "Adult and youth, with a name or monogram" },
  { value: "tumblers", label: "Custom Tumblers & Drinkware", hint: "20 oz skinny and custom-sourced sizes" },
  { value: "journals", label: "Journals", hint: "Spiral-bound and book-bound" },
  { value: "bookmarks", label: "Bookmarks", hint: "Standard, laminated, or acrylic with a tassel" },
  { value: "totes", label: "Totes & Bags", hint: "Canvas totes and zippered gift totes" },
  { value: "keepsakes", label: "Gift Baskets, Ornaments & Keepsakes", hint: "Gathered sets and small keepsakes" },
  { value: "other", label: "Something else", hint: "Describe anything else you have in mind" },
  { value: "printing", label: "3D Design & Printing", hint: "Custom 3D gifts, signs, and prototypes" },
  { value: "engraving", label: "Laser Engraving", hint: "Engraved wood, acrylic, leatherette, and plaques" },
  { value: "vinyl", label: "Vinyl Banners & Signs", hint: "Small-to-large banners, home and event decor" },
];

export const GIFT_GROUPS = [
  { id: "apparel", label: "Custom Apparel", products: ["apparel", "hats", "socks"] },
  { id: "drinkware", label: "Tumblers & Drinkware", products: ["tumblers"] },
  { id: "journals", label: "Journals & Bookmarks", products: ["journals", "bookmarks"] },
  { id: "gifts", label: "Totes, Gifts & Keepsakes", products: ["totes", "keepsakes", "other"] },
  { id: "memorial", label: "Omega Everlasting · Memorial Gifts", products: MEMORIAL_PRODUCTS.map(item => item.value) },
  { id: "studio", label: "3D, Laser & Vinyl Banners", products: ["printing", "engraving", "vinyl"] },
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

function giftByValue(value) {
  return GIFT_TYPES.find((item) => item.value === value);
}

function feeHint(label, suffix) {
  const fee = feeByLabel(label);
  const amount = formatRange(fee.min, fee.max);
  return `+${amount}${suffix}`;
}

function productChoice(item) {
  const estimate = ESTIMATED_PRODUCTS.includes(item.value) ? ' data-estimate="true"' : "";
  const quoteOnly = QUOTE_ONLY_PRODUCTS.includes(item.value) ? ' data-quote-only="true"' : "";
  const hint = item.hint ? `<small>${escapeHtml(item.hint)}</small>` : "";
  const estimateTag = estimate ? '<small class="product-price-tag">Live estimate available</small>' : '<small class="product-price-tag quote-tag">Custom quote</small>';
  return `<label class="choice">
        <input type="checkbox" name="giftTypes" value="${escapeHtml(item.value)}"${estimate}${quoteOnly}>
        <span><strong>${escapeHtml(item.label)}</strong>${hint}${estimateTag}</span>
      </label>`;
}

function radioRow(name, items, { checked, disabled = true } = {}) {
  const off = disabled ? " disabled" : "";
  return items
    .map((item) => {
      const isChecked = item.value === checked ? " checked" : "";
      const hint = item.hint ? `<small>${escapeHtml(item.hint)}</small>` : "";
      const id = item.id ? ` id="${escapeHtml(item.id)}"` : "";
      return `<label class="choice">
        <input type="radio" name="${escapeHtml(name)}" value="${escapeHtml(item.value)}"${id}${isChecked}${off}>
        <span><strong>${escapeHtml(item.label)}</strong>${hint}</span>
      </label>`;
    })
    .join("\n");
}

function selectOptions(items, selected) {
  return items
    .map(
      (item) =>
        `<option value="${escapeHtml(item.value)}"${item.value === selected ? " selected" : ""}>${escapeHtml(item.label)}</option>`,
    )
    .join("");
}

export function renderGiftTabs() {
  const tabs = GIFT_GROUPS.map((group, index) => {
    const selected = index === 0;
    return `<button type="button" class="gift-tab" role="tab" id="gift-tab-${escapeHtml(group.id)}" data-gift-tab="${escapeHtml(group.id)}" data-products="${escapeHtml(group.products.join(" "))}" aria-controls="gift-panel-${escapeHtml(group.id)}" aria-selected="${selected ? "true" : "false"}" tabindex="${selected ? "0" : "-1"}">
        <span>${escapeHtml(group.label)}</span>
        <span class="tab-count" data-tab-count="${escapeHtml(group.id)}" hidden>0</span>
      </button>`;
  }).join("\n");
  const panels = GIFT_GROUPS.map((group, index) => {
    const cards = group.products.map((value) => productChoice(giftByValue(value))).join("\n");
    return `<div class="gift-panel" role="tabpanel" id="gift-panel-${escapeHtml(group.id)}" data-gift-panel="${escapeHtml(group.id)}" aria-labelledby="gift-tab-${escapeHtml(group.id)}"${index === 0 ? "" : " hidden"}>
        <div class="choices">${cards}</div>
      </div>`;
  }).join("\n");
  return `<div class="gift-tabs" id="gift-tabs">
      <p class="hint" id="gift-tab-hint">Choose any that fit. You can select items from more than one tab.</p>
      <div class="gift-tablist" role="tablist" aria-label="Product categories">${tabs}</div>
      <p class="gift-selected" id="gift-selected-count" hidden>0 items selected</p>
      ${panels}
    </div>`;
}

function panel(id, product, inner) {
  return `<div class="product-panel" id="product-${escapeHtml(id)}" data-product="${escapeHtml(product)}" hidden>
      ${inner}
      ${ESTIMATED_PRODUCTS.includes(product) ? `<div class="item-estimate" aria-live="polite" aria-atomic="true">
        <div><strong>Item estimate</strong><p class="item-estimate-summary"></p></div>
        <p class="item-estimate-amount" id="item-estimate-${escapeHtml(product)}">—</p>
        <small>Before discounts. Additional design details may change the final quote.</small>
      </div>` : ""}
    </div>`;
}

function quotePanel(id, product, copy) {
  return `<div class="product-panel quote-only-panel" id="product-${escapeHtml(id)}" data-product="${escapeHtml(product)}" data-quote-only="true" hidden>
      <h3>${escapeHtml(giftByValue(product).label)}</h3>
      <p class="quote-pill">${escapeHtml(QUOTE_ONLY_NOTE)}</p>
      <p class="hint">${escapeHtml(copy)}</p>
    </div>`;
}

export function renderProductPanels() {
  const apparelMethods = radioRow(
    "apparelMethod",
    ADULT_METHODS.map((item) => ({ ...item, id: `intake-apparel-method-${item.value}` })),
    { checked: "dtf" },
  );
  const apparelCategories = radioRow(
    "apparelCategory",
    [
      { value: "adult", label: "Adult", id: "intake-apparel-category-adult" },
      { value: "youth", label: "Youth", id: "intake-apparel-category-youth" },
    ],
    { checked: "adult" },
  );
  const apparel = panel(
    "apparel",
    "apparel",
    `<h3>Customize &amp; estimate: Apparel</h3>
      <p class="hint">Tees, crewnecks, hoodies, polos, and tanks. ${escapeHtml(ESTIMATE_DISCLAIMER)}</p>
      <fieldset>
        <legend>Who is it for?</legend>
        <div class="choices pills">${apparelCategories}</div>
      </fieldset>
      <fieldset>
        <legend>Decoration</legend>
        <div class="choices pills">${apparelMethods}</div>
      </fieldset>
      <div class="pair">
        <div class="field">
          <label for="intake-apparel-garment">Garment</label>
          <select class="price-select" id="intake-apparel-garment" name="apparelGarment" disabled>${selectOptions(ADULT_GARMENTS, "short_sleeve")}</select>
        </div>
        <div class="field" id="intake-apparel-size-field">
          <label for="intake-apparel-size">Size</label>
          <select class="price-select" id="intake-apparel-size" name="apparelSize" disabled>${selectOptions(ADULT_SIZES, "sxl")}</select>
        </div>
      </div>
      <p class="hint" id="intake-apparel-youth-note" hidden>Infant, toddler, and youth pieces use one price for each method.</p>
      <div class="field">
        <label for="apparelQuantity">Quantity</label>
        <input id="apparelQuantity" name="apparelQuantity" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1" disabled>
        <p class="field-error" id="apparelQuantity-error" hidden></p>
      </div>
      <fieldset>
        <legend>Optional add-ons</legend>
        <p class="hint">Your base price includes one standard placement. Select only the additional placements you want.</p>
        <div class="choices">
          <label class="choice"><input type="checkbox" name="apparelFullBack" value="yes" disabled><span><strong>Full back</strong><small>${escapeHtml(feeHint("Full back design", " each"))}</small></span></label>
          ${[
            ["apparelFullFront", "Additional full front design"],
            ["apparelLeftChest", "Left chest design"],
            ["apparelRightChest", "Right chest design"],
            ["apparelOversized", "Oversized design"],
          ].map(([name,label]) => `<label class="choice"><input type="checkbox" name="${name}" value="yes" disabled><span><strong>${escapeHtml(label)}</strong><small>${escapeHtml(feeHint(label, " each"))}</small></span></label>`).join("")}
          <label class="choice"><input type="checkbox" id="apparelNameToggle" name="apparelNameRequested" value="yes" disabled><span><strong>Name</strong><small>${escapeHtml(feeHint("Personalized name", " each"))}</small></span></label>
          <label class="choice"><input type="checkbox" id="apparelNumberToggle" name="apparelNumberRequested" value="yes" disabled><span><strong>Number</strong><small>${escapeHtml(feeHint("Personalized number", " each"))}</small></span></label>
          <label class="choice"><input type="checkbox" name="apparelDesign" value="yes" disabled><span><strong>Custom design</strong><small>${escapeHtml(feeHint("Custom design creation", " once"))}</small></span></label>
          <label class="choice"><input type="checkbox" name="apparelRush" value="yes" disabled><span><strong>Rush</strong><small>${escapeHtml(feeHint("Rush order", " once"))}</small></span></label>
        </div>
      </fieldset>
      <div class="field" id="apparel-sleeves-field">
        <label for="apparelSleeves">Additional sleeves to decorate <span class="optional">${escapeHtml(feeHint("Sleeve design (per sleeve)", " per sleeve"))}</span></label>
        <select id="apparelSleeves" name="apparelSleeves" disabled><option value="0">None</option><option value="1">One sleeve</option><option value="2">Both sleeves</option></select>
        <p class="field-error" id="apparelSleeves-error" hidden></p>
      </div>
      <fieldset id="apparel-htv-extras" hidden>
        <legend>Heat Transfer Vinyl upgrades</legend>
        <label class="choice"><input type="checkbox" name="apparelSpecialtyVinyl" value="yes" disabled><span><strong>Glitter or specialty vinyl</strong><small>${escapeHtml(feeHint("Glitter or specialty vinyl", " each"))}</small></span></label>
        <div class="field"><label for="apparelExtraHtvColors">Additional HTV colors <span class="optional">${escapeHtml(feeHint("Additional HTV color", " per additional color, per item"))}</span></label>
          <input type="number" id="apparelExtraHtvColors" name="apparelExtraHtvColors" value="0" min="0" max="9" step="1" inputmode="numeric" disabled>
          <p class="field-error" id="apparelExtraHtvColors-error" hidden></p>
        </div>
      </fieldset>
      <div class="field" id="apparel-number-field" hidden>
        <label for="apparelNumber">Number to add <span class="optional">optional for now</span></label>
        <input id="apparelNumber" name="apparelNumber" type="text" maxlength="20" disabled>
        <p class="field-error" id="apparelNumber-error" hidden></p>
      </div>
      <div class="field" id="apparel-name-field" hidden>
        <label for="apparelName">Name to add <span class="optional">optional for now</span></label>
        <input id="apparelName" name="apparelName" type="text" maxlength="80" disabled>
        <p class="field-error" id="apparelName-error" hidden></p>
      </div>
      ${renderSwatchField("apparel", "Apparel color", { disabled: true })}`,
  );

  const socks = panel(
    "socks",
    "socks",
    `<h3>Custom Socks</h3>
      <fieldset id="field-socksSize" data-field="socksSize">
        <legend>Size</legend>
        <div class="choices pills">${radioRow("socksSize", [
          { value: "adult", label: "Adult", hint: "$15" },
          { value: "youth", label: "Youth", hint: "$12" },
        ], { checked: "adult" })}</div>
        <p class="field-error" id="socksSize-error" hidden></p>
      </fieldset>
      <div class="field">
        <label for="socksQuantity">Quantity</label>
        <input id="socksQuantity" name="socksQuantity" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1" disabled>
        <p class="field-error" id="socksQuantity-error" hidden></p>
      </div>
      <div class="field">
        <label for="socksPersonalization">Personalization <span class="optional">optional · +$3</span></label>
        <input id="socksPersonalization" name="socksPersonalization" type="text" maxlength="160" placeholder="Name or monogram" disabled>
        <p class="field-error" id="socksPersonalization-error" hidden></p>
      </div>
      ${renderSwatchField("socks", "Sock color", { disabled: true })}`,
  );

  const hats = panel(
    "hats",
    "hats",
    `<h3>Hats &amp; Headwear</h3>
      <fieldset id="field-hatsStyle" data-field="hatsStyle">
        <legend>Style</legend>
        <div class="choices pills">${radioRow("hatsStyle", [
          { value: "trucker", label: "Trucker / dad hat", hint: "$22" },
          { value: "beanie", label: "Beanie", hint: "$22" },
        ], { checked: "trucker" })}</div>
        <p class="field-error" id="hatsStyle-error" hidden></p>
      </fieldset>
      <label class="choice"><input type="checkbox" name="hatsPatch" value="yes" disabled><span><strong>Leatherette / custom patch or extra placement</strong><small>+$5</small></span></label>
      <div class="field">
        <label for="hatsQuantity">Quantity</label>
        <input id="hatsQuantity" name="hatsQuantity" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1" disabled>
        <p class="field-error" id="hatsQuantity-error" hidden></p>
      </div>
      ${renderSwatchField("hats", "Hat color", { disabled: true })}`,
  );

  const journals = panel(
    "journals",
    "journals",
    `<h3>Journals</h3>
      <fieldset id="field-journalType" data-field="journalType">
        <legend>Journal type</legend>
        <div class="choices pills">${radioRow("journalType", [
          { value: "spiral", label: "Spiral-bound", hint: "$18" },
          { value: "book", label: "Book-bound", hint: "$24" },
        ], { checked: "spiral" })}</div>
        <p class="field-error" id="journalType-error" hidden></p>
      </fieldset>
      <div class="field">
        <label for="journalSize">Size</label>
        <select class="price-select" id="journalSize" name="journalSize" disabled>
          <option value="small">Small (A6)</option>
          <option value="medium" selected>Medium (A5)</option>
          <option value="large">Large (letter)</option>
        </select>
        <p class="field-error" id="journalSize-error" hidden></p>
      </div>
      <div class="field">
        <label for="journalsQuantity">Quantity</label>
        <input id="journalsQuantity" name="journalsQuantity" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1" disabled>
        <p class="field-error" id="journalsQuantity-error" hidden></p>
      </div>
      <div class="field">
        <label for="journalsPersonalization">Personalization <span class="optional">optional · +$5</span></label>
        <input id="journalsPersonalization" name="journalsPersonalization" type="text" maxlength="160" placeholder="Name, monogram, or a short line" disabled>
        <p class="field-error" id="journalsPersonalization-error" hidden></p>
      </div>
      ${renderSwatchField("journals", "Journal color", { disabled: true })}`,
  );

  const bookmarks = panel(
    "bookmarks",
    "bookmarks",
    `<h3>Bookmarks</h3>
      <fieldset id="field-bookmarksStyle" data-field="bookmarksStyle">
        <legend>Size</legend>
        <div class="choices pills">${radioRow("bookmarksStyle", [
          { value: "standard", label: "Standard", hint: "$6" },
          { value: "laminated", label: "Laminated or acrylic with tassel", hint: "$8" },
        ], { checked: "standard" })}</div>
        <p class="field-error" id="bookmarksStyle-error" hidden></p>
      </fieldset>
      <div class="field">
        <label for="bookmarksQuantity">Quantity</label>
        <input id="bookmarksQuantity" name="bookmarksQuantity" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1" disabled>
        <p class="field-error" id="bookmarksQuantity-error" hidden></p>
      </div>
      <div class="field">
        <label for="bookmarksPersonalization">Personalization <span class="optional">optional · +$2</span></label>
        <input id="bookmarksPersonalization" name="bookmarksPersonalization" type="text" maxlength="160" placeholder="Name or monogram" disabled>
        <p class="field-error" id="bookmarksPersonalization-error" hidden></p>
      </div>
      ${renderSwatchField("bookmarks", "Bookmark color", { disabled: true })}`,
  );

  const totes = panel(
    "totes",
    "totes",
    `<h3>Totes &amp; Bags</h3>
      <fieldset id="field-totesStyle" data-field="totesStyle">
        <legend>Style</legend>
        <div class="choices pills">${radioRow("totesStyle", [
          { value: "standard", label: "Standard canvas tote", hint: "$18" },
          { value: "zippered", label: "Large zippered tote", hint: "$24" },
        ], { checked: "standard" })}</div>
        <p class="field-error" id="totesStyle-error" hidden></p>
      </fieldset>
      <div class="field">
        <label for="totesQuantity">Quantity</label>
        <input id="totesQuantity" name="totesQuantity" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1" disabled>
        <p class="field-error" id="totesQuantity-error" hidden></p>
      </div>
      <div class="field">
        <label for="totesPersonalization">Name or monogram <span class="optional">optional · +$5</span></label>
        <input id="totesPersonalization" name="totesPersonalization" type="text" maxlength="160" disabled>
        <p class="field-error" id="totesPersonalization-error" hidden></p>
      </div>
      ${renderSwatchField("totes", "Tote color", { disabled: true })}`,
  );

  const keepsakes = panel(
    "keepsakes",
    "keepsakes",
    `<h3>Gift Baskets, Ornaments &amp; Keepsakes</h3>
      <p class="quote-pill">${escapeHtml(QUOTE_ONLY_NOTE)}</p>
      <p class="hint">Shelby will confirm pricing for gathered sets and keepsakes with your quote. Share the item, size, material, personalization and quantity in your description below.</p>
      ${renderSwatchField("keepsakes", "Keepsake color", { disabled: true })}`,
  );

  return [
    apparel,
    socks,
    hats,
    journals,
    bookmarks,
    totes,
    keepsakes,
    ...MEMORIAL_PRODUCTS.map(item => quotePanel(item.value, item.value, "Omega Everlasting memorial gifts are custom quoted based on the chosen design, materials, size, personalization and quantity. Describe your preferred item and any details or remembrance message below.")),
    quotePanel("other", "other", "Describe the item, size, options and quantity below so Shelby can prepare a quote."),
    quotePanel("printing", "printing", "3D design and printing is quoted by Shelby. There isn’t a fixed price for this."),
    quotePanel("engraving", "engraving", "Laser engraving is quoted by Shelby. There isn’t a fixed price for this."),
    quotePanel("vinyl", "vinyl", "Vinyl banners and signs are quoted by Shelby. Share the size in the note below."),
  ].join("\n");
}

export function renderPaletteSwatches() {
  return renderSwatchField("palette", "Preferred colors", { customName: "colors", customId: "colors" });
}

export function fillFormTemplate(html) {
  return html
    .replace(/<!--CHOICES:([a-zA-Z]+)-->/g, (_, kind) => renderChoices(kind))
    .replaceAll("<!--GIFT_TABS-->", renderGiftTabs())
    .replaceAll("<!--PRODUCT_PANELS-->", renderProductPanels())
    .replaceAll("<!--PALETTE-->", renderPaletteSwatches())
    .replaceAll("<!--TUMBLER_CALCULATOR-->", renderTumblerCalculator());
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
