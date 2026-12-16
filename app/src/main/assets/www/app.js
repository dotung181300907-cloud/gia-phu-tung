let db = {};
try { db = JSON.parse(localStorage.getItem('pt_db') || '{}'); } catch { db = {}; }
let cur = 'parts';
let lastDbBytes = 0;

const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const jsEsc = s => esc(String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
const normPhone = s => String(s ?? '').replace(/\D/g, '');
function todayStr() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const SYS_RENAME = { 'thân vỏ': 'Phanh và Gầm', 'ắc quy': 'Thân vỏ động cơ', 'hệ thống thân xe': 'Hệ thống điện thân xe' };
const SYS_LIST = ['Động cơ', 'Hộp số', 'Phanh và Gầm', 'Thân vỏ động cơ', 'Điều hòa', 'Hệ thống điện thân xe'];

function migrateDb() {
  if (!db || typeof db !== 'object') db = {};
  if (!Array.isArray(db.parts)) db.parts = [];
  if (!Array.isArray(db.shops)) db.shops = [];
  if (!Array.isArray(db.bh)) db.bh = [];
  if (!Array.isArray(db.customers)) db.customers = [];

  const vehMap = new Map();
  if (Array.isArray(db.vehicles)) {
    db.vehicles.forEach(v => {
      if (v && v.id && v.name) vehMap.set(v.id, v.name);
      if (v && (v.warrantyEnd || v.warrantyNote)) {
        db.bh.unshift({
          id: uid(),
          car: v.name || '',
          plate: v.plate || '',
          items: [{ name: 'Bảo hành xe', qty: 1, price: '', start: '', end: v.warrantyEnd || '' }],
          note: v.warrantyNote || ''
        });
      }
    });
    delete db.vehicles;
  }

  db.parts.forEach(p => {
    if (!Array.isArray(p.prices)) p.prices = [];
    if (p.code) { p.prices.forEach(x => { if (!x.code) x.code = p.code; }); if (p.prices.length) delete p.code; }
    if (p.img && p.prices.length) { p.prices.forEach(x => { if (!x.img) x.img = p.img; }); delete p.img; }
    if (p.note && p.prices.length) { p.prices.forEach(x => { if (!x.note) x.note = p.note; }); delete p.note; }
    if (p.system && SYS_RENAME[p.system.trim().toLowerCase()]) p.system = SYS_RENAME[p.system.trim().toLowerCase()];

    if (!Array.isArray(p.carList)) {
      p.carList = (p.carText || '').split(',').map(s => s.trim()).filter(Boolean);
    }
    if (Array.isArray(p.cars) && p.cars.length) {
      p.cars.forEach(cid => { const n = vehMap.get(cid); if (n) p.carList.push(n); });
    }
    delete p.carText;
    delete p.cars;

    const hasObj = p.carList.some(c => typeof c === 'object');
    p.carList = p.carList.filter(c => typeof c === 'object' || (!hasObj && String(c).toLowerCase() !== 'k200'));
  });

  db.bh.forEach(b => {
    if (!Array.isArray(b.items)) {
      b.items = (b.item || b.price || b.start || b.end)
        ? [{ name: b.item || 'Sản phẩm', qty: 1, price: b.price || '', start: b.start || '', end: b.end || '' }]
        : [];
    }
    delete b.item; delete b.price; delete b.start; delete b.end;
    if (!Array.isArray(b.imgs)) b.imgs = b.img ? [b.img] : [];
    delete b.img;
    if (!Array.isArray(b.payImgs)) b.payImgs = b.payImg ? [b.payImg] : [];
    delete b.payImg;
  });
}
migrateDb();
try { lastDbBytes = (localStorage.getItem('pt_db') || '').length; } catch { lastDbBytes = 0; }

const openSet = new Set(), shopOpen = new Set();
let partMode = 'tree', pNav = { brand: null, model: null, year: null, sys: null, engine: null, gearbox: null };
var render;

function setPartMode(m) {
  partMode = m;
  $('pm-tree').classList.toggle('sec', m !== 'tree');
  $('pm-all').classList.toggle('sec', m !== 'all');
  render();
}
function pickPStep(k, v) {
  pNav[k] = v;
  if (k === 'brand') { pNav.model = null; pNav.year = null; pNav.sys = null; pNav.engine = null; pNav.gearbox = null; }
  if (k === 'model') { pNav.year = null; pNav.sys = null; pNav.engine = null; pNav.gearbox = null; }
  if (k === 'year') { pNav.sys = null; pNav.engine = null; pNav.gearbox = null; }
  if (k === 'sys') { pNav.engine = null; pNav.gearbox = null; }
  render();
}
function resetPStep(lvl) {
  if (lvl <= 0) pNav.brand = null;
  if (lvl <= 1) pNav.model = null;
  if (lvl <= 2) pNav.year = null;
  if (lvl <= 3) pNav.sys = null;
  if (lvl <= 4) { pNav.engine = null; pNav.gearbox = null; }
  render();
}
function toggle(id) { openSet.has(id) ? openSet.delete(id) : openSet.add(id); render(); }
function toggleShop(id) { shopOpen.has(id) ? shopOpen.delete(id) : shopOpen.add(id); render(); }
function openShop(id) { shopOpen.add(id); tab('shops'); }
function openPart(id) {
  openSet.add(id);
  partMode = 'all';
  $('pm-tree').classList.add('sec');
  $('pm-all').classList.remove('sec');
  tab('parts');
}

function renderStorageInfo() {
  const el = $('storageInfo'); if (!el) return;
  const mb = (lastDbBytes / (1024 * 1024)).toFixed(2);
  el.textContent = `💾 Bộ nhớ đã dùng: ~${mb} MB / 5 MB (${db.parts.length} phụ tùng · ${db.bh.length} hóa đơn)`;
}
var save = () => {
  try {
    const json = JSON.stringify(db);
    localStorage.setItem('pt_db', json);
    lastDbBytes = json.length;
  } catch {
    alert('⚠️ Bộ nhớ trên máy đã đầy! Hãy vào tab Khác -> Xuất file backup và xóa bớt ảnh cũ.');
  }
  render();
};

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
  const rows = isOpen ? p.prices.slice().sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0)).map(x => {
    const px = Number(x.price) || 0;
    return `
    <div class="card ${px === min ? 'best' : ''}" style="margin:6px 0;padding:8px">
      <span class="price">${money(x.price)}</span> ${px === min && n > 1 ? '⭐ rẻ nhất' : ''}<br>
      <span onclick="openShop('${x.shop}')" style="cursor:pointer;color:#1565c0">🏪 <b>${esc(shopName(x.shop))}</b></span>
      ${x.img ? `<img src="${x.img}" loading="lazy" onclick="viewPhoto(this.src)" style="width:100%;max-height:220px;object-fit:cover;border-radius:10px;margin:6px 0;cursor:pointer;display:block">` : ''}
      ${x.code ? `<div>🔖 Mã: <b>${esc(x.code)}</b></div>` : ''}
      ${x.type ? `<div>🏷️ Loại: <b>${esc(x.type)}</b></div>` : ''}
      ${x.note ? `<div>📝 Ghi chú: <span class="small" style="color:#444">${esc(x.note)}</span></div>` : ''}
      <div class="row"><button class="sec" style="padding:6px" onclick="priceForm('${p.id}','${x.id}')">✏️ Sửa</button>
      <button class="sec" style="padding:6px" onclick="delPrice('${p.id}','${x.id}')">Xóa giá</button></div>
    </div>`;
  }).join('') : '';
  return `<div class="card">
    <div onclick="toggle('${p.id}')" style="cursor:pointer">
      <b style="font-size:17px">${esc(p.name)}</b>
      ${p.system ? `<div class="small">⚙️ Hệ thống: <b>${esc(p.system)}</b></div>` : ''}
      ${carsTxt(p)}
      ${n ? `<div>Giá thấp nhất: <span class="price">${money(min)}</span></div><div class="small">${n} nơi bán · ${isOpen ? '▲ thu gọn' : '▼ bấm để xem các nơi mua'}</div>` : '<div class="small">Chưa có giá</div>'}
    </div>
    ${isOpen ? `${rows}${!n && p.img ? `<img src="${p.img}" loading="lazy" onclick="viewPhoto(this.src)" style="width:100%;max-height:220px;object-fit:cover;border-radius:10px;margin:6px 0;cursor:pointer;display:block">` : ''}${!n && p.note ? `<div class="small" style="margin:4px 0">📝 Ghi chú: ${esc(p.note)}</div>` : ''}
    <div class="row"><button onclick="priceForm('${p.id}')">＋ Thêm giá</button>
    <button class="sec" onclick="partForm('${p.id}')">Sửa</button>
    <button class="del" onclick="delPart('${p.id}')">Xóa</button></div>` : ''}</div>`;
}

