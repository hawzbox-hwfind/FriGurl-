// FriGurl APP - Login / Hosts / Chat / Video
// Config (TOKEN_SERVER, SUPABASE_URL, SUPABASE_KEY) dey inside config.js
// Payment (buyCoins) dey inside paystack.js - no touch am here

let lkRoom = null;
async function getLiveKitToken(room, username){
  const res = await fetch(`${TOKEN_SERVER}/api/token?room=${encodeURIComponent(room)}&username=${encodeURIComponent(username)}`);
  const data = await res.json();
  if(!data.token) throw new Error(data.error||'No token');
  return data;
}
let currentUser=null, allHosts=[], filteredHosts=[], currentHost=null, followingIds=[], chatListData=[], callInterval=null, callSeconds=0, localStream=null, isMuted=false, isCamOff=false, homeTab='hot', selGender='', selPref='women', prefFilter='women', viewingHost=null;
let chatChannel = null;
let supabaseClient=null;
try{ supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY); }catch(e){ console.log(e); }

function showScreen(id){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  var el=document.getElementById(id); if(el) el.classList.add('active');
  var nav=document.getElementById('globalNav');
  var noNav=['splash','login','onboarding','call'].includes(id);
  if(nav) nav.style.display = noNav ? 'none' : 'flex';
  if(id==='profile') fillProfile();
  if(id==='chats') renderChatList();
}
function goTo(id){
  showScreen(id);
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  var map={home:'nav-home',chats:'nav-chats',profile:'nav-profile',wallet:'nav-profile'};
  var nid=map[id]; if(nid){ var e=document.getElementById(nid); if(e) e.classList.add('active'); }
}
function goToLive(){ homeTab='hot'; goTo('home'); filterHosts(); document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active')); var e=document.getElementById('nav-live'); if(e) e.classList.add('active'); }
function goToFollowing(){ homeTab='following'; goTo('home'); filterHosts(); }
function goBackToHome(){ goTo('home'); }
function closeModal(id){ document.getElementById(id).classList.remove('open'); }
function openRegionSheet(){ document.getElementById('regionModal').classList.add('open'); }
function setRegionFilter(c){ document.getElementById('countryFilter').value=c; closeModal('regionModal'); filterHosts(); }
function openInfo(type){
  var t=document.getElementById('infoTitle'), b=document.getElementById('infoBody');
  if(type==='terms'){ t.innerText='Terms & Conditions'; b.innerText='Welcome to FriGurl.\n\n1. You must be 18 years or older.\n2. Please be kind and respectful. Harassment is not allowed.\n3. Sexual content and nudity are not allowed.\n4. Only real profiles are allowed.\n5. Coins are used for gifts and video calls.'; }
  else { t.innerText='Privacy Policy'; b.innerText='Your privacy matters.\n\n1. We only collect the name and contact details you provide.\n2. Video calls are private and are not recorded.\n3. Please never share your password.\n4. We do not sell your data.'; }
  document.getElementById('infoModal').classList.add('open');
}
function switchAuth(type){
  document.querySelectorAll('.auth-tab').forEach(t=>t.classList.remove('active'));
  document.getElementById('authEmail').style.display='none';
  document.getElementById('authGoogle').style.display='none';
  document.getElementById('authFast').style.display='none';
  if(type==='email'){ document.getElementById('tabEmail').classList.add('active'); document.getElementById('authEmail').style.display='block'; }
  if(type==='google'){ document.getElementById('tabGoogle').classList.add('active'); document.getElementById('authGoogle').style.display='block'; }
  if(type==='fast'){ document.getElementById('tabFast').classList.add('active'); document.getElementById('authFast').style.display='block'; }
}
function togglePassword(){
  var inp=document.getElementById('emailPassword'); var icon=document.getElementById('eyeIcon');
  if(inp.type==='password'){ inp.type='text'; icon.innerHTML='<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z"/><line x1="3" y1="3" x2="21" y2="21"/><circle cx="12" cy="12" r="3"/>'; }
  else { inp.type='password'; icon.innerHTML='<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z"/><circle cx="12" cy="12" r="3"/>'; }
}
function selectGender(g){ selGender=g; document.querySelectorAll('.gender-grid .gender-opt').forEach(e=>e.classList.remove('active')); var el=document.getElementById('gender-'+g); if(el) el.classList.add('active'); }
function selectPref(p){ selPref=p; document.querySelectorAll('.pref-grid .gender-opt').forEach(e=>e.classList.remove('active')); var el=document.getElementById('pref-'+p); if(el) el.classList.add('active'); }
function setPrefFilter(p){ prefFilter=p; homeTab='hot'; if(currentUser){ currentUser.preference=p; localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); } filterHosts(); }
function setHomeTab(tab, el){ homeTab=tab; filterHosts(); }
function filterByRegion(r){ document.getElementById('countryFilter').value=''; filterHosts(); }
function editMyProfile(){ document.getElementById('editName').scrollIntoView(); }
function showInvite(){ alert("Your invitation code: FRIGURL-" + (currentUser?.id||'').toString().slice(-6).toUpperCase() + "\nShare it, earn Diamonds when friends join."); }
function showCallRecord(){ alert("Call record: " + (callSeconds? Math.floor(callSeconds/60)+" min total this session" : "No calls yet. Start a Random Match.")); }
function showMyStories(){ alert("My stories: No stories yet. Post from your Host Profile."); }
function openSupportChat(){ alert("Customer service: Hello! How can we help you? Send us a message here and we will reply."); }// --- LOGIN / ONBOARDING ---
async function saveOnboarding(){
  var age=parseInt(document.getElementById('onAge').value||'0');
  var country=document.getElementById('onCountry').value;
  if(!selGender){ document.getElementById('onboardMsg').innerText="Please select You Are - Female, Male or Other."; return; }
  if(!age || age<18){ document.getElementById('onboardMsg').innerText="You must be 18 or older to use FriGurl."; return; }
  currentUser.gender=selGender; currentUser.age=age; currentUser.country=country; currentUser.preference=selPref; prefFilter=selPref;
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); updateMeUI();
  try{ if(!String(currentUser.id).startsWith('guest_')) await supabaseClient.from('profiles').update({gender:selGender, age:age, country:country, preference:selPref}).eq('id',currentUser.id); }catch(e){}
  goTo('home'); await loadHosts();
}
function openHostRegister(){
  if(!currentUser){ alert("Please log in first."); showScreen('login'); return; }
  showScreen('hostRegister');
  if(currentUser){
    document.getElementById('hostName').value=currentUser.name||'';
    document.getElementById('hostGender').value=currentUser.gender||'female';
    document.getElementById('hostAge').value=currentUser.age||'';
    document.getElementById('hostCountry').value=currentUser.country||'Nigeria';
    document.getElementById('hostHometown').value=currentUser.hometown||'Lagos';
    document.getElementById('hostHeight').value=currentUser.height||'163cm';
    document.getElementById('hostWeight').value=currentUser.weight||'65-70KG';
    document.getElementById('hostJob').value=currentUser.job||'Business Management';
    document.getElementById('hostBio').value=currentUser.bio||'';
  }
}
async function submitHostRegister(){
  var name=document.getElementById('hostName').value.trim()||currentUser.name;
  var gender=document.getElementById('hostGender').value;
  var age=parseInt(document.getElementById('hostAge').value||'0');
  var country=document.getElementById('hostCountry').value;
  var hometown=document.getElementById('hostHometown').value.trim()||'Lagos';
  var height=document.getElementById('hostHeight').value.trim()||'163cm';
  var weight=document.getElementById('hostWeight').value.trim()||'65-70KG';
  var job=document.getElementById('hostJob').value.trim()||'Business Management';
  var bio=document.getElementById('hostBio').value.trim();
  var photo=document.getElementById('hostPhoto').value.trim();
  var agree=document.getElementById('hostAgree').checked;
  var msg=document.getElementById('hostMsg');
  if(!age || age<18){ msg.innerText="You must be 18 or older to become a Host."; return; }
  if(!agree){ msg.innerText="Please agree to Host Rules to continue."; return; }
  currentUser.name=name; currentUser.gender=gender; currentUser.age=age; currentUser.country=country; currentUser.hometown=hometown; currentUser.height=height; currentUser.weight=weight; currentUser.job=job; currentUser.bio=bio;
  if(photo) currentUser.avatar=photo;
  currentUser.is_host=true; currentUser.is_online=true;
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); updateMeUI();
  try{ if(!String(currentUser.id).startsWith('guest_')) await supabaseClient.from('profiles').update({name:name, gender:gender, age:age, country:country, hometown:hometown, height:height, weight:weight, job:job, bio:bio, avatar:photo||currentUser.avatar, is_host:true, is_online:true}).eq('id',currentUser.id); }catch(e){}
  msg.innerText="Congratulations! You are now a Host. You will appear on Home.";
  setTimeout(async()=>{ await loadHosts(); goTo('home'); },800);
}
async function handleEmailLogin(){
  const btn=document.getElementById('emailLoginBtn');
  const name=document.getElementById('emailName').value.trim();
  const email=document.getElementById('emailInput').value.trim();
  const password=document.getElementById('emailPassword').value.trim();
  const msg=document.getElementById('emailMsg');
  if(!email||!password){ msg.innerText="Please enter your email and password."; return; }
  if(password.length<6){ msg.innerText="Password must contain at least 6 characters."; return; }
  btn.disabled=true; btn.innerText="Please wait..."; msg.innerText="Verifying your account...";
  try{
    let {data:signIn} = await supabaseClient.auth.signInWithPassword({email, password});
    if(signIn && signIn.user){ await syncProfileFromAuth(signIn.user, name || email.split('@')[0]); afterLogin(); return; }
    let {data:signUp, error:signUpError} = await supabaseClient.auth.signUp({email, password});
    if(signUpError) throw signUpError;
    if(signUp.user){ await syncProfileFromAuth(signUp.user, name || email.split('@')[0]); afterLogin(); }
  }catch(e){ msg.innerText="Error: "+e.message; }
  finally { btn.disabled=false; btn.innerText="Continue with Email"; }
}
async function syncProfileFromAuth(authUser, displayName){
  try{
    let {data:existing} = await supabaseClient.from('profiles').select('*').eq('phone', authUser.email).maybeSingle();
    if(existing){ currentUser=existing; }
    else {
      let {data:newUser, error} = await supabaseClient.from('profiles').insert([{phone:authUser.email, name:displayName, password:'oauth', coins:250, email:authUser.email}]).select().single();
      if(!error && newUser) currentUser=newUser;
      else currentUser={id:'local-'+Date.now(), name:displayName, email:authUser.email, phone:authUser.email, coins:250, diamonds:0, country:'Nigeria', gender:'female', preference:'women'};
    }
  }catch(e){ currentUser={id:'local-'+Date.now(), name:displayName, email:authUser.email, coins:250, diamonds:0, country:'Nigeria', gender:'female', preference:'women'}; }
  if(currentUser){
    if(!currentUser.gender) currentUser.gender='female';
    if(!currentUser.preference) currentUser.preference='women';
    localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); updateMeUI();
  }
}
async function handleGoogleLogin(){
  const msg=document.getElementById('googleMsg'); msg.innerText="Opening Google...";
  try{ const {error} = await supabaseClient.auth.signInWithOAuth({ provider:'google', options:{ redirectTo: window.location.origin + window.location.pathname } }); if(error) throw error; }
  catch(e){ msg.innerText="Error: "+e.message; }
}
async function handleFastLogin(){
  const btn=document.getElementById('fastLoginBtn');
  const name=document.getElementById('fastName').value.trim();
  const msg=document.getElementById('fastMsg');
  if(!name){ msg.innerText="Please enter a display name to continue."; return; }
  btn.disabled=true; btn.innerText="Please wait..."; msg.innerText="Creating your guest account...";
  try{
    const guestId='guest_'+Date.now()+'_'+Math.floor(Math.random()*1000);
    let newUser=null;
    try{ let res=await supabaseClient.from('profiles').insert([{phone:guestId, name:name, password:'guest', coins:250}]).select().single(); if(res.error) throw res.error; newUser=res.data; }
    catch(dbErr){ newUser={id:guestId, name:name, phone:guestId, password:'guest', coins:250, diamonds:0, country:'Nigeria', gender:'male', preference:'women', is_guest:true}; }
    currentUser=newUser;
    if(!currentUser.gender) currentUser.gender='male';
    if(!currentUser.preference) currentUser.preference='women';
    localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); updateMeUI(); afterLogin();
  }catch(e){ msg.innerText="Error: "+e.message; btn.disabled=false; btn.innerText="Fast Login"; }
}
function afterLogin(){
  if(!currentUser.gender || !currentUser.preference || !currentUser.age){
    selGender=currentUser.gender||''; selPref=currentUser.preference||'women'; prefFilter=selPref; showScreen('onboarding'); return;
  }
  prefFilter=currentUser.preference; goTo('home'); loadHosts();
}
function updateMeUI(){
  if(!currentUser) return;
  document.getElementById('myName').innerText=currentUser.name;
  document.getElementById('myAvatar').innerText=currentUser.name.charAt(0).toUpperCase();
  document.getElementById('myCountryLabel').innerText=currentUser.country||'Nigeria';
  document.getElementById('myCoins').innerText=currentUser.coins;
  document.getElementById('myDiamonds').innerText=currentUser.diamonds||0;
  document.getElementById('walletCoins').innerText=currentUser.coins;
  document.getElementById('walletDiamonds').innerText=currentUser.diamonds||0;
  document.getElementById('callCoins').innerText=currentUser.coins;
}
async function updateCoins(n){
  currentUser.coins=n; updateMeUI();
  try{ if(supabaseClient && !String(currentUser.id).startsWith('guest_')) await supabaseClient.from('profiles').update({coins:n}).eq('id',currentUser.id); }catch(e){}
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser));
}
function fillProfile(){
  if(!currentUser) return;
  document.getElementById('profileAvatar').innerText=currentUser.name.charAt(0).toUpperCase();
  document.getElementById('profileNameLabel').innerText=currentUser.name;
  document.getElementById('profileIDLabel').innerText="ID:"+(currentUser.id? String(currentUser.id).slice(-9).padStart(9,'0') : '244278537');
  document.getElementById('profileDiamondsBig').innerText=currentUser.diamonds||55;
  document.getElementById('editName').value=currentUser.name;
  document.getElementById('editGender').value=currentUser.gender||'female';
  document.getElementById('editPref').value=currentUser.preference||'women';
  document.getElementById('editCountry').value=currentUser.country||'Nigeria';
  document.getElementById('editBio').value=currentUser.bio||'';
}
async function saveProfile(){
  if(!currentUser) return;
  const n=document.getElementById('editName').value.trim()||currentUser.name;
  const g=document.getElementById('editGender').value;
  const pr=document.getElementById('editPref').value;
  const c=document.getElementById('editCountry').value.trim()||'Nigeria';
  const b=document.getElementById('editBio').value.trim();
  currentUser.name=n; currentUser.gender=g; currentUser.preference=pr; prefFilter=pr; currentUser.country=c; currentUser.bio=b;
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); updateMeUI(); fillProfile();
  document.getElementById('profileMsg').innerText="Profile saved!"; filterHosts();
  try{ if(!String(currentUser.id).startsWith('guest_')) await supabaseClient.from('profiles').update({name:n,gender:g,preference:pr,country:c,bio:b}).eq('id',currentUser.id); }catch(e){}
}
// --- HOSTS ---
function filterHosts(){
  const q=(document.getElementById('searchInput').value||'').toLowerCase();
  const country=document.getElementById('countryFilter').value;
  let list=[...allHosts];
  if(homeTab==='following') list=list.filter(h=>followingIds.includes(h.id));
  if(prefFilter==='women') list=list.filter(h=>h.gender==='female' || !h.gender);
  if(prefFilter==='men') list=list.filter(h=>h.gender==='male');
  if(q) list=list.filter(h=>h.name.toLowerCase().includes(q));
  if(country) list=list.filter(h=>(h.country||'Nigeria')===country);
  filteredHosts=list; renderHosts();
}
async function loadHosts(){
  let data=[];
  try{ if(supabaseClient){ let res=await supabaseClient.from('profiles').select('*').eq('is_host',true).eq('is_online',true); if(res.data) data=res.data; } }catch(e){}
  let localHosts=[];
  try{ let saved=localStorage.getItem('frigurl_hosts'); if(saved) localHosts=JSON.parse(saved); }catch(e){}
  let merged=[...data];
  localHosts.forEach(h=>{ if(!merged.find(x=>x.id===h.id)) merged.push(h); });
  if(currentUser && currentUser.is_host){ if(!merged.find(x=>x.id===currentUser.id)) merged.push(currentUser); }
  allHosts=merged.filter(h=>h.id!==currentUser?.id);
  filterHosts(); buildChatList();
}
function renderHosts(){
  const grid=document.getElementById('hostsGrid'); if(!grid) return;
  if(filteredHosts.length===0){ grid.innerHTML=`<div style="grid-column:1/3;text-align:center;padding:36px 16px"><h3 style="font-size:17px">No Hosts Are Online Yet</h3><p style="font-size:13px;opacity:.7;margin-top:6px;line-height:1.6">No real hosts for this filter yet.<br>Be the first to go live - you will appear here.</p><button onclick="openHostRegister()" class="btn btn-pink" style="margin-top:14px">Become a Host and Go Live</button></div>`; return; }
  grid.innerHTML=filteredHosts.map(h=>`<div class="host-card" onclick="openFullProfile('${h.id}')"><img src="${h.avatar||'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400'}"><div style="position:absolute;top:10px;left:10px;z-index:3"><div style="display:flex;align-items:center;gap:6px"><span class="flag"><i></i><i></i><i></i></span><b style="font-size:14px;text-shadow:0 1px 4px #000">${h.name}</b></div><div style="display:flex;align-items:center;gap:4px;font-size:12px;margin-top:3px;text-shadow:0 1px 4px #000"><svg width="13" height="13" viewBox="0 0 24 24" fill="#FFD700"><circle cx="12" cy="12" r="10"/></svg> 10 Coins / Minute</div></div><div class="online-dot"></div>${Math.random()<0.3?'<div class="recharge-badge">Recharge</div>':''}<div class="video-circle" onclick="event.stopPropagation();startCallById('${h.id}')"><svg width="26" height="26" viewBox="0 0 24 24" fill="white"><rect x="2" y="5" width="14" height="14" rx="3"/><path d="M16 10l5-3v10l-5-3"/></svg></div></div>`).join('');
}
function openFullProfile(id){
  viewingHost=allHosts.find(h=>h.id===id); if(!viewingHost) return;
  document.getElementById('upAvatar').src=viewingHost.avatar||'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400';
  document.getElementById('upName').innerText=viewingHost.name;
  document.getElementById('upAgeBadge').innerText=viewingHost.age||26;
  document.getElementById('upIP').innerText=(viewingHost.hometown||'Asaba')+", "+(viewingHost.country||'Nigeria');
  document.getElementById('upHometown').innerText=viewingHost.hometown||'Lagos';
  document.getElementById('upID').innerText=String(viewingHost.id).slice(-8).padStart(8,'0');
  document.getElementById('upHeight').innerText=viewingHost.height||'163cm';
  document.getElementById('upWeight').innerText=viewingHost.weight||'65-70KG';
  document.getElementById('upJob').innerText=viewingHost.job||'Business Management';
  var traits=viewingHost.traits||['Hard-working','Foodie','Cute pie','Goddess'];
  document.getElementById('upTraits').innerHTML=traits.map(t=>`<span class="trait-chip">${t}</span>`).join('');
  var fb=document.getElementById('followBtn'); fb.innerText = followingIds.includes(viewingHost.id) ? "Following" : "+ Follow";
  showScreen('userProfile');
}
function toggleFollow(){
  if(!viewingHost) return;
  var i=followingIds.indexOf(viewingHost.id);
  if(i>=0) followingIds.splice(i,1); else followingIds.push(viewingHost.id);
  localStorage.setItem('frigurl_following', JSON.stringify(followingIds));
  document.getElementById('followBtn').innerText = followingIds.includes(viewingHost.id) ? "Following" : "+ Follow";
}
function sayHiFromProfile(){ if(!viewingHost) return; openChatWith(viewingHost); }
function videoFromProfile(){ if(!viewingHost) return; startCall(viewingHost); }
function startCallById(id){ var h=allHosts.find(x=>x.id===id); if(h) startCall(h); }
// --- REAL CHAT - Supabase messages + realtime ---
async function buildChatList(){
  try{
    var {data} = await supabaseClient.from('messages').select('*').or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`).order('created_at', {ascending:false}).limit(100);
    var seen={}; var list=[];
    (data||[]).forEach(m=>{
      var otherId = String(m.sender_id)===String(currentUser.id) ? String(m.receiver_id) : String(m.sender_id);
      if(!seen[otherId]){ seen[otherId]=true; var h=allHosts.find(x=>String(x.id)===otherId); list.push({id:otherId, name:h?h.name:'Host', avatar:h?h.avatar:'', country:h?h.country:'Nigeria', last:m.text, time:"Now", unread:0}); }
    });
    if(list.length===0){ try{ var saved=JSON.parse(localStorage.getItem('frigurl_chats')||'[]'); list=saved; }catch(e){} }
    chatListData=list;
  }catch(e){}
  renderChatList();
}
function renderChatList(){
  var el=document.getElementById('chatList'); if(!el) return;
  if(chatListData.length===0){ el.innerHTML=`<p style="text-align:center;opacity:.6;padding:20px;font-size:13px">No messages yet.<br>Tap a host on Home and Say Hi.</p>`; return; }
  el.innerHTML=chatListData.map(c=>`<div class="chat-row" onclick="openChatById('${c.id}')"><div class="chat-avatar"><img src="${c.avatar||''}">${c.unread?`<span class="unread">${c.unread}</span>`:''}</div><div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;align-items:center"><b style="display:flex;gap:6px;align-items:center"><span class="flag"><i></i><i></i><i></i></span>${c.name}</b><span style="font-size:11px;opacity:.5">${c.time}</span></div><p style="font-size:12.5px;opacity:.6;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${c.last}</p></div></div>`).join('');
  var total=chatListData.reduce((a,c)=>a+c.unread,0);
  var badge=document.getElementById('navChatBadge'); if(badge) badge.innerText = total>99?"99+":total;
}
function openChatById(id){ var h=allHosts.find(x=>x.id===id) || chatListData.find(x=>x.id===id); if(h) openChatWith(h); }
function openChatWith(host){
  currentHost=host;
  document.getElementById('cdAvatar').innerText=host.name.charAt(0).toUpperCase();
  document.getElementById('cdName').innerText=host.name;
  document.getElementById('chatMessages').innerHTML=`<p style="text-align:center;opacity:.6;font-size:12px">Loading real messages...</p>`;
  var c=chatListData.find(x=>x.id===host.id); if(c) c.unread=0; renderChatList();
  showScreen('chatDetail'); loadRealMessages();
  if(chatChannel){ try{ supabaseClient.removeChannel(chatChannel); }catch(e){} }
  chatChannel = supabaseClient.channel('chat-'+currentUser.id).on('postgres_changes', {event:'INSERT', schema:'public', table:'messages'}, payload=>{
    var m=payload.new; if(!currentHost) return;
    var otherId=String(currentHost.id);
    if(String(m.sender_id)===otherId || String(m.receiver_id)===otherId){ addMessageToUI(m.text, String(m.sender_id)===String(currentUser.id)); }
  }).subscribe();
}
async function loadRealMessages(){
  if(!currentHost) return;
  try{
    var {data} = await supabaseClient.from('messages').select('*').or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${currentHost.id}),and(sender_id.eq.${currentHost.id},receiver_id.eq.${currentUser.id})`).order('created_at', {ascending:true}).limit(100);
    var box=document.getElementById('chatMessages'); box.innerHTML='';
    if(!data || data.length===0){ box.innerHTML=`<div style="background:#ff2e7a;padding:9px 12px;border-radius:12px;margin-bottom:8px;display:inline-block;font-size:13px">Hello ${currentUser?.name||'there'}! Would you like to start a video chat?</div>`; return; }
    data.forEach(m=>addMessageToUI(m.text, String(m.sender_id)===String(currentUser.id)));
  }catch(e){}
}
function addMessageToUI(text, isMine){
  var box=document.getElementById('chatMessages'); if(!box) return;
  if(box.innerHTML.includes('Loading real messages')) box.innerHTML='';
  box.innerHTML += isMine ? `<div style="text-align:right;margin:6px 0"><span style="background:#222;padding:8px 12px;border-radius:12px;display:inline-block;font-size:13px">${text}</span></div>` : `<div style="margin:6px 0"><span style="background:#ff2e7a;padding:8px 12px;border-radius:12px;display:inline-block;font-size:13px">${text}</span></div>`;
  box.scrollTop=box.scrollHeight;
}
async function sendMessage(){
  let inp=document.getElementById('chatInput'); if(!inp.value.trim() || !currentHost) return;
  var v=inp.value.trim(); inp.value=''; addMessageToUI(v, true);
  try{
    await supabaseClient.from('messages').insert([{sender_id:String(currentUser.id), receiver_id:String(currentHost.id), text:v}]);
    var c=chatListData.find(x=>x.id===currentHost?.id);
    if(c){ c.last=v; localStorage.setItem('frigurl_chats', JSON.stringify(chatListData)); renderChatList(); }
  }catch(e){ alert("Could not send: "+e.message); }
}
function sendModalMessage(){
  let inp=document.getElementById('chatModalInput'); if(!inp.value.trim()) return;
  document.getElementById('chatModalMessages').innerHTML+=`<div style="text-align:right;margin:6px 0"><span style="background:#222;padding:8px 12px;border-radius:12px;display:inline-block;font-size:13px">${inp.value}</span></div>`; inp.value='';
}
function openChats(){ goTo('chats'); }
function openChatFromCall(){ if(currentHost) openChatWith(currentHost); }
function videoFromChat(){ if(currentHost) startCall(currentHost); }

