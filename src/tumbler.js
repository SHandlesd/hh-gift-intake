import { renderSwatchField } from "./colors.js";

export const TUMBLER_DISCLAIMER = "Estimate only — final quote confirmed by Shelby.";
export const TUMBLER_MARKET = "Millington / Memphis, TN starter pricing";
export const CUSTOM_SIZE_NOTE =
  "Shelby can source other sizes (30 oz, 40 oz, kids, and more) and will confirm final pricing. The amount shown is the 20 oz starting estimate, as a ballpark.";
export const GROUP_NOTE = "12+ pieces qualify for group/team discount pricing, confirmed by Shelby.";
export const CRAFT_NOTE =
  "Epoxy, glitter, and hand-placed rhinestones need extra cure and crafting time. If your deadline is tight, note it below.";

export const GLITTER_PRICE = 15;
export const MONOGRAM_PRICE = 5;
export const GROUP_QUANTITY = 12;

export const TUMBLER_SIZES = [
  { value: "skinny_20", label: "20 oz Skinny Tumbler", hint: "Standard in-stock size" },
  { value: "custom", label: "Other size — custom sourced", hint: "30 oz, 40 oz, kids, etc." },
];

export const TUMBLER_FINISHES = [
  { value: "sublimation", label: "Sublimation / Full Wrap / Vinyl", price: 25 },
  { value: "laser", label: "Laser Engraved", price: 30 },
];

export const TUMBLER_RHINESTONES = [
  { value: "none", label: "None", hint: "$0", price: 0 },
  { value: "accent", label: "Accent Rhinestones", hint: "Rim, band, or name highlight · +$20", price: 20 },
  { value: "full", label: "Full Rhinestone / Bling Coverage", hint: "+$55", price: 55 },
];

const SIZE_VALUES = new Set(TUMBLER_SIZES.map((item) => item.value));
const FINISH_VALUES = new Set(TUMBLER_FINISHES.map((item) => item.value));
const STONE_VALUES = new Set(TUMBLER_RHINESTONES.map((item) => item.value));

function money(amount) {
  return `$${amount}`;
}

function last(value) {
  const raw = Array.isArray(value) ? value.at(-1) : value;
  return String(raw ?? "").replace(/\r\n/g, "\n").trim();
}

