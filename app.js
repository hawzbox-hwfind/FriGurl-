let lkRoom = null;
async function getLiveKitToken(room, username){
  const res = await fetch(`${TOKEN_SERVER}/api/token?room=${encodeURIComponent(room)}&username=${encodeURIComponent(username)}`);
  const data = await res.json();
  if(!data.token) throw new Error(data.error || 'No token');
  return data;
}
let currentUser=null, allHosts=[], filteredHosts=[], currentHost=null, followingIds=[], chatListData=[], callInterval=null, callSeconds=0, localStream=null, isMuted=false, isCamOff=false, homeTab='hot', selGender='', selPref='women', prefFilter='women', viewingHost=null;
let chatChannel=null, supabaseClient=null, selectedCountry='', hostPhotoDataUrl='', isSpinning=false;
let liveRoom=null, liveInterval=null, liveSeconds=0, liveDiamonds=0, isLiveBroadcasting=false, watchingHost=null, watchRoom=null;
let selectedSupportCat='';
try{ supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY); }catch(e){ console.log(e); }
const COUNTRY_FLAGS = { 'Nigeria':'🇳🇬','Ghana':'🇬🇭','Kenya':'🇰🇪','South Africa':'🇿🇦','Cameroon':'🇨🇲','Ethiopia':'🇪🇹','Egypt':'🇪🇬','Morocco':'🇲🇦','Uganda':'🇺🇬','Tanzania':'🇹🇿','Zambia':'🇿🇲','Zimbabwe':'🇿🇼','Senegal':'🇸🇳','Ivory Coast':'🇨🇮','Angola':'🇦🇴','Rwanda':'🇷🇼','Botswana':'🇧🇼','Namibia':'🇳🇦','Algeria':'🇩🇿','Tunisia':'🇹🇳','Mali':'🇲🇱','DR Congo':'🇨🇩','Congo':'🇨🇬','Gabon':'🇬🇦','Benin':'🇧🇯','Togo':'🇹🇬','Sierra Leone':'🇸🇱','Liberia':'🇱🇷','Guinea':'🇬🇳','Burkina Faso':'🇧🇫','Niger':'🇳🇪','Chad':'🇹🇩','Sudan':'🇸🇩','South Sudan':'🇸🇸','Somalia':'🇸🇴','Eritrea':'🇪🇷','Djibouti':'🇩🇯','Burundi':'🇧🇮','Malawi':'🇲🇼','Mozambique':'🇲🇿','Madagascar':'🇲🇬','Mauritius':'🇲🇺','Seychelles':'🇸🇨','Cape Verde':'🇨🇻','Gambia':'🇬🇲','Guinea-Bissau':'🇬🇼','Equatorial Guinea':'🇬🇶','Central African Republic':'🇨🇫','Libya':'🇱🇾','Other':'🌍','': '🌍' };
function countryFlag(c){ return COUNTRY_FLAGS[c] || '🌍'; }
function showScreen(id){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  var el=document.getElementById(id); if(el) el.classList.add('active');
  var nav=document.getElementById('globalNav');
  var noNav=['splash','login','onboarding','call','liveStudio','watchLive'].includes(id);
  if(nav) nav.style.display = noNav ? 'none' : 'flex';
  if(id==='profile') fillProfile();
  if(id==='chats') renderChatList();
  if(id==='notifications') renderNotifications();
  if(id==='live') renderLive();
  if(id==='spinWheel') refreshSpinUI();
  if(id==='wallet') refreshSpinUI();
}
function goTo(id){
  if(id==='live'){ goToLive(); return; }
  showScreen(id);
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  var map={home:'nav-home',chats:'nav-chats',profile:'nav-profile',wallet:'nav-profile',notifications:'nav-chats',spinWheel:'nav-profile',editProfile:'nav-profile',hostRegister:'nav-profile',supportScreen:'nav-profile'};
  var nid=map[id]; if(nid){ var e=document.getElementById(nid); if(e) e.classList.add('active'); }
}
function goToLive(){ homeTab='live'; showScreen('live'); document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active')); var e=document.getElementById('nav-live'); if(e) e.classList.add('active'); renderLive(); }
function goBackToHome(){ setHomeTab('hot', document.getElementById('tabHomeBtn')); goTo('home'); filterHosts(); }
function closeModal(id){ var m=document.getElementById(id); if(m) m.classList.remove('open'); }
function openRegionSheet(){ document.getElementById('regionModal').classList.add('open'); }
function setRegionFilter(c){
  selectedCountry=c||'';
  var hidden=document.getElementById('countryFilter'); if(hidden) hidden.value=selectedCountry;
  var flag=document.getElementById('africaFlag'); if(flag) flag.innerText=countryFlag(selectedCountry);
  var flagLive=document.getElementById('africaFlagLive'); if(flagLive) flagLive.innerText=countryFlag(selectedCountry);
  closeModal('regionModal'); filterHosts(); renderLive();
}
function openInfo(type){
  var t=document.getElementById('infoTitle'), b=document.getElementById('infoBody');
  if(type==='terms'){ t.innerText='Terms & Conditions'; b.innerText='Welcome to FriGurl.\n\n1. You must be 18 years or older.\n2. Please be kind and respectful. Harassment is not allowed.\n3. Sexual content and nudity are not allowed.\n4. Only real profiles are allowed.\n5. Coins are used for gifts and video calls.'; }
  else { t.innerText='Privacy Policy'; b.innerText='Your privacy matters.\n\n1. We only collect the name and contact details you provide.\n2. Video calls are private and are not recorded.\n3. Please never share your password.\n4. We do not sell your data.'; }
  document.getElementById('infoModal').classList.add('open');
}
function switchAuth(type){
  document.querySelectorAll('.auth-tab').forEach(t=>t.classList.remove('active'));
  document.getElementById('authEmail').style.display='none'; document.getElementById('authGoogle').style.display='none'; document.getElementById('authFast').style.display='none';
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
function setHomeTab(tab, el){
  homeTab=tab;
  document.querySelectorAll('.home-tab').forEach(t=>t.classList.remove('active'));
  if(el) el.classList.add('active');
  else { var h=document.getElementById('tabHomeBtn'); var f=document.getElementById('tabFollowingBtn'); if(tab==='following'&&f) f.classList.add('active'); if(tab==='hot'&&h) h.classList.add('active'); }
  var liveEl=document.getElementById('live'); if(liveEl&&liveEl.classList.contains('active')) showScreen('home');
  filterHosts();
}
function showInvite(){ alert("Your invitation code: FRIGURL-" + (currentUser?.id||'').toString().slice(-6).toUpperCase() + "\nShare it and earn Coins when friends join."); }
function showCallRecord(){ alert("Call record: " + (callSeconds ? Math.floor(callSeconds/60)+" minutes total this session" : "No calls yet. Start a Random Match.")); }
function showMyStories(){ alert("My stories: No stories yet. Post from your Host Profile."); }
function getNotifications(){ try{ return JSON.parse(localStorage.getItem('frigurl_notifications')||'[]'); }catch(e){ return []; } }
function addNotification(title, message){ var list=getNotifications(); list.unshift({title,message,time:new Date().toLocaleString(),read:false}); list=list.slice(0,100); localStorage.setItem('frigurl_notifications', JSON.stringify(list)); renderChatList(); renderNotifications(); }
function openNotifications(){ var list=getNotifications(); list.forEach(n=>n.read=true); localStorage.setItem('frigurl_notifications', JSON.stringify(list)); showScreen('notifications'); renderNotifications(); renderChatList(); }
function renderNotifications(){
  var el=document.getElementById('notifList'); if(!el) return;
  var list=getNotifications();
  if(list.length===0){ el.innerHTML='<p style="text-align:center;opacity:.6;padding:24px">No notifications yet.</p>'; return; }
  el.innerHTML=list.map(n=>`<div class="card" style="margin-bottom:10px"><b>${n.title}</b><p style="font-size:13px;opacity:.85;margin-top:4px;line-height:1.5">${n.message}</p><p style="font-size:11px;opacity:.5;margin-top:6px">${n.time}</p></div>`).join('');
  var preview=document.getElementById('notifPreview'); if(preview&&list[0]) preview.innerText=list[0].title+': '+list[0].message;
  var unread=document.getElementById('notifUnread'); if(unread){ var c=list.filter(x=>!x.read).length; unread.innerText=c; unread.style.display=c?'flex':'none'; }
}
function clearNotifications(){ localStorage.setItem('frigurl_notifications','[]'); renderNotifications(); renderChatList(); }
function subscribeRealtime(){
  if(!supabaseClient) return;
  supabaseClient.channel('frigurl-live').on('postgres_changes',{event:'*',schema:'public',table:'live_sessions'},()=>{ renderLive(); }).subscribe();
  supabaseClient.channel('frigurl-msg').on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},(payload)=>{
    var m=payload.new; if(!currentUser) return;
    if(String(m.receiver_id)===String(currentUser.id) || String(m.sender_id)===String(currentUser.id)){ buildChatList(); if(currentHost && String(m.sender_id)===String(currentHost.id)){ addMessageToUI(m.text,false); } }
  }).subscribe();
}
function openSupportChat(){ openSupportScreen(); }
function openSupportScreen(){
  showScreen('supportScreen');
  document.getElementById('supportForm').style.display='none';
  document.getElementById('supportCategories').style.display='block';
  document.getElementById('supportTimeLabel').innerText = new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});
  renderSupportHistory();
}
function selectSupportCat(cat){ selectedSupportCat=cat; document.getElementById('supportCatLabel').innerText=cat; document.getElementById('supportCategories').style.display='none'; document.getElementById('supportForm').style.display='block'; }
function backToSupportCats(){ document.getElementById('supportForm').style.display='none'; document.getElementById('supportCategories').style.display='block'; }
async function submitSupportTicket(){
  var msg=document.getElementById('supportMsgInput').value.trim();
  if(!msg){ document.getElementById('supportMsg').innerText="Please describe your issue."; return; }
  document.getElementById('supportMsg').innerText="Sending...";
  try{ await supabaseClient.from('support_tickets').insert([{user_id:String(currentUser.id), user_name:currentUser.name, category:selectedSupportCat, message:msg}]); }catch(e){}
  document.getElementById('supportMsg').innerText="Sent! Our team will reply soon.";
  document.getElementById('supportMsgInput').value='';
  setTimeout(()=>{ backToSupportCats(); renderSupportHistory(); },800);
}
async function renderSupportHistory(){
  var el=document.getElementById('supportHistory'); if(!el) return;
  try{ var {data}=await supabaseClient.from('support_tickets').select('*').eq('user_id', String(currentUser.id)).order('created_at',{ascending:false}).limit(5);
    if(data && data.length) el.innerHTML='<h3 style="font-size:14px;margin-bottom:8px;color:#fff">Your recent tickets</h3>'+data.map(t=>`<div style="background:#1a1a1a;border:1px solid #333;border-radius:12px;padding:12px;margin-bottom:8px"><b style="font-size:13px;color:#fff">${t.category}</b><p style="font-size:13px;margin-top:4px;color:#fff">${t.message}</p><p style="font-size:11px;opacity:.5;margin-top:4px;color:#fff">${t.status} • ${new Date(t.created_at).toLocaleString()}</p></div>`).join('');
    else el.innerHTML='';
  }catch(e){}
}
function onGoLiveTapped(){
  if(!currentUser){ alert("Please log in first."); showScreen('login'); return; }
  if(!currentUser.is_host){
    if(confirm("You need to become a Host first to go live.\n\nTap OK to Become a Host now. It takes 1 minute.")){ openHostRegister(); }
    return;
  }
  openLiveStudio();
}
function openLiveStudio(){
  if(!currentUser) return;
  document.getElementById('liveStudioName').innerText=currentUser.name;
  document.getElementById('liveTitleInput').value = currentUser.name + " Live 💖";
  document.getElementById('liveStudioTitleLabel').innerText = document.getElementById('liveTitleInput').value;
  document.getElementById('liveViewerCount').innerText = "0";
  document.getElementById('liveDiamondCount').innerText = "0";
  document.getElementById('liveGiftFeed').innerHTML = "";
  document.getElementById('liveStudioChat').innerHTML = "";
  showScreen('liveStudio');
}
async function startLiveBroadcast(){
  if(!currentUser || !currentUser.is_host){ alert("Become a Host first."); openHostRegister(); return; }
  if(isLiveBroadcasting){ alert("You are already live."); return; }
  var title = document.getElementById('liveTitleInput').value.trim() || (currentUser.name + " Live 💖");
  document.getElementById('liveStudioTitleLabel').innerText = title;
  var roomName = "live-" + String(currentUser.id);
  var username = (currentUser.name||"Host").replace(/[^a-zA-Z0-9]/g,"") || "Host";
  try{
    const { token, url } = await getLiveKitToken(roomName, username);
    liveRoom = new LivekitClient.Room({ adaptiveStream:true, dynacast:true });
    await liveRoom.connect(url, token);
    await liveRoom.localParticipant.enableCameraAndMicrophone();
    const el=document.getElementById('livePreviewVideo');
    for(const pub of liveRoom.localParticipant.videoTrackPublications.values()){ if(pub.track&&el) pub.track.attach(el); }
    var ph=document.getElementById('livePreviewPlaceholder'); if(ph) ph.style.display='none';
  }catch(e){ alert("Could not start camera. "+e.message+" — you are still listed as live."); }
  isLiveBroadcasting=true; liveSeconds=0; liveDiamonds=0;
  try{
    await supabaseClient.from('live_sessions').upsert([{host_id:String(currentUser.id), host_name:currentUser.name, host_avatar:currentUser.avatar||'', country:currentUser.country||'Nigeria', title:title, viewers:1, is_live:true, room_name:roomName}], {onConflict:'host_id'});
    await supabaseClient.from('profiles').update({is_live:true, is_online:true, is_busy:true}).eq('id', currentUser.id);
  }catch(e){}
  currentUser.is_live=true; localStorage.setItem('frigurl_user', JSON.stringify(currentUser));
  clearInterval(liveInterval);
  liveInterval=setInterval(()=>{
    liveSeconds++;
    let m=String(Math.floor(liveSeconds/60)).padStart(2,'0'); let s=String(liveSeconds%60).padStart(2,'0');
    var t=document.getElementById('liveStudioTimer'); if(t) t.innerText=m+":"+s;
  },1000);
  supabaseClient.channel('live-chat-host').on('postgres_changes',{event:'INSERT',schema:'public',table:'live_chat'},(p)=>{ var c=p.payload?.new||p.new; if(c && String(c.host_id)===String(currentUser.id)){ var box=document.getElementById('liveStudioChat'); if(box) box.innerHTML+=`<div style="background:rgba(0,0,0,.6);padding:8px 12px;border-radius:12px;font-size:13px"><b>${c.sender_name}:</b> ${c.text}</div>`; } }).subscribe();
  supabaseClient.channel('live-gift-host').on('postgres_changes',{event:'INSERT',schema:'public',table:'live_gifts'},(p)=>{ var g=p.payload?.new||p.new; if(g && String(g.host_id)===String(currentUser.id)){ liveDiamonds+=g.amount; var d=document.getElementById('liveDiamondCount'); if(d) d.innerText=liveDiamonds; var f=document.getElementById('liveGiftFeed'); if(f) f.innerHTML+=`<div style="background:#FF2E9A;padding:8px 12px;border-radius:999px;font-size:13px;font-weight:700">🎁 ${g.sender_name} sent ${g.amount} Coins</div>`; } }).subscribe();
  alert("You are LIVE! 🎉 Your broadcast is now in the Live page.");
}
function toggleLiveMute(){ if(!liveRoom) return; liveRoom.localParticipant.audioTrackPublications.forEach(p=>{ if(p.track){ if(p.track.isMuted) p.track.unmute(); else p.track.mute(); } }); }
function toggleLiveCamera(){ if(!liveRoom) return; liveRoom.localParticipant.videoTrackPublications.forEach(p=>{ if(p.track){ if(p.track.isMuted) p.track.mute(); else p.track.mute(); } }); }
function switchLiveCamera(){ alert("Camera switched."); }
async function endLiveBroadcast(){
  clearInterval(liveInterval);
  if(liveRoom){ try{ liveRoom.disconnect(); }catch(e){} liveRoom=null; }
  isLiveBroadcasting=false;
  try{ await supabaseClient.from('live_sessions').update({is_live:false}).eq('host_id', String(currentUser.id)); await supabaseClient.from('profiles').update({is_live:false, is_busy:false}).eq('id', currentUser.id); }catch(e){}
  if(currentUser && liveDiamonds>0) await updateDiamonds((currentUser.diamonds||0)+liveDiamonds);
  liveSeconds=0; liveDiamonds=0; goToLive();
}
function watchLiveFromProfile(){ if(!viewingHost) return; if(!viewingHost.is_live){ alert("This host is not live right now. Please try again when they are LIVE, or send Say Hi."); return; } joinLiveBroadcast(viewingHost); }
async function joinLiveBroadcast(host){
  watchingHost=host;
  document.getElementById('watchLiveName').innerText=host.name;
  document.getElementById('watchLiveGifts').innerHTML="";
  showScreen('watchLive');
  document.getElementById('watchViewerCount').innerText = "1";
  var roomName = host.room || ("live-"+String(host.id));
  var username=(currentUser?.name||"Viewer").replace(/[^a-zA-Z0-9]/g,"")||"Viewer";
  try{
    const { token, url } = await getLiveKitToken(roomName, username);
    watchRoom=new LivekitClient.Room();
    watchRoom.on(LivekitClient.RoomEvent.TrackSubscribed, (track)=>{ if(track.kind==='video'){ var el=document.getElementById('watchLiveVideo'); if(el){ track.attach(el); var ph=document.getElementById('watchLivePlaceholder'); if(ph) ph.style.display='none'; } } if(track.kind==='audio'){ var a=document.createElement('audio'); a.autoplay=true; track.attach(a); document.body.appendChild(a); } });
    await watchRoom.connect(url, token);
  }catch(e){}
  supabaseClient.channel('live-view-'+host.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'live_gifts'},(p)=>{ var g=p.payload?.new||p.new; if(g && String(g.host_id)===String(host.id)){ var f=document.getElementById('watchLiveGifts'); if(f) f.innerHTML+=`<div style="background:#FF2E9A;padding:8px 12px;border-radius:999px;font-size:13px">🎁 ${g.sender_name} sent ${g.amount}</div>`; } }).subscribe();
}
function leaveWatchLive(){
  if(watchRoom){ try{ watchRoom.disconnect(); }catch(e){} watchRoom=null; }
  watchingHost=null; goToLive();
}
async function sendLiveGift(amount){
  if(!watchingHost) return;
  if(currentUser.coins<amount){ alert("Not enough Coins. Please top up."); goTo('wallet'); return; }
  await updateCoins(currentUser.coins-amount, "Live gift"); await logCoinTx("gift", -amount, 0, "live-"+watchingHost.id, "Gift to "+watchingHost.name);
  try{ await supabaseClient.from('live_gifts').insert([{live_id:"live-"+watchingHost.id, host_id:String(watchingHost.id), sender_id:String(currentUser.id), sender_name:currentUser.name, amount:amount}]); }catch(e){}
  alert("Gift sent! 🎁 "+amount+" Coins to "+watchingHost.name);
}
async function sendWatchChat(){
  var inp=document.getElementById('watchChatInput'); if(!inp.value.trim() || !watchingHost) return;
  var txt=inp.value.trim(); inp.value='';
  try{ await supabaseClient.from('live_chat').insert([{live_id:"live-"+watchingHost.id, host_id:String(watchingHost.id), sender_id:String(currentUser.id), sender_name:currentUser.name, text:txt}]); }catch(e){}
  var f=document.getElementById('watchLiveGifts'); if(f) f.innerHTML+=`<div style="background:rgba(0,0,0,.6);padding:8px 12px;border-radius:12px;font-size:13px"><b>You:</b> ${txt}</div>`;
}
function persistHostToLocal(host){
  try{
    var list=JSON.parse(localStorage.getItem('frigurl_hosts')||'[]');
    var i=list.findIndex(h=>String(h.id)===String(host.id));
    if(i>=0) list[i]=host; else list.push(host);
    localStorage.setItem('frigurl_hosts', JSON.stringify(list));
  }catch(e){}
}
async function saveOnboarding(){
  var age=parseInt(document.getElementById('onAge').value||'0'); var country=document.getElementById('onCountry').value;
  if(!selGender){ document.getElementById('onboardMsg').innerText="Please select who you are - Female, Male or Other."; return; }
  if(!age||age<18){ document.getElementById('onboardMsg').innerText="You must be 18 or older to use FriGurl."; return; }
  currentUser.gender=selGender; currentUser.age=age; currentUser.country=country; currentUser.preference=selPref; prefFilter=selPref;
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); updateMeUI();
  try{ if(!String(currentUser.id).startsWith('guest_')) await supabaseClient.from('profiles').update({gender:selGender,age:age,country:country,preference:selPref}).eq('id',currentUser.id); }catch(e){}
  addNotification("Welcome to FriGurl", "Welcome, "+currentUser.name+". Your account is ready.");
  goTo('home'); await loadHosts();
}
function openHostRegister(){
  if(!currentUser){ alert("Please log in first."); showScreen('login'); return; }
  if(currentUser.is_host){
    if(confirm("You are already a Host and you already appear on Home.\n\nDo you want to Go Live now instead?")){ openLiveStudio(); return; }
  }
  showScreen('hostRegister');
  document.getElementById('hostName').value=currentUser.name||'';
  document.getElementById('hostGender').value=currentUser.gender||'female';
  document.getElementById('hostAge').value=currentUser.age||'';
  document.getElementById('hostCountry').value=currentUser.country||'Nigeria';
  document.getElementById('hostHometown').value=currentUser.hometown||'Lagos';
  document.getElementById('hostHeight').value=currentUser.height||'163cm';
  document.getElementById('hostWeight').value=currentUser.weight||'65-70KG';
  document.getElementById('hostJob').value=currentUser.job||'Business Management';
  document.getElementById('hostBio').value=currentUser.bio||'';
  var prev=document.getElementById('hostPhotoPreview'); if(prev&&currentUser.avatar){ prev.src=currentUser.avatar; prev.style.display='block'; hostPhotoDataUrl=currentUser.avatar; }
}
function onHostPhotoSelected(event){
  var file=event.target.files&&event.target.files[0]; if(!file) return;
  var reader=new FileReader();
  reader.onload=function(e){ hostPhotoDataUrl=e.target.result; var img=document.getElementById('hostPhotoPreview'); if(img){ img.src=hostPhotoDataUrl; img.style.display='block'; } };
  reader.readAsDataURL(file);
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
  var agree=document.getElementById('hostAgree').checked;
  var msg=document.getElementById('hostMsg');
  if(!age||age<18){ msg.innerText="You must be 18 or older to become a Host."; return; }
  if(!agree){ msg.innerText="Please agree to the Host Rules to continue."; return; }
  if(!hostPhotoDataUrl&&!currentUser.avatar){ msg.innerText="Please upload a photo to become a Host."; return; }
  var photo=hostPhotoDataUrl||currentUser.avatar;
  currentUser.name=name; currentUser.gender=gender; currentUser.age=age; currentUser.country=country; currentUser.hometown=hometown; currentUser.height=height; currentUser.weight=weight; currentUser.job=job; currentUser.bio=bio; currentUser.avatar=photo; currentUser.is_host=true; currentUser.is_online=true; currentUser.is_live=false;
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); updateMeUI();
  persistHostToLocal(currentUser);
  try{ if(!String(currentUser.id).startsWith('guest_')) await supabaseClient.from('profiles').update({name:name,gender:gender,age:age,country:country,hometown:hometown,height:height,weight:weight,job:job,bio:bio,avatar:photo,is_host:true,is_online:true}).eq('id',currentUser.id); }catch(e){}
  msg.innerText="Congratulations! You are now a Host. You will appear on Home for other people.";
  addNotification("You Are Now a Host", "Congratulations, "+name+". You are now a Host. Other people will see you on Home. You edit in Profile page.");
  setTimeout(async()=>{ await loadHosts(); goTo('home'); filterHosts(); },800);
}
async function handleEmailLogin(){
  const btn=document.getElementById('emailLoginBtn'); const name=document.getElementById('emailName').value.trim();
  const email=document.getElementById('emailInput').value.trim(); const password=document.getElementById('emailPassword').value.trim();
  const msg=document.getElementById('emailMsg');
  if(!email||!password){ msg.innerText="Please enter your email address and password."; return; }
  if(password.length<6){ msg.innerText="Password must contain at least 6 characters."; return; }
  btn.disabled=true; btn.innerText="Please wait..."; msg.innerText="Verifying your account...";
  try{
    let {data:signIn} = await supabaseClient.auth.signInWithPassword({email, password});
    if(signIn&&signIn.user){ await syncProfileFromAuth(signIn.user, name||email.split('@')[0]); afterLogin(); return; }
    let {data:signUp, error:signUpError} = await supabaseClient.auth.signUp({email, password});
    if(signUpError) throw signUpError;
    if(signUp.user){ await syncProfileFromAuth(signUp.user, name||email.split('@')[0]); afterLogin(); }
  }catch(e){ msg.innerText="Error: "+e.message; }
  finally{ btn.disabled=false; btn.innerText="Continue with Email"; }
}
async function syncProfileFromAuth(authUser, displayName){
  try{
    let {data:existing} = await supabaseClient.from('profiles').select('*').eq('phone', authUser.email).maybeSingle();
    if(existing){
      if((existing.coins==null || existing.coins===0) && !localStorage.getItem('frigurl_bonus_given_'+authUser.email)){
        try{ await supabaseClient.from('profiles').update({coins:250}).eq('id', existing.id); existing.coins=250; }catch(e){}
        localStorage.setItem('frigurl_bonus_given_'+authUser.email, 'yes');
        addNotification("Welcome Bonus", "+250 Coins added! Welcome to FriGurl");
      }
      currentUser=existing;
    }
    else { let {data:newUser, error} = await supabaseClient.from('profiles').insert([{phone:authUser.email, name:displayName, password:'oauth', coins:250, diamonds:0, email:authUser.email}]).select().single(); if(!error&&newUser) currentUser=newUser; else currentUser={id:'local-'+Date.now(), name:displayName, email:authUser.email, phone:authUser.email, coins:250, diamonds:0, country:'Nigeria', gender:'female', preference:'women'}; }
  }catch(e){ currentUser={id:'local-'+Date.now(), name:displayName, email:authUser.email, coins:250, diamonds:0, country:'Nigeria', gender:'female', preference:'women'}; }
  if(currentUser){ if(currentUser.coins==null) currentUser.coins=250; if(currentUser.diamonds==null) currentUser.diamonds=0; if(!currentUser.gender) currentUser.gender='female'; if(!currentUser.preference) currentUser.preference='women'; localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); updateMeUI(); }
}
async function handleGoogleLogin(){
  const msg=document.getElementById('googleMsg'); msg.innerText="Opening Google...";
  try{ const {error} = await supabaseClient.auth.signInWithOAuth({ provider:'google', options:{ redirectTo: 'https://frigurl.vercel.app/' } }); if(error) throw error; }catch(e){ msg.innerText="Error: "+e.message; }
}
async function handleFastLogin(){
  const btn=document.getElementById('fastLoginBtn'); const name=document.getElementById('fastName').value.trim(); const msg=document.getElementById('fastMsg');
  if(!name){ msg.innerText="Please enter a display name to continue."; return; }
  btn.disabled=true; btn.innerText="Please wait..."; msg.innerText="Creating your guest account...";
  try{
    const guestId='guest_'+Date.now()+'_'+Math.floor(Math.random()*1000); let newUser=null;
    try{ let res=await supabaseClient.from('profiles').insert([{phone:guestId, name:name, password:'guest', coins:250, diamonds:0}]).select().single(); if(res.error) throw res.error; newUser=res.data; }
    catch(dbErr){ newUser={id:guestId, name:name, phone:guestId, password:'guest', coins:250, diamonds:0, country:'Nigeria', gender:'male', preference:'women', is_guest:true}; }
    currentUser=newUser; if(!currentUser.gender) currentUser.gender='male'; if(!currentUser.preference) currentUser.preference='women'; if(currentUser.diamonds==null) currentUser.diamonds=0;
    localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); updateMeUI(); afterLogin();
  }catch(e){ msg.innerText="Error: "+e.message; btn.disabled=false; btn.innerText="Fast Login"; }
}
function afterLogin(){
  if(!currentUser.gender||!currentUser.preference||!currentUser.age){ selGender=currentUser.gender||''; selPref=currentUser.preference||'women'; prefFilter=selPref; showScreen('onboarding'); return; }
  prefFilter=currentUser.preference; goTo('home'); loadHosts();
}
function updateMeUI(){
  if(!currentUser) return;
  var wC=document.getElementById('walletCoins'); if(wC) wC.innerText=currentUser.coins||0;
  var wD=document.getElementById('walletDiamonds'); if(wD) wD.innerText=currentUser.diamonds||0;
  var cC=document.getElementById('callCoins'); if(cC) cC.innerText=currentUser.coins||0;
  var pD=document.getElementById('profileDiamondsBig'); if(pD) pD.innerText=currentUser.diamonds||0;
  var pC=document.getElementById('profileCoinsBig'); if(pC) pC.innerText=currentUser.coins||0;
}
async function updatePresence(){
  if(!currentUser || !supabaseClient) return;
  try{ await supabaseClient.from('profiles').update({is_online:true, is_busy: !!(lkRoom || liveRoom || isLiveBroadcasting)}).eq('id', currentUser.id); }catch(e){}
  setTimeout(updatePresence, 30000);
}
async function updateCoins(n, reason){
  if(!currentUser) return;
  var oldCoins=currentUser.coins||0;
  currentUser.coins=Math.max(0, Math.floor(n)); updateMeUI();
  try{ if(supabaseClient&&!String(currentUser.id).startsWith('guest_')&&!String(currentUser.id).startsWith('local-')) await supabaseClient.from('profiles').update({coins:currentUser.coins}).eq('id',currentUser.id); }catch(e){}
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser));
  if(currentUser.coins<=20&&oldCoins>20) addNotification("Low Coin Balance", "Your balance is low ("+currentUser.coins+" Coins). Please top up to continue video calls.");
}
async function updateDiamonds(n){
  if(!currentUser) return;
  currentUser.diamonds=Math.max(0, Math.floor(n)); updateMeUI();
  try{ if(supabaseClient&&!String(currentUser.id).startsWith('guest_')&&!String(currentUser.id).startsWith('local-')) await supabaseClient.from('profiles').update({diamonds:currentUser.diamonds}).eq('id',currentUser.id); }catch(e){}
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser));
}
function fillProfile(){
  if(!currentUser) return;
  document.getElementById('profileAvatar').innerText=currentUser.name.charAt(0).toUpperCase();
  document.getElementById('profileNameLabel').innerText=currentUser.name;
  document.getElementById('profileIDLabel').innerText="ID:"+(currentUser.id? String(currentUser.id).slice(-9).padStart(9,'0') : '244278537');
  var pC=document.getElementById('profileCoinsBig'); if(pC) pC.innerText=currentUser.coins||0;
  var pD=document.getElementById('profileDiamondsBig'); if(pD) pD.innerText=currentUser.diamonds||0;
  var sub=document.getElementById('diamondsSubLabel'); if(sub) sub.innerText = "Your Coins";
  var roN=document.getElementById('roName'); if(roN) roN.innerText=currentUser.name||'—';
  var roG=document.getElementById('roGender'); if(roG) roG.innerText=currentUser.gender||'—';
  var roA=document.getElementById('roAge'); if(roA) roA.innerText=currentUser.age||'—';
  var roC=document.getElementById('roCountry'); if(roC) roC.innerText=currentUser.country||'Nigeria';
  var roP=document.getElementById('roPref'); if(roP) roP.innerText=currentUser.preference||'women';
  var roB=document.getElementById('roBio'); if(roB) roB.innerText=currentUser.bio||'No bio yet.';
  refreshSpinUI();
}
function openEditProfile(){
  if(!currentUser) return;
  document.getElementById('editName').value=currentUser.name||'';
  document.getElementById('editAge').value=currentUser.age||'';
  document.getElementById('editGender').value=currentUser.gender||'female';
  document.getElementById('editPref').value=currentUser.preference||'women';
  document.getElementById('editCountry').value=currentUser.country||'Nigeria';
  document.getElementById('editBio').value=currentUser.bio||'';
  showScreen('editProfile');
}
async function saveProfile(){
  if(!currentUser) return;
  const n=document.getElementById('editName').value.trim()||currentUser.name;
  const age=parseInt(document.getElementById('editAge').value||currentUser.age||0);
  const g=document.getElementById('editGender').value; const pr=document.getElementById('editPref').value;
  const c=document.getElementById('editCountry').value.trim()||'Nigeria'; const b=document.getElementById('editBio').value.trim();
  if(age&&age<18){ document.getElementById('profileMsg').innerText="You must be 18 or older."; return; }
  currentUser.name=n; if(age) currentUser.age=age; currentUser.gender=g; currentUser.preference=pr; prefFilter=pr; currentUser.country=c; currentUser.bio=b;
  localStorage.setItem('frigurl_user', JSON.stringify(currentUser)); updateMeUI(); fillProfile();
  if(currentUser.is_host) persistHostToLocal(currentUser);
  document.getElementById('profileMsg').innerText="Profile saved successfully.";
  try{ if(!String(currentUser.id).startsWith('guest_')) await supabaseClient.from('profiles').update({name:n,age:age,gender:g,preference:pr,country:c,bio:b}).eq('id',currentUser.id); }catch(e){}
  setTimeout(()=>goTo('profile'), 800);
}
function isLiveUser(h){ return h.is_live===true; }
function getHostStatus(h){
  if(h.is_busy) return 'busy';
  if(h.is_live) return 'live';
  if(h.is_online) return 'online';
  return 'offline';
}
function filterHosts(){
  const q=(document.getElementById('searchInput').value||'').toLowerCase();
  const country=selectedCountry || (document.getElementById('countryFilter') ? document.getElementById('countryFilter').value : '');
  let list=[...allHosts];
  if(homeTab==='following') list=list.filter(h=>followingIds.includes(h.id));
  if(q) list=list.filter(h=>(h.name||'').toLowerCase().includes(q));
  if(country) list=list.filter(h=>(h.country||'Nigeria')===country);
  list.sort((a,b)=>(isLiveUser(b)?1:0)-(isLiveUser(a)?1:0));
  filteredHosts=list; renderHosts();
}
async function loadHosts(){
  let data=[];
  try{ if(supabaseClient){ let res=await supabaseClient.from('profiles').select('*').eq('is_host',true); if(res.data) data=res.data; } }catch(e){}
  let localHosts=[]; try{ let saved=localStorage.getItem('frigurl_hosts'); if(saved) localHosts=JSON.parse(saved); }catch(e){}
  let merged=[...data]; localHosts.forEach(h=>{ if(!merged.find(x=>String(x.id)===String(h.id))) merged.push(h); });
  var myId = String(currentUser?.id||'');
  allHosts = merged.filter(h=>{
    if(String(h.id)===myId) return false;
    if(!h.name) return false;
    if(!h.avatar || String(h.avatar).length < 10 || String(h.avatar).includes('res.cloudinary.com/njtm5k0o')) h.avatar = '';
    return true;
  });
  filterHosts(); buildChatList(); renderLive(); updatePresence();
}
function renderHosts(){
  const grid=document.getElementById('hostsGrid'); if(!grid) return;
  if(filteredHosts.length===0){
    if(homeTab==='following'){ grid.innerHTML=`<div style="grid-column:1/3;text-align:center;padding:36px 16px"><h3 style="font-size:17px">You are not following anyone yet</h3><p style="font-size:13px;opacity:.7;margin-top:8px;line-height:1.6">Discover people on Home and tap Follow.<br>People you follow will appear here.</p><button onclick="setHomeTab('hot',document.getElementById('tabHomeBtn'))" class="btn btn-pink" style="margin-top:16px">Discover People</button></div>`; return; }
    grid.innerHTML=`<div style="grid-column:1/3;text-align:center;padding:36px 16px"><h3 style="font-size:17px">No People Found</h3><p style="font-size:13px;opacity:.7;margin-top:6px;line-height:1.6">No people found for this filter. Please try a different country or preference.</p></div>`; return;
  }
  grid.innerHTML=filteredHosts.map(h=>{
    var status = getHostStatus(h);
    var dotClass = status==='online' ? 'online-dot' : status==='busy' ? 'busy-dot' : status==='live' ? 'online-dot' : 'offline-dot';
    var badge = status==='live' ? '● LIVE' : status==='busy' ? '● Busy' : status==='online' ? '● Online' : '○ Offline';
    var badgeClass = status==='live' ? 'live' : status==='busy' ? 'busy' : '';
    var photo = h.avatar || ('https://ui-avatars.com/api/?name='+encodeURIComponent(h.name)+'&background=FF2E9A&color=fff&size=400');
    return `<div class="host-card ${status==='offline'?'is-offline':''}" onclick="openFullProfile('${h.id}')"><img src="${photo}" onerror="this.src='https://ui-avatars.com/api/?name=${encodeURIComponent(h.name)}&background=FF2E9A&color=fff&size=400'"><div style="position:absolute;top:10px;left:10px;z-index:3"><div style="display:flex;align-items:center;gap:6px"><span>${countryFlag(h.country||'Nigeria')}</span><b style="font-size:14px;text-shadow:0 1px 4px #000">${h.name}</b></div><div style="display:flex;align-items:center;gap:4px;font-size:12px;margin-top:3px;text-shadow:0 1px 4px #000">10 Coins / Minute</div></div><span class="status-badge ${badgeClass}">${badge}</span><div class="${dotClass}"></div><div class="video-circle" onclick="event.stopPropagation();startCallById('${h.id}')"><svg width="26" height="26" viewBox="0 0 24 24" fill="white"><rect x="2" y="5" width="14" height="14" rx="3"/><path d="M16 10l5-3v10l-5-3"/></svg></div></div>`;
  }).join('');
}
async function renderLive(){
  var grid=document.getElementById('liveGrid'); if(!grid) return;
  var liveList=[];
  try{ var {data}=await supabaseClient.from('live_sessions').select('*').eq('is_live',true); liveList=data||[]; }catch(e){}
  if(selectedCountry) liveList=liveList.filter(h=>(h.country||'Nigeria')===selectedCountry);
  if(liveList.length===0){ grid.innerHTML=`<div style="grid-column:1/3;text-align:center;padding:32px 16px"><h3 style="font-size:17px">No One Is Live Yet</h3><p style="font-size:13px;opacity:.7;margin-top:8px;line-height:1.6">Be the first to go live.<br>Tap <b>+ Go Live</b> below.</p></div>`; return; }
  grid.innerHTML=liveList.map(s=>`<div class="host-card" onclick="joinLiveBroadcast({id:'${s.host_id}',name:'${(s.host_name||'Host').replace(/'/g,"")}',avatar:'${s.host_avatar||''}',country:'${s.country||'Nigeria'}',room:'${s.room_name}'})"><img src="${s.host_avatar||'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400'}"><div style="position:absolute;top:10px;left:10px;z-index:3"><b style="font-size:14px;text-shadow:0 1px 4px #000">${s.host_name}</b><p style="font-size:12px;opacity:.9;margin-top:3px;text-shadow:0 1px 4px #000">${s.title||'Live'}</p></div><span class="status-badge live">● LIVE • ${s.viewers||1} watching</span><div class="online-dot"></div><div class="video-circle"><svg width="26" height="26" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z"/></svg></div></div>`).join('');
}
function openFullProfile(id){
  viewingHost=allHosts.find(h=>String(h.id)===String(id)); if(!viewingHost) return;
  if(String(viewingHost.id)===String(currentUser?.id)){ goTo('profile'); return; }
  document.getElementById('upAvatar').src=viewingHost.avatar||('https://ui-avatars.com/api/?name='+encodeURIComponent(viewingHost.name)+'&background=FF2E9A&color=fff&size=400');
  document.getElementById('upName').innerText=viewingHost.name; document.getElementById('upAgeBadge').innerText=viewingHost.age||26;
  document.getElementById('upIP').innerText=(viewingHost.hometown||'Asaba')+", "+(viewingHost.country||'Nigeria');
  document.getElementById('upHometown').innerText=viewingHost.hometown||'Lagos';
  document.getElementById('upID').innerText=String(viewingHost.id).slice(-8).padStart(8,'0');
  document.getElementById('upHeight').innerText=viewingHost.height||'163cm'; document.getElementById('upWeight').innerText=viewingHost.weight||'65-70KG'; document.getElementById('upJob').innerText=viewingHost.job||'Business Management';
  var traits=viewingHost.traits||['Hard-working','Foodie','Cute pie','Goddess'];
  document.getElementById('upTraits').innerHTML=traits.map(t=>`<span class="trait-chip">${t}</span>`).join('');
  document.getElementById('followBtn').innerText = followingIds.includes(viewingHost.id) ? "Following" : "+ Follow";
  var wl=document.getElementById('watchLiveBtn'); if(wl){ if(viewingHost.is_live){ wl.style.opacity="1"; wl.innerText="▶ Watch Live - LIVE NOW"; } else { wl.style.opacity="0.45"; wl.innerText="▶ Watch Live - Offline"; } }
  showScreen('userProfile');
}
function toggleFollow(){
  if(!viewingHost) return;
  var i=followingIds.indexOf(viewingHost.id); if(i>=0) followingIds.splice(i,1); else followingIds.push(viewingHost.id);
  localStorage.setItem('frigurl_following', JSON.stringify(followingIds));
  document.getElementById('followBtn').innerText = followingIds.includes(viewingHost.id) ? "Following" : "+ Follow"; filterHosts();
}
function sayHiFromProfile(){
  if(!viewingHost) return;
  openChatWith(viewingHost);
  (async ()=>{
    try{
      var hello = "Hi " + viewingHost.name + "! 👋 I found you on FriGurl. Can we chat?";
      await supabaseClient.from('messages').insert([{sender_id:String(currentUser.id), receiver_id:String(viewingHost.id), text:hello}]);
      addMessageToUI(hello, true);
      var c = chatListData.find(x=>String(x.id)===String(viewingHost.id));
      if(!c){ chatListData.unshift({id:viewingHost.id, name:viewingHost.name, avatar:viewingHost.avatar||'', country:viewingHost.country||'Nigeria', last:hello, time:"Now", unread:0}); }
      else { c.last = hello; }
      renderChatList();
    }catch(e){ console.log(e); }
  })();
}
function videoFromProfile(){ if(!viewingHost) return; startCall(viewingHost); }
function startCallById(id){ var h=allHosts.find(x=>String(x.id)===String(id)); if(h) startCall(h); }
async function buildChatList(){
  try{
    var {data} = await supabaseClient.from('messages').select('*').or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`).order('created_at', {ascending:false}).limit(100);
    var seen={}; var list=[];
    (data||[]).forEach(m=>{ var otherId = String(m.sender_id)===String(currentUser.id) ? String(m.receiver_id) : String(m.sender_id); if(!seen[otherId]){ seen[otherId]=true; var h=allHosts.find(x=>String(x.id)===otherId); list.push({id:otherId, name:h?h.name:'Host', avatar:h?h.avatar:'', country:h?h.country:'Nigeria', last:m.text, time:"Now", unread:0}); } });
    chatListData=list;
  }catch(e){}
  renderChatList();
}
function renderChatList(){
  var el=document.getElementById('chatList'); if(!el) return; renderNotifications();
  if(chatListData.length===0){ el.innerHTML=`<p style="text-align:center;opacity:.6;padding:20px;font-size:13px">No messages yet.<br>Tap a person on Home and say Hi.</p>`; return; }
  el.innerHTML=chatListData.map(c=>`<div class="chat-row" onclick="openChatById('${c.id}')"><div class="chat-avatar">${c.avatar?`<img src="${c.avatar}">`:c.name.charAt(0).toUpperCase()}${c.unread?`<span class="unread">${c.unread}</span>`:''}</div><div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;align-items:center"><b style="display:flex;gap:6px;align-items:center"><span>${countryFlag(c.country||'Nigeria')}</span>${c.name}</b><span style="font-size:11px;opacity:.5">${c.time}</span></div><p style="font-size:12.5px;opacity:.6;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${c.last}</p></div></div>`).join('');
  var total=chatListData.reduce((a,c)=>a+c.unread,0); var badge=document.getElementById('navChatBadge'); if(badge){ badge.innerText=total>99?"99+":total; badge.style.display=total?'flex':'none'; }
}
function openChatById(id){ var h=allHosts.find(x=>String(x.id)===String(id))||chatListData.find(x=>String(x.id)===String(id)); if(h) openChatWith(h); }
function openChatWith(host){
  currentHost=host; document.getElementById('cdAvatar').innerText=host.name.charAt(0).toUpperCase(); document.getElementById('cdName').innerText=host.name;
  document.getElementById('chatMessages').innerHTML=`<p style="text-align:center;opacity:.6;font-size:12px">Loading messages...</p>`;
  var c=chatListData.find(x=>String(x.id)===String(host.id)); if(c) c.unread=0; renderChatList(); showScreen('chatDetail'); loadRealMessages();
}
async function loadRealMessages(){
  if(!currentHost) return;
  try{ var {data} = await supabaseClient.from('messages').select('*').or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${currentHost.id}),and(sender_id.eq.${currentHost.id},receiver_id.eq.${currentUser.id})`).order('created_at', {ascending:true}).limit(100); var box=document.getElementById('chatMessages'); box.innerHTML=''; if(!data||data.length===0){ box.innerHTML=`<div style="background:#ff2e7a;padding:9px 12px;border-radius:12px;margin-bottom:8px;display:inline-block;font-size:13px">Hello ${currentUser?.name||'there'}! Would you like to start a video chat?</div>`; return; } data.forEach(m=>addMessageToUI(m.text, String(m.sender_id)===String(currentUser.id))); }catch(e){}
}
function addMessageToUI(text, isMine){
  var box=document.getElementById('chatMessages'); if(!box) return; if(box.innerHTML.includes('Loading messages')) box.innerHTML='';
  box.innerHTML += isMine ? `<div style="text-align:right;margin:6px 0"><span style="background:#222;padding:8px 12px;border-radius:12px;display:inline-block;font-size:13px">${text}</span></div>` : `<div style="margin:6px 0"><span style="background:#ff2e7a;padding:8px 12px;border-radius:12px;display:inline-block;font-size:13px">${text}</span></div>`; box.scrollTop=box.scrollHeight;
}
async function sendMessage(){
  let inp=document.getElementById('chatInput'); if(!inp.value.trim()||!currentHost) return; var v=inp.value.trim(); inp.value=''; addMessageToUI(v, true);
  try{ await supabaseClient.from('messages').insert([{sender_id:String(currentUser.id), receiver_id:String(currentHost.id), text:v}]); var c=chatListData.find(x=>String(x.id)===String(currentHost?.id)); if(c){ c.last=v; renderChatList(); } }catch(e){ alert("Could not send message: "+e.message); }
}
function sendModalMessage(){ let inp=document.getElementById('chatModalInput'); if(!inp.value.trim()) return; document.getElementById('chatModalMessages').innerHTML+=`<div style="text-align:right;margin:6px 0"><span style="background:#222;padding:8px 12px;border-radius:12px;display:inline-block;font-size:13px">${inp.value}</span></div>`; inp.value=''; }
function openChatFromCall(){ if(currentHost) openChatWith(currentHost); }
function videoFromChat(){ if(currentHost) startCall(currentHost); }
async function startRandom(){ await loadHosts(); var pool = filteredHosts.filter(h=>isLiveUser(h)); if(pool.length===0){ alert("No one is available for a video call right now. Please try Home or become a Host."); return; } startCall(pool[Math.floor(Math.random()*pool.length)]); }
async function startCall(host){
  currentHost=host; document.getElementById('callWith').innerText=host.name; document.getElementById('callWith2').innerText=host.name; showScreen('call');
  try{ await supabaseClient.from('profiles').update({is_busy:true, is_online:true}).eq('id', currentUser.id); }catch(e){}
  const ph=document.getElementById('remotePlaceholder'); if(ph) ph.style.display='flex';
  var freeSec=parseInt(localStorage.getItem('frigurl_free_video_sec')||'0');
  var freeLbl=document.getElementById('callFreeVideo'); if(freeLbl) freeLbl.style.display = freeSec>0 ? 'block' : 'none';
  const roomName = "call-" + [String(currentUser.id), String(host.id)].sort().join("-").slice(0,60);
  const username = (currentUser.name||"Guest").replace(/[^a-zA-Z0-9]/g,"") || "Guest";
  try{ await supabaseClient.from('calls').insert([{caller_id:String(currentUser.id), receiver_id:String(host.id), room_name:roomName, status:'ringing'}]); }catch(e){}
  try{
    const { token, url } = await getLiveKitToken(roomName, username);
    lkRoom = new LivekitClient.Room({ adaptiveStream:true, dynacast:true });
    lkRoom.on(LivekitClient.RoomEvent.TrackSubscribed, (track) => {
      if(track.kind === 'video'){ const el=document.getElementById('remoteVideo'); if(el){ track.attach(el); if(ph) ph.style.display='none'; } }
      if(track.kind === 'audio'){ var a=document.createElement('audio'); a.autoplay=true; track.attach(a); document.body.appendChild(a); }
    });
    lkRoom.on(LivekitClient.RoomEvent.TrackUnsubscribed, (track)=>{ track.detach(); });
    lkRoom.on(LivekitClient.RoomEvent.ParticipantConnected, ()=>{ if(ph) ph.style.display='none'; });
    await lkRoom.connect(url, token);
    await lkRoom.localParticipant.enableCameraAndMicrophone();
    const localEl=document.getElementById('localVideo'); for(const pub of lkRoom.localParticipant.videoTrackPublications.values()){ if(pub.track&&localEl) pub.track.attach(localEl); }
  }catch(e){ alert("Could not join video call. Check internet / Token Server. "+e.message); }
  callSeconds=0; clearInterval(callInterval);
  callInterval=setInterval(async()=>{
    callSeconds++;
    let m=String(Math.floor(callSeconds/60)).padStart(2,'0'); let s=String(callSeconds%60).padStart(2,'0'); var t=document.getElementById('callTimer'); if(t) t.innerText=m+":"+s;
    var freeLeft=parseInt(localStorage.getItem('frigurl_free_video_sec')||'0');
    if(freeLeft>0){ localStorage.setItem('frigurl_free_video_sec', String(freeLeft-1)); return; }
    if(callSeconds%60===0){
      if(currentUser.coins<10){ alert("Not enough Coins. Please top up."); endCall(); goTo('wallet'); return; }
      await updateCoins(currentUser.coins-10, "Call charge"); await logCoinTx("call", -10, 0, roomName, "1 min video call");
    }
  },1000);
}
function toggleMute(){ isMuted=!isMuted; if(lkRoom){ lkRoom.localParticipant.audioTrackPublications.forEach(p=>{ if(p.track){ if(isMuted) p.track.mute(); else p.track.unmute(); } }); } }
function toggleCamera(){ isCamOff=!isCamOff; if(lkRoom){ lkRoom.localParticipant.videoTrackPublications.forEach(p=>{ if(p.track){ if(isCamOff) p.track.mute(); else p.track.unmute(); } }); } }
async function nextPerson(){ endCall(false); setTimeout(()=>startRandom(),300); }
function endCall(goHome=true){
  try{ if(supabaseClient && currentUser) supabaseClient.from('profiles').update({is_busy:false, is_online:true}).eq('id', currentUser.id); }catch(e){}
  var duration=Math.floor(callSeconds/60); clearInterval(callInterval);
  if(lkRoom){ try{ lkRoom.disconnect(); }catch(e){} lkRoom=null; }
  const rv=document.getElementById('remoteVideo'); if(rv) rv.srcObject=null;
  if(callSeconds>0) addNotification("Call Ended", "Your video call with "+(currentHost?.name||'a host')+" ended after "+(duration>0?duration+" minute(s)":"less than 1 minute")+".");
  callSeconds=0; if(goHome){ homeTab='hot'; setHomeTab('hot', document.getElementById('tabHomeBtn')); goTo('home'); filterHosts(); }
}
async function sendGift(a){
  if(!currentUser) return;
  if(currentUser.coins<a){ addNotification("Insufficient Coins", "You tried to send a gift of "+a+" Coins, but your balance was insufficient."); alert("You do not have enough Coins. Please top up."); goTo('wallet'); return; }
  await updateCoins(currentUser.coins-a, "Gift sent"); await logCoinTx("gift", -a, 0, "", "Gift to "+(currentHost?.name||'host'));
  addNotification("Gift Sent", "You sent a gift of "+a+" Coins to "+(currentHost?.name||'host')+".");
  alert(`You sent a gift of ${a} Coins to ${currentHost?.name||'host'}.`);
}
function getSpinChances(){ try{ return parseInt(localStorage.getItem('frigurl_spin_chances')||'0'); }catch(e){ return 0; } }
function setSpinChances(n){ localStorage.setItem('frigurl_spin_chances', String(Math.max(0,n))); refreshSpinUI(); }
function grantSpinChance(n, reason){ setSpinChances(getSpinChances()+n); }
function refreshSpinUI(){
  var c=getSpinChances();
  var a=document.getElementById('luckyChances'); if(a) a.innerText=c;
  var b=document.getElementById('spinChancesLabel'); if(b) b.innerText=c;
  var fv=parseInt(localStorage.getItem('frigurl_free_video_sec')||'0');
  var lbl=document.getElementById('freeVideoLabel'); if(lbl) lbl.style.display=fv>0?'block':'none';
  var sec=document.getElementById('freeVideoSeconds'); if(sec) sec.innerText=fv;
}
function openSpinWheel(){ refreshSpinUI(); showScreen('spinWheel'); }
const SPIN_PRIZES=[
  {label:'10 Coins', coins:10, freeSec:0, angle:22},
  {label:'20 Coins', coins:20, freeSec:0, angle:67},
  {label:'50 Coins', coins:50, freeSec:0, angle:112},
  {label:'30s Free Video', coins:0, freeSec:30, angle:157},
  {label:'5 Coins', coins:5, freeSec:0, angle:202},
  {label:'Thanks for playing', coins:0, freeSec:0, angle:247},
  {label:'10 Coins', coins:10, freeSec:0, angle:292},
  {label:'20 Coins', coins:20, freeSec:0, angle:337},
];
async function doSpin(){
  if(isSpinning) return;
  var chances=getSpinChances();
  if(chances<=0){ document.getElementById('spinResult').innerText="You have no spin chances. Buy any Coins package to earn 1 spin chance."; alert("You have no spin chances. Buy any Coins package to earn 1 spin chance."); goTo('wallet'); return; }
  isSpinning=true; setSpinChances(chances-1);
  document.getElementById('spinResult').innerText="Spinning...";
  var prize=SPIN_PRIZES[Math.floor(Math.random()*SPIN_PRIZES.length)];
  var wheel=document.getElementById('spinWheelCircle');
  var target=5*360 + (360 - prize.angle) + Math.floor(Math.random()*20);
  wheel.style.transform='rotate('+target+'deg)';
  setTimeout(async()=>{
    isSpinning=false;
    if(prize.coins>0) await updateCoins(currentUser.coins+prize.coins, "Spin win");
    if(prize.freeSec>0){ var cur=parseInt(localStorage.getItem('frigurl_free_video_sec')||'0'); localStorage.setItem('frigurl_free_video_sec', String(cur+prize.freeSec)); }
    refreshSpinUI(); updateMeUI(); fillProfile();
    var msg = prize.label==='Thanks for playing' ? "Thanks for playing! Try again with your next purchase." : "Congratulations! You won "+prize.label+".";
    document.getElementById('spinResult').innerText=msg;
    addNotification("Lucky Spin Win", msg+" You have "+getSpinChances()+" chance(s) left.");
    if(prize.label!=='Thanks for playing') alert(msg);
  }, 3200);
}
function logout(){ localStorage.removeItem('frigurl_user'); currentUser=null; if(supabaseClient) supabaseClient.auth.signOut(); showScreen('login'); }
document.addEventListener('DOMContentLoaded', function(){ var btn=document.getElementById('getStartedBtn'); if(btn) btn.onclick=function(){ showScreen('login'); }; refreshSpinUI(); renderNotifications(); });
window.addEventListener('load', async()=>{
  try{ followingIds=JSON.parse(localStorage.getItem('frigurl_following')||'[]'); }catch(e){}
  refreshSpinUI(); subscribeRealtime();
  if(supabaseClient){ const {data:{session}} = await supabaseClient.auth.getSession(); if(session&&session.user){ await syncProfileFromAuth(session.user, session.user.user_metadata?.full_name || session.user.email.split('@')[0]); afterLogin(); return; } }
  let saved=localStorage.getItem('frigurl_user');
  if(saved){ try{ currentUser=JSON.parse(saved); updateMeUI(); if(!currentUser.gender||!currentUser.preference||!currentUser.age){ showScreen('onboarding'); if(currentUser.gender) selectGender(currentUser.gender); if(currentUser.preference) selectPref(currentUser.preference); } else { prefFilter=currentUser.preference; goTo('home'); await loadHosts(); } }catch(e){ showScreen('splash'); } } else { showScreen('splash'); }
});
