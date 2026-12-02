async function buyCoins(coins, naira) {
  if (!currentUser) { alert("Please log in first."); return; }
  if (!window.PaystackPop) { alert("Paystack did not load. Check your internet and reload."); return; }
  var key = window.PAYSTACK_PUBLIC_KEY || (typeof PAYSTACK_PUBLIC_KEY !== 'undefined' ? PAYSTACK_PUBLIC_KEY : '');
  if (!key || key.length < 10) { alert("Payment is not ready yet. Please reload and try again."); return; }
  var email = (currentUser.email || "").trim();
  if (!email.includes("@")) {
    email = (prompt("Enter your email for the receipt:", "") || "").trim();
    if (!email.includes("@")) { alert("A valid email is required."); return; }
  }
  var reference = "FRIGURL-" + Date.now() + "-" + Math.floor(Math.random()*100000);
  PaystackPop.newTransaction({
    key: key, email: email, amount: Math.round(naira*100), currency: "NGN", ref: reference,
    channels: ["card","bank","ussd","bank_transfer","qr","mobile_money"],
    metadata: { custom_fields: [{ display_name: "Coins", variable_name: "coins", value: String(coins) }] },
    callback: function(tx){ /* FIXED: valid callback function required by Paystack - real credit happens in onSuccess below */ },
    onSuccess: async function(tx){
      try{
        if(localStorage.getItem("frigurl_paid_"+tx.reference)){ alert("Already credited."); return; }
        var res = await fetch(window.PAYSTACK_VERIFY_URL + "?reference=" + encodeURIComponent(tx.reference));
        var data = await res.json();
        if(data && data.ok){
          localStorage.setItem("frigurl_paid_"+tx.reference,"1");
          await updateCoins(currentUser.coins + coins, "Payment approved");
          await logCoinTx("buy", coins, naira, tx.reference, "Paystack purchase");
          grantSpinChance(1, "Purchase reward");
          addNotification("Payment Approved", coins + " Coins added. You earned 1 Lucky Spin chance.");
          alert("Payment successful! " + coins + " Coins added. +1 Spin chance.");
          refreshSpinUI(); updateMeUI(); fillProfile();
        } else { alert("Payment could not be verified. Reference: " + tx.reference + ". Please contact Customer Service."); }
      }catch(e){ alert("Payment received. If Coins do not appear, contact Customer Service with reference: " + tx.reference); }
    },
    onCancel: function(){}
  });
}
async function logCoinTx(type, coins, naira, reference, reason){
  try{ if(supabaseClient && currentUser) await supabaseClient.from('coin_transactions').insert([{user_id:String(currentUser.id), type:type, coins:coins, naira:naira||0, reference:reference||'', reason:reason||''}]); }catch(e){}
}