function renderPartsTree() {
  if (!db.parts.length) {
    $('partList').innerHTML = '<p class="small" style="text-align:center">Chưa có phụ tùng. Bấm ＋ Thêm.</p>';
    return;
  }
  const entries = [];
  db.parts.forEach(p => {
    const cs = partCarsNorm(p);
    if (!cs.length) entries.push({ p, brand: 'Chưa phân loại xe', model: 'Chung', year: 'Chưa rõ năm', engine: 'Chưa rõ động cơ', gearbox: 'Chưa rõ hộp số', sys: p.system || 'Khác' });
    else cs.forEach(c => entries.push({ p, ...c, sys: p.system || 'Khác' }));
  });

  let curE = entries;
  if (pNav.brand) curE = curE.filter(e => e.brand.toLowerCase() === pNav.brand.toLowerCase());
  if (pNav.model) curE = curE.filter(e => e.model.toLowerCase() === pNav.model.toLowerCase());
  if (pNav.year) curE = curE.filter(e => e.year.toLowerCase() === pNav.year.toLowerCase());
  if (pNav.sys) curE = curE.filter(e => e.sys.toLowerCase() === pNav.sys.toLowerCase());
  if (pNav.engine) curE = curE.filter(e => e.engine.toLowerCase() === pNav.engine.toLowerCase());
  if (pNav.gearbox) curE = curE.filter(e => e.gearbox.toLowerCase() === pNav.gearbox.toLowerCase());

  const needEngine = pNav.sys && pNav.sys.toLowerCase() === 'động cơ';
  const needGearbox = pNav.sys && pNav.sys.toLowerCase() === 'hộp số';

  let navHtml = '';
  if (pNav.brand) {
    const crumbs = [`<span onclick="resetPStep(0)" style="cursor:pointer;color:#1565c0"><b>Hãng xe</b></span>`,
      `<span onclick="resetPStep(1)" style="cursor:pointer;color:${pNav.model ? '#1565c0' : '#222'}"><b>${esc(pNav.brand)}</b></span>`];
    if (pNav.model) crumbs.push(`<span onclick="resetPStep(2)" style="cursor:pointer;color:${pNav.year ? '#1565c0' : '#222'}"><b>${esc(pNav.model)}</b></span>`);
    if (pNav.year) crumbs.push(`<span onclick="resetPStep(3)" style="cursor:pointer;color:${pNav.sys ? '#1565c0' : '#222'}"><b>${esc(pNav.year)}</b></span>`);
    if (pNav.sys) crumbs.push(`<span onclick="resetPStep(4)" style="cursor:pointer;color:${(pNav.engine || pNav.gearbox) ? '#1565c0' : '#222'}"><b>${esc(pNav.sys)}</b></span>`);
    if (pNav.engine) crumbs.push(`<b>${esc(pNav.engine)}</b>`);
    if (pNav.gearbox) crumbs.push(`<b>${esc(pNav.gearbox)}</b>`);
    const backLvl = (pNav.engine || pNav.gearbox) ? 4 : pNav.sys ? 3 : pNav.year ? 2 : pNav.model ? 1 : 0;
    navHtml = `<div class="card" style="padding:10px;display:flex;align-items:center;gap:8px">
      <button class="sec" style="width:auto;padding:6px 12px;margin:0" onclick="resetPStep(${backLvl})">← Quay lại</button>
      <div class="small" style="flex:1">${crumbs.join(' › ')}</div>
    </div>`;
  }

  if (pNav.brand && pNav.model && pNav.year && pNav.sys && (!needEngine || pNav.engine || !curE.length) && (!needGearbox || pNav.gearbox)) {
    const seen = new Set();
    const parts = curE.map(e => e.p).filter(p => !seen.has(p.id) && seen.add(p.id));
    $('partList').innerHTML = navHtml + (parts.map(renderPartCard).join('') || '<p class="small" style="text-align:center">Chưa có phụ tùng trong mục này. Bấm ＋ Thêm.</p>');
    return;
  }

  const stepKey = !pNav.brand ? 'brand' : !pNav.model ? 'model' : !pNav.year ? 'year' : !pNav.sys ? 'sys' : needGearbox ? 'gearbox' : 'engine';
  const groups = new Map();
  if (stepKey === 'sys') SYS_LIST.forEach(s => groups.set(s.toLowerCase(), { label: s, ids: new Set() }));
  if (stepKey === 'gearbox') ['MT', 'AT'].forEach(g => groups.set(g.toLowerCase(), { label: g, ids: new Set() }));
  curE.forEach(e => {
    const v = e[stepKey], lk = v.toLowerCase();
    if (!groups.has(lk)) groups.set(lk, { label: v, ids: new Set() });
    groups.get(lk).ids.add(e.p.id);
  });

  const icons = { 'động cơ': '⚙️', 'hộp số': '🔧', 'phanh và gầm': '🛠️', 'thân vỏ động cơ': '🚘', 'điều hòa': '❄️', 'hệ thống điện thân xe': '⚡' };
  const title = { brand: 'Chọn Hãng xe', model: 'Chọn Model', year: 'Chọn Năm sản xuất', sys: 'Chọn Hệ thống / Nhóm phụ tùng', engine: 'Chọn Mã động cơ', gearbox: 'Chọn Loại hộp số (MT / AT)' }[stepKey];
  const stepIco = { brand: '🏭', model: '🚗', year: '📅', engine: '🔩', gearbox: '⚙️' };
  const listGroups = [...groups.values()];
  if (stepKey === 'year') listGroups.sort((a, b) => b.label.localeCompare(a.label, undefined, { numeric: true }));
  const cards = listGroups.map(g => {
    const ico = stepIco[stepKey] || icons[g.label.toLowerCase()] || '📦';
    return `<div class="card" style="cursor:pointer;display:flex;align-items:center;gap:10px" onclick="pickPStep('${stepKey}','${jsEsc(g.label)}')">
      <div style="font-size:26px">${ico}</div>
      <div style="flex:1"><b style="font-size:17px">${esc(g.label)}</b>
      <div class="small">${g.ids.size} phụ tùng</div></div>
      <span style="color:#1565c0;font-weight:700">›</span>
    </div>`;
  }).join('');
  $('partList').innerHTML = `${navHtml}<div class="small" style="margin:6px 4px"><b>${title}</b></div>${cards}`;
}

