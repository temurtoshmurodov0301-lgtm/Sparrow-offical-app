/* Storage keys - same as other pages so everything syncs */
const LS_CHILDREN = 'sparrow_children_v1';
const LS_ACT = 'sparrow_activities_v1';
const LS_SETTINGS = 'sparrow_settings_v1';

function read(key, fallback) {
  try {
    const r = localStorage.getItem(key);
    return r ? JSON.parse(r) : fallback;
  } catch (e) {
    return fallback;
  }
}

function write(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

// ensure defaults exist (same defaults used elsewhere)
if (read(LS_CHILDREN, null) === null) write(LS_CHILDREN, []);
if (read(LS_ACT, null) === null) write(LS_ACT, []);
if (read(LS_SETTINGS, null) === null) {
  write(LS_SETTINGS, {
    globalCategories: [
      {id:'gaming', name:'Gaming centers', blocked:true, keywords:['game','play','arcade']},
      {id:'fastfood', name:'Fast food', blocked:false, keywords:['burger','pizza','kfc','mcdonald']},
      {id:'drinks', name:'Energy drinks', blocked:true, keywords:['energy','monster','red bull','soda']},
      {id:'alcohol', name:'Alcohol', blocked:true, keywords:['beer','alcohol','wine']},
      {id:'transport', name:'Transport', blocked:false, keywords:['taxi','uber','bolt','transport']},
      {id:'education', name:'Education', blocked:false, keywords:['book','school','course','edu']}
    ],
    allowList: []
  });
}

/* UI elements */
const childrenListEl = document.getElementById('childrenList');
const recentListEl = document.getElementById('recentList');
const totalBalanceEl = document.getElementById('totalBalance');

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"'`=\/]/g, function(c) {
    return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '/': '&#x2F;', '`': '&#x60', '=': '&#x3D'}[c]
  });
}

function renderChildrenSummary() {
  const kids = read(LS_CHILDREN, []);
  childrenListEl.innerHTML = '';
  if (kids.length === 0) {
    childrenListEl.innerHTML = `<div class="muted" style="padding:12px;border-radius:8px;background:#fbfdff">No children yet. Click Add child to create a profile (no real personal data required).</div>`;
    totalBalanceEl.textContent = 'Sum 0.00';
    return;
  }
  let total = 0;
  kids.forEach((k, idx) => {
    total += Number(k.balance || 0);
    const row = document.createElement('div');
    row.style.marginTop = '8px';
    row.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
        <div style="display:flex;align-items:center;gap:10px">
          <span class="emoji-avatar">${escapeHtml(k.emoji || '😎')}</span>
          <div>
            <div style="font-weight:700">${escapeHtml(k.name || 'Child')}</div>
            <div class="small muted">Age: ${k.age ? escapeHtml(String(k.age)) : '—'}</div>
          </div>
        </div>
        <div style="text-align:right">
          <div class="chip">Sum ${(k.balance || 0).toFixed(2)}</div>
          <div style="margin-top:6px;display:flex;gap:6px;justify-content:flex-end">
            <button class="btn-ghost" data-idx="${idx}" onclick="openFamilyView(${idx})">Open</button>
            <button class="btn-ghost" data-idx="${idx}" onclick="goSend('${k.id}')" style="color:#0ea5e9">Send</button>
          </div>
        </div>
      </div>
    `;
    childrenListEl.appendChild(row);
  });
  totalBalanceEl.textContent = 'Sum ' + total.toFixed(2);
}

// recent activity
function renderRecent() {
  const acts = read(LS_ACT, []).slice().reverse();
  recentListEl.innerHTML = '';
  if (acts.length === 0) {
    recentListEl.innerHTML = `<div class="small muted">No activity yet — try sending money from Send page.</div>`;
    return;
  }
  acts.slice(0, 5).forEach(a => {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.justifyContent = 'space-between';
    row.style.padding = '8px 0';
    row.style.borderBottom = '1px dashed #eef2f7';
    row.innerHTML = `<div><div style="font-weight:600">${escapeHtml(a.note || ('Top-up at ' + (a.merchant || 'merchant')))}</div><div class="small muted">${new Date(a.time).toLocaleString()}</div></div><div style="font-weight:700">Sum ${Number(a.amount).toFixed(2)}</div>`;
    recentListEl.appendChild(row);
  });
}

// navigation helpers
function openFamilyView(idx) {
  // open family.html and open detail for child index via query param position
  const kids = read(LS_CHILDREN, []);
  if (!kids[idx]) return alert('Child not found');
  location.href = 'family.html?open=' + encodeURIComponent(kids[idx].id);
}

function goSend(childId) {
  location.href = 'send.html?child=' + encodeURIComponent(childId);
}

// quick actions
document.getElementById('viewFamily').addEventListener('click', () => location.href = 'family.html');
document.getElementById('viewRestr').addEventListener('click', () => location.href = 'restrict.html');
document.getElementById('quickSend').addEventListener('click', () => location.href = 'send.html');

// Add child modal wiring (shared)
document.getElementById('btnAddChildTop').addEventListener('click', () => {
  document.getElementById('childModal').style.display = 'flex';
  document.getElementById('childName').value = '';
  document.getElementById('childAge').value = '';
  document.getElementById('childEmoji').value = '';
});
document.getElementById('closeChildModal').addEventListener('click', () => document.getElementById('childModal').style.display = 'none');

document.getElementById('saveChild').addEventListener('click', () => {
  const name = document.getElementById('childName').value.trim();
  const age = Number(document.getElementById('childAge').value) || null;
  const emoji = document.getElementById('childEmoji').value.trim() || '😎';
  if (!name) return alert('Enter a display name (no personal info).');
  const kids = read(LS_CHILDREN, []);
  const newChild = {
    id: 'c_' + Date.now(),
    name,
    age,
    emoji,
    balance: 0,
    created: new Date().toISOString(),
    restrictions: null,
    tokens: 0
  };
  kids.push(newChild);
  write(LS_CHILDREN, kids);
  document.getElementById('childModal').style.display = 'none';
  renderChildrenSummary();
  renderRecent();
  // smooth scroll to family section
  document.getElementById('summarySection').scrollIntoView({
    behavior: 'smooth'
  });
});

// initial render
renderChildrenSummary();
renderRecent();

// allow link to open child if page loaded with query param ?open=childId
(function checkOpen() {
  const q = new URL(location.href).searchParams.get('open');
  if (q) {
    const kids = read(LS_CHILDREN, []);
    const idx = kids.findIndex(k => k.id === q);
    if (idx !== -1) openFamilyView(idx);
  }
})();