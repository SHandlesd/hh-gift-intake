# H & H Emporium & Designs — Custom gift intake

The year-round request form for custom orders: birthdays, weddings, anniversaries, housewarmings, thank-yous, corporate gifts, holidays, and anything in between. Prospects can choose tumblers, apparel, hats, totes, journals, laser engraving and 3D printing, vinyl banners, keepsakes, or something else. A tumbler calculator gives Millington / Memphis starter pricing — glitter, rhinestones, engraving, and a name — and labels it as an estimate until Shelby confirms the quote. They can also say whether artwork is ready and who is supplying the blank item. Inspiration photos, delivery, budget, and timing stay on the same form. A **Christmas Rush** option flags holiday rush orders. Shelby reviews everything on the studio desk.

Older saved requests keep working. Categories the form used to offer (`decor`, `baskets`, `ornaments`, and the earlier labels for tumblers, apparel, and engraving) still display on the studio desk.

The public form is `/`. No login is required. The form may be emailed as a link or placed in an iframe on [handhemporium.com](https://handhemporium.com). It does not send `X-Frame-Options` or a `frame-ancestors` restriction. When the form is opened on its own, the footer includes a link back to the shop. That link hides itself inside an iframe.

## Run

```bash
npm install
npm start
```

The app listens on `PORT` (default `3000`).

| Path | What it is |
| --- | --- |
| `/` | Public gift request form |
| `/price-list` | Public custom apparel and services price list |
| `/submissions` | Studio desk for reviewing inquiries and photos |
| `/api/submissions` | JSON list of inquiries |
| `/api/submissions/:reference` | One inquiry as JSON |
| `/uploads/:reference/:file` | An inspiration photo (`?download=1` to download) |

Submissions are stored in SQLite at `data/intake.sqlite`. Photos are stored in `data/uploads/<reference>/`. Set `DATA_DIR` to move both. Each inquiry keeps `christmasRush` in its JSON payload and in a `christmas_rush` column. Databases created before that column existed pick it up on startup.

Preferred contact is email or phone — not texting. The form shows the studio line, [844-979-7283](tel:8449797283), and [info@handhemporium.com](mailto:info@handhemporium.com).

Under “What we customize,” prospects choose **Browse the price list** (`/price-list`) or **Skip pricing — just send in my request for a quote** (the inquiry form). Products on the form are grouped into tabs (apparel, drinkware, journals and bookmarks, totes and keepsakes, and quote-only 3D, laser, and vinyl). A color swatch chart is used wherever a color is requested. Live estimates cover tumblers, apparel, socks, hats, totes, journals, and bookmarks, and are labeled as estimates until Shelby confirms the quote. 3D printing, laser engraving, and vinyl banners stay custom quote. Orders of 12 or more can ask for a group or team discount.

The price list is public, with no login. It lists adult DTF, sublimation, and HTV apparel, infant through youth sizes, add-on fees, 20 oz skinny tumbler prices that match the intake calculator, care instructions, and custom-quote work for 3D, laser, and vinyl banners.

Studio Desk (`/submissions`) includes **Discounts & Referrals**. A storewide promotional percent and per-customer codes are stored in the same SQLite file as inquiries (`DATA_DIR`). `REF15` (15% off) is created on startup if it is missing. Customers can enter a code on the form; the discount is saved with the inquiry and included in the webhook. The desk also has a copy-ready referral welcome email for [https://hh-gift-intake.onrender.com](https://hh-gift-intake.onrender.com).

## Webhook

If `WEBHOOK_URL` is set, each new inquiry is `POST`ed there as JSON **after** the form has already been saved. A slow or failed webhook does not block the prospect.

Optional `WEBHOOK_SECRET`:

- `Authorization` is `Bearer` plus the secret.
- `X-Webhook-Secret` is the secret itself, for simple filters.
- `X-HH-Signature` and `X-Hub-Signature-256` are `sha256=` plus the HMAC-SHA256 of the raw JSON body.

```json
{
  "event": "gift_inquiry.created",
  "sentAt": "2026-12-18T00:00:00.000Z",
  "inquiry": {
    "reference": "HH-2026-AB3K",
    "submittedAt": "2026-12-18T00:00:00.000Z",
    "christmasRush": false,
    "contact": {},
    "request": {},
    "delivery": {},
    "budget": {},
    "details": {},
    "tumbler": {
      "estimateOnly": true,
      "summary": "$70 each · $140 estimated total",
      "summaryText": "Custom tumbler estimate (estimate only — final quote confirmed by Shelby.)\n..."
    },
    "images": [{ "fileName": "idea.jpg", "url": "https://example.com/uploads/HH-2026-AB3K/a1b2c3d4.jpg", "downloadUrl": "https://example.com/uploads/HH-2026-AB3K/a1b2c3d4.jpg?download=1" }],
    "links": {}
  }
}
```

Set `PUBLIC_BASE_URL` to the public `https` origin so image links in the payload are absolute.

When the inquiry includes priced products, `inquiry.estimate` carries the line items, any promotional or referral discount, and the estimated total. `inquiry.products` holds the structured options (size, color, personalization). `inquiry.discount` repeats the applied promo and code. Older inquiries simply omit those fields.

## Embed

Paste this into an HTML section. Replace the origin with the live form URL. The script is optional; it lets the frame grow with the form. If the editor removes scripts, increase the iframe `min-height`.

```html
<iframe id="hh-gift-form" title="Custom gift request — H & H Emporium & Designs" src="https://YOUR-FORM-URL/" style="width:100%;border:0;min-height:960px;background:#f3eee4"></iframe>
```

The same snippet, with the resizer, is on `/submissions`.

The studio desk is not linked from the public form. Bookmark `/submissions` and don’t publish that address on the shop site — inquiries are visible to anyone with the link.