function renderShops() {
  const byShop = new Map();
  db.parts.forEach(p => {
    const min = p.prices.length ? Math.min(...p.prices.map(x => Number(x.price) || 0)) : 0;
    p.prices.forEach(x => {
      if (!byShop.has(x.shop)) byShop.set(x.shop, { partIds: new Set(), rows: [] });
      const entry = byShop.get(x.shop);
      entry.partIds.add(p.id);
      entry.rows.push({ p, x, min });
    });
  });

  $('shopList').innerHTML = db.shops.map(s => {
    const open = shopOpen.has(s.id);
    const info = byShop.get(s.id) || { partIds: new Set(), rows: [] };
    const rowsHtml = open ? (info.rows.slice().sort((a, b) => (Number(a.x.price) || 0) - (Number(b.x.price) || 0)).map(({ p, x, min }) => {
      const px = Number(x.price) || 0;
      return `<div class="card ${px === min && p.prices.length > 1 ? 'best' : ''}" style="margin:6px 0;padding:10px;background:#fafbfd;cursor:pointer" onclick="openPart('${p.id}')">
        <div style="display:flex;gap:10px;align-items:center">
          ${x.img ? `<img src="${x.img}" loading="lazy" style="width:56px;height:56px;object-fit:cover;border-radius:8px">` : ''}
          <div style="flex:1">
            <b>${esc(p.name)}</b>
            ${carsTxt(p)}
            <div><b style="color:#2e7d32">${money(x.price)}</b> ${px === min && p.prices.length > 1 ? '⭐ rẻ nhất' : ''}</div>
            ${x.code ? `<div class="small">🔖 Mã: <b>${esc(x.code)}</b></div>` : ''}
            ${x.type ? `<div class="small">🏷️ Loại: <b>${esc(x.type)}</b></div>` : ''}
            ${x.note ? `<div class="small">📝 Ghi chú: ${esc(x.note)}</div>` : ''}
          </div>
          <button class="sec" style="width:auto;padding:8px 10px" onclick="event.stopPropagation();priceForm('${p.id}','${x.id}')">✏️</button>
        </div>
      </div>`;
    }).join('') || '<div class="small">Chưa có phụ tùng nào ở nơi này</div>') : '';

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
        <div class="small">${info.partIds.size} phụ tùng · ${open ? '▲ thu gọn' : '▼ bấm để xem phụ tùng & giá'}</div>
      </div>
      ${open ? `<div style="margin-top:8px">${rowsHtml}</div>
      <div class="row"><button class="sec" onclick="shopForm('${s.id}')">Sửa</button>
      <button class="del" onclick="delShop('${s.id}')">Xóa</button></div>` : ''}</div>`;
  }).join('') || '<p class="small" style="text-align:center">Chưa có nơi mua. Bấm ＋ Thêm.</p>';
}

function render() {
  if (cur === 'parts') {
    if (partMode === 'tree') renderPartsTree();
    else $('partList').innerHTML = db.parts.map(renderPartCard).join('') || '<p class="small" style="text-align:center">Chưa có phụ tùng. Bấm ＋ Thêm.</p>';
  } else if (cur === 'shops') {
    renderShops();
  } else if (cur === 'more') {
    renderStorageInfo();
  }
}

function modal(html) { $('form').innerHTML = html; $('modal').classList.remove('hide'); }
function closeM() { $('modal').classList.add('hide'); }
function openForm() { cur === 'shops' ? shopForm() : cur === 'bh' ? bhForm() : cur === 'kh' ? khForm() : partForm(); }

let tmpImg = '';
function compressImg(file, cb, quality) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    const k = Math.min(1, 600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    cb(c.toDataURL('image/jpeg', quality ?? 0.58));
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}
function pickImg(e) {
  const file = e.target.files && e.target.files[0]; if (!file) return;
  compressImg(file, dataUrl => {
    tmpImg = dataUrl;
    if ($('prev')) { $('prev').src = tmpImg; $('prev').classList.remove('hide'); }
    if ($('btnDelImg')) $('btnDelImg').classList.remove('hide');
  }, 0.58);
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
    return `<button type="button" class="${on ? '' : 'sec'}" style="width:auto;padding:5px 11px;margin:0;font-size:12px;border-radius:16px" onclick="pickSuggest('${inputId}','${jsEsc(v)}','${fnName || ''}')">${esc(v)}</button>`;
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
function carLabel(c) {
  if (typeof c === 'string') return c;
  const main = [c.brand, c.model].filter(Boolean).join(' ');
  const sub = [c.year, c.engine ? 'ĐC: ' + c.engine : '', c.gearbox ? 'HS: ' + c.gearbox : ''].filter(Boolean).join(' · ');
  return main + (sub ? (main ? ' (' + sub + ')' : sub) : '');
}
const YEAR_NUMS = (() => { let o = ''; for (let y = 2028; y >= 1990; y--) o += `<option value="${y}">${y}</option>`; return o; })();
const yearOpts = label => `<option value="">${label}</option>` + YEAR_NUMS;
function setSelVal(el, v) {
  if (!el) return;
  if (v && ![...el.options].some(o => o.value === v)) el.add(new Option(v, v));
  el.value = v || '';
}
function curSysMode() {
  const v = ($('f_sys') ? $('f_sys').value : '').trim().toLowerCase();
  return v === 'động cơ' ? 'engine' : v === 'hộp số' ? 'gearbox' : 'other';
}
function pickGearbox(val) {
  if ($('f5g')) $('f5g').value = val || '';
  if ($('btnGbMT')) $('btnGbMT').classList.toggle('sec', val !== 'MT');
  if ($('btnGbAT')) $('btnGbAT').classList.toggle('sec', val !== 'AT');
}
function updateCarExtraUI() {
  const m = curSysMode();
  if ($('f5dWrap')) $('f5dWrap').classList.toggle('hide', m !== 'engine');
  if ($('f5gWrap')) $('f5gWrap').classList.toggle('hide', m !== 'gearbox');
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
    <div id="f5dWrap" class="hide">
      <input id="f5d" placeholder="Mã động cơ * (VD: D4CB)" onkeydown="${ent}">
    </div>
    <div id="f5gWrap" class="hide" style="margin:4px 0">
      <div class="small" style="margin-bottom:4px">Loại hộp số *:</div>
      <div class="row" style="margin:0">
        <button type="button" id="btnGbMT" class="sec" onclick="pickGearbox('MT')">⚙️ MT (Số sàn)</button>
        <button type="button" id="btnGbAT" class="sec" onclick="pickGearbox('AT')">⚙️ AT (Số tự động)</button>
      </div>
      <input type="hidden" id="f5g" value="">
    </div>
    <button id="btnAddCar" class="sec" style="margin-top:4px" onclick="addCar()">＋ Thêm xe</button>
  </div>`;
}
function resetCarInputs() {
  $('f5a').value = ''; $('f5b').value = ''; $('f5c1').value = ''; $('f5c2').value = ''; $('f5d').value = '';
  pickGearbox('');
}
function editCarChip(i) {
  const c = tmpCars[i]; if (!c) return;
  editCarIdx = i;
  const obj = typeof c === 'string' ? { brand: c } : c;
  $('f5a').value = obj.brand || '';
  $('f5b').value = obj.model || '';
  const ys = (obj.year || '').split(/\s*-\s*/).map(s => s.trim()).filter(Boolean);
  setSelVal($('f5c1'), ys[0] || '');
  setSelVal($('f5c2'), ys[1] || '');
  $('f5d').value = obj.engine || '';
  pickGearbox(obj.gearbox || '');
  updateCarExtraUI();
  drawChips(); $('f5a').focus();
}
function delCarChip(i) {
  tmpCars.splice(i, 1);
  if (editCarIdx === i) { editCarIdx = -1; resetCarInputs(); }
  else if (editCarIdx > i) editCarIdx--;
  drawChips();
}
function drawChips() {
  const el = $('carChips'); if (!el) return;
  el.innerHTML = tmpCars.map((c, i) => `<span onclick="editCarChip(${i})" style="display:inline-block;background:${i === editCarIdx ? '#ef6c00' : '#1565c0'};color:#fff;border-radius:20px;padding:6px 12px;margin:3px;font-size:13px;cursor:pointer">🚗 ${esc(carLabel(c))} <b style="cursor:pointer;margin-left:6px" onclick="event.stopPropagation();delCarChip(${i})">✕</b></span>`).join('')
    || '<span class="small">Chưa có xe nào</span>';
  if ($('btnAddCar')) $('btnAddCar').textContent = editCarIdx >= 0 ? '💾 Lưu sửa xe' : '＋ Thêm xe';
}
function addCar() {
  const mode = curSysMode();
  const brand = $('f5a').value.trim(), model = $('f5b').value.trim();
  const engine = mode === 'engine' ? $('f5d').value.trim() : '';
  const gearbox = mode === 'gearbox' ? ($('f5g') ? $('f5g').value.trim() : '') : '';
  const y1 = $('f5c1').value.trim(), y2 = $('f5c2').value.trim();
  const year = (y1 && y2 && y1 !== y2) ? (Number(y1) <= Number(y2) ? `${y1} - ${y2}` : `${y2} - ${y1}`) : (y1 || y2 || '');
  if (!brand && !model && !year && !engine && !gearbox) return true;
  if (mode === 'engine' && !engine) { alert('Khi chọn Động cơ, vui lòng nhập Mã động cơ'); $('f5d').focus(); return false; }
  if (mode === 'gearbox' && !gearbox) { alert('Khi chọn Hộp số, vui lòng chọn MT hoặc AT'); return false; }
  const obj = { brand, model, year };
  if (engine) obj.engine = engine;
  if (gearbox) obj.gearbox = gearbox;
  if (editCarIdx >= 0) {
    tmpCars[editCarIdx] = obj;
    editCarIdx = -1;
  } else {
    const lbl = carLabel(obj).toLowerCase();
    if (!tmpCars.some(c => carLabel(c).toLowerCase() === lbl)) tmpCars.push(obj);
  }
  resetCarInputs();
  drawChips(); $('f5a').focus();
  return true;
}
function drawSysBtns() {
  const el = $('sysBtns'); if (!el) return;
  const curVal = ($('f_sys') ? $('f_sys').value.trim().toLowerCase() : '');
  const s = new Set(SYS_LIST);
  db.parts.forEach(p => { if (p.system) s.add(p.system); });
  el.innerHTML = [...s].map(x => {
    const on = x.toLowerCase() === curVal;
    return `<button type="button" class="${on ? '' : 'sec'}" style="width:auto;padding:6px 12px;margin:0;font-size:13px;border-radius:16px" onclick="pickSys('${jsEsc(x)}')">${esc(x)}</button>`;
  }).join('');
  updateCarExtraUI();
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
  tmpCars = (p.carList || []).slice();
  const defSys = !id && partMode === 'tree' && pNav.sys && pNav.sys !== 'Khác' ? pNav.sys : '';
  let preFillCar = null;
  if (!id && !tmpCars.length && partMode === 'tree' && pNav.brand && pNav.brand !== 'Chưa phân loại xe') {
    const sysLow = defSys.toLowerCase();
    const navBrand = pNav.brand !== 'Chưa rõ hãng' ? pNav.brand : '';
    const navModel = pNav.model && pNav.model !== 'Chưa rõ model' && pNav.model !== 'Chung' ? pNav.model : '';
    const navYear = pNav.year && pNav.year !== 'Chưa rõ năm' ? pNav.year : '';
    const navEngine = sysLow === 'động cơ' && pNav.engine && pNav.engine !== 'Chưa rõ động cơ' ? pNav.engine : '';
    const navGearbox = sysLow === 'hộp số' && pNav.gearbox && pNav.gearbox !== 'Chưa rõ hộp số' ? pNav.gearbox : '';
    if ((sysLow === 'động cơ' && !navEngine) || (sysLow === 'hộp số' && !navGearbox)) {
      preFillCar = { brand: navBrand, model: navModel, year: navYear };
    } else {
      const c = { brand: navBrand, model: navModel, year: navYear };
      if (navEngine) c.engine = navEngine;
      if (navGearbox) c.gearbox = navGearbox;
      tmpCars.push(c);
    }
  }
  setTimeout(() => {
    drawChips();
    drawSysBtns();
    if (preFillCar) {
      if ($('f5a')) $('f5a').value = preFillCar.brand;
      if ($('f5b')) $('f5b').value = preFillCar.model;
      setSelVal($('f5c1'), preFillCar.year);
    }
    updateCarExtraUI();
    if (!id) { drawShopBtns('n1', 'n1Btns'); drawTypeBtns('n5', 'n5Btns'); }
  });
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
  if (addCar() === false) return;
  const mode = curSysMode();
  if (mode === 'engine' && tmpCars.some(c => typeof c === 'object' && !(c.engine || '').trim())) {
    return alert('Hệ thống Động cơ yêu cầu nhập Mã động cơ (bấm vào thẻ xe màu xanh để sửa)');
  }
  if (mode === 'gearbox' && tmpCars.some(c => typeof c === 'object' && !(c.gearbox || '').trim())) {
    return alert('Hệ thống Hộp số yêu cầu chọn MT hoặc AT (bấm vào thẻ xe màu xanh để sửa)');
  }
  let p = db.parts.find(x => x.id === id);
  if (!p) { p = { id: uid(), prices: [] }; db.parts.unshift(p); }
  const noteVal = $('f3') ? $('f3').value.trim() : (p.note || '');
  const imgVal = $('f4') ? tmpImg : (p.img || '');
  const hasNewPrice = !id && $('n1') && parseNum($('n2').value) && $('n1').value.trim();
  p.name = name;
  p.system = $('f_sys').value.trim();
  p.carList = tmpCars.slice();
  if (hasNewPrice || !noteVal) delete p.note; else p.note = noteVal;
  if (hasNewPrice || !imgVal) delete p.img; else p.img = imgVal;
  if (hasNewPrice) {
    const sid = getShopId($('n1').value);
    if (sid) {
      const pr = { id: uid(), shop: sid, price: parseNum($('n2').value) };
      const code = $('n4').value.trim(), type = $('n5').value.trim();
      if (code) pr.code = code;
      if (type) pr.type = type;
      if (noteVal) pr.note = noteVal;
      if (imgVal) pr.img = imgVal;
      p.prices.push(pr);
    }
  }
  closeM(); save();
}
function delPart(id) {
  if (confirm('Xóa phụ tùng này?')) {
    db.parts = db.parts.filter(x => x.id !== id);
    openSet.delete(id);
    save();
  }
}

function priceForm(pid, xid) {
  const p = db.parts.find(z => z.id === pid) || { prices: [] };
  const x = (xid && p.prices.find(y => y.id === xid)) || {};
  const initNote = x.note || (!xid && !p.prices.length ? (p.note || '') : '');
  tmpImg = x.img || (!xid && !p.prices.length ? (p.img || '') : '');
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
  const p = db.parts.find(z => z.id === pid);
  let x = p.prices.find(y => y.id === xid);
  if (!x) { x = { id: uid() }; p.prices.push(x); }
  x.shop = sid;
  x.price = price;
  const code = $('g6').value.trim(), type = $('g7').value.trim(), note = $('g4').value.trim();
  if (code) x.code = code; else delete x.code;
  if (type) x.type = type; else delete x.type;
  if (note) x.note = note; else delete x.note;
  if (tmpImg) x.img = tmpImg; else delete x.img;
  delete p.note;
  delete p.img;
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
    shopOpen.delete(id);
    db.parts.forEach(p => p.prices = p.prices.filter(x => x.shop !== id));
    save();
  }
}

function download(name, text, type) {
  if (window.AndroidBridge) { AndroidBridge.saveFile(name, type, text); return; }
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([text], { type }));
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportData() { download('phutung-backup.json', JSON.stringify(db), 'application/json'); }
function exportCSV() {
  let c = '\uFEFFPhụ tùng,Hệ thống,Xe sử dụng,Mã,Loại,Nơi mua,Giá,Ghi chú\n';
  db.parts.forEach(p => {
    const carsStr = (p.carList || []).map(carLabel).join('; ');
    p.prices.forEach(x => c += [p.name, p.system, carsStr, x.code, x.type, shopName(x.shop), x.price, x.note].map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(',') + '\n');
  });
  download('phutung.csv', c, 'text/csv');
}
function importData(e) {
  const file = e.target.files && e.target.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = () => { try { const d = JSON.parse(r.result); if (!d.parts || !d.shops) throw 0; db = d; migrateDb(); save(); alert('Đã nhập xong'); } catch { alert('File không hợp lệ'); } };
  r.readAsText(file);
  e.target.value = '';
}
if ('serviceWorker' in navigator) {
  if (window.AndroidBridge) {
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister()));
    if (window.caches) caches.keys().then(ks => ks.forEach(k => caches.delete(k)));
  } else {
    navigator.serviceWorker.register('sw.js');
  }
}
