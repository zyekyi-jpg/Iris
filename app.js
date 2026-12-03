const $ = id => document.getElementById(id);
const KEY = 'financePro2Transactions', PINKEY = 'financePro2PinHash', BIOKEY = 'financePro2BioId',
  CFGKEY = 'financePro2FirebaseConfig', OWNERKEY = 'financePro2Owner', RATEKEY = 'financePro2Rates', BACKUPKEY = 'financePro2LastBackup';
const CATS = {
  expense: ['အစားအသောက်', 'သွားလာရေး', 'အိမ်အသုံးစရိတ်', 'ဖုန်း/အင်တာနက်', 'ကျန်းမာရေး', 'ပညာရေး', 'စီးပွားရေး', 'အထွေထွေ', 'အခြား'],
  income: ['လစာ', 'ရောင်းရငွေ', 'စီးပွားရေး', 'အထွေထွေ', 'အခြား']
};

// ---------- data ----------
// records include deletion markers ({id, deleted:true}) so that deletes also sync
function normalize(t, fallbackId) {
  if (!t || typeof t !== 'object') return null;
  const id = t.id ?? fallbackId, updatedAt = Number(t.updatedAt) || 0;
  if (id === undefined || id === null) return null;
  if (t.deleted) return { id, deleted: true, updatedAt };
  const amount = Number(t.amount), rate = Number(t.rate) || 1;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date) || !(amount > 0) || !(rate > 0) || !Number.isFinite(amount * rate)) return null;
  const type = t.type === 'income' ? 'income' : 'expense';
  return { id, type, category: String(t.category || 'အထွေထွေ'), description: String(t.description || ''), amount, currency: String(t.currency || 'MMK'), rate, date: t.date, updatedAt };
}
function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw).map((t, i) => normalize(t, 'old-' + i));
    if (list.includes(null)) localStorage.setItem(KEY + '_original', raw); // never silently lose data
    return list.filter(Boolean);
  } catch {
    localStorage.setItem(KEY + '_original', raw);
    return [];
  }
}
let records = load(), editId = null;
const live = () => records.filter(t => !t.deleted);
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(records)); return true; }
  catch { alert('ဖုန်းတွင် သိမ်း၍မရပါ။ Storage ပြည့်နေခြင်း ရှိမရှိ စစ်ပါ။'); return false; }
}
function merge(a, b) {
  const map = new Map(a.map(t => [String(t.id), t]));
  for (const t of b) {
    const old = map.get(String(t.id));
    if (!old || t.updatedAt > old.updatedAt) map.set(String(t.id), t);
  }
  return [...map.values()];
}

// ---------- helpers ----------
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const num = n => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n || 0);
const money = n => num(n) + ' ကျပ်';
const mmk = t => t.amount * t.rate;
const sum = (list, type) => list.reduce((s, t) => t.type === type ? s + mmk(t) : s, 0);
const monthLabel = v => { const [y, m] = v.split('-'); return `${y} ခုနှစ်၊ ${Number(m)} လ`; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
let toastTimer;
function toast(msg) { $('toast').textContent = msg; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2500); }
function setOptions(select, items, value, fallback) {
  select.replaceChildren(...items.map(([v, label]) => { const o = el('option', '', label); o.value = v; return o; }));
  select.value = items.some(i => i[0] === value) ? value : fallback;
}

// ---------- screens ----------
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('hidden', p.id !== 'page-' + name));
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.page === name));
  scrollTo(0, 0);
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showPage(b.dataset.page));

const formType = () => document.querySelector('input[name=type]:checked').value;
const setType = v => { document.querySelector(`input[name=type][value=${v}]`).checked = true; };
function categoryOptions(value) {
  const list = [...CATS[formType()]];
  if (value && !list.includes(value)) list.push(value);
  setOptions($('category'), list.map(c => [c, c]), value, list[0]);
}
function savedRates() { try { return JSON.parse(localStorage.getItem(RATEKEY)) || {}; } catch { return {}; } }
function rateUI(value) {
  const c = $('currency').value;
  $('rateField').classList.toggle('hidden', c === 'MMK');
  $('rateLabel').textContent = `1 ${c} = ဘယ်နှကျပ်`;
  $('rate').value = c === 'MMK' ? 1 : value ?? savedRates()[c] ?? '';
}
document.querySelectorAll('input[name=type]').forEach(r => r.onchange = () => categoryOptions());
$('currency').onchange = () => rateUI();

