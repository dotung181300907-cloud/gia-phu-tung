// ===== BẢO HÀNH =====
if (!db.bh) db.bh = [];
(db.vehicles || []).forEach(v => {
  if (v.warrantyEnd || v.warrantyNote) {
    db.bh.unshift({ id: uid(), car: v.name, plate: v.plate || '', items: [{ name: 'Bảo hành xe', qty: 1, price: '', start: '', end: v.warrantyEnd || '' }], note: v.warrantyNote || '' });
    delete v.warrantyEnd; delete v.warrantyNote;
  }
});

let tmpBhMap = {}, bhEditing = false;
const bhOpen = new Set();
function toggleBH(id) { bhOpen.has(id) ? bhOpen.delete(id) : bhOpen.add(id); renderBH(); }
function nowStr() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}
function getBhItems(b) {
  if (b.items) return b.items;
  if (b.item || b.price || b.start || b.end) return [{ name: b.item || 'Sản phẩm', qty: 1, price: b.price || '', start: b.start || '', end: b.end || '' }];
  return [];
}

function renderBH() {
  const q = ($('bq') ? $('bq').value : '').replace(/\D/g, '');
  const today = new Date().toISOString().slice(0, 10);
  const list = db.bh.filter(b => !q || (b.phone || '').replace(/\D/g, '').includes(q));
  $('bhList').innerHTML = list.map(b => {
    const items = getBhItems(b);
    const total = items.reduce((s, it) => s + Number(it.price || 0) * Number(it.qty || 1), 0);
    const isOpen = bhOpen.has(b.id);
    const itemsHtml = items.map((it, idx) => {
      const st = !it.end ? '' : (it.end >= today
        ? `<span style="color:#2e7d32;font-weight:700">🛡️ Còn BH đến ${it.end}</span>`
        : `<span style="color:#c62828;font-weight:700">⚠️ Hết BH (${it.end})</span>`);
      const qtyTxt = it.qty && Number(it.qty) > 1 ? ` × ${it.qty}` : '';
      return `<div style="background:#fafbfd;border:1px solid #e3e8ef;border-radius:8px;padding:8px;margin:4px 0">
        <div><b>${idx + 1}. 🔧 ${esc(it.name)}${qtyTxt}</b>${it.price ? ` · <b style="color:#2e7d32">${money(it.price)}</b>` : ''}</div>
        ${it.start ? `<div class="small">Bắt đầu: ${it.start}</div>` : ''}
        ${st ? `<div class="small">${st}</div>` : ''}
      </div>`;
    }).join('');
    const title = [b.plate, b.car].filter(Boolean).join(' · ') || 'Hóa đơn';
    return `<div class="card">
      <div onclick="toggleBH('${b.id}')" style="cursor:pointer">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <b style="font-size:17px">🚗 ${esc(title)}</b>
          ${b.createdAt ? `<span class="small">🕒 ${esc(b.createdAt)}</span>` : ''}
        </div>
        ${b.customer ? `<div>👤 Khách: <b>${esc(b.customer)}</b></div>` : ''}
        ${b.phone ? `<div onclick="event.stopPropagation()">📞 <a href="tel:${esc(b.phone)}">${esc(b.phone)}</a></div>` : ''}
        ${b.km !== undefined && b.km !== '' ? `<div>🛣️ KM: <b>${Number(b.km).toLocaleString('vi-VN')} km</b></div>` : ''}
        ${total > 0 ? `<div>Tổng tiền: <span class="price">${money(total)}</span></div>` : ''}
        <div class="small">${items.length} sản phẩm · ${isOpen ? '▲ thu gọn' : '▼ bấm để xem chi tiết'}</div>
      </div>
      ${isOpen ? `<div style="margin-top:8px">
        ${b.img ? `<img src="${b.img}" style="width:100%;max-height:220px;object-fit:cover;border-radius:10px;margin-bottom:6px">` : ''}
        ${itemsHtml}
        ${b.note ? `<div class="small">${esc(b.note)}</div>` : ''}
        <div class="row"><button class="sec" onclick="bhForm('${b.id}')">Sửa</button>
        <button class="del" onclick="delBH('${b.id}')">Xóa</button></div>
      </div>` : ''}</div>`;
  }).join('') || '<p class="small" style="text-align:center">Chưa có hóa đơn. Bấm ＋ Thêm.</p>';
}

