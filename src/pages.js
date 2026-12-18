import { INTAKE_URL, referralWelcomeEmail } from "./discounts.js";
import { daysUntil } from "./present.js";

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function shell({ title, body, robots = true }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#1b3a2e">
  <title>${escapeHtml(title)}</title>
  ${robots ? '<meta name="robots" content="noindex">' : ""}
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/styles.css">
  <script>
    (function () {
      try {
        if (window.self !== window.top) document.documentElement.classList.add("is-embedded");
      } catch (e) {
        document.documentElement.classList.add("is-embedded");
      }
    })();
  </script>
</head>
<body class="page-desk">
  <header class="top">
    <div class="wrap top-inner">
      <div class="brand">
        <img class="logo" src="/hh-logo.png" alt="H &amp; H Emporium &amp; Designs">
        <span class="brand-sub">Studio desk</span>
      </div>
      <a class="text-link" href="/">View the public form</a>
    </div>
  </header>
  <main class="wrap desk">
    <nav class="desk-nav" aria-label="Studio desk">
      <a href="/submissions#discounts">Discounts &amp; Referrals</a>
      <a href="/submissions#inquiries">Gift inquiries</a>
    </nav>
    ${body}
  </main>
  <footer class="wrap site-foot">
    <p>H &amp; H Emporium &amp; Designs</p>
    <a class="back-home" href="https://handhemporium.com">Back to handhemporium.com</a>
  </footer>
  <script src="/desk.js" defer></script>
</body>
</html>`;
}

function formatBytes(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function excerpt(text, limit = 180) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  return `${clean.slice(0, limit - 1).trimEnd()}…`;
}

function fact(term, value, { wide = false, html = false } = {}) {
  if (!value) return "";
  return `<div class="${wide ? "wide" : ""}"><dt>${escapeHtml(term)}</dt><dd>${html ? value : escapeHtml(value)}</dd></div>`;
}

function addressLine(address) {
  if (!address) return "";
  const cityLine = [address.city, address.region, address.postalCode].filter(Boolean).join(", ");
  return [address.shipToName, address.line1, address.line2, cityLine].filter(Boolean).join("\n");
}

function mailLink(email) {
  return `<a href="mailto:${encodeURIComponent(email)}">${escapeHtml(email)}</a>`;
}

function telLink(phone) {
  const href = phone.replace(/[^\d+]/g, "");
  return `<a href="tel:${escapeHtml(href)}">${escapeHtml(phone)}</a>`;
}

function chips(inquiry) {
  const items = [];
  if (inquiry.christmasRush) items.push(`<span class="chip chip-rush">Christmas Rush</span>`);
  for (const label of inquiry.request.giftTypeLabels.slice(0, 3)) items.push(`<span class="chip">${escapeHtml(label)}</span>`);
  const extra = inquiry.request.giftTypeLabels.length - 3;
  if (extra > 0) items.push(`<span class="chip">+${extra} more</span>`);
  if (inquiry.budget.tierLabel) items.push(`<span class="chip">${escapeHtml(inquiry.budget.tierLabel)}</span>`);
  if (inquiry.delivery.methodLabel) items.push(`<span class="chip">${escapeHtml(inquiry.delivery.methodLabel)}</span>`);
  if (inquiry.details.quantityLabel) items.push(`<span class="chip">${escapeHtml(inquiry.details.quantityLabel)}</span>`);
  if (inquiry.tumbler?.totalLabel) {
    items.push(`<span class="chip">Tumbler est. ${escapeHtml(inquiry.tumbler.totalLabel)}</span>`);
  }
  if (inquiry.estimate?.totalLabel) {
    items.push(`<span class="chip">Estimate ${escapeHtml(inquiry.estimate.totalLabel)}</span>`);
  }
  if (inquiry.estimate?.referral?.code) {
    items.push(`<span class="chip">${escapeHtml(inquiry.estimate.referral.code)} ${inquiry.estimate.referral.percent}% off</span>`);
  }
  const soonDate = inquiry.delivery.receiveBy || inquiry.details.eventDate;
  const soonLabel = inquiry.delivery.receiveByLabel || inquiry.details.eventDateLabel;
  if (soonLabel) {
    const days = daysUntil(soonDate);
    const soon = days !== null && days <= 14;
    items.push(`<span class="chip${soon ? " chip-soon" : ""}">${escapeHtml(days !== null && days < 0 ? "Date passed" : "Needed by")} ${escapeHtml(soonLabel)}</span>`);
  }
  if (inquiry.notification?.status === "delivered") items.push(`<span class="chip chip-ok">Notification sent</span>`);
  if (inquiry.notification?.status === "failed") items.push(`<span class="chip chip-soon">Notification not delivered</span>`);
  return items.join("");
}

function stillLabel(mime) {
  const type = String(mime || "").toLowerCase();
  if (type.includes("heic")) return "HEIC";
  if (type.includes("heif")) return "HEIF";
  if (type.includes("tiff")) return "TIFF";
  return "";
}

function photoRow(inquiry) {
  if (!inquiry.images.length) return `<p class="fine-print">No inspiration photos</p>`;
  const shown = inquiry.images.slice(0, 6);
  const extra = inquiry.images.length - shown.length;
  const thumbs = shown
    .map((image) => {
      const label = stillLabel(image.mimeType);
      if (label || !String(image.mimeType || "").toLowerCase().startsWith("image/")) {
        return `<a class="file-pill" href="${escapeHtml(image.downloadUrl)}">${label || "FILE"}</a>`;
      }
      return `<a href="${escapeHtml(image.url)}" target="_blank" rel="noopener"><img src="${escapeHtml(image.url)}" alt="${escapeHtml(`Inspiration photo: ${image.fileName}`)}"></a>`;
    })
    .join("");
  return `<div class="photo-row">${thumbs}${extra ? `<span class="more-photos">+${extra}</span>` : ""}</div>`;
}

function embedSnippet(origin) {
  return `<iframe id="hh-gift-form" title="Custom gift request — H & H Emporium & Designs" src="${origin}/" style="width:100%;border:0;min-height:960px;background:#f3eee4"></iframe>
<script>
  window.addEventListener("message", function (event) {
    if (event.origin !== ${JSON.stringify(origin)}) return;
    var frame = document.getElementById("hh-gift-form");
    if (!frame || !event.data || event.data.source !== "hh-emporium-intake") return;
    if (event.data.type === "resize" && event.data.height) {
      frame.style.height = Math.max(640, event.data.height) + "px";
    }
  });
</script>`;
}

function sharePanel(origin, open) {
  return `<details class="share" ${open ? "open" : ""}>
    <summary>Email the link, or embed it on handhemporium.com</summary>
    <div class="share-body">
      <p>Send the direct link by email. The form can also sit inside an HTML section on <a href="https://handhemporium.com">handhemporium.com</a>. It is allowed to be framed. The “Back to handhemporium.com” link shows when someone opens the form on its own, and hides when the form is inside an iframe.</p>
      <label for="form-link">Shareable link</label>
      <div class="copy-row">
        <input id="form-link" readonly value="${escapeHtml(`${origin}/`)}">
        <button type="button" class="button-ghost" data-copy="form-link">Copy link</button>
      </div>
      <label for="embed-code">Iframe for a GoDaddy HTML section</label>
      <textarea id="embed-code" class="snippet" readonly rows="8">${escapeHtml(embedSnippet(origin))}</textarea>
      <button type="button" class="button-ghost" data-copy="embed-code">Copy embed code</button>
      <p class="fine-print">If the page builder keeps the script, the frame grows to fit the form. If the bottom is cut off, raise the iframe’s min-height. This desk is only for you — it is not linked from the public form. Bookmark it, and don’t post it on the shop site.</p>
    </div>
  </details>`;
}

function moneyFact(term, label) {
  return label ? fact(term, label) : "";
}

function discountsSection(discounts) {
  const promo = discounts?.promo || { enabled: false, percent: 0, label: "" };
  const codes = Array.isArray(discounts?.codes) ? discounts.codes : [];
  const email = referralWelcomeEmail();
  const codeItems = codes.length
    ? codes
        .map((code) => {
          const state = code.active ? "Active" : "Off";
          const use = code.singleUse ? "Single-use" : "Reusable";
          const action = code.active ? "disable" : "enable";
          const actionLabel = code.active ? "Disable" : "Enable";
          return `<li class="code-row">
            <div>
              <strong>${escapeHtml(code.code)}</strong>
              <span>${escapeHtml(String(code.percent))}% off</span>
              <span>${escapeHtml(state)} · ${escapeHtml(use)} · Used ${escapeHtml(String(code.usageCount))}</span>
              ${code.note ? `<p>${escapeHtml(code.note)}</p>` : ""}
            </div>
            <div class="code-actions">
              <button type="button" class="button-ghost" data-code-action="${action}" data-code="${escapeHtml(code.code)}">${actionLabel}</button>
              <button type="button" class="button-ghost" data-code-action="delete" data-code="${escapeHtml(code.code)}">Delete</button>
            </div>
          </li>`;
        })
        .join("")
    : `<li class="fine-print">No referral codes yet. REF15 is added automatically the next time the studio starts if it is missing.</li>`;

  return `<section class="discount-card" id="discounts" aria-labelledby="discounts-title">
      <p class="eyebrow"><span class="diamond" aria-hidden="true"></span> Studio desk</p>
      <h2 id="discounts-title">Discounts &amp; Referrals</h2>
      <p>Turn on a storewide promotional discount, or manage per-customer referral codes. Both apply to live estimates on the intake form and are saved with the request.</p>
      <form id="promo-form" class="discount-form">
        <h3>Promotional discount</h3>
        <label class="choice">
          <input type="checkbox" id="promo-enabled" name="enabled"${promo.enabled ? " checked" : ""}>
          <span><strong>Enable storewide promotional discount</strong><small>Shows a banner on the intake form and takes the percent off estimates.</small></span>
        </label>
        <div class="pair">
          <div class="field">
            <label for="promo-percent">Percent off</label>
            <input class="price-select" id="promo-percent" name="percent" type="number" inputmode="numeric" min="1" max="100" step="1" value="${promo.percent ? escapeHtml(String(promo.percent)) : ""}">
          </div>
          <div class="field">
            <label for="promo-label">Promo label <span class="optional">optional</span></label>
            <input id="promo-label" name="label" type="text" maxlength="80" value="${escapeHtml(promo.label)}" placeholder="Holiday Special">
          </div>
        </div>
        <button class="button-primary" type="submit">Save promotional discount</button>
        <p class="hint" id="promo-save-status" role="status"></p>
      </form>
      <div class="discount-codes">
        <h3>Per-customer referral codes</h3>
        <ul class="code-list" id="code-list">${codeItems}</ul>
        <form id="code-form" class="discount-form">
          <div class="pair">
            <div class="field">
              <label for="new-code">Code</label>
              <input id="new-code" name="code" type="text" maxlength="20" autocapitalize="characters" autocomplete="off" placeholder="REF15" required>
            </div>
            <div class="field">
              <label for="new-percent">Percent off</label>
              <input class="price-select" id="new-percent" name="percent" type="number" inputmode="numeric" min="1" max="100" step="1" required>
            </div>
          </div>
          <div class="field">
            <label for="new-note">Customer or referrer note <span class="optional">optional</span></label>
            <input id="new-note" name="note" type="text" maxlength="200" placeholder="Referred by a friend">
          </div>
          <label class="choice">
            <input type="checkbox" id="new-active" name="active" checked>
            <span><strong>Active</strong></span>
          </label>
          <label class="choice">
            <input type="checkbox" id="new-single" name="singleUse">
            <span><strong>Single-use</strong><small>Stops working after one saved request.</small></span>
          </label>
          <button class="button-primary" type="submit">Add referral code</button>
          <p class="hint" id="code-save-status" role="status"></p>
        </form>
      </div>
      <div class="referral-email">
        <h3>Referral welcome email</h3>
        <p>Copy this note for ${escapeHtml(REF_CODE_BLURB)}. The intake form link is ${escapeHtml(INTAKE_URL)}. Change the order line if this referral is for something other than a custom hoodie and socks.</p>
        <div class="field">
          <label for="referral-order-note">Order note</label>
          <input id="referral-order-note" type="text" maxlength="160" value="your custom hoodie and socks">
        </div>
        <label for="referral-email">Email</label>
        <textarea id="referral-email" rows="14">${escapeHtml(email)}</textarea>
        <button type="button" class="button-ghost" data-copy="referral-email">Copy referral email</button>
      </div>
    </section>`;
}

const REF_CODE_BLURB = "REF15 (15% off)";

export function renderListPage(inquiries, origin, discounts) {
  const countLabel = inquiries.length === 1 ? "1 request" : `${inquiries.length} requests`;
  const cards = inquiries.length
    ? inquiries
        .map((inquiry) => {
          const contactBits = [
            mailLink(inquiry.contact.email),
            inquiry.contact.phone ? telLink(inquiry.contact.phone) : "",
            escapeHtml(inquiry.contact.preferredMethodLabel),
          ].filter(Boolean);
          return `<article class="inquiry">
            <div class="inquiry-top">
              <p class="ref">${escapeHtml(inquiry.reference)}</p>
              <time datetime="${escapeHtml(inquiry.submittedAt)}">${escapeHtml(inquiry.submittedAt)}</time>
            </div>
            <h2><a href="/submissions/${escapeHtml(inquiry.reference)}">${escapeHtml(inquiry.contact.name)}</a></h2>
            <p class="contact-line">${contactBits.join(" · ")}</p>
            <div class="chips">${chips(inquiry)}</div>
            <p class="excerpt">${escapeHtml(excerpt(inquiry.request.description))}</p>
            ${photoRow(inquiry)}
            <p class="open-line"><a class="text-link" href="/submissions/${escapeHtml(inquiry.reference)}">Open request</a></p>
          </article>`;
        })
        .join("")
    : `<div class="empty">
        <h2>The bench is clear.</h2>
        <p>When someone sends the form, the request will land here — the words, the budget, the deadline, and the inspiration photos.</p>
      </div>`;

  return shell({
    title: "Gift inquiries · H & H Emporium & Designs",
    body: `${discountsSection(discounts)}
      <div class="desk-head" id="inquiries">
        <div>
          <p class="eyebrow"><span class="diamond" aria-hidden="true"></span> Custom gift orders</p>
          <h1>Gift inquiries</h1>
          <p class="lede">Everything prospects send, including inspiration photos you can open or download. Christmas Rush orders are badged so holiday timing is easy to see.</p>
        </div>
        <p class="count">${escapeHtml(countLabel)}</p>
      </div>
      ${sharePanel(origin, inquiries.length === 0)}
      <div class="inquiry-list">${cards}</div>`,
  });
}

function tumblerSection(inquiry) {
  const tumbler = inquiry.tumbler;
  if (!tumbler) return "";
  const addOns = tumbler.addOns.length ? tumbler.addOns.join(", ") : "None";
  const finish = tumbler.finishLabel
    ? `${tumbler.finishLabel} ($${tumbler.finishPrice})`
    : "";
  const notes = [tumbler.disclaimer, tumbler.market, tumbler.sizeNote, tumbler.groupNote, tumbler.craftNote]
    .filter(Boolean)
    .join("\n\n");
  return `<h2>Tumbler estimate</h2>
        <dl class="facts">
          ${fact("Size", tumbler.sizeLabel)}
          ${fact("Finish", finish)}
          ${fact("Add-ons", addOns, { wide: true })}
          ${fact("Quantity", tumbler.quantity ? String(tumbler.quantity) : "")}
          ${fact("Per tumbler", tumbler.unitLabel)}
          ${fact("Estimated total", tumbler.totalLabel)}
          ${fact("Color", [tumbler.colorLabel, tumbler.colorCustom, tumbler.colorClosest ? "Closest available" : ""].filter(Boolean).join(" · "))}
          ${fact("Note", notes, { wide: true })}
        </dl>`;
}

function estimateSection(inquiry) {
  const estimate = inquiry.estimate;
  if (!estimate) return "";
  const lines = (estimate.lines || [])
    .map(
      (line) =>
        `<li><strong>${escapeHtml(line.label)}</strong> — ${escapeHtml(line.summary || "")} <span>${escapeHtml(line.totalLabel || "")}</span></li>`,
    )
    .join("");
  const quotes = (estimate.quoteOnly || [])
    .map((line) => `<li><strong>${escapeHtml(line.label)}</strong> — ${escapeHtml(line.note || "Custom quote (confirmed by Shelby)")}</li>`)
    .join("");
  const referral = estimate.referral
    ? `${estimate.referral.code} · ${estimate.referral.percent}% off · −${estimate.referral.amountLabel}${estimate.referral.note ? ` · ${estimate.referral.note}` : ""}`
    : "";
  const promo = estimate.promo
    ? `${estimate.promo.label} · ${estimate.promo.percent}% off · −${estimate.promo.amountLabel}`
    : "";
  return `<h2>Running estimate</h2>
        <p class="hint">${escapeHtml(estimate.disclaimer || "")}</p>
        ${lines ? `<ul class="estimate-lines">${lines}</ul>` : ""}
        ${quotes ? `<ul class="estimate-lines">${quotes}</ul>` : ""}
        <dl class="facts">
          ${moneyFact("Subtotal", estimate.subtotalLabel)}
          ${moneyFact("Promotional discount", promo)}
          ${moneyFact("Referral code", referral)}
          ${moneyFact("Estimated total", estimate.totalLabel)}
          ${fact("Group / team", estimate.groupNote, { wide: true })}
        </dl>`;
}

function gallery(inquiry) {
  if (!inquiry.images.length) return `<p class="fine-print">No inspiration photos were attached.</p>`;
  return `<div class="gallery">${inquiry.images
    .map((image) => {
      const label = stillLabel(image.mimeType);
      const visual = label
        ? `<div class="file-badge">${label}</div>`
        : `<a href="${escapeHtml(image.url)}" target="_blank" rel="noopener"><img src="${escapeHtml(image.url)}" alt="${escapeHtml(`Inspiration photo: ${image.fileName}`)}"></a>`;
      return `<figure>${visual}<figcaption><span>${escapeHtml(image.fileName)}</span><span>${formatBytes(image.size)}</span><a href="${escapeHtml(image.downloadUrl)}">Download</a></figcaption></figure>`;
    })
    .join("")}</div>`;
}

export function renderDetailPage(inquiry) {
  const theme = [inquiry.details.themeLabel, inquiry.details.themeOther].filter(Boolean).join(" — ");
  const gifts = inquiry.request.giftTypeLabels.join(", ");
  const other = inquiry.request.giftTypeOther ? ` (${inquiry.request.giftTypeOther})` : "";
  const notification =
    inquiry.notification?.status === "delivered"
      ? "Notification sent"
      : inquiry.notification?.status === "failed"
        ? `Notification not delivered. ${inquiry.notification.error || ""}`.trim()
        : "";

  return shell({
    title: `${inquiry.reference} · ${inquiry.contact.name}`,
    body: `<p class="crumb"><a class="text-link" href="/submissions">All requests</a></p>
      <div class="desk-head">
        <div>
          <p class="ref">${escapeHtml(inquiry.reference)}</p>
          ${inquiry.christmasRush ? `<p class="badge-row"><span class="chip chip-rush">Christmas Rush</span></p>` : ""}
          <h1>${escapeHtml(inquiry.contact.name)}</h1>
          <p class="lede"><time datetime="${escapeHtml(inquiry.submittedAt)}">${escapeHtml(inquiry.submittedAt)}</time></p>
        </div>
      </div>
      <section class="sheet detail-sheet">
        <h2>Contact</h2>
        <dl class="facts">
          ${fact("Email", mailLink(inquiry.contact.email), { html: true })}
          ${fact("Phone", inquiry.contact.phone ? telLink(inquiry.contact.phone) : "", { html: true })}
          ${fact("Preferred reply", inquiry.contact.preferredMethodLabel)}
          ${fact("Notification", notification)}
        </dl>
        <h2>The gift</h2>
        <dl class="facts">
          ${fact("Christmas Rush", inquiry.christmasRush ? "Yes — holiday rush order" : "No")}
          ${fact("Looking for", `${gifts}${other}`, { wide: true })}
          ${fact("Recipient & occasion", inquiry.request.recipientNotes, { wide: true })}
          ${fact("Personalization", inquiry.request.personalization, { wide: true })}
          ${fact("Description", inquiry.request.description, { wide: true })}
          ${fact("Design", inquiry.details.designReadinessLabel)}
          ${fact("Blank item", inquiry.details.itemSourceLabel)}
          ${fact("Apparel notes", inquiry.details.apparelNotes, { wide: true })}
          ${fact("Hat notes", inquiry.details.hatNotes, { wide: true })}
          ${fact("Banner notes", inquiry.details.bannerNotes, { wide: true })}
        </dl>
        ${tumblerSection(inquiry)}
        ${estimateSection(inquiry)}
        <h2>Inspiration photos</h2>
        ${gallery(inquiry)}
        <h2>Delivery</h2>
        <dl class="facts">
          ${fact("Method", inquiry.delivery.methodLabel)}
          ${fact("Wrapping", inquiry.delivery.wrappingLabel)}
          ${fact("Receive by", inquiry.delivery.receiveByLabel)}
          ${fact("Address", addressLine(inquiry.delivery.address), { wide: true })}
        </dl>
        <h2>Budget</h2>
        <dl class="facts">
          ${fact("Range", inquiry.budget.tierLabel)}
          ${fact("Applies to", inquiry.budget.scopeLabel)}
          ${fact("Note", inquiry.budget.note, { wide: true })}
        </dl>
        <h2>Details</h2>
        <dl class="facts">
          ${fact("Quantity", inquiry.details.quantityLabel)}
          ${fact("Colors", inquiry.details.colors)}
          ${fact("Style", theme)}
          ${fact("Event date", inquiry.details.eventDateLabel)}
          ${fact("Anything else", inquiry.details.anythingElse, { wide: true })}
        </dl>
      </section>`,
  });
}

export function renderNotFound() {
  return shell({
    title: "Not found · H & H Emporium & Designs",
    body: `<div class="empty">
      <h1>That page isn’t on the bench.</h1>
      <p><a class="text-link" href="/">Return to the gift form</a></p>
    </div>`,
  });
}
