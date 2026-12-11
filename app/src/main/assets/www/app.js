let db = JSON.parse(localStorage.getItem('pt_db') || '{"parts":[],"shops":[]}');
let cur = 'parts';
db.parts.forEach(p => {
  if (p.code) { p.prices.forEach(x => { if (!x.code) x.code = p.code; }); if (p.prices.length) delete p.code; }
  if (p.carList) {
    const hasObj = p.carList.some(c => typeof c === 'object');
    p.carList = p.carList.filter(c => typeof c === 'object' || (!hasObj && c.toLowerCase() !== 'k200'));
  }
});
const openSet = new Set(), shopOpen = new Set();
const SYS_LIST = ['Động cơ', 'Hộp số', 'Thân vỏ', 'Ắc quy', 'Điều hòa', 'Hệ thống thân xe'];
let partMode = 'tree', pNav = { brand: null, model: null, sys: null }, qMode = 'all';
var render;
function setQMode(m) {
  qMode = m;
  ['all', 'eng', 'code', 'name'].forEach(x => $('qf-' + x).classList.toggle('sec', x !== m));
  $('q').placeholder = {
    all: '🔍 Tìm tất cả (tên, mã, động cơ, xe...)',
    eng: '🔍 Nhập hoặc chọn động cơ...',
    code: '🔍 Nhập hoặc chọn mã phụ tùng...',
    name: '🔍 Nhập hoặc chọn tên phụ tùng...'
  }[m];
  render();
  $('q').focus();
}
function updateQList() {
  const s = new Set();
  db.parts.forEach(p => {
    if (qMode === 'all' || qMode === 'name') s.add(p.name);
    if (qMode === 'all' || qMode === 'eng') getCarList(p).forEach(c => { if (typeof c === 'object' && c.engine) s.add(c.engine); });
    if (qMode === 'all' || qMode === 'code') { if (p.code) s.add(p.code); p.prices.forEach(x => { if (x.code) s.add(x.code); }); }
  });
  if ($('ql')) $('ql').innerHTML = [...s].sort().map(v => `<option value="${esc(v)}">`).join('');
}
function setPartMode(m) {
  partMode = m;
  $('pm-tree').classList.toggle('sec', m !== 'tree');
  $('pm-all').classList.toggle('sec', m !== 'all');
  render();
}
function pickPStep(k, v) {
  pNav[k] = v;
  if (k === 'brand') { pNav.model = null; pNav.sys = null; }
  if (k === 'model') { pNav.sys = null; }
  render();
}
function resetPStep(lvl) {
  if (lvl <= 0) pNav.brand = null;
  if (lvl <= 1) pNav.model = null;
  if (lvl <= 2) pNav.sys = null;
  render();
}
function toggle(id) { openSet.has(id) ? openSet.delete(id) : openSet.add(id); render(); }
function toggleShop(id) { shopOpen.has(id) ? shopOpen.delete(id) : shopOpen.add(id); render(); }
function openShop(id) { shopOpen.add(id); tab('shops'); }
function openPart(id) { openSet.add(id); partMode = 'all'; setPartMode('all'); tab('parts'); }
const $ = id => document.getElementById(id);
var save = () => { localStorage.setItem('pt_db', JSON.stringify(db)); render(); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const fmtNum = v => {
  const d = String(v ?? '').replace(/\D/g, '');
  return d ? d.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '';
};
const parseNum = v => Number(String(v ?? '').replace(/\D/g, '') || 0);
function onMoneyInput(el) {
  const raw = el.value;
  const formatted = fmtNum(raw);
  if (formatted === raw) return;
  const pos = typeof el.selectionStart === 'number' ? el.selectionStart : raw.length;
  const atEnd = pos >= raw.length;
  const digitsBefore = raw.slice(0, pos).replace(/\D/g, '').length;
  el.value = formatted;
  if (!atEnd && digitsBefore > 0) {
    let seen = 0, nextPos = formatted.length;
    for (let i = 0; i < formatted.length; i++) {
      if (/\d/.test(formatted[i])) seen++;
      if (seen === digitsBefore) { nextPos = i + 1; break; }
    }
    try { el.setSelectionRange(nextPos, nextPos); } catch {}
  }
}
const money = n => fmtNum(Math.round(Number(n) || 0)) + ' đ';
const esc = s => (s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shopName = id => (db.shops.find(s => s.id === id) || { name: '(đã xóa)' }).name;

function tab(t) {
  cur = t;
  ['parts', 'shops', 'kho', 'bh', 'kh', 'more'].forEach(x => {
    $('v-' + x).classList.toggle('hide', x !== t);
    $('n-' + x).classList.toggle('on', x === t);
  });
  $('fab').classList.toggle('hide', t === 'more');
  $('title').textContent = { parts: 'Xe & Phụ Tùng', shops: 'Nơi mua phụ tùng', kho: 'Kho hàng', bh: 'Bảo hành xe', kh: 'Khách hàng', more: 'Khác' }[t];
  render();
}

function renderPartCard(p) {
  const n = p.prices.length;
  const min = n ? Math.min(...p.prices.map(x => x.price)) : null;
  const avg = n ? Math.round(p.prices.reduce((a, x) => a + x.price, 0) / n) : null;
  const isOpen = openSet.has(p.id);
  const rows = p.prices.slice().sort((a, b) => a.price - b.price).map(x => `
    <div class="card ${x.price === min ? 'best' : ''}" style="margin:6px 0;padding:8px">
      <span class="price">${money(x.price)}</span> ${x.price === min && n > 1 ? '⭐ rẻ nhất' : ''}<br>
      <span onclick="openShop('${x.shop}')" style="cursor:pointer;color:#1565c0">🏪 <b>${esc(shopName(x.shop))}</b></span>
      ${x.code ? `<div>🔖 Mã: <b>${esc(x.code)}</b></div>` : ''}
      ${x.type ? `<div>🏷️ Loại: <b>${esc(x.type)}</b></div>` : ''}
      ${x.note ? `<div class="small">${esc(x.note)}</div>` : ''}
      <div class="row"><button class="sec" style="padding:6px" onclick="priceForm('${p.id}','${x.id}')">✏️ Sửa</button>
      <button class="sec" style="padding:6px" onclick="delPrice('${p.id}','${x.id}')">Xóa giá</button></div>
    </div>`).join('');
  return `<div class="card">${p.img ? `<img src="${p.img}" style="width:100%;max-height:220px;object-fit:cover;border-radius:10px">` : ''}
    <div onclick="toggle('${p.id}')" style="cursor:pointer">
    <b style="font-size:17px">${esc(p.name)}</b>
    ${p.system ? `<div class="small">⚙️ Hệ thống: <b>${esc(p.system)}</b></div>` : ''}
    ${carsTxt(p)}
    ${n ? `<div>Giá trung bình: <span class="price">${money(avg)}</span></div><div class="small">${n} nơi bán · ${isOpen ? '▲ thu gọn' : '▼ bấm để xem các nơi mua'}</div>` : '<div class="small">Chưa có giá</div>'}
    </div>
    ${isOpen ? `${p.note ? `<div class="small">${esc(p.note)}</div>` : ''}${rows}
    <div class="row"><button onclick="priceForm('${p.id}')">＋ Thêm giá</button>
    <button class="sec" onclick="partForm('${p.id}')">Sửa</button>
    <button class="del" onclick="delPart('${p.id}')">Xóa</button></div>` : ''}</div>`;
}

function renderPartsTree() {
  const entries = [];
  db.parts.forEach(p => {
    const cs = typeof partCarsNorm === 'function' ? partCarsNorm(p) : [];
    if (!cs.length) entries.push({ p, brand: 'Chưa phân loại xe', model: 'Chung', year: 'Chưa rõ năm', sys: p.system || 'Khác' });
    else cs.forEach(c => entries.push({
      p,
      brand: c.brand || 'Chưa rõ hãng',
      model: c.model || 'Chưa rõ model',
      year: c.year || 'Chưa rõ năm',
      sys: p.system || 'Khác'
    }));
  });
  if (!entries.length) {
    $('partList').innerHTML = '<p class="small" style="text-align:center">Chưa có phụ tùng. Bấm ＋ Thêm.</p>';
    return;
  }

  let curE = entries;
  if (pNav.brand) curE = curE.filter(e => e.brand.toLowerCase() === pNav.brand.toLowerCase());
  if (pNav.model) curE = curE.filter(e => e.model.toLowerCase() === pNav.model.toLowerCase());
  if (pNav.sys) curE = curE.filter(e => e.sys.toLowerCase() === pNav.sys.toLowerCase());

  let navHtml = '';
  if (pNav.brand) {
    const crumbs = [`<span onclick="resetPStep(0)" style="cursor:pointer;color:#1565c0"><b>Hãng xe</b></span>`,
      `<span onclick="resetPStep(1)" style="cursor:pointer;color:${pNav.model ? '#1565c0' : '#222'}"><b>${esc(pNav.brand)}</b></span>`];
    if (pNav.model) crumbs.push(`<span onclick="resetPStep(2)" style="cursor:pointer;color:${pNav.sys ? '#1565c0' : '#222'}"><b>${esc(pNav.model)}</b></span>`);
    if (pNav.sys) crumbs.push(`<b>${esc(pNav.sys)}</b>`);
    const backLvl = pNav.sys ? 2 : pNav.model ? 1 : 0;
    navHtml = `<div class="card" style="padding:10px;display:flex;align-items:center;gap:8px">
      <button class="sec" style="width:auto;padding:6px 12px;margin:0" onclick="resetPStep(${backLvl})">← Quay lại</button>
      <div class="small" style="flex:1">${crumbs.join(' › ')}</div>
    </div>`;
  }

  if (pNav.brand && pNav.model && pNav.sys) {
    const seen = new Set();
    const parts = curE.map(e => e.p).filter(p => !seen.has(p.id) && seen.add(p.id));
    $('partList').innerHTML = navHtml + (parts.map(renderPartCard).join('') || '<p class="small" style="text-align:center">Chưa có phụ tùng trong mục này. Bấm ＋ Thêm.</p>');
    return;
  }

  const stepKey = !pNav.brand ? 'brand' : !pNav.model ? 'model' : 'sys';
  const groups = new Map();
  if (stepKey === 'sys') SYS_LIST.forEach(s => groups.set(s.toLowerCase(), { label: s, ids: new Set() }));
  curE.forEach(e => {
    const v = e[stepKey], lk = v.toLowerCase();
    if (!groups.has(lk)) groups.set(lk, { label: v, ids: new Set() });
    groups.get(lk).ids.add(e.p.id);
  });

  const icons = { 'động cơ': '⚙️', 'hộp số': '🔧', 'thân vỏ': '🚘', 'ắc quy': '🔋', 'điều hòa': '❄️', 'hệ thống thân xe': '🛠️' };
  const title = { brand: 'Chọn Hãng xe', model: 'Chọn Model', year: 'Chọn Năm sản xuất', sys: 'Chọn Hệ thống / Nhóm phụ tùng' }[stepKey];
  const stepIco = { brand: '🏭', model: '🚗', year: '📅' };
  const cards = [...groups.values()].map(g => {
    const ico = stepIco[stepKey] || icons[g.label.toLowerCase()] || '📦';
    return `<div class="card" style="cursor:pointer;display:flex;align-items:center;gap:10px" onclick="pickPStep('${stepKey}','${g.label.replace(/'/g, "\\'")}')">
      <div style="font-size:26px">${ico}</div>
      <div style="flex:1"><b style="font-size:17px">${esc(g.label)}</b>
      <div class="small">${g.ids.size} phụ tùng</div></div>
      <span style="color:#1565c0;font-weight:700">›</span>
    </div>`;
  }).join('');
  $('partList').innerHTML = `${navHtml}<div class="small" style="margin:6px 4px"><b>${title}</b></div>${cards}`;
}

function render() {
  updateQList();
  const q = $('q').value.toLowerCase().trim();
  if (!q && partMode === 'tree') {
    renderPartsTree();
  } else {
    const list = db.parts.filter(p => {
      if (qMode === 'eng') return getCarList(p).some(c => (typeof c === 'object' ? (c.engine || '') : c).toLowerCase().includes(q));
      if (qMode === 'code') return ((p.code || '') + ' ' + p.prices.map(x => x.code || '').join(' ')).toLowerCase().includes(q);
      if (qMode === 'name') return p.name.toLowerCase().includes(q);
      return (p.name + ' ' + (p.system || '') + ' ' + (p.code || '') + ' ' + (p.note || '') + ' ' + getCarList(p).map(carSearchTxt).join(' ') + ' ' + p.prices.map(x => shopName(x.shop) + ' ' + (x.code || '') + ' ' + (x.type || '')).join(' '))
        .toLowerCase().includes(q);
    });
    $('partList').innerHTML = list.map(renderPartCard).join('') || '<p class="small" style="text-align:center">Chưa có phụ tùng. Bấm ＋ Thêm.</p>';
  }

  $('shopList').innerHTML = db.shops.map(s => {
    const open = shopOpen.has(s.id);
    const items = db.parts.filter(p => p.prices.some(x => x.shop === s.id));
    const rows = items.map(p => {
      const min = Math.min(...p.prices.map(x => x.price));
      return p.prices.filter(x => x.shop === s.id).map(x => `
        <div class="card ${x.price === min && p.prices.length > 1 ? 'best' : ''}" style="margin:6px 0;padding:10px;background:#fafbfd;cursor:pointer" onclick="openPart('${p.id}')">
          <div style="display:flex;gap:10px;align-items:center">
            ${p.img ? `<img src="${p.img}" style="width:56px;height:56px;object-fit:cover;border-radius:8px">` : ''}
            <div style="flex:1">
              <b>${esc(p.name)}</b>
              ${carsTxt(p)}
              <div><b style="color:#2e7d32">${money(x.price)}</b> ${x.price === min && p.prices.length > 1 ? '⭐ rẻ nhất' : ''}</div>
              ${x.code ? `<div class="small">🔖 Mã: <b>${esc(x.code)}</b></div>` : ''}
              ${x.type ? `<div class="small">🏷️ Loại: <b>${esc(x.type)}</b></div>` : ''}
              ${x.note ? `<div class="small">${esc(x.note)}</div>` : ''}
            </div>
            <button class="sec" style="width:auto;padding:8px 10px" onclick="event.stopPropagation();priceForm('${p.id}','${x.id}')">✏️</button>
          </div>
        </div>`).join('');
    }).join('') || '<div class="small">Chưa có phụ tùng nào ở nơi này</div>';
    return `<div class="card">
      <div onclick="toggleShop('${s.id}')" style="cursor:pointer">
        <div style="display:flex;align-items:center;gap:8px">
          <b style="font-size:17px;flex:1">🏪 ${esc(s.name)}</b>
          <button class="sec" style="width:auto;padding:4px 10px;margin:0" onclick="event.stopPropagation();shopForm('${s.id}')">✏️ Sửa</button>
        </div>
        ${s.contact ? `<div>👤 Người liên lạc: <b>${esc(s.contact)}</b></div>` : ''}
        ${s.addr ? `<div onclick="event.stopPropagation()">📍 ${esc(s.addr)} <a target="_blank" href="https://www.google.com/maps/search/${encodeURIComponent(s.addr)}">Bản đồ</a></div>` : ''}
        ${s.phone ? `<div onclick="event.stopPropagation()">📞 <a href="tel:${esc(s.phone)}">${esc(s.phone)}</a></div>` : ''}
        ${!s.contact && !s.addr && !s.phone ? '<div class="small">Chưa có địa chỉ, SĐT, người liên lạc (bấm ✏️ Sửa để thêm)</div>' : ''}
        ${s.note ? `<div class="small">${esc(s.note)}</div>` : ''}
        <div class="small">${items.length} phụ tùng · ${open ? '▲ thu gọn' : '▼ bấm để xem phụ tùng & giá'}</div>
      </div>
      ${open ? `<div style="margin-top:8px">${rows}</div>
      <div class="row"><button class="sec" onclick="shopForm('${s.id}')">Sửa</button>
      <button class="del" onclick="delShop('${s.id}')">Xóa</button></div>` : ''}</div>`;
  }).join('') || '<p class="small" style="text-align:center">Chưa có nơi mua. Bấm ＋ Thêm.</p>';
}

function modal(html) { $('form').innerHTML = html; $('modal').classList.remove('hide'); }
function closeM() { $('modal').classList.add('hide'); }
function openForm() { cur === 'shops' ? shopForm() : cur === 'kho' ? khoForm() : cur === 'bh' ? bhForm() : cur === 'kh' ? khForm() : partForm(); }

let tmpImg = '';
function pickImg(e) {
  const file = e.target.files[0]; if (!file) return;
  const img = new Image(), r = new FileReader();
  r.onload = () => { img.onload = () => {
    const k = Math.min(1, 600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    tmpImg = c.toDataURL('image/jpeg', 0.7);
    $('prev').src = tmpImg; $('prev').classList.remove('hide');
  }; img.src = r.result; };
  r.readAsDataURL(file);
}
function shopOpts() { return `<datalist id="sl">${db.shops.map(s => `<option value="${esc(s.name)}">`).join('')}</datalist>`; }
function typeOpts() {
  const s = new Set(['Chính hãng', 'OEM', 'Hàng thay thế', 'Hàng bãi']);
  db.parts.forEach(p => p.prices.forEach(x => { if (x.type) s.add(x.type); }));
  return `<datalist id="tl">${[...s].map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
}
function getShopId(name) {
  name = name.trim(); if (!name) return null;
  let s = db.shops.find(x => x.name.toLowerCase() === name.toLowerCase());
  if (!s) { s = { id: uid(), name }; db.shops.unshift(s); }
  return s.id;
}
let tmpCars = [];
function getCarList(p) {
  if (p.carList) return p.carList;
  return (p.carText || '').split(',').map(s => s.trim()).filter(Boolean);
}
function carLabel(c) {
  if (typeof c === 'string') return c;
  const main = [c.brand, c.model].filter(Boolean).join(' ');
  const sub = [c.year, c.engine ? 'ĐC: ' + c.engine : ''].filter(Boolean).join(' · ');
  return main + (sub ? (main ? ' (' + sub + ')' : sub) : '');
}
function carSearchTxt(c) {
  return typeof c === 'string' ? c : [c.brand, c.model, c.year, c.engine].filter(Boolean).join(' ');
}
function allCarNames() {
  const m = new Map();
  const add = c => { const k = carLabel(c).trim(); if (k && !m.has(k.toLowerCase())) m.set(k.toLowerCase(), k); };
  db.parts.forEach(p => getCarList(p).forEach(add));
  (db.vehicles || []).forEach(v => add(v.name));
  return [...m.values()].sort();
}
function carBrands() {
  const s = new Set();
  db.parts.forEach(p => getCarList(p).forEach(c => { if (typeof c === 'object' && c.brand) s.add(c.brand); }));
  return [...s].sort();
}
function carModels() {
  const s = new Set();
  db.parts.forEach(p => getCarList(p).forEach(c => { if (typeof c === 'object' && c.model) s.add(c.model); }));
  return [...s].sort();
}
function carBoxHtml() {
  const ent = "if(event.key==='Enter'){event.preventDefault();addCar()}";
  return `<div style="background:#eef4fc;border-radius:10px;padding:8px;margin:6px 0">
    <b>🚗 Xe sử dụng</b>
    <div id="carChips" style="margin:6px 0"></div>
    <div class="row">
      <input id="f5a" list="bl" placeholder="Hãng xe (VD: Kia)" onkeydown="${ent}">
      <input id="f5b" list="ml" placeholder="Model (VD: K200)" onkeydown="${ent}">
    </div>
    <div class="row">
      <input id="f5c" placeholder="Năm SX (VD: 2020)" onkeydown="${ent}">
      <input id="f5d" placeholder="Động cơ (VD: D4CB)" onkeydown="${ent}">
    </div>
    <button class="sec" style="margin-top:4px" onclick="addCar()">＋ Thêm xe</button>
    <datalist id="bl">${carBrands().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <datalist id="ml">${carModels().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
  </div>`;
}
function drawChips() {
  const el = $('carChips'); if (!el) return;
  el.innerHTML = tmpCars.map((c, i) => `<span style="display:inline-block;background:#1565c0;color:#fff;border-radius:20px;padding:6px 12px;margin:3px;font-size:13px">🚗 ${esc(carLabel(c))} <b style="cursor:pointer;margin-left:6px" onclick="tmpCars.splice(${i},1);drawChips()">✕</b></span>`).join('')
    || '<span class="small">Chưa có xe nào</span>';
}
function addCar() {
  const brand = $('f5a').value.trim(), model = $('f5b').value.trim(), year = $('f5c').value.trim(), engine = $('f5d').value.trim();
  if (!brand && !model && !year && !engine) return;
  const obj = { brand, model, year, engine };
  const lbl = carLabel(obj).toLowerCase();
  if (!tmpCars.some(c => carLabel(c).toLowerCase() === lbl)) tmpCars.push(obj);
  $('f5a').value = ''; $('f5b').value = ''; $('f5c').value = ''; $('f5d').value = '';
  drawChips(); $('f5a').focus();
}
function sysOpts() {
  const s = new Set(SYS_LIST);
  db.parts.forEach(p => { if (p.system) s.add(p.system); });
  return `<datalist id="sysl">${[...s].map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
}
function partForm(id) {
  const p = db.parts.find(x => x.id === id) || {};
  tmpImg = p.img || '';
  tmpCars = [...getCarList(p), ...(p.cars || []).map(c => (db.vehicles.find(v => v.id === c) || {}).name).filter(Boolean)];
  if (!id && !tmpCars.length && partMode === 'tree' && pNav.brand && pNav.brand !== 'Chưa phân loại xe') {
    tmpCars.push({
      brand: pNav.brand !== 'Chưa rõ hãng' ? pNav.brand : '',
      model: pNav.model && pNav.model !== 'Chưa rõ model' && pNav.model !== 'Chung' ? pNav.model : '',
      year: '',
      engine: ''
    });
  }
  const defSys = !id && partMode === 'tree' && pNav.sys && pNav.sys !== 'Khác' ? pNav.sys : '';
  setTimeout(drawChips);
  modal(`<b>${id ? 'Sửa' : 'Thêm'} phụ tùng</b>${sysOpts()}
    <input id="f1" placeholder="Tên phụ tùng *" value="${esc(p.name)}">
    <input id="f_sys" list="sysl" placeholder="Hệ thống (Động cơ, Hộp số, Thân vỏ, Ắc quy, Điều hòa...)" value="${esc(p.system || defSys)}">
    ${carBoxHtml()}
    <img id="prev" class="${tmpImg ? '' : 'hide'}" src="${tmpImg}" style="width:100%;border-radius:10px;margin-top:6px">
    <button class="sec" onclick="$('f4').click()">📷 Chụp / chọn ảnh</button>
    <input type="file" id="f4" class="hide" accept="image/*" onchange="pickImg(event)">
    ${id ? '' : `${shopOpts()}${typeOpts()}<b>Giá & nơi mua (tuỳ chọn)</b>
    <input id="n1" list="sl" placeholder="Nơi mua">
    <input id="n2" type="text" inputmode="numeric" placeholder="Giá (đồng) VD: 100,000" oninput="onMoneyInput(this)" onkeyup="onMoneyInput(this)">
    <input id="n4" placeholder="Mã sản phẩm (của nơi này)">
    <input id="n5" list="tl" placeholder="Loại sản phẩm (VD: Chính hãng, OEM...)">`}
    <textarea id="f3" placeholder="Ghi chú">${esc(p.note)}</textarea>
    <div class="row"><button class="sec" onclick="closeM()">Hủy</button>
    <button onclick="savePart('${id || ''}')">Lưu</button></div>`);
}
function savePart(id) {
  const name = $('f1').value.trim(); if (!name) return alert('Nhập tên');
  let p = db.parts.find(x => x.id === id);
  if (!p) { p = { id: uid(), prices: [] }; db.parts.unshift(p); }
  addCar();
  Object.assign(p, { name, system: $('f_sys').value.trim(), note: $('f3').value.trim(), img: tmpImg, carList: tmpCars.slice(), carText: '', cars: [] });
  if (!id && $('n1') && parseNum($('n2').value)) {
    const sid = getShopId($('n1').value);
    if (sid) p.prices.push({ id: uid(), shop: sid, code: $('n4').value.trim(), type: $('n5').value.trim(), price: parseNum($('n2').value), note: '' });
  }
  closeM(); save();
}
function delPart(id) { if (confirm('Xóa phụ tùng này?')) { db.parts = db.parts.filter(x => x.id !== id); save(); } }

function priceForm(pid, xid) {
  const x = (xid && db.parts.find(p => p.id === pid).prices.find(y => y.id === xid)) || {};
  modal(`<b>${xid ? 'Sửa' : 'Thêm'} giá ở nơi mua</b>${shopOpts()}${typeOpts()}
    <input id="g1" list="sl" placeholder="Nơi mua * (chọn hoặc gõ tên mới)" value="${x.shop ? esc(shopName(x.shop)) : ''}">
    <input id="g2" type="text" inputmode="numeric" placeholder="Giá (đồng) * VD: 100,000" value="${x.price ? fmtNum(x.price) : ''}" oninput="onMoneyInput(this)" onkeyup="onMoneyInput(this)">
    <input id="g6" placeholder="Mã sản phẩm (của nơi này)" value="${esc(x.code)}">
    <input id="g7" list="tl" placeholder="Loại sản phẩm (VD: Chính hãng, OEM...)" value="${esc(x.type)}">
    <input id="g4" placeholder="Ghi chú" value="${esc(x.note)}">
    <div class="row"><button class="sec" onclick="closeM()">Hủy</button>
    <button onclick="savePrice('${pid}','${xid || ''}')">Lưu</button></div>`);
}
function savePrice(pid, xid) {
  const price = parseNum($('g2').value); if (!price) return alert('Nhập giá');
  const sid = getShopId($('g1').value); if (!sid) return alert('Nhập nơi mua');
  const p = db.parts.find(x => x.id === pid);
  let x = p.prices.find(y => y.id === xid);
  if (!x) { x = { id: uid() }; p.prices.push(x); }
  Object.assign(x, { shop: sid, code: $('g6').value.trim(), type: $('g7').value.trim(), price, note: $('g4').value.trim() });
  closeM(); save();
}
function delPrice(pid, id) { const p = db.parts.find(x => x.id === pid); p.prices = p.prices.filter(x => x.id !== id); save(); }

function shopForm(id) {
  const s = db.shops.find(x => x.id === id) || {};
  modal(`<b>${id ? 'Sửa' : 'Thêm'} nơi mua</b>
    <input id="s1" placeholder="Tên cửa hàng *" value="${esc(s.name)}">
    <input id="s5" placeholder="Người liên lạc" value="${esc(s.contact)}">
    <input id="s2" placeholder="Địa chỉ" value="${esc(s.addr)}">
    <input id="s3" type="tel" placeholder="Số điện thoại" value="${esc(s.phone)}">
    <textarea id="s4" placeholder="Ghi chú">${esc(s.note)}</textarea>
    <div class="row"><button class="sec" onclick="closeM()">Hủy</button>
    <button onclick="saveShop('${id || ''}')">Lưu</button></div>`);
}
function saveShop(id) {
  const name = $('s1').value.trim(); if (!name) return alert('Nhập tên');
  let s = db.shops.find(x => x.id === id);
  if (!s) { s = { id: uid() }; db.shops.unshift(s); }
  Object.assign(s, { name, contact: $('s5').value.trim(), addr: $('s2').value.trim(), phone: $('s3').value.trim(), note: $('s4').value.trim() });
  closeM(); save();
}
function delShop(id) {
  if (confirm('Xóa nơi mua? Các giá liên quan sẽ bị xóa.')) {
    db.shops = db.shops.filter(x => x.id !== id);
    db.parts.forEach(p => p.prices = p.prices.filter(x => x.shop !== id)); save();
  }
}

function download(name, text, type) {
  if (window.AndroidBridge) { AndroidBridge.saveFile(name, type, text); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
}
function exportData() { download('phutung-backup.json', JSON.stringify(db), 'application/json'); }
function exportCSV() {
  let c = '\uFEFFPhụ tùng,Mã,Nơi mua,Giá,Ghi chú\n';
  db.parts.forEach(p => p.prices.forEach(x => c += [p.name, x.code, shopName(x.shop), x.price, x.note].map(v => `"${(v || '').toString().replace(/"/g, '""')}"`).join(',') + '\n'));
  download('phutung.csv', c, 'text/csv');
}
function importData(e) {
  const r = new FileReader();
  r.onload = () => { try { const d = JSON.parse(r.result); if (!d.parts || !d.shops) throw 0; db = d; save(); alert('Đã nhập xong'); } catch { alert('File không hợp lệ'); } };
  r.readAsText(e.target.files[0]);
}
$('q').oninput = render;
if ('serviceWorker' in navigator) {
  if (window.AndroidBridge) {
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister()));
    if (window.caches) caches.keys().then(ks => ks.forEach(k => caches.delete(k)));
  } else {
    navigator.serviceWorker.register('sw.js');
  }
}
