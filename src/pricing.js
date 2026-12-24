import { GROUP_QUANTITY, MONOGRAM_PRICE, TUMBLER_FINISHES, TUMBLER_RHINESTONES } from "./tumbler.js";

export const GROUP_CALLOUT =
  "Group and team discounts are available on orders of 12 or more pieces for schools, churches, teams, businesses, and events — reach out for a custom bulk quote.";

export const ADULT_SIZES = [
  { value: "sxl", label: "S–XL" },
  { value: "2xl", label: "2XL" },
  { value: "3xl", label: "3XL" },
  { value: "4xl", label: "4XL–5XL" },
];

export const ADULT_METHODS = [
  {
    value: "dtf",
    label: "DTF",
    title: "1. DTF & Screen Print Transfers",
    note: "Includes blank garment + 1 standard placement.",
  },
  {
    value: "sublimation",
    label: "Sublimation",
    title: "2. Sublimation",
    note: "Polyester-rich apparel + 1 standard placement.",
  },
  {
    value: "htv",
    label: "HTV",
    title: "3. Heat Transfer Vinyl (HTV)",
    note: "1 standard single-color design.",
  },
];

// Prices are [S–XL, 2XL, 3XL, 4XL–5XL] and include the blank garment where the method note says so.
export const ADULT_GARMENTS = [
  {
    value: "short_sleeve",
    label: "Short-sleeve T-shirt",
    prices: { dtf: [25, 28, 30, 35], sublimation: [27, 30, 32, 37], htv: [24, 27, 29, 34] },
  },
  {
    value: "long_sleeve",
    label: "Long-sleeve T-shirt",
    prices: { dtf: [30, 33, 35, 40], sublimation: [32, 35, 37, 42], htv: [29, 32, 34, 39] },
  },
  {
    value: "crewneck",
    label: "Crewneck sweatshirt",
    prices: { dtf: [35, 38, 40, 45], sublimation: [38, 41, 43, 48], htv: [35, 38, 40, 45] },
  },
  {
    value: "pullover",
    label: "Pullover hoodie",
    prices: { dtf: [45, 48, 50, 55], sublimation: [48, 51, 53, 58], htv: [45, 48, 50, 55] },
  },
  {
    value: "full_zip",
    label: "Full-zip hoodie",
    prices: { dtf: [50, 53, 55, 60], sublimation: [53, 56, 58, 63], htv: [50, 53, 55, 60] },
  },
  {
    value: "polo",
    label: "Polo (left chest)",
    prices: { dtf: [30, 33, 35, 40], sublimation: [32, 35, 37, 42], htv: [30, 33, 35, 40] },
  },
  {
    value: "tank",
    label: "Tank top",
    prices: { dtf: [25, 28, 30, 35], sublimation: [27, 30, 32, 37], htv: [24, 27, 29, 34] },
  },
];

export const YOUTH_SECTION = {
  title: "4. Infant, Toddler & Youth Apparel",
  note: "DTF / Sublimation / HTV.",
};

export const YOUTH_GARMENTS = [
  { value: "infant_bodysuit", label: "Infant bodysuit", prices: { dtf: 15, sublimation: 16, htv: 15 } },
  { value: "infant_tee", label: "Infant T-shirt", prices: { dtf: 15, sublimation: 16, htv: 15 } },
  { value: "toddler_tee", label: "Toddler T-shirt", prices: { dtf: 18, sublimation: 19, htv: 18 } },
  { value: "toddler_long", label: "Toddler long-sleeve", prices: { dtf: 23, sublimation: 24, htv: 23 } },
  { value: "toddler_sweatshirt", label: "Toddler sweatshirt", prices: { dtf: 28, sublimation: 30, htv: 28 } },
  { value: "toddler_hoodie", label: "Toddler hoodie", prices: { dtf: 35, sublimation: 37, htv: 35 } },
  { value: "youth_tee", label: "Youth T-shirt", prices: { dtf: 20, sublimation: 22, htv: 20 } },
  { value: "youth_long", label: "Youth long-sleeve", prices: { dtf: 25, sublimation: 27, htv: 25 } },
  { value: "youth_sweatshirt", label: "Youth sweatshirt", prices: { dtf: 30, sublimation: 33, htv: 30 } },
  { value: "youth_hoodie", label: "Youth pullover hoodie", prices: { dtf: 35, sublimation: 38, htv: 35 } },
];

