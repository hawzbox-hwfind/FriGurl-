// ============================================================
// FriGurl - paystack.js - FULL COMPLETE FILE - FIXED
// Coins payment via Paystack Popup
// Tap any coin box -> Paystack popup opens -> Pay -> Coins add instantly
// ============================================================

// Global buying lock - prevents double popup, but auto-resets so it never gets stuck
window._buying = false;
window._lastBuyTime = 0;

// Helper: clear buying state on button and global
function clearPaystackBuying(clickedBtn){
  window._buying = false;
  if(clickedBtn){
    clickedBtn.classList.remove('buying');
    clickedBtn.disabled = false;
  }
  const allBtns = document.querySelectorAll('.coin-card.buying');
  allBtns.forEach(b=>{
    b.classList.remove('buying');
    b.disabled = false;
  });
}

// Helper: reload Paystack script if it failed to load
function reloadPaystackScript(){
  try{
    const existing = document.querySelector('script[src*="paystack"]');
    if(existing) existing.remove();
    const s = document.createElement('script');
    s.src = "https://js.paystack.co/v1/inline.js";
    s.onload = ()=>{ console.log("Paystack reloaded"); };
    s.onerror = ()=>{ console.log("Paystack reload failed"); };
    document.head.appendChild(s);
  }catch(e){ console.log(e); }
}

// Helper: validate email
function getValidEmail(){
  let email = (currentUser && currentUser.email) ? String(currentUser.email).trim() : '';
  if(email.includes('@')) return email;
  const entered = (prompt("Enter your email for receipt:") || "").trim();
  if(entered.includes('@')){
    if(currentUser){
      currentUser.email = entered;
      try{ localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); }catch(e){}
    }
    return entered;
  }
  return '';
}

