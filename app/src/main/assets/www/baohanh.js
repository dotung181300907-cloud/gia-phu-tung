// ===== BẢO HÀNH =====
if (!db.bh) db.bh = [];
(db.vehicles || []).forEach(v => {
  if (v.warrantyEnd || v.warrantyNote) {
    db.bh.unshift({ id: uid(), car: v.name, plate: v.plate || '', items: [{ name: 'Bảo hành xe', qty: 1, price: '', start: '', end: v.warrantyEnd || '' }], note: v.warrantyNote || '' });
    delete v.warrantyEnd; delete v.warrantyNote;
  }
});

let tmpBhMap = {};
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
  const q = ($('bq') ? $('bq').value : '').toLowerCase();
  const today = new Date().toISOString().slice(0, 10);
  const list = db.bh.filter(b =>
    ((b.plate || '') + ' ' + (b.customer || '') + ' ' + (b.phone || '') + ' ' + (b.car || '') + ' ' + getBhItems(b).map(it => it.name).join(' ') + ' ' + (b.note || ''))
      .toLowerCase().includes(q));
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
    const title = [b.plate, b.car].filter(Boolean).join(' · ') || 'Phiếu bảo hành';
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
  }).join('') || '<p class="small" style="text-align:center">Chưa có phiếu bảo hành. Bấm ＋ Thêm.</p>';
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

function bhCarEntries() {
  const map = new Map();
  db.parts.forEach(p => partCarsNorm(p).forEach(c => {
    if (!map.has(c.brand)) map.set(c.brand, new Set());
    map.get(c.brand).add(c.model);
  }));
  return map;
}
function onBhBrand() {
  const b = $('bh_brand').value;
  const models = b ? [...(bhCarEntries().get(b) || [])].sort() : [];
  $('bh_model').innerHTML = `<option value="">-- Chọn Model --</option>` + models.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
  drawBhPicker();
}
function drawBhPicker() {
  const el = $('bhPicker'); if (!el) return;
  const brand = $('bh_brand') ? $('bh_brand').value : '';
  const model = $('bh_model') ? $('bh_model').value : '';
  if (!brand || !model) {
    el.innerHTML = '<div class="small" style="color:#666;padding:6px 0">⚠️ Vui lòng chọn <b>Hãng xe</b> và <b>Model</b> ở trên trước khi chọn phụ tùng.</div>';
    return;
  }
  const q = ($('bi_q') ? $('bi_q').value : '').toLowerCase();
  const parts = db.parts.filter(p =>
    partCarsNorm(p).some(c => c.brand === brand && c.model === model) &&
    p.name.toLowerCase().includes(q));
  el.innerHTML = parts.map(p => {
    const it = tmpBhMap[p.id];
    const on = !!it;
    return `<div style="background:#fff;border:1px solid ${on ? '#1565c0' : '#ddd'};border-radius:8px;padding:8px;margin:5px 0">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
        <input type="checkbox" style="width:20px;height:20px;margin:0" ${on ? 'checked' : ''} onchange="toggleBhPart('${p.id}',this.checked)">
        <b style="flex:1">${esc(p.name)}</b>
      </label>
      ${on ? `<div style="margin-top:6px;padding-top:6px;border-top:1px solid #eee">
        <div class="row">
          <div style="flex:0 0 85px"><div class="small">Số lượng</div><input type="number" min="1" inputmode="numeric" value="${it.qty ?? 1}" oninput="tmpBhMap['${p.id}'].qty=Number(this.value||1)"></div>
          <div><div class="small">Giá (đồng)</div><input type="text" inputmode="numeric" placeholder="Giá (VD: 100,000)" value="${it.price ? fmtNum(it.price) : ''}" oninput="onMoneyInput(this);tmpBhMap['${p.id}'].price=parseNum(this.value)||''" onkeyup="onMoneyInput(this);tmpBhMap['${p.id}'].price=parseNum(this.value)||''"></div>
        </div>
        <div class="row">
          <div><div class="small">Ngày bắt đầu</div><input type="date" value="${it.start || ''}" onchange="tmpBhMap['${p.id}'].start=this.value"></div>
          <div><div class="small">Hạn bảo hành</div><input type="date" value="${it.end || ''}" onchange="tmpBhMap['${p.id}'].end=this.value"></div>
        </div>
      </div>` : ''}
    </div>`;
  }).join('') || '<div class="small">Không có phụ tùng phù hợp.</div>';
}

