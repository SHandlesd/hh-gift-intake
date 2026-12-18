import crypto from "node:crypto";
import { setWebhookStatus } from "./db.js";

export function dispatchWebhook(db, inquiry) {
  const url = process.env.WEBHOOK_URL?.trim();
  if (!url) return;

  const payload = {
    event: "gift_inquiry.created",
    sentAt: new Date().toISOString(),
    inquiry,
  };
  const body = JSON.stringify(payload);
  const headers = {
    "Content-Type": "application/json",
    "User-Agent": "HH-Emporium-Intake/1.0",
    "X-HH-Event": "gift_inquiry.created",
  };
  const secret = process.env.WEBHOOK_SECRET;
  if (secret) {
    const signature = crypto.createHmac("sha256", secret).update(body).digest("hex");
    headers["X-HH-Signature"] = `sha256=${signature}`;
    headers["X-Hub-Signature-256"] = `sha256=${signature}`;
    headers["X-Webhook-Secret"] = secret;
    headers.Authorization = `Bearer ${secret}`;
  }

  setImmediate(() => {
    fetch(url, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(10000),
    })
      .then((response) => {
        if (response.ok) {
          setWebhookStatus(db, inquiry.reference, "delivered", null);
          return;
        }
        setWebhookStatus(db, inquiry.reference, "failed", `Receiver responded ${response.status}`);
      })
      .catch((error) => {
        const reason = error?.name === "TimeoutError" ? "The webhook timed out" : "Could not reach the webhook URL";
        setWebhookStatus(db, inquiry.reference, "failed", reason);
        console.error(JSON.stringify({ event: "webhook.failed", reference: inquiry.reference, reason }));
      });
  });
}
