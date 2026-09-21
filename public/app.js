const els = { app: document.getElementById('app'), toast: document.getElementById('toast'), fab: document.getElementById('fab'), bottomNav: document.getElementById('bottomNav') };
let members = [];
let currentUserId = null;
let activeTab = 'today';
let calMonthCursor = null;
let calSelectedDate = null;
let calEditingId = null;
let sessionSignInLogged = false;
let addEventOpen = false;
const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const CURRENT_USER_KEY = 'the-table-current-user';
const SIGNIN_AT_KEY = 'the-table-signin-at';
const THEME_KEY = 'the-table-theme';
const MEMBER_COLORS = ['#22c55e','#8b5cf6','#ef4444','#3b82f6','#f59e0b','#14b8a6','#ec4899','#84cc16'];

// Recurring birthdays - month-day only (MM-DD), fires every year automatically.
// To add another birthday, just add another line here.
const BIRTHDAYS = [
  { name: 'Lexie', date: '09-09' },
];

function checkBirthdays(){
  const now = new Date();
  const todayFull = fmtDate(now);
  const todayMD = todayFull.slice(5);
  BIRTHDAYS.forEach(b => {
    if(b.date !== todayMD) return;
    showBirthdayPopup(b.name);
  });
}

function showBirthdayPopup(name){
  const colors = ['#e8a33d','#6e8fa0','#b24b36','#34c759','#8b5cf6','#3b82f6','#f59e0b','#ec4899'];
  let confettiHtml = '';
  for(let i=0;i<90;i++){
    const left = (Math.random()*100).toFixed(1);
    const duration = (2.4 + Math.random()*2.6).toFixed(2);
    const delay = (Math.random()*1.4).toFixed(2);
    const color = colors[Math.floor(Math.random()*colors.length)];
    const size = (7 + Math.random()*6).toFixed(0);
    const round = Math.random() > 0.5 ? '50%' : '3px';
    confettiHtml += `<div class="confetti-piece" style="left:${left}%; width:${size}px; height:${size}px; background:${color}; border-radius:${round}; animation-duration:${duration}s; animation-delay:${delay}s;"></div>`;
  }
  const photos = ['/lexie1.jpg', '/lexie2.jpg'];
  const photo = photos[Math.floor(Math.random() * photos.length)];
  const overlay = document.createElement('div');
  overlay.className = 'birthday-overlay';
  overlay.innerHTML = `
    ${confettiHtml}
    <div class="birthday-card">
      <img src="${photo}" class="birthday-photo" alt="${name}" />
      <div style="font-size:38px; margin-bottom:8px;">🎉</div>
      <div class="birthday-title">Happy Birthday, ${name}!</div>
      <p class="section-sub" style="margin:0;">Tap anywhere to close</p>
    </div>
  `;
  overlay.onclick = () => overlay.remove();
  document.body.appendChild(overlay);
}

function showAlwaysOutInfo(onClose){
  const overlay = document.createElement('div');
  overlay.className = 'birthday-overlay';
  overlay.innerHTML = `
    <div class="birthday-card" style="text-align:left; max-width:360px;">
      <div class="birthday-title" style="text-align:center; margin-bottom:14px;">About Always Out</div>
      <p class="section-sub" style="margin:0 0 12px;">With people heading off on gap years, uni or moving out, it's easier to default to 'out' than remember to log on every day from wherever you are.</p>
      <p class="section-sub" style="margin:0 0 12px;">Turn this on and you'll be counted as out for dinner automatically unless you tap 'In' for a specific day you're actually home.</p>
      <p class="section-sub" style="margin:0 0 12px;">Church Road won't take responsibility if you leave this on and turn up expecting dinner without flagging it first - so remember to update your status (hopefully in advance so we buy enough food as well as make it).</p>
      <p class="section-sub" style="margin:0 0 16px;">You'll get a weekly reminder confirming you're still set to Always Out, just in case you forget :)</p>
      <button class="btn-primary" id="alwaysOutInfoClose" style="width:100%;">Got it</button>
    </div>
  `;
  document.body.appendChild(overlay);
  document.getElementById('alwaysOutInfoClose').onclick = () => { overlay.remove(); if(onClose) onClose(); };
}

const ICON = {
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>`,
  cal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>`,
  grid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
  note: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l5 5v13H6z"/><path d="M14 3v5h5"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  chevron: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`,
  chevLeft: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>`,
  chevRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1111.2 3 7 7 0 0021 12.8z"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`,
  edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
  switchUser: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>`,
  cart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h2l2.6 12.4a2 2 0 002 1.6h8.7a2 2 0 002-1.6L21 7H6"/></svg>`,
  handCheck: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l2 2 4-4"/><circle cx="12" cy="12" r="9"/></svg>`,
};

