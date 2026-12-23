import {
  BOOKMARK_STYLES,
  ESTIMATE_DISCLAIMER,
  HAT_STYLES,
  JOURNAL_SIZES,
  JOURNAL_TYPES,
  QUOTE_ONLY_NOTE,
  SOCK_SIZES,
  TOTE_STYLES,
  quoteBookmarks,
  quoteHats,
  quoteJournals,
  quoteSocks,
  quoteTotes,
} from "./estimates.js";
import { escapeHtml } from "./pages.js";
import { MEMORIAL_PRODUCTS } from "./catalog.js";
import { TUMBLER_DISCLAIMER, quoteTumbler } from "./tumbler.js";
import {
  ADULT_GARMENTS,
  ADULT_METHODS,
  ADULT_SIZES,
  CUSTOM_SERVICES,
  EXTRA_FEES,
  FEE_SECTION,
  GROUP_CALLOUT,
  SERVICE_SECTION,
  TUMBLER_SECTION,
  YOUTH_GARMENTS,
  YOUTH_SECTION,
  feeByLabel,
  formatMoney,
  formatRange,
  formatTumblerPrice,
  quoteApparel,
  tumblerPriceRows,
} from "./pricing.js";

const PHONE_DISPLAY = "844-979-7283";
const PHONE_TEL = "8449797283";
const EMAIL = "info@handhemporium.com";
const SITE = "https://handhemporium.com";
const SITE_LABEL = "handhemporium.com";
const NO_TEXTING = "Phone or Email only — no texting.";

function choice({ type, name, value, id, label, checked = false }) {
  const idAttr = id ? ` id="${escapeHtml(id)}"` : "";
  const checkedAttr = checked ? " checked" : "";
  return `<label class="choice">
        <input type="${type}" name="${escapeHtml(name)}" value="${escapeHtml(value)}"${idAttr}${checkedAttr}>
        <span><strong>${escapeHtml(label)}</strong></span>
      </label>`;
}

function options(items, selected) {
  return items
    .map(
      (item) =>
        `<option value="${escapeHtml(item.value)}"${item.value === selected ? " selected" : ""}>${escapeHtml(item.label)}</option>`,
    )
    .join("");
}

