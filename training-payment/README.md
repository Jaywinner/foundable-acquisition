# Foundable Training — ₦1,000 Paystack Payment Page

Single-page training enrollment website with **Paystack Inline** checkout for a **₦1,000** one-time payment and an on-page Paystack integration guide.

## Deploy to Render (Static Site)

1. Go to [Render Dashboard](https://dashboard.render.com/) and click **New +** → **Static Site** (or **Blueprint** to use `render.yaml`).
2. Connect the `foundable-training-paystack` GitHub repository.
3. Use these settings (auto-detected if using `render.yaml`):
   - **Build Command:** *(leave blank)*
   - **Publish Directory:** `.`
4. Click **Create Static Site**.

## Connect Paystack

1. Open [Paystack Dashboard](https://dashboard.paystack.com/) → **Settings → API Keys & Webhooks**.
2. Copy your **Public Key** (`pk_test_...` for testing or `pk_live_...` for live payments).
3. Update `PAYSTACK_CONFIG.publicKey` in `app.js` and push to GitHub (Render auto-deploys), or paste the key into the **Paystack Key Status** drawer on the live page to test in your browser.

See `PAYSTACK_SETUP.md` for optional server-side transaction verification details.