function toggleBhPart(pid, checked) {
  const today = new Date().toISOString().slice(0, 10);
  if (checked) {
    const p = db.parts.find(x => x.id === pid);
    const defPrice = p && p.prices.length ? Math.min(...p.prices.map(x => x.price)) : '';
    tmpBhMap[pid] = { partId: pid, name: p ? p.name : '', qty: 1, price: defPrice, start: today, end: '' };
  } else {
    delete tmpBhMap[pid];
  }
  drawBhPicker();
}

function bhAllCars() {
  const arr = [];
  db.parts.forEach(p => partCarsNorm(p).forEach(c => arr.push(c)));
  return arr;
}
const bhUniq = arr => [...new Set(arr)].sort();
const bhBrands = () => bhUniq(bhAllCars().map(c => c.brand));
const bhModels = b => b ? bhUniq(bhAllCars().filter(c => c.brand === b).map(c => c.model)) : [];
const bhYears = (b, m) => (b && m) ? bhUniq(bhAllCars().filter(c => c.brand === b && c.model === m).map(c => c.year)) : [];
const bhEngines = (b, m, y) => (b && m && y) ? bhUniq(bhAllCars().filter(c => c.brand === b && c.model === m && c.year === y).map(c => c.engine)) : [];
const bhOpts = (arr, label, sel) => `<option value="">-- Chọn ${label} --</option>` + arr.map(v => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');

function onBhBrand() {
  const b = $('bh_brand').value;
  $('bh_model').innerHTML = bhOpts(bhModels(b), 'Model', '');
  $('bh_year').innerHTML = bhOpts([], 'Năm SX', '');
  $('bh_engine').innerHTML = bhOpts([], 'Động cơ', '');
  drawBhPicker();
}
function onBhModel() {
  const b = $('bh_brand').value, m = $('bh_model').value;
  $('bh_year').innerHTML = bhOpts(bhYears(b, m), 'Năm SX', '');
  $('bh_engine').innerHTML = bhOpts([], 'Động cơ', '');
  drawBhPicker();
}
function onBhYear() {
  const b = $('bh_brand').value, m = $('bh_model').value, y = $('bh_year').value;
  $('bh_engine').innerHTML = bhOpts(bhEngines(b, m, y), 'Động cơ', '');
  drawBhPicker();
}
function drawBhPicker() {
  const el = $('bhPicker'); if (!el) return;
  const brand = $('bh_brand') ? $('bh_brand').value : '';
  const model = $('bh_model') ? $('bh_model').value : '';
  const year = $('bh_year') ? $('bh_year').value : '';
  const engine = $('bh_engine') ? $('bh_engine').value : '';
  if (!bhEditing && (!brand || !model)) {
    el.innerHTML = '<div class="small" style="color:#666;padding:6px 0">⚠️ Vui lòng chọn <b>Hãng xe</b> và <b>Model</b> ở trên trước khi chọn phụ tùng.</div>';
    return;
  }
  const q = ($('bi_q') ? $('bi_q').value : '').toLowerCase();
  const entries = [], seen = new Set();
  Object.entries(tmpBhMap).forEach(([k, it]) => {
    if ((it.name || '').toLowerCase().includes(q)) {
      entries.push({ key: k, name: it.name });
      seen.add(k);
    }
  });
  db.parts.forEach(p => {
    if (seen.has(p.id)) return;
    if (!p.name.toLowerCase().includes(q)) return;
    if (brand || model || year || engine) {
      const ok = partCarsNorm(p).some(c =>
        (!brand || c.brand === brand) &&
        (!model || c.model === model) &&
        (!year || c.year === year) &&
        (!engine || c.engine === engine));
      if (!ok) return;
    }
    entries.push({ key: p.id, name: p.name });
  });
  el.innerHTML = entries.map(e => {
    const kEsc = e.key.replace(/'/g, "\\'");
    const it = tmpBhMap[e.key];
    const on = !!it;
    return `<div style="background:#fff;border:1px solid ${on ? '#1565c0' : '#ddd'};border-radius:8px;padding:8px;margin:5px 0">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
        <input type="checkbox" style="width:20px;height:20px;margin:0" ${on ? 'checked' : ''} onchange="toggleBhPart('${kEsc}',this.checked)">
        <b style="flex:1">${esc(e.name)}</b>
      </label>
      ${on ? `<div style="margin-top:6px;padding-top:6px;border-top:1px solid #eee">
        <div class="row">
          <div style="flex:0 0 85px"><div class="small">Số lượng</div><input type="number" min="1" inputmode="numeric" value="${it.qty ?? 1}" oninput="tmpBhMap['${kEsc}'].qty=Number(this.value||1)"></div>
          <div><div class="small">Giá (đồng)</div><input type="text" inputmode="numeric" placeholder="Giá (VD: 100,000)" value="${it.price ? fmtNum(it.price) : ''}" oninput="onMoneyInput(this);tmpBhMap['${kEsc}'].price=parseNum(this.value)||''" onkeyup="onMoneyInput(this);tmpBhMap['${kEsc}'].price=parseNum(this.value)||''"></div>
        </div>
        <div class="row">
          <div><div class="small">Ngày bắt đầu</div><input type="date" value="${it.start || ''}" onchange="tmpBhMap['${kEsc}'].start=this.value"></div>
          <div><div class="small">Hạn bảo hành</div><input type="date" value="${it.end || ''}" onchange="tmpBhMap['${kEsc}'].end=this.value"></div>
        </div>
      </div>` : ''}
    </div>`;
  }).join('') || '<div class="small">Không có phụ tùng phù hợp.</div>';
}

function drawBhCustBtns() {
  const el = $('bhCustBtns'), inp = $('b2'); if (!el || !inp) return;
  const q = inp.value.trim().toLowerCase();
  const custs = typeof allCustomersMerged === 'function' ? allCustomersMerged() : [];
  const list = (q ? custs.filter(c => (c.name || '').toLowerCase().includes(q)) : custs).slice(0, 8);
  el.innerHTML = list.map(c => {
    const on = (c.name || '').toLowerCase() === q && q !== '';
    return `<button type="button" class="${on ? '' : 'sec'}" style="width:auto;padding:5px 11px;margin:0;font-size:12px;border-radius:16px" onclick="pickBhCust('${(c.name || '').replace(/'/g, "\\'")}','${(c.phone || '').replace(/'/g, "\\'")}')">${esc(c.name)}</button>`;
  }).join('');
}
function pickBhCust(name, phone) {
  if ($('b2')) $('b2').value = name;
  if ($('b3') && phone) $('b3').value = phone;
  drawBhCustBtns();
}
function bhForm(id) {
  const b = db.bh.find(x => x.id === id) || {};
  bhEditing = !!id;
  tmpImg = b.img || '';
  tmpBhMap = {};
  getBhItems(b).forEach(it => {
    const p = db.parts.find(x => x.id === it.partId || x.name.toLowerCase() === (it.name || '').toLowerCase());
    const key = p ? p.id : ('legacy_' + it.name);
    tmpBhMap[key] = { ...it, partId: p ? p.id : it.partId };
  });
  const brands = bhBrands();
  const initBrand = b.brand || '';
  const initModel = b.model || '';
  const initYear = b.year || '';
  const initEngine = b.engine || '';
  const models = bhModels(initBrand);
  const years = bhYears(initBrand, initModel);
  const engines = bhEngines(initBrand, initModel, initYear);
  setTimeout(() => { drawBhPicker(); drawBhCustBtns(); });
  modal(`<b>${id ? 'Sửa' : 'Thêm'} hóa đơn</b>
    <input id="b1" placeholder="Biển số xe (VD: 29C-123.45)" value="${esc(b.plate)}">
    <input id="b2" placeholder="Tên khách hàng" value="${esc(b.customer)}" oninput="const m=(typeof allCustomersMerged==='function'?allCustomersMerged():[]).find(x=>x.name.toLowerCase()===this.value.trim().toLowerCase());if(m&&m.phone&&!$('b3').value)$('b3').value=m.phone;drawBhCustBtns()">
    <div id="bhCustBtns" style="display:flex;flex-wrap:wrap;gap:5px;margin:2px 0"></div>
    <input id="b3" type="tel" placeholder="Số điện thoại" value="${esc(b.phone)}">
    <div class="row">
      <select id="bh_brand" onchange="onBhBrand()">${bhOpts(brands, 'Hãng xe', initBrand)}</select>
      <select id="bh_model" onchange="onBhModel()">${bhOpts(models, 'Model', initModel)}</select>
    </div>
    <div class="row">
      <select id="bh_year" onchange="onBhYear()">${bhOpts(years, 'Năm SX', initYear)}</select>
      <select id="bh_engine" onchange="drawBhPicker()">${bhOpts(engines, 'Động cơ', initEngine)}</select>
    </div>
    <input id="b7" type="number" inputmode="numeric" placeholder="KM (VD: 45000)" value="${b.km ?? ''}">
    <input id="b_time" placeholder="Thời gian lập đơn" value="${esc(b.createdAt || nowStr())}">
    <div style="background:#eef4fc;border-radius:10px;padding:8px;margin:6px 0">
      <b>🔧 Chọn nhiều phụ tùng & thời gian bảo hành riêng</b>
      ${db.parts.length ? `<input id="bi_q" placeholder="🔍 Lọc nhanh tên phụ tùng..." oninput="drawBhPicker()">
      <div id="bhPicker" style="max-height:280px;overflow:auto"></div>`
      : '<div class="small" style="color:#c62828">Chưa có phụ tùng nào. Hãy thêm bên tab Phụ tùng trước.</div>'}
    </div>
    <img id="prev" class="${tmpImg ? '' : 'hide'}" src="${tmpImg}" style="width:100%;border-radius:10px;margin-top:6px">
    <div class="row">
      <button class="sec" onclick="$('f4').click()">📷 Chụp / chọn ảnh hóa đơn</button>
      <button id="btnDelImg" class="del ${tmpImg ? '' : 'hide'}" style="flex:0 0 115px" onclick="clearImg()">✕ Bỏ ảnh</button>
    </div>
    <input type="file" id="f4" class="hide" accept="image/*" onchange="pickImg(event)">
    <textarea id="b10" placeholder="Ghi chú">${esc(b.note)}</textarea>
    <div class="row"><button class="sec" onclick="closeM()">Hủy</button>
    <button onclick="saveBH('${id || ''}')">Lưu</button></div>`);
}

function saveBH(id) {
  const plate = $('b1').value.trim(), customer = $('b2').value.trim();
  const brand = $('bh_brand').value, model = $('bh_model').value, year = $('bh_year').value, engine = $('bh_engine').value;
  const mainCar = [brand, model].filter(Boolean).join(' ');
  const subCar = [year && year !== 'Chưa rõ năm' ? year : '', engine && engine !== 'Chưa rõ động cơ' ? 'ĐC: ' + engine : ''].filter(Boolean).join(' · ');
  const car = mainCar + (subCar ? (mainCar ? ` (${subCar})` : subCar) : '');
  if (!plate && !customer && !car) return alert('Nhập biển số xe, tên khách hàng hoặc chọn xe');
  let b = db.bh.find(x => x.id === id);
  if (!b) { b = { id: uid() }; db.bh.unshift(b); }
  Object.assign(b, {
    plate,
    customer,
    phone: $('b3').value.trim(),
    brand,
    model,
    year,
    engine,
    car,
    km: $('b7').value === '' ? '' : Number($('b7').value),
    createdAt: $('b_time').value.trim() || b.createdAt || nowStr(),
    items: Object.values(tmpBhMap),
    note: $('b10').value.trim(),
    img: tmpImg
  });
  delete b.item; delete b.price; delete b.start; delete b.end;
  closeM(); save();
}

function delBH(id) {
  if (confirm('Xóa hóa đơn này?')) {
    db.bh = db.bh.filter(x => x.id !== id);
    save();
  }
}

const _renderBH = render;
render = function () { _renderBH(); renderBH(); };
$('bq').oninput = renderBH;
render();
