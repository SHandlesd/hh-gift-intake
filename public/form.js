const PAGE_TITLE = "Custom Gift Intake · H & H Emporium & Designs";
const MAX_FILES = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const TYPE_BY_EXT = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  jpe: "image/jpeg",
  jfif: "image/jpeg",
  pjp: "image/jpeg",
  pjpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
  avif: "image/avif",
  bmp: "image/bmp",
  dib: "image/bmp",
  tif: "image/tiff",
  tiff: "image/tiff",
};
const EXT_BY_TYPE = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/pjpeg": ".jpg",
  "image/png": ".png",
  "image/x-png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/heic": ".heic",
  "image/heif": ".heif",
  "image/heic-sequence": ".heic",
  "image/heif-sequence": ".heif",
  "image/avif": ".avif",
  "image/bmp": ".bmp",
  "image/x-ms-bmp": ".bmp",
  "image/x-bmp": ".bmp",
  "image/tiff": ".tif",
  "image/tif": ".tif",
  "image/x-tiff": ".tif",
};
const PREVIEWABLE = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/bmp"]);
const PHOTO_RULE = "needs to be a JPG, PNG, WebP, GIF, HEIC, AVIF, BMP, or TIFF photo.";

const form = document.getElementById("inquiry-form");
const drop = document.getElementById("field-inspiration");
const fileInput = document.getElementById("inspiration");
const thumbs = document.getElementById("thumbs");
const photoCount = document.getElementById("photo-count");
const layout = document.getElementById("layout");
const pathChoice = document.getElementById("path-choice");
const thanks = document.getElementById("thanks");
const state = { files: [], failures: [] };
let tumblerManual = false;
let preparingPhotos = 0;
let photoSerial = 0;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function reportFrameHeight() {
  if (window.parent === window) return;
  const height = Math.ceil(document.documentElement.scrollHeight);
  window.parent.postMessage({ source: "hh-emporium-intake", type: "resize", height }, "*");
}

function setShown(element, shown) {
  if (!element) return;
  element.hidden = !shown;
  element.querySelectorAll("input, textarea, select").forEach((control) => {
    control.disabled = !shown;
  });
}

function checkedValues(name) {
  return [...document.querySelectorAll(`input[name="${name}"]:checked`)].map((input) => input.value);
}

function fieldValue(id) {
  const element = document.getElementById(id);
  if (!element || element.disabled) return "";
  return element.value.trim();
}

function selectedPrice(name, fallback) {
  const input = document.querySelector(`#tumbler-calc input[name="${name}"]:checked`);
  const price = Number(input?.dataset.price);
  return Number.isFinite(price) ? price : fallback;
}

function addonPrice(name) {
  const input = document.querySelector(`#tumbler-calc input[name="${name}"]`);
  if (!input?.checked) return 0;
  const price = Number(input.dataset.price);
  return Number.isFinite(price) ? price : 0;
}

function setNote(id, shown) {
  const element = document.getElementById(id);
  if (element) element.hidden = !shown;
}

function updateTumblerQuote() {
  const calc = document.getElementById("tumbler-calc");
  if (!calc) return;
  const unit =
    selectedPrice("tumblerFinish", 25) +
    addonPrice("tumblerGlitter") +
    selectedPrice("tumblerRhinestones", 0) +
    addonPrice("tumblerMonogram");
  const raw = document.getElementById("tumblerQuantity")?.value.trim() ?? "";
  const quantity = /^\d{1,4}$/.test(raw) ? Number(raw) : 0;
  const valid = quantity >= 1 && quantity <= 9999;
  const each = document.getElementById("tumbler-each");
  const total = document.getElementById("tumbler-total");
  if (each) each.textContent = valid ? `$${unit} each` : "Enter a quantity to see the estimate";
  if (total) total.textContent = valid ? `$${unit * quantity}` : "—";
  const size = document.querySelector('#tumbler-calc input[name="tumblerSize"]:checked')?.value || "";
  const stones = document.querySelector('#tumbler-calc input[name="tumblerRhinestones"]:checked')?.value || "none";
  const glitter = Boolean(document.querySelector('#tumbler-calc input[name="tumblerGlitter"]')?.checked);
  setNote("tumbler-size-note", size === "custom");
  setNote("tumbler-group-note", valid && quantity >= 12);
  setNote("tumbler-craft-note", glitter || stones !== "none");
}

