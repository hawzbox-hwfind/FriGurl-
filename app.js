// ============================================================
// FriGurl - app.js - FULL COMPLETE FILE - FIXED
// 1 Minute Video = 200 Coins
// New users = 250 Welcome Coins
// ============================================================

let currentUser = null;
let supabaseClient = null;
let hosts = [];
let hostFilter = 'all';
let callSeconds = 0;
let callTimerInt = null;
let callActive = false;
let callRoom = '';
let callHost = null;
let spinChances = 0;
let notificationsList = [];
let micOn = true;
let camOn = true;
let coinHistoryList = [];

// ---------- SUPABASE INIT ----------
try {
  if (window.SUPABASE_URL && window.SUPABASE_KEY && window.supabase) {
    supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_KEY);
  }
} catch(e){ console.log("Supabase init error:", e); }

// ---------- HELPERS ----------
function showToast(msg){
  const t = document.getElementById('toast');
  if(!t) return;
  t.textContent = msg;
  t.className = 'show';
  setTimeout(()=>{ t.className = ''; }, 3500);
}

function goTo(screen){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  const el = document.getElementById('screen-'+screen);
  if(el) el.classList.add('active');
  if(screen==='wallet') loadCoinHistory();
  if(screen==='home') renderHosts();
  if(screen==='notifications') renderNotifications();
  updateMeUI();
}

function showScreen(s){ goTo(s); }

function formatTime(sec){
  const m = String(Math.floor(sec/60)).padStart(2,'0');
  const s = String(sec%60).padStart(2,'0');
  return m+':'+s;
}

// ---------- AUTH / LOGIN / WELCOME 250 ----------
async function handleFastLogin(){
  const emailEl = document.getElementById('loginEmail');
  const passEl = document.getElementById('loginPass');
  const nameEl = document.getElementById('loginName');
  const genderEl = document.getElementById('loginGender');
  const email = (emailEl ? emailEl.value.trim().toLowerCase() : '');
  const pass = (passEl ? passEl.value.trim() : '');
  const nameInput = (nameEl ? nameEl.value.trim() : '');
  const gender = (genderEl ? genderEl.value : 'female');

  if(!email.includes('@')){ alert('Please enter a valid email'); return; }
  if(pass.length < 4){ alert('Password must be at least 4 characters'); return; }

  const saved = JSON.parse(localStorage.getItem('frigurl_user')||'null');
  if(saved && saved.email === email){
    currentUser = saved;
    if(currentUser.coins == null || currentUser.coins === undefined) currentUser.coins = 250;
    if(nameInput) currentUser.name = nameInput;
    if(gender) currentUser.gender = gender;
  } else {
    currentUser = {
      id: 'user_' + Date.now(),
      email: email,
      name: nameInput || email.split('@')[0],
      gender: gender,
      coins: 250,
      avatar: 'https://i.pravatar.cc/150?u=' + encodeURIComponent(email),
      created_at: new Date().toISOString(),
      is_new: true
    };
  }

  localStorage.setItem('frigurl_user', JSON.stringify(currentUser));
  await syncProfileFromAuth();
  updateMeUI();
  showToast('Welcome! You got 250 Welcome Coins 🎁');
  addNotification('Welcome to FriGurl 🎉', 'You received 250 Welcome Coins. 1 Minute Video = 200 Coins. Enjoy!');
  goTo('home');
}

function guestLogin(){
  currentUser = {
    id: 'guest_' + Date.now(),
    email: 'guest@frigurl.app',
    name: 'Guest',
    gender: 'female',
    coins: 250,
    avatar: 'https://i.pravatar.cc/150?u=guest',
    created_at: new Date().toISOString(),
    is_new: true
  };
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser));
  updateMeUI();
  showToast('Welcome Guest! You got 250 Coins 🎁');
  goTo('home');
}

function logout(){
  localStorage.removeItem('frigurl_user');
  currentUser = null;
  goTo('login');
}

async function syncProfileFromAuth(){
  if(!currentUser) return;
  // NEVER let coins become 0 for new user
  if(currentUser.coins == null || currentUser.coins === undefined) currentUser.coins = 250;
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser));
  if(!supabaseClient) return;
  try{
    const { data } = await supabaseClient.from('profiles').select('*').eq('id', String(currentUser.id)).maybeSingle();
    if(!data){
      await supabaseClient.from('profiles').insert([{
        id: String(currentUser.id),
        email: currentUser.email,
        name: currentUser.name,
        gender: currentUser.gender || 'female',
        coins: 250,
        avatar: currentUser.avatar
      }]);
      currentUser.coins = 250;
    } else if(data.coins == null){
      await supabaseClient.from('profiles').update({coins: 250}).eq('id', String(currentUser.id));
      currentUser.coins = 250;
    } else {
      if(data.coins === 0 && currentUser.is_new){
        currentUser.coins = 250;
        await supabaseClient.from('profiles').update({coins: 250}).eq('id', String(currentUser.id));
      } else {
        currentUser.coins = data.coins;
      }
    }
    localStorage.setItem('frigurl_user', JSON.stringify(currentUser));
  }catch(e){ console.log("syncProfile error:", e); }
}