function flag(raw) {
  const value = last(raw).toLowerCase();
  return value === "1" || value === "true" || value === "yes" || value === "on";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function choice({ type, name, value, label, hint, price, checked, id }) {
  const priceAttr = Number.isFinite(price) ? ` data-price="${price}"` : "";
  const checkedAttr = checked ? " checked" : "";
  const idAttr = id ? ` id="${escapeHtml(id)}"` : "";
  const hintHtml = hint ? `<small>${escapeHtml(hint)}</small>` : "";
  return `<label class="choice">
        <input type="${type}" name="${escapeHtml(name)}" value="${escapeHtml(value)}"${idAttr}${priceAttr}${checkedAttr} disabled>
        <span><strong>${escapeHtml(label)}</strong>${hintHtml}</span>
      </label>`;
}

export function quoteTumbler({
  size = "skinny_20",
  finish = "sublimation",
  glitter = false,
  rhinestones = "none",
  monogram = false,
  quantity = 1,
} = {}) {
  const sizeItem = TUMBLER_SIZES.find((item) => item.value === size);
  const finishItem = TUMBLER_FINISHES.find((item) => item.value === finish);
  const stoneItem = TUMBLER_RHINESTONES.find((item) => item.value === rhinestones);
  const errors = {};
  if (!sizeItem) errors.tumblerSize = "Please choose a tumbler size.";
  if (!finishItem) errors.tumblerFinish = "Please choose a tumbler finish.";
  if (!stoneItem) errors.tumblerRhinestones = "Please choose a rhinestone option.";
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9999) {
    errors.tumblerQuantity = "Please enter how many tumblers you need.";
  }
  if (Object.keys(errors).length) return { ok: false, errors, quote: null };

  const glitterOn = Boolean(glitter);
  const monogramOn = Boolean(monogram);
  const glitterPrice = glitterOn ? GLITTER_PRICE : 0;
  const monogramPrice = monogramOn ? MONOGRAM_PRICE : 0;
  const unitPrice = finishItem.price + glitterPrice + stoneItem.price + monogramPrice;
  const totalPrice = unitPrice * quantity;
  const customSize = sizeItem.value === "custom";
  const extraCraftTime = glitterOn || stoneItem.value !== "none";
  const groupDiscount = quantity >= GROUP_QUANTITY;
  const addOns = [];
  if (glitterOn) addOns.push(`Glitter Finish (epoxy sealed) (+${money(GLITTER_PRICE)})`);
  if (stoneItem.price > 0) addOns.push(`${stoneItem.label} (+${money(stoneItem.price)})`);
  if (monogramOn) addOns.push(`Custom Name / Monogram (+${money(MONOGRAM_PRICE)})`);

  const summary = `${money(unitPrice)} each · ${money(totalPrice)} estimated total`;
  const summaryText = [
    `Custom tumbler estimate (${TUMBLER_DISCLAIMER})`,
    `Size: ${sizeItem.label}`,
    customSize ? CUSTOM_SIZE_NOTE : "",
    `Finish: ${finishItem.label} (${money(finishItem.price)})`,
    `Add-ons: ${addOns.length ? addOns.join(", ") : "None"}`,
    `Quantity: ${quantity}`,
    summary,
    groupDiscount ? GROUP_NOTE : "",
    extraCraftTime ? CRAFT_NOTE : "",
    TUMBLER_MARKET,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    ok: true,
    errors: {},
    quote: {
      estimateOnly: true,
      disclaimer: TUMBLER_DISCLAIMER,
      market: TUMBLER_MARKET,
      summary,
      summaryText,
      size: sizeItem.value,
      sizeLabel: sizeItem.label,
      customSize,
      sizeNote: customSize ? CUSTOM_SIZE_NOTE : "",
      finish: finishItem.value,
      finishLabel: finishItem.label,
      finishPrice: finishItem.price,
      glitter: glitterOn,
      glitterPrice,
      rhinestones: stoneItem.value,
      rhinestonesLabel: stoneItem.label,
      rhinestonesPrice: stoneItem.price,
      monogram: monogramOn,
      monogramPrice,
      addOns,
      quantity,
      unitPrice,
      totalPrice,
      unitLabel: money(unitPrice),
      totalLabel: money(totalPrice),
      groupDiscount,
      groupNote: groupDiscount ? GROUP_NOTE : "",
      extraCraftTime,
      craftNote: extraCraftTime ? CRAFT_NOTE : "",
    },
  };
}

export function tumblerRequested(fields, giftTypes = []) {
  return giftTypes.includes("tumblers") || flag(fields?.tumblerEstimate);
}

