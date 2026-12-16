// ===== KHÁCH HÀNG =====
const khOpen = new Set();
const custKeyOf = (name, phone) => normPhone(phone) || (name || '').trim().toLowerCase();

function toggleKH(key) { khOpen.has(key) ? khOpen.delete(key) : khOpen.add(key); renderKH(); }

function allCustomersMerged() {
  const map = new Map();
  db.customers.forEach(c => {
    const k = custKeyOf(c.name, c.phone); if (!k) return;
    map.set(k, { key: k, id: c.id, name: c.name || '', phone: c.phone || '', note: c.note || '', invs: [] });
  });
  db.bh.forEach(b => {
    if (!b.customer && !b.phone) return;
    const bp = normPhone(b.phone), bn = (b.customer || '').trim().toLowerCase();
    let target = bp ? map.get(bp) : (bn ? map.get(bn) : null);
    if (!target && bn) {
      for (const cur of map.values()) {
        if ((cur.name || '').trim().toLowerCase() === bn && (!bp || !normPhone(cur.phone))) { target = cur; break; }
      }
    }
    if (!target) {
      const k = bp || bn; if (!k) return;
      target = { key: k, id: '', name: b.customer || '', phone: b.phone || '', note: '', invs: [] };
      map.set(k, target);
    } else {
      if (!target.name && b.customer) target.name = b.customer;
      if (!target.phone && b.phone) target.phone = b.phone;
    }
    target.invs.push(b);
  });
  return [...map.values()];
}

function renderKH() {
  const q = normPhone($('khq') ? $('khq').value : '');
  const today = todayStr();
  const list = allCustomersMerged().filter(c => !q || normPhone(c.phone).includes(q));
  $('khList').innerHTML = list.map(c => {
    const invs = c.invs;
    const open = khOpen.has(c.key);
    const invHtml = open ? (invs.map(b => {
      const items = b.items || [];
      const total = items.reduce((s, it) => s + Number(it.price || 0) * Number(it.qty || 1), 0);
      const title = [b.plate, b.car].filter(Boolean).join(' · ') || 'Hóa đơn';
      const itemsTxt = items.map((it, idx) => {
        const endDate = getItemEndDate(it);
        const st = !endDate ? '' : (endDate >= today
          ? `<span style="color:#2e7d32">🛡️ đến ${endDate}</span>`
          : `<span style="color:#c62828">⚠️ hết ${endDate}</span>`);
        const qt = it.qty && Number(it.qty) > 1 ? ` × ${it.qty}` : '';
        return `<div class="small">${idx + 1}. <b>${esc(it.name)}${qt}</b>${it.price ? ` · ${money(it.price)}` : ''} ${st}</div>`;
      }).join('');
      const thumb = (b.imgs && b.imgs[0]) || (b.payImgs && b.payImgs[0]) || '';
      const paidTxt = b.paid
        ? '<span style="color:#2e7d32;font-weight:700">✅ Đã thanh toán</span>'
        : '<span style="color:#c62828;font-weight:700">⏳ Chưa thanh toán</span>';
      return `<div class="card" style="margin:6px 0;padding:10px;background:#fafbfd;cursor:pointer" onclick="event.stopPropagation();bhForm('${b.id}')">
        <div style="display:flex;align-items:center;gap:8px">
          ${thumb ? `<img src="${thumb}" loading="lazy" style="width:48px;height:48px;object-fit:cover;border-radius:8px">` : ''}
          <div style="flex:1">
            <b>🚗 ${esc(title)}</b>
            ${b.createdAt ? `<span class="small"> · 🕒 ${esc(b.createdAt)}</span>` : ''}
            ${b.km !== undefined && b.km !== '' ? `<span class="small"> · ${Number(b.km).toLocaleString('vi-VN')} km</span>` : ''}
            ${itemsTxt}
            <div>${total > 0 ? `Tổng: <b style="color:#2e7d32">${money(total)}</b> · ` : ''}${paidTxt}</div>
          </div>
          <span class="small">✏️</span>
        </div>
      </div>`;
    }).join('') || '<div class="small">Chưa có hóa đơn nào</div>') : '';

    return `<div class="card">
      <div onclick="toggleKH('${jsEsc(c.key)}')" style="cursor:pointer">
        <div style="display:flex;align-items:center;gap:8px">
          <b style="font-size:17px;flex:1">👤 ${esc(c.name || '(Chưa rõ tên)')}</b>
          <button class="sec" style="width:auto;padding:4px 10px;margin:0" onclick="event.stopPropagation();khForm('${c.id || ''}','${jsEsc(c.name)}','${jsEsc(c.phone)}')">✏️ Sửa</button>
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
    const old = db.customers.find(x => x.id === id);
    if (old) khOpen.delete(custKeyOf(old.name, old.phone));
    db.customers = db.customers.filter(x => x.id !== id);
    save();
  }
}

const _renderKH = render;
render = function () { _renderKH(); if (cur === 'kh') renderKH(); };
$('khq').oninput = renderKH;
render();
