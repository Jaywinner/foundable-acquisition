// =============================================================================
// PAYSTACK CONFIGURATION
// Replace `publicKey` below with your Paystack Public Key from:
// Paystack Dashboard -> Settings -> API Keys & Webhooks
// =============================================================================
const PAYSTACK_CONFIG = {
  publicKey: "pk_test_YOUR_PUBLIC_KEY_HERE",
  amountNaira: 1000, // ₦1,000 single-page training fee
  currency: "NGN",
  trainingTitle: "Foundable Practical Training"
};

const STORAGE_KEY = "foundable_paystack_public_key";

const getActivePublicKey = () => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && (saved.startsWith("pk_test_") || saved.startsWith("pk_live_"))) {
    return saved;
  }
  return PAYSTACK_CONFIG.publicKey;
};

const isConfiguredKey = (key) =>
  typeof key === "string" &&
  (key.startsWith("pk_test_") || key.startsWith("pk_live_")) &&
  !key.includes("YOUR_PUBLIC_KEY_HERE");

// =============================================================================
// ACCESSIBLE FORM VALIDATION (:user-invalid ARIA SYNC + FALLBACK)
// =============================================================================
const initAccessibleValidation = (form) => {
  const supportsUserInvalid = CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();

  const announcer = document.createElement("div");
  announcer.setAttribute("aria-live", "polite");
  announcer.classList.add("visually-hidden");
  document.body.append(announcer);

  let announceTimer;
  let announcedField;

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute("aria-label")}: `);
    });
    return copy.textContent.replace(/\s+/g, " ").trim();
  };

  const announceError = (el) => {
    const error = document.getElementById(el.dataset.error);
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
    clearTimeout(announceTimer);
    announcer.textContent = "";
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  };

  const isFieldInvalid = (el) => {
    if (supportsUserInvalid) return el.matches(":user-invalid");
    return el.classList.contains("user-invalid-fallback");
  };

  const syncAria = (el, announce = false) => {
    if (!el.matches?.("input, select, textarea") || !el.dataset.error) return;
    const invalid = isFieldInvalid(el);
    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = "";
      }
    }
  };

  form.querySelectorAll("input[data-error]").forEach((el) => {
    el.setAttribute("aria-invalid", "false");
  });

  if (!supportsUserInvalid) {
    const updateFallback = (input, announce = false) => {
      const valid = input.validity.valid;
      input.classList.toggle("user-invalid-fallback", !valid);
      input.classList.toggle("user-valid-fallback", valid);
      syncAria(input, announce);
    };

    form.addEventListener("input", (e) => {
      const input = e.target;
      if (!input.checkValidity) return;
      const state = dirtyState.get(input) || { hasInteracted: false, hasBlurred: false };
      state.hasInteracted = true;
      dirtyState.set(input, state);
      if (state.hasBlurred) updateFallback(input);
    });

    form.addEventListener(
      "blur",
      (e) => {
        const input = e.target;
        if (!input.checkValidity) return;
        const state = dirtyState.get(input) || { hasInteracted: false, hasBlurred: false };
        state.hasBlurred = true;
        dirtyState.set(input, state);
        if (state.hasInteracted) updateFallback(input, true);
      },
      true
    );

    form.addEventListener(
      "invalid",
      (e) => {
        dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
        announced.add(e.target);
        updateFallback(e.target);
      },
      true
    );
  } else {
    form.addEventListener("blur", (e) => syncAria(e.target, true), true);
    form.addEventListener("input", (e) => {
      if (e.target.hasAttribute("aria-invalid")) syncAria(e.target);
    });
    form.addEventListener(
      "invalid",
      (e) => {
        announced.add(e.target);
        syncAria(e.target);
      },
      true
    );
  }

  return {
    forceValidateAll() {
      const fields = [...form.querySelectorAll("input[data-error]")];
      let firstInvalid = null;
      for (const field of fields) {
        if (!field.checkValidity()) {
          if (!firstInvalid) firstInvalid = field;
        }
      }
      if (firstInvalid) {
        firstInvalid.focus();
        return false;
      }
      return true;
    },
    resetValidation() {
      form.querySelectorAll("input[data-error]").forEach((el) => {
        dirtyState.delete(el);
        el.classList.remove("user-invalid-fallback", "user-valid-fallback");
        syncAria(el);
      });
    }
  };
};

// =============================================================================
// CHECKOUT & PAYSTACK INTEGRATION
// =============================================================================
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("payment-form");
  const payButton = document.getElementById("pay-button");
  const formStatus = document.getElementById("form-status");
  const formView = document.getElementById("form-view");
  const receiptView = document.getElementById("receipt-view");

  const keyInput = document.getElementById("paystack-key-input");
  const saveKeyBtn = document.getElementById("save-key-btn");
  const keyBadge = document.getElementById("key-status-badge");
  const keyFeedback = document.getElementById("key-feedback");

  const validation = initAccessibleValidation(form);

  const refreshKeyStatus = () => {
    const activeKey = getActivePublicKey();
    if (isConfiguredKey(activeKey)) {
      const isLive = activeKey.startsWith("pk_live_");
      keyBadge.textContent = isLive ? "Live Key Active" : "Test Key Active";
      keyBadge.className = "status-pill status-live";
    } else {
      keyBadge.textContent = "Demo Mode";
      keyBadge.className = "status-pill status-demo";
    }
  };

  refreshKeyStatus();

  saveKeyBtn.addEventListener("click", () => {
    const val = keyInput.value.trim();
    if (!val) {
      localStorage.removeItem(STORAGE_KEY);
      keyFeedback.textContent = "Cleared custom key. Reverted to default config.";
      refreshKeyStatus();
      return;
    }
    if (!val.startsWith("pk_test_") && !val.startsWith("pk_live_")) {
      keyFeedback.textContent = "Key must start with pk_test_ or pk_live_.";
      return;
    }
    localStorage.setItem(STORAGE_KEY, val);
    keyFeedback.textContent = "Paystack Public Key applied for this browser session.";
    refreshKeyStatus();
  });

  const generateReference = () =>
    `FND-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const showReceipt = ({ reference, fullName, email, modeLabel }) => {
    document.getElementById("receipt-amount").textContent =
      `₦${PAYSTACK_CONFIG.amountNaira.toLocaleString()}.00 ${PAYSTACK_CONFIG.currency}`;
    document.getElementById("receipt-ref").textContent = reference;
    document.getElementById("receipt-name").textContent = fullName;
    document.getElementById("receipt-email").textContent = email;
    document.getElementById("receipt-mode").textContent = modeLabel;

    formView.hidden = true;
    receiptView.hidden = false;
    receiptView.focus();
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validation.forceValidateAll()) {
      formStatus.textContent = "Please fix the highlighted fields above.";
      return;
    }

    const fullName = document.getElementById("full-name").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const publicKey = getActivePublicKey();
    const reference = generateReference();

    payButton.disabled = true;
    payButton.textContent = "Opening Paystack...";
    formStatus.textContent = "";

    // If no real Paystack Public Key is configured yet, run a simulated checkout
    if (!isConfiguredKey(publicKey)) {
      formStatus.textContent = "Demo Mode: Simulating ₦1,000 Paystack confirmation...";
      setTimeout(() => {
        payButton.disabled = false;
        payButton.textContent = `Pay ₦${PAYSTACK_CONFIG.amountNaira.toLocaleString()} with Paystack`;
        showReceipt({
          reference: `${reference}-DEMO`,
          fullName,
          email,
          modeLabel: "Demo Simulation (add pk_test_ key for live popup)"
        });
      }, 900);
      return;
    }

    if (typeof window.PaystackPop === "undefined") {
      payButton.disabled = false;
      payButton.textContent = `Pay ₦${PAYSTACK_CONFIG.amountNaira.toLocaleString()} with Paystack`;
      formStatus.textContent =
        "Could not load Paystack SDK. Check your internet connection and try again.";
      return;
    }

    const handler = window.PaystackPop.setup({
      key: publicKey,
      email,
      amount: PAYSTACK_CONFIG.amountNaira * 100, // Amount in kobo (₦1,000 = 100000)
      currency: PAYSTACK_CONFIG.currency,
      ref: reference,
      metadata: {
        custom_fields: [
          {
            display_name: "Full Name",
            variable_name: "full_name",
            value: fullName
          },
          {
            display_name: "Phone Number",
            variable_name: "phone",
            value: phone
          },
          {
            display_name: "Training",
            variable_name: "training_title",
            value: PAYSTACK_CONFIG.trainingTitle
          }
        ]
      },
      callback(response) {
        payButton.disabled = false;
        payButton.textContent = `Pay ₦${PAYSTACK_CONFIG.amountNaira.toLocaleString()} with Paystack`;
        showReceipt({
          reference: response.reference,
          fullName,
          email,
          modeLabel: publicKey.startsWith("pk_live_") ? "Paystack Live" : "Paystack Test"
        });
      },
      onClose() {
        payButton.disabled = false;
        payButton.textContent = `Pay ₦${PAYSTACK_CONFIG.amountNaira.toLocaleString()} with Paystack`;
        formStatus.textContent = "Payment window was closed before completing.";
      }
    });

    handler.openIframe();
  });

  document.getElementById("print-receipt-btn").addEventListener("click", () => {
    window.print();
  });

  document.getElementById("reset-form-btn").addEventListener("click", () => {
    form.reset();
    validation.resetValidation();
    formStatus.textContent = "";
    receiptView.hidden = true;
    formView.hidden = false;
    document.getElementById("full-name").focus();
  });

  // Copy buttons for Paystack setup snippets
  document.querySelectorAll(".btn-copy").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent);
        const original = btn.textContent;
        btn.textContent = "Copied!";
        setTimeout(() => {
          btn.textContent = original;
        }, 1600);
      } catch {
        btn.textContent = "Copy failed";
      }
    });
  });
});