export function tumblerFromFields(fields) {
  const errors = {};
  const sizeRaw = last(fields?.tumblerSize);
  const finishRaw = last(fields?.tumblerFinish);
  const stoneRaw = last(fields?.tumblerRhinestones);
  const qtyRaw = last(fields?.tumblerQuantity);

  if (sizeRaw && !SIZE_VALUES.has(sizeRaw)) errors.tumblerSize = "Please choose a tumbler size.";
  if (finishRaw && !FINISH_VALUES.has(finishRaw)) errors.tumblerFinish = "Please choose a tumbler finish.";
  if (stoneRaw && !STONE_VALUES.has(stoneRaw)) errors.tumblerRhinestones = "Please choose a rhinestone option.";

  let quantity = 1;
  if (qtyRaw) {
    if (!/^\d{1,4}$/.test(qtyRaw)) {
      errors.tumblerQuantity = "Please enter how many tumblers you need.";
    } else {
      quantity = Number(qtyRaw);
      if (quantity < 1 || quantity > 9999) {
        errors.tumblerQuantity = "Please enter how many tumblers you need.";
      }
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors, quote: null };
  return quoteTumbler({
    size: sizeRaw || "skinny_20",
    finish: finishRaw || "sublimation",
    glitter: flag(fields?.tumblerGlitter),
    rhinestones: stoneRaw || "none",
    monogram: flag(fields?.tumblerMonogram),
    quantity,
  });
}

export function renderTumblerCalculator() {
  const initial = quoteTumbler().quote;
  const sizes = TUMBLER_SIZES.map((item) =>
    choice({
      type: "radio",
      name: "tumblerSize",
      value: item.value,
      label: item.label,
      hint: item.hint,
      checked: item.value === "skinny_20",
    }),
  ).join("\n");
  const finishes = TUMBLER_FINISHES.map((item) =>
    choice({
      type: "radio",
      name: "tumblerFinish",
      value: item.value,
      label: item.label,
      hint: money(item.price),
      price: item.price,
      checked: item.value === "sublimation",
    }),
  ).join("\n");
  const stones = TUMBLER_RHINESTONES.map((item) =>
    choice({
      type: "radio",
      name: "tumblerRhinestones",
      value: item.value,
      label: item.label,
      hint: item.hint,
      price: item.price,
      checked: item.value === "none",
    }),
  ).join("\n");

  return `<div class="calc-launch">
        <button type="button" class="text-button" id="tumbler-toggle" aria-expanded="false" aria-controls="tumbler-calc">Estimate a custom tumbler</button>
      </div>
      <section class="tumbler-calc" id="tumbler-calc" hidden aria-labelledby="tumbler-calc-title">
        <input type="hidden" name="tumblerEstimate" value="yes" disabled>
        <div class="calc-head">
          <h3 id="tumbler-calc-title">Custom Tumbler Calculator</h3>
          <p class="hint">${escapeHtml(TUMBLER_MARKET)}. ${escapeHtml(TUMBLER_DISCLAIMER)}</p>
        </div>
        <fieldset id="field-tumblerSize" data-field="tumblerSize" tabindex="-1" aria-describedby="tumblerSize-error">
          <legend>Size / style</legend>
          <div class="choices cols-2">
            ${sizes}
          </div>
          <p class="calc-note" id="tumbler-size-note" hidden>${escapeHtml(CUSTOM_SIZE_NOTE)}</p>
          <p class="field-error" id="tumblerSize-error" hidden></p>
        </fieldset>
        ${renderSwatchField("tumbler", "Tumbler color", { disabled: true })}
        <fieldset id="field-tumblerFinish" data-field="tumblerFinish" tabindex="-1" aria-describedby="tumblerFinish-error">
          <legend>Base finish</legend>
          <div class="choices cols-2">
            ${finishes}
          </div>
          <p class="field-error" id="tumblerFinish-error" hidden></p>
        </fieldset>
        <fieldset>
          <legend>Add-ons</legend>
          <div class="choices">
            ${choice({
              type: "checkbox",
              name: "tumblerGlitter",
              id: "tumblerGlitter",
              value: "yes",
              label: "Glitter Finish (epoxy sealed)",
              hint: `+${money(GLITTER_PRICE)}`,
              price: GLITTER_PRICE,
            })}
            ${choice({
              type: "checkbox",
              name: "tumblerMonogram",
              id: "tumblerMonogram",
              value: "yes",
              label: "Custom Name / Monogram",
              hint: `+${money(MONOGRAM_PRICE)}`,
              price: MONOGRAM_PRICE,
            })}
          </div>
        </fieldset>
        <fieldset id="field-tumblerRhinestones" data-field="tumblerRhinestones" tabindex="-1" aria-describedby="tumblerRhinestones-error">
          <legend>Rhinestones</legend>
          <div class="choices segment">
            ${stones}
          </div>
          <p class="field-error" id="tumblerRhinestones-error" hidden></p>
        </fieldset>
        <div class="field">
          <label for="tumblerQuantity">Quantity</label>
          <input id="tumblerQuantity" name="tumblerQuantity" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1" aria-describedby="tumblerQuantity-error" disabled>
          <p class="field-error" id="tumblerQuantity-error" hidden></p>
        </div>
        <div class="estimate-card" aria-live="polite">
          <p class="estimate-kicker">Estimated total</p>
          <p class="estimate-total" id="tumbler-total">${escapeHtml(initial.totalLabel)}</p>
          <p class="estimate-each" id="tumbler-each">${escapeHtml(initial.unitLabel)} each</p>
          <p class="hint estimate-disclaimer">${escapeHtml(TUMBLER_DISCLAIMER)}</p>
          <p class="calc-note" id="tumbler-group-note" hidden>${escapeHtml(GROUP_NOTE)}</p>
          <p class="calc-note" id="tumbler-craft-note" hidden>${escapeHtml(CRAFT_NOTE)}</p>
        </div>
      </section>`;
}