function bhForm(id) {
  const b = db.bh.find(x => x.id === id) || {};
  tmpImg = b.img || '';
  tmpBhMap = {};
  getBhItems(b).forEach(it => {
    const p = db.parts.find(x => x.id === it.partId || x.name.toLowerCase() === (it.name || '').toLowerCase());
    const key = p ? p.id : ('legacy_' + it.name);
    tmpBhMap[key] = { ...it, partId: p ? p.id : it.partId };
  });
  const brands = [...bhCarEntries().keys()].sort();
  const initBrand = b.brand || '';
  const initModel = b.model || '';
  const models = initBrand ? [...(bhCarEntries().get(initBrand) || [])].sort() : [];
  setTimeout(drawBhPicker);
  modal(`<b>${id ? 'Sửa' : 'Thêm'} bảo hành xe</b>
    <input id="b1" placeholder="Biển số xe (VD: 29C-123.45)" value="${esc(b.plate)}">
    <input id="b2" list="khl" placeholder="Tên khách hàng" value="${esc(b.customer)}" oninput="const m=(typeof allCustomersMerged==='function'?allCustomersMerged():[]).find(x=>x.name.toLowerCase()===this.value.trim().toLowerCase());if(m&&m.phone&&!$('b3').value)$('b3').value=m.phone">
    <datalist id="khl">${(typeof allCustomersMerged === 'function' ? allCustomersMerged() : []).map(c => `<option value="${esc(c.name)}">`).join('')}</datalist>
    <input id="b3" type="tel" placeholder="Số điện thoại" value="${esc(b.phone)}">
    <div class="row">
      <select id="bh_brand" onchange="onBhBrand()">
        <option value="">-- Chọn Hãng xe --</option>
        ${brands.map(x => `<option value="${esc(x)}" ${x === initBrand ? 'selected' : ''}>${esc(x)}</option>`).join('')}
      </select>
      <select id="bh_model" onchange="drawBhPicker()">
        <option value="">-- Chọn Model --</option>
        ${models.map(m => `<option value="${esc(m)}" ${m === initModel ? 'selected' : ''}>${esc(m)}</option>`).join('')}
      </select>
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
    <button class="sec" onclick="$('f4').click()">📷 Chụp / chọn ảnh hóa đơn</button>
    <input type="file" id="f4" class="hide" accept="image/*" onchange="pickImg(event)">
    <textarea id="b10" placeholder="Ghi chú">${esc(b.note)}</textarea>
    <div class="row"><button class="sec" onclick="closeM()">Hủy</button>
    <button onclick="saveBH('${id || ''}')">Lưu</button></div>`);
}

function saveBH(id) {
  const plate = $('b1').value.trim(), customer = $('b2').value.trim();
  const brand = $('bh_brand').value, model = $('bh_model').value;
  const car = [brand, model].filter(Boolean).join(' ');
  if (!plate && !customer && !car) return alert('Nhập biển số xe, tên khách hàng hoặc chọn xe');
  let b = db.bh.find(x => x.id === id);
  if (!b) { b = { id: uid() }; db.bh.unshift(b); }
  Object.assign(b, {
    plate,
    customer,
    phone: $('b3').value.trim(),
    brand,
    model,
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
  if (confirm('Xóa phiếu bảo hành này?')) {
    db.bh = db.bh.filter(x => x.id !== id);
    save();
  }
}

const _renderBH = render;
render = function () { _renderBH(); renderBH(); };
$('bq').oninput = renderBH;
render();
