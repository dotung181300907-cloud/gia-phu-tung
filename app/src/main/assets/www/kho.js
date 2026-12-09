// ===== KHO =====
if (!db.kho) db.kho = [];
function renderKho() {
  const q = ($('kq') ? $('kq').value : '').toLowerCase();
  const list = db.kho.filter(k =>
    (k.name + ' ' + (k.code || '') + ' ' + (k.shop ? shopName(k.shop) : '') + ' ' + (k.forWhom || '') + ' ' + (k.phone || '') + ' ' + (k.note || '') + ' ' + getCarList(k).map(carSearchTxt).join(' '))
      .toLowerCase().includes(q));
  $('khoList').innerHTML = list.map(k => {
    const qty = Number(k.qty || 0);
    const st = qty > 0
      ? `<span class="price" style="font-size:18px">📦 Trong kho: ${qty}</span>`
      : `<span style="font-size:16px;font-weight:700;color:#c62828">❌ Hết hàng</span>`;
    return `<div class="card">${k.img ? `<img src="${k.img}" style="width:100%;max-height:200px;object-fit:cover;border-radius:10px">` : ''}
      <b style="font-size:17px">${esc(k.name)}</b>
      ${k.code ? `<div>🔖 Mã: <b>${esc(k.code)}</b></div>` : ''}
      ${k.shop ? `<div onclick="openShop('${k.shop}')" style="cursor:pointer;color:#1565c0">🏪 Lấy ở: <b>${esc(shopName(k.shop))}</b></div>` : ''}
      ${k.forWhom ? `<div>👤 Lấy cho: <b>${esc(k.forWhom)}</b></div>` : ''}
      ${k.phone ? `<div>📞 <a href="tel:${esc(k.phone)}">${esc(k.phone)}</a></div>` : ''}
      ${carsTxt(k)}
      <div style="margin:6px 0">${st}</div>
      ${k.note ? `<div class="small">${esc(k.note)}</div>` : ''}
      <div class="row">
        <button class="sec" onclick="adjKho('${k.id}',-1)">−1</button>
        <button class="sec" onclick="adjKho('${k.id}',1)">＋1</button>
        <button class="sec" onclick="khoForm('${k.id}')">Sửa</button>
        <button class="del" onclick="delKho('${k.id}')">Xóa</button>
      </div></div>`;
  }).join('') || '<p class="small" style="text-align:center">Kho đang trống. Bấm ＋ Thêm.</p>';
}
function adjKho(id, d) {
  const k = db.kho.find(x => x.id === id); if (!k) return;
  k.qty = Math.max(0, Number(k.qty || 0) + d);
  save();
}
function khoForm(id) {
  const k = db.kho.find(x => x.id === id) || {};
  tmpImg = k.img || '';
  tmpCars = getCarList(k).slice();
  setTimeout(drawChips);
  modal(`<b>${id ? 'Sửa' : 'Thêm'} hàng trong kho</b>${shopOpts()}
    <input id="k1" list="pl" placeholder="Tên phụ tùng *" value="${esc(k.name)}">
    <datalist id="pl">${[...new Set(db.parts.map(p => p.name))].map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <input id="k2" placeholder="Mã phụ tùng" value="${esc(k.code)}">
    <input id="k5" list="sl" placeholder="Lấy ở nhà nào (chọn hoặc gõ tên mới)" value="${k.shop ? esc(shopName(k.shop)) : ''}">
    <input id="k6" placeholder="Lấy cho (tên khách / người nhận...)" value="${esc(k.forWhom)}">
    <input id="k7" type="tel" placeholder="Số điện thoại" value="${esc(k.phone)}">
    <input id="k3" type="number" inputmode="numeric" placeholder="Số lượng trong kho *" value="${k.qty ?? 1}">
    ${carBoxHtml()}
    <img id="prev" class="${tmpImg ? '' : 'hide'}" src="${tmpImg}" style="width:100%;border-radius:10px;margin-top:6px">
    <button class="sec" onclick="$('f4').click()">📷 Chụp / chọn ảnh</button>
    <input type="file" id="f4" class="hide" accept="image/*" onchange="pickImg(event)">
    <textarea id="k4" placeholder="Ghi chú (vị trí kệ, tình trạng...)">${esc(k.note)}</textarea>
    <div class="row"><button class="sec" onclick="closeM()">Hủy</button>
    <button onclick="saveKho('${id || ''}')">Lưu</button></div>`);
}
function saveKho(id) {
  const name = $('k1').value.trim(); if (!name) return alert('Nhập tên phụ tùng');
  const qty = Math.max(0, Number($('k3').value || 0));
  let k = db.kho.find(x => x.id === id);
  if (!k) { k = { id: uid() }; db.kho.unshift(k); }
  addCar();
  Object.assign(k, {
    name,
    code: $('k2').value.trim(),
    shop: $('k5').value.trim() ? getShopId($('k5').value) : '',
    forWhom: $('k6').value.trim(),
    phone: $('k7').value.trim(),
    qty,
    note: $('k4').value.trim(),
    img: tmpImg,
    carList: tmpCars.slice()
  });
  closeM(); save();
}
function delKho(id) {
  if (confirm('Xóa mục này khỏi kho?')) {
    db.kho = db.kho.filter(x => x.id !== id);
    save();
  }
}
const _renderKho = render;
render = function () { _renderKho(); renderKho(); };
$('kq').oninput = renderKho;
render();
