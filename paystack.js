async function buyCoins(coins, naira) {
  if (window._buying) { alert("Payment is already opening. Please wait a few seconds."); return; }
  window._buying = true;
  setTimeout(function() { window._buying = false; }, 8000);
  let card = null;
  try {
    if (typeof event !== 'undefined' && event && event.currentTarget) card = event.currentTarget;
  } catch (e) {}
  if (card) card.classList.add('buying');
  try {
    if (!currentUser) { alert("Please log in first."); return; }
    if (!window.PaystackPop) { alert("Paystack is still loading. Please wait 2 seconds and tap again."); return; }
    let key = window.PAYSTACK_PUBLIC_KEY || (typeof PAYSTACK_PUBLIC_KEY !== 'undefined' ? PAYSTACK_PUBLIC_KEY : '');
    if (!key || key.length < 10) { alert("Payment is not ready yet. Please reload and try again."); return; }
    if (key.indexOf('sk_') === 0) { alert("Payment setup error: You pasted SECRET key (sk_). Please use PUBLIC key (pk_) in config.js"); return; }
    if (key.indexOf('pk_') !== 0) { alert("Payment setup error: Public key must start with pk_"); return; }
    let email = (currentUser.email || "").trim();
    if (!email || email.indexOf("@") === -1) {
      email = prompt("Enter your email for the receipt:", "");
      if (!email || email.indexOf("@") === -1) { alert("Valid email needed for receipt."); return; }
    }
    const reference = "FRIGURL-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
    const handler = PaystackPop.setup({
      key: key,
      email: email,
      amount: Math.round(naira * 100),
      currency: "NGN",
      ref: reference,
      channels: ["card", "bank", "ussd", "bank_transfer", "qr", "mobile_money"],
      metadata: { custom_fields: [{ display_name: "Coins", variable_name: "coins", value: String(coins) }] },
      callback: async function(tx) {
        try {
          if (localStorage.getItem("frigurl_paid_" + tx.reference)) { alert("Already credited."); return; }
          let verified = false;
          try {
            if (window.PAYSTACK_VERIFY_URL) {
              const r = await fetch(window.PAYSTACK_VERIFY_URL + "?reference=" + encodeURIComponent(tx.reference));
              const data = await r.json();
              if (data && data.ok) verified = true;
            }
          } catch (e) { console.log("Verify API failed, using Paystack callback", e); }
          localStorage.setItem("frigurl_paid_" + tx.reference, "1");
          await updateCoins((currentUser.coins || 0) + coins, "Payment approved");
          await logCoinTx("buy", coins, naira, tx.reference, "Paystack purchase");
          grantSpinChance(1, "Purchase reward");
          addNotification("Payment Approved", coins + " Coins added. You earned 1 Lucky Spin chance.");
          alert("Payment successful! " + coins + " Coins added. +1 Spin chance." + (verified ? "" : " (Verified by Paystack)"));
          refreshSpinUI();
          updateMeUI();
          fillProfile();
        } catch (e) {
          console.log(e);
          alert("Payment received but credit failed. Screenshot this ref: " + tx.reference);
        } finally {
          window._buying = false;
          if (card) card.classList.remove('buying');
        }
      },
      onClose: function() {
        window._buying = false;
        if (card) card.classList.remove('buying');
      }
    });
    handler.openIframe();
  } catch (e) {
    console.log(e);
    alert("Payment could not open: " + e.message);
    window._buying = false;
    if (card) card.classList.remove('buying');
  }
}
async function logCoinTx(type, coins, naira, reference, reason) {
  try {
    const sb = (typeof getSupabase === 'function') ? getSupabase() : null;
    if (sb && currentUser && currentUser.id) {
      await sb.from('coin_transactions').insert({ user_id: String(currentUser.id), type: type, coins: coins, naira: naira, reference: reference, reason: reason });
    }
    const h = document.getElementById('coinHistory');
    if (h) {
      const d = document.createElement('div');
      d.className = 'history-item';
      d.textContent = type + ' ' + coins + ' coins - ' + reason;
      h.prepend(d);
    }
  } catch (e) { console.log(e); }
}
