async function buyCoins(coins, naira) {
  if (!currentUser) { alert("Please log in first."); return; }
  if (!window.PaystackPop) { alert("Paystack did not load. Check your internet and reload the app."); return; }
  if (!window.PAYSTACK_PUBLIC_KEY || PAYSTACK_PUBLIC_KEY.includes("PASTE")) { alert("Paystack key is missing."); return; }
  let email = (currentUser.email || "").trim();
  if (!email.includes("@")) {
    email = (prompt("Enter your email address for the payment receipt:", "") || "").trim();
    if (!email.includes("@")) { alert("A valid email address is required for Paystack."); return; }
  }
  const reference = "FRIGURL-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
  try {
    PaystackPop.newTransaction({
      key: PAYSTACK_PUBLIC_KEY, email: email, amount: Math.round(naira * 100), currency: "NGN", ref: reference,
      channels: ["card", "bank", "ussd", "bank_transfer", "qr", "mobile_money"],
      metadata: { custom_fields: [{ display_name: "Coins", variable_name: "coins", value: String(coins) }] },
      onSuccess: async function (tx) {
        try {
          const processedKey = "frigurl_paid_" + tx.reference;
          if (localStorage.getItem(processedKey)) { alert("This payment has already been credited."); return; }
          const res = await fetch(PAYSTACK_VERIFY_URL + "?reference=" + encodeURIComponent(tx.reference));
          const data = await res.json();
          if (data && data.ok) {
            localStorage.setItem(processedKey, "1");
            await updateCoins(currentUser.coins + coins, "Payment approved");
            grantSpinChance(1, "Purchase reward");
            addNotification("Payment Approved", coins + " Coins added. You also earned 1 Lucky Spin chance.");
            alert("Payment successful. " + coins + " Coins added. You earned 1 Lucky Spin chance!");
            refreshSpinUI(); updateMeUI(); fillProfile();
          } else { alert("Payment could not be verified. Reference: " + tx.reference); }
        } catch (e) { alert("Payment received, but Coins could not be added automatically. Contact support with reference: " + tx.reference); }
      },
      onCancel: function () { alert("Payment cancelled. No Coins were added."); }
    });
  } catch (e) { alert("Could not open Paystack: " + e.message); }
}