function syncTumbler(gifts) {
  const calc = document.getElementById("tumbler-calc");
  const toggle = document.getElementById("tumbler-toggle");
  const selected = gifts.includes("tumblers");
  const open = selected || tumblerManual;
  setShown(calc, open);
  if (!toggle) return;
  toggle.hidden = selected;
  toggle.setAttribute("aria-expanded", open ? "true" : "false");
  toggle.textContent = tumblerManual ? "Hide tumbler estimate" : "Estimate a custom tumbler";
}

function syncConditional() {
  const delivery = document.querySelector('input[name="deliveryMethod"]:checked')?.value || "";
  const needsAddress = delivery === "local_delivery" || delivery === "shipping";
  setShown(document.getElementById("address-fields"), needsAddress);
  const addressHint = document.getElementById("address-hint");
  addressHint.textContent =
    delivery === "shipping"
      ? "The address you’d like the package sent to."
      : "A nearby address Shelby can bring it to. She’ll confirm she can reach you.";
  document.getElementById("pickup-note").hidden = delivery !== "pickup";

  const gifts = checkedValues("giftTypes");
  setShown(document.getElementById("other-gift"), gifts.includes("other"));
  syncTumbler(gifts);
  setShown(document.getElementById("apparel-notes"), gifts.includes("apparel"));
  setShown(document.getElementById("hat-notes"), gifts.includes("hats"));
  setShown(document.getElementById("banner-notes"), gifts.includes("vinyl"));
  updateTumblerQuote();
  setShown(
    document.getElementById("theme-other"),
    document.querySelector('input[name="theme"]:checked')?.value === "custom",
  );
  setShown(
    document.getElementById("exact-quantity"),
    document.querySelector('input[name="quantityMode"]:checked')?.value === "exact",
  );

  const method = document.querySelector('input[name="contactMethod"]:checked')?.value;
  document.getElementById("phone-note").textContent =
    method === "phone"
      ? "Required for a phone call."
      : "Helpful if you have it. Required only if you prefer a phone call.";
  reportFrameHeight();
}

function clearFieldError(key) {
  const error = document.getElementById(`${key}-error`);
  if (error) {
    error.hidden = true;
    error.textContent = "";
  }
  const target = document.getElementById(key) || document.querySelector(`[data-field="${key}"]`);
  target?.removeAttribute("aria-invalid");
}

function clearErrors() {
  document.querySelectorAll(".field-error").forEach((node) => {
    node.hidden = true;
    node.textContent = "";
  });
  document.querySelectorAll("[aria-invalid]").forEach((node) => node.removeAttribute("aria-invalid"));
  const summary = document.getElementById("error-summary");
  summary.hidden = true;
  summary.replaceChildren();
  const banner = document.getElementById("form-banner");
  banner.hidden = true;
  banner.textContent = "";
}

function showErrors(errors) {
  const keys = Object.keys(errors);
  if (keys.some((key) => key.startsWith("tumbler"))) {
    tumblerManual = true;
    syncConditional();
  }
  const summary = document.getElementById("error-summary");
  summary.hidden = false;
  summary.replaceChildren();
  const lead = document.createElement("p");
  lead.textContent = "Please check a few things before sending.";
  const list = document.createElement("ul");
  for (const key of keys) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = `#${document.getElementById(key) ? key : `field-${key}`}`;
    link.textContent = errors[key];
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const target = document.getElementById(key) || document.getElementById(`field-${key}`);
      target?.focus();
      target?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    });
    item.append(link);
    list.append(item);
    const error = document.getElementById(`${key}-error`);
    if (error) {
      error.hidden = false;
      error.textContent = errors[key];
    }
    const target = document.getElementById(key) || document.querySelector(`[data-field="${key}"]`);
    target?.setAttribute("aria-invalid", "true");
  }
  summary.append(lead, list);
  const first = document.getElementById(keys[0]) || document.getElementById(`field-${keys[0]}`);
  first?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  if (first && first.focus) first.focus({ preventScroll: true });
  reportFrameHeight();
}

