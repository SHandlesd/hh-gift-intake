document.querySelectorAll("time[datetime]").forEach((node) => {
  if (!node.dateTime.includes("T")) return;
  const date = new Date(node.dateTime);
  if (Number.isNaN(date.getTime())) return;
  node.textContent = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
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
