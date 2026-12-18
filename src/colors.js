export const COLOR_SWATCHES = [
  { value: "black", label: "Black", hex: "#1c1c1c" },
  { value: "white", label: "White", hex: "#f7f4ef" },
  { value: "heather-gray", label: "Heather Gray", hex: "#9a9690" },
  { value: "navy", label: "Navy", hex: "#1e3354" },
  { value: "royal-blue", label: "Royal Blue", hex: "#2d5bd0" },
  { value: "baby-blue", label: "Baby Blue", hex: "#a9c7ea" },
  { value: "forest-green", label: "Forest Green", hex: "#1f4d38" },
  { value: "sage", label: "Sage", hex: "#9caf98" },
  { value: "red", label: "Red", hex: "#c23b3b" },
  { value: "burgundy", label: "Burgundy", hex: "#6e2433" },
  { value: "blush-pink", label: "Blush Pink", hex: "#f0c4c8" },
  { value: "hot-pink", label: "Hot Pink", hex: "#e34586" },
  { value: "purple", label: "Purple/Lavender", hex: "#8b6bb5" },
  { value: "gold", label: "Yellow/Gold", hex: "#e0b13a" },
  { value: "orange", label: "Orange", hex: "#e07a2f" },
  { value: "brown", label: "Brown/Tan", hex: "#8a6238" },
  { value: "cream", label: "Cream/Natural", hex: "#f3e6cf" },
  { value: "teal", label: "Teal/Mint", hex: "#3aa89a" },
];

const SWATCH_VALUES = new Set(COLOR_SWATCHES.map((swatch) => swatch.value));

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function swatchByValue(value) {
  return COLOR_SWATCHES.find((swatch) => swatch.value === value) || null;
}

export function isSwatchValue(value) {
  return SWATCH_VALUES.has(value);
}

export function renderSwatchField(prefix, legend, { disabled = false, customName, customId } = {}) {
  const off = disabled ? " disabled" : "";
  const customField = customName || `${prefix}ColorCustom`;
  const customInputId = customId || `${prefix}ColorCustom`;
  const chips = COLOR_SWATCHES.map(
    (swatch) => `<label class="swatch" title="${escapeHtml(swatch.label)}">
        <input type="radio" name="${escapeHtml(prefix)}Color" value="${escapeHtml(swatch.value)}" aria-label="${escapeHtml(swatch.label)}"${off}>
        <span class="swatch-chip" style="background:${escapeHtml(swatch.hex)}"></span>
        <span class="swatch-name">${escapeHtml(swatch.label)}</span>
      </label>`,
  ).join("\n");
  return `<fieldset class="swatch-field" id="field-${escapeHtml(prefix)}Color" data-field="${escapeHtml(prefix)}Color">
      <legend>${escapeHtml(legend)}</legend>
      <div class="swatch-grid" role="radiogroup" aria-label="${escapeHtml(legend)}">
        ${chips}
      </div>
      <label class="choice swatch-closest">
        <input type="checkbox" name="${escapeHtml(prefix)}ColorClosest" value="yes"${off}>
        <span><strong>Closest available</strong><small>The nearest color is fine if this one is out of stock.</small></span>
      </label>
      <div class="field">
        <label for="${escapeHtml(customInputId)}">Custom color</label>
        <input id="${escapeHtml(customInputId)}" name="${escapeHtml(customField)}" type="text" maxlength="80" placeholder="If yours isn’t shown" autocomplete="off"${off}>
      </div>
    </fieldset>`;
}
