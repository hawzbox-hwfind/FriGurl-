// FriGurl App - FIXED PERFECTLY
// Works with: config.js + paystack.js + index.html + style.css

let currentUser = null;
let supabaseClient = null;
let callStartTime = null;
let callTimerInterval = null;
let callSeconds = 0;
let coinsEarnedThisCall = 0;
let localStream = null;

// ---------- INIT ----------
window.addEventListener("DOMContentLoaded", function () {
  try {
    if (window.SUPABASE_URL && window.SUPABASE_KEY && window.supabase) {
      supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_KEY);
    }
  } catch (e) { console.log("Supabase init", e); }

  var saved = localStorage.getItem("frigurl_user");
  if (saved) {
    try {
      currentUser = JSON.parse(saved);
      showMainApp();
    } catch (e) {}
  }
});

function saveUser() {
  if (currentUser) localStorage.setItem("frigurl_user", JSON.stringify(currentUser));
}

function showTab(which) {
  document.getElementById("loginForm").style.display = which === "login" ? "block" : "none";
  document.getElementById("signupForm").style.display = which === "signup" ? "block" : "none";
  document.getElementById("tabLogin").classList.toggle("active", which === "login");
  document.getElementById("tabSignup").classList.toggle("active", which === "signup");
}

function showMainApp() {
  document.getElementById("authBox").style.display = "none";
  document.getElementById("mainApp").style.display = "block";
  updateMeUI();
}

function showProfile() {
  document.getElementById("profileCard").scrollIntoView({ behavior: "smooth" });
}
function showBuyCoins() {
  document.getElementById("buyCoinsBox").scrollIntoView({ behavior: "smooth" });
}
function showSpin() {
  document.getElementById("spinBox").scrollIntoView({ behavior: "smooth" });
}

// ---------- AUTH ----------
async function doSignup() {
  var name = document.getElementById("suName").value.trim();
  var email = document.getElementById("suEmail").value.trim();
  var pass = document.getElementById("suPass").value;
  var gender = document.getElementById("suGender").value;
  var msg = document.getElementById("authMsg");
  if (!name || !email.includes("@") || pass.length < 6) {
    msg.innerText = "Please fill name, valid email and password (6+ chars).";
    return;
  }
  msg.innerText = "Creating account...";
  try {
    if (supabaseClient) {
      var res = await supabaseClient.auth.signUp({ email: email, password: pass });
      if (res.error) throw res.error;
      var uid = res.data.user ? res.data.user.id : "local-" + Date.now();
      await supabaseClient.from("users").insert([{ id: uid, name: name, email: email, gender: gender, coins: 100, spins: 1 }]).catch(function () {});
      currentUser = { id: uid, name: name, email: email, gender: gender, coins: 100, spins: 1 };
    } else {
      currentUser = { id: "local-" + Date.now(), name: name, email: email, gender: gender, coins: 100, spins: 1 };
    }
    saveUser(); showMainApp();
    msg.innerText = "";
    alert("Welcome to FriGurl! You got 100 Coins + 1 Free Spin 🎉");
  } catch (e) {
    msg.innerText = "Signup failed: " + e.message;
  }
}

async function doLogin() {
  var email = document.getElementById("loginEmail").value.trim();
  var pass = document.getElementById("loginPass").value;
  var msg = document.getElementById("authMsg");
  if (!email.includes("@") || !pass) { msg.innerText = "Enter email and password."; return; }
  msg.innerText = "Logging in...";
  try {
    if (supabaseClient) {
      var res = await supabaseClient.auth.signInWithPassword({ email: email, password: pass });
      if (res.error) throw res.error;
      var uid = res.data.user.id;
      var prof = await supabaseClient.from("users").select("*").eq("id", uid).single();
      if (prof.data) {
        currentUser = { id: prof.data.id, name: prof.data.name, email: prof.data.email, gender: prof.data.gender, coins: prof.data.coins || 0, spins: prof.data.spins || 0 };
      } else {
        currentUser = { id: uid, name: email.split("@")[0], email: email, coins: 0, spins: 0 };
      }
    } else {
      currentUser = { id: "local-" + Date.now(), name: email.split("@")[0], email: email, coins: 0, spins: 0 };
    }
    saveUser(); showMainApp(); msg.innerText = "";
  } catch (e) {
    msg.innerText = "Login failed: " + e.message;
  }
}

function doLogout() {
  if (supabaseClient) supabaseClient.auth.signOut().catch(function () {});
  localStorage.removeItem("frigurl_user");
  currentUser = null;
  location.reload();
}

// ---------- COINS / UI ----------
function updateMeUI() {
  if (!currentUser) return;
  var set = function (id, val) { var el = document.getElementById(id); if (el) el.innerText = val; };
  set("meName", currentUser.name || "User");
  set("meEmail", currentUser.email || "");
  set("meCoins", currentUser.coins || 0);
  set("meSpins", currentUser.spins || 0);
  set("meCoinsTop", "🪙 " + (currentUser.coins || 0) + " Coins");
  set("meSpinsTop", "🎡 " + (currentUser.spins || 0) + " Spins");
  set("spinCount", currentUser.spins || 0);
}

