import { ADULT_GARMENTS, GROUP_CALLOUT, YOUTH_GARMENTS, quoteApparel } from "/modules/pricing.js";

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

syncGarments();
showQuote();
document.documentElement.dataset.priceList = "ready";