// ---------- UI UPDATE ----------
function updateMeUI(){
  if(!currentUser) return;
  if(currentUser.coins == null || currentUser.coins === undefined) currentUser.coins = 250;

  const map = {
    topCoins: 'topCoins',
    walletCoins: 'walletCoins',
    profileCoins: 'profileCoins',
    callCoins: 'callCoins'
  };
  for(let k in map){
    const el = document.getElementById(map[k]);
    if(el) el.textContent = currentUser.coins;
  }
  const n = document.getElementById('profileName');
  if(n) n.textContent = currentUser.name || 'Guest';
  const e = document.getElementById('profileEmail');
  if(e) e.textContent = currentUser.email || '-';
  const g = document.getElementById('profileGender');
  if(g) g.textContent = currentUser.gender ? ('Gender: ' + currentUser.gender) : '-';
  const p = document.getElementById('profilePic');
  if(p && currentUser.avatar) p.src = currentUser.avatar;
  const en = document.getElementById('editName');
  if(en && !en.value) en.value = currentUser.name || '';
  refreshSpinUI();
  const homeSpin = document.getElementById('homeSpinChances');
  if(homeSpin) homeSpin.textContent = spinChances;
}

function fillProfile(){ updateMeUI(); }

function saveProfileName(){
  if(!currentUser) return;
  const v = document.getElementById('editName').value.trim();
  if(!v){ alert('Enter a name'); return; }
  currentUser.name = v;
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser));
  updateMeUI();
  showToast('Name saved: ' + v);
}

// ---------- NOTIFICATIONS ----------
function addNotification(title, msg){
  const item = { title: title, msg: msg, time: new Date().toLocaleString() };
  notificationsList.unshift(item);
  localStorage.setItem('frigurl_notifs', JSON.stringify(notificationsList.slice(0,50)));
  renderNotifications();
  showToast(title + ': ' + msg);
}

function renderNotifications(){
  const listEl = document.getElementById('notifList');
  const countEl = document.getElementById('notifCount');
  if(countEl) countEl.textContent = notificationsList.length;
  if(!listEl) return;
  if(notificationsList.length === 0){
    listEl.innerHTML = '<p class="small">No notifications yet.</p>';
    return;
  }
  listEl.innerHTML = notificationsList.map(n=>`
    <div class="notif-item">
      <b>${n.title}</b><br>
      <span>${n.msg}</span><br>
      <small>${n.time}</small>
    </div>
  `).join('');
}

// ---------- COINS ----------
async function updateCoins(newCoins, reason){
  const oldCoins = currentUser ? (currentUser.coins || 0) : 0;
  if(!currentUser) return;
  currentUser.coins = newCoins;
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser));
  coinHistoryList.unshift({ coins: newCoins - oldCoins, total: newCoins, reason: reason || '', time: new Date().toLocaleString() });
  localStorage.setItem('frigurl_coin_history', JSON.stringify(coinHistoryList.slice(0,100)));
  updateMeUI();
  if(supabaseClient){
    try{ await supabaseClient.from('profiles').update({coins: newCoins}).eq('id', String(currentUser.id)); }catch(e){ console.log(e); }
  }
  // FIXED: Low warning at 200, because 1 minute = 200 Coins
  if(newCoins <= 200 && oldCoins > 200){
    addNotification('Low Coin Balance ⚠️', 'Your balance is low ('+newCoins+' Coins). 1 Minute Video = 200 Coins. Please top up.');
  }
}

async function loadCoinHistory(){
  const el = document.getElementById('coinHistory');
  if(!el) return;
  let html = '<p class="small">Your coin balance: '+(currentUser ? currentUser.coins : 0)+' Coins • 1 Minute Video = 200 Coins</p>';
  if(coinHistoryList.length > 0){
    html += coinHistoryList.slice(0,20).map(h=>`
      <div class="history-item">
        <b>${h.coins > 0 ? '+' + h.coins : h.coins} Coins</b> - ${h.reason}<br>
        <small>Total: ${h.total} • ${h.time}</small>
      </div>
    `).join('');
  } else {
    html += '<p class="small">Buy coins to see history here. Every purchase gives +1 Spin Chance.</p>';
  }
  el.innerHTML = html;
}