export const FEE_SECTION = {
  title: "5. Additional Customization Fees",
  note: "Added when a piece needs more than the one standard placement included in the apparel price.",
};

export const EXTRA_FEES = [
  { label: "Full back design", min: 8, max: 12 },
  { label: "Additional full front design", min: 8, max: 12 },
  { label: "Left chest design", min: 5, max: 10 },
  { label: "Right chest design", min: 5, max: 10 },
  { label: "Sleeve design (per sleeve)", min: 5, max: 10 },
  { label: "Personalized name", min: 5, max: 5 },
  { label: "Personalized number", min: 5, max: 5 },
  { label: "Name and number", min: 10, max: 10 },
  { label: "Oversized design", min: 5, max: 10 },
  { label: "Glitter or specialty vinyl", min: 5, max: 10 },
  { label: "Additional HTV color", min: 5, max: 5 },
  { label: "Custom design creation", min: 15, max: 35 },
  { label: "Rush order", min: 15, max: 25 },
];

export const TUMBLER_SECTION = {
  title: "6. Custom 20 oz Skinny Tumblers & Add-Ons",
  note: "These prices match the 20 oz skinny tumbler calculator on the intake form. Other sizes can be custom sourced.",
};

export const QUOTE_ONLY_NOTE = "Custom quote (confirmed by Shelby)";

export const SERVICE_SECTION = {
  title: "7. 3D Design, Laser Design & Vinyl Banners",
  note: "Custom quote (confirmed by Shelby). These pieces are not priced from a calculator.",
};

export const CUSTOM_SERVICES = [
  {
    title: "3D Design & Printing",
    detail: "Custom 3D-printed gifts, signage, personalized items, and prototypes",
  },
  {
    title: "Laser Design & Engraving",
    detail: "Laser-cut and engraved wood, acrylic, leatherette, tumblers, ornaments, and plaques",
  },
  {
    title: "Vinyl Banners (Small to Large)",
    detail: "Indoor & outdoor custom vinyl banners for events, schools, teams, and businesses",
  },
];

export function formatMoney(amount) {
  const rounded = Math.round(Number(amount) * 100) / 100;
  if (!Number.isFinite(rounded)) return "$0";
  if (Number.isInteger(rounded)) return `$${rounded}`;
  return `$${rounded.toFixed(2)}`;
}

export function formatRange(min, max) {
  if (min === max) return formatMoney(min);
  return `${formatMoney(min)}–${formatMoney(max)}`;
}

export function feeByLabel(label) {
  const fee = EXTRA_FEES.find((item) => item.label === label);
  if (!fee) throw new Error(`Unknown fee: ${label}`);
  return fee;
}

function finishPrice(value) {
  return TUMBLER_FINISHES.find((item) => item.value === value).price;
}

function stonePrice(value) {
  return TUMBLER_RHINESTONES.find((item) => item.value === value).price;
}

export function tumblerPriceRows() {
  return [
    { label: "Sublimation / Full Wrap / Vinyl base", amount: finishPrice("sublimation"), addon: false },
    { label: "Laser Engraved base", amount: finishPrice("laser"), addon: false },
    { label: "Accent rhinestones (rim, band, or name highlight)", amount: stonePrice("accent"), addon: true },
    { label: "Full rhinestone / bling coverage", amount: stonePrice("full"), addon: true },
    { label: "Custom name / monogram", amount: MONOGRAM_PRICE, addon: true },
  ];
}

export function formatTumblerPrice(row) {
  const money = formatMoney(row.amount);
  return row.addon ? `+${money}` : money;
}