// --- VIDEO CALL - LiveKit ---
async function startRandom(){
  await loadHosts();
  if(filteredHosts.length===0){ alert("No hosts are online yet for your preference. Try Everyone filter or Become Host."); return; }
  startCall(filteredHosts[Math.floor(Math.random()*filteredHosts.length)]);
}
async function startCall(host){
  currentHost=host;
  document.getElementById('callWith').innerText=host.name;
  document.getElementById('callWith2').innerText=host.name;
  showScreen('call');
  const ph=document.getElementById('remotePlaceholder'); if(ph) ph.style.display='block';
  const roomName = "frigurl-" + [String(currentUser.id), String(host.id)].sort().join("-").slice(0,50);
  const username = (currentUser.name||"Guest").replace(/[^a-zA-Z0-9]/g,"") || "Guest";
  try{
    const { token, url } = await getLiveKitToken(roomName, username);
    lkRoom = new LivekitClient.Room();
    lkRoom.on(LivekitClient.RoomEvent.TrackSubscribed, (track) => {
      if(track.kind === 'video'){ const el=document.getElementById('remoteVideo'); if(el){ track.attach(el); if(ph) ph.style.display='none'; } }
      if(track.kind === 'audio'){ track.attach(document.createElement('audio')); }
    });
    lkRoom.on(LivekitClient.RoomEvent.TrackUnsubscribed, (track)=>{ track.detach(); });
    await lkRoom.connect(url, token);
    await lkRoom.localParticipant.enableCameraAndMicrophone();
    const localEl=document.getElementById('localVideo');
    for(const pub of lkRoom.localParticipant.videoTrackPublications.values()){ if(pub.track && localEl) pub.track.attach(localEl); }
  }catch(e){ alert("Could not join video call. "+e.message); }
  callSeconds=0; clearInterval(callInterval);
  callInterval=setInterval(async()=>{
    callSeconds++;
    let m=String(Math.floor(callSeconds/60)).padStart(2,'0');
    let s=String(callSeconds%60).padStart(2,'0');
    document.getElementById('callTimer').innerText=m+":"+s;
    if(callSeconds%60===0){
      if(currentUser.coins<10){ alert("You are out of coins. Please top up."); endCall(); return; }
      await updateCoins(currentUser.coins-10);
    }
  },1000);
}
function toggleMute(){
  isMuted=!isMuted;
  if(lkRoom){ lkRoom.localParticipant.audioTrackPublications.forEach(p=>{ if(p.track){ if(isMuted) p.track.mute(); else p.track.unmute(); } }); }
  if(localStream) localStream.getAudioTracks().forEach(t=>t.enabled=!isMuted);
}
function toggleCamera(){
  isCamOff=!isCamOff;
  if(lkRoom){ lkRoom.localParticipant.videoTrackPublications.forEach(p=>{ if(p.track){ if(isCamOff) p.track.mute(); else p.track.unmute(); } }); }
  if(localStream) localStream.getVideoTracks().forEach(t=>t.enabled=!isCamOff);
}
async function nextPerson(){ endCall(false); setTimeout(()=>startRandom(),300); }
function endCall(goHome=true){
  clearInterval(callInterval);
  if(lkRoom){ try{ lkRoom.disconnect(); }catch(e){} lkRoom=null; }
  if(localStream){ localStream.getTracks().forEach(t=>t.stop()); localStream=null; }
  const rv=document.getElementById('remoteVideo'); if(rv) rv.srcObject=null;
  if(goHome) goTo('home');
}
async function sendGift(a){
  if(currentUser.coins<a){ alert("You do not have enough coins."); goTo('wallet'); return; }
  await updateCoins(currentUser.coins-a);
  alert(`You sent a ${a} coin gift to ${currentHost?.name||'host'}`);
}