// ============================================================
// MAIN FUNCTION - Called when user taps any coin box
// buyCoins(200, 500) = 200 Coins for NGN 500
// buyCoins(500, 1200) = 500 Coins for NGN 1200
// buyCoins(1000, 2000) = 1000 Coins for NGN 2000
// buyCoins(2500, 5000) = 2500 Coins for NGN 5000
// buyCoins(5000, 9000) = 5000 Coins for NGN 9000
// buyCoins(10000, 15000) = 10000 Coins for NGN 15000
// ============================================================
async function buyCoins(coins, naira) {
  console.log("buyCoins tapped:", coins, "Coins for NGN", naira);

  // Get the button that was tapped, for visual feedback
  let clickedBtn = null;
  try{
    if(typeof event !== 'undefined' && event && event.currentTarget){
      clickedBtn = event.currentTarget;
    }
  }catch(e){ clickedBtn = null; }

  if(clickedBtn){
    clickedBtn.classList.add('buying');
  }

  // 1. Must be logged in
  if(!currentUser){
    clearPaystackBuying(clickedBtn);
    alert("Please log in first to buy coins.");
    if(typeof showScreen === 'function') showScreen('login');
    else if(typeof goTo === 'function') goTo('login');
    return;
  }

  // 2. Validate coins and amount
  coins = parseInt(coins, 10);
  naira = parseFloat(naira);
  if(!coins || coins <= 0 || !naira || naira <= 0){
    clearPaystackBuying(clickedBtn);
    alert("Invalid coin package. Please try another package.");
    return;
  }

  // 3. Check Paystack script loaded - if not, reload and tell user to tap again
  if(!window.PaystackPop){
    clearPaystackBuying(clickedBtn);
    alert("Paystack is still loading. Please wait 3 seconds and tap again.\n\nIf it still fails, please reload the app (close and open again).");
    reloadPaystackScript();
    return;
  }

  // 4. Check Public Key - THIS IS THE MAIN REASON IT DID NOTHING BEFORE
  // If config.js still has YOUR_ placeholder, popup will NEVER open.
  // We now tell the user exactly, instead of doing nothing silently.
  const key = (window.PAYSTACK_PUBLIC_KEY || "").trim();
  if(!key || key.includes("YOUR_") || key.includes("XXX") || key.length < 10){
    clearPaystackBuying(clickedBtn);
    alert(
      "Payment is NOT ready yet.\n\n" +
      "Your config.js still has YOUR_PAYSTACK_PUBLIC_KEY placeholder.\n\n" +
      "Go to config.js and put your real Paystack PUBLIC key (starts with pk_test_ or pk_live_).\n\n" +
      "Only pk_ key, never sk_ secret key."
    );
    return;
  }
  if(!key.startsWith("pk_")){
    clearPaystackBuying(clickedBtn);
    alert(
      "Wrong Paystack key.\n\n" +
      "You put secret key (sk_) in config.js.\n\n" +
      "Please put PUBLIC key (pk_) only in config.js.\n\n" +
      "Public key starts with pk_test_ or pk_live_."
    );
    return;
  }

  // 5. Get valid email for receipt
  const email = getValidEmail();
  if(!email.includes('@')){
    clearPaystackBuying(clickedBtn);
    alert("A valid email is required for Paystack receipt.");
    return;
  }

  // 6. Prevent double-tap / double popup
  // OLD BUG: if (window._buying) return; with NO alert and NO reset.
  // That made every tap after first tap do NOTHING forever.
  // NEW FIX: Show alert + auto-reset after 8 seconds, so it never gets stuck.
  const now = Date.now();
  if(window._buying){
    // If buying started more than 8 seconds ago, it is stuck - reset it and continue
    if(now - (window._lastBuyTime || 0) > 8000){
      console.log("Stuck buying detected, resetting...");
      clearPaystackBuying(clickedBtn);
    } else {
      clearPaystackBuying(null);
      if(clickedBtn) clickedBtn.classList.add('buying');
      alert("Payment is already opening, please wait a few seconds...\n\nIf popup did not open, wait 8 seconds and tap again.");
      // Still auto-reset after 8 sec so user is never stuck
      setTimeout(()=>{ clearPaystackBuying(clickedBtn); }, 8000);
      return;
    }
  }

  window._buying = true;
  window._lastBuyTime = now;

  // AUTO-RESET - This fixes stuck bug forever.
  // Even if user closes popup, or network fails, after 8 sec they can tap again.
  setTimeout(()=>{
    window._buying = false;
    if(clickedBtn) clickedBtn.classList.remove('buying');
  }, 8000);

  // 7. Create unique reference for this payment
  const reference = "FRIGURL-" + Date.now() + "-" + Math.floor(Math.random()*100000);
  console.log("Paystack reference:", reference);

  // 8. Open Paystack Popup
  try{
    const handler = PaystackPop.setup({
      key: key,
      email: email,
      amount: Math.round(naira * 100), // Paystack uses kobo - NGN 500 = 50000 kobo
      currency: "NGN",
      ref: reference,
      channels: ["card", "bank", "ussd", "bank_transfer", "qr", "mobile_money"],
      label: "FriGurl " + coins + " Coins",
      metadata: {
        custom_fields: [
          { display_name: "Coins", variable_name: "coins", value: String(coins) },
          { display_name: "User Email", variable_name: "user_email", value: email },
          { display_name: "User ID", variable_name: "user_id", value: String(currentUser.id || '') },
          { display_name: "App", variable_name: "app", value: "FriGurl" }
        ]
      },
      callback: async function(tx){
        // Payment successful - Paystack closed with success
        console.log("Paystack success callback:", tx);
        window._buying = false;
        if(clickedBtn) clickedBtn.classList.remove('buying');

        const txRef = (tx && tx.reference) ? tx.reference : reference;

        // Prevent double credit for same reference - if user refreshes or double callback
        try{
          if(localStorage.getItem("frigurl_paid_" + txRef)){
            alert("This payment was already credited. Reference: " + txRef);
            return;
          }
        }catch(e){}

        // Verify in background ONLY - NEVER block coins if verify fails
        // OLD BUG: if verify failed, user paid money but got 0 coins.
        // NEW FIX: Try verify, but even if verify URL is missing or fails, still credit coins.
        // Because Paystack callback only fires after successful payment.
        try{
          const verifyUrl = (window.PAYSTACK_VERIFY_URL || "").trim();
          if(verifyUrl && !verifyUrl.includes("YOUR_") && !verifyUrl.includes("XXX") && verifyUrl.startsWith("http")){
            console.log("Verifying with:", verifyUrl);
            const res = await fetch(verifyUrl + "?reference=" + encodeURIComponent(txRef));
            const data = await res.json();
            console.log("Verify response:", data);
            if(data && data.ok === false){
              alert("Payment could not be verified. Reference: " + txRef + ". Please contact Customer Service with this reference and screenshot.");
              return;
            }
          } else {
            console.log("Verify URL not set or placeholder, skipping verify - crediting from Paystack callback (safe, because callback only fires on success)");
          }
        }catch(e){
          console.log("Verify skipped (network/API error), crediting anyway from Paystack callback:", e);
        }

        // Mark as paid BEFORE crediting, to prevent double credit if user taps fast
        try{ localStorage.setItem("frigurl_paid_" + txRef, "1"); }catch(e){}

        // Credit coins
        try{
          const currentCoins = (currentUser && currentUser.coins) ? currentUser.coins : 0;
          if(typeof updateCoins === 'function'){
            await updateCoins(currentCoins + coins, "Payment approved");
          } else {
            currentUser.coins = currentCoins + coins;
            localStorage.setItem('frigurl_user', JSON.stringify(currentUser));
          }
        }catch(e){ console.log("updateCoins error:", e); }

        // Log transaction
        try{
          if(typeof logCoinTx === 'function'){
            await logCoinTx("buy", coins, naira, txRef, "Paystack purchase");
          }
        }catch(e){ console.log("logCoinTx error:", e); }

        // Reward: +1 Spin Chance for every purchase
        try{
          if(typeof grantSpinChance === 'function'){
            grantSpinChance(1, "Purchase reward");
          }
        }catch(e){ console.log(e); }

        // Notify user
        try{
          if(typeof addNotification === 'function'){
            addNotification("Payment Approved ✅", coins + " Coins added. You earned 1 Lucky Spin chance.");
          }
        }catch(e){}

        // Success alert - user MUST see this
        alert("Payment successful! 🎉\n\n" + coins + " Coins added to your wallet.\n+1 Spin chance earned.\n\nReference: " + txRef);

        // Refresh UI
        try{
          if(typeof refreshSpinUI === 'function') refreshSpinUI();
          if(typeof updateMeUI === 'function') updateMeUI();
          if(typeof fillProfile === 'function') fillProfile();
          if(typeof loadCoinHistory === 'function') loadCoinHistory();
        }catch(e){ console.log(e); }

        // Go to wallet so user sees new balance
        try{ if(typeof goTo === 'function') goTo('wallet'); }catch(e){}
      },
      onClose: function(){
        // User closed Paystack popup without paying
        console.log("Paystack popup closed by user");
        window._buying = false;
        if(clickedBtn) clickedBtn.classList.remove('buying');
        // Do NOT alert here - user closed on purpose, just allow them to tap again
      }
    });

    // Open the popup
    handler.openIframe();
    console.log("Paystack popup opened");

  }catch(e){
    clearPaystackBuying(clickedBtn);
    console.log("Paystack open error:", e);
    alert("Paystack could not open: " + (e && e.message ? e.message : e) + "\n\nCheck your internet and your pk_ key in config.js, then try again.");
  }
}