function setBanner(message) {
  const banner = document.getElementById("form-banner");
  banner.hidden = false;
  banner.textContent = message;
  banner.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
}

function fileLabel(file) {
  return safeBase(file?.name) || "This photo";
}

function safeBase(name) {
  const trimmed = String(name || "")
    .replace(/\u0000/g, "")
    .trim();
  const base = trimmed.split(/[/\\]/).filter(Boolean).pop() || "";
  if (!base || base === "." || base === "..") return "";
  return base.slice(0, 120);
}

function extensionOf(name) {
  const match = /\.([a-z0-9]+)$/i.exec(safeBase(name));
  return match ? match[1].toLowerCase() : "";
}

function canonicalType(type) {
  const ext = EXT_BY_TYPE[String(type || "").toLowerCase()];
  if (!ext) return "";
  return TYPE_BY_EXT[ext.slice(1)] || "";
}

function sniffMime(bytes) {
  if (!bytes || bytes.length < 12) return "";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  const ascii = (start, end) => String.fromCharCode(...bytes.slice(start, end));
  const gif = ascii(0, 6);
  if (gif === "GIF87a" || gif === "GIF89a") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return "image/bmp";
  const tiff = ascii(0, 4);
  if (tiff === "II*\u0000" || tiff === "MM\u0000*") return "image/tiff";
  if (ascii(4, 8) === "ftyp") {
    const box = ascii(8, Math.min(bytes.length, 80)).toLowerCase();
    if (box.includes("avif") || box.includes("avis")) return "image/avif";
    if (box.includes("heic") || box.includes("heix") || box.includes("hevc") || box.includes("heim")) return "image/heic";
    if (box.includes("heif") || box.includes("mif1") || box.includes("msf1")) return "image/heif";
  }
  return "";
}

function uploadName(file) {
  const base = safeBase(file?.name);
  if (base) return base;
  return `photo${EXT_BY_TYPE[String(file?.type || "").toLowerCase()] || ".jpg"}`;
}

function badgeLabel(file) {
  const type = String(file?.type || "").toLowerCase();
  const ext = extensionOf(file?.name);
  if (type.includes("tiff") || ext === "tif" || ext === "tiff") return "TIFF";
  if (type.includes("heif") || ext === "heif") return "HEIF";
  return "HEIC";
}

function previewable(file) {
  return PREVIEWABLE.has(String(file?.type || "").toLowerCase());
}

async function inspectFile(file) {
  const label = fileLabel(file);
  if (!file || !file.size) return { error: `${label} is empty. Please choose a different photo.` };
  if (file.size > MAX_BYTES) return { error: `${label} is over 10 MB. Please choose a smaller photo.` };
  const header = new Uint8Array(await file.slice(0, 80).arrayBuffer());
  const sniffed = sniffMime(header);
  const type = String(file.type || "").toLowerCase();
  const generic = !type || type === "application/octet-stream" || type === "binary/octet-stream" || type === "application/binary";
  const fromType = canonicalType(type);
  const fromExt = TYPE_BY_EXT[extensionOf(file.name)] || "";
  const nonImage = Boolean(type) && !generic && !type.startsWith("image/");
  if (nonImage && !sniffed) return { error: `${label} ${PHOTO_RULE}` };
  const mime = sniffed || fromType || (generic ? fromExt : "");
  if (!mime) return { error: `${label} ${PHOTO_RULE}` };
  const bytes = await file.arrayBuffer();
  const stable = new File([bytes], uploadName({ name: file.name, type: mime }), {
    type: mime,
    lastModified: Number.isFinite(file.lastModified) ? file.lastModified : Date.now(),
  });
  const original = safeBase(file.name);
  return {
    key: original ? `${original}:${file.size}:${file.lastModified}` : `blank:${photoSerial += 1}:${file.size}`,
    file: stable,
    url: previewable(stable) ? URL.createObjectURL(stable) : "",
  };
}