function toast(msg){ els.toast.textContent = msg; els.toast.classList.add('show'); setTimeout(()=> els.toast.classList.remove('show'), 1800); }
function loadingScreen(message){
  return `<div class="loading-screen"><div class="spinner"></div><p class="section-sub" style="margin:0; max-width:280px;">${message}</p></div>`;
}
function fmtDate(d){
  const y = d.getFullYear();
  const m = String(d.getMonth()+1).padStart(2,'0');
  const day = String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
function todayKey(){ return fmtDate(new Date()); }
function addDays(base, n){ const d = new Date(base); d.setDate(d.getDate()+n); return d; }
function memberColor(id){ const idx = members.findIndex(m=>m.id===id); return idx >= 0 ? MEMBER_COLORS[idx % MEMBER_COLORS.length] : '#9a9c8d'; }
function memberName(id){ const m = members.find(m=>m.id===id); return m ? m.name : '-'; }
function initials(name){ return (name||'').trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase(); }
function currentMember(){ return members.find(m => m.id === currentUserId); }
function effectiveEntry(member, dayObj){
  const e = dayObj[member.id];
  if(e) return e;
  if(member.alwaysOut) return { status: 'out', plusOne: false, defaulted: true };
  return null;
}
function currentShoppingCycleKey(){
  return shoppingCycleInfo().activeKey;
}
function shoppingCycleInfo(){
  const now = new Date();
  const dow = now.getDay(); // 0 = Sunday, 6 = Saturday
  const daysUntilSunday = (7 - dow) % 7;
  const immediateSunday = addDays(now, daysUntilSunday);
  const pastDeadline = (dow === 0 || dow === 6);
  const activeDate = pastDeadline ? addDays(immediateSunday, 7) : immediateSunday;
  const fridayDate = addDays(immediateSunday, -2);
  return { immediateSunday, activeDate, fridayDate, pastDeadline, activeKey: fmtDate(activeDate) };
}
function dayLabel(d){
  const key = fmtDate(d);
  if(key === todayKey()) return 'Today';
  if(key === fmtDate(addDays(new Date(),1))) return 'Tomorrow';
  return `${DOW[d.getDay()]} ${d.getDate()} ${d.toLocaleDateString('en-GB',{month:'short'})}`;
}

// ---------- Theme ----------
function initTheme(){
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  document.documentElement.setAttribute('data-theme', saved);
}
function toggleTheme(){
  const cur = document.documentElement.getAttribute('data-theme') || 'light';
  const next = cur === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
  render();
}

// ---------- API ----------
async function api(path, opts){
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  if(!res.ok){
    let detail = '';
    try { const body = await res.json(); detail = body.error || ''; } catch(e) {}
    throw new Error(detail || `Request failed (${res.status}): ${path}`);
  }
  return res.json();
}
async function loadMembers(){ members = await api('/api/members'); }
async function addMember(name){ const m = await api('/api/members', { method:'POST', body: JSON.stringify({ name }) }); members.push(m); return m; }
async function renameMember(id, name){ return api(`/api/members/${id}`, { method:'PUT', body: JSON.stringify({ name }) }); }
async function setPin(id, pin){ return api(`/api/members/${id}/set-pin`, { method:'POST', body: JSON.stringify({ pin }) }); }
async function verifyPin(id, pin){ return api(`/api/members/${id}/verify-pin`, { method:'POST', body: JSON.stringify({ pin }) }); }
async function changePin(id, oldPin, newPin){ return api(`/api/members/${id}/change-pin`, { method:'POST', body: JSON.stringify({ oldPin, newPin }) }); }
async function loadDays(from, to){ return api(`/api/days?from=${from}&to=${to}`); }
async function setDay(date, memberId, status, plusOne){ return api(`/api/days/${date}`, { method:'POST', body: JSON.stringify({ memberId, status, plusOne }) }); }
async function loadMeal(date){ try { return await api(`/api/meal?date=${date}`); } catch(e){ return { text: '' }; } }
async function resetMemberResponses(memberId){ return api(`/api/responses/${memberId}`, { method:'DELETE' }); }
async function clearDayResponse(date, memberId){ return api(`/api/days/${date}/${memberId}`, { method:'DELETE' }); }
async function saveMeal(date, text){ return api('/api/meal', { method:'POST', body: JSON.stringify({ date, text, memberId: currentUserId }) }); }
async function loadEvents(from, to){ return api(`/api/events?from=${from}&to=${to}`); }
async function addEvent(date, endDate, time, title, notes){ return api('/api/events', { method:'POST', body: JSON.stringify({ date, endDate, time, title, notes, memberId: currentUserId }) }); }
async function updateEvent(id, date, endDate, time, title, notes){ return api(`/api/events/${id}`, { method:'PUT', body: JSON.stringify({ date, endDate, time, title, notes }) }); }
async function deleteEvent(id){ return api(`/api/events/${id}`, { method:'DELETE' }); }
async function resetMemberEvents(memberId){ return api(`/api/events/by-member/${memberId}`, { method:'DELETE' }); }
async function logSignIn(memberId){ try { await api('/api/log-signin', { method:'POST', body: JSON.stringify({ memberId }) }); } catch(e) {} }
async function setAlwaysOut(memberId, alwaysOut){ return api(`/api/members/${memberId}/always-out`, { method:'POST', body: JSON.stringify({ alwaysOut }) }); }
async function markSeenAlwaysOutInfo(memberId){ try { await api(`/api/members/${memberId}/seen-always-out-info`, { method:'POST' }); } catch(e) {} }

// ---------- Rota ("On It") ----------
async function loadRota(type){ return api(`/api/rota?type=${type}`); }
async function claimRota(type, date, memberId, note){ return api(`/api/rota/${type}/${date}/claim`, { method:'POST', body: JSON.stringify({ memberId, note }) }); }
async function unclaimRota(type, date, memberId){ return api(`/api/rota/${type}/${date}?memberId=${memberId}`, { method:'DELETE' }); }

// ---------- Shopping ----------
async function loadShopping(){ return api('/api/shopping'); }
async function addShoppingItem(text, memberId){ return api('/api/shopping', { method:'POST', body: JSON.stringify({ text, memberId }) }); }
async function updateShoppingItem(id, text){ return api(`/api/shopping/${id}`, { method:'PUT', body: JSON.stringify({ text }) }); }
async function deleteShoppingItem(id){ return api(`/api/shopping/${id}`, { method:'DELETE' }); }

// ---------- Developer mode ----------
let devPasscodeCache = null;
async function loadDevOverview(passcode){ return api(`/api/dev/overview?passcode=${encodeURIComponent(passcode)}`); }
async function sendDevReminders(passcode){ return api(`/api/dev/send-reminders?passcode=${encodeURIComponent(passcode)}`, { method:'POST' }); }
async function sendDevShoppingReminder(memberId, passcode){ return api(`/api/dev/send-shopping-reminder?passcode=${encodeURIComponent(passcode)}`, { method:'POST', body: JSON.stringify({ memberId }) }); }
async function sendDevAlwaysOutReminder(passcode){ return api(`/api/dev/send-always-out-reminder?passcode=${encodeURIComponent(passcode)}`, { method:'POST' }); }
async function sendDevAlwaysOutAnnouncement(passcode){ return api(`/api/dev/send-always-out-announcement?passcode=${encodeURIComponent(passcode)}`, { method:'POST' }); }
async function setMemberBeta(id, isBeta, passcode){ return api(`/api/members/${id}/set-beta?passcode=${encodeURIComponent(passcode)}`, { method:'POST', body: JSON.stringify({ isBeta }) }); }
async function forceSignOutEveryone(passcode){ return api(`/api/dev/force-signout?passcode=${encodeURIComponent(passcode)}`, { method:'POST' }); }
async function resetAllDinnerResponses(passcode){ return api(`/api/dev/reset-all-responses?passcode=${encodeURIComponent(passcode)}`, { method:'POST' }); }
async function resetMemberPin(id, passcode){ return api(`/api/members/${id}/reset-pin?passcode=${encodeURIComponent(passcode)}`, { method:'POST' }); }
async function deleteMemberPermanently(id, passcode){ return api(`/api/members/${id}?passcode=${encodeURIComponent(passcode)}`, { method:'DELETE' }); }
function eventsForDate(events, dateKey){
  return events.filter(e => e.date <= dateKey && (e.end_date || e.date) >= dateKey);
}
async function loadNotices(){ return api('/api/notices'); }
async function postNotice(text){ return api('/api/notices', { method:'POST', body: JSON.stringify({ memberId: currentUserId, text }) }); }
async function updateNotice(id, text){ return api(`/api/notices/${id}`, { method:'PUT', body: JSON.stringify({ text }) }); }
async function deleteNotice(id){ return api(`/api/notices/${id}`, { method:'DELETE' }); }

// ---------- Shared top bar / settings menu ----------
function topBarHTML(title){
  return `
    <div class="top-row">
      <h1 class="date-title">${title}</h1>
      <div style="position:relative;">
        <button class="menu-btn" id="menuBtn">${ICON.menu}</button>
        <div class="settings-menu" id="settingsMenu" style="display:none;"></div>
      </div>
    </div>
  `;
}
function wireTopBar(onRerender){
  const menuBtn = document.getElementById('menuBtn');
  const menu = document.getElementById('settingsMenu');
  menuBtn.onclick = (e) => {
    e.stopPropagation();
    const opening = menu.style.display === 'none';
    if(opening){ renderSettingsMenu(onRerender); menu.style.display = 'block'; }
    else { menu.style.display = 'none'; }
  };
  document.addEventListener('click', function closeOnce(e){
    if(!menu.contains(e.target) && e.target !== menuBtn){ menu.style.display = 'none'; }
  });
}
function renderSettingsMenu(){
  const menu = document.getElementById('settingsMenu');
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const cm = currentMember();
  const isBeta = cm && cm.isBeta;
  menu.innerHTML = `
    <div class="menu-item" id="menuSwitchUser">${ICON.switchUser}<span>Switch user</span></div>
    <div class="menu-item" id="menuEditName">${ICON.edit}<span>Edit your name</span></div>
    <div class="menu-item" id="menuChangePin">${ICON.lock}<span>Change your PIN</span></div>
    <div class="menu-item" id="menuTheme">${isDark ? ICON.sun : ICON.moon}<span>${isDark ? 'Light mode' : 'Dark mode'}</span></div>
    ${isBeta ? `<div class="menu-item" id="menuNotices">${ICON.note}<span>Notices</span></div>` : ''}
    <div class="menu-item" id="menuDev">${ICON.lock}<span>Developer mode</span></div>
  `;
  document.getElementById('menuSwitchUser').onclick = (e) => {
    e.stopPropagation();
    currentUserId = null; localStorage.removeItem(CURRENT_USER_KEY); render();
  };
  document.getElementById('menuEditName').onclick = async (e) => {
    e.stopPropagation();
    menu.style.display = 'none';
    const current = memberName(currentUserId);
    const next = prompt('Edit your name:', current);
    if(!next || !next.trim() || next.trim() === current) return;
    await renameMember(currentUserId, next.trim());
    const m = members.find(m => m.id === currentUserId);
    if(m) m.name = next.trim();
    toast('Name updated');
    render();
  };
  document.getElementById('menuTheme').onclick = (e) => { e.stopPropagation(); menu.style.display='none'; toggleTheme(); };
  if(isBeta){
    document.getElementById('menuNotices').onclick = (e) => { e.stopPropagation(); menu.style.display='none'; activeTab = 'notices'; render(); };
  }
  document.getElementById('menuChangePin').onclick = async (e) => {
    e.stopPropagation();
    menu.style.display = 'none';
    const m = members.find(m => m.id === currentUserId);
    let oldPin = '';
    if(m && m.hasPin){
      oldPin = prompt('Enter your current PIN:');
      if(oldPin === null) return;
    }
    let newPin;
    while(true){
      newPin = prompt('Choose a new 4-digit PIN:');
      if(newPin === null) return;
      if(!/^\d{4}$/.test(newPin)){ alert('PIN must be exactly 4 digits.'); continue; }
      const confirmPin = prompt('Confirm the new PIN:');
      if(confirmPin !== newPin){ alert("Those didn't match - try again."); continue; }
      break;
    }
    try {
      await changePin(currentUserId, oldPin, newPin);
      if(m) m.hasPin = true;
      toast('PIN updated');
    } catch(err) {
      alert(err.message || 'Could not update PIN');
    }
  };
  document.getElementById('menuDev').onclick = (e) => { e.stopPropagation(); menu.style.display='none'; openDeveloperMode(); };
}

const VERSION_LOG = [
  {
    version: '2.5',
    title: 'Developer Mode cleanup',
    items: [
      "Everyone list moved to the top - no more scrolling past every button to see it",
      "Each person's row is compact by default; tap a name for PIN, notifications, stats, activity, and delete",
      "Can now permanently delete a household member, with two separate confirmations",
      "Activity log now records every notification actually sent, and to whom",
    ],
  },
  {
    version: '2.4',
    title: 'Always Out',
    items: [
      "Added an Always Out toggle for anyone away on a gap year, at uni, or moved out - defaults you to out unless you tap In for a specific day",
      "A weekly reminder confirms you're still set to Always Out",
    ],
  },
  {
    version: '2.3',
    title: 'Birthday celebrations',
    items: [
      "The app now pops up a confetti birthday message the first time anyone opens it on someone's birthday",
    ],
  },
  {
    version: '2.2',
    title: 'Clearer dinner card',
    items: [
      "Who's in for dinner now shows directly on the card, no extra tap needed",
      "On It's monthly tally moved out of the shared view",
    ],
  },
  {
    version: '2.1',
    title: 'Today and Week merged',
    items: [
      'One tab now instead of two - tap a dot on the week grid to set In, +1, or Out',
      'The old day-by-day list is gone, since the grid did the same job faster',
    ],
  },
  {
    version: '2.0.1',
    title: 'Shopping reminder',
    betaOnly: true,
    items: [
      "Added a Thursday evening push notification - a heads-up that Friday's the deadline to add anything to that week's shop",
    ],
  },
  {
    version: '2.0',
    title: 'Shopping and On It',
    betaOnly: true,
    items: [
      'Added a shared shopping list - tag who requested each item, only they can edit it',
      "Added \"On It\" - claim cooking or the dog walk, with a simple monthly tally of who's had a turn",
      'Notices moved into the settings menu to make room',
    ],
  },
  {
    version: '1.5',
    title: 'Personal PINs',
    items: [
      'Everyone now has a 4-digit PIN protecting their identity',
      'Signing in as someone else requires their PIN',
      'Existing members are prompted to set a PIN the first time they sign in after this update',
      'Added "Change your PIN" to the settings menu',
    ],
  },
  {
    version: '1.4',
    title: 'Settings, recurring events, activity log',
    items: [
      'Added a settings menu (top right) with switch user, dark mode, and this version log',
      'Calendar events can now repeat weekly, fortnightly, or monthly',
      'Notices can be edited, not just deleted',
      'Only the person who made a calendar event can edit or delete it',
      'Added a private, passcode-protected activity log for troubleshooting',
    ],
  },
  {
    version: '1.3',
    title: 'Multi-day events and clean-up tools',
    items: [
      'Calendar events can now span a real date range, as one editable entry',
      'Added "reset your responses" and "reset your events" buttons',
      'Fixed a timezone bug that occasionally mislabeled today\'s date',
      'Notification titles now read "Dinner Reminder, from Church Road"',
    ],
  },
  {
    version: '1.2',
    title: 'Redesign',
    items: [
      'New warm, rounded visual style with light and dark mode',
      'Added bottom tab navigation: Today, Week, Calendar, Notices',
      'Added the "This Week" spreadsheet grid for quick planning',
      'Added a proper month-view calendar with a floating add form',
    ],
  },
  {
    version: '1.1',
    title: 'Calendar and notices',
    items: [
      'Added a shared family calendar',
      'Added a noticeboard for one-off household messages',
      'Notices now trigger a push notification with the poster\'s name',
    ],
  },
  {
    version: '1.0',
    title: 'Launch',
    items: [
      'Dinner sign-in with In / +1 / Out per day',
      'Mark a stretch of days in or out at once',
      'Daily push reminder for anyone who hasn\'t responded',
    ],
  },
];

async function returnToDevMode(){
  if(!devPasscodeCache) return openDeveloperMode();
  try {
    const [overview, entries] = await Promise.all([
      loadDevOverview(devPasscodeCache),
      api(`/api/activity?passcode=${encodeURIComponent(devPasscodeCache)}`),
    ]);
    renderDevMode(overview, entries, null);
  } catch(e) {
    openDeveloperMode();
  }
}

function renderWhatsNew(){
  els.app.innerHTML = `
    <div class="top-row">
      <h1 class="date-title">What's New</h1>
      <button class="btn-ghost" id="closeWhatsNew">Back</button>
    </div>
    ${VERSION_LOG.map(v => `
      <div class="card">
        <div class="card-header" style="margin-bottom:8px;">
          <div class="card-title">${v.title}</div>
          <div class="eating-badge">v${v.version}</div>
        </div>
        <ul style="margin:0; padding-left:18px; color:var(--text-dim); font-size:14px; line-height:1.7;">
          ${v.items.map(i => `<li>${i}</li>`).join('')}
        </ul>
      </div>
    `).join('')}
  `;
  document.getElementById('closeWhatsNew').onclick = () => returnToDevMode();
}

async function openDeveloperMode(){
  const passcode = prompt('Developer passcode:');
  if(!passcode) return;
  let overview, entries;
  try {
    [overview, entries] = await Promise.all([
      loadDevOverview(passcode),
      api(`/api/activity?passcode=${encodeURIComponent(passcode)}`),
    ]);
  } catch(e) {
    toast('Incorrect passcode or dev mode not configured');
    return;
  }
  devPasscodeCache = passcode;
  renderDevMode(overview, entries, null);
}

function renderDevMode(overview, entries, expandedId){
  els.app.innerHTML = `
    <div class="top-row">
      <h1 class="date-title">Developer Mode</h1>
      <button class="btn-ghost" id="closeDevMode">Close</button>
    </div>

    <div class="card">
      <div class="field-label">Everyone</div>
      <p class="section-sub">Tap a name for their PIN, notifications, cooking/dog-walk counts, activity, and delete.</p>
      <div id="overviewList"></div>
    </div>

    <div class="card">
      <div class="field-label">What's New</div>
      <p class="section-sub">The full version log, including beta-only features.</p>
      <button class="btn-ghost" id="openWhatsNewBtn">View What's New</button>
    </div>

    <div class="card">
      <div class="field-label">Reminders</div>
      <p class="section-sub">See exactly who gets notified when this fires, and who doesn't.</p>
      <button class="btn-primary" id="devSendReminders">Send reminders now</button>
      <div id="reminderBreakdown" style="margin-top:12px;"></div>
    </div>

    <div class="card">
      <div class="field-label">Always Out notifications</div>
      <p class="section-sub">Send the weekly confirmation on demand, or announce the feature to everyone.</p>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button class="btn-ghost" id="sendAlwaysOutReminderBtn">Send reminder to Always Out people</button>
        <button class="btn-ghost" id="sendAlwaysOutAnnounceBtn">Send "New: Always Out" to everyone</button>
      </div>
      <div id="alwaysOutSendStatus" style="margin-top:8px; font-size:12px; color:var(--text-dim);"></div>
    </div>

    <div class="card">
      <div class="field-label">Sign everyone out</div>
      <p class="section-sub">Forces every device to sign out next time it opens the app, so anyone without a PIN gets prompted to set one.</p>
      <button class="btn-ghost" id="forceSignOutBtn">Sign everyone out</button>
    </div>

    <div class="card">
      <div class="field-label">Reset all dinner responses</div>
      <p class="section-sub">Clears everyone's in/out history for every day - a full reset, not just one person's.</p>
      <button class="btn-ghost" id="resetAllBtn">Reset ALL dinner responses</button>
    </div>

    <div class="card">
      <div class="field-label">Full activity log</div>
      <div id="fullLog"></div>
    </div>
  `;

  document.getElementById('closeDevMode').onclick = () => render();
  document.getElementById('openWhatsNewBtn').onclick = () => renderWhatsNew();

  document.getElementById('forceSignOutBtn').onclick = async () => {
    if(!confirm("Sign everyone out? Next time anyone opens the app on any device, they'll need to pick their name again - and set a PIN if they don't have one.")) return;
    try {
      await forceSignOutEveryone(devPasscodeCache);
      toast('Done - everyone will be signed out next time they open the app');
    } catch(e) { toast('Failed to trigger sign-out'); }
  };

  document.getElementById('resetAllBtn').onclick = async () => {
    if(!confirm("Clear EVERY dinner response from EVERY person, for every date? This can't be undone.")) return;
    try {
      await resetAllDinnerResponses(devPasscodeCache);
      toast('All dinner responses cleared');
    } catch(e) { toast('Failed to reset'); }
  };

  document.getElementById('sendAlwaysOutReminderBtn').onclick = async () => {
    const statusEl = document.getElementById('alwaysOutSendStatus');
    statusEl.innerHTML = 'Sending...';
    try {
      const result = await sendDevAlwaysOutReminder(devPasscodeCache);
      if(result.error){ statusEl.textContent = `Error: ${result.error}`; return; }
      const targets = result.targets || [];
      statusEl.innerHTML = targets.length === 0
        ? 'Nobody to send to - no one is set to Always Out with notifications on.'
        : `Sent to: ${targets.map(t => `${t.name} (${t.outcome})`).join(', ')}`;
    } catch(e) { statusEl.textContent = 'Failed to send'; }
  };
  document.getElementById('sendAlwaysOutAnnounceBtn').onclick = async () => {
    if(!confirm('Send the "New: Always Out" announcement to everyone with notifications on?')) return;
    const statusEl = document.getElementById('alwaysOutSendStatus');
    statusEl.textContent = 'Sending...';
    try {
      const result = await sendDevAlwaysOutAnnouncement(devPasscodeCache);
      statusEl.textContent = `Sent to ${result.sent} device${result.sent === 1 ? '' : 's'}`;
    } catch(e) { statusEl.textContent = 'Failed to send'; }
  };

  document.getElementById('devSendReminders').onclick = async () => {
    const holder = document.getElementById('reminderBreakdown');
    holder.innerHTML = `<p class="section-sub" style="margin:0;">Sending...</p>`;
    try {
      const result = await sendDevReminders(devPasscodeCache);
      const labels = { sent: 'Sent', already_responded: 'Already responded', no_subscription: 'Notifications off', failed: 'Failed to send', always_out: 'Always Out (skipped)' };
      const colors = { sent: 'var(--in)', already_responded: 'var(--text-dim)', no_subscription: 'var(--out)', failed: 'var(--out)', always_out: 'var(--text-dim)' };
      holder.innerHTML = result.breakdown.map(b => `
        <div style="display:flex; justify-content:space-between; padding:7px 0; border-bottom:1px solid var(--line); font-size:13px;">
          <span>${b.name}</span>
          <span style="color:${colors[b.outcome]}; font-weight:700;">${labels[b.outcome]}</span>
        </div>
      `).join('');
    } catch(e) { holder.innerHTML = `<p class="section-sub" style="margin:0;">Failed to send.</p>`; }
  };

  const overviewList = document.getElementById('overviewList');
  overviewList.innerHTML = overview.map(m => `
    <div style="padding:12px 0; border-bottom:1px solid var(--line);">
      <div style="display:flex; align-items:center; justify-content:space-between; cursor:pointer;" data-expand="${m.id}">
        <div style="display:flex; align-items:center; gap:8px;"><span class="mdot" style="background:${memberColor(m.id)}"></span><b>${m.name}</b>${m.alwaysOut ? `<span style="font-size:10px; font-weight:700; color:var(--out); border:1px solid var(--out); border-radius:6px; padding:1px 6px;">ALWAYS OUT</span>` : ''}</div>
        <div style="display:flex; align-items:center; gap:6px;"><span style="font-size:10px; color:var(--text-dim);">beta</span><div class="switch ${m.isBeta ? 'on' : ''}" data-beta="${m.id}"></div></div>
      </div>
      ${expandedId === m.id ? `
        <div style="margin-top:10px; padding-top:10px; border-top:1px solid var(--line);">
          <div style="font-size:12px; color:var(--text-dim); line-height:1.6; margin-bottom:10px;">
            PIN: ${m.hasPin ? `set <span class="event-del" data-resetpin="${m.id}" style="text-decoration:underline; cursor:pointer;">(reset it)</span>` : 'not set'}<br/>
            Notifications: ${m.hasNotifications ? 'on' : 'off'} | Last sign-in: ${m.lastSignIn ? relTime(m.lastSignIn) : 'never'}
            ${m.hasNotifications ? ` | <span class="event-del" data-testshop="${m.id}" style="text-decoration:underline; cursor:pointer;">send test shopping reminder</span>` : ''}<br/>
            Cooking: ${m.cookMonth} this month, ${m.cookAll} all-time | Dog walks: ${m.walkMonth} this month, ${m.walkAll} all-time
          </div>
          ${memberLogRows(entries, m.id)}
          <div style="margin-top:12px; padding-top:12px; border-top:1px solid var(--line);">
            <span class="event-del" data-delete="${m.id}" style="color:var(--out); font-weight:700; cursor:pointer;">Delete ${m.name} permanently</span>
          </div>
        </div>
      ` : ''}
    </div>
  `).join('');

  overviewList.querySelectorAll('[data-expand]').forEach(el => {
    el.onclick = () => { renderDevMode(overview, entries, expandedId === el.dataset.expand ? null : el.dataset.expand); };
  });
  overviewList.querySelectorAll('[data-beta]').forEach(el => {
    el.onclick = async (e) => {
      e.stopPropagation();
      const id = el.dataset.beta;
      const m = overview.find(x => x.id === id);
      const next = !m.isBeta;
      await setMemberBeta(id, next, devPasscodeCache);
      m.isBeta = next;
      const localM = members.find(x => x.id === id);
      if(localM) localM.isBeta = next;
      renderDevMode(overview, entries, expandedId);
    };
  });
  overviewList.querySelectorAll('[data-resetpin]').forEach(el => {
    el.onclick = async (e) => {
      e.stopPropagation();
      const id = el.dataset.resetpin;
      const m = overview.find(x => x.id === id);
      if(!confirm(`Reset ${m.name}'s PIN? They'll be asked to set a new one next time they sign in.`)) return;
      await resetMemberPin(id, devPasscodeCache);
      m.hasPin = false;
      toast('PIN reset');
      renderDevMode(overview, entries, expandedId);
    };
  });
  overviewList.querySelectorAll('[data-testshop]').forEach(el => {
    el.onclick = async (e) => {
      e.stopPropagation();
      const id = el.dataset.testshop;
      const m = overview.find(x => x.id === id);
      try {
        const result = await sendDevShoppingReminder(id, devPasscodeCache);
        toast(result.sent > 0 ? `Sent to ${m.name}` : `Nothing sent - check their notification status`);
      } catch(e) { toast('Failed to send'); }
    };
  });
  overviewList.querySelectorAll('[data-delete]').forEach(el => {
    el.onclick = async (e) => {
      e.stopPropagation();
      const id = el.dataset.delete;
      const m = overview.find(x => x.id === id);
      if(!confirm(`Permanently delete ${m.name}? This removes them and ALL their data - dinner history, calendar events they made, notices, shopping items, cooking/dog walk claims - everywhere in the app. This cannot be undone.`)) return;
      const typed = prompt(`To confirm, type ${m.name}'s name exactly:`);
      if(typed !== m.name){ toast('Names did not match - nothing deleted'); return; }
      try {
        await deleteMemberPermanently(id, devPasscodeCache);
        toast(`${m.name} has been deleted`);
        openDeveloperMode();
      } catch(err) { toast('Failed to delete'); }
    };
  });

  document.getElementById('fullLog').innerHTML = memberLogRows(entries, null);
}

function memberLogRows(entries, filterMemberId){
  const rows = filterMemberId ? entries.filter(e => e.member_id === filterMemberId) : entries;
  if(rows.length === 0) return `<p class="section-sub" style="margin:0;">Nothing logged yet.</p>`;
  return rows.slice(0, filterMemberId ? 50 : 300).map(e => `
    <div style="padding:9px 0; border-bottom:1px solid var(--line); font-size:12.5px;">
      <div style="font-weight:700;">${filterMemberId ? '' : memberName(e.member_id) + ' - '}${e.action}</div>
      ${e.detail ? `<div style="color:var(--text-dim); margin-top:2px;">${e.detail.replace(/</g,'&lt;')}</div>` : ''}
      <div style="color:var(--text-dim); font-size:11px; margin-top:2px;">${new Date(e.created_at).toLocaleString('en-GB')}</div>
    </div>
  `).join('');
}


async function syncPushSubscriptionOwner(){
  if(!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if(sub){
      // Keeps the server's record of "who does this device's notifications belong to"
      // in sync with whoever is currently signed in on this device.
      await api('/api/subscribe', { method:'POST', body: JSON.stringify({ subscription: sub, memberId: currentUserId }) });
    }
  } catch(e) { /* non-critical, ignore */ }
}

async function promptSetPin(memberId, name){
  while(true){
    const pin = prompt(`Set a 4-digit PIN for ${name}. You'll need it to sign in as ${name} on any device:`);
    if(pin === null) return false;
    if(!/^\d{4}$/.test(pin)){ alert('PIN must be exactly 4 digits.'); continue; }
    const confirmPin = prompt('Confirm the PIN:');
    if(confirmPin !== pin){ alert("Those didn't match - try again."); continue; }
    try {
      await setPin(memberId, pin);
      toast('PIN set');
      return true;
    } catch(e) {
      alert(e.message || 'Could not set PIN, try again.');
      return false;
    }
  }
}
async function promptVerifyPin(memberId, name){
  const pin = prompt(`Enter ${name}'s PIN:`);
  if(pin === null) return false;
  try {
    const result = await verifyPin(memberId, pin);
    if(!result.ok){ alert('Incorrect PIN.'); return false; }
    return true;
  } catch(e) {
    alert('Something went wrong checking the PIN.');
    return false;
  }
}

async function render(){
  if(members.length === 0){ els.bottomNav.style.display='none'; els.fab.style.display='none'; renderOnboarding(); return; }
  const saved = localStorage.getItem(CURRENT_USER_KEY);
  if(saved && members.some(m => m.id === saved)) {
    currentUserId = saved;
    syncPushSubscriptionOwner();
    if(!sessionSignInLogged){ sessionSignInLogged = true; logSignIn(currentUserId); }
  }
  if(!currentUserId){ els.bottomNav.style.display='none'; els.fab.style.display='none'; renderWhoAmI(); return; }
  const cm = currentMember();
  if(cm && !cm.seenAlwaysOutInfo){
    cm.seenAlwaysOutInfo = true; // prevent re-trigger this session while the server call completes
    showAlwaysOutInfo(() => markSeenAlwaysOutInfo(cm.id));
  }
  renderBottomNav();
  await renderTab();
}

function renderBottomNav(){
  const cm = currentMember();
  const isBeta = cm && cm.isBeta;
  const tabs = isBeta
    ? [
        { id:'today', label:'Today', icon:ICON.home },
        { id:'calendar', label:'Calendar', icon:ICON.cal },
        { id:'shopping', label:'Shopping', icon:ICON.cart },
        { id:'onit', label:'On It', icon:ICON.handCheck },
      ]
    : [
        { id:'today', label:'Today', icon:ICON.home },
        { id:'calendar', label:'Calendar', icon:ICON.cal },
        { id:'notices', label:'Notices', icon:ICON.note },
      ];
  els.bottomNav.style.display = 'flex';
  els.bottomNav.innerHTML = tabs.map(t => `
    <div class="nav-item ${activeTab===t.id?'active':''}" data-tab="${t.id}">${t.icon}<span>${t.label}</span></div>
  `).join('');
  els.bottomNav.querySelectorAll('.nav-item').forEach(el => {
    el.onclick = () => { activeTab = el.dataset.tab; render(); };
  });
}

// ---------- Onboarding / identity ----------
function renderOnboarding(){
  els.app.innerHTML = `
    <div class="card">
      <div class="card-title" style="margin-bottom:6px;">Who's in the house?</div>
      <p class="section-sub">Add everyone who might sign in for dinner. You can add more later.</p>
      <div style="display:flex; gap:8px; margin-bottom:14px;">
        <input type="text" id="nameInput" placeholder="First name" />
        <button class="btn-primary" id="addBtn">Add</button>
      </div>
      <div id="pillList"></div>
      <div style="margin-top:16px;"><button class="btn-primary" id="doneBtn">Done adding</button></div>
    </div>
  `;
  const pillList = document.getElementById('pillList');
  function drawPills(){ pillList.innerHTML = members.map((m,i)=>`<span class="member-pill"><span class="mdot" style="background:${MEMBER_COLORS[i%MEMBER_COLORS.length]}"></span>${m.name}</span>`).join(''); }
  drawPills();
  document.getElementById('addBtn').onclick = async () => {
    const input = document.getElementById('nameInput');
    const name = input.value.trim();
    if(!name) return;
    const m = await addMember(name);
    input.value = '';
    drawPills();
    const ok = await promptSetPin(m.id, m.name);
    if(ok) m.hasPin = true;
  };
  document.getElementById('nameInput').addEventListener('keydown', (e)=>{ if(e.key === 'Enter') document.getElementById('addBtn').click(); });
  document.getElementById('doneBtn').onclick = () => { if(members.length === 0){ toast('Add at least one person first'); return; } render(); };
}
function renderWhoAmI(){
  els.app.innerHTML = `
    <div class="card" style="text-align:center;">
      <div class="card-title" style="margin-bottom:10px;">Who's checking in?</div>
      <div>${members.map((m,i)=>`<span class="member-pill" data-id="${m.id}"><span class="mdot" style="background:${MEMBER_COLORS[i%MEMBER_COLORS.length]}"></span>${m.name}</span>`).join('')}</div>
      <div style="margin-top:16px;"><button class="btn-ghost" id="addMoreBtn">+ Add someone new</button></div>
    </div>
  `;
  els.app.querySelectorAll('.member-pill').forEach(p=>{
    p.onclick = async () => {
      const m = members.find(m => m.id === p.dataset.id);
      let allowed;
      if(m.hasPin){
        allowed = await promptVerifyPin(m.id, m.name);
      } else {
        toast(`${m.name} doesn't have a PIN yet - set one now`);
        allowed = await promptSetPin(m.id, m.name);
        if(allowed) m.hasPin = true;
      }
      if(!allowed) return;
      currentUserId = m.id;
      localStorage.setItem(CURRENT_USER_KEY, currentUserId);
      localStorage.setItem(SIGNIN_AT_KEY, new Date().toISOString());
      syncPushSubscriptionOwner();
      sessionSignInLogged = true;
      logSignIn(currentUserId);
      render();
    };
  });
  document.getElementById('addMoreBtn').onclick = () => {
    els.app.innerHTML = `
      <div class="card">
        <div class="card-title" style="margin-bottom:10px;">Add someone</div>
        <div style="display:flex; gap:8px;">
          <input type="text" id="nameInput2" placeholder="First name" />
          <button class="btn-primary" id="addBtn2">Add</button>
        </div>
        <button class="btn-ghost" id="backBtn" style="margin-top:12px;">Back</button>
      </div>
    `;
    document.getElementById('addBtn2').onclick = async () => {
      const input = document.getElementById('nameInput2');
      const name = input.value.trim();
      if(!name) return;
      const m = await addMember(name);
      const ok = await promptSetPin(m.id, m.name);
      if(ok) m.hasPin = true;
      renderWhoAmI();
    };
    document.getElementById('backBtn').onclick = renderWhoAmI;
  };
}

async function renderTab(){
  els.fab.style.display = 'none';
  els.app.innerHTML = loadingScreen('Loading...');
  try {
    if(activeTab === 'today') return await renderTodayTab();
    if(activeTab === 'calendar') return await renderCalendarTab();
    if(activeTab === 'notices') return await renderNoticesTab();
    if(activeTab === 'shopping') return await renderShoppingTab();
    if(activeTab === 'onit') return await renderOnItTab();
  } catch(err) {
    console.error('Tab failed to load:', err);
    els.app.innerHTML = `
      <div class="card">
        <div class="card-title" style="margin-bottom:8px;">This page couldn't load</div>
        <p class="section-sub">${(err && err.message) ? err.message.replace(/</g,'&lt;') : 'Something went wrong.'}</p>
        <p class="section-sub">Try switching tabs and coming back, or check the browser console for details.</p>
      </div>
    `;
  }
}

// ---------- Today tab ----------
async function renderTodayTab(){
  const days = Array.from({length:7}, (_,i) => addDays(new Date(), i));
  const dayData = await loadDays(fmtDate(days[0]), fmtDate(days[6]));
  const tk = todayKey();
  const todayObj = dayData[tk] || {};
  const cm = currentMember();
  const fd = new Date(tk + 'T00:00:00');

  let inCount = 0, guestCount = 0, outCount = 0;
  const inMembers = [];
  members.forEach(m => {
    const e = effectiveEntry(m, todayObj);
    if(e && e.status === 'in'){ inCount++; if(e.plusOne) guestCount++; inMembers.push({ id: m.id, name: m.name, plusOne: e.plusOne }); }
    else if(e && e.status === 'out'){ outCount++; }
  });
  const noAnswer = members.length - inCount - outCount;
  const eating = inCount + guestCount;

  els.app.innerHTML = `
    <div class="top-row">
      <div>
        <h1 class="date-title">${fd.toLocaleDateString('en-GB',{weekday:'long', day:'numeric', month:'long'})}</h1>
        <p class="identity-line">You're <b>${memberName(currentUserId)}</b></p>
      </div>
      <div style="position:relative;">
        <button class="menu-btn" id="menuBtn">${ICON.menu}</button>
        <div class="settings-menu" id="settingsMenu" style="display:none;"></div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div class="card-title">Dinner tonight</div>
        <div class="eating-badge">${eating} eating</div>
      </div>
      <p class="section-sub" style="margin:0 0 10px;">${inCount} in${guestCount?` +${guestCount} guests`:''}, ${outCount} out, ${noAnswer} no answer</p>
      <div style="display:flex; flex-wrap:wrap; gap:6px;">
        ${inMembers.length
          ? inMembers.map(m => `<span class="member-pill" style="padding:6px 12px; font-size:13px;"><span class="mdot" style="background:${memberColor(m.id)}"></span>${m.name}${m.plusOne?' +1':''}</span>`).join('')
          : `<p class="section-sub" style="margin:0;">No one signed in yet</p>`
        }
      </div>
    </div>

    <div class="card">
      <p class="section-sub">Everyone's status at a glance - tap a dot to set your own.</p>
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px; flex-wrap:wrap;">
        <span style="font-size:12px; color:var(--text-dim); font-weight:600;">Tap sets:</span>
        <div class="quick-set-btns" style="flex:0 0 auto; width:auto;">
          <button class="qbtn active-in" id="weekModeIn" type="button">In</button>
          <button class="qbtn" id="weekModePlus" type="button">+1</button>
          <button class="qbtn" id="weekModeOut" type="button">Out</button>
        </div>
      </div>
      <div style="overflow-x:auto;">
        <table class="week-table">
          <thead>
            <tr>
              <th style="text-align:left;">Name</th>
              ${days.map(d => `<th>${DOW[d.getDay()]}<br/><span style="font-weight:800;">${d.getDate()}</span></th>`).join('')}
            </tr>
          </thead>
          <tbody id="weekBody"></tbody>
        </table>
      </div>
      <div style="display:flex; gap:16px; margin-top:16px; font-size:12px; color:var(--text-dim); flex-wrap:wrap;">
        <span><span class="week-dot in"></span> In</span>
        <span><span class="week-dot plus"></span> +1</span>
        <span><span class="week-dot out"></span> Out</span>
        <span><span class="week-dot"></span> Not set</span>
      </div>
    </div>

    <div class="card" style="padding:14px 20px; display:flex; align-items:center; justify-content:space-between;">
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-weight:700; font-size:14px;">Always Out</span>
        <span id="alwaysOutInfoBtn" style="cursor:pointer; color:var(--text-dim); font-weight:700; border:1px solid var(--line); border-radius:50%; width:18px; height:18px; display:inline-flex; align-items:center; justify-content:center; font-size:12px;">i</span>
      </div>
      <div class="switch ${cm && cm.alwaysOut ? 'on' : ''}" id="alwaysOutToggle"></div>
    </div>

    <div class="card">
      <div class="field-label" style="margin-bottom:4px;">Away for a stretch?</div>
      <p class="section-sub">Mark several days in or out in one go.</p>
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:flex-end;">
        <div style="flex:1; min-width:120px;"><input type="date" id="bulkFrom" value="${tk}" /></div>
        <div style="flex:1; min-width:120px;"><input type="date" id="bulkTo" value="${fmtDate(addDays(fd,2))}" /></div>
      </div>
      <div class="quick-set-btns" style="margin-top:10px;">
        <button class="qbtn active-out" id="bulkOutBtn" type="button">Out</button>
        <button class="qbtn" id="bulkInBtn" type="button">In</button>
      </div>
      <button class="btn-primary" id="applyBulk" style="margin-top:12px; width:100%;">Apply</button>
    </div>

    <div class="card">
      <div class="field-label">Reset your responses</div>
      <p class="section-sub">Clear today, or wipe your whole history.</p>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button class="btn-ghost" id="clearDayBtn">Clear today's response</button>
        <button class="btn-ghost" id="resetMineBtn">Reset all of ${memberName(currentUserId)}'s responses</button>
      </div>
    </div>

    <div class="card">
      <div class="field-label">Notifications</div>
      <p class="section-sub">Nudge anyone who hasn't set today's status yet.</p>
      <button class="btn-primary" id="enablePush">Turn on notifications</button>
      <span id="pushStatus" style="margin-left:10px; font-size:12px; color:var(--text-dim);"></span>
      <div style="margin-top:14px; padding-top:14px; border-top:1px solid var(--line);">
        <button class="btn-ghost" id="sendNowBtn">Send a reminder now</button>
        <span id="sendNowStatus" style="margin-left:10px; font-size:12px; color:var(--text-dim);"></span>
      </div>
    </div>
  `;

  wireTopBar();

  document.getElementById('alwaysOutInfoBtn').onclick = () => showAlwaysOutInfo();
  document.getElementById('alwaysOutToggle').onclick = async () => {
    const next = !(cm && cm.alwaysOut);
    await setAlwaysOut(currentUserId, next);
    if(cm) cm.alwaysOut = next;
    toast(next ? "You're set to Always Out" : 'Always Out turned off');
    renderTodayTab();
  };

  // Week grid - tap own dots to set In/+1/Out
  let weekMode = 'in';
  const weekModeIn = document.getElementById('weekModeIn');
  const weekModePlus = document.getElementById('weekModePlus');
  const weekModeOut = document.getElementById('weekModeOut');
  function refreshWeekModeBtns(){
    weekModeIn.className = 'qbtn' + (weekMode==='in' ? ' active-in' : '');
    weekModePlus.className = 'qbtn' + (weekMode==='plus' ? ' active-plus' : '');
    weekModeOut.className = 'qbtn' + (weekMode==='out' ? ' active-out' : '');
  }
  weekModeIn.onclick = () => { weekMode = 'in'; refreshWeekModeBtns(); };
  weekModePlus.onclick = () => { weekMode = 'plus'; refreshWeekModeBtns(); };
  weekModeOut.onclick = () => { weekMode = 'out'; refreshWeekModeBtns(); };

  const body = document.getElementById('weekBody');
  function drawBody(){
    body.innerHTML = members.map(m => {
      const isMine = m.id === currentUserId;
      return `
      <tr>
        <td style="text-align:left; font-weight:700;"><span class="mdot" style="background:${memberColor(m.id)}; margin-right:6px;"></span>${m.name}</td>
        ${days.map(d => {
          const key = fmtDate(d);
          const entry = effectiveEntry(m, dayData[key] || {});
          let cls = '';
          if(entry){ cls = entry.status === 'in' ? (entry.plusOne ? 'plus' : 'in') : 'out'; }
          return `<td><div class="week-dot ${isMine ? 'tappable' : ''} ${cls}" ${isMine ? `data-member="${m.id}" data-date="${key}"` : ''}></div></td>`;
        }).join('')}
      </tr>
    `;
    }).join('');
    body.querySelectorAll('.week-dot.tappable').forEach(dot => {
      dot.onclick = async () => {
        const status = weekMode === 'plus' ? 'in' : weekMode;
        const plusOne = weekMode === 'plus';
        await setDay(dot.dataset.date, dot.dataset.member, status, plusOne);
        if(!dayData[dot.dataset.date]) dayData[dot.dataset.date] = {};
        dayData[dot.dataset.date][dot.dataset.member] = { status, plusOne };
        drawBody();
        if(dot.dataset.date === tk) renderTodayTab();
      };
    });
  }
  drawBody();

  let bulkStatus = 'out';
  const bulkOutBtn = document.getElementById('bulkOutBtn');
  const bulkInBtn = document.getElementById('bulkInBtn');
  function refreshBulkBtns(){
    bulkOutBtn.className = 'qbtn' + (bulkStatus==='out' ? ' active-out' : '');
    bulkInBtn.className = 'qbtn' + (bulkStatus==='in' ? ' active-in' : '');
  }
  bulkOutBtn.onclick = () => { bulkStatus = 'out'; refreshBulkBtns(); };
  bulkInBtn.onclick = () => { bulkStatus = 'in'; refreshBulkBtns(); };

  document.getElementById('applyBulk').onclick = async () => {
    const from = document.getElementById('bulkFrom').value;
    const to = document.getElementById('bulkTo').value;
    if(!from || !to || from > to){ toast('Check your dates'); return; }
    let cursor = new Date(from + 'T00:00:00');
    const end = new Date(to + 'T00:00:00');
    let count = 0;
    while(cursor <= end){ await setDay(fmtDate(cursor), currentUserId, bulkStatus, false); count++; cursor.setDate(cursor.getDate()+1); }
    toast(`Marked ${count} day${count===1?'':'s'} ${bulkStatus}`);
    renderTodayTab();
  };

  setupPushButton();

  document.getElementById('clearDayBtn').onclick = async () => {
    if(!confirm(`Clear your dinner response for today?`)) return;
    await clearDayResponse(tk, currentUserId);
    toast('Cleared');
    renderTodayTab();
  };
  document.getElementById('resetMineBtn').onclick = async () => {
    if(!confirm(`Clear all of your dinner responses? This can't be undone.`)) return;
    await resetMemberResponses(currentUserId);
    toast('Your responses have been cleared');
    renderTodayTab();
  };
  document.getElementById('sendNowBtn').onclick = async () => {
    const statusEl = document.getElementById('sendNowStatus');
    statusEl.textContent = 'Sending...';
    try {
      const result = await api('/api/send-reminders', { method: 'POST' });
      statusEl.textContent = `Sent to ${result.sent} device${result.sent === 1 ? '' : 's'}`;
      toast('Reminder sent');
    } catch (e) { statusEl.textContent = 'Something went wrong'; }
  };
}

// ---------- Calendar tab (month grid, range events) ----------
async function renderCalendarTab(){
  if(!calMonthCursor) calMonthCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  if(!calSelectedDate) calSelectedDate = todayKey();

  const year = calMonthCursor.getFullYear();
  const month = calMonthCursor.getMonth();
  const monthLabel = calMonthCursor.toLocaleDateString('en-GB', { month:'long', year:'numeric' });

  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday-first
  const gridStart = addDays(firstOfMonth, -startOffset);
  const cells = Array.from({length:42}, (_,i) => addDays(gridStart, i));

  const rangeFrom = fmtDate(cells[0]);
  const rangeTo = fmtDate(cells[41]);
  const events = await loadEvents(rangeFrom, rangeTo);

  const dowLabels = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const tk = todayKey();

  els.app.innerHTML = `
    ${topBarHTML('Calendar')}

    <div class="card">
      <div class="cal-nav-row">
        <button class="cal-nav-btn" id="calPrev">${ICON.chevLeft}</button>
        <div class="cal-month-label">${monthLabel}</div>
        <button class="cal-nav-btn" id="calNext">${ICON.chevRight}</button>
      </div>
      <div class="cal-grid">
        ${dowLabels.map(l => `<div class="cal-dow">${l}</div>`).join('')}
        ${cells.map(d => {
          const key = fmtDate(d);
          const inMonth = d.getMonth() === month;
          const dayEvents = eventsForDate(events, key);
          const isToday = key === tk;
          const isSelected = key === calSelectedDate;
          const dots = dayEvents.slice(0,3).map(e => `<span class="cal-dot" style="background:${memberColor(e.member_id)}"></span>`).join('');
          const more = dayEvents.length > 3 ? `<span class="cal-more">+${dayEvents.length-3}</span>` : '';
          return `
            <div class="cal-cell ${inMonth?'':'other-month'} ${isToday?'today':''} ${isSelected?'selected':''}" data-date="${key}">
              <div class="cal-daynum">${d.getDate()}</div>
              <div class="cal-dots">${dots}${more}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="card">
      <div class="day-panel-header">
        <div class="card-title" id="selectedDateLabel"></div>
      </div>
      <div id="selectedEvents" style="margin-bottom:14px;"></div>
      <div id="eventForm"></div>
    </div>

    <div class="card">
      <div class="field-label">Reset your events</div>
      <p class="section-sub">Removes every event you've added, across every date.</p>
      <button class="btn-ghost" id="resetMyEventsBtn">Reset ${memberName(currentUserId)}'s events</button>
    </div>
  `;

  wireTopBar();

  document.getElementById('calPrev').onclick = () => { calMonthCursor = new Date(year, month-1, 1); renderCalendarTab(); };
  document.getElementById('calNext').onclick = () => { calMonthCursor = new Date(year, month+1, 1); renderCalendarTab(); };
  els.app.querySelectorAll('.cal-cell').forEach(cell => {
    cell.onclick = () => { calSelectedDate = cell.dataset.date; calEditingId = null; renderCalendarTab(); };
  });

  renderSelectedDayPanel(eventsForDate(events, calSelectedDate));
  renderEventForm();

  document.getElementById('resetMyEventsBtn').onclick = async () => {
    if(!confirm(`Remove every event you've added? This can't be undone.`)) return;
    await resetMemberEvents(currentUserId);
    toast('Your events have been cleared');
    renderCalendarTab();
  };
}

function renderSelectedDayPanel(dayEvents){
  const d = new Date(calSelectedDate + 'T00:00:00');
  document.getElementById('selectedDateLabel').textContent = dayLabel(d);
  const list = document.getElementById('selectedEvents');
  if(dayEvents.length === 0){
    list.innerHTML = `<p class="section-sub" style="margin:0;">No events yet.</p>`;
    return;
  }
  list.innerHTML = dayEvents.map(e => {
    const isRange = e.end_date && e.end_date !== e.date;
    const rangeLabel = isRange
      ? `${new Date(e.date+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'})} - ${new Date(e.end_date+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'})}`
      : '';
    const isMine = e.member_id === currentUserId;
    const metaBits = [memberName(e.member_id)];
    if(e.time) metaBits.push(e.time.slice(0,5));
    return `
    <div class="event-pill">
      <div class="event-pill-left">
        <span class="mdot" style="background:${memberColor(e.member_id)}"></span>
        <div>
          <div class="etext">${e.title.replace(/</g,'&lt;')}</div>
          <div style="font-size:11px; color:var(--text-dim); margin-top:2px;">${metaBits.join(' - ')}</div>
          ${rangeLabel ? `<div style="font-size:11px; color:var(--accent); font-weight:700; margin-top:2px;">${rangeLabel}</div>` : ''}
          ${e.notes ? `<div style="font-size:12px; color:var(--text-dim); margin-top:2px;">${e.notes.replace(/</g,'&lt;')}</div>` : ''}
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:12px;">
        ${isMine ? `<span class="event-del" data-editid="${e.id}">${ICON.edit}</span><span class="event-del" data-id="${e.id}">${ICON.trash}</span>` : ''}
      </div>
    </div>
  `;
  }).join('');
  list.querySelectorAll('[data-id]').forEach(el => {
    el.onclick = async () => { await deleteEvent(el.dataset.id); toast('Event removed'); calEditingId = null; renderCalendarTab(); };
  });
  list.querySelectorAll('[data-editid]').forEach(el => {
    el.onclick = () => {
      const ev = dayEvents.find(e => String(e.id) === el.dataset.editid);
      calEditingId = ev.id;
      renderEventFormWithData(ev);
    };
  });
}

function renderEventForm(){
  const holder = document.getElementById('eventForm');
  holder.innerHTML = `
    <div class="field-label" id="formTitle" style="margin-bottom:10px;">Add an event</div>
    <div class="add-event-row">
      <input type="text" id="evTitle" placeholder="Event title" />
      <input type="time" id="evTime" />
    </div>
    <div style="display:flex; gap:8px; margin-bottom:10px;">
      <div style="flex:1;"><label style="font-size:11px; color:var(--text-dim); display:block; margin-bottom:4px;">Starts</label><input type="date" id="evStart" value="${calSelectedDate}" /></div>
      <div style="flex:1;"><label style="font-size:11px; color:var(--text-dim); display:block; margin-bottom:4px;">Ends</label><input type="date" id="evEnd" value="${calSelectedDate}" /></div>
    </div>
    <div id="repeatRow" style="display:flex; gap:8px; margin-bottom:10px;">
      <div style="flex:1;">
        <label style="font-size:11px; color:var(--text-dim); display:block; margin-bottom:4px;">Repeats</label>
        <select id="evRepeat" style="width:100%; background:var(--panel-2); border:1px solid var(--line); color:var(--text); padding:12px 14px; border-radius:12px; font-family:'Plus Jakarta Sans', sans-serif; font-size:16px;">
          <option value="none">Does not repeat</option>
          <option value="weekly">Weekly</option>
          <option value="fortnightly">Fortnightly</option>
          <option value="monthly">Monthly</option>
        </select>
      </div>
      <div style="flex:1;" id="repeatUntilWrap">
        <label style="font-size:11px; color:var(--text-dim); display:block; margin-bottom:4px;">Until</label>
        <input type="date" id="evRepeatUntil" value="${calSelectedDate}" />
      </div>
    </div>
    <input type="text" id="evNotes" placeholder="Notes (optional)" style="margin-bottom:10px;" />
    <label style="display:flex; align-items:center; gap:8px; margin-bottom:14px; font-size:13px; color:var(--text-dim); cursor:pointer;">
      <input type="checkbox" id="evMarkOut" style="width:16px; height:16px;" />
      Also mark me out for dinner on these days
    </label>
    <div style="display:flex; gap:8px;">
      <button class="btn-primary" id="saveEventBtn" style="flex:1;">Add event</button>
      <button class="btn-ghost" id="cancelEditBtn" style="display:none;">Cancel</button>
    </div>
  `;
  wireEventForm();
}

function renderEventFormWithData(ev){
  renderEventForm();
  document.getElementById('formTitle').textContent = 'Edit event';
  document.getElementById('evTitle').value = ev.title;
  document.getElementById('evTime').value = ev.time ? ev.time.slice(0,5) : '';
  document.getElementById('evStart').value = ev.date;
  document.getElementById('evEnd').value = ev.end_date || ev.date;
  document.getElementById('evNotes').value = ev.notes || '';
  document.getElementById('repeatRow').style.display = 'none';
  document.getElementById('saveEventBtn').textContent = 'Save changes';
  document.getElementById('cancelEditBtn').style.display = 'block';
}

function wireEventForm(){
  document.getElementById('cancelEditBtn').onclick = () => { calEditingId = null; renderCalendarTab(); };
  document.getElementById('saveEventBtn').onclick = async () => {
    const title = document.getElementById('evTitle').value.trim();
    const time = document.getElementById('evTime').value;
    const notes = document.getElementById('evNotes').value.trim();
    const start = document.getElementById('evStart').value;
    const end = document.getElementById('evEnd').value;
    const markOut = document.getElementById('evMarkOut').checked;
    if(!title || !start){ toast('Add a title and start date'); return; }
    if(end < start){ toast('End date is before the start date'); return; }

    const spanDays = Math.round((new Date(end+'T00:00:00') - new Date(start+'T00:00:00')) / 86400000);

    if(calEditingId){
      await updateEvent(calEditingId, start, end, time || null, title, notes || null);
      toast('Event updated');
      if(markOut) await markOutForRange(start, end);
    } else {
      const repeat = document.getElementById('evRepeat').value;
      const until = document.getElementById('evRepeatUntil').value;
      const occurrences = [{ start, end }];
      if(repeat !== 'none' && until && until > start){
        const stepDays = repeat === 'weekly' ? 7 : repeat === 'fortnightly' ? 14 : null;
        let cursorStart = new Date(start + 'T00:00:00');
        while(true){
          if(repeat === 'monthly') cursorStart = new Date(cursorStart.getFullYear(), cursorStart.getMonth()+1, cursorStart.getDate());
          else cursorStart.setDate(cursorStart.getDate() + stepDays);
          const cs = fmtDate(cursorStart);
          if(cs > until) break;
          const cursorEnd = addDays(cursorStart, spanDays);
          occurrences.push({ start: cs, end: fmtDate(cursorEnd) });
        }
      }
      for(const occ of occurrences){
        await addEvent(occ.start, occ.end, time || null, title, notes || null);
        if(markOut) await markOutForRange(occ.start, occ.end);
      }
      toast(occurrences.length > 1 ? `Added ${occurrences.length} occurrences` : (end !== start ? 'Event added across the range' : 'Event added'));
    }
    calEditingId = null;
    renderCalendarTab();
  };
}

async function markOutForRange(start, end){
  let cursor = new Date(start + 'T00:00:00');
  const endD = new Date(end + 'T00:00:00');
  while(cursor <= endD){ await setDay(fmtDate(cursor), currentUserId, 'out', false); cursor.setDate(cursor.getDate()+1); }
}

let noticeEditingId = null;
let onItType = 'cook';
let onItFocusedDate = null;
let shoppingBreakdownOpen = false;

// ---------- Shopping tab ----------
async function renderShoppingTab(){
  const info = shoppingCycleInfo();
  const dateLabel = (d) => d.toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'short' });
  const immediateKey = fmtDate(info.immediateSunday);

  const allItems = await loadShopping();
  const thisWeekItems = allItems.filter(it => !it.cycle_key || it.cycle_key === immediateKey);
  const items = allItems.filter(it => !it.cycle_key || it.cycle_key === info.activeKey);

  const byPerson = {};
  thisWeekItems.forEach(it => { (byPerson[it.member_id] = byPerson[it.member_id] || []).push(it); });
  const breakdownHtml = Object.keys(byPerson).length === 0
    ? `<p class="section-sub" style="margin:0;">Nothing was added for this week.</p>`
    : Object.entries(byPerson).map(([mid, list]) => `
        <div style="margin-bottom:10px;">
          <div style="display:flex; align-items:center; gap:6px; font-weight:700; font-size:13px; margin-bottom:4px;">
            <span class="mdot" style="background:${memberColor(mid)}"></span>${memberName(mid)}
          </div>
          <div style="font-size:13px; color:var(--text-dim); padding-left:16px;">${list.map(i => i.text.replace(/</g,'&lt;')).join(', ')}</div>
        </div>
      `).join('');

  els.app.innerHTML = `
    ${topBarHTML('Shopping')}
    <div class="card">
      <div class="field-label breakdown ${shoppingBreakdownOpen?'open':''}" id="shopBreakdownToggle" style="margin-bottom:4px; cursor:pointer; text-decoration:underline; display:inline-flex; align-items:center; gap:6px;">
        This week's order ${ICON.chevron}
      </div>
      <p class="section-sub" style="margin:0;">
        ${info.pastDeadline
          ? `This week's deadline has passed - arriving ${dateLabel(info.immediateSunday)}. Anything added now goes toward ${dateLabel(info.activeDate)}'s delivery instead.`
          : `Add anything you need by <b style="color:var(--text)">${dateLabel(info.fridayDate)}</b> - arriving ${dateLabel(info.activeDate)}.`
        }
      </p>
      ${shoppingBreakdownOpen ? `<div style="margin-top:12px; padding-top:12px; border-top:1px solid var(--line);">${breakdownHtml}</div>` : ''}
    </div>
    <div class="card">
      <p class="section-sub" style="margin:0 0 10px;">Adding to ${dateLabel(info.activeDate)}'s order.</p>
      <div style="display:flex; gap:8px;">
        <input type="text" id="shopItemInput" placeholder="Add an item..." />
        <button class="btn-primary" id="addShopBtn">Add</button>
      </div>
    </div>
    <div class="card">
      <div id="shopList"></div>
    </div>
  `;
  wireTopBar();

  document.getElementById('shopBreakdownToggle').onclick = () => { shoppingBreakdownOpen = !shoppingBreakdownOpen; renderShoppingTab(); };

  document.getElementById('addShopBtn').onclick = async () => {
    const input = document.getElementById('shopItemInput');
    const text = input.value.trim();
    if(!text) return;
    await addShoppingItem(text, currentUserId);
    input.value = '';
    renderShoppingTab();
  };
  document.getElementById('shopItemInput').addEventListener('keydown', (e) => { if(e.key === 'Enter') document.getElementById('addShopBtn').click(); });

  const list = document.getElementById('shopList');
  if(items.length === 0){ list.innerHTML = `<p class="section-sub" style="margin:0;">Nothing on this list yet.</p>`; return; }

  list.innerHTML = items.map(it => {
    const isMine = it.member_id === currentUserId;
    return `
      <div class="event-pill">
        <div class="event-pill-left">
          <input type="checkbox" class="shop-check" data-id="${it.id}" style="width:19px; height:19px; flex-shrink:0;" />
          <div>
            <div class="etext">${it.text.replace(/</g,'&lt;')}</div>
            <div style="font-size:11px; color:var(--text-dim); margin-top:2px;"><span class="mdot" style="background:${memberColor(it.member_id)}; display:inline-block; margin-right:4px;"></span>${memberName(it.member_id)}</div>
          </div>
        </div>
        ${isMine ? `<span class="event-del" data-editid="${it.id}">${ICON.edit}</span>` : ''}
      </div>
    `;
  }).join('');

  list.querySelectorAll('.shop-check').forEach(cb => {
    cb.onchange = async () => { await deleteShoppingItem(cb.dataset.id); toast('Ticked off'); renderShoppingTab(); };
  });
  list.querySelectorAll('[data-editid]').forEach(el => {
    el.onclick = () => {
      const it = items.find(i => String(i.id) === el.dataset.editid);
      const next = prompt('Edit item:', it.text);
      if(next === null || !next.trim()) return;
      updateShoppingItem(it.id, next.trim()).then(() => renderShoppingTab());
    };
  });
}

// ---------- On It tab (cooking + dog walking rota) ----------
async function renderOnItTab(){
  if(!onItFocusedDate) onItFocusedDate = todayKey();

  const claims = await loadRota(onItType);
  const claimMap = {};
  claims.forEach(c => { claimMap[c.date] = c; });

  const stripDays = Array.from({length:7}, (_,i) => addDays(new Date(), i));
  const focusedClaim = claimMap[onItFocusedDate];
  const fd = new Date(onItFocusedDate + 'T00:00:00');
  const isToday = onItFocusedDate === todayKey();
  const label = onItType === 'cook' ? 'cooking' : 'the dog walk';

  els.app.innerHTML = `
    ${topBarHTML('On It')}
    <div class="segmented">
      <div class="segment ${onItType==='cook'?'active':''}" data-type="cook">Cooking</div>
      <div class="segment ${onItType==='dog_walk'?'active':''}" data-type="dog_walk">Dog Walking</div>
    </div>

    <div class="card">
      <div class="card-title" style="margin-bottom:10px;">${isToday ? 'Today' : dayLabel(fd)}</div>
      ${focusedClaim ? `
        <p class="section-sub" style="margin:0 0 10px;">${focusedClaim.member_id === currentUserId ? `<b style="color:var(--text)">You're</b> on it` : `<b style="color:var(--text)">${memberName(focusedClaim.member_id)}</b> is on it`}${focusedClaim.note ? ' - ' + focusedClaim.note.replace(/</g,'&lt;') : ''}</p>
        ${focusedClaim.member_id === currentUserId ? `<button class="btn-ghost" id="unclaimBtn">Un-claim</button>` : ''}
      ` : `
        <p class="section-sub" style="margin:0 0 10px;">Nobody's on ${label} yet${isToday ? ' tonight' : ''}.</p>
        ${onItType === 'cook' ? `<input type="text" id="claimNote" placeholder="What's for dinner (optional)" style="margin-bottom:10px;" />` : ''}
        <button class="btn-primary" id="claimBtn" style="width:100%;">I'm on it</button>
      `}
    </div>

    <div class="day-strip" id="onItStrip"></div>
  `;

  wireTopBar();
  els.app.querySelectorAll('.segment').forEach(t => { t.onclick = () => { onItType = t.dataset.type; renderOnItTab(); }; });

  if(!focusedClaim){
    document.getElementById('claimBtn').onclick = async () => {
      const note = onItType === 'cook' ? (document.getElementById('claimNote').value.trim() || null) : null;
      try {
        await claimRota(onItType, onItFocusedDate, currentUserId, note);
        toast("You're on it");
        renderOnItTab();
      } catch(e) { toast(e.message || "Couldn't claim that"); renderOnItTab(); }
    };
  } else if(focusedClaim.member_id === currentUserId){
    document.getElementById('unclaimBtn').onclick = async () => {
      await unclaimRota(onItType, onItFocusedDate, currentUserId);
      toast('Un-claimed');
      renderOnItTab();
    };
  }

  const strip = document.getElementById('onItStrip');
  strip.innerHTML = stripDays.map(d => {
    const key = fmtDate(d);
    const c = claimMap[key];
    return `
      <div class="day-card ${key===onItFocusedDate?'focused':''}" data-date="${key}">
        <div class="dlabel">${key===todayKey() ? 'Today' : `${DOW[d.getDay()]} ${d.getDate()}`}</div>
        ${c
          ? `<span class="mdot" style="background:${memberColor(c.member_id)}; width:12px; height:12px; margin:6px 0 4px;"></span><div class="dsub" style="font-weight:700; color:var(--text);">${memberName(c.member_id)}</div>`
          : `<div class="dsub" style="margin-top:16px; color:var(--text-dim);">Open</div>`
        }
      </div>
    `;
  }).join('');
  strip.querySelectorAll('.day-card').forEach(c => { c.onclick = () => { onItFocusedDate = c.dataset.date; renderOnItTab(); }; });
}

// ---------- Notices tab ----------
async function renderNoticesTab(){
  els.app.innerHTML = `
    ${topBarHTML('Notices')}
    <div class="card">
      <div class="field-label" id="noticeFormTitle" style="margin-bottom:10px;">New notice</div>
      <textarea id="noticeText" placeholder="e.g. Back from Kenya the 14th, the car is in for a service Thursday..."></textarea>
      <div style="display:flex; gap:8px; margin-top:10px;">
        <button class="btn-primary" id="postNotice" style="flex:1;">Post</button>
        <button class="btn-ghost" id="cancelNoticeEdit" style="display:none;">Cancel</button>
      </div>
    </div>
    <div class="card" id="noticeCard">
      <div id="noticeList"></div>
    </div>
  `;
  wireTopBar();

  document.getElementById('postNotice').onclick = async () => {
    const ta = document.getElementById('noticeText');
    const text = ta.value.trim();
    if(!text) return;
    if(noticeEditingId){
      await updateNotice(noticeEditingId, text);
      toast('Notice updated');
    } else {
      await postNotice(text);
    }
    noticeEditingId = null;
    ta.value = '';
    renderNoticesTab();
  };
  document.getElementById('cancelNoticeEdit').onclick = () => { noticeEditingId = null; renderNoticesTab(); };

  const notices = await loadNotices();
  const list = document.getElementById('noticeList');
  if(notices.length === 0){ list.innerHTML = `<p class="section-sub" style="margin:0;">Nothing posted yet.</p>`; return; }
  list.innerHTML = notices.map(n => {
    const isMine = n.member_id === currentUserId;
    return `
    <div class="notice">
      ${isMine ? `<span class="notice-del" data-editid="${n.id}" style="float:right; margin-left:12px;">edit</span><span class="notice-del" data-id="${n.id}">remove</span>` : ''}
      <div class="notice-meta"><span class="mdot" style="background:${memberColor(n.member_id)}"></span>${memberName(n.member_id)} | ${relTime(n.created_at)}</div>
      <div class="notice-text">${n.text.replace(/</g,'&lt;')}</div>
    </div>
  `;
  }).join('');
  list.querySelectorAll('[data-id]').forEach(el => { el.onclick = async () => { await deleteNotice(el.dataset.id); renderNoticesTab(); }; });
  list.querySelectorAll('[data-editid]').forEach(el => {
    el.onclick = () => {
      const n = notices.find(n => String(n.id) === el.dataset.editid);
      noticeEditingId = n.id;
      document.getElementById('noticeText').value = n.text;
      document.getElementById('noticeFormTitle').textContent = 'Edit notice';
      document.getElementById('postNotice').textContent = 'Save changes';
      document.getElementById('cancelNoticeEdit').style.display = 'block';
      document.getElementById('noticeText').focus();
    };
  });
}
function relTime(iso){
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff/60000);
  if(mins < 1) return 'just now';
  if(mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins/60);
  if(hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs/24)}d ago`;
}

// ---------- Push notifications ----------
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}
async function setupPushButton(){
  const btn = document.getElementById('enablePush');
  const statusEl = document.getElementById('pushStatus');
  if(!btn) return;
  if(!('serviceWorker' in navigator) || !('PushManager' in window)){
    statusEl.textContent = 'Not supported on this device/browser'; btn.disabled = true; return;
  }
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  if(existing){ statusEl.textContent = 'On for this device'; }
  btn.onclick = async () => {
    const { key } = await api('/api/vapid-public-key');
    if(!key){ toast('Server has no VAPID key configured yet'); return; }
    const permission = await Notification.requestPermission();
    if(permission !== 'granted'){ toast('Permission not granted'); return; }
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
    await api('/api/subscribe', { method:'POST', body: JSON.stringify({ subscription: sub, memberId: currentUserId }) });
    statusEl.textContent = 'On for this device';
    toast('Notifications turned on');
  };
}

(async function init(){
  initTheme();
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('/sw.js').catch(err => console.error('SW registration failed', err)); }

  // Extra safety net for older iOS: nudge the scroll container after keyboard closes.
  document.addEventListener('focusout', (e) => {
    if(e.target.matches('input, textarea')){
      const area = document.getElementById('scrollArea');
      setTimeout(() => { if(area) area.scrollTop = area.scrollTop; }, 50);
    }
  });

  // Free hosting spins down after inactivity, so the very first load of the day
  // can take up to 30s while the server wakes up. Explain that instead of a blank screen.
  const wakeTimer = setTimeout(() => {
    els.app.innerHTML = loadingScreen("Waking up... The household's been quiet for a bit, so the server's starting back up. This can take up to 30 seconds - only happens after a few minutes of no one using it.");
  }, 1500);

  try {
    await loadMembers();
  } finally {
    clearTimeout(wakeTimer);
  }

  try {
    const { forceSignOutAt } = await api('/api/force-signout-check');
    if(forceSignOutAt){
      const localSignInAt = localStorage.getItem(SIGNIN_AT_KEY);
      if(!localSignInAt || new Date(localSignInAt) < new Date(forceSignOutAt)){
        localStorage.removeItem(CURRENT_USER_KEY);
        localStorage.removeItem(SIGNIN_AT_KEY);
      }
    }
  } catch(e) { /* non-critical - if this fails, just proceed normally */ }

  render();
  checkBirthdays();
})();