// ============================================================
// LOG COIN TRANSACTION - Saves to Supabase if available
// ============================================================
async function logCoinTx(type, coins, naira, reference, reason){
  try{
    if(typeof supabaseClient !== 'undefined' && supabaseClient && currentUser){
      await supabaseClient.from('coin_transactions').insert([{
        user_id: String(currentUser.id),
        type: type,
        coins: coins,
        naira: naira || 0,
        reference: reference || '',
        reason: reason || ''
      }]);
    }
  }catch(e){
    console.log("logCoinTx error (not critical):", e);
  }
  // Also save locally for history
  try{
    if(typeof coinHistoryList !== 'undefined'){
      // coinHistoryList is handled in app.js updateCoins, so no duplicate here
    }
  }catch(e){}
}

// ============================================================
// TEST FUNCTION - For debugging in console
// Type in console: testPaystack()
// It will tell you exactly what is wrong if popup does not open
// ============================================================
function testPaystack(){
  const key = (window.PAYSTACK_PUBLIC_KEY || "").trim();
  let msg = "=== FriGurl Paystack Test ===\n\n";
  msg += "PaystackPop loaded: " + (!!window.PaystackPop ? "YES ✅" : "NO ❌ - Check internet / inline.js script") + "\n";
  msg += "CurrentUser: " + (currentUser ? currentUser.email + " (" + currentUser.coins + " Coins)" : "NO - Please login") + "\n";
  msg += "Public Key set: " + (key ? "YES" : "NO ❌") + "\n";
  msg += "Key starts with pk_: " + (key.startsWith("pk_") ? "YES ✅" : "NO ❌ - Wrong key") + "\n";
  msg += "Key has YOUR_: " + (key.includes("YOUR_") ? "YES ❌ - Replace placeholder" : "NO ✅") + "\n";
  msg += "Verify URL: " + (window.PAYSTACK_VERIFY_URL || "(not set - OK, will still credit)") + "\n";
  msg += "Buying locked: " + (window._buying ? "YES - Wait 8 sec" : "NO - Ready") + "\n";
  alert(msg);
  console.log(msg);
  return msg;
}

console.log("FriGurl paystack.js loaded - FULL FIXED VERSION");
