// FriGurl Paystack - FIXED PERFECTLY
// Fix: Paystack Inline needs BOTH callback + onSuccess, and amount in kobo
// Fix: Uses window.PAYSTACK_PUBLIC_KEY from config.js, never crashes if missing

async function payWithPaystack(amountNaira, coinsToAdd, onVerified) {
  try {
    var pubKey = window.PAYSTACK_PUBLIC_KEY || window.paystackPublicKey || "";
    if (!pubKey) {
      alert("Payment is not ready yet. Please try again in a minute.");
      return;
    }

    if (!window.PaystackPop) {
      alert("Payment popup is still loading. Please check your internet and try again.");
      return;
    }

    if (!currentUser) {
      alert("Please log in first.");
      return;
    }

    var amountKobo = Math.round(Number(amountNaira) * 100);
    if (!amountKobo || amountKobo <= 0) {
      alert("Invalid amount. Please try again.");
      return;
    }

    var email = (currentUser && currentUser.email) ? currentUser.email : (currentUser.name + "@frigurl.app");
    var ref = "FRIGURL-" + Date.now() + "-" + Math.floor(Math.random() * 100000);

    var handler = window.PaystackPop.setup({
      key: pubKey,
      email: email,
      amount: amountKobo,
      currency: "NGN",
      ref: ref,
      metadata: {
        custom_fields: [
          { display_name: "User ID", variable_name: "user_id", value: String(currentUser.id) },
          { display_name: "Coins", variable_name: "coins", value: String(coinsToAdd) },
          { display_name: "User Name", variable_name: "user_name", value: currentUser.name || "User" }
        ]
      },
      // Paystack requires callback to be a function - this is the fix
      callback: function (response) {
        // Do not credit here. We verify on server first for safety.
        verifyPaystackPayment(response.reference, coinsToAdd, onVerified);
      },
      onSuccess: function (response) {
        verifyPaystackPayment(response.reference, coinsToAdd, onVerified);
      },
      onClose: function () {
        if (typeof document !== "undefined") {
          var m = document.getElementById("luckyMsg");
          if (m) m.innerText = "Payment window closed. No Coins added.";
        }
      }
    });

    handler.openIframe();

  } catch (e) {
    console.log("Paystack error", e);
    alert("Payment could not start. Please try again.");
  }
}

async function verifyPaystackPayment(reference, coinsToAdd, onVerified) {
  try {
    var msgEl = document.getElementById("luckyMsg");
    if (msgEl) msgEl.innerText = "Verifying payment... Please wait.";

    var verifyUrl = window.PAYSTACK_VERIFY_URL || (window.TOKEN_SERVER + "/api/verify-paystack");

    var res = await fetch(verifyUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: reference })
    });

    var data = await res.json().catch(function () { return {}; });

    var ok = data && (data.status === true || data.success === true || data.verified === true || (data.data && data.data.status === "success"));

    if (!ok) {
      if (msgEl) msgEl.innerText = "Verification failed. If money left your account, contact Customer Service.";
      alert("Payment verification failed. If money left your account, please contact Customer Service with ref: " + reference);
      return;
    }

    // Verified on server - now credit Coins + 1 Spin Chance
    if (typeof onVerified === "function") {
      await onVerified();
    } else if (typeof buyCoinsSuccess === "function") {
      await buyCoinsSuccess(coinsToAdd);
    } else if (typeof updateCoins === "function" && currentUser) {
      await updateCoins((currentUser.coins || 0) + coinsToAdd, "Coins purchase");
      if (typeof grantSpinChance === "function") grantSpinChance(1, "Coins purchase");
    }

    if (msgEl) msgEl.innerText = "Payment successful! " + coinsToAdd + " Coins added + 1 Spin Chance.";
    alert("Payment successful! " + coinsToAdd + " Coins added + 1 Spin Chance.");

  } catch (e) {
    console.log("Verify error", e);
    alert("Payment was made but verification had a network issue. Please check your Coins or contact Customer Service.");
  }
}

// Keep old name working if app.js calls it
function startPaystackPayment(amountNaira, coinsToAdd, onVerified) {
  return payWithPaystack(amountNaira, coinsToAdd, onVerified);
}