// --- WALLET / LUCKY / LOGOUT ---
async function luckyDraw(){
  let win=[10,20,50,100][Math.floor(Math.random()*4)];
  await updateCoins(currentUser.coins+win);
  document.getElementById('luckyMsg').innerText=`You won ${win} coins!`;
  document.getElementById('luckyChances').innerText="0";
}
function logout(){
  localStorage.removeItem('frigurl_user'); currentUser=null;
  if(supabaseClient) supabaseClient.auth.signOut();
  showScreen('login');
}

// --- STARTUP ---
document.addEventListener('DOMContentLoaded', function(){
  var btn=document.getElementById('getStartedBtn');
  if(btn) btn.onclick=function(){ showScreen('login'); };
});
window.addEventListener('load', async()=>{
  try{ followingIds=JSON.parse(localStorage.getItem('frigurl_following')||'[]'); }catch(e){}
  if(supabaseClient){
    const {data:{session}} = await supabaseClient.auth.getSession();
    if(session && session.user){ await syncProfileFromAuth(session.user, session.user.user_metadata?.full_name || session.user.email.split('@')[0]); afterLogin(); return; }
  }
  let saved=localStorage.getItem('frigurl_user');
  if(saved){
    try{
      currentUser=JSON.parse(saved); updateMeUI();
      if(!currentUser.gender || !currentUser.preference || !currentUser.age){
        showScreen('onboarding');
        if(currentUser.gender) selectGender(currentUser.gender);
        if(currentUser.preference) selectPref(currentUser.preference);
      } else { prefFilter=currentUser.preference; goTo('home'); await loadHosts(); }
    }catch(e){ showScreen('splash'); }
  } else { showScreen('splash'); }
});
