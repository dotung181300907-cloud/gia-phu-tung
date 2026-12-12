// ===== XE (dữ liệu & hiển thị nhãn xe dùng chung) =====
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
function normCar(c) {
  if (typeof c === 'string') return { brand: c, model: 'Chung', year: 'Chung', engine: 'Chung' };
  return {
    brand: (c.brand || '').trim() || 'Chưa rõ hãng',
    model: (c.model || '').trim() || 'Chưa rõ model',
    year: (c.year || '').trim() || 'Chưa rõ năm',
    engine: (c.engine || '').trim() || 'Chưa rõ động cơ'
  };
}
function expandYears(y) {
  const s = String(y || '').trim();
  const m = s.match(/^(\d{4})\s*-\s*(\d{4})$/);
  if (!m) return [s || 'Chưa rõ năm'];
  const a = Math.min(Number(m[1]), Number(m[2])), b = Math.max(Number(m[1]), Number(m[2]));
  if (b - a > 50) return [s];
  const out = [];
  for (let i = a; i <= b; i++) out.push(String(i));
  return out;
}
function partCarsNorm(p) {
  const names = (p.cars || []).map(id => (db.vehicles.find(v => v.id === id) || {}).name).filter(Boolean);
  const out = [];
  [...getCarList(p), ...names].map(normCar).forEach(c => {
    expandYears(c.year).forEach(yr => out.push({ ...c, year: yr }));
  });
  return out;
}
