function ensurePaystackLoaded(){
  return new Promise((resolve)=>{
    if(window.PaystackPop) return resolve(true);
    var s=document.createElement('script'); s.src='https://js.paystack.co/v1/inline.js'; s.async=true;
    s.onload=()=>resolve(!!window.PaystackPop); s.onerror=()=>resolve(false);
    document.head.appendChild(s);
    setTimeout(()=>resolve(!!window.PaystackPop), 4000);
  });
}
async function buyCoins(coins, naira, btn){
  if(!currentUser){ alert("Please log in first."); return; }
  var oldTxt=""; if(btn){ oldTxt=btn.innerHTML; btn.disabled=true; btn.innerHTML="Opening payment..."; }
  var ok = await ensurePaystackLoaded();
  if(!ok){ alert("Paystack did not load. Check your internet and try again."); if(btn){ btn.disabled=false; btn.innerHTML=oldTxt; } return; }
  var key = window.PAYSTACK_PUBLIC_KEY || "";
  if(!key || key.length < 10){ alert("Payment is not ready. Please reload."); if(btn){ btn.disabled=false; btn.innerHTML=oldTxt; } return; }
  var email = (currentUser.email || "").trim();
  if(!email.includes("@")){
    email = (prompt("Enter your email for the receipt:", "") || "").trim();
    if(!email.includes("@")){ alert("A valid email is required."); if(btn){ btn.disabled=false; btn.innerHTML=oldTxt; } return; }
  }
  var reference = "FRIGURL-" + Date.now() + "-" + Math.floor(Math.random()*100000);
  if(btn){ btn.disabled=false; btn.innerHTML=oldTxt; }
  try{
    var handler = PaystackPop.setup({
      key: key, email: email, amount: Math.round(naira*100), currency: "NGN", ref: reference,
      channels: ["card","bank","ussd","bank_transfer","qr","mobile_money"],
      metadata: { custom_fields: [{ display_name: "Coins", variable_name: "coins", value: String(coins) }] },
      callback: async function(tx){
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
      onClose: function(){}
    });
    handler.openIframe();
  }catch(e){ alert("Could not open payment: " + e.message + ". Please check internet and try again."); }
}
async function logCoinTx(type, coins, naira, reference, reason){
  try{ if(supabaseClient && currentUser) await supabaseClient.from('coin_transactions').insert([{user_id:String(currentUser.id), type:type, coins:coins, naira:naira||0, reference:reference||'', reason:reason||''}]); }catch(e){}
}