// ---------- SPIN ----------
function refreshSpinUI(){
  const el = document.getElementById('spinChances');
  if(el) el.textContent = spinChances;
  const homeSpin = document.getElementById('homeSpinChances');
  if(homeSpin) homeSpin.textContent = spinChances;
}

function grantSpinChance(n, reason){
  spinChances += n;
  localStorage.setItem('frigurl_spins', String(spinChances));
  refreshSpinUI();
  if(reason) console.log("Spin granted:", reason);
}

function doSpin(){
  if(!currentUser){ alert('Please login first'); goTo('login'); return; }
  if(spinChances <= 0){
    alert('No spin chance. Buy any coin pack to get +1 Spin Chance.');
    goTo('wallet');
    return;
  }
  spinChances--;
  localStorage.setItem('frigurl_spins', String(spinChances));
  const wheel = document.getElementById('spinWheel');
  if(wheel) wheel.textContent = '🌀';
  setTimeout(async ()=>{
    const prizes = [10,20,50,100,200,0,50,10,500,20];
    const win = prizes[Math.floor(Math.random()*prizes.length)];
    if(wheel) wheel.textContent = '🎡';
    const resEl = document.getElementById('spinResult');
    if(win > 0){
      await updateCoins((currentUser.coins||0) + win, 'Spin win');
      if(resEl) resEl.textContent = 'You won ' + win + ' Coins! 🎉';
      addNotification('Spin Win 🎡', 'You won ' + win + ' Coins from Lucky Spin!');
    } else {
      if(resEl) resEl.textContent = 'No win this time. Try again!';
    }
    refreshSpinUI();
    updateMeUI();
  }, 900);
}

// ---------- HOSTS ----------
function loadHosts(){
  hosts = [
    {id:'h1', name:'Ada', gender:'female', age:22, country:'Nigeria', avatar:'https://i.pravatar.cc/300?img=47', online:true, likes:120, bio:'Love chatting & laughing'},
    {id:'h2', name:'Chioma', gender:'female', age:24, country:'Nigeria', avatar:'https://i.pravatar.cc/300?img=32', online:true, likes:98, bio:'Good vibes only'},
    {id:'h3', name:'Tobi', gender:'male', age:25, country:'Nigeria', avatar:'https://i.pravatar.cc/300?img=12', online:true, likes:76, bio:'Football & music'},
    {id:'h4', name:'Amara', gender:'female', age:21, country:'Ghana', avatar:'https://i.pravatar.cc/300?img=45', online:true, likes:210, bio:'Sweet & friendly'},
    {id:'h5', name:'David', gender:'male', age:26, country:'Kenya', avatar:'https://i.pravatar.cc/300?img=68', online:false, likes:54, bio:'Chill guy'},
    {id:'h6', name:'Zainab', gender:'female', age:23, country:'Nigeria', avatar:'https://i.pravatar.cc/300?img=44', online:true, likes:180, bio:'Make your day'},
    {id:'h7', name:'Funmi', gender:'female', age:20, country:'Nigeria', avatar:'https://i.pravatar.cc/300?img=31', online:true, likes:145, bio:'Always smiling'},
    {id:'h8', name:'Emeka', gender:'male', age:27, country:'Nigeria', avatar:'https://i.pravatar.cc/300?img=59', online:true, likes:88, bio:'Funny guy'},
    {id:'h9', name:'Blessing', gender:'female', age:25, country:'Nigeria', avatar:'https://i.pravatar.cc/300?img=25', online:false, likes:132, bio:'Good conversation'},
    {id:'h10', name:'Kofi', gender:'male', age:24, country:'Ghana', avatar:'https://i.pravatar.cc/300?img=53', online:true, likes:67, bio:'Music lover'},
  ];
  renderHosts();
}

function filterHosts(f, btn){
  hostFilter = f;
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  if(btn) btn.classList.add('active');
  renderHosts();
}

