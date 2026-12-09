// ===== XE =====
if (!db.vehicles) db.vehicles = [];
function carsTxt(p) {
  const names = (p.cars || []).map(id => (db.vehicles.find(v => v.id === id) || {}).name).filter(Boolean);
  const all = [...getCarList(p), ...names];
  const seen = new Set();
  const uniq = all.filter(c => { const k = carLabel(c).toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; });
  return uniq.length ? `<div style="margin:4px 0">${uniq.map(c => {
    if (typeof c === 'string') return `<span style="display:inline-block;background:#e3eefc;color:#1565c0;border-radius:14px;padding:5px 12px;margin:3px 2px;font-size:15px">🚗 ${esc(c)}</span>`;
    const parts = [
      c.brand ? `Hãng: <b>${esc(c.brand)}</b>` : '',
      c.model ? `Model: <b>${esc(c.model)}</b>` : '',
      c.year ? `Năm: <b>${esc(c.year)}</b>` : '',
      c.engine ? `Động cơ: <b>${esc(c.engine)}</b>` : ''
    ].filter(Boolean).join(' · ');
    return `<div style="background:#eef4fc;color:#1565c0;border-radius:10px;padding:8px 12px;margin:6px 0;font-size:15px;line-height:1.5">🚗 ${parts}</div>`;
  }).join('')}</div>` : '';
}

const carOpen = new Set(), carPartOpen = new Set();
let carNav = { brand: null, model: null, year: null, engine: null };

function normCar(c) {
  if (typeof c === 'string') return { brand: c, model: 'Chung', year: 'Chung', engine: 'Chung' };
  return {
    brand: (c.brand || '').trim() || 'Chưa rõ hãng',
    model: (c.model || '').trim() || 'Chưa rõ model',
    year: (c.year || '').trim() || 'Chưa rõ năm',
    engine: (c.engine || '').trim() || 'Chưa rõ động cơ'
  };
}
function partCarsNorm(p) {
  const names = (p.cars || []).map(id => (db.vehicles.find(v => v.id === id) || {}).name).filter(Boolean);
  return [...getCarList(p), ...names].map(normCar);
}
function pickCarStep(k, v) {
  carNav[k] = v;
  if (k === 'brand') { carNav.model = null; carNav.year = null; carNav.engine = null; }
  if (k === 'model') { carNav.year = null; carNav.engine = null; }
  if (k === 'year') { carNav.engine = null; }
  renderVehicles();
}
function resetCarStep(level) {
  if (level <= 0) carNav.brand = null;
  if (level <= 1) carNav.model = null;
  if (level <= 2) carNav.year = null;
  if (level <= 3) carNav.engine = null;
  renderVehicles();
}
function toggleCar(n) { carOpen.has(n) ? carOpen.delete(n) : carOpen.add(n); renderVehicles(); }
function toggleCarPart(k) { carPartOpen.has(k) ? carPartOpen.delete(k) : carPartOpen.add(k); renderVehicles(); }

