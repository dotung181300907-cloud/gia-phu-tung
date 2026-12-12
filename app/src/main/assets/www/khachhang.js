// ===== KHÁCH HÀNG =====
if (!db.customers) db.customers = [];
const khOpen = new Set();

function toggleKH(key) { khOpen.has(key) ? khOpen.delete(key) : khOpen.add(key); renderKH(); }

function allCustomersMerged() {
  const map = new Map();
  const keyOf = (name, phone) => (phone || '').replace(/\s+/g, '') || (name || '').trim().toLowerCase();
  db.customers.forEach(c => {
    const k = keyOf(c.name, c.phone); if (!k) return;
    map.set(k, { key: k, id: c.id, name: c.name || '', phone: c.phone || '', note: c.note || '' });
  });
  (db.bh || []).forEach(b => {
    if (!b.customer && !b.phone) return;
    const k = keyOf(b.customer, b.phone); if (!k) return;
    if (!map.has(k)) map.set(k, { key: k, id: '', name: b.customer || '', phone: b.phone || '', note: '' });
    else {
      const cur = map.get(k);
      if (!cur.name && b.customer) cur.name = b.customer;
      if (!cur.phone && b.phone) cur.phone = b.phone;
    }
  });
  return [...map.values()];
}

function invoicesOfCustomer(c) {
  const cp = (c.phone || '').replace(/\s+/g, '');
  const cn = (c.name || '').trim().toLowerCase();
  return (db.bh || []).filter(b => {
    const bp = (b.phone || '').replace(/\s+/g, '');
    const bn = (b.customer || '').trim().toLowerCase();
    return (cp && bp && cp === bp) || (!cp && !bp && cn && bn === cn) || (cn && bn === cn && (!cp || !bp));
  });
}

function renderKH() {
  const q = ($('khq') ? $('khq').value : '').replace(/\D/g, '');
  const today = new Date().toISOString().slice(0, 10);
  const list = allCustomersMerged().filter(c => !q || (c.phone || '').replace(/\D/g, '').includes(q));
  $('khList').innerHTML = list.map(c => {
    const invs = invoicesOfCustomer(c);
    const open = khOpen.has(c.key);
    const invHtml = invs.map(b => {
      const items = getBhItems(b);
      const total = items.reduce((s, it) => s + Number(it.price || 0) * Number(it.qty || 1), 0);
      const title = [b.plate, b.car].filter(Boolean).join(' · ') || 'Hóa đơn';
      const itemsTxt = items.map((it, idx) => {
        const endDate = typeof getItemEndDate === 'function' ? getItemEndDate(it) : (it.end || '');
        const st = !endDate ? '' : (endDate >= today
          ? `<span style="color:#2e7d32">🛡️ đến ${endDate}</span>`
          : `<span style="color:#c62828">⚠️ hết ${endDate}</span>`);
        const qt = it.qty && Number(it.qty) > 1 ? ` × ${it.qty}` : '';
        return `<div class="small">${idx + 1}. <b>${esc(it.name)}${qt}</b>${it.price ? ` · ${money(it.price)}` : ''} ${st}</div>`;
      }).join('');
      const thumb = (typeof getBhImgs === 'function' ? getBhImgs(b)[0] : b.img) || (typeof getBhPayImgs === 'function' ? getBhPayImgs(b)[0] : b.payImg) || '';
      return `<div class="card" style="margin:6px 0;padding:10px;background:#fafbfd" onclick="event.stopPropagation();bhForm('${b.id}')">
        <div style="display:flex;align-items:center;gap:8px">
          ${thumb ? `<img src="${thumb}" style="width:48px;height:48px;object-fit:cover;border-radius:8px">` : ''}
          <div style="flex:1">
            <b>🚗 ${esc(title)}</b>
            ${b.createdAt ? `<span class="small"> · 🕒 ${esc(b.createdAt)}</span>` : ''}
            ${b.km !== undefined && b.km !== '' ? `<span class="small"> · ${Number(b.km).toLocaleString('vi-VN')} km</span>` : ''}
            ${itemsTxt}
            ${total > 0 ? `<div>Tổng: <b style="color:#2e7d32">${money(total)}</b> · ${b.paid ? '<span style="color:#2e7d32;font-weight:700">✅ Đã thanh toán</span>' : '<span style="color:#c62828;font-weight:700">⏳ Chưa thanh toán</span>'}</div>` : `<div>${b.paid ? '<span style="color:#2e7d32;font-weight:700">✅ Đã thanh toán</span>' : '<span style="color:#c62828;font-weight:700">⏳ Chưa thanh toán</span>'}</div>`}
          </div>
          <span class="small">✏️</span>
        </div>
      </div>`;
    }).join('') || '<div class="small">Chưa có hóa đơn nào</div>';

    return `<div class="card">
      <div onclick="toggleKH('${c.key.replace(/'/g, "\\'")}')" style="cursor:pointer">
        <div style="display:flex;align-items:center;gap:8px">
          <b style="font-size:17px;flex:1">👤 ${esc(c.name || '(Chưa rõ tên)')}</b>
          <button class="sec" style="width:auto;padding:4px 10px;margin:0" onclick="event.stopPropagation();khForm('${c.id || ''}','${esc(c.name).replace(/'/g, "\\'")}','${esc(c.phone).replace(/'/g, "\\'")}')">✏️ Sửa</button>
        </div>
        ${c.phone ? `<div onclick="event.stopPropagation()">📞 <a href="tel:${esc(c.phone)}">${esc(c.phone)}</a></div>` : ''}
        ${c.note ? `<div class="small">${esc(c.note)}</div>` : ''}
        <div class="small">${invs.length} hóa đơn · ${open ? '▲ thu gọn' : '▼ bấm để xem hóa đơn'}</div>
      </div>
      ${open ? `<div style="margin-top:8px">${invHtml}</div>
      ${c.id ? `<div class="row"><button class="del" onclick="delKH('${c.id}')">Xóa khách hàng</button></div>` : ''}` : ''}
    </div>`;
  }).join('') || '<p class="small" style="text-align:center">Chưa có khách hàng. Bấm ＋ Thêm hoặc tạo bên Hóa đơn.</p>';
}

function khForm(id, defName, defPhone) {
  const c = db.customers.find(x => x.id === id) || {};
  modal(`<b>${id ? 'Sửa' : 'Thêm'} khách hàng</b>
    <input id="kh1" placeholder="Họ và tên *" value="${esc(c.name ?? defName ?? '')}">
    <input id="kh2" type="tel" placeholder="Số điện thoại" value="${esc(c.phone ?? defPhone ?? '')}">
    <textarea id="kh3" placeholder="Ghi chú">${esc(c.note)}</textarea>
    <div class="row"><button class="sec" onclick="closeM()">Hủy</button>
    <button onclick="saveKH('${id || ''}')">Lưu</button></div>`);
}

function saveKH(id) {
  const name = $('kh1').value.trim(); if (!name) return alert('Nhập họ và tên');
  let c = db.customers.find(x => x.id === id);
  if (!c) { c = { id: uid() }; db.customers.unshift(c); }
  Object.assign(c, { name, phone: $('kh2').value.trim(), note: $('kh3').value.trim() });
  closeM(); save();
}

function delKH(id) {
  if (confirm('Xóa khách hàng này? (hóa đơn vẫn giữ lại)')) {
    db.customers = db.customers.filter(x => x.id !== id);
    save();
  }
}

const _renderKH = render;
render = function () { _renderKH(); renderKH(); };
$('khq').oninput = renderKH;
render();
