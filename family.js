/* ========= STORAGE KEYS & HELPERS ========= */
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

// initial defaults
if (read(LS_CHILDREN, null) === null) write(LS_CHILDREN, []); // start empty (no names included)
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

/* ========= RENDER CHILD LIST ========= */
const childrenListEl = document.getElementById('childrenList');
const detailContainer = document.getElementById('childDetailContainer');

function renderChildren() {
  const kids = read(LS_CHILDREN, []);
  childrenListEl.innerHTML = '';
  if (kids.length === 0) {
    childrenListEl.innerHTML = `<div class="muted" style="padding:12px">No children yet. Click Add child to create a profile for a child account (no real personal info needed).</div>`;
    return;
  }
  kids.forEach((k, idx) => {
    const wrapper = document.createElement('div');
    wrapper.style.marginTop = '8px';
    wrapper.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;justify-content:space-between">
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
            <button class="btn-ghost" data-idx="${idx}" onclick="openChildDetail(${idx})">View</button>
            <button class="btn-ghost" data-idx="${idx}" onclick="deleteChild(${idx})" style="color:#ef4444">Delete</button>
          </div>
        </div>
      </div>
    `;
    childrenListEl.appendChild(wrapper);
  });
}

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"'`=\/]/g, function(c) {
    return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '/': '&#x2F;', '`': '&#x60;', '=': '&#x3D;'}[c]
  });
}

/* ========= CHILD DETAIL VIEW ========= */
function openChildDetail(index) {
  const kids = read(LS_CHILDREN, []);
  const child = kids[index];
  if (!child) return;
  // render a detailed card with transactions and controls
  const acts = read(LS_ACT, []);
  const childActs = acts.filter(a => a.childId === child.id);

  detailContainer.innerHTML = `
    <div class="card" style="margin-top:12px">
      <div style="display:flex;gap:12px;align-items:center;justify-content:space-between">
        <div style="display:flex;gap:12px;align-items:center">
          <span class="emoji-avatar">${escapeHtml(child.emoji || '😎')}</span>
          <div>
            <div style="font-weight:700">${escapeHtml(child.name || 'Child')}</div>
            <div class="small muted">Age: ${child.age ? escapeHtml(String(child.age)) : '—'}</div>
          </div>
        </div>
        <div style="text-align:right">
          <div class="small muted">Balance</div>
          <div style="font-weight:700;font-size:18px">Sum ${(child.balance || 0).toFixed(2)}</div>
        </div>
      </div>

      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn-primary" onclick="jumpToSend('${child.id}')">Send money</button>
        <button class="btn-ghost" onclick="openRestrictFor('${child.id}')">Manage restrictions</button>
        <button class="btn-ghost" onclick="exportChildCSV('${child.id}')">Export CSV</button>
      </div>

      <div style="margin-top:12px">
        <div style="font-weight:600">Recent activity</div>
        <div id="childActs" style="margin-top:8px"></div>
      </div>

      <div style="margin-top:12px">
        <div style="font-weight:600">Saving goal</div>
        <div class="small muted">Create a goal to teach saving. (Demo only)</div>
        <div style="margin-top:8px;display:flex;gap:8px;align-items:center">
          <input id="goalValue" type="number" placeholder="Target amount" class="p-2 border rounded" style="flex:1"/>
          <button class="btn-primary" onclick="saveGoal('${child.id}')">Save</button>
        </div>
        <div id="goalView" style="margin-top:8px"></div>
      </div>

    </div>
  `;
  // render child activities
  const actsEl = document.getElementById('childActs');
  actsEl.innerHTML = '';
  if (childActs.length === 0) actsEl.innerHTML = '<div class="small muted">No transactions yet.</div>';
  else {
    childActs.slice().reverse().forEach(a => {
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.justifyContent = 'space-between';
      row.style.padding = '8px 0';
      row.style.borderBottom = '1px dashed #eef2f7';
      row.innerHTML = `<div><div style="font-weight:600">${escapeHtml(a.note || 'Top-up')}</div><div class="small muted">${new Date(a.time).toLocaleString()}</div></div><div style="font-weight:700">Sum ${Number(a.amount).toFixed(2)}</div>`;
      actsEl.appendChild(row);
    });
  }

  // render goal if exists
  const goalData = child.goal || null;
  const goalView = document.getElementById('goalView');
  if (goalData) {
    goalView.innerHTML = `<div style="padding:8px;border-radius:8px;background:#fbfbfe"><div style="font-weight:700">Target: Sum ${Number(goalData.target).toFixed(2)}</div><div class="small muted">Saved: Sum ${Number(child.balance || 0).toFixed(2)}</div></div>`;
  } else goalView.innerHTML = `<div class="small muted">No goal set</div>`;

  // scroll to detail
  detailContainer.scrollIntoView({
    behavior: 'smooth'
  });
}

function saveGoal(childId) {
  const val = Number(document.getElementById('goalValue').value);
  if (!val || val <= 0) return alert('Enter a valid target amount');
  const kids = read(LS_CHILDREN, []);
  const idx = kids.findIndex(k => k.id === childId);
  if (idx === -1) return;
  kids[idx].goal = {
    target: val,
    created: new Date().toISOString()
  };
  write(LS_CHILDREN, kids);
  openChildDetail(idx);
}

/* ========= ADD / DELETE CHILD ========= */
document.getElementById('btnAddChild').addEventListener('click', () => {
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
  if (!name) return alert('Enter a display name (no private info).');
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
  renderChildren();
  openChildDetail(kids.length - 1);
});

function deleteChild(index) {
  if (!confirm('Delete this child profile? (demo only)')) return;
  const kids = read(LS_CHILDREN, []);
  const removed = kids.splice(index, 1);
  write(LS_CHILDREN, kids);
  renderChildren();
  detailContainer.innerHTML = '';
}

/* ========= UTILS FOR NAV / SEND / RESTRICT HANDOVER ========= */
function jumpToSend(childId) {
  // open send.html with query param
  location.href = 'send.html?child=' + encodeURIComponent(childId);
}

function openRestrictFor(childId) {
  location.href = 'restrict.html?child=' + encodeURIComponent(childId);
}

/* ========= EXPORT CSV ========= */
function exportChildCSV(childId) {
  const kids = read(LS_CHILDREN, []);
  const c = kids.find(x => x.id === childId);
  if (!c) return alert('Child not found');
  const acts = read(LS_ACT, []).filter(a => a.childId === childId);
  let csv = 'time,amount,note\\n';
  acts.forEach(a => csv += `${new Date(a.time).toISOString()},${a.amount},"${(a.note || '').replace(/"/g, '""')}"\\n`);
  const blob = new Blob([csv], {
    type: 'text/csv'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${c.name||'child'}-transactions.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// initial render
renderChildren();