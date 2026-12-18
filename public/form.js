const PAGE_TITLE = "Custom Gift Intake · H & H Emporium & Designs";
const MAX_FILES = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const EXT = /\.(jpe?g|png|webp|gif|heic|heif)$/i;

const form = document.getElementById("request");
const drop = document.getElementById("field-inspiration");
const fileInput = document.getElementById("inspiration");
const thumbs = document.getElementById("thumbs");
const photoCount = document.getElementById("photo-count");
const layout = document.getElementById("layout");
const thanks = document.getElementById("thanks");
const state = { files: [] };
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

  setShown(document.getElementById("other-gift"), checkedValues("giftTypes").includes("other"));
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

function allowedFile(file) {
  const type = (file.type || "").toLowerCase();
  if (["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"].includes(type)) {
    return true;
  }
  return EXT.test(file.name);
}

function previewable(file) {
  const type = (file.type || "").toLowerCase();
  return ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(type) || /\.(jpe?g|png|webp|gif)$/i.test(file.name);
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
      kind.textContent = "HEIC";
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
      clearFieldError("inspiration");
    });
    figure.append(remove);
    thumbs.append(figure);
  }
  if (!state.files.length) photoCount.textContent = "No photos attached yet.";
  else if (state.files.length === 1) photoCount.textContent = "1 of 10 photos attached.";
  else photoCount.textContent = `${state.files.length} of 10 photos attached.`;
  reportFrameHeight();
}

function addFiles(list) {
  const messages = [];
  for (const file of list) {
    if (state.files.length >= MAX_FILES) {
      messages.push("You can attach up to 10 inspiration photos.");
      break;
    }
    if (!allowedFile(file)) {
      messages.push(`${file.name} needs to be a JPG, PNG, WebP, GIF, or HEIC photo.`);
      continue;
    }
    if (!file.size) {
      messages.push(`${file.name} is empty.`);
      continue;
    }
    if (file.size > MAX_BYTES) {
      messages.push(`${file.name} is over 10 MB.`);
      continue;
    }
    const key = `${file.name}:${file.size}:${file.lastModified}`;
    if (state.files.some((item) => item.key === key)) continue;
    state.files.push({
      key,
      file,
      url: previewable(file) ? URL.createObjectURL(file) : "",
    });
  }
  renderThumbs();
  if (messages.length) {
    const error = document.getElementById("inspiration-error");
    error.hidden = false;
    error.textContent = messages[0];
    drop.setAttribute("aria-invalid", "true");
  } else {
    clearFieldError("inspiration");
  }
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
drop.addEventListener("drop", (event) => {
  event.preventDefault();
  dragDepth = 0;
  drop.classList.remove("is-over");
  addFiles(event.dataTransfer?.files || []);
});
fileInput.addEventListener("change", () => {
  addFiles(fileInput.files || []);
  fileInput.value = "";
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
    if (inquiry.images.length) addFact(list, "Photos", `${inquiry.images.length} attached`);
  }
  document.title = "Request received · H & H Emporium & Designs";
  const heading = document.getElementById("thanks-title");
  heading.focus();
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  reportFrameHeight();
}

form.addEventListener("change", (event) => {
  if (["deliveryMethod", "giftTypes", "theme", "quantityMode", "contactMethod"].includes(event.target.name)) {
    syncConditional();
  }
  if (event.target.name) clearFieldError(event.target.name === "giftTypes" ? "giftTypes" : event.target.name);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const errors = validateLocal();
  if (Object.keys(errors).length) {
    showErrors(errors);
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
    for (const item of state.files) body.append("inspiration", item.file, item.file.name);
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
  form.reset();
  for (const item of state.files) {
    if (item.url) URL.revokeObjectURL(item.url);
  }
  state.files = [];
  renderThumbs();
  clearErrors();
  syncConditional();
  thanks.hidden = true;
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