function renderCarPartsBlock(parts, keyPrefix) {
  const total = parts.reduce((a, p) => a + (p.prices.length ? Math.min(...p.prices.map(x => x.price)) : 0), 0);
  const list = parts.map(p => {
    const n = p.prices.length, key = keyPrefix + '|' + p.id, po = carPartOpen.has(key);
    const min = n ? Math.min(...p.prices.map(x => x.price)) : 0;
    const avg = n ? Math.round(p.prices.reduce((a, x) => a + x.price, 0) / n) : 0;
    const best = n ? p.prices.find(x => x.price === min) : null;
    const rows = p.prices.slice().sort((a, b) => a.price - b.price).map(x => `
      <div style="border-top:1px solid #eee;padding:6px 0">
        <b style="color:#2e7d32">${money(x.price)}</b> ${x.price === min && n > 1 ? '⭐' : ''}
        · 🏪 ${esc(shopName(x.shop))}${x.code ? ` · 🔖 ${esc(x.code)}` : ''}${x.type ? ` · 🏷️ ${esc(x.type)}` : ''}
      </div>`).join('');
    return `<div class="card" style="margin:6px 0;padding:10px;background:#fafbfd" onclick="event.stopPropagation();toggleCarPart('${key.replace(/'/g, "\\'")}')">
      <div style="display:flex;gap:10px;align-items:center">
        ${p.img ? `<img src="${p.img}" style="width:56px;height:56px;object-fit:cover;border-radius:8px">` : ''}
        <div style="flex:1"><b>${esc(p.name)}</b>
        ${n ? `<div>TB: <b style="color:#2e7d32">${money(avg)}</b> <span class="small">· rẻ nhất ${money(min)} (${esc(shopName(best.shop))})</span></div>` : '<div class="small">Chưa có giá</div>'}</div>
        <span class="small">${n ? (po ? '▲' : '▼') : ''}</span>
      </div>
      ${po ? rows : ''}</div>`;
  }).join('') || '<div class="small">Chưa có phụ tùng</div>';
  return `${list}${parts.length ? `<div style="text-align:right;margin-top:6px">Tổng (giá rẻ nhất): <b style="color:#2e7d32">${money(total)}</b></div>` : ''}`;
}