function renderThumbs() {
  thumbs.replaceChildren();
  for (const item of state.files) {
    const figure = document.createElement("figure");
    figure.className = "thumb";
    if (item.url) {
      const image = document.createElement("img");
      image.src = item.url;
      image.alt = "";
      figure.append(image);
    } else {
      const badge = document.createElement("div");
      badge.className = "thumb-file";
      const kind = document.createElement("strong");
      kind.textContent = badgeLabel(item.file);
      const name = document.createElement("span");
      name.textContent = item.file.name;
      badge.append(kind, name);
      figure.append(badge);
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "thumb-remove";
    remove.setAttribute("aria-label", `Remove ${item.file.name}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      if (item.url) URL.revokeObjectURL(item.url);
      state.files = state.files.filter((entry) => entry !== item);
      renderThumbs();
      showPhotoFailures();
    });
    figure.append(remove);
    thumbs.append(figure);
  }
  if (!state.files.length) photoCount.textContent = "No photos attached yet.";
  else if (state.files.length === 1) photoCount.textContent = "1 of 10 photos attached.";
  else photoCount.textContent = `${state.files.length} of 10 photos attached.`;
  reportFrameHeight();
}

function showPhotoFailures() {
  const error = document.getElementById("inspiration-error");
  const dismiss = document.getElementById("inspiration-dismiss");
  if (!state.failures.length) {
    clearFieldError("inspiration");
    if (dismiss) dismiss.hidden = true;
    return;
  }
  const message = state.failures.length === 1 ? state.failures[0] : `${state.failures[0]} ${state.failures.length} photos need attention.`;
  if (error) {
    error.hidden = false;
    error.textContent = message;
  }
  drop.setAttribute("aria-invalid", "true");
  if (dismiss) dismiss.hidden = false;
  reportFrameHeight();
}

async function addFiles(list) {
  const incoming = [...list];
  preparingPhotos += 1;
  const failures = [];
  const prepared = [];
  try {
    for (const file of incoming) {
      if (state.files.length + prepared.length >= MAX_FILES) {
        failures.push("You can attach up to 10 inspiration photos.");
        break;
      }
      let item;
      try {
        item = await inspectFile(file);
      } catch {
        failures.push(`${fileLabel(file)} couldn't be read. Please choose it again.`);
        continue;
      }
      if (item.error) {
        failures.push(item.error);
        continue;
      }
      if (state.files.some((entry) => entry.key === item.key) || prepared.some((entry) => entry.key === item.key)) continue;
      prepared.push(item);
    }
  } finally {
    preparingPhotos -= 1;
  }
  for (const item of prepared) state.files.push(item);
  state.failures = failures;
  renderThumbs();
  showPhotoFailures();
}

let dragDepth = 0;
["dragenter", "dragover"].forEach((type) => {
  drop.addEventListener(type, (event) => {
    event.preventDefault();
    if (type === "dragenter") dragDepth += 1;
    drop.classList.add("is-over");
  });
});
drop.addEventListener("dragleave", (event) => {
  event.preventDefault();
  dragDepth -= 1;
  if (dragDepth <= 0) {
    dragDepth = 0;
    drop.classList.remove("is-over");
  }
});
function filesFromTransfer(dataTransfer) {
  const collected = [];
  const items = dataTransfer?.items;
  if (items && items.length) {
    for (const item of items) {
      if (item.kind !== "file") continue;
      const file = item.getAsFile();
      if (file) collected.push(file);
    }
  }
  if (collected.length) return collected;
  return [...(dataTransfer?.files || [])];
}