function resetForm() {
  const type = formType();
  $('txForm').reset(); setType(type); categoryOptions(); rateUI();
  $('date').value = today(); editId = null;
  $('formTitle').textContent = 'စာရင်းအသစ်'; $('saveBtn').textContent = 'သိမ်းမည်';
  $('cancelEdit').classList.add('hidden');
}
function startEdit(id) {
  const t = live().find(x => x.id === id); if (!t) return;
  editId = id; setType(t.type); categoryOptions(t.category);
  $('description').value = t.description; $('amount').value = t.amount; $('currency').value = t.currency; rateUI(t.rate); $('date').value = t.date;
  $('formTitle').textContent = 'စာရင်းပြင်ရန်'; $('saveBtn').textContent = 'ပြင်ဆင်ချက် သိမ်းမည်';
  $('cancelEdit').classList.remove('hidden'); showPage('home');
}
function remove(id) {
  if (!confirm('ဤစာရင်းကို ဖျက်မလား။')) return;
  records = records.map(t => t.id === id ? { id, deleted: true, updatedAt: Date.now() } : t);
  if (editId === id) resetForm();
  save(); refresh(); cloudPush();
}
$('txForm').onsubmit = e => {
  e.preventDefault();
  const item = normalize({
    id: editId ?? Date.now() + '-' + Math.random().toString(36).slice(2, 7),
    type: formType(), category: $('category').value, description: $('description').value.trim(),
    amount: $('amount').value, currency: $('currency').value, rate: $('rate').value, date: $('date').value, updatedAt: Date.now()
  });
  if (!item || !(Number($('rate').value) > 0)) return alert('ငွေပမာဏ၊ လဲနှုန်း၊ ရက်စွဲ မှန်ကန်စွာဖြည့်ပါ');
  const before = records;
  records = editId === null ? [...records, item] : records.map(t => t.id === editId ? item : t);
  if (!save()) { records = before; return; }
  if (item.currency !== 'MMK') localStorage.setItem(RATEKEY, JSON.stringify({ ...savedRates(), [item.currency]: item.rate }));
  const edited = editId !== null;
  resetForm(); refresh(); cloudPush();
  toast(edited ? 'ပြင်ပြီးပါပြီ' : 'သိမ်းပြီးပါပြီ');
};
$('cancelEdit').onclick = resetForm;

