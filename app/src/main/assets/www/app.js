let db = JSON.parse(localStorage.getItem('pt_db') || '{"parts":[],"shops":[]}');
let cur = 'parts';
const SYS_RENAME = { 'thân vỏ': 'Phanh và Gầm', 'ắc quy': 'Thân vỏ động cơ', 'hệ thống thân xe': 'Hệ thống điện thân xe' };
db.parts.forEach(p => {
  if (p.code) { p.prices.forEach(x => { if (!x.code) x.code = p.code; }); if (p.prices.length) delete p.code; }
  if (p.img && p.prices.length) { p.prices.forEach(x => { if (!x.img) x.img = p.img; }); delete p.img; }
  if (p.system && SYS_RENAME[p.system.trim().toLowerCase()]) p.system = SYS_RENAME[p.system.trim().toLowerCase()];
  if (p.carList) {
    const hasObj = p.carList.some(c => typeof c === 'object');
    p.carList = p.carList.filter(c => typeof c === 'object' || (!hasObj && c.toLowerCase() !== 'k200'));
  }
});
const openSet = new Set(), shopOpen = new Set();
const SYS_LIST = ['Động cơ', 'Hộp số', 'Phanh và Gầm', 'Thân vỏ động cơ', 'Điều hòa', 'Hệ thống điện thân xe'];
let partMode = 'tree', pNav = { brand: null, model: null, year: null, sys: null, engine: null };
var render;
function setPartMode(m) {
  partMode = m;
  $('pm-tree').classList.toggle('sec', m !== 'tree');
  $('pm-all').classList.toggle('sec', m !== 'all');
  render();
}
function pickPStep(k, v) {
  pNav[k] = v;
  if (k === 'brand') { pNav.model = null; pNav.year = null; pNav.sys = null; pNav.engine = null; }
  if (k === 'model') { pNav.year = null; pNav.sys = null; pNav.engine = null; }
  if (k === 'year') { pNav.sys = null; pNav.engine = null; }
  if (k === 'sys') { pNav.engine = null; }
  render();
}
function resetPStep(lvl) {
  if (lvl <= 0) pNav.brand = null;
  if (lvl <= 1) pNav.model = null;
  if (lvl <= 2) pNav.year = null;
  if (lvl <= 3) pNav.sys = null;
  if (lvl <= 4) pNav.engine = null;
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
  ['parts', 'shops', 'bh', 'kh', 'more'].forEach(x => {
    $('v-' + x).classList.toggle('hide', x !== t);
    $('n-' + x).classList.toggle('on', x === t);
  });
  $('fab').classList.toggle('hide', t === 'more');
  $('title').textContent = { parts: 'Xe & Phụ Tùng', shops: 'Nơi mua phụ tùng', bh: 'Hóa đơn', kh: 'Khách hàng', more: 'Khác' }[t];
  render();
}