drop.addEventListener("drop", (event) => {
  event.preventDefault();
  dragDepth = 0;
  drop.classList.remove("is-over");
  addFiles(filesFromTransfer(event.dataTransfer));
});
fileInput.addEventListener("change", () => {
  const picked = [...(fileInput.files || [])];
  addFiles(picked).finally(() => {
    fileInput.value = "";
  });
});
document.getElementById("inspiration-dismiss").addEventListener("click", () => {
  state.failures = [];
  showPhotoFailures();
});

function looksLikeEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validateLocal() {
  const errors = {};
  const name = fieldValue("name").replace(/\s+/g, " ");
  if (name.length < 2 || !/\p{L}/u.test(name)) errors.name = "Please add your name.";
  const email = fieldValue("email");
  if (!email) errors.email = "Please add your email so Shelby can reply.";
  else if (!looksLikeEmail(email)) errors.email = "That email doesn't look quite right.";

  const method = document.querySelector('input[name="contactMethod"]:checked')?.value || "";
  if (!method) errors.contactMethod = "Please choose how you would like Shelby to reply.";
  const phone = fieldValue("phone");
  const digits = phone.replace(/\D/g, "");
  if (method === "phone" && !phone) {
    errors.phone = "Please add a phone number for a call.";
  } else if (phone && (digits.length < 7 || digits.length > 15)) {
    errors.phone = "Please check that phone number.";
  }

  const gifts = checkedValues("giftTypes");
  if (!gifts.length) errors.giftTypes = "Please choose at least one kind of gift.";
  if (gifts.includes("other") && fieldValue("giftTypeOther").length < 2) {
    errors.giftTypeOther = "Tell us what else you have in mind.";
  }
  if (fieldValue("description").length < 8) {
    errors.description = "Share a few words about what you would like made.";
  }

  const delivery = document.querySelector('input[name="deliveryMethod"]:checked')?.value || "";
  if (!delivery) errors.deliveryMethod = "Please choose local pickup, local delivery, or shipping.";
  if (delivery === "local_delivery" || delivery === "shipping") {
    if (fieldValue("address1").length < 4) errors.address1 = "Please add the street address.";
    if (fieldValue("city").length < 2) errors.city = "Please add the city.";
    if (fieldValue("region").length < 2) errors.region = "Please add the state.";
    if (!/^[A-Za-z0-9][A-Za-z0-9 -]{2,12}$/.test(fieldValue("postalCode"))) {
      errors.postalCode = "Please add a postal code.";
    }
  }
  if (!document.querySelector('input[name="wrapping"]:checked')) {
    errors.wrapping = "Please tell us if you would like gift wrapping.";
  }
  if (!document.querySelector('input[name="budgetTier"]:checked')) errors.budgetTier = "Please choose a budget range.";
  if (!document.querySelector('input[name="budgetScope"]:checked')) {
    errors.budgetScope = "Please say whether that budget is per gift or for the whole order.";
  }
  const quantity = document.querySelector('input[name="quantityMode"]:checked')?.value || "";
  if (!quantity) errors.quantityMode = "Please tell us how many you need.";
  if (quantity === "exact") {
    const count = Number(fieldValue("quantityExact"));
    if (!Number.isInteger(count) || count < 1 || count > 9999) errors.quantityExact = "Please enter how many you need.";
  }
  if (document.querySelector('input[name="theme"]:checked')?.value === "custom" && fieldValue("themeOther").length < 2) {
    errors.themeOther = "Tell us a little about the style you want.";
  }
  const calc = document.getElementById("tumbler-calc");
  if (calc && !calc.hidden) {
    const count = Number(fieldValue("tumblerQuantity"));
    if (!Number.isInteger(count) || count < 1 || count > 9999) {
      errors.tumblerQuantity = "Please enter how many tumblers you need.";
    }
  }
  if (state.failures.length) errors.inspiration = state.failures[0];
  return errors;
}