function renderHosts(){
  const grid = document.getElementById('hostsGrid');
  if(!grid) return;
  const searchEl = document.getElementById('hostSearch');
  const q = searchEl ? searchEl.value.trim().toLowerCase() : '';
  let list = hosts.filter(h=>{
    if(hostFilter === 'all') return true;
    if(hostFilter === 'online') return h.online === true;
    return h.gender === hostFilter;
  });
  if(q) list = list.filter(h=> h.name.toLowerCase().includes(q));
  if(list.length === 0){
    grid.innerHTML = '<p class="small">No hosts found. Try All.</p>';
    return;
  }
  grid.innerHTML = list.map(h=>`
    <div class="host-card" onclick="startCall('${h.id}')">
      <img src="${h.avatar}" alt="${h.name}">
      <div class="host-info">
        <b>${h.name}, ${h.age}</b> ${h.online ? '🟢 Online' : '⚫ Offline'}
        <div style="font-size:12px;opacity:.8">${h.country} • ❤️ ${h.likes}</div>
        <div style="font-size:11px;opacity:.7">${h.bio || ''}</div>
        <div style="display:flex;align-items:center;gap:4px;font-size:12px;margin-top:4px;font-weight:700;color:#FFD700;">200 Coins / Minute</div>
      </div>
      <button type="button" class="btn-pink small" onclick="event.stopPropagation(); startCall('${h.id}')">Video Call</button>
    </div>
  `).join('');
}

// ---------- VIDEO CALL - 200 COINS PER MINUTE ----------
function startCall(hostId){
  if(!currentUser){ alert('Please login first'); goTo('login'); return; }
  const host = hosts.find(h=>h.id===hostId);
  if(!host) return;
  if(!host.online){
    if(!confirm(host.name + ' is offline. Do you still want to try calling?')) return;
  }
  // FIXED: Must have 200, not 10
  if((currentUser.coins||0) < 200){
    alert('Not enough Coins. 1 Minute Video = 200 Coins. You have '+(currentUser.coins||0)+' Coins. Please top up.');
    goTo('wallet');
    return;
  }
  callHost = host;
  callRoom = 'FRIGURL-' + Date.now();
  callSeconds = 0;
  callActive = true;
  const hn = document.getElementById('callHostName');
  if(hn) hn.textContent = host.name;
  const ct = document.getElementById('callTimer');
  if(ct) ct.textContent = '00:00';
  goTo('call');
  clearInterval(callTimerInt);
  callTimerInt = setInterval(async ()=>{
    if(!callActive) return;
    callSeconds++;
    const el = document.getElementById('callTimer');
    if(el) el.textContent = formatTime(callSeconds);
    // FIXED: Charge 200 every 60 seconds, NOT 10
    if(callSeconds % 60 === 0){
      if((currentUser.coins||0) < 200){
        alert('Not enough Coins. 1 Minute Video = 200 Coins. Please top up.');
        endCall();
        goTo('wallet');
        return;
      }
      await updateCoins(currentUser.coins - 200, 'Call charge');
      await logCoinTx('call', -200, 0, callRoom, '1 min video call - 200 Coins');
      showToast('200 Coins charged for 1 minute');
    }
  }, 1000);
  showToast('Calling ' + host.name + '... 200 Coins / Minute');
}

function endCall(){
  callActive = false;
  clearInterval(callTimerInt);
  if(callSeconds > 0){
    addNotification('Call Ended', 'Call with ' + (callHost ? callHost.name : 'Host') + ' ended. Duration: ' + formatTime(callSeconds));
  }
  callSeconds = 0;
  goTo('home');
}

function toggleMic(){
  micOn = !micOn;
  showToast(micOn ? 'Mic ON' : 'Mic MUTED');
}

function toggleCam(){
  camOn = !camOn;
  showToast(camOn ? 'Camera ON' : 'Camera OFF');
}

async function sendGift(coins, emoji){
  if(!currentUser) return;
  if(!callActive){
    alert('Start a video call first to send gifts');
    return;
  }
  if((currentUser.coins||0) < coins){
    alert('Not enough Coins to send gift. You need ' + coins + ' Coins.');
    goTo('wallet');
    return;
  }
  await updateCoins(currentUser.coins - coins, 'Gift sent');
  await logCoinTx('gift', -coins, 0, callRoom, 'Gift ' + emoji);
  showToast('Sent ' + emoji + ' gift (' + coins + ' Coins) to ' + (callHost ? callHost.name : 'Host'));
}

// ---------- STARTUP ----------
window.addEventListener('DOMContentLoaded', ()=>{
  const saved = JSON.parse(localStorage.getItem('frigurl_user')||'null');
  if(saved){
    currentUser = saved;
    if(currentUser.coins == null || currentUser.coins === undefined) currentUser.coins = 250;
    updateMeUI();
  }
  spinChances = parseInt(localStorage.getItem('frigurl_spins')||'0', 10);
  notificationsList = JSON.parse(localStorage.getItem('frigurl_notifs')||'[]');
  coinHistoryList = JSON.parse(localStorage.getItem('frigurl_coin_history')||'[]');
  loadHosts();
  renderNotifications();
  updateMeUI();
  if(currentUser) goTo('home');
});