async function updateCoins(newCoins, reason) {
  if (!currentUser) return;
  currentUser.coins = newCoins;
  saveUser(); updateMeUI();
  if (supabaseClient) {
    await supabaseClient.from("users").update({ coins: newCoins }).eq("id", String(currentUser.id)).catch(function () {});
  }
}

function grantSpinChance(count, reason) {
  if (!currentUser) return;
  currentUser.spins = (currentUser.spins || 0) + (count || 1);
  saveUser(); updateMeUI();
  if (supabaseClient) {
    supabaseClient.from("users").update({ spins: currentUser.spins }).eq("id", String(currentUser.id)).catch(function () {});
  }
}

// ---------- BUY COINS (uses fixed paystack.js) ----------
function buyCoinsPackage(coins, naira) {
  var msg = document.getElementById("buyMsg");
  if (msg) msg.innerText = "Opening payment... Please wait.";
  if (typeof payWithPaystack === "function") {
    payWithPaystack(naira, coins, async function () {
      await buyCoinsSuccess(coins);
    });
  } else {
    alert("Payment is not ready. Please reload the page.");
  }
}

async function buyCoinsSuccess(coins) {
  if (!currentUser) return;
  await updateCoins((currentUser.coins || 0) + coins, "Coins purchase");
  grantSpinChance(1, "Coins purchase");
  var msg = document.getElementById("buyMsg");
  if (msg) msg.innerText = "Success! " + coins + " Coins added + 1 Spin Chance.";
  updateMeUI();
}

// Old name - keep working
function buyCoins(coins, naira) { return buyCoinsPackage(coins, naira); }

// ---------- LUCKY SPIN ----------
function doSpin() {
  var msg = document.getElementById("luckyMsg");
  if (!currentUser) { alert("Please log in first."); return; }
  if ((currentUser.spins || 0) <= 0) { msg.innerText = "You have no Spin Chance. Buy Coins to get 1 Spin Chance."; return; }
  currentUser.spins -= 1;
  saveUser(); updateMeUI();
  if (supabaseClient) supabaseClient.from("users").update({ spins: currentUser.spins }).eq("id", String(currentUser.id)).catch(function () {});
  var prizes = [10, 20, 50, 100, 200, 0, 50, 20];
  var win = prizes[Math.floor(Math.random() * prizes.length)];
  var wheel = document.getElementById("wheel");
  if (wheel) wheel.style.transform = "rotate(" + (360 * 5 + Math.floor(Math.random() * 360)) + "deg)";
  setTimeout(async function () {
    if (win > 0) {
      await updateCoins((currentUser.coins || 0) + win, "Lucky Spin win");
      msg.innerText = "🎉 You won " + win + " Coins!";
    } else {
      msg.innerText = "So close! Try again. Buy Coins for more Spins.";
    }
    updateMeUI();
  }, 800);
}

// ---------- VIDEO CHAT + 200 COINS PER MINUTE ----------
async function startCall() {
  var msg = document.getElementById("callMsg");
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    document.getElementById("localVideo").srcObject = localStream;
    msg.innerText = "You are live! Stay 1 minute = 200 Coins.";
    callStartTime = Date.now(); callSeconds = 0; coinsEarnedThisCall = 0;
    clearInterval(callTimerInterval);
    callTimerInterval = setInterval(function () {
      callSeconds++;
      var m = String(Math.floor(callSeconds / 60)).padStart(2, "0");
      var s = String(callSeconds % 60).padStart(2, "0");
      document.getElementById("callTimer").innerText = m + ":" + s;
      // Every 60 seconds = 200 Coins
      if (callSeconds % 60 === 0) {
        var totalEarned = Math.floor(callSeconds / 60) * (window.COINS_PER_MINUTE || 200);
        var toAdd = totalEarned - coinsEarnedThisCall;
        if (toAdd > 0) {
          coinsEarnedThisCall += toAdd;
          updateCoins((currentUser.coins || 0) + toAdd, "Video chat reward");
          if (msg) msg.innerText = "Nice! +" + toAdd + " Coins for chatting 1 min. Total this call: " + coinsEarnedThisCall;
        }
      }
    }, 1000);
  } catch (e) {
    msg.innerText = "Camera/mic permission needed to start call.";
  }
}

function nextCall() {
  document.getElementById("callMsg").innerText = "Finding next person...";
  // Reset timer but keep Coins earned
  callSeconds = 0; callStartTime = Date.now();
  document.getElementById("callTimer").innerText = "00:00";
}

function endCall() {
  clearInterval(callTimerInterval);
  if (localStream) localStream.getTracks().forEach(function (t) { t.stop(); });
  document.getElementById("localVideo").srcObject = null;
  document.getElementById("callMsg").innerText = "Call ended. You earned " + coinsEarnedThisCall + " Coins this call.";
  callSeconds = 0; coinsEarnedThisCall = 0;
  document.getElementById("callTimer").innerText = "00:00";
}

// ---------- TEXT CHAT ----------
function sendChat() {
  var input = document.getElementById("chatInput");
  var text = input.value.trim();
  if (!text) return;
  var box = document.getElementById("chatMessages");
  var div = document.createElement("div");
  div.className = "chat-me";
  div.innerText = (currentUser ? currentUser.name : "Me") + ": " + text;
  box.appendChild(div);
  input.value = "";
  box.scrollTop = box.scrollHeight;
}