function addFact(list, term, value) {
  if (!value) return;
  const wrap = document.createElement("div");
  const dt = document.createElement("dt");
  dt.textContent = term;
  const dd = document.createElement("dd");
  dd.textContent = value;
  wrap.append(dt, dd);
  list.append(wrap);
}

function showThanks(data) {
  layout.hidden = true;
  if (pathChoice) pathChoice.hidden = true;
  thanks.hidden = false;
  document.getElementById("ref-code").textContent = data.reference;
  const list = document.getElementById("thanks-facts");
  list.replaceChildren();
  const inquiry = data.inquiry;
  if (inquiry) {
    const gifts = inquiry.request.giftTypeLabels.join(", ");
    addFact(list, "Name", inquiry.contact.name);
    addFact(list, "Reply by", inquiry.contact.preferredMethodLabel);
    if (inquiry.christmasRush) addFact(list, "Timing", "Christmas Rush");
    addFact(list, "Gift", gifts);
    addFact(list, "Delivery", inquiry.delivery.methodLabel);
    addFact(list, "Budget", `${inquiry.budget.tierLabel} · ${inquiry.budget.scopeLabel}`);
    addFact(list, "Needed by", inquiry.delivery.receiveByLabel);
    addFact(list, "Design", inquiry.details?.designReadinessLabel);
    addFact(list, "Blank item", inquiry.details?.itemSourceLabel);
    addFact(list, "Apparel", inquiry.details?.apparelNotes);
    addFact(list, "Hats", inquiry.details?.hatNotes);
    addFact(list, "Banner", inquiry.details?.bannerNotes);
    if (inquiry.images.length) addFact(list, "Photos", `${inquiry.images.length} attached`);
  }
  const tumblerBox = document.getElementById("thanks-tumbler");
  tumblerBox.replaceChildren();
  if (inquiry?.tumbler) {
    tumblerBox.hidden = false;
    const title = document.createElement("h3");
    title.textContent = "Custom tumbler estimate";
    const total = document.createElement("p");
    total.className = "estimate-total";
    total.textContent = inquiry.tumbler.summary;
    const note = document.createElement("p");
    note.className = "hint";
    note.textContent = [
      inquiry.tumbler.disclaimer,
      inquiry.tumbler.sizeNote,
      inquiry.tumbler.groupNote,
      inquiry.tumbler.craftNote,
    ]
      .filter(Boolean)
      .join(" ");
    tumblerBox.append(title, total, note);
  } else {
    tumblerBox.hidden = true;
  }
  const warning = document.getElementById("thanks-warning");
  const saved = inquiry?.images?.length ?? 0;
  if (state.files.length !== saved) {
    warning.hidden = false;
    warning.textContent = saved
      ? `Only ${saved} of ${state.files.length} photos were saved. Please resend the missing photo and mention reference ${data.reference}.`
      : `Your photos were not saved with this request. Please resend them and mention reference ${data.reference}.`;
  } else {
    warning.hidden = true;
    warning.textContent = "";
  }
  document.title = "Request received · H & H Emporium & Designs";
  const heading = document.getElementById("thanks-title");
  heading.focus();
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  reportFrameHeight();
}

form.addEventListener("change", (event) => {
  if (event.target === fileInput || event.target.name === "inspiration") return;
  const name = event.target.name || "";
  if (
    ["deliveryMethod", "giftTypes", "theme", "quantityMode", "contactMethod"].includes(name) ||
    name.startsWith("tumbler")
  ) {
    syncConditional();
  }
  if (name) clearFieldError(name === "giftTypes" ? "giftTypes" : name);
});

document.getElementById("tumbler-toggle")?.addEventListener("click", () => {
  if (checkedValues("giftTypes").includes("tumblers")) return;
  tumblerManual = !tumblerManual;
  syncConditional();
  if (tumblerManual) {
    document.getElementById("tumbler-calc")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
  }
});