const newest = (a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id));
function filtered() {
  const q = $('search').value.toLowerCase().trim(), m = $('month').value, k = $('filterType').value, c = $('filterCategory').value;
  return live().filter(t => (m === 'all' || t.date.startsWith(m)) && (k === 'all' || t.type === k) && (c === 'all' || t.category === c)
    && (!q || `${t.description} ${t.category}`.toLowerCase().includes(q))).sort(newest);
}
function refresh() {
  const all = live();
  const months = [...new Set([today().slice(0, 7), ...all.map(t => t.date.slice(0, 7))])].sort().reverse();
  const monthItems = [['all', 'လအားလုံး'], ...months.map(m => [m, monthLabel(m)])];
  for (const id of ['month', 'reportMonth']) setOptions($(id), monthItems, $(id).value, 'all');
  setOptions($('filterCategory'), [['all', 'Category အားလုံး'], ...[...new Set(all.map(t => t.category))].sort().map(c => [c, c])], $('filterCategory').value, 'all');
  render();
}
function render() {
  const all = live(), inc = sum(all, 'income'), exp = sum(all, 'expense');
  $('balance').textContent = money(inc - exp); $('incomeTotal').textContent = money(inc); $('expenseTotal').textContent = money(exp);

  const data = filtered();
  $('shownCount').textContent = data.length + ' ခု';
  $('list').replaceChildren(...data.map(t => {
    const row = el('div', 'tx'), left = el('div'), right = el('div', 'txright'), buttons = el('div', 'txbuttons');
    const foreign = t.currency === 'MMK' ? '' : ` · ${num(t.amount)} ${t.currency} × ${num(t.rate)}`;
    left.append(el('div', 'txname', t.description || t.category), el('div', 'muted', `${t.date} · ${t.category}${foreign}`));
    const edit = el('button', 'secondary small', 'ပြင်'), del = el('button', 'danger small', 'ဖျက်');
    edit.onclick = () => startEdit(t.id); del.onclick = () => remove(t.id);
    buttons.append(edit, del);
    right.append(el('div', 'txamount ' + (t.type === 'income' ? 'green' : 'red'), (t.type === 'income' ? '+' : '−') + money(mmk(t))), buttons);
    row.append(left, right);
    return row;
  }));
  if (!data.length) $('list').append(el('div', 'empty', 'စာရင်းမရှိပါ'));

  const month = $('reportMonth').value, rs = all.filter(t => month === 'all' || t.date.startsWith(month)).sort(newest);
  const ri = sum(rs, 'income'), re = sum(rs, 'expense');
  $('reportIncome').textContent = money(ri); $('reportExpense').textContent = money(re); $('reportNet').textContent = money(ri - re);
  const byCat = {};
  rs.filter(t => t.type === 'expense').forEach(t => byCat[t.category] = (byCat[t.category] || 0) + mmk(t));
  $('catBars').replaceChildren(...Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([name, v]) => {
    const bar = el('div', 'bar'), head = el('div'), track = el('div', 'track'), fill = el('i');
    head.append(el('span', '', name), el('span', '', `${money(v)} (${Math.round(v / re * 100)}%)`));
    fill.style.width = (v / re * 100) + '%'; track.append(fill); bar.append(head, track);
    return bar;
  }));
  if (!re) $('catBars').append(el('div', 'empty', 'အသုံးစရိတ် မရှိသေးပါ'));

  const table = el('table'), header = el('tr');
  header.append(...['ရက်စွဲ', 'Category', 'အကြောင်းအရာ', 'ဝင်ငွေ', 'ထွက်ငွေ'].map(h => el('th', '', h)));
  table.append(header, ...rs.map(t => {
    const tr = el('tr');
    tr.append(...[t.date, t.category, t.description, t.type === 'income' ? num(mmk(t)) : '', t.type === 'expense' ? num(mmk(t)) : ''].map(v => el('td', '', v)));
    return tr;
  }));
  $('printDetail').replaceChildren(el('h2', '', 'အသေးစိတ် — ' + (month === 'all' ? 'လအားလုံး' : monthLabel(month))), table);
}
['search', 'month', 'filterType', 'filterCategory', 'reportMonth'].forEach(id => $(id).addEventListener(id === 'search' ? 'input' : 'change', render));
$('pdfBtn').onclick = async () => {
  const btn = $('pdfBtn');
  const month = $('reportMonth').value;
  const label = month === 'all' ? 'လအားလုံး' : monthLabel(month);
  const filename = `expense-report-${month}-${today()}.pdf`;

  if (!window.html2pdf) {
    if (!window.Capacitor) return window.print();
    return alert('PDF ထုတ်ရန် အင်တာနက် ခေတ္တဖွင့်ပြီး App ကို ပြန်ဖွင့်ပေးပါ');
  }

  btn.disabled = true;
  const origText = btn.textContent;
  btn.textContent = 'PDF ပြင်ဆင်နေပါသည်...';

  try {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'padding:18px;background:#fff;color:#0f172a;font-family:system-ui,"Pyidaungsu","Noto Sans Myanmar",sans-serif;width:720px;';
    wrap.innerHTML = `
      <div style="border-bottom:2px solid #172554;padding-bottom:10px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <h1 style="margin:0;font-size:20px;color:#172554;">အသုံးစာရင်း — အစီရင်ခံစာ</h1>
          <div style="font-size:13px;color:#475569;margin-top:4px;">ကာလ: ${label}</div>
        </div>
        <div style="font-size:12px;color:#64748b;">ထုတ်ယူသည့်ရက်: ${today()}</div>
      </div>
      <div style="display:flex;gap:12px;margin-bottom:16px;">
        <div style="flex:1;border:1px solid #cbd5e1;border-radius:8px;padding:10px;">
          <div style="font-size:12px;color:#64748b;">စုစုပေါင်း ဝင်ငွေ</div>
          <div style="font-size:16px;font-weight:700;color:#15803d;">${$('reportIncome').textContent}</div>
        </div>
        <div style="flex:1;border:1px solid #cbd5e1;border-radius:8px;padding:10px;">
          <div style="font-size:12px;color:#64748b;">စုစုပေါင်း ထွက်ငွေ</div>
          <div style="font-size:16px;font-weight:700;color:#dc2626;">${$('reportExpense').textContent}</div>
        </div>
        <div style="flex:1;border:1px solid #cbd5e1;border-radius:8px;padding:10px;">
          <div style="font-size:12px;color:#64748b;">အသားတင် လက်ကျန်</div>
          <div style="font-size:16px;font-weight:700;color:#172554;">${$('reportNet').textContent}</div>
        </div>
      </div>
      <div style="margin-bottom:16px;">
        <h3 style="font-size:14px;margin:0 0 8px;color:#172554;">အသုံးစရိတ် Category အလိုက်</h3>
        ${$('catBars').innerHTML}
      </div>
      <div>
        ${$('printDetail').innerHTML}
      </div>
    `;
    wrap.querySelectorAll('table').forEach(t => { t.style.width = '100%'; t.style.borderCollapse = 'collapse'; t.style.fontSize = '12px'; });
    wrap.querySelectorAll('th,td').forEach(c => { c.style.border = '1px solid #cbd5e1'; c.style.padding = '6px'; });
    wrap.querySelectorAll('th').forEach(h => { h.style.background = '#f1f5f9'; });

    const opt = {
      margin: 10,
      filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    const pdfBlob = await window.html2pdf().set(opt).from(wrap).outputPdf('blob');
    await downloadBlob(pdfBlob, filename);
    toast('PDF ထုတ်ပြီးပါပြီ');
  } catch (err) {
    console.error(err);
    if (!window.Capacitor) window.print();
    else alert('PDF ထုတ်ရာတွင် အဆင်မပြေပါ: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = origText;
  }
};

// ---------- export / backup ----------
async function downloadBlob(blob, name) {
  if (navigator.canShare && /Android/i.test(navigator.userAgent)) {
    try {
      const file = new File([blob], name, { type: blob.type });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: name });
        return;
      }
    } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob), a = el('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function download(content, type, name) {
  return downloadBlob(new Blob([content], { type }), name);
}
$('csvBtn').onclick = () => {
  // a leading = + - @ would be run as a formula by spreadsheet apps
  const cell = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const rows = [['Date', 'Type', 'Category', 'Description', 'Amount', 'Currency', 'MMK rate', 'MMK equivalent'],
    ...filtered().map(t => [t.date, t.type, t.category, t.description, t.amount, t.currency, t.rate, mmk(t)])];
  download('﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n'), 'text/csv;charset=utf-8', `finance-${today()}.csv`);
};
function showLastBackup() { const d = localStorage.getItem(BACKUPKEY); $('lastBackup').textContent = d ? 'နောက်ဆုံး Backup: ' + d : 'Backup မလုပ်ရသေးပါ'; }
$('backupBtn').onclick = () => {
  download(JSON.stringify({ app: 'Finance Tracker Pro 2', version: 2, transactions: live() }, null, 2), 'application/json', `finance-backup-${today()}.json`);
  localStorage.setItem(BACKUPKEY, today()); showLastBackup();
};
$('restoreBtn').onclick = () => $('restoreFile').click();
$('restoreFile').onchange = async e => {
  try {
    const json = JSON.parse(await e.target.files[0].text()), source = Array.isArray(json) ? json : json.transactions;
    const items = source.map((t, i) => normalize(t, 'import-' + Date.now() + '-' + i));
    if (items.includes(null)) throw new Error('invalid');
    // restoring the same file twice adds nothing; previously deleted records come back
    const have = new Set(live().map(t => String(t.id)));
    const add = items.filter(t => !t.deleted && !have.has(String(t.id))).map(t => ({ ...t, updatedAt: Date.now() }));
    if (!confirm(`စာရင်း ${add.length} ခု ထည့်မည်။ ဆက်လုပ်မလား။`)) return;
    const ids = new Set(add.map(t => String(t.id)));
    records = [...records.filter(t => !ids.has(String(t.id))), ...add];
    save(); refresh(); cloudPush(); toast('Restore ပြီးပါပြီ');
  } catch { alert('Backup ဖိုင် မမှန်ပါ'); }
  finally { e.target.value = ''; }
};

