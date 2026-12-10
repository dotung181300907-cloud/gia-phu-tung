// ===== ĐỒNG BỘ FIREBASE (XEM CHUNG NHIỀU MÁY) =====
const DEFAULT_FB_CFG = {
  apiKey: "AIzaSyDP75GpfjZSo-BdZnFHO78vgbLlX8BBtNE",
  authDomain: "gia-phu-tung.firebaseapp.com",
  projectId: "gia-phu-tung",
  storageBucket: "gia-phu-tung.firebasestorage.app",
  messagingSenderId: "353847131880",
  appId: "1:353847131880:web:69ef6f6101e7cce43ad35d"
};
const COLS = ['parts', 'shops', 'kho', 'bh', 'customers', 'vehicles'];
let fbDb = null, fbUnsubs = [], prevSnap = {}, fbReady = false;

function getFbCfg() {
  try { return JSON.parse(localStorage.getItem('pt_fb') || 'null') || DEFAULT_FB_CFG; } catch { return DEFAULT_FB_CFG; }
}
function getRoom() { return (localStorage.getItem('pt_room') || 'chung').trim() || 'chung'; }

function setFbStatus(txt, ok) {
  const el = $('fbStatus');
  if (el) el.innerHTML = `<span style="color:${ok ? '#2e7d32' : '#666'};font-weight:600">${ok ? '🟢' : '⚪'} ${esc(txt)}</span>`;
}

function snapHash(obj) { return JSON.stringify(obj); }

function initFirebase() {
  fbUnsubs.forEach(u => u()); fbUnsubs = []; fbReady = false;
  const cfg = getFbCfg();
  if (!cfg || !cfg.apiKey || !cfg.projectId || typeof firebase === 'undefined') {
    setFbStatus('Chưa cấu hình Firebase (đang lưu trên máy)', false);
    return;
  }
  try {
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    fbDb = firebase.firestore();
    const room = getRoom();
    setFbStatus(`Đang kết nối Firebase (Nhóm: ${room})...`, true);

    COLS.forEach(col => {
      prevSnap[col] = {};
      (db[col] || []).forEach(it => { if (it.id) prevSnap[col][it.id] = snapHash(it); });

      const unsub = fbDb.collection('rooms').doc(room).collection(col).onSnapshot(snap => {
        if (snap.empty && (db[col] || []).length && !fbReady) return;
        const arr = [];
        const nextMap = {};
        snap.forEach(doc => {
          const d = doc.data();
          if (!d.id) d.id = doc.id;
          arr.push(d);
          nextMap[d.id] = snapHash(d);
        });
        prevSnap[col] = nextMap;
        db[col] = arr;
        localStorage.setItem('pt_db', JSON.stringify(db));
        render();
        setFbStatus(`Đã đồng bộ Firebase (Nhóm: ${room})`, true);
      }, err => {
        setFbStatus('Lỗi kết nối Firebase: ' + (err.message || err), false);
      });
      fbUnsubs.push(unsub);
    });
    fbReady = true;
  } catch (e) {
    setFbStatus('Lỗi cấu hình Firebase: ' + e.message, false);
  }
}

function pushToFirebase() {
  if (!fbDb) return alert('Chưa kết nối Firebase');
  const room = getRoom();
  const base = fbDb.collection('rooms').doc(room);
  let cnt = 0;
  COLS.forEach(col => {
    (db[col] || []).forEach(it => {
      if (!it.id) it.id = uid();
      base.collection(col).doc(it.id).set(it);
      prevSnap[col] = prevSnap[col] || {};
      prevSnap[col][it.id] = snapHash(it);
      cnt++;
    });
  });
  alert(`Đã đẩy ${cnt} mục lên Firebase (Nhóm: ${room})!`);
}

function syncDiffToFirebase() {
  if (!fbDb) return;
  const room = getRoom();
  const base = fbDb.collection('rooms').doc(room);
  COLS.forEach(col => {
    const curArr = db[col] || [];
    const oldMap = prevSnap[col] || {};
    const newMap = {};
    curArr.forEach(it => {
      if (!it.id) it.id = uid();
      const h = snapHash(it);
      newMap[it.id] = h;
      if (oldMap[it.id] !== h) base.collection(col).doc(it.id).set(it);
    });
    Object.keys(oldMap).forEach(id => {
      if (!newMap[id]) base.collection(col).doc(id).delete();
    });
    prevSnap[col] = newMap;
  });
}

const _origSave = save;
save = function () {
  _origSave();
  syncDiffToFirebase();
};

function saveFbSettings() {
  const room = $('fbRoom').value.trim() || 'chung';
  localStorage.setItem('pt_room', room);
  const raw = $('fbCfgInput').value.trim();
  if (raw) {
    try {
      const cleaned = raw.replace(/^[^{]*({[\s\S]*})[^}]*$/, '$1').replace(/([{,]\s*)(\w+)\s*:/g, '$1"$2":').replace(/'/g, '"').replace(/,\s*}/g, '}');
      const cfg = JSON.parse(raw.startsWith('{') && raw.includes('"apiKey"') ? raw : cleaned);
      if (!cfg.apiKey || !cfg.projectId) throw 0;
      localStorage.setItem('pt_fb', JSON.stringify(cfg));
    } catch {
      return alert('Cấu hình Firebase chưa đúng định dạng JSON (cần có apiKey và projectId)');
    }
  }
  initFirebase();
  alert('Đã lưu cài đặt đồng bộ!');
}

function loadFbInputs() {
  if ($('fbRoom')) $('fbRoom').value = getRoom();
  const cfg = getFbCfg();
  if ($('fbCfgInput') && cfg && !DEFAULT_FB_CFG) $('fbCfgInput').value = JSON.stringify(cfg, null, 2);
}

loadFbInputs();
initFirebase();