document.getElementById("tumblerQuantity")?.addEventListener("input", () => {
  updateTumblerQuote();
  clearFieldError("tumblerQuantity");
  reportFrameHeight();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const errors = validateLocal();
  if (Object.keys(errors).length) {
    showErrors(errors);
    return;
  }
  if (preparingPhotos) {
    setBanner("Still adding your photos. Please try sending again in a moment.");
    return;
  }
  clearErrors();
  const button = document.getElementById("submit-btn");
  const label = button.querySelector(".btn-label");
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  label.textContent = "Sending your request…";
  try {
    const body = new FormData(form);
    body.delete("inspiration");
    body.delete("inspirationCount");
    for (const item of state.files) body.append("inspiration", item.file, uploadName(item.file));
    body.append("inspirationCount", String(state.files.length));
    const response = await fetch("/api/submissions", { method: "POST", body, headers: { Accept: "application/json" } });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.ok) {
      if (data?.errors) showErrors(data.errors);
      else setBanner(data?.error || "We couldn't send that just now. Please try again.");
      return;
    }
    showThanks(data);
  } catch {
    setBanner("We couldn't send that just now. Please check your connection and try again. Your photos are still attached.");
  } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    label.textContent = "Send my request";
  }
});

document.getElementById("another").addEventListener("click", () => {
  tumblerManual = false;
  form.reset();
  for (const item of state.files) {
    if (item.url) URL.revokeObjectURL(item.url);
  }
  state.files = [];
  state.failures = [];
  renderThumbs();
  clearErrors();
  showPhotoFailures();
  syncConditional();
  thanks.hidden = true;
  if (pathChoice) pathChoice.hidden = false;
  layout.hidden = false;
  document.title = PAGE_TITLE;
  document.getElementById("name").focus();
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  reportFrameHeight();
});

function watchDate(inputId, hintId) {
  const input = document.getElementById(inputId);
  const hint = document.getElementById(hintId);
  const original = hint.textContent;
  input.addEventListener("change", () => {
    if (!input.value) {
      hint.textContent = original;
      return;
    }
    const [year, month, day] = input.value.split("-").map(Number);
    const chosen = new Date(year, month - 1, day).getTime();
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    hint.textContent =
      chosen < today
        ? "That date has already passed. You can still send this — Shelby will tell you what is possible."
        : original;
  });
}

const sections = [...document.querySelectorAll(".block")];
const stepLinks = new Map(
  [...document.querySelectorAll(".steps a")].map((link) => [link.getAttribute("href").slice(1), link]),
);
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      for (const link of stepLinks.values()) link.classList.remove("is-current");
      stepLinks.get(visible.target.id)?.classList.add("is-current");
    },
    { rootMargin: "-20% 0px -55% 0px", threshold: [0.2, 0.5] },
  );
  for (const section of sections) observer.observe(section);
}
stepLinks.get("contact")?.classList.add("is-current");

function focusInquiryForm() {
  const target = document.getElementById("inquiry-form");
  if (!target || target.closest("[hidden]")) return;
  target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  if (document.activeElement !== target) target.focus({ preventScroll: true });
}

for (const link of document.querySelectorAll('a[href="#inquiry-form"]')) {
  link.addEventListener("click", () => {
    window.requestAnimationFrame(() => focusInquiryForm());
  });
}

if (location.hash === "#inquiry-form") {
  window.addEventListener("load", () => focusInquiryForm());
}

syncConditional();
renderThumbs();
watchDate("receiveBy", "receiveBy-hint");
watchDate("eventDate", "eventDate-hint");

if ("ResizeObserver" in window) new ResizeObserver(() => reportFrameHeight()).observe(document.body);
window.addEventListener("load", () => {
  reportFrameHeight();
  window.setTimeout(reportFrameHeight, 250);
  window.setTimeout(reportFrameHeight, 1000);
});
