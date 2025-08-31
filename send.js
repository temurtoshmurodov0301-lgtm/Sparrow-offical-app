/* Shared helpers & storage keys (same as family) */
const LS_CHILDREN = 'sparrow_children_v1';
const LS_ACT = 'sparrow_activities_v1';
const LS_SETTINGS = 'sparrow_settings_v1';

function read(key, fallback) {
  try {
    const r = localStorage.getItem(key);
    return r ? JSON.parse(r) : fallback;
  } catch (e) {
    return fallback
  }
}

function write(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

// populate children select
function buildChildSelect() {
  const sel = document.getElementById('childSelect');
  sel.innerHTML = '<option value="">-- select child --</option>';
  const kids = read(LS_CHILDREN, []);
  kids.forEach(k => sel.innerHTML += `<option value="${k.id}">${escapeHtml(k.name||'Child')}</option>`);
  // if query param has child id, preselect
  const url = new URL(location.href);
  const childId = url.searchParams.get('child');
  if (childId) sel.value = childId;
}

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"'`=\/]/g, function(c) {
    return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '/': '&#x2F;', '`': '&#x60', '=': '&#x3D'}[c]
  });
}

// rule evaluation: returns { allowed:true|false, reasons:[] }
function evaluateMerchantForChild(childId, merchantName) {
  merchantName = (merchantName || '').toLowerCase();
  const settings = read(LS_SETTINGS, {
    globalCategories: [],
    allowList: []
  });
  // allowlist exact match override
  if (settings.allowList.some(m => m.toLowerCase() === merchantName)) return {
    allowed: true,
    reasons: ['Merchant is allowlisted']
  };

  // child-specific overrides
  const kids = read(LS_CHILDREN, []);
  const child = kids.find(k => k.id === childId);
  let childOverrides = null;
  if (child && child.restrictions) childOverrides = child.restrictions;

  const blockedCats = (childOverrides && childOverrides.length > 0) ? childOverrides.filter(x => x.blocked).map(x => x.id) : settings.globalCategories.filter(c => c.blocked).map(c => c.id);

  // check keywords - global then child-specific keywords
  const categories = settings.globalCategories;
  // build keyword list for blocked categories
  const blockedKeywords = [];
  categories.forEach(cat => {
    const isBlocked = blockedCats.includes(cat.id);
    if (isBlocked && Array.isArray(cat.keywords)) blockedKeywords.push(...cat.keywords.map(k => k.toLowerCase()));
  });

  // simple check: if merchant contains any keyword -> blocked
  const matches = blockedKeywords.filter(kw => merchantName.includes(kw));
  if (matches.length > 0) return {
    allowed: false,
    reasons: ['Matched blocked keywords: ' + matches.join(', ')]
  };

  // otherwise allowed
  return {
    allowed: true,
    reasons: ['No blocked keyword matched (fallback)']
  };
}

// live preview
document.getElementById('merchant').addEventListener('input', () => {
  updatePreview();
});
document.getElementById('childSelect').addEventListener('change', () => updatePreview());
document.getElementById('amount').addEventListener('input', () => updatePreview());

function updatePreview() {
  const childId = document.getElementById('childSelect').value;
  const merchant = document.getElementById('merchant').value.trim();
  const amount = Number(document.getElementById('amount').value) || 0;
  if (!childId || !merchant || amount <= 0) {
    document.getElementById('previewBody').textContent = 'Enter child, amount and merchant to see rule evaluation';
    return;
  }
  const res = evaluateMerchantForChild(childId, merchant);
  document.getElementById('previewBody').innerHTML = `<div style="font-weight:700">${res.allowed? 'Allowed' : 'Declined'}</div><div class="small" style="margin-top:6px">${res.reasons.join(' • ')}</div>`;
  document.getElementById('rulePreview').textContent = res.allowed ? 'Rule: will be allowed' : 'Rule: will be declined';
}

// send simulation
document.getElementById('btnSend').addEventListener('click', () => {
  const childId = document.getElementById('childSelect').value;
  const merchant = document.getElementById('merchant').value.trim();
  const amount = Number(document.getElementById('amount').value);
  const note = document.getElementById('note').value.trim();
  if (!childId) return alert('Choose a child first');
  if (!merchant) return alert('Enter merchant name');
  if (!amount || amount <= 0) return alert('Enter valid amount');

  const res = evaluateMerchantForChild(childId, merchant);
  if (!res.allowed) {
    // create notification of declined attempt
    const not = read(LS_ACT, []);
    const notifications = read('sparrow_notifications_v1', []);
    notifications.push({
      title: 'Declined attempt',
      childId,
      merchant,
      reason: res.reasons.join('; '),
      time: new Date().toISOString()
    });
    write('sparrow_notifications_v1', notifications);
    alert('Payment declined by current restrictions. Preview reasons in notifications (demo).');
    return;
  }

  // simulate bank call (delay)
  document.getElementById('sendStatus').textContent = 'Processing...';
  setTimeout(() => {
    // update child balance & activity
    const kids = read(LS_CHILDREN, []);
    const kidIndex = kids.findIndex(k => k.id === childId);
    if (kidIndex === -1) {
      alert('Child not found');
      return;
    }
    kids[kidIndex].balance = (kids[kidIndex].balance || 0) + amount;
    write(LS_CHILDREN, kids);

    const acts = read(LS_ACT, []);
    acts.push({
      childId,
      amount,
      note: note || ('Top-up at ' + merchant),
      merchant,
      time: new Date().toISOString()
    });
    write(LS_ACT, acts);

    // notification
    const notifications = read('sparrow_notifications_v1', []);
    notifications.push({
      title: 'Money added',
      childId,
      merchant,
      amount,
      time: new Date().toISOString()
    });
    write('sparrow_notifications_v1', notifications);

    document.getElementById('sendStatus').textContent = 'Success — money added to child account (demo).';
    updatePreview();
    // reset inputs optionally
    document.getElementById('amount').value = '';
    document.getElementById('merchant').value = '';
    document.getElementById('note').value = '';
  }, 900);
});

document.getElementById('btnSchedule').addEventListener('click', () => {
  alert('Scheduling demo: create a scheduled allowance flow in product roadmap. (Demo only)');
});

// init
(function init() {
  // load children into select
  const sel = document.getElementById('childSelect');
  sel.innerHTML = '<option value="">-- select child --</option>';
  const kids = read(LS_CHILDREN, []);
  kids.forEach(k => sel.innerHTML += `<option value="${k.id}">${escapeHtml(k.name||'Child')}</option>`);
  // preselect from query param
  const url = new URL(location.href);
  const qChild = url.searchParams.get('child');
  if (qChild) sel.value = qChild;
})();