function renderPartCard(p) {
  const n = p.prices.length;
  const min = n ? Math.min(...p.prices.map(x => Number(x.price) || 0)) : null;
  const isOpen = openSet.has(p.id);
  const rows = p.prices.slice().sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0)).map(x => {
    const px = Number(x.price) || 0;
    const rowNote = x.note || p.note || '';
    const rowImg = x.img || p.img || '';
    return `
    <div class="card ${px === min ? 'best' : ''}" style="margin:6px 0;padding:8px">
      <span class="price">${money(x.price)}</span> ${px === min && n > 1 ? '⭐ rẻ nhất' : ''}<br>
      <span onclick="openShop('${x.shop}')" style="cursor:pointer;color:#1565c0">🏪 <b>${esc(shopName(x.shop))}</b></span>
      ${rowImg ? `<img src="${rowImg}" onclick="if(typeof viewPhoto==='function')viewPhoto(this.src)" style="width:100%;max-height:220px;object-fit:cover;border-radius:10px;margin:6px 0;cursor:pointer;display:block">` : ''}
      ${x.code ? `<div>🔖 Mã: <b>${esc(x.code)}</b></div>` : ''}
      ${x.type ? `<div>🏷️ Loại: <b>${esc(x.type)}</b></div>` : ''}
      ${rowNote ? `<div>📝 Ghi chú: <span class="small" style="color:#444">${esc(rowNote)}</span></div>` : ''}
      <div class="row"><button class="sec" style="padding:6px" onclick="priceForm('${p.id}','${x.id}')">✏️ Sửa</button>
      <button class="sec" style="padding:6px" onclick="delPrice('${p.id}','${x.id}')">Xóa giá</button></div>
    </div>`;
  }).join('');
  return `<div class="card">
    <div onclick="toggle('${p.id}')" style="cursor:pointer">
    <b style="font-size:17px">${esc(p.name)}</b>
    ${p.system ? `<div class="small">⚙️ Hệ thống: <b>${esc(p.system)}</b></div>` : ''}
    ${carsTxt(p)}
    ${n ? `<div>Giá thấp nhất: <span class="price">${money(min)}</span></div><div class="small">${n} nơi bán · ${isOpen ? '▲ thu gọn' : '▼ bấm để xem các nơi mua'}</div>` : '<div class="small">Chưa có giá</div>'}
    </div>
    ${isOpen ? `${rows}${!n && p.img ? `<img src="${p.img}" onclick="if(typeof viewPhoto==='function')viewPhoto(this.src)" style="width:100%;max-height:220px;object-fit:cover;border-radius:10px;margin:6px 0;cursor:pointer;display:block">` : ''}${!n && p.note ? `<div class="small" style="margin:4px 0">📝 Ghi chú: ${esc(p.note)}</div>` : ''}
    <div class="row"><button onclick="priceForm('${p.id}')">＋ Thêm giá</button>
    <button class="sec" onclick="partForm('${p.id}')">Sửa</button>
    <button class="del" onclick="delPart('${p.id}')">Xóa</button></div>` : ''}</div>`;
}

