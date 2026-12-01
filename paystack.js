// FriGurl PAYMENT - Touch ONLY this file for Paystack wahala
async function buyCoins(coins, naira){
  if(!currentUser){ alert("Please login first"); return; }
  let email = currentUser.email || currentUser.phone || "";
  if(!email.includes("@")){
    email = prompt("Enter your email for payment receipt:", "") || "";
    if(!email.includes("@")){ alert("Valid email needed for Paystack"); return; }
  }
  PaystackPop.newTransaction({
    key: PAYSTACK_PUBLIC_KEY,
    email: email,
    amount: naira*100,
    currency: "NGN",
    channels: ["card","bank","ussd","bank_transfer","qr","mobile_money"],
    ref: "FRIGURL-"+Date.now()+"-"+Math.floor(Math.random()*1000),
    metadata: { custom_fields: [{ display_name: "Coins", variable_name: "coins", value: coins }] },
    onSuccess: async function(tx){
      try{
        const res = await fetch(PAYSTACK_VERIFY_URL+"?reference="+tx.reference);
        const data = await res.json();
        if(data.ok){ await updateCoins(currentUser.coins+coins); alert("Success! "+coins+" coins added. FriGurl loves you!"); }
        else { alert("Payment made but verification failed. Contact support with ref: "+tx.reference); }
      }catch(e){ alert("Verified payment but could not add coins. Ref: "+tx.reference); }
    },
    onCancel: function(){ alert("Payment cancelled."); }
  });
  }
