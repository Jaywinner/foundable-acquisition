# Connecting Paystack to the ₦1,000 Training Payment Page

This folder contains a standalone, single-page training checkout website (`index.html`, `styles.css`, `app.js`) configured for a **₦1,000** training payment via **Paystack Inline**.

## Quick Start

1. **Open the page**:
   - Serve `training-payment/` with any static server (e.g., `python -m http.server 8080` inside `training-payment/`) or open `index.html` in your browser.
2. **Get your Paystack Public Key**:
   - Sign in to [Paystack Dashboard](https://dashboard.paystack.com).
   - Go to **Settings → API Keys & Webhooks**.
   - Copy your **Test Public Key** (`pk_test_...`) for testing, or **Live Public Key** (`pk_live_...`) for real payments.
3. **Connect your key**:
   - **Option A (Code):** Edit `PAYSTACK_CONFIG.publicKey` in `training-payment/app.js`.
   - **Option B (Browser Test):** Expand **Paystack Key Status** on the page and paste your `pk_test_...` key to test immediately.

## How the ₦1,000 Amount Works

Paystack processes amounts in the **smallest currency unit** (kobo for NGN):
- `amountNaira: 1000` is multiplied by `100` in `app.js`, sending `amount: 100000` (100,000 kobo = ₦1,000) with `currency: "NGN"`.

## Optional: Backend Verification (Recommended for Production)

In production, verify every transaction reference on your server using your **Secret Key** (`sk_test_...` or `sk_live_...`) before granting training access:

```bash
curl https://api.paystack.co/transaction/verify/YOUR_REFERENCE \
  -H "Authorization: Bearer sk_test_YOUR_SECRET_KEY"
```

Confirm in the JSON response that:
- `data.status === "success"`
- `data.amount === 100000`
- `data.currency === "NGN"`