function renderPartsTree() {
  const entries = [];
  db.parts.forEach(p => {
    const cs = typeof partCarsNorm === 'function' ? partCarsNorm(p) : [];
    if (!cs.length) entries.push({ p, brand: 'Chưa phân loại xe', model: 'Chung', year: 'Chưa rõ năm', engine: 'Chưa rõ động cơ', sys: p.system || 'Khác' });
    else cs.forEach(c => entries.push({
      p,
      brand: c.brand || 'Chưa rõ hãng',
      model: c.model || 'Chưa rõ model',
      year: c.year || 'Chưa rõ năm',
      engine: c.engine || 'Chưa rõ động cơ',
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
  if (pNav.year) curE = curE.filter(e => e.year.toLowerCase() === pNav.year.toLowerCase());
  if (pNav.sys) curE = curE.filter(e => e.sys.toLowerCase() === pNav.sys.toLowerCase());
  if (pNav.engine) curE = curE.filter(e => e.engine.toLowerCase() === pNav.engine.toLowerCase());

  const needEngine = pNav.sys && pNav.sys.toLowerCase() === 'động cơ';

  let navHtml = '';
  if (pNav.brand) {
    const crumbs = [`<span onclick="resetPStep(0)" style="cursor:pointer;color:#1565c0"><b>Hãng xe</b></span>`,
      `<span onclick="resetPStep(1)" style="cursor:pointer;color:${pNav.model ? '#1565c0' : '#222'}"><b>${esc(pNav.brand)}</b></span>`];
    if (pNav.model) crumbs.push(`<span onclick="resetPStep(2)" style="cursor:pointer;color:${pNav.year ? '#1565c0' : '#222'}"><b>${esc(pNav.model)}</b></span>`);
    if (pNav.year) crumbs.push(`<span onclick="resetPStep(3)" style="cursor:pointer;color:${pNav.sys ? '#1565c0' : '#222'}"><b>${esc(pNav.year)}</b></span>`);
    if (pNav.sys) crumbs.push(`<span onclick="resetPStep(4)" style="cursor:pointer;color:${pNav.engine ? '#1565c0' : '#222'}"><b>${esc(pNav.sys)}</b></span>`);
    if (pNav.engine) crumbs.push(`<b>${esc(pNav.engine)}</b>`);
    const backLvl = pNav.engine ? 4 : pNav.sys ? 3 : pNav.year ? 2 : pNav.model ? 1 : 0;
    navHtml = `<div class="card" style="padding:10px;display:flex;align-items:center;gap:8px">
      <button class="sec" style="width:auto;padding:6px 12px;margin:0" onclick="resetPStep(${backLvl})">← Quay lại</button>
      <div class="small" style="flex:1">${crumbs.join(' › ')}</div>
    </div>`;
  }

  if (pNav.brand && pNav.model && pNav.year && pNav.sys && (!needEngine || pNav.engine || !curE.length)) {
    const seen = new Set();
    const parts = curE.map(e => e.p).filter(p => !seen.has(p.id) && seen.add(p.id));
    $('partList').innerHTML = navHtml + (parts.map(renderPartCard).join('') || '<p class="small" style="text-align:center">Chưa có phụ tùng trong mục này. Bấm ＋ Thêm.</p>');
    return;
  }

  const stepKey = !pNav.brand ? 'brand' : !pNav.model ? 'model' : !pNav.year ? 'year' : !pNav.sys ? 'sys' : 'engine';
  const groups = new Map();
  if (stepKey === 'sys') SYS_LIST.forEach(s => groups.set(s.toLowerCase(), { label: s, ids: new Set() }));
  curE.forEach(e => {
    const v = e[stepKey], lk = v.toLowerCase();
    if (!groups.has(lk)) groups.set(lk, { label: v, ids: new Set() });
    groups.get(lk).ids.add(e.p.id);
  });

  const icons = { 'động cơ': '⚙️', 'hộp số': '🔧', 'phanh và gầm': '🛠️', 'thân vỏ động cơ': '🚘', 'điều hòa': '❄️', 'hệ thống điện thân xe': '⚡' };
  const title = { brand: 'Chọn Hãng xe', model: 'Chọn Model', year: 'Chọn Năm sản xuất', sys: 'Chọn Hệ thống / Nhóm phụ tùng', engine: 'Chọn Mã động cơ' }[stepKey];
  const stepIco = { brand: '🏭', model: '🚗', year: '📅', engine: '🔩' };
  const listGroups = [...groups.values()];
  if (stepKey === 'year') listGroups.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  const cards = listGroups.map(g => {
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
  if (partMode === 'tree') {
    renderPartsTree();
  } else {
    $('partList').innerHTML = db.parts.map(renderPartCard).join('') || '<p class="small" style="text-align:center">Chưa có phụ tùng. Bấm ＋ Thêm.</p>';
  }

  $('shopList').innerHTML = db.shops.map(s => {
    const open = shopOpen.has(s.id);
    const items = db.parts.filter(p => p.prices.some(x => x.shop === s.id));
    const rows = items.map(p => {
      const min = Math.min(...p.prices.map(x => Number(x.price) || 0));
      return p.prices.filter(x => x.shop === s.id).sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0)).map(x => {
        const px = Number(x.price) || 0;
        const rowNote = x.note || p.note || '';
        const rowImg = x.img || p.img || '';
        return `
        <div class="card ${px === min && p.prices.length > 1 ? 'best' : ''}" style="margin:6px 0;padding:10px;background:#fafbfd;cursor:pointer" onclick="openPart('${p.id}')">
          <div style="display:flex;gap:10px;align-items:center">
            ${rowImg ? `<img src="${rowImg}" style="width:56px;height:56px;object-fit:cover;border-radius:8px">` : ''}
            <div style="flex:1">
              <b>${esc(p.name)}</b>
              ${carsTxt(p)}
              <div><b style="color:#2e7d32">${money(x.price)}</b> ${px === min && p.prices.length > 1 ? '⭐ rẻ nhất' : ''}</div>
              ${x.code ? `<div class="small">🔖 Mã: <b>${esc(x.code)}</b></div>` : ''}
              ${x.type ? `<div class="small">🏷️ Loại: <b>${esc(x.type)}</b></div>` : ''}
              ${rowNote ? `<div class="small">📝 Ghi chú: ${esc(rowNote)}</div>` : ''}
            </div>
            <button class="sec" style="width:auto;padding:8px 10px" onclick="event.stopPropagation();priceForm('${p.id}','${x.id}')">✏️</button>
          </div>
        </div>`;
      }).join('');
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
function openForm() { cur === 'shops' ? shopForm() : cur === 'bh' ? bhForm() : cur === 'kh' ? khForm() : partForm(); }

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
    if ($('btnDelImg')) $('btnDelImg').classList.remove('hide');
  }; img.src = r.result; };
  r.readAsDataURL(file);
  e.target.value = '';
}
function clearImg() {
  tmpImg = '';
  if ($('prev')) { $('prev').src = ''; $('prev').classList.add('hide'); }
  if ($('f4')) $('f4').value = '';
  if ($('f4_cam')) $('f4_cam').value = '';
  if ($('btnDelImg')) $('btnDelImg').classList.add('hide');
}
function imgPickerHtml() {
  return `<img id="prev" class="${tmpImg ? '' : 'hide'}" src="${tmpImg}" style="width:100%;border-radius:10px;margin-top:6px">
    <div class="row">
      <button class="sec" onclick="$('f4_cam').click()">📷 Chụp ảnh</button>
      <button class="sec" onclick="$('f4').click()">🖼️ Chọn ảnh</button>
      <button id="btnDelImg" class="del ${tmpImg ? '' : 'hide'}" style="flex:0 0 72px" onclick="clearImg()">✕ Bỏ</button>
    </div>
    <input type="file" id="f4_cam" class="hide" accept="image/*" capture="environment" onchange="pickImg(event)">
    <input type="file" id="f4" class="hide" accept="image/*" onchange="pickImg(event)">`;
}
const shopNamesList = () => db.shops.map(s => s.name);
function typeNamesList() {
  const s = new Set(['Chính hãng', 'OEM', 'Hàng thay thế', 'Hàng bãi', 'Hàng tân trang']);
  db.parts.forEach(p => p.prices.forEach(x => { if (x.type) s.add(x.type); }));
  return [...s];
}
function pickSuggest(inputId, val, fnName) {
  const inp = $(inputId); if (inp) inp.value = val;
  if (fnName && typeof window[fnName] === 'function') window[fnName](inputId);
}
function drawSuggest(inputId, boxId, items, fnName) {
  const inp = $(inputId), box = $(boxId); if (!inp || !box) return;
  const q = inp.value.trim().toLowerCase();
  const list = (q ? items.filter(x => x.toLowerCase().includes(q)) : items).slice(0, 12);
  box.innerHTML = list.map(v => {
    const on = v.toLowerCase() === q && q !== '';
    return `<button type="button" class="${on ? '' : 'sec'}" style="width:auto;padding:5px 11px;margin:0;font-size:12px;border-radius:16px" onclick="pickSuggest('${inputId}','${v.replace(/'/g, "\\'")}','${fnName || ''}')">${esc(v)}</button>`;
  }).join('');
}
function drawShopBtns(inputId, boxId) { drawSuggest(inputId, boxId || inputId + 'Btns', shopNamesList(), 'drawShopBtns'); }
function drawTypeBtns(inputId, boxId) { drawSuggest(inputId, boxId || inputId + 'Btns', typeNamesList(), 'drawTypeBtns'); }
function getShopId(name) {
  name = name.trim(); if (!name) return null;
  let s = db.shops.find(x => x.name.toLowerCase() === name.toLowerCase());
  if (!s) { s = { id: uid(), name }; db.shops.unshift(s); }
  return s.id;
}
let tmpCars = [], editCarIdx = -1;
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
function yearOpts(label) {
  let o = `<option value="">${label}</option>`;
  for (let y = 2028; y >= 1990; y--) o += `<option value="${y}">${y}</option>`;
  return o;
}
function setSelVal(el, v) {
  if (!el) return;
  if (v && ![...el.options].some(o => o.value === v)) el.add(new Option(v, v));
  el.value = v || '';
}
function carBoxHtml() {
  const ent = "if(event.key==='Enter'){event.preventDefault();addCar()}";
  return `<div style="background:#eef4fc;border-radius:10px;padding:8px;margin:6px 0">
    <b>🚗 Xe sử dụng</b>
    <div id="carChips" style="margin:6px 0"></div>
    <div class="row">
      <input id="f5a" placeholder="Hãng xe (VD: Kia)" onkeydown="${ent}">
      <input id="f5b" placeholder="Model (VD: K200)" onkeydown="${ent}">
    </div>
    <div class="row">
      <select id="f5c1">${yearOpts('Từ năm SX')}</select>
      <select id="f5c2">${yearOpts('Đến năm (tuỳ chọn)')}</select>
    </div>
    <input id="f5d" placeholder="Động cơ (VD: D4CB)" onkeydown="${ent}">
    <button id="btnAddCar" class="sec" style="margin-top:4px" onclick="addCar()">＋ Thêm xe</button>
  </div>`;
}
function editCarChip(i) {
  const c = tmpCars[i]; if (!c) return;
  editCarIdx = i;
  const obj = typeof c === 'string' ? { brand: c, model: '', year: '', engine: '' } : c;
  $('f5a').value = obj.brand || '';
  $('f5b').value = obj.model || '';
  const ys = (obj.year || '').split(/\s*-\s*/).map(s => s.trim()).filter(Boolean);
  setSelVal($('f5c1'), ys[0] || '');
  setSelVal($('f5c2'), ys[1] || '');
  $('f5d').value = obj.engine || '';
  drawChips(); $('f5a').focus();
}
function delCarChip(i) {
  tmpCars.splice(i, 1);
  if (editCarIdx === i) {
    editCarIdx = -1;
    $('f5a').value = ''; $('f5b').value = ''; $('f5c1').value = ''; $('f5c2').value = ''; $('f5d').value = '';
  } else if (editCarIdx > i) {
    editCarIdx--;
  }
  drawChips();
}
function drawChips() {
  const el = $('carChips'); if (!el) return;
  el.innerHTML = tmpCars.map((c, i) => `<span onclick="editCarChip(${i})" style="display:inline-block;background:${i === editCarIdx ? '#ef6c00' : '#1565c0'};color:#fff;border-radius:20px;padding:6px 12px;margin:3px;font-size:13px;cursor:pointer">🚗 ${esc(carLabel(c))} <b style="cursor:pointer;margin-left:6px" onclick="event.stopPropagation();delCarChip(${i})">✕</b></span>`).join('')
    || '<span class="small">Chưa có xe nào</span>';
  if ($('btnAddCar')) $('btnAddCar').textContent = editCarIdx >= 0 ? '💾 Lưu sửa xe' : '＋ Thêm xe';
}
function addCar() {
  const brand = $('f5a').value.trim(), model = $('f5b').value.trim(), engine = $('f5d').value.trim();
  const y1 = $('f5c1').value.trim(), y2 = $('f5c2').value.trim();
  const year = (y1 && y2 && y1 !== y2) ? (Number(y1) <= Number(y2) ? `${y1} - ${y2}` : `${y2} - ${y1}`) : (y1 || y2 || '');
  if (!brand && !model && !year && !engine) return;
  const obj = { brand, model, year, engine };
  if (editCarIdx >= 0) {
    tmpCars[editCarIdx] = obj;
    editCarIdx = -1;
  } else {
    const lbl = carLabel(obj).toLowerCase();
    if (!tmpCars.some(c => carLabel(c).toLowerCase() === lbl)) tmpCars.push(obj);
  }
  $('f5a').value = ''; $('f5b').value = ''; $('f5c1').value = ''; $('f5c2').value = ''; $('f5d').value = '';
  drawChips(); $('f5a').focus();
}
function drawSysBtns() {
  const el = $('sysBtns'); if (!el) return;
  const cur = ($('f_sys') ? $('f_sys').value.trim().toLowerCase() : '');
  const s = new Set(SYS_LIST);
  db.parts.forEach(p => { if (p.system) s.add(p.system); });
  el.innerHTML = [...s].map(x => {
    const on = x.toLowerCase() === cur;
    return `<button type="button" class="${on ? '' : 'sec'}" style="width:auto;padding:6px 12px;margin:0;font-size:13px;border-radius:16px" onclick="pickSys('${x.replace(/'/g, "\\'")}')">${esc(x)}</button>`;
  }).join('');
}
function pickSys(val) {
  if ($('f_sys')) $('f_sys').value = val;
  drawSysBtns();
}
function sysPickerHtml(curVal) {
  return `<input id="f_sys" placeholder="Hệ thống (chọn bên dưới hoặc tự gõ)" value="${esc(curVal)}" oninput="drawSysBtns()">
    <div id="sysBtns" style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0"></div>`;
}
function partForm(id) {
  const p = db.parts.find(x => x.id === id) || {};
  tmpImg = p.img || '';
  editCarIdx = -1;
  tmpCars = [...getCarList(p), ...(p.cars || []).map(c => (db.vehicles.find(v => v.id === c) || {}).name).filter(Boolean)];
  if (!id && !tmpCars.length && partMode === 'tree' && pNav.brand && pNav.brand !== 'Chưa phân loại xe') {
    tmpCars.push({
      brand: pNav.brand !== 'Chưa rõ hãng' ? pNav.brand : '',
      model: pNav.model && pNav.model !== 'Chưa rõ model' && pNav.model !== 'Chung' ? pNav.model : '',
      year: pNav.year && pNav.year !== 'Chưa rõ năm' ? pNav.year : '',
      engine: pNav.engine && pNav.engine !== 'Chưa rõ động cơ' ? pNav.engine : ''
    });
  }
  const defSys = !id && partMode === 'tree' && pNav.sys && pNav.sys !== 'Khác' ? pNav.sys : '';
  setTimeout(() => { drawChips(); drawSysBtns(); if (!id) { drawShopBtns('n1', 'n1Btns'); drawTypeBtns('n5', 'n5Btns'); } });
  modal(`<b>${id ? 'Sửa' : 'Thêm'} phụ tùng</b>
    <input id="f1" placeholder="Tên phụ tùng *" value="${esc(p.name)}">
    ${sysPickerHtml(p.system || defSys)}
    ${carBoxHtml()}
    ${id ? (!p.prices || !p.prices.length ? `${imgPickerHtml()}<textarea id="f3" placeholder="Ghi chú">${esc(p.note)}</textarea>` : '') : `<b>Giá & nơi mua (tuỳ chọn)</b>
    <input id="n1" placeholder="Nơi mua (chọn hoặc gõ tên mới)" oninput="drawShopBtns('n1','n1Btns')">
    <div id="n1Btns" style="display:flex;flex-wrap:wrap;gap:5px;margin:2px 0"></div>
    ${imgPickerHtml()}
    <input id="n2" type="text" inputmode="numeric" placeholder="Giá (đồng) VD: 100,000" oninput="onMoneyInput(this)" onkeyup="onMoneyInput(this)">
    <input id="n4" placeholder="Mã sản phẩm (của nơi này)">
    <input id="n5" placeholder="Loại sản phẩm (chọn hoặc tự gõ)" oninput="drawTypeBtns('n5','n5Btns')">
    <div id="n5Btns" style="display:flex;flex-wrap:wrap;gap:5px;margin:2px 0"></div>
    <textarea id="f3" placeholder="Ghi chú">${esc(p.note)}</textarea>`}
    <div class="row"><button class="sec" onclick="closeM()">Hủy</button>
    <button onclick="savePart('${id || ''}')">Lưu</button></div>`);
}
function savePart(id) {
  const name = $('f1').value.trim(); if (!name) return alert('Nhập tên');
  let p = db.parts.find(x => x.id === id);
  if (!p) { p = { id: uid(), prices: [] }; db.parts.unshift(p); }
  addCar();
  const noteVal = $('f3') ? $('f3').value.trim() : (p.note || '');
  const imgVal = $('f4') ? tmpImg : (p.img || '');
  const hasNewPrice = !id && $('n1') && parseNum($('n2').value) && $('n1').value.trim();
  Object.assign(p, { name, system: $('f_sys').value.trim(), note: hasNewPrice ? '' : noteVal, img: hasNewPrice ? '' : imgVal, carList: tmpCars.slice(), carText: '', cars: [] });
  if (hasNewPrice) {
    const sid = getShopId($('n1').value);
    if (sid) p.prices.push({ id: uid(), shop: sid, code: $('n4').value.trim(), type: $('n5').value.trim(), price: parseNum($('n2').value), note: noteVal, img: imgVal });
  }
  closeM(); save();
}
function delPart(id) { if (confirm('Xóa phụ tùng này?')) { db.parts = db.parts.filter(x => x.id !== id); save(); } }

function priceForm(pid, xid) {
  const p = db.parts.find(z => z.id === pid) || { prices: [] };
  const x = (xid && p.prices.find(y => y.id === xid)) || {};
  const initNote = x.note || (xid ? (p.note || '') : '');
  tmpImg = x.img || (xid ? (p.img || '') : '');
  setTimeout(() => { drawShopBtns('g1', 'g1Btns'); drawTypeBtns('g7', 'g7Btns'); });
  modal(`<b>${xid ? 'Sửa' : 'Thêm'} giá ở nơi mua</b>
    <input id="g1" placeholder="Nơi mua * (chọn hoặc gõ tên mới)" value="${x.shop ? esc(shopName(x.shop)) : ''}" oninput="drawShopBtns('g1','g1Btns')">
    <div id="g1Btns" style="display:flex;flex-wrap:wrap;gap:5px;margin:2px 0"></div>
    ${imgPickerHtml()}
    <input id="g2" type="text" inputmode="numeric" placeholder="Giá (đồng) * VD: 100,000" value="${x.price ? fmtNum(x.price) : ''}" oninput="onMoneyInput(this)" onkeyup="onMoneyInput(this)">
    <input id="g6" placeholder="Mã sản phẩm (của nơi này)" value="${esc(x.code)}">
    <input id="g7" placeholder="Loại sản phẩm (chọn hoặc tự gõ)" value="${esc(x.type)}" oninput="drawTypeBtns('g7','g7Btns')">
    <div id="g7Btns" style="display:flex;flex-wrap:wrap;gap:5px;margin:2px 0"></div>
    <textarea id="g4" placeholder="Ghi chú">${esc(initNote)}</textarea>
    <div class="row"><button class="sec" onclick="closeM()">Hủy</button>
    <button onclick="savePrice('${pid}','${xid || ''}')">Lưu</button></div>`);
}
function savePrice(pid, xid) {
  const price = parseNum($('g2').value); if (!price) return alert('Nhập giá');
  const sid = getShopId($('g1').value); if (!sid) return alert('Nhập nơi mua');
  const p = db.parts.find(x => x.id === pid);
  let x = p.prices.find(y => y.id === xid);
  if (!x) { x = { id: uid() }; p.prices.push(x); }
  Object.assign(x, { shop: sid, code: $('g6').value.trim(), type: $('g7').value.trim(), price, note: $('g4').value.trim(), img: tmpImg });
  if (p.note) {
    p.prices.forEach(y => { if (y !== x && !y.note) y.note = p.note; });
    p.note = '';
  }
  if (p.img) {
    p.prices.forEach(y => { if (y !== x && !y.img) y.img = p.img; });
    p.img = '';
  }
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
if ('serviceWorker' in navigator) {
  if (window.AndroidBridge) {
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister()));
    if (window.caches) caches.keys().then(ks => ks.forEach(k => caches.delete(k)));
  } else {
    navigator.serviceWorker.register('sw.js');
  }
}