function priceTable(headers, rows) {
  const head = headers.map((header) => `<th scope="col">${escapeHtml(header)}</th>`).join("");
  const body = rows
    .map((row) => {
      const cells = row
        .map((cell, index) => (index === 0 ? `<th scope="row">${escapeHtml(cell)}</th>` : `<td>${escapeHtml(cell)}</td>`))
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");
  return `<div class="price-table-wrap"><table class="price-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function priceSection({ id, method, title, note, body }) {
  const data = method ? ` data-adult-method="${escapeHtml(method)}"` : "";
  return `<section class="price-section" id="${escapeHtml(id)}"${data} aria-labelledby="${escapeHtml(id)}-title">
      <h2 id="${escapeHtml(id)}-title">${escapeHtml(title)}</h2>
      <p>${escapeHtml(note)}</p>
      ${body}
    </section>`;
}

function adultSections() {
  const headers = ["Garment", ...ADULT_SIZES.map((size) => size.label)];
  return ADULT_METHODS.map((method) => {
    const rows = ADULT_GARMENTS.map((garment) => [
      garment.label,
      ...garment.prices[method.value].map((amount) => formatMoney(amount)),
    ]);
    return priceSection({
      id: `price-${method.value}`,
      method: method.value,
      title: method.title,
      note: method.note,
      body: priceTable(headers, rows),
    });
  }).join("");
}

function youthSection() {
  const headers = ["Garment", ...ADULT_METHODS.map((method) => method.label)];
  const rows = YOUTH_GARMENTS.map((garment) => [
    garment.label,
    ...ADULT_METHODS.map((method) => formatMoney(garment.prices[method.value])),
  ]);
  return priceSection({
    id: "price-youth",
    title: YOUTH_SECTION.title,
    note: YOUTH_SECTION.note,
    body: priceTable(headers, rows),
  });
}

function feesSection() {
  const rows = EXTRA_FEES.map((fee) => [fee.label, formatRange(fee.min, fee.max)]);
  return priceSection({
    id: "price-fees",
    title: FEE_SECTION.title,
    note: FEE_SECTION.note,
    body: priceTable(["Customization", "Fee"], rows),
  });
}

function tumblerSection() {
  const rows = tumblerPriceRows().map((row) => [row.label, formatTumblerPrice(row)]);
  return priceSection({
    id: "price-tumblers",
    title: TUMBLER_SECTION.title,
    note: TUMBLER_SECTION.note,
    body: priceTable(["Option", "Price"], rows),
  });
}

function servicesSection() {
  const cards = CUSTOM_SERVICES.map(
    (item) => `<li class="service-card">
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.detail)}</p>
        <span class="quote-pill">${escapeHtml(QUOTE_ONLY_NOTE)}</span>
      </li>`,
  ).join("");
  return priceSection({
    id: "price-services",
    title: SERVICE_SECTION.title,
    note: SERVICE_SECTION.note,
    body: `<ul class="service-list">${cards}</ul>`,
  });
}

function memorialSection() {
  const cards = MEMORIAL_PRODUCTS.map(item => `<li class="service-card">
      <h3>${escapeHtml(item.label)}</h3>
      <p>${escapeHtml(item.hint)}</p>
      <span class="quote-pill">${escapeHtml(QUOTE_ONLY_NOTE)}</span>
    </li>`).join("");
  return priceSection({
    id: "price-memorial",
    title: "Omega Everlasting · Personalized Memorial & Remembrance Gifts",
    note: "Because Love Lives On. Custom quotes reflect size, materials, design details, lighting options, personalization and quantity. Existing listed prices for standard apparel, tumblers and journals are available as guides; memorial customization is quoted individually.",
    body: `<ul class="service-list">${cards}</ul><p class="price-cta"><a class="button-primary" href="/#inquiry-form">Create a Personal Tribute</a></p>`,
  });
}

function addonLabel(name, feeLabel, suffix) {
  const fee = feeByLabel(feeLabel);
  return `${name} +${formatRange(fee.min, fee.max)}${suffix}`;
}

function quoteLink(id) {
  return `<p class="price-cta"><a class="button-primary" id="${id}" href="/#inquiry-form">Start a Custom Quote Request</a></p>`;
}

function contactBlock() {
  return `<p class="shop-contact">
        <a href="tel:${PHONE_TEL}">${PHONE_DISPLAY}</a>
        <a href="mailto:${EMAIL}">${EMAIL}</a>
        <a href="${SITE}">${SITE_LABEL}</a>
      </p>
      <p class="no-text">${escapeHtml(NO_TEXTING)}</p>`;
}

function calculator() {
  const initial = quoteApparel().quote;
  const categories = [
    choice({ type: "radio", name: "apparelCategory", value: "adult", id: "apparel-category-adult", label: "Adult", checked: true }),
    choice({ type: "radio", name: "apparelCategory", value: "youth", id: "apparel-category-youth", label: "Youth" }),
  ].join("");
  const methods = ADULT_METHODS.map((method) =>
    choice({
      type: "radio",
      name: "apparelMethod",
      value: method.value,
      id: `apparel-method-${method.value}`,
      label: method.label,
      checked: method.value === "dtf",
    }),
  ).join("");
  const addons = [
    choice({
      type: "checkbox",
      name: "fullBack",
      id: "addon-full-back",
      value: "yes",
      label: addonLabel("Full back", "Full back design", "/item"),
    }),
    choice({
      type: "checkbox",
      name: "personalizedName",
      id: "addon-name",
      value: "yes",
      label: addonLabel("Personalized name", "Personalized name", "/item"),
    }),
    choice({
      type: "checkbox",
      name: "customDesign",
      id: "addon-design",
      value: "yes",
      label: addonLabel("Custom design", "Custom design creation", ""),
    }),
    choice({
      type: "checkbox",
      name: "rush",
      id: "addon-rush",
      value: "yes",
      label: addonLabel("Rush", "Rush order", ""),
    }),
  ].join("");

  return `<section class="tumbler-calc" id="apparel-estimate" aria-labelledby="apparel-estimate-title">
      <div class="calc-head">
        <h2 id="apparel-estimate-title">Quick Apparel Estimate Calculator</h2>
        <p class="hint">Pick a category, method, garment, and quantity. ${escapeHtml(TUMBLER_DISCLAIMER)}</p>
      </div>
      <fieldset>
        <legend>Category</legend>
        <div class="choices pills">${categories}</div>
      </fieldset>
      <fieldset>
        <legend>Method</legend>
        <div class="choices pills">${methods}</div>
      </fieldset>
      <div class="pair">
        <div class="field">
          <label for="apparel-garment">Garment</label>
          <select class="price-select" id="apparel-garment">${options(ADULT_GARMENTS, "short_sleeve")}</select>
        </div>
        <div class="field" id="apparel-size-field">
          <label for="apparel-size">Size</label>
          <select class="price-select" id="apparel-size">${options(ADULT_SIZES, "sxl")}</select>
        </div>
      </div>
      <p class="hint" id="apparel-youth-note" hidden>Infant, toddler, and youth pieces use one price for each method.</p>
      <div class="field">
        <label for="apparel-quantity">Quantity</label>
        <input id="apparel-quantity" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1" aria-describedby="apparel-error">
        <p class="field-error" id="apparel-error" hidden></p>
      </div>
      <fieldset>
        <legend>Optional add-ons</legend>
        <div class="choices">${addons}</div>
        <p class="hint">Full back and a personalized name are added to each piece. Custom design and rush are added once to the order.</p>
      </fieldset>
      <div class="estimate-card estimate-stack" aria-live="polite">
        <p class="estimate-kicker">Base rate</p>
        <p class="estimate-rate" id="apparel-base">${escapeHtml(initial.baseLabel)}</p>
        <p class="estimate-kicker">Per item</p>
        <p class="estimate-each" id="apparel-each">${escapeHtml(initial.perItemLabel)}</p>
        <p class="estimate-kicker">Estimated total</p>
        <p class="estimate-total" id="apparel-total">${escapeHtml(initial.totalLabel)}</p>
        <p class="hint estimate-disclaimer">${escapeHtml(TUMBLER_DISCLAIMER)}</p>
        <p class="calc-note" id="apparel-group-note" hidden>${escapeHtml(GROUP_CALLOUT)}</p>
      </div>
    </section>`;
}

function miniSelect(id, name, items, selected) {
  return `<label for="${escapeHtml(id)}">${escapeHtml(name)}</label>
      <select class="price-select" id="${escapeHtml(id)}">${options(items, selected)}</select>`;
}

function miniTotal(id, amount) {
  return `<div class="estimate-card estimate-stack" aria-live="polite">
        <p class="estimate-kicker">Estimated total</p>
        <p class="estimate-total" id="${escapeHtml(id)}">${escapeHtml(formatMoney(amount))}</p>
        <p class="hint estimate-disclaimer">${escapeHtml(ESTIMATE_DISCLAIMER)}</p>
      </div>`;
}

function liveEstimates() {
  const socks = quoteSocks().product.totalPrice;
  const hats = quoteHats().product.totalPrice;
  const totes = quoteTotes().product.totalPrice;
  const journals = quoteJournals().product.totalPrice;
  const bookmarks = quoteBookmarks().product.totalPrice;
  const tumbler = quoteTumbler().quote.totalPrice;
  return `<section class="price-section price-section-roomy" id="price-live-estimates" aria-labelledby="price-live-title">
      <h2 id="price-live-title">Live product estimates</h2>
      <p>${escapeHtml(ESTIMATE_DISCLAIMER)} ${escapeHtml(GROUP_CALLOUT)}</p>
      <p>3D Design &amp; Printing, Laser Engraving, and Vinyl Banners &amp; Signs stay <strong>${escapeHtml(QUOTE_ONLY_NOTE)}</strong>. They are not included in these calculators.</p>
      <div class="live-grid">
        <div class="mini-estimate" id="est-socks">
          <h3>Custom Socks</h3>
          ${miniSelect("est-socks-size", "Size", SOCK_SIZES.map((item) => ({ value: item.value, label: `${item.label} — ${formatMoney(item.price)}` })), "adult")}
          <label class="choice"><input type="checkbox" id="est-socks-name" value="yes"><span><strong>Custom name / monogram</strong><small>+$3</small></span></label>
          <label for="est-socks-qty">Quantity</label>
          <input class="price-select" id="est-socks-qty" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1">
          ${miniTotal("est-socks-total", socks)}
        </div>
        <div class="mini-estimate" id="est-hats">
          <h3>Hats &amp; Headwear</h3>
          ${miniSelect("est-hats-style", "Style", HAT_STYLES.map((item) => ({ value: item.value, label: `${item.label} — ${formatMoney(item.price)}` })), "trucker")}
          <label class="choice"><input type="checkbox" id="est-hats-patch" value="yes"><span><strong>Leatherette / custom patch or extra placement</strong><small>+$5</small></span></label>
          <label for="est-hats-qty">Quantity</label>
          <input class="price-select" id="est-hats-qty" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1">
          ${miniTotal("est-hats-total", hats)}
        </div>
        <div class="mini-estimate" id="est-totes">
          <h3>Totes &amp; Bags</h3>
          ${miniSelect("est-totes-style", "Style", TOTE_STYLES.map((item) => ({ value: item.value, label: `${item.label} — ${formatMoney(item.price)}` })), "standard")}
          <label class="choice"><input type="checkbox" id="est-totes-name" value="yes"><span><strong>Name / monogram</strong><small>+$5</small></span></label>
          <label for="est-totes-qty">Quantity</label>
          <input class="price-select" id="est-totes-qty" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1">
          ${miniTotal("est-totes-total", totes)}
        </div>
        <div class="mini-estimate" id="est-journals">
          <h3>Journals</h3>
          ${miniSelect("est-journals-type", "Journal type", JOURNAL_TYPES.map((item) => ({ value: item.value, label: `${item.label} — ${formatMoney(item.price)}` })), "spiral")}
          ${miniSelect("est-journals-size", "Size", JOURNAL_SIZES, "medium")}
          <label class="choice"><input type="checkbox" id="est-journals-name" value="yes"><span><strong>Personalization / monogram</strong><small>+$5</small></span></label>
          <label for="est-journals-qty">Quantity</label>
          <input class="price-select" id="est-journals-qty" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1">
          ${miniTotal("est-journals-total", journals)}
        </div>
        <div class="mini-estimate" id="est-bookmarks">
          <h3>Bookmarks</h3>
          ${miniSelect("est-bookmarks-style", "Size", BOOKMARK_STYLES.map((item) => ({ value: item.value, label: `${item.label} — ${formatMoney(item.price)}` })), "standard")}
          <label class="choice"><input type="checkbox" id="est-bookmarks-name" value="yes"><span><strong>Name / monogram</strong><small>+$2</small></span></label>
          <label for="est-bookmarks-qty">Quantity</label>
          <input class="price-select" id="est-bookmarks-qty" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1">
          ${miniTotal("est-bookmarks-total", bookmarks)}
        </div>
        <div class="mini-estimate" id="est-tumblers">
          <h3>Custom Tumblers</h3>
          <label for="est-tumbler-size">Size</label>
          <select class="price-select" id="est-tumbler-size">
            <option value="skinny_20" selected>20 oz Skinny Tumbler</option>
            <option value="custom">Other size — custom sourced, quote upon request</option>
          </select>
          <p class="calc-note" id="est-tumbler-size-note" hidden>Other sizes are custom sourced. This total uses 20 oz starter pricing until Shelby confirms the quote.</p>
          <label for="est-tumbler-finish">Wrap / style</label>
          <select class="price-select" id="est-tumbler-finish">
            <option value="sublimation" selected>Sublimation / Full Wrap / Vinyl — $25</option>
            <option value="laser">Laser Engraved — $30</option>
          </select>
          <label class="choice"><input type="checkbox" id="est-tumbler-glitter" value="yes"><span><strong>Glitter finish</strong><small>+$15</small></span></label>
          <label for="est-tumbler-stones">Rhinestones</label>
          <select class="price-select" id="est-tumbler-stones">
            <option value="none" selected>None</option>
            <option value="accent">Accent rhinestones — +$20</option>
            <option value="full">Full rhinestones — +$55</option>
          </select>
          <label class="choice"><input type="checkbox" id="est-tumbler-name" value="yes"><span><strong>Custom name / monogram</strong><small>+$5</small></span></label>
          <label for="est-tumbler-qty">Quantity</label>
          <input class="price-select" id="est-tumbler-qty" type="number" inputmode="numeric" min="1" max="9999" step="1" value="1">
          ${miniTotal("est-tumblers-total", tumbler)}
        </div>
      </div>
    </section>`;
}

function careInstructions() {
  return `<section class="price-section price-section-roomy care-section" id="care-instructions" aria-labelledby="care-title">
      <h2 id="care-title">Care Instructions</h2>
      <p>A quick guide for the pieces H &amp; H makes. When in doubt, ask Shelby before the first wash.</p>
      <div class="care-grid">
        <article class="care-card">
          <h3>Custom Apparel &amp; Socks</h3>
          <ul>
            <li>Wash cold, inside out.</li>
            <li>Use a mild detergent.</li>
            <li>No bleach or fabric softener.</li>
            <li>Tumble dry low, or hang dry.</li>
            <li>Do not iron directly on the design.</li>
          </ul>
        </article>
        <article class="care-card">
          <h3>Custom Tumblers</h3>
          <ul>
            <li>Hand wash only.</li>
            <li>Do not soak.</li>
            <li>Not dishwasher or microwave safe.</li>
            <li>Avoid extreme heat — especially for glitter, epoxy, and rhinestone finishes.</li>
          </ul>
        </article>
        <article class="care-card">
          <h3>Totes, Hats, Journals &amp; Engraved/3D Items</h3>
          <ul>
            <li>Spot clean fabric and hats.</li>
            <li>Wipe engraved, acrylic, and 3D items with a soft damp cloth.</li>
            <li>Keep them away from prolonged high heat.</li>
          </ul>
        </article>
      </div>
    </section>`;
}

function filterBar() {
  const buttons = [
    `<button type="button" class="filter-btn is-selected" data-filter="all" aria-pressed="true">All</button>`,
    ...ADULT_METHODS.map(
      (method) =>
        `<button type="button" class="filter-btn" data-filter="${escapeHtml(method.value)}" aria-pressed="false">${escapeHtml(method.label)}</button>`,
    ),
  ].join("");
  return `<div class="filter-bar">
      <p id="adult-filter-label"><strong>Adult apparel</strong> — All, DTF, Sublimation, or HTV.</p>
      <div class="filter-row" id="adult-filter" role="group" aria-labelledby="adult-filter-label">${buttons}</div>
      <p class="sr-only" id="adult-filter-status" aria-live="polite">Showing all adult apparel methods.</p>
    </div>`;
}

export function renderPriceListPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#1b3a2e">
  <meta name="description" content="Custom Apparel &amp; Services Price List for H &amp; H Emporium &amp; Designs. Browse starting prices or start a quote request. Phone or email only.">
  <title>Custom Apparel &amp; Services Price List · H &amp; H Emporium &amp; Designs</title>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <script>
    (function () {
      try {
        if (window.self !== window.top) document.documentElement.classList.add("is-embedded");
      } catch (e) {
        document.documentElement.classList.add("is-embedded");
      }
    })();
  </script>
  <link rel="stylesheet" href="/styles.css">
</head>
<body class="page-prices">
  <a class="skip" href="#apparel-estimate">Skip to the estimate calculator</a>
  <header class="top">
    <div class="wrap top-inner">
      <a class="brand" href="/">
        <img class="logo" src="/hh-logo.png" alt="H &amp; H Emporium &amp; Designs">
      </a>
      <div class="shop-contact">
        <a href="tel:${PHONE_TEL}">${PHONE_DISPLAY}</a>
        <a href="mailto:${EMAIL}">${EMAIL}</a>
      </div>
    </div>
  </header>
  <main class="wrap">
    <div class="price-intro">
      <p class="eyebrow"><span class="diamond" aria-hidden="true"></span> Custom apparel &amp; services</p>
      <h1>Custom Apparel &amp; Services Price List</h1>
      <p class="lede">Starting prices for decorated apparel and 20 oz skinny tumblers, plus add-ons. Shelby confirms the final quote before anything is made.</p>
      ${contactBlock()}
      ${quoteLink("start-quote-top")}
    </div>
    <aside class="group-callout" id="group-callout">
      <p>${escapeHtml(GROUP_CALLOUT)}</p>
    </aside>
    ${calculator()}
    <noscript>
      <p class="banner">The method filter and the estimate calculator need JavaScript. Every price in the tables below is listed without it.</p>
    </noscript>
    ${filterBar()}
    ${adultSections()}
    ${youthSection()}
    ${feesSection()}
    ${tumblerSection()}
    ${memorialSection()}
    ${servicesSection()}
    ${liveEstimates()}
    ${careInstructions()}
    ${quoteLink("start-quote-bottom")}
  </main>
  <footer class="wrap site-foot">
    <p>H &amp; H Emporium &amp; Designs <span class="shop-contact foot-contact"><a href="tel:${PHONE_TEL}">${PHONE_DISPLAY}</a><a href="mailto:${EMAIL}">${EMAIL}</a><a href="${SITE}">${SITE_LABEL}</a></span><br><span class="no-text">${escapeHtml(NO_TEXTING)}</span></p>
    <a class="back-home" href="${SITE}">Back to handhemporium.com</a>
  </footer>
  <script type="module" src="/price-list.js"></script>
</body>
</html>`;
}