// ---------- PIN / biometric ----------
async function hashPin(pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin));
  return [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function lock() {
  if (!localStorage.getItem(PINKEY)) return;
  $('lockScreen').classList.remove('hidden'); $('mainApp').inert = true;
  $('bioUnlock').classList.toggle('hidden', !localStorage.getItem(BIOKEY));
}
function unlock() { $('lockScreen').classList.add('hidden'); $('mainApp').inert = false; $('unlockPin').value = ''; $('lockError').textContent = ''; }
$('unlockBtn').onclick = async () => {
  if (await hashPin($('unlockPin').value) === localStorage.getItem(PINKEY)) unlock();
  else { $('lockError').textContent = 'PIN မှားနေပါသည်'; $('unlockPin').value = ''; }
};
$('unlockPin').onkeydown = e => { if (e.key === 'Enter') $('unlockBtn').click(); };
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 60000) lock();
});
$('setPinBtn').onclick = async () => {
  const p = $('newPin').value;
  if (!/^\d{4,8}$/.test(p) || p !== $('confirmPin').value) return alert('PIN ကို ဂဏန်း ၄–၈ လုံး၊ နှစ်ကြိမ်တူအောင် ထည့်ပါ');
  localStorage.setItem(PINKEY, await hashPin(p));
  $('newPin').value = $('confirmPin').value = ''; toast('PIN သတ်မှတ်ပြီးပါပြီ');
};
$('removePinBtn').onclick = () => {
  if (!confirm('PIN Lock ပိတ်မလား။')) return;
  localStorage.removeItem(PINKEY); localStorage.removeItem(BIOKEY); toast('PIN ပိတ်ပြီးပါပြီ');
};
$('bioSetupBtn').onclick = async () => {
  if (!localStorage.getItem(PINKEY)) return alert('PIN ကို အရင်သတ်မှတ်ပါ');
  if (!window.PublicKeyCredential) return alert('ဤဖုန်း/Browser တွင် မရနိုင်ပါ');
  try {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'အသုံးစာရင်း' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'local-user', displayName: 'Finance User' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } });
    localStorage.setItem(BIOKEY, btoa(String.fromCharCode(...new Uint8Array(cred.rawId))));
    toast('ထည့်ပြီးပါပြီ');
  } catch (e) { alert('မအောင်မြင်ပါ: ' + e.message); }
};
$('bioUnlock').onclick = async () => {
  try {
    const id = Uint8Array.from(atob(localStorage.getItem(BIOKEY)), c => c.charCodeAt(0));
    if (await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id }], userVerification: 'required', timeout: 60000 } })) unlock();
  } catch { $('lockError').textContent = 'မအောင်မြင်ပါ။ PIN ဖြင့်ဖွင့်ပါ။'; }
};