function renderVehicles() {
  const q = ($('vq') ? $('vq').value : '').toLowerCase().trim();
  const y = ($('vy') ? $('vy').value : '').toLowerCase().trim();

  // Nếu đang gõ tìm kiếm -> hiện kết quả lọc nhanh luôn
  if (q || y) {
    const names = allCarNames().filter(name => {
      const low = name.toLowerCase();
      return (!q || q.split(/\s+/).every(w => low.includes(w))) && (!y || low.includes(y));
    });
    $('vehicleList').innerHTML = names.map(name => {
      const k = name.toLowerCase();
      const parts = db.parts.filter(p => getCarList(p).some(c => carLabel(c).toLowerCase() === k));
      const open = carOpen.has(name);
      return `<div class="card">
        <div onclick="toggleCar('${name.replace(/'/g, "\\'")}')" style="cursor:pointer;display:flex;gap:10px;align-items:center">
          <div style="font-size:28px">🚗</div>
          <div style="flex:1"><b style="font-size:17px">${esc(name)}</b>
          <div class="small">${parts.length} phụ tùng · ${open ? '▲ thu gọn' : '▼ bấm để xem giá'}</div></div>
        </div>
        ${open ? `<div style="margin-top:8px">${renderCarPartsBlock(parts, name)}</div>` : ''}
      </div>`;
    }).join('') || '<p class="small" style="text-align:center">Không tìm thấy xe phù hợp.</p>';
    return;
  }

  // Thu thập tất cả cặp (xe, phụ tùng)
  const entries = [];
  db.parts.forEach(p => partCarsNorm(p).forEach(c => entries.push({ p, c })));
  if (!entries.length) {
    $('vehicleList').innerHTML = '<p class="small" style="text-align:center">Chưa có xe. Hãy thêm "Xe sử dụng" trong phần Phụ tùng.</p>';
    return;
  }

  // Lọc theo cấp đang chọn
  let curEntries = entries;
  if (carNav.brand) curEntries = curEntries.filter(e => e.c.brand.toLowerCase() === carNav.brand.toLowerCase());
  if (carNav.model) curEntries = curEntries.filter(e => e.c.model.toLowerCase() === carNav.model.toLowerCase());
  if (carNav.year) curEntries = curEntries.filter(e => e.c.year.toLowerCase() === carNav.year.toLowerCase());
  if (carNav.engine) curEntries = curEntries.filter(e => e.c.engine.toLowerCase() === carNav.engine.toLowerCase());

  // Thanh điều hướng breadcrumb
  let navHtml = '';
  if (carNav.brand) {
    const crumbs = [`<span onclick="resetCarStep(0)" style="cursor:pointer;color:#1565c0"><b>Hãng xe</b></span>`];
    crumbs.push(`<span onclick="resetCarStep(1)" style="cursor:pointer;color:${carNav.model ? '#1565c0' : '#222'}"><b>${esc(carNav.brand)}</b></span>`);
    if (carNav.model) crumbs.push(`<span onclick="resetCarStep(2)" style="cursor:pointer;color:${carNav.year ? '#1565c0' : '#222'}"><b>${esc(carNav.model)}</b></span>`);
    if (carNav.year) crumbs.push(`<span onclick="resetCarStep(3)" style="cursor:pointer;color:${carNav.engine ? '#1565c0' : '#222'}"><b>${esc(carNav.year)}</b></span>`);
    if (carNav.engine) crumbs.push(`<b>${esc(carNav.engine)}</b>`);
    const backLvl = carNav.engine ? 3 : carNav.year ? 2 : carNav.model ? 1 : 0;
    navHtml = `<div class="card" style="padding:10px;display:flex;align-items:center;gap:8px">
      <button class="sec" style="width:auto;padding:6px 12px;margin:0" onclick="resetCarStep(${backLvl})">← Quay lại</button>
      <div class="small" style="flex:1">${crumbs.join(' › ')}</div>
    </div>`;
  }

  // Nếu đã chọn đủ 4 cấp -> hiện danh sách phụ tùng
  if (carNav.brand && carNav.model && carNav.year && carNav.engine) {
    const seen = new Set();
    const parts = curEntries.map(e => e.p).filter(p => !seen.has(p.id) && seen.add(p.id));
    const key = [carNav.brand, carNav.model, carNav.year, carNav.engine].join('|');
    $('vehicleList').innerHTML = `${navHtml}
      <div class="card">
        <b style="font-size:17px">🚗 ${esc(carNav.brand)} ${esc(carNav.model)} (${esc(carNav.year)} · ĐC: ${esc(carNav.engine)})</b>
        <div style="margin-top:8px">${renderCarPartsBlock(parts, key)}</div>
      </div>`;
    return;
  }

  // Chọn cấp hiện tại: brand -> model -> year -> engine
  const stepKey = !carNav.brand ? 'brand' : !carNav.model ? 'model' : !carNav.year ? 'year' : 'engine';
  const stepTitle = { brand: 'Chọn Hãng xe', model: 'Chọn Model', year: 'Chọn Năm sản xuất', engine: 'Chọn Động cơ' }[stepKey];
  const stepIcon = { brand: '🏭', model: '🚗', year: '📅', engine: '⚙️' }[stepKey];

  const groups = new Map();
  curEntries.forEach(e => {
    const val = e.c[stepKey];
    const lk = val.toLowerCase();
    if (!groups.has(lk)) groups.set(lk, { label: val, partIds: new Set() });
    groups.get(lk).partIds.add(e.p.id);
  });

  const cards = [...groups.values()].sort((a, b) => a.label.localeCompare(b.label)).map(g => `
    <div class="card" style="cursor:pointer;display:flex;align-items:center;gap:10px" onclick="pickCarStep('${stepKey}','${g.label.replace(/'/g, "\\'")}')">
      <div style="font-size:26px">${stepIcon}</div>
      <div style="flex:1"><b style="font-size:17px">${esc(g.label)}</b>
      <div class="small">${g.partIds.size} phụ tùng</div></div>
      <span style="color:#1565c0;font-weight:700">›</span>
    </div>`).join('');

  $('vehicleList').innerHTML = `${navHtml}<div class="small" style="margin:6px 4px"><b>${stepTitle}</b></div>${cards}`;
}

function vehicleForm() {}
function delVehicle(id) {
  if (confirm('Xóa xe này?')) {
    db.vehicles = db.vehicles.filter(x => x.id !== id);
    db.parts.forEach(p => p.cars = (p.cars || []).filter(c => c !== id)); save();
  }
}
const _render = render;
render = function () { _render(); renderVehicles(); };
$('vf').onchange = render;
if ($('vq')) $('vq').oninput = renderVehicles;
if ($('vy')) $('vy').oninput = renderVehicles;
