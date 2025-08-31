const LS_SETTINGS = 'sparrow_settings_v1';
const LS_CHILDREN = 'sparrow_children_v1';

function read(key, f) {
  try {
    const r = localStorage.getItem(key);
    return r ? JSON.parse(r) : f;
  } catch (e) {
    return f
  }
}

function write(key, v) {
  localStorage.setItem(key, JSON.stringify(v));
}

// ensure defaults exist (same as family)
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

function renderChildSelect() {
  const sel = document.getElementById('selectChild');
  sel.innerHTML = '<option value="">— global —</option>';
  const kids = read(LS_CHILDREN, []);
  kids.forEach(k => sel.innerHTML += `<option value="${k.id}">${(k.name||'Child')}</option>`);
  // if query param child provided, preselect
  const q = new URL(location.href).searchParams.get('child');
  if (q) sel.value = q;
}

function renderCategories() {
  const container = document.getElementById('categoriesList');
  const s = read(LS_SETTINGS, {});
  container.innerHTML = '';
  (s.globalCategories || []).forEach(cat => {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.justifyContent = 'space-between';
    row.style.alignItems = 'center';
    row.style.padding = '8px 0';
    row.innerHTML = `<div><div style="font-weight:700">${escapeHtml(cat.name)}</div><div class="small">${(cat.keywords||[]).join(', ')}</div></div>
      <div style="display:flex;gap:8px;align-items:center">
        <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-id="${cat.id}" ${cat.blocked? 'checked':''}/> Block</label>
        <button data-id="${cat.id}" class="btn" style="background:#ef4444;color:white;border-radius:8px">Delete</button>
      </div>`;
    container.appendChild(row);
  });
  // wire events
  container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
    cb.addEventListener('change', (e) => {
      const id = e.target.getAttribute('data-id');
      const s = read(LS_SETTINGS, {});
      const idx = s.globalCategories.findIndex(x => x.id === id);
      if (idx !== -1) {
        s.globalCategories[idx].blocked = e.target.checked;
        write(LS_SETTINGS, s);
        alert('Category updated (global)');
      }
    });
  });
  container.querySelectorAll('button[data-id]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = e.target.getAttribute('data-id');
      if (!confirm('Delete category?')) return;
      const s = read(LS_SETTINGS, {});
      s.globalCategories = s.globalCategories.filter(c => c.id !== id);
      write(LS_SETTINGS, s);
      renderCategories();
    });
  });
}

document.getElementById('addCat').addEventListener('click', () => {
  const name = document.getElementById('newCatName').value.trim();
  const keys = document.getElementById('newCatKeywords').value.trim();
  if (!name) return alert('Enter category name');
  const s = read(LS_SETTINGS, {});
  const id = name.toLowerCase().replace(/\s+/g, '_') + '_' + Date.now();
  s.globalCategories.push({
    id,
    name,
    blocked: false,
    keywords: keys ? keys.split(',').map(x => x.trim().toLowerCase()) : []
  });
  write(LS_SETTINGS, s);
  document.getElementById('newCatName').value = '';
  document.getElementById('newCatKeywords').value = '';
  renderCategories();
});

// allowlist
function renderAllow() {
  const s = read(LS_SETTINGS, {});
  const view = document.getElementById('allowView');
  if (!s.allowList || s.allowList.length === 0) view.innerHTML = '<div class="small muted">No allowlisted merchants</div>';
  else view.innerHTML = s.allowList.map(m => `<div style="display:inline-block;padding:6px 8px;margin-right:6px;background:#f0f9f5;border-radius:8px">${escapeHtml(m)} <button data-name="${escapeHtml(m)}" class="small" style="margin-left:6px;color:#ef4444">x</button></div>`).join('');
  // wire remove
  view.querySelectorAll('button[data-name]').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.getAttribute('data-name');
      const s = read(LS_SETTINGS, {});
      s.allowList = s.allowList.filter(x => x.toLowerCase() !== name.toLowerCase());
      write(LS_SETTINGS, s);
      renderAllow();
    });
  });
}
document.getElementById('addAllow').addEventListener('click', () => {
  const v = document.getElementById('allowInput').value.trim();
  if (!v) return;
  const s = read(LS_SETTINGS, {});
  if (!s.allowList) s.allowList = [];
  if (!s.allowList.includes(v)) s.allowList.push(v);
  write(LS_SETTINGS, s);
  document.getElementById('allowInput').value = '';
  renderAllow();
});

// test engine
document.getElementById('runTest').addEventListener('click', () => {
  const merchant = document.getElementById('testMerchant').value.trim().toLowerCase();
  if (!merchant) return alert('Enter merchant to test');
  const childId = document.getElementById('selectChild').value;
  const result = evaluateMerchantForChild(childId, merchant);
  document.getElementById('testResult').innerHTML = `<div style="font-weight:700">${result.allowed? 'ALLOWED':'DECLINED'}</div><div class="small" style="margin-top:6px">${result.reasons.join(' • ')}</div>`;
});

document.getElementById('resetGlobal').addEventListener('click', () => {
  if (!confirm('Reset to default categories?')) return;
  localStorage.removeItem(LS_SETTINGS);
  location.reload();
});

function evaluateMerchantForChild(childId, merchant) {
  merchant = (merchant || '').toLowerCase();
  const settings = read(LS_SETTINGS, {
    globalCategories: [],
    allowList: []
  });
  // allowlist
  if (settings.allowList.some(m => m.toLowerCase() === merchant)) return {
    allowed: true,
    reasons: ['Merchant is allowlisted']
  };
  // child overrides
  const kids = read(LS_CHILDREN, []);
  const child = kids.find(k => k.id === childId);
  const blockedCats = (child && child.restrictions && child.restrictions.length > 0) ? child.restrictions.filter(x => x.blocked).map(x => x.id) : settings.globalCategories.filter(c => c.blocked).map(c => c.id);
  // keywords from those categories
  const keywords = [];
  (settings.globalCategories || []).forEach(c => {
    if (blockedCats.includes(c.id) && c.keywords) keywords.push(...c.keywords);
  });
  const matched = keywords.filter(kw => merchant.includes(kw));
  if (matched.length > 0) return {
    allowed: false,
    reasons: ['Matched blocked keywords: ' + matched.join(', ')]
  };
  return {
    allowed: true,
    reasons: ['No match — allowed by fallback']
  };
}

// initial
renderChildSelect();
renderCategories();
renderAllow();

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"'`=\/]/g, function(c) {
    return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '/': '&#x2F;', '`': '&#x60', '=': '&#x3D'}[c]
  });
}