// ---------- cloud sync (optional) ----------
let fb = null, user = null, unsubscribe = null, starting = null;
const cloudState = text => $('cloudState').textContent = text;
const clean = list => (Array.isArray(list) ? list : []).map((t, i) => normalize(t, 'old-' + i)).filter(Boolean);
const signature = list => list.map(t => `${t.id}:${t.updatedAt}:${!!t.deleted}`).sort().join('|');
function applyRemote(remote) {
  const merged = merge(records, remote);
  if (signature(merged) !== signature(records)) { records = merged; save(); refresh(); }
}
async function cloudPush() {
  if (!fb || !user) return false;
  try {
    const ref = fb.doc(fb.db, 'users', user.uid);
    // read + merge + write in one transaction so another device's entries are not overwritten
    await fb.runTransaction(fb.db, async tr => {
      const snap = await tr.get(ref);
      applyRemote(clean(snap.exists() ? snap.data().transactions : []));
      tr.set(ref, { transactions: records, updatedAt: Date.now() });
    });
    cloudState('Sync ပြီး'); return true;
  } catch (e) { console.warn(e); cloudState('Sync မရသေး'); return false; }
}
function onUser(u) {
  if (unsubscribe) { unsubscribe(); unsubscribe = null; }
  user = u; $('logoutBtn').disabled = !u;
  if (!u) return cloudState('Login မဝင်ရသေး');
  const owner = localStorage.getItem(OWNERKEY);
  if (owner && owner !== u.uid && records.length && !confirm('ဤဖုန်းရှိစာရင်းများသည် အခြား Account နှင့် Sync လုပ်ထားသည်။ ယခု Account ထဲသို့ ပေါင်းထည့်မလား။')) { user = null; return fb.signOut(fb.auth); }
  localStorage.setItem(OWNERKEY, u.uid);
  cloudState(u.email);
  unsubscribe = fb.onSnapshot(fb.doc(fb.db, 'users', u.uid), snap => {
    const remote = clean(snap.exists() ? snap.data().transactions : []);
    applyRemote(remote);
    if (signature(records) !== signature(remote) && !snap.metadata.fromCache) cloudPush();
  }, e => { console.warn(e); cloudState('Sync error'); });
}
// accepts either JSON or the "const firebaseConfig = {...}" snippet from the Firebase console
function parseConfig(text) {
  const cfg = {};
  for (const m of text.matchAll(/["']?(apiKey|authDomain|projectId|storageBucket|messagingSenderId|appId)["']?\s*:\s*["']([^"']+)["']/g)) cfg[m[1]] = m[2];
  if (!cfg.apiKey || !cfg.projectId || !cfg.appId) throw new Error('apiKey, projectId, appId လိုအပ်သည်');
  return cfg;
}
function initCloud() {
  const saved = localStorage.getItem(CFGKEY);
  if (!saved || fb) return Promise.resolve();
  return starting ??= (async () => {
    try {
      const base = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
      const [appMod, authMod, dbMod] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(base + n + '.js')));
      // a fixed (default) app name keeps the login after the app is reopened
      const app = appMod.getApps()[0] || appMod.initializeApp(parseConfig(saved));
      fb = { ...authMod, ...dbMod, auth: authMod.getAuth(app), db: dbMod.getFirestore(app) };
      fb.onAuthStateChanged(fb.auth, onUser);
    } catch (e) { console.warn(e); cloudState('ချိတ်မရ (internet / config စစ်ပါ)'); starting = null; }
  })();
}
$('firebaseConfig').value = localStorage.getItem(CFGKEY) || '';
$('saveFirebase').onclick = () => {
  try {
    const text = $('firebaseConfig').value.trim();
    if (text) localStorage.setItem(CFGKEY, JSON.stringify(parseConfig(text))); else localStorage.removeItem(CFGKEY);
    location.reload();
  } catch (e) { alert('Config မမှန်ပါ: ' + e.message); }
};
async function authAction(method, done) {
  await initCloud();
  if (!fb) return alert('Firebase Config ထည့်ပြီး internet ဖွင့်ထားပါ');
  try { await fb[method](fb.auth, $('email').value.trim(), $('password').value); $('password').value = ''; toast(done); }
  catch (e) { alert(e.message); }
}
$('loginBtn').onclick = () => authAction('signInWithEmailAndPassword', 'Login အောင်မြင်ပါသည်');
$('registerBtn').onclick = () => authAction('createUserWithEmailAndPassword', 'Account ဖွင့်ပြီးပါပြီ');
$('logoutBtn').onclick = async () => { if (fb) await fb.signOut(fb.auth); };
$('syncBtn').onclick = async () => {
  if (!user) return alert('Cloud Account သို့ Login ဝင်ပါ');
  toast(await cloudPush() ? 'Sync ပြီးပါပြီ' : 'Sync မအောင်မြင်ပါ');
};
addEventListener('online', () => fb ? cloudPush() : initCloud());

// ---------- install / start ----------
let installEvent;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; $('installBtn').classList.remove('hidden'); });
$('installBtn').onclick = async () => { await installEvent.prompt(); $('installBtn').classList.add('hidden'); };
addEventListener('storage', e => { if (e.key === KEY) { records = load(); refresh(); } });
lock(); resetForm(); refresh(); showLastBackup(); initCloud();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && !window.Capacitor) navigator.serviceWorker.register('./sw.js').catch(e => console.warn(e));
