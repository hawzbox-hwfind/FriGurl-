let currentUser = null;
let allHosts = [];
let filteredHosts = [];
let currentHost = null;
let followingIds = new Set();
let chatListData = [];
let callInterval = null;
let callSeconds = 0;
let localStream = null;
let isMuted = false;
let isCamOff = false;
let homeTab = 'hot';
let selGender = 'Female';
let selPref = 'women';
let prefFilter = 'women';
let liveRoom = null;
let liveInterval = null;
let liveSeconds = 0;
let liveDiamonds = 0;
let isLiveBroadcasting = false;
let watchingHost = null;
let watchRoom = null;
let lkRoom = null;
const COINS_PER_MINUTE = 200;
const WELCOME_COINS = 250;
const LOW_BALANCE_WARN = 200;
const COUNTRY_FLAGS = { Nigeria: "NG", Ghana: "GH", Kenya: "KE", "South Africa": "ZA", Cameroon: "CM", Ethiopia: "ET", Egypt: "EG", Morocco: "MA", Uganda: "UG", Tanzania: "TZ", Zambia: "ZM", Zimbabwe: "ZW" };
const SPIN_PRIZES = [10, 20, 50, "30s Free Video", 5, "Thanks for playing", 20, 10];
function getSupabase() {
  if (window.supabaseClient) return window.supabaseClient;
  if (window.supabase && window.SUPABASE_URL && window.SUPABASE_KEY) {
    window.supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_KEY);
    return window.supabaseClient;
  }
  return null;
}
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
  const hideNav = ['splash', 'login', 'onboarding', 'call', 'liveStudio', 'watchLive'].indexOf(id) !== -1;
  const nav = document.getElementById('globalNav');
  if (nav) nav.style.display = hideNav ? 'none' : 'flex';
  if (id === 'home') loadHosts();
  if (id === 'wallet') updateMeUI();
  if (id === 'me') { fillProfile(); updateMeUI(); }
}
function goTo(id, el) {
  showScreen(id);
  document.querySelectorAll('.nav-item').forEach(function(n) { n.classList.remove('active'); });
  if (el) el.classList.add('active');
}
function switchAuthTab(t, el) {
  document.querySelectorAll('.auth-tab').forEach(function(x) { x.classList.remove('active'); });
  if (el) el.classList.add('active');
  ['emailBox', 'googleBox', 'fastBox'].forEach(function(x) { document.getElementById(x).style.display = 'none'; });
  if (t === 'email') document.getElementById('emailBox').style.display = 'block';
  if (t === 'google') document.getElementById('googleBox').style.display = 'block';
  if (t === 'fast') document.getElementById('fastBox').style.display = 'block';
}
function togglePass(id) {
  const i = document.getElementById(id);
  if (i) i.type = i.type === 'password' ? 'text' : 'password';
}
function selectGender(g, el) {
  selGender = g;
  document.querySelectorAll('#genderGrid .gender-opt').forEach(function(x) { x.classList.remove('active'); });
  if (el) el.classList.add('active');
}
function selectPref(p, el) {
  selPref = p;
  prefFilter = p;
  document.querySelectorAll('.pref-grid .gender-opt').forEach(function(x) { x.classList.remove('active'); });
  if (el) el.classList.add('active');
}
function setHomeTab(t, el) {
  homeTab = t;
  document.querySelectorAll('.home-tab').forEach(function(x) { x.classList.remove('active'); });
  if (el) el.classList.add('active');
  renderHosts();
}
async function handleEmailLogin() {
  const em = document.getElementById('emailInput').value.trim();
  const pw = document.getElementById('emailPassword').value;
  const msg = document.getElementById('emailMsg');
  if (!em || !pw) { msg.textContent = 'Enter email and password'; return; }
  const sb = getSupabase();
  if (!sb) { msg.textContent = 'Supabase not ready'; return; }
  const res = await sb.auth.signInWithPassword({ email: em, password: pw });
  if (res.error) {
    const su = await sb.auth.signUp({ email: em, password: pw });
    if (su.error) { msg.textContent = su.error.message; return; }
    currentUser = su.data.user;
  } else {
    currentUser = res.data.user;
  }
  await syncProfileFromAuth();
  showScreen('onboarding');
}
async function handleLoginSubmit() {
  const em = document.getElementById('loginEmail').value.trim();
  const pw = document.getElementById('loginPass').value;
  const sb = getSupabase();
  const res = await sb.auth.signInWithPassword({ email: em, password: pw });
  if (res.error) { document.getElementById('loginMsg').textContent = res.error.message; return; }
  currentUser = res.data.user;
  await syncProfileFromAuth();
  showScreen('home');
}
async function handleSignupSubmit() {
  const em = document.getElementById('loginEmail').value.trim();
  const pw = document.getElementById('loginPass').value;
  const sb = getSupabase();
  const res = await sb.auth.signUp({ email: em, password: pw });
  if (res.error) { document.getElementById('loginMsg').textContent = res.error.message; return; }
  currentUser = res.data.user;
  await syncProfileFromAuth();
  showScreen('onboarding');
}
async function handleGoogleLogin() {
  const sb = getSupabase();
  if (!sb) return;
  await sb.auth.signInWithOAuth({ provider: 'google' });
}
async function handleFastLogin() {
  const n = document.getElementById('fastName').value.trim() || 'Guest';
  currentUser = { id: 'guest-' + Date.now(), email: '', user_metadata: { name: n }, coins: WELCOME_COINS };
  localStorage.setItem('frigurl_guest', JSON.stringify(currentUser));
  updateCoins(WELCOME_COINS, 'Welcome');
  showScreen('onboarding');
}
async function syncProfileFromAuth() {
  if (!currentUser) return;
  const sb = getSupabase();
  if (!sb) return;
  let data = null;
  const q = await sb.from('profiles').select('*').eq('id', currentUser.id).single();
  data = q.data;
  if (!data) {
    const ins = { id: currentUser.id, email: currentUser.email || '', name: currentUser.user_metadata && currentUser.user_metadata.name ? currentUser.user_metadata.name : 'User', coins: WELCOME_COINS };
    const r = await sb.from('profiles').insert(ins).select().single();
    data = r.data || ins;
  }
  if (data.coins === null || data.coins === undefined || isNaN(Number(data.coins))) data.coins = WELCOME_COINS;
  currentUser = Object.assign({}, currentUser, data, { coins: Number(data.coins) });
  updateCoins(currentUser.coins, 'Sync');
}
async function saveOnboarding() {
  const age = document.getElementById('onAge').value;
  const country = document.getElementById('onCountry').value;
  if (age && Number(age) < 18) { alert('You must be 18+'); return; }
  const sb = getSupabase();
  if (sb && currentUser && currentUser.id) await sb.from('profiles').update({ gender: selGender, age: Number(age) || 18, country: country, preference: selPref }).eq('id', currentUser.id);
  showScreen('home');
}
function updateCoins(n, reason) {
  if (n === null || n === undefined || isNaN(n)) n = WELCOME_COINS;
  if (!currentUser) currentUser = {};
  currentUser.coins = Number(n);
  ['topCoins', 'walletCoins', 'meCoins', 'callCoinsEl'].forEach(function(id) {
    const e = document.getElementById(id);
    if (e) e.textContent = String(currentUser.coins);
  });
  localStorage.setItem('frigurl_coins', String(currentUser.coins));
}
function updateMeUI() {
  if (currentUser) updateCoins(currentUser.coins, 'UI');
}
function fillProfile() {
  if (!currentUser) return;
  const n = document.getElementById('profileName');
  if (n) n.textContent = currentUser.name || 'User';
  const a = document.getElementById('profileAge');
  if (a) a.textContent = (currentUser.age || '18') + '+';
  const c = document.getElementById('profileCountry');
  if (c) c.textContent = (currentUser.country || 'Nigeria') + ' ' + (COUNTRY_FLAGS[currentUser.country || 'Nigeria'] || 'NG');
  const av = document.getElementById('profileAvatar');
  if (av) av.textContent = (currentUser.name || 'F').charAt(0).toUpperCase();
  const ha = document.getElementById('homeAvatar');
  if (ha) ha.textContent = (currentUser.name || 'F').charAt(0).toUpperCase();
  const hn = document.getElementById('homeUserName');
  if (hn) hn.textContent = 'Hi, ' + (currentUser.name || 'User');
}
async function loadHosts() {
  const sb = getSupabase();
  if (!sb) { renderHosts(); return; }
  const res = await sb.from('profiles').select('*').eq('gender', 'Female').limit(50);
  if (res.data) allHosts = res.data;
  renderHosts();
  renderLiveList();
}
function filterHosts() {
  const q = (document.getElementById('searchInput') ? document.getElementById('searchInput').value : '').toLowerCase();
  filteredHosts = allHosts.filter(function(h) { return (h.name || '').toLowerCase().indexOf(q) !== -1; });
  renderHosts();
}
function renderHosts() {
  const grid = document.getElementById('hostsGrid');
  if (!grid) return;
  let list = filteredHosts.length ? filteredHosts : allHosts;
  if (homeTab === 'following') list = list.filter(function(h) { return followingIds.has(String(h.id)); });
  if (prefFilter === 'women') list = list.filter(function(h) { return (h.gender || 'Female') === 'Female'; });
  if (prefFilter === 'men') list = list.filter(function(h) { return h.gender === 'Male'; });
  if (!list.length) { grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:30px;opacity:.7">No hosts online yet.<br>Hosts will appear here when they go live.</div>'; return; }
  grid.innerHTML = list.map(function(h) {
    return '<div class="host-card" onclick="openHost(\'' + h.id + '\')"><img src="' + (h.avatar_url || 'https://i.pravatar.cc/300?img=32') + '" onerror="this.src=\'https://via.placeholder.com/300\'"><div style="position:absolute;bottom:0;left:0;right:0;padding:10px;background:linear-gradient(transparent,rgba(0,0,0,.8))"><b>' + (h.name || 'Girl') + ' ' + (COUNTRY_FLAGS[h.country || 'Nigeria'] || '') + '</b><br><small>' + (h.age || 20) + ' - ' + (h.country || 'Nigeria') + '</small></div><div class="status-badge live">LIVE</div><div class="video-circle">Video</div></div>';
  }).join('');
}
function renderLiveList() {
  const el = document.getElementById('liveList');
  if (!el) return;
  if (!allHosts.length) { el.innerHTML = '<div style="text-align:center;padding:30px;opacity:.7">No one is live right now. Check back soon.</div>'; return; }
  el.innerHTML = allHosts.map(function(h) {
    return '<div class="chat-row" onclick="openHost(\'' + h.id + '\')"><div class="chat-avatar">' + (h.name || 'G').charAt(0) + '</div><div style="flex:1"><b>' + (h.name || 'Girl') + '</b><br><small>' + (h.country || 'Nigeria') + ' - LIVE</small></div><button class="btn btn-small btn-pink">Watch</button></div>';
  }).join('');
}
function openHost(id) {
  currentHost = null;
  for (let i = 0; i < allHosts.length; i++) { if (String(allHosts[i].id) === String(id)) currentHost = allHosts[i]; }
  if (!currentHost) return;
  startCall(currentHost);
}
function randomMatch() {
  const list = allHosts.length ? allHosts : [];
  if (!list.length) { document.getElementById('matchResult').textContent = 'No hosts online yet.'; return; }
  const h = list[Math.floor(Math.random() * list.length)];
  document.getElementById('matchResult').innerHTML = '<b>' + (h.name || 'Girl') + '</b> - ' + (h.country || 'Nigeria') + '<br><button class="btn btn-gradient" style="margin-top:10px" onclick="openHost(\'' + h.id + '\')">Video Call - 200 Coins/min</button>';
}
function getSpinChances() { return Number(localStorage.getItem('frigurl_spin') || 0); }
function setSpinChances(n) { localStorage.setItem('frigurl_spin', String(n)); refreshSpinUI(); }
function grantSpinChance(n, reason) { setSpinChances(getSpinChances() + n); }
function refreshSpinUI() { const e = document.getElementById('spinChancesEl'); if (e) e.textContent = String(getSpinChances()); }
function openSpinWheel() { refreshSpinUI(); showScreen('spin'); }
function doSpin() {
  if (getSpinChances() <= 0) { alert('No spin chances. Buy coins to get 1 chance.'); return; }
  setSpinChances(getSpinChances() - 1);
  const prize = SPIN_PRIZES[Math.floor(Math.random() * SPIN_PRIZES.length)];
  const wheel = document.getElementById('wheelCircle');
  if (wheel) wheel.style.transform = 'rotate(' + (360 * 5 + Math.floor(Math.random() * 360)) + 'deg)';
  setTimeout(function() {
    document.getElementById('spinResult').textContent = 'You won: ' + prize;
    if (typeof prize === 'number') { updateCoins((currentUser.coins || 0) + prize, 'Spin win'); }
  }, 3000);
}
function sendGift(a) {
  if (!currentUser) return;
  if ((currentUser.coins || 0) < a) { alert('Not enough coins. You need ' + a + ' coins.'); showScreen('wallet'); return; }
  updateCoins(currentUser.coins - a, 'Gift');
  logCoinTx('gift', -a, 0, 'GIFT-' + Date.now(), 'Gift to host');
  addNotification('Gift Sent', 'You sent ' + a + ' coins gift.');
}
function addNotification(t, m) {
  const l = document.getElementById('notifList');
  if (!l) return;
  const d = document.createElement('div');
  d.className = 'notif-item';
  d.innerHTML = '<b>' + t + '</b><br>' + m + '<br><small>Just now</small>';
  l.prepend(d);
}
function openRegionSheet() {
  const m = document.getElementById('regionModal');
  if (m) m.classList.add('open');
  const g = document.getElementById('regionGrid');
  if (g) g.innerHTML = Object.keys(COUNTRY_FLAGS).map(function(c) { return '<button class="region-btn" onclick="selectRegion(\'' + c + '\')">' + COUNTRY_FLAGS[c] + ' ' + c + '</button>'; }).join('');
}
function closeRegionSheet() {
  const m = document.getElementById('regionModal');
  if (m) m.classList.remove('open');
}
function selectRegion(c) { closeRegionSheet(); alert('Region: ' + c); }
function logout() { localStorage.clear(); currentUser = null; showScreen('splash'); }
async function getLiveKitToken(room, username) {
  const url = (window.TOKEN_SERVER || '') + '/api/token';
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ room: room, username: username }) });
  const j = await r.json();
  return j.token;
}
async function startCall(host) {
  if (!currentUser) { alert('Please log in first.'); showScreen('splash'); return; }
  if ((currentUser.coins || 0) < COINS_PER_MINUTE) { alert('You need at least 200 Coins for 1 minute video call. You have ' + (currentUser.coins || 0) + ' coins. Please buy coins.'); showScreen('wallet'); return; }
  currentHost = host;
  document.getElementById('callHostName').textContent = 'Video Call - ' + (host.name || 'Girl');
  document.getElementById('callStatus').textContent = 'Connecting...';
  showScreen('call');
  callSeconds = 0;
  clearInterval(callInterval);
  callInterval = setInterval(async function() {
    callSeconds++;
    const mm = String(Math.floor(callSeconds / 60)).padStart(2, '0');
    const ss = String(callSeconds % 60).padStart(2, '0');
    const t = document.getElementById('callTimer');
    if (t) t.textContent = mm + ':' + ss;
    if (callSeconds % 60 === 0) {
      if ((currentUser.coins || 0) < COINS_PER_MINUTE) { alert('Coins finished. Call will end.'); endCall(); return; }
      updateCoins(currentUser.coins - COINS_PER_MINUTE, 'Call minute');
      await logCoinTx('call', -COINS_PER_MINUTE, 0, 'CALL-' + Date.now(), '1 min video call');
      if ((currentUser.coins || 0) < LOW_BALANCE_WARN) alert('Low balance: You have ' + currentUser.coins + ' coins left. Please top up.');
    }
  }, 1000);
  try {
    const token = await getLiveKitToken('call-' + currentUser.id, currentUser.name || 'User');
    if (window.LivekitClient && token) { lkRoom = new window.LivekitClient.Room(); await lkRoom.connect(window.TOKEN_SERVER, token); }
  } catch (e) { console.log('LiveKit connect failed, video mode', e); }
}
function toggleMute() { isMuted = !isMuted; alert(isMuted ? 'Muted' : 'Unmuted'); }
function toggleCam() { isCamOff = !isCamOff; alert(isCamOff ? 'Camera off' : 'Camera on'); }
function endCall() {
  clearInterval(callInterval);
  if (lkRoom) { try { lkRoom.disconnect(); } catch (e) {} lkRoom = null; }
  addNotification('Call Ended', 'Your video call ended.');
  showScreen('home');
}
function endLive() { clearInterval(liveInterval); isLiveBroadcasting = false; showScreen('live'); }
function leaveWatchLive() { watchingHost = null; showScreen('live'); }
document.addEventListener('DOMContentLoaded', function() {
  const saved = localStorage.getItem('frigurl_coins');
  if (saved) updateCoins(Number(saved), 'Load');
  refreshSpinUI();
});
