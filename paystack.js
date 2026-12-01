// FriGurl Payment - Paystack
// Only update payment logic in this file.

async function buyCoins(coins, naira) {
  if (!currentUser) { alert("Please log in first."); return; }
  if (!window.PaystackPop) { alert("Payment is currently unavailable. Please try again."); return; }
  if (!PAYSTACK_PUBLIC_KEY || !PAYSTACK_VERIFY_URL) { alert("Payment is not configured. Please contact support."); return; }

  let email = (currentUser.email || "").trim();
  if (!email.includes("@")) {
    email = (prompt("Enter your email address for the payment receipt:", "") || "").trim();
    if (!email.includes("@")) { alert("A valid email address is required for Paystack."); return; }
  }

  const reference = "FRIGURL-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
  const payButton = document.activeElement;
  if (payButton) payButton.disabled = true;

  PaystackPop.newTransaction({
    key: PAYSTACK_PUBLIC_KEY,
    email: email,
    amount: Math.round(naira * 100),
    currency: "NGN",
    ref: reference,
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
          await updateCoins(currentUser.coins + coins, "Payment approved: " + coins + " Coins added. Reference: " + tx.reference);
          addNotification("Payment Approved", coins + " Coins have been added to your wallet. Thank you for your purchase.");
          alert("Payment successful. " + coins + " Coins have been added to your wallet.");
        } else {
          addNotification("Payment Failed", "We could not verify your payment. Reference: " + tx.reference + ". Please contact support if you were charged.");
          alert("Payment could not be verified. Please contact support with reference: " + tx.reference);
        }
      } catch (e) {
        addNotification("Payment Verification Issue", "Your payment was received but verification failed. Reference: " + tx.reference);
        alert("Your payment was received, but we could not add your Coins automatically. Please contact support with reference: " + tx.reference);
      } finally { if (payButton) payButton.disabled = false; }
    },
    onCancel: function () {
      addNotification("Payment Cancelled", "Your payment was cancelled. No Coins were added.");
      alert("Payment cancelled. No Coins were added.");
      if (payButton) payButton.disabled = false;
    }
  });
}
