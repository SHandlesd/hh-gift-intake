const form = document.querySelector("#quote");
const status = document.querySelector("#status");
const button = form.querySelector("button");
const logo = form.elements.inspiration;

logo.addEventListener("change", () => {
  const file = logo.files[0];
  logo.setCustomValidity(file && (file.size > 10 * 1024 * 1024 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type))
    ? "Choose one JPG, PNG or WebP up to 10 MB." : "");
  if (logo.validationMessage) logo.reportValidity();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity() || button.disabled) return;
  button.disabled = true;
  status.textContent = "Sending your request…";
  try {
    const body = new FormData(form);
    if (!logo.files.length) body.delete("inspiration");
    body.set("inspirationCount", String(logo.files.length));
    const response = await fetch(form.action, { method: "POST", body, headers: { Accept: "application/json" } });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      status.textContent = Object.values(result.errors || {}).join("\n") || result.error || "We couldn’t send your request. Please try again.";
    } else {
      form.reset();
      status.textContent = "Request received. Your reference is " + result.reference + ". Shelby will follow up to discuss pricing, timing, and options.";
    }
  } catch {
    status.textContent = "We couldn’t confirm your request went through. Check your connection and try again.";
  } finally {
    status.focus();
    button.disabled = false;
  }
});
