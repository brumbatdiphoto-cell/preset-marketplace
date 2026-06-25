# Presetly — a Lightroom preset marketplace

A full-stack starter app where photographers can create an account, upload
Lightroom presets for sale, and buy presets from other sellers using Stripe
Checkout.

## Stack

- **Server:** Node.js + Express
- **Views:** EJS templates (server-rendered, no build step)
- **Database:** SQLite via `better-sqlite3` (single file, no setup required)
- **Auth:** Sessions (`express-session`) + `bcryptjs` password hashing
- **File uploads:** `multer` (preview images + the actual preset files)
- **Payments:** Stripe Checkout

## Project structure

```
preset-marketplace/
  server.js              entry point
  db.js                   SQLite connection + schema
  middleware/auth.js       requireAuth guard
  routes/
    auth.js                register / login / logout
    presets.js              browse, detail, upload, downloads, purchases
    checkout.js              Stripe Checkout session + success handler
  views/                   EJS templates
  public/                  CSS + JS served as static files
  uploads/
    previews/               preview images (served publicly)
    files/                   the actual preset files (served only after purchase)
```

## Setup

1. **Install dependencies**

   ```bash
   cd preset-marketplace
   npm install
   ```

   `better-sqlite3` compiles a native module on install. If that fails, make
   sure you have build tools installed (on macOS: Xcode Command Line Tools;
   on Windows: `npm install --global windows-build-tools` or use WSL; on
   Linux: `build-essential` + `python3`).

2. **Set up environment variables**

   ```bash
   cp .env.example .env
   ```

   Then edit `.env`:

   - `SESSION_SECRET` — any long random string.
   - `STRIPE_SECRET_KEY` / `STRIPE_PUBLISHABLE_KEY` — from your
     [Stripe dashboard](https://dashboard.stripe.com/test/apikeys) (use the
     **test mode** keys while developing).
   - `DOMAIN` — leave as `http://localhost:3000` for local dev.

3. **Run it**

   ```bash
   npm run dev    # with nodemon (auto-restart)
   # or
   npm start
   ```

   Visit `http://localhost:3000`.

4. **Test a purchase**

   Register two accounts (one to sell, one to buy — you can't buy your own
   preset). Upload a preset from the seller account, then log in as the
   buyer and click "Buy now." On Stripe's test checkout page, use the test
   card `4242 4242 4242 4242`, any future expiry date, and any CVC.

## How the pieces fit together

- **Selling:** a logged-in user goes to `/dashboard`, fills out the upload
  form (title, description, category, price, preview image, and the actual
  preset file), and `multer` saves the files to `uploads/previews` and
  `uploads/files`. A row is added to the `presets` table.
- **Buying:** clicking "Buy now" on a preset's page POSTs to
  `/checkout/:presetId`, which creates a Stripe Checkout Session for that
  preset's price and redirects the buyer to Stripe's hosted payment page.
- **Confirming payment:** after paying, Stripe redirects back to
  `/checkout/success`, which re-fetches the session from Stripe, confirms
  `payment_status === 'paid'`, and inserts a row into `purchases`.
- **Downloading:** `/download/:purchaseId` checks that the purchase belongs
  to the logged-in user before streaming the file — so preset files are
  never publicly linkable, only preview images are.

## Notes before going to production

This is a starter scaffold, intentionally kept simple to read and run. A few
things you'd want to change before shipping it for real:

- **Sessions:** `express-session`'s default `MemoryStore` is for development
  only — it leaks memory and won't work across multiple server instances.
  Swap in `connect-sqlite3`, `connect-redis`, or similar.
- **Payment confirmation:** confirming purchases on the `success_url`
  redirect is simple but not fully reliable (a buyer could close the tab
  right after paying). For production, add a Stripe webhook listening for
  `checkout.session.completed` and insert the purchase there instead.
- **File storage:** preset files are stored on local disk, which doesn't
  work if you deploy to multiple servers or an ephemeral filesystem. Move
  `uploads/` to S3, Cloudflare R2, or similar for production.
- **Validation:** add stronger server-side validation (e.g. with `zod` or
  `joi`) and rate limiting on auth routes.
- **HTTPS & cookies:** set `cookie.secure = true` on the session config once
  you're running behind HTTPS.