export function quoteApparel(input = {}) {
  const category = input.category === undefined ? "adult" : input.category;
  if (category !== "adult" && category !== "youth") {
    return { ok: false, errors: { category: "Please choose adult or youth apparel." }, quote: null };
  }

  const errors = {};
  const method = input.method === undefined ? "dtf" : input.method;
  const methodItem = ADULT_METHODS.find((item) => item.value === method);
  if (!methodItem) errors.method = "Please choose a decoration method.";

  const list = category === "youth" ? YOUTH_GARMENTS : ADULT_GARMENTS;
  const garmentValue = input.garment === undefined ? list[0].value : input.garment;
  const garment = list.find((item) => item.value === garmentValue);
  if (!garment) errors.garment = "Please choose a garment.";

  let sizeItem = null;
  if (category === "adult") {
    const sizeValue = input.size === undefined ? ADULT_SIZES[0].value : input.size;
    sizeItem = ADULT_SIZES.find((item) => item.value === sizeValue) || null;
    if (!sizeItem) errors.size = "Please choose a size.";
  }

  const quantity = input.quantity === undefined ? 1 : input.quantity;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9999) {
    errors.quantity = "Please enter how many pieces you need.";
  }

  if (Object.keys(errors).length) return { ok: false, errors, quote: null };

  const baseRate =
    category === "youth"
      ? garment.prices[method]
      : garment.prices[method][ADULT_SIZES.findIndex((item) => item.value === sizeItem.value)];

  let perItemMin = baseRate;
  let perItemMax = baseRate;
  if (input.fullBack) {
    const fee = feeByLabel("Full back design");
    perItemMin += fee.min;
    perItemMax += fee.max;
  }
  if (input.personalizedName) {
    const fee = feeByLabel("Personalized name");
    perItemMin += fee.min;
    perItemMax += fee.max;
  }

  const extras = [];
  function addPerPiece(label, count = 1) {
    if (!count) return;
    const fee = feeByLabel(label);
    perItemMin += fee.min * count;
    perItemMax += fee.max * count;
    extras.push(count === 1 ? label : `${label} × ${count}`);
  }
  const sleeves = garment.value === "tank" ? 0 : Number(input.sleeves ?? 0);
  const extraHtvColors = method === "htv" ? Number(input.extraHtvColors ?? 0) : 0;
  if (!Number.isInteger(sleeves) || sleeves < 0 || sleeves > 2)
    errors.sleeves = "Choose 0, 1 or 2 sleeves.";
  if (!Number.isInteger(extraHtvColors) || extraHtvColors < 0 || extraHtvColors > 9)
    errors.extraHtvColors = "Choose 0–9 additional HTV colors.";
  if (Object.keys(errors).length) return { ok: false, errors, quote: null };
  if (input.fullFront) addPerPiece("Additional full front design");
  if (input.leftChest) addPerPiece("Left chest design");
  if (input.rightChest) addPerPiece("Right chest design");
  addPerPiece("Sleeve design (per sleeve)", sleeves);
  if (input.personalizedNumber) addPerPiece("Personalized number");
  if (input.oversized) addPerPiece("Oversized design");
  if (method === "htv" && input.specialtyVinyl) addPerPiece("Glitter or specialty vinyl");
  addPerPiece("Additional HTV color", extraHtvColors);

  let totalMin = perItemMin * quantity;
  let totalMax = perItemMax * quantity;
  if (input.customDesign) {
    const fee = feeByLabel("Custom design creation");
    totalMin += fee.min;
    totalMax += fee.max;
  }
  if (input.rush) {
    const fee = feeByLabel("Rush order");
    totalMin += fee.min;
    totalMax += fee.max;
  }

  const groupDiscount = quantity >= GROUP_QUANTITY;
  return {
    ok: true,
    errors: {},
    quote: {
      category,
      method,
      methodLabel: methodItem.label,
      garment: garment.value,
      garmentLabel: garment.label,
      size: sizeItem?.value || "",
      sizeLabel: sizeItem?.label || "",
      quantity,
      baseRate,
      extraAddOns: extras,
      perItemMin,
      perItemMax,
      totalMin,
      totalMax,
      baseLabel: formatMoney(baseRate),
      perItemLabel: formatRange(perItemMin, perItemMax),
      totalLabel: formatRange(totalMin, totalMax),
      groupDiscount,
      groupNote: groupDiscount ? GROUP_CALLOUT : "",
    },
  };
}
