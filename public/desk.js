document.querySelectorAll("time[datetime]").forEach((node) => {
  if (!node.dateTime.includes("T")) return;
  const date = new Date(node.dateTime);
  if (Number.isNaN(date.getTime())) return;
  node.textContent = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
});

function welcomeEmail(note) {
  const order = String(note || "").trim() || "your custom order";
  return [
    "Hi there,",
    "",
    `Shelby at H & H Emporium & Designs wanted you to have a referral welcome for ${order}.`,
    "",
    "Start your custom request on the intake form:",
    "https://hh-gift-intake.onrender.com",
    "",
    "Enter code REF15 for 15% off your estimate. Shelby confirms the final quote before anything is made.",
    "",
    "Phone or email only — no texting.",
    "844-979-7283",
    "info@handhemporium.com",
    "",
    "— H & H Emporium & Designs",
  ].join("\n");
}

const orderNote = document.getElementById("referral-order-note");
const referralEmail = document.getElementById("referral-email");
orderNote?.addEventListener("input", () => {
  if (referralEmail) referralEmail.value = welcomeEmail(orderNote.value);
});

async function postDesk(url, body, method = "POST") {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: method === "DELETE" ? undefined : JSON.stringify(body || {}),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) throw new Error(data?.error || "That didn’t save. Please try again.");
  return data;
}

function say(id, message) {
  const node = document.getElementById(id);
  if (node) node.textContent = message;
}

document.getElementById("promo-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button");
  button.disabled = true;
  try {
    await postDesk("/api/discounts/promo", {
      enabled: document.getElementById("promo-enabled").checked,
      percent: document.getElementById("promo-percent").value,
      label: document.getElementById("promo-label").value,
    });
    window.location.reload();
  } catch (error) {
    say("promo-save-status", error.message);
    button.disabled = false;
  }
});

document.getElementById("code-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button");
  button.disabled = true;
  try {
    await postDesk("/api/discounts/codes", {
      code: document.getElementById("new-code").value,
      percent: document.getElementById("new-percent").value,
      note: document.getElementById("new-note").value,
      active: document.getElementById("new-active").checked,
      singleUse: document.getElementById("new-single").checked,
    });
    window.location.reload();
  } catch (error) {
    say("code-save-status", error.message);
    button.disabled = false;
  }
});

document.getElementById("code-list")?.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-code-action]");
  if (!button) return;
  const code = button.dataset.code;
  const action = button.dataset.codeAction;
  if (action === "delete" && !window.confirm(`Delete ${code}?`)) return;
  button.disabled = true;
  try {
    if (action === "delete") await postDesk(`/api/discounts/codes/${encodeURIComponent(code)}`, null, "DELETE");
    else await postDesk(`/api/discounts/codes/${encodeURIComponent(code)}`, { active: action === "enable" });
    window.location.reload();
  } catch (error) {
    say("code-save-status", error.message);
    button.disabled = false;
  }
});

document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", async () => {
    const source = document.getElementById(button.getAttribute("data-copy"));
    const text = source?.value || source?.textContent || "";
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      source?.focus();
      source?.select?.();
      document.execCommand("copy");
    }
    const original = button.textContent;
    button.textContent = "Copied";
    window.setTimeout(() => {
      button.textContent = original;
    }, 1600);
  });
});
