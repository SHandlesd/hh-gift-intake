import {
  quoteBookmarks,
  quoteHats,
  quoteJournals,
  quoteSocks,
  quoteTotes,
} from "/modules/estimates.js";
import { ADULT_GARMENTS, GROUP_CALLOUT, YOUTH_GARMENTS, quoteApparel } from "/modules/pricing.js";
import { quoteTumbler } from "/modules/tumbler.js";

const calc = document.getElementById("apparel-estimate");
const filter = document.getElementById("adult-filter");

function category() {
  return document.querySelector('input[name="apparelCategory"]:checked')?.value || "adult";
}

function method() {
  return document.querySelector('input[name="apparelMethod"]:checked')?.value || "dtf";
}

function syncGarments() {
  const currentCategory = category();
  const select = document.getElementById("apparel-garment");
  const items = currentCategory === "youth" ? YOUTH_GARMENTS : ADULT_GARMENTS;
  const current = select.value;
  select.replaceChildren();
  for (const item of items) {
    const option = document.createElement("option");
    option.value = item.value;
    option.textContent = item.label;
    select.append(option);
  }
  if (items.some((item) => item.value === current)) select.value = current;
  document.getElementById("apparel-size-field").hidden = currentCategory !== "adult";
  document.getElementById("apparel-youth-note").hidden = currentCategory === "adult";
}

function showQuote() {
  const raw = document.getElementById("apparel-quantity").value.trim();
  const quantity = raw === "" ? Number.NaN : Number(raw);
  const result = quoteApparel({
    category: category(),
    method: method(),
    garment: document.getElementById("apparel-garment").value,
    size: document.getElementById("apparel-size").value,
    quantity,
    fullBack: document.getElementById("addon-full-back").checked,
    personalizedName: document.getElementById("addon-name").checked,
    customDesign: document.getElementById("addon-design").checked,
    rush: document.getElementById("addon-rush").checked,
  });
  const error = document.getElementById("apparel-error");
  const base = document.getElementById("apparel-base");
  const each = document.getElementById("apparel-each");
  const total = document.getElementById("apparel-total");
  const group = document.getElementById("apparel-group-note");
  if (!result.ok) {
    error.hidden = false;
    error.textContent = result.errors.quantity || Object.values(result.errors)[0];
    base.textContent = "—";
    each.textContent = "—";
    total.textContent = "—";
    group.hidden = true;
    return;
  }
  error.hidden = true;
  error.textContent = "";
  base.textContent = result.quote.baseLabel;
  each.textContent = result.quote.perItemLabel;
  total.textContent = result.quote.totalLabel;
  group.hidden = !result.quote.groupDiscount;
  if (!group.hidden) group.textContent = result.quote.groupNote || GROUP_CALLOUT;
}

calc.addEventListener("change", (event) => {
  if (event.target.name === "apparelCategory") syncGarments();
  showQuote();
});

calc.addEventListener("input", (event) => {
  if (event.target.id === "apparel-quantity") showQuote();
});

filter.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-filter]");
  if (!button || !filter.contains(button)) return;
  const value = button.dataset.filter;
  for (const item of filter.querySelectorAll("button[data-filter]")) {
    const on = item === button;
    item.setAttribute("aria-pressed", on ? "true" : "false");
    item.classList.toggle("is-selected", on);
  }
  for (const section of document.querySelectorAll("[data-adult-method]")) {
    section.hidden = value !== "all" && section.dataset.adultMethod !== value;
  }
  const status = document.getElementById("adult-filter-status");
  const label = button.textContent.trim();
  status.textContent = value === "all" ? "Showing all adult apparel methods." : `Showing ${label} adult apparel.`;
});

function bindQuantityEstimate(rootId, totalId, read) {
  const root = document.getElementById(rootId);
  const total = document.getElementById(totalId);
  if (!root || !total) return;
  const render = () => {
    const result = read();
    total.textContent = result.ok ? result.line.totalLabel : "—";
  };
  root.addEventListener("change", render);
  root.addEventListener("input", render);
  render();
}

function quantityValue(id) {
  const raw = document.getElementById(id)?.value.trim() ?? "";
  if (!/^\d{1,4}$/.test(raw)) return Number.NaN;
  return Number(raw);
}

bindQuantityEstimate("est-socks", "est-socks-total", () =>
  quoteSocks({
    size: document.getElementById("est-socks-size").value,
    personalization: document.getElementById("est-socks-name").checked,
    quantity: quantityValue("est-socks-qty"),
  }),
);
bindQuantityEstimate("est-hats", "est-hats-total", () =>
  quoteHats({
    style: document.getElementById("est-hats-style").value,
    patch: document.getElementById("est-hats-patch").checked,
    quantity: quantityValue("est-hats-qty"),
  }),
);
bindQuantityEstimate("est-totes", "est-totes-total", () =>
  quoteTotes({
    style: document.getElementById("est-totes-style").value,
    personalization: document.getElementById("est-totes-name").checked,
    quantity: quantityValue("est-totes-qty"),
  }),
);
bindQuantityEstimate("est-journals", "est-journals-total", () =>
  quoteJournals({
    type: document.getElementById("est-journals-type").value,
    size: document.getElementById("est-journals-size").value,
    personalization: document.getElementById("est-journals-name").checked,
    quantity: quantityValue("est-journals-qty"),
  }),
);
bindQuantityEstimate("est-bookmarks", "est-bookmarks-total", () =>
  quoteBookmarks({
    style: document.getElementById("est-bookmarks-style").value,
    personalization: document.getElementById("est-bookmarks-name").checked,
    quantity: quantityValue("est-bookmarks-qty"),
  }),
);

const tumblerEstimate = document.getElementById("est-tumblers");
if (tumblerEstimate) {
  const renderTumbler = () => {
    const result = quoteTumbler({
      size: document.getElementById("est-tumbler-size").value,
      finish: document.getElementById("est-tumbler-finish").value,
      glitter: document.getElementById("est-tumbler-glitter").checked,
      rhinestones: document.getElementById("est-tumbler-stones").value,
      monogram: document.getElementById("est-tumbler-name").checked,
      quantity: quantityValue("est-tumbler-qty"),
    });
    const total = document.getElementById("est-tumblers-total");
    const note = document.getElementById("est-tumbler-size-note");
    if (!result.ok) {
      total.textContent = "—";
      return;
    }
    total.textContent = result.quote.totalLabel;
    if (note) note.hidden = !result.quote.customSize;
  };
  tumblerEstimate.addEventListener("change", renderTumbler);
  tumblerEstimate.addEventListener("input", renderTumbler);
  renderTumbler();
}

syncGarments();
showQuote();
document.documentElement.dataset.priceList = "ready";
