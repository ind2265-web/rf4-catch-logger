/* ==========================================================================
   RF4 조과 기록기 — 앱 로직 (원본 구현)
   - 화면 공유(getDisplayMedia) + 영역 캘리브레이션 + 저사양 변경 감지
   - Tesseract.js OCR 로 어종·무게·길이·좌표·시간·기온·바람·날씨 파싱
   - 나침반 영역의 파란 N / 빨간 S 색상 분석으로 방향 계산
   - 스팟 지도(휠 확대·드래그·현재 위치 노란 점), 기록 표, 통계, CSV/JSON
   - 모든 데이터는 localStorage 에만 저장. 영상은 어디에도 업로드하지 않음.
   ========================================================================== */
'use strict';

/* --------------------------------------------------------------------------
   1) 상수
   -------------------------------------------------------------------------- */
const APP_VERSION = '1.0.0';
const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const WEATHERS = ['맑음', '구름 조금', '흐림', '소나기', '비', '폭우', '뇌우', '안개'];
const LS = {
  records: 'rf4catchlog.records.v1',
  settings: 'rf4catchlog.settings.v1',
  hud: 'rf4catchlog.hud.v1',
};

const REGION_KEYS = ['catch', 'hudTop', 'hudBottom', 'compass'];
const REGION_META = {
  catch:     { label: '조과 팝업 (어종·무게·길이)', short: '조과 팝업', color: '#f6b542' },
  hudTop:    { label: '상단 HUD (시간·기온·바람·날씨)', short: '상단 HUD', color: '#63c7ff' },
  hudBottom: { label: '하단 HUD (좌표)', short: '좌표', color: '#b7e36b' },
  compass:   { label: '나침반 (방향 색상 분석)', short: '나침반', color: '#c39bff' },
};

/* RF4 기본 UI 배치(16:9, UI 크기 100%)를 참고한 시작 위치.
   실제 게임 화면에서 ‘화면 영역 맞추기’로 드래그해 맞추는 것을 전제로 한다. */
const REGION_PRESETS = {
  '1920x1080': {
    label: '1920×1080 (FHD) 기본',
    regions: {
      catch:     { x0: 0.240, y0: 0.042, x1: 0.760, y1: 0.185 },
      hudTop:    { x0: 0.895, y0: 0.004, x1: 0.998, y1: 0.128 },
      hudBottom: { x0: 0.912, y0: 0.904, x1: 0.990, y1: 0.964 },
      compass:   { x0: 0.872, y0: 0.790, x1: 0.999, y1: 0.978 },
    },
  },
  '2560x1440': {
    label: '2560×1440 (QHD) 기본',
    regions: {
      catch:     { x0: 0.255, y0: 0.048, x1: 0.745, y1: 0.180 },
      hudTop:    { x0: 0.905, y0: 0.008, x1: 0.998, y1: 0.124 },
      hudBottom: { x0: 0.920, y0: 0.910, x1: 0.988, y1: 0.960 },
      compass:   { x0: 0.884, y0: 0.800, x1: 0.998, y1: 0.972 },
    },
  },
  '3840x2160': {
    label: '3840×2160 (4K UHD) 기본',
    regions: {
      catch:     { x0: 0.265, y0: 0.050, x1: 0.735, y1: 0.175 },
      hudTop:    { x0: 0.912, y0: 0.008, x1: 0.998, y1: 0.118 },
      hudBottom: { x0: 0.926, y0: 0.914, x1: 0.988, y1: 0.958 },
      compass:   { x0: 0.892, y0: 0.810, x1: 0.998, y1: 0.970 },
    },
  },
  '16:10': {
    label: '16:10 (1920×1200 · 2560×1600)',
    regions: {
      catch:     { x0: 0.245, y0: 0.045, x1: 0.755, y1: 0.182 },
      hudTop:    { x0: 0.898, y0: 0.006, x1: 0.998, y1: 0.122 },
      hudBottom: { x0: 0.914, y0: 0.908, x1: 0.990, y1: 0.962 },
      compass:   { x0: 0.876, y0: 0.798, x1: 0.998, y1: 0.974 },
    },
  },
  'ultrawide': {
    label: '21:9 울트라와이드 기본',
    regions: {
      catch:     { x0: 0.330, y0: 0.050, x1: 0.670, y1: 0.180 },
      hudTop:    { x0: 0.918, y0: 0.008, x1: 0.997, y1: 0.118 },
      hudBottom: { x0: 0.930, y0: 0.912, x1: 0.990, y1: 0.958 },
      compass:   { x0: 0.896, y0: 0.808, x1: 0.998, y1: 0.968 },
    },
  },
};

/* 데모 화면(연습용) 대본 — 가짜 RF4 화면을 브라우저가 직접 그린다 */
const DEMO_LOOP = 17.0;
const DEMO_SCRIPT = [
  { popupFrom: 1.4, popupTo: 4.4, fish: { name: '비늘 잉어', weight: '2.45 kg', length: '58 cm' },
    hud: { clock: '06:40', temp: '5.4°C', wind: '3.2 m/s', weather: '맑음', coord: '78:112', heading: 135 } },
  { popupFrom: 6.4, popupTo: 9.2, fish: { name: '붕어', weight: '0.42 kg', length: '24 cm' },
    hud: { clock: '06:52', temp: '5.8°C', wind: '2.6 m/s', weather: '맑음', coord: '80:110', heading: 168 } },
  { popupFrom: 11.2, popupTo: 14.2, fish: { name: '무지개 송어', weight: '1.36 kg', length: '44 cm' },
    hud: { clock: '07:05', temp: '6.1°C', wind: '4.1 m/s', weather: '흐림', coord: '77:115', heading: 210 } },
];

/* --------------------------------------------------------------------------
   2) DOM 참조
   -------------------------------------------------------------------------- */
const $id = (id) => document.getElementById(id);
const els = {};
[
  'pillShare', 'pillOcr', 'pillCount', 'btnOpenCalib', 'btnOpenHelp',
  'mapFilter', 'mapZoomIn', 'mapZoomOut', 'mapFit', 'mapWrap', 'mapCanvas', 'mapTip', 'mapLegend', 'mapHud', 'mapEmpty',
  'btnExportCsv', 'btnExportJson', 'btnImportJson', 'importFile', 'fSearch', 'fSpecies', 'fSpot', 'fWeather', 'fSort',
  'recordsTable', 'recordsBody', 'recordsEmpty', 'tableCount', 'btnClearAll', 'statChips', 'statSpecies', 'statSpots',
  'captureDot', 'btnShare', 'btnDemo', 'captureStats', 'chkLowSpec', 'sensVal', 'rngSens', 'selLang',
  'hudAge', 'hudChips', 'hudForm', 'hudX', 'hudY', 'hudDir', 'hudClock', 'hudTemp', 'hudWind', 'hudWeather', 'chkCompass',
  'lastOcrBox', 'lastOcrText', 'lastOcrParsed', 'btnAddFromOcr', 'btnReadNow', 'lastOcrRaw', 'captureLog',
  'formTitle', 'btnCancelEdit', 'recordForm', 'rfFish', 'fishHint', 'fishList', 'rfMap', 'mapList', 'rfWeight', 'rfWeightUnit', 'rfLength',
  'rfX', 'rfY', 'rfDir', 'rfTime', 'rfTemp', 'rfWind', 'rfWeather', 'rfTackle', 'rfMemo', 'rfSubmit', 'btnFillHud',
  'rfReset', 'storageInfo',
  'calibDlg', 'calibFrameInfo', 'calibClose', 'calibStage', 'calibBg', 'calibEmpty', 'calibPreset', 'calibApplyPreset',
  'calibFields', 'calibRefresh', 'calibSample', 'calibOcrTest', 'calibReset', 'calibResult', 'calibSave',
  'helpDlg', 'helpClose', 'helpOk', 'toasts', 'shareVideo',
].forEach(id => { els[id] = $id(id); });

/* --------------------------------------------------------------------------
   3) 상태
   -------------------------------------------------------------------------- */
const state = {
  records: loadRecords(),
  settings: loadSettings(),
  hud: loadHud(),
  filters: { q: '', species: '', spot: '', weather: '', sort: 'newest' },
  mapPlace: '',
  selectedId: null,
  editingId: null,
  lastOcr: null,
  lastHudOcr: null,
};

/* --------------------------------------------------------------------------
   4) 작은 유틸
   -------------------------------------------------------------------------- */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function pad2(n) { return String(n).padStart(2, '0'); }
function uid() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function collapse(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
function NUM(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function numOrNull(v, check) {
  const n = NUM(v);
  if (n == null) return null;
  if (check && !check(n)) return null;
  return n;
}
function fmtLocal(d) {
  const dt = d instanceof Date ? d : new Date(d);
  if (isNaN(dt)) return '';
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())} ${pad2(dt.getHours())}:${pad2(dt.getMinutes())}:${pad2(dt.getSeconds())}`;
}
function stamp() {
  const d = new Date();
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
}
function fmtW(g) {
  if (g == null) return '—';
  g = +g; if (!Number.isFinite(g)) return '—';
  if (g >= 1000) return `${(g / 1000).toLocaleString('ko-KR', { maximumFractionDigits: 3 })} kg`;
  return `${Math.round(g)} g`;
}
function fmtCoordNum(n) {
  if (n == null) return '';
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 100) / 100);
}
function coordText(x, y) { return (x != null && y != null) ? `${fmtCoordNum(x)}:${fmtCoordNum(y)}` : '—'; }
function coordKey(r) { return (r.x != null && r.y != null) ? `${fmtCoordNum(r.x)}:${fmtCoordNum(r.y)}` : ''; }
const COMPASS8 = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
function compassLabel(deg) {
  if (deg == null) return '';
  const d = ((deg % 360) + 360) % 360;
  return COMPASS8[Math.round(d / 45) % 8];
}
function dirText(deg) { return deg == null ? '—' : `${Math.round(deg)}° ${compassLabel(deg)}`; }
function angleDiff(a, b) { let d = Math.abs((a || 0) - (b || 0)) % 360; if (d > 180) d = 360 - d; return d; }
function normDir(v) {
  const n = NUM(v); if (n == null) return null;
  return ((Math.round(n) % 360) + 360) % 360;
}
function clockText(v) {
  const m = String(v || '').trim().match(/^(\d{1,2})[:.]?(\d{2})$/);
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  if (h > 23 || mi > 59) return null;
  return `${pad2(h)}:${pad2(mi)}`;
}
function timeAgo(ms) {
  if (ms < 1500) return '방금';
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}초 전`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}분 전`;
  return `${Math.floor(m / 60)}시간 전`;
}
const speciesColorCache = new Map();
function speciesColor(name) {
  const key = String(name || '');
  if (speciesColorCache.has(key)) return speciesColorCache.get(key);
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 360;
  const hue = (h * 47 + 24) % 360;
  const c = `hsl(${hue} 72% 62%)`;
  speciesColorCache.set(key, c);
  return c;
}
function weightRadius(g) {
  const w = Math.max(1, +g || 0);
  return clamp(3.2 + (Math.log10(w) - 1) * 2.1, 3.2, 12);
}
function srcLabel(s) { return s === 'auto' ? '자동' : s === 'demo' ? '예시' : s === 'import' ? '가져옴' : '수동'; }
function shortTime(r) {
  const rt = String(r.realTime || '');
  if (rt.length >= 16) return rt.slice(5, 16);
  return rt.slice(0, 16) || '—';
}
function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.style.display = 'none';
  document.body.appendChild(a); a.click();
  setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (e) {} }, 800);
}
function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/* 토스트 */
function toast(msg, kind, ms) {
  if (!els.toasts) return;
  const div = document.createElement('div');
  div.className = 'toast' + (kind ? ' ' + kind : '');
  div.textContent = msg;
  els.toasts.appendChild(div);
  while (els.toasts.children.length > 4) els.toasts.removeChild(els.toasts.firstChild);
  setTimeout(() => { div.classList.add('out'); setTimeout(() => { try { div.remove(); } catch (e) {} }, 280); }, ms || 3200);
}

/* 캡처 로그 */
let lastLogKey = '', lastLogAt = 0;
function logCapture(msg, kind) {
  if (!els.captureLog) return;
  const now = Date.now();
  if (msg === lastLogKey && now - lastLogAt < 2000) return;
  lastLogKey = msg; lastLogAt = now;
  const div = document.createElement('div');
  div.className = 'log-line' + (kind ? ' ' + kind : '');
  const t = new Date();
  div.innerHTML = `<time>${pad2(t.getHours())}:${pad2(t.getMinutes())}:${pad2(t.getSeconds())}</time>${esc(msg)}`;
  els.captureLog.appendChild(div);
  while (els.captureLog.children.length > 40) els.captureLog.removeChild(els.captureLog.firstChild);
  els.captureLog.scrollTop = els.captureLog.scrollHeight;
}

/* --------------------------------------------------------------------------
   5) 저장소
   -------------------------------------------------------------------------- */
function cloneRegions(regs) {
  const out = {};
  for (const k of REGION_KEYS) out[k] = { x0: regs[k].x0, y0: regs[k].y0, x1: regs[k].x1, y1: regs[k].y1 };
  return out;
}
function sanitizeRegions(regs) {
  if (!regs || typeof regs !== 'object') return null;
  const out = {};
  for (const k of REGION_KEYS) {
    const r = regs[k];
    if (!r || typeof r !== 'object') return null;
    const x0 = NUM(r.x0), y0 = NUM(r.y0), x1 = NUM(r.x1), y1 = NUM(r.y1);
    if (x0 == null || y0 == null || x1 == null || y1 == null) return null;
    if (x0 < 0 || y0 < 0 || x1 > 1 || y1 > 1) return null;
    if (x1 - x0 < 0.005 || y1 - y0 < 0.005) return null;
    out[k] = { x0, y0, x1, y1 };
  }
  return out;
}
function loadSettings() {
  const def = {
    lowSpec: false, sensitivity: 8, lang: 'kor+eng', map: '', tackle: '', memo: '',
    compass: true, regions: cloneRegions(REGION_PRESETS['1920x1080'].regions), preset: '1920x1080',
  };
  try {
    const raw = JSON.parse(localStorage.getItem(LS.settings) || 'null');
    if (!raw || typeof raw !== 'object') return def;
    const out = { ...def };
    out.lowSpec = !!raw.lowSpec;
    out.sensitivity = clamp(Math.round(NUM(raw.sensitivity) != null ? NUM(raw.sensitivity) : 8), 2, 30);
    out.lang = raw.lang === 'eng' ? 'eng' : 'kor+eng';
    out.map = String(raw.map || '').slice(0, 60);
    out.tackle = ['스피닝', '바텀', '텔레스코픽'].includes(raw.tackle) ? raw.tackle : '';
    out.memo = String(raw.memo || '').slice(0, 200);
    out.compass = raw.compass !== false;
    out.regions = sanitizeRegions(raw.regions) || def.regions;
    out.preset = typeof raw.preset === 'string' ? raw.preset : 'custom';
    return out;
  } catch (e) { return def; }
}
function loadHud() {
  const def = { x: null, y: null, direction: null, clock: null, temp: null, wind: null, weather: null, readAt: null, dirSource: null };
  try {
    const raw = JSON.parse(localStorage.getItem(LS.hud) || 'null');
    if (!raw || typeof raw !== 'object') return def;
    return {
      x: numOrNull(raw.x), y: numOrNull(raw.y),
      direction: raw.direction != null && Number.isFinite(+raw.direction) ? ((+raw.direction % 360) + 360) % 360 : null,
      clock: raw.clock || null, temp: numOrNull(raw.temp), wind: numOrNull(raw.wind), weather: raw.weather || null,
      readAt: NUM(raw.readAt), dirSource: raw.dirSource || null,
    };
  } catch (e) { return def; }
}
function sanitizeRecord(r) {
  if (!r || typeof r !== 'object') return null;
  const fish = String(r.fish || '').trim();
  if (!fish) return null;
  let created = new Date(r.createdAt || Date.now());
  if (isNaN(created)) created = new Date();
  return {
    id: String(r.id || uid()),
    createdAt: created.toISOString(),
    realTime: typeof r.realTime === 'string' && r.realTime ? r.realTime : fmtLocal(created),
    fish: fish.slice(0, 60),
    weightG: numOrNull(r.weightG, v => v > 0 && v < 1000000),
    lengthCm: numOrNull(r.lengthCm, v => v > 0 && v < 1000),
    x: numOrNull(r.x), y: numOrNull(r.y),
    direction: r.direction != null && Number.isFinite(+r.direction) ? ((+r.direction % 360) + 360) % 360 : null,
    gameTime: clockText(r.gameTime) || null,
    temp: numOrNull(r.temp), wind: numOrNull(r.wind),
    weather: WEATHERS.includes(r.weather) ? r.weather : (r.weather ? String(r.weather).slice(0, 20) : null),
    map: String(r.map || '').slice(0, 60), tackle: String(r.tackle || '').slice(0, 30),
    memo: String(r.memo || '').slice(0, 200),
    source: ['auto', 'manual', 'demo', 'import'].includes(r.source) ? r.source : 'manual',
    editedAt: r.editedAt || null,
  };
}
function loadRecords() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS.records) || '[]');
    return Array.isArray(raw) ? raw.map(sanitizeRecord).filter(Boolean) : [];
  } catch (e) { return []; }
}
let saveTimer = null;
function saveRecords() {
  try { localStorage.setItem(LS.records, JSON.stringify(state.records)); }
  catch (e) { toast('브라우저 저장 공간이 부족해 기록을 저장하지 못했습니다. JSON으로 백업 후 정리해 주세요.', 'err', 5000); }
}
function saveSettings() {
  try { localStorage.setItem(LS.settings, JSON.stringify(state.settings)); } catch (e) {}
}
function saveSettingsSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveSettings, 250); }
function saveHud() {
  try { localStorage.setItem(LS.hud, JSON.stringify(state.hud)); } catch (e) {}
}

/* --------------------------------------------------------------------------
   6) OCR 텍스트 파싱
   -------------------------------------------------------------------------- */
const NAME_STOP = /^(weight|length|keep|release|take|back|trophy|record|new|personalbest|kg|cm|g|무게|길이|보관|풀어|풀어주기|놓아|놓아주기|살림망|확인|취소|신기록|트로피|최고기록|기록)$/i;

function parseClock(text) {
  const m = String(text || '').match(/\b([01]?\d|2[0-3])\s*[:.]\s*([0-5]\d)\b/);
  if (!m) return null;
  return `${pad2(+m[1])}:${m[2]}`;
}
function parseTemp(text) {
  const t = String(text || '');
  let m = t.match(/(-?\d{1,2}(?:[.,]\d)?)\s*°/) || t.match(/(-?\d{1,3}(?:[.,]\d)?)\s*[cC]\b/);
  if (!m) m = t.match(/\b\d{1,2}\s*[:.]\s*\d{2}\s*[|l!I\s]\s*(-?\d{1,2}[.,]\d)/);
  if (!m) return null;
  const raw = m[1];
  let v = NUM(raw);
  if (v == null) return null;
  if (!/[.,]/.test(raw) && Math.abs(v) >= 10) v = v / 10; // 57 -> 5.7 (소수점을 놓친 경우)
  return Math.abs(v) <= 45 ? Math.round(v * 10) / 10 : null;
}
function parseWind(text) {
  let t = String(text || '');
  // 기온 표시(° / °C)와 시각은 바람 값이 아니다 — 숫자만 남은 경우의 오검출을 막기 위해 먼저 지운다
  const stripped = t.replace(/-?\d{1,2}(?:[.,]\d)?\s*°C?/g, ' ').replace(/-?\d{1,3}[.,]\d\s*[cC]\b/g, ' ').replace(/\b\d{1,2}\s*[:.]\s*\d{2}\b/g, ' ');
  let m = stripped.match(/(\d{1,2}[.,]\d)\s*m\s*(?:\/\s*s)?/i);
  if (m) { const v = NUM(m[1]); return v != null && v >= 0 && v <= 40 ? v : null; }
  m = stripped.match(/(?<![\d.,])(\d)(\d)\s*m/i);
  if (m && !/\d[.,]\d/.test(stripped)) { const v = NUM(m[1] + '.' + m[2]); return v != null && v <= 40 ? v : null; }
  m = stripped.match(/(?<![\d.,])(\d{1,2}[.,]\d)(?![\d.,])/);
  if (m) { const v = NUM(m[1]); return v != null && v >= 0 && v <= 40 ? v : null; }
  return null;
}
function parseCoord(text) {
  const t = String(text || '');
  let m = t.match(/(-?\d{1,4})\s*[:;：|]\s*(-?\d{1,4})\b/);
  if (!m) m = t.match(/\bX\s*[:=]?\s*(-?\d{1,4})[^\d-]+Y\s*[:=]?\s*(-?\d{1,4})\b/i);
  if (!m) return null;
  const x = +m[1], y = +m[2];
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (Math.abs(x) > 5000 || Math.abs(y) > 5000) return null;
  return { x, y };
}
function parseDirection(text) {
  const t = String(text || '');
  let m = t.match(/(\d{1,3})\s*°/);
  if (m) { const d = +m[1]; if (d <= 360) return d % 360; }
  const km = t.match(/(북동|북서|남동|남서|북|동|남|서)/);
  if (km) { const map = { '북': 0, '북동': 45, '동': 90, '남동': 135, '남': 180, '남서': 225, '서': 270, '북서': 315 }; return map[km[1]]; }
  const em = t.match(/\b(NE|NW|SE|SW|N|E|S|W)\b/i);
  if (em) { const map = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 }; return map[em[1].toUpperCase()]; }
  return null;
}
function parseWeather(text) {
  const t = String(text || '');
  const rules = [
    [/천둥|번개|뇌우|thunder|storm/i, '뇌우'],
    [/폭우|호우|downpour|heavy\s*rain/i, '폭우'],
    [/소나기|shower/i, '소나기'],
    [/안개|fog|mist/i, '안개'],
    [/구름\s*조금|약간\s*구름|partly|mostly\s*clear/i, '구름 조금'],
    [/맑|clear|sunny|fair/i, '맑음'],
    [/흐림|구름|overcast|cloud/i, '흐림'],
    [/비|rain/i, '비'],
  ];
  for (const [re, label] of rules) if (re.test(t)) return label;
  return null;
}
function parseWeightG(text) {
  const t = String(text || '').replace(/\bk9\b/gi, 'kg').replace(/，/g, ' ');
  // 공백으로 자리 구분된 그램: "1 234 g", "1 234,5 g"
  let m = t.match(/(?<!\d)(\d{1,3}(?:[ \u00a0]\d{3})+)(?:[.,](\d+))?\s*(?:g|г|q)(?![a-zа-я])/i);
  if (m) {
    const v = NUM(m[1].replace(/[ \u00a0]/g, '') + (m[2] ? '.' + m[2] : ''));
    if (v != null && v > 0 && v < 500000) return Math.round(v);
  }
  m = t.match(/(\d{1,4}(?:[.,]\d{1,3})?)\s*(?:kg|кг)\b/i);
  if (m) { const v = NUM(m[1]); if (v != null && v > 0 && v < 1000) return Math.round(v * 1000); }
  m = t.match(/(?<![kкa-zа-я])(\d{1,6}(?:[.,]\d+)?)\s*(?:g|г|q)(?![a-zа-я])/i);
  if (m) {
    let raw = m[1];
    // "1,234 g" 처럼 쉼표 뒤가 세 자리면 천 단위 구분으로 본다 (유럽식 소수점은 보통 1~2자리)
    if (/^\d{1,3},\d{3}$/.test(raw)) raw = raw.replace(',', '');
    const v = NUM(raw); if (v != null && v > 0 && v < 500000) return Math.round(v);
  }
  return null;
}
function parseLengthCm(text) {
  const m = String(text || '').match(/(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:cm|см)\b/i);
  if (!m) return null;
  const v = NUM(m[1]);
  return v != null && v > 0 && v < 500 ? v : null;
}
function extractFishName(text) {
  const lines = String(text || '').split(/\n+/).map(l => l.replace(/[|│]/g, ' ').trim()).filter(Boolean);
  const cands = [];
  lines.forEach((raw, idx) => {
    let line = raw.replace(/^[\s•·*\-\u2022_~`'"“”‘’\[\](){}<>]+|[\s•·*\-\u2022_~`'"“”‘’\[\](){}<>]+$/g, '').trim();
    if (!line) return;
    line = line.replace(/\d+(?:[.,]\d+)?\s*(?:kg|кг|g|г|cm|см)\b/gi, '').replace(/\s{2,}/g, ' ').trim();
    if (!line) return;
    const letters = (line.match(/[가-힣a-zA-Zа-яА-Я]/g) || []).length;
    const digits = (line.match(/\d/g) || []).length;
    if (letters < 2 || digits > letters) return;
    const norm = line.toLowerCase().replace(/[^0-9a-z가-힣а-я]+/g, '');
    if (!norm || NAME_STOP.test(norm)) return;
    if (/^(weight|length|무게|길이)/i.test(norm)) return;
    // 한 줄이 전부 버튼·라벨 단어이면 어종이 아니다: "Keep Release", "NEW RECORD" 등
    const words = line.toLowerCase().split(/[^0-9a-z가-힣а-я]+/).filter(Boolean);
    if (words.length && words.every(w => NAME_STOP.test(w))) return;
    cands.push({ line: line.replace(/\s+/g, ' ').slice(0, 60), letters, idx });
  });
  if (!cands.length) return null;
  cands.sort((a, b) => b.letters - a.letters || a.idx - b.idx);
  return cands[0].line;
}
function parseCatchText(text) {
  const t = String(text || '').replace(/\bk9\b/gi, 'kg');
  const lengthCm = parseLengthCm(t);
  let weightG = parseWeightG(t);
  // 단위(kg/g)를 놓쳐 읽었을 때: 소수 둘~셋째 자리 수는 무게(kg)일 확률이 높다.
  // 길이와의 밀도가 그럴듯할 때만 무게로 채택한다.
  if (weightG == null) {
    const t2 = t.replace(/\b\d{1,2}\s*[:.]\s*\d{2}\b/g, ' ');
    const m = t2.match(/(?<![\d.,])(\d{1,2}[.,]\d{2,3})(?![\d.,])/);
    if (m && !/°/.test(t2)) {
      const kg = NUM(m[1]);
      if (kg != null && kg >= 0.05 && kg < 200) {
        const g = Math.round(kg * 1000);
        const L = lengthCm != null ? Math.pow(lengthCm, 3) : null;
        const okL = L == null || (g / L >= 0.0008 && g / L <= 0.09);
        if (okL) weightG = g;
      }
    }
  }
  const rawName = extractFishName(t);
  const sn = snapSpecies(rawName);
  return { name: sn.name, rawName: sn.raw, snapped: sn.snapped, matchScore: sn.score || null, weightG, lengthCm };
}

/* 한국어 어종 사전(species-ko.js)으로 이름을 보정한다. 사전이 없으면 원문 그대로. */
function snapSpecies(rawName) {
  if (!rawName) return { name: rawName, raw: rawName, snapped: false, matched: false, score: 0 };
  const sp = window.RF4Species;
  if (!sp || typeof sp.match !== 'function') return { name: rawName, raw: rawName, snapped: false, matched: false, score: 0 };
  try {
    const m = sp.match(rawName);
    const finalName = m.matched ? m.name : rawName;
    return { name: finalName, raw: rawName, snapped: !!(m.matched && finalName !== rawName), matched: !!m.matched, exact: !!m.exact, score: m.score || 0 };
  } catch (e) {
    return { name: rawName, raw: rawName, snapped: false, matched: false, score: 0 };
  }
}
function parseHud(topText, bottomText) {
  const top = String(topText || ''), bot = String(bottomText || '');
  return {
    clock: parseClock(top) || parseClock(bot),
    temp: parseTemp(top) != null ? parseTemp(top) : parseTemp(bot),
    wind: parseWind(top) != null ? parseWind(top) : parseWind(bot),
    weather: parseWeather(top) || parseWeather(bot),
    coord: parseCoord(bot),
    direction: parseDirection(bot),
  };
}

/* --------------------------------------------------------------------------
   7) OCR 엔진 (Tesseract.js, CDN 동적 로드)
   -------------------------------------------------------------------------- */
const OCR = {
  status: 'idle', // idle | loading | ready | busy | error
  errorMsg: '', progress: 0, loading: null, worker: null, lang: null, currentPsm: null,
  queue: [], pumping: false,

  async ensure(lang) {
    lang = lang || state.settings.lang;
    if (this.status === 'ready' && this.lang === lang && this.worker) return;
    if (this.loading) {
      try { await this.loading; } catch (e) { /* 아래에서 상태로 판단 */ }
      if (this.status === 'ready' && this.lang === lang && this.worker) return;
      if (this.status === 'error') throw new Error(this.errorMsg || 'OCR 엔진 오류');
    }
    if (this.status === 'loading' && this.loading) return this.loading;
    this.loading = this._init(lang).catch(err => {
      this.errorMsg = String((err && err.message) || err || '알 수 없는 오류');
      this.status = 'error'; this.progress = 0;
      updateOcrPill();
      throw err;
    }).finally(() => { this.loading = null; });
    return this.loading;
  },

  async _init(lang) {
    this.status = 'loading'; this.progress = 0; this.errorMsg = '';
    updateOcrPill();
    await this._destroyWorker();
    await loadScriptOnce(TESSERACT_CDN);
    if (!window.Tesseract) throw new Error('Tesseract.js 를 불러오지 못했습니다.');
    const w = await window.Tesseract.createWorker(lang, 1, {
      logger: (m) => {
        if (!m) return;
        if (this.status === 'loading' && typeof m.progress === 'number') { this.progress = m.progress; updateOcrPill(); }
      },
    });
    try { await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '300' }); } catch (e) {}
    this.currentPsm = '6';
    this.worker = w; this.lang = lang; this.status = 'ready'; this.progress = 1;
    updateOcrPill();
    logCapture(`OCR 엔진 준비 완료 (${lang === 'eng' ? 'English' : '한국어+English'})`, 'ok');
  },

  async _destroyWorker() {
    if (this.worker) { try { await this.worker.terminate(); } catch (e) {} this.worker = null; }
    this.currentPsm = null;
  },

  async terminate() {
    this.lang = null;
    await this._destroyWorker();
    if (this.status !== 'idle') { this.status = 'idle'; updateOcrPill(); }
  },

  recognize(canvas, priority, opts) {
    // 사용: recognize(canvas, priority, { psm }) — priority 1 이상은 대기열 맨 앞(조과 OCR 우선)
    // psm 을 안 주면 기본 6(여러 줄 블록)으로 되돌린다.
    const p = priority || 0;
    const psm = (opts && opts.psm) ? String(opts.psm) : '6';
    return new Promise((resolve, reject) => {
      const job = { canvas, priority: p, psm, resolve, reject };
      if (p > 0) this.queue.unshift(job); else this.queue.push(job);
      this._pump();
    });
  },

  async _pump() {
    if (this.pumping) return;
    if (!this.worker) {
      try { await this.ensure(); }
      catch (e) { const q = this.queue.splice(0); q.forEach(j => j.reject(e)); return; }
    }
    this.pumping = true;
    while (this.queue.length) {
      const job = this.queue.shift();
      if (!this.worker) { job.reject(new Error('OCR 엔진이 준비되지 않았습니다.')); continue; }
      const prevStatus = this.status;
      if (this.status === 'ready') { this.status = 'busy'; updateOcrPill(); }
      try {
        if (job.psm && this.currentPsm !== job.psm) {
          await this.worker.setParameters({ tessedit_pageseg_mode: job.psm, preserve_interword_spaces: '1', user_defined_dpi: '300' });
          this.currentPsm = job.psm;
        }
        const res = await this.worker.recognize(job.canvas);
        const data = (res && res.data) ? res.data : {};
        job.resolve({ text: String(data.text || '').trim(), confidence: typeof data.confidence === 'number' ? data.confidence : 0 });
      } catch (e) { job.reject(e); }
      finally { try { job.canvas.width = 0; job.canvas.height = 0; } catch (e) {} }
      this.status = prevStatus === 'busy' ? 'ready' : (this.worker ? 'ready' : 'idle');
      updateOcrPill();
    }
    this.pumping = false;
  },
};

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    const found = document.querySelector(`script[data-src="${src}"]`);
    if (found) {
      if (found.dataset.loaded === '1') return resolve();
      found.addEventListener('load', () => resolve(), { once: true });
      found.addEventListener('error', () => reject(new Error('OCR 엔진 스크립트를 불러오지 못했습니다.')), { once: true });
      return;
    }
    const s = document.createElement('script');
    s.src = src; s.async = true; s.dataset.src = src;
    s.onload = () => { s.dataset.loaded = '1'; resolve(); };
    s.onerror = () => { try { s.remove(); } catch (e) {} reject(new Error('OCR 엔진(CDN)을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.')); };
    document.head.appendChild(s);
  });
}
function updateOcrPill() {
  const el = els.pillOcr; if (!el) return;
  el.classList.remove('ok', 'warn', 'err');
  const st = OCR.status;
  if (st === 'loading') { el.textContent = `OCR 준비 중 ${Math.round((OCR.progress || 0) * 100)}%`; el.classList.add('warn'); }
  else if (st === 'ready') { el.textContent = 'OCR 준비됨'; el.classList.add('ok'); }
  else if (st === 'busy') { el.textContent = 'OCR 인식 중…'; el.classList.add('ok'); }
  else if (st === 'error') { el.textContent = 'OCR 오류'; el.classList.add('err'); el.title = OCR.errorMsg || ''; }
  else { el.textContent = 'OCR 대기'; el.title = ''; }
}
let lastOcrErrMsg = '', lastOcrErrAt = 0;
function handleOcrError(err) {
  const msg = String((err && err.message) || err || '알 수 없는 오류');
  OCR.status = 'error'; OCR.errorMsg = msg; updateOcrPill();
  const now = Date.now();
  if (msg !== lastOcrErrMsg || now - lastOcrErrAt > 20000) {
    lastOcrErrMsg = msg; lastOcrErrAt = now;
    logCapture('OCR 오류: ' + msg, 'err');
    toast('OCR 오류: ' + msg, 'err', 4500);
  }
}

/* --------------------------------------------------------------------------
   8) 캔버스 캡처 · 전처리 · 변화 감지
   -------------------------------------------------------------------------- */
function getSourceSize(source) {
  if (!source) return null;
  const w = source.videoWidth || source.naturalWidth || source.width;
  const h = source.videoHeight || source.naturalHeight || source.height;
  return (w && h) ? { w, h } : null;
}
function regionPixelRect(region, W, H) {
  const x0 = clamp(Math.round(region.x0 * W), 0, Math.max(0, W - 2));
  const y0 = clamp(Math.round(region.y0 * H), 0, Math.max(0, H - 2));
  const x1 = clamp(Math.round(region.x1 * W), x0 + 2, W);
  const y1 = clamp(Math.round(region.y1 * H), y0 + 2, H);
  return { sx: x0, sy: y0, sw: x1 - x0, sh: y1 - y0 };
}

const sigCanvas = document.createElement('canvas');
const sigCtx = sigCanvas.getContext('2d', { willReadFrequently: true });
function regionSignature(region, sigW) {
  const src = els.shareVideo; const size = getSourceSize(src); if (!size) return null;
  const { sx, sy, sw, sh } = regionPixelRect(region, size.w, size.h);
  const dw = sigW || 56, dh = Math.max(4, Math.round(sh / sw * dw));
  sigCanvas.width = dw; sigCanvas.height = dh;
  sigCtx.imageSmoothingEnabled = true; sigCtx.imageSmoothingQuality = 'medium';
  try { sigCtx.drawImage(src, sx, sy, sw, sh, 0, 0, dw, dh); } catch (e) { return null; }
  const d = sigCtx.getImageData(0, 0, dw, dh).data;
  const out = new Uint8Array(dw * dh);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) out[p] = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
  return out;
}
function sigDiff(a, b) {
  if (!a || !b || a.length !== b.length) return 255;
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / a.length;
}

function enhanceForOcr(ctx, w, h) {
  const img = ctx.getImageData(0, 0, w, h); const d = img.data; const n = w * h;
  const hist = new Float64Array(256); const lum = new Float32Array(n);
  let sum = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const l = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
    lum[p] = l; hist[l]++; sum += l;
  }
  const mean = sum / n;
  let acc = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= n * 0.02) { lo = i; break; } }
  acc = 0;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= n * 0.98) { hi = i; break; } }
  if (hi - lo < 35) { lo = 0; hi = 255; }
  const inv = mean < 132;
  const range = hi - lo;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let v = (lum[p] - lo) / range; v = v < 0 ? 0 : v > 1 ? 1 : v;
    let out = (v * 255 + 0.5) | 0;
    if (inv) out = 255 - out;
    d[i] = d[i + 1] = d[i + 2] = out; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function prepareOcrCanvas(source, region, kind, variant) {
  const size = getSourceSize(source); if (!size) return null;
  const W = size.w, H = size.h;
  const { sx, sy, sw, sh } = regionPixelRect(region, W, H);
  let scale;
  if (kind === 'catch') scale = variant ? clamp(1750 / sw, 1.5, 2.8) : clamp(1250 / sw, 1.2, 2.4);
  // HUD는 글자가 작으니 2~3배만 키운다 (너무 크면 Tesseract LSTM이 오히려 잘 못 읽음)
  else if (state.settings.lowSpec) scale = clamp(360 / sw, 1.4, 2.4);
  else scale = clamp(460 / sw, 1.6, 3.0);
  if (sw * scale > 1700) scale = 1700 / sw;
  const dw = Math.max(16, Math.round(sw * scale)), dh = Math.max(16, Math.round(sh * scale));
  const canvas = document.createElement('canvas'); canvas.width = dw; canvas.height = dh;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  try { c.drawImage(source, sx, sy, sw, sh, 0, 0, dw, dh); } catch (e) { return null; }
  enhanceForOcr(c, dw, dh);
  return canvas;
}

/* 전처리된(밝은 배경 + 어두운 글자) HUD 캔버스를 가로 줄 단위로 잘라 각각 한 줄 모드(PSM 7)로 읽게 한다.
   여러 줄을 한 덩어리로 읽을 때보다 한글 날씨·숫자 인식률이 훨씬 좋다. */
function splitTextLines(canvas) {
  const w = canvas.width, h = canvas.height;
  if (w < 20 || h < 20) return null;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let data; try { data = ctx.getImageData(0, 0, w, h).data; } catch (e) { return null; }
  // 모서리 픽셀로 배경 밝기 판단 → 배경이 밝으면 어두운 글씨, 배경이 어두우면 밝은 글씨를 ‘잉크’로 본다
  const corner = (idx) => (data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114);
  const bgAvg = (corner(0) + corner((w - 1) * 4) + corner(((h - 1) * w) * 4) + corner(((h - 1) * w + w - 1) * 4)) / 4;
  const inkDark = bgAvg >= 128;
  const ink = new Uint8Array(w * h);
  const rowCount = new Uint32Array(h);
  for (let y = 0; y < h; y++) {
    let c = 0; const off = y * w * 4;
    for (let x = 0; x < w; x++) {
      const i = off + x * 4;
      const l = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      if (inkDark ? l < 128 : l > 128) { ink[y * w + x] = 1; c++; }
    }
    rowCount[y] = c;
  }
  const rowThr = Math.max(2, Math.round(w * 0.008));
  const runs = []; let cur = null, gap = 0;
  for (let y = 0; y < h; y++) {
    if (rowCount[y] >= rowThr) { if (!cur) cur = { y0: y, y1: y }; else cur.y1 = y; gap = 0; }
    else if (cur) { gap++; if (gap > 3) { runs.push(cur); cur = null; gap = 0; } }
  }
  if (cur) runs.push(cur);
  const minH = Math.max(8, Math.round(h * 0.035));
  const lines = runs.filter(r => (r.y1 - r.y0 + 1) >= minH);
  if (!lines.length || lines.length > 10) return null;
  if (lines.length === 1 && (lines[0].y1 - lines[0].y0 + 1) > h * 0.55) return null; // 글자 한 덩어리면 통짜로 읽게 둠
  const out = [];
  for (const r of lines) {
    let x0 = w, x1 = -1;
    for (let y = r.y0; y <= r.y1; y++) for (let x = 0; x < w; x++) if (ink[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
    if (x1 < x0) continue;
    const padX = Math.max(8, Math.round(h * 0.025)), padY = Math.max(7, Math.round((r.y1 - r.y0 + 1) * 0.28));
    const cx0 = Math.max(0, x0 - padX), cx1 = Math.min(w - 1, x1 + padX), cy0 = Math.max(0, r.y0 - padY), cy1 = Math.min(h - 1, r.y1 + padY);
    const lc = document.createElement('canvas'); lc.width = cx1 - cx0 + 1; lc.height = cy1 - cy0 + 1;
    const lctx = lc.getContext('2d');
    lctx.fillStyle = inkDark ? '#ffffff' : '#000000'; lctx.fillRect(0, 0, lc.width, lc.height);
    lctx.drawImage(canvas, cx0, cy0, lc.width, lc.height, 0, 0, lc.width, lc.height);
    out.push(lc);
  }
  return out.length ? out : null;
}

/* HUD 영역 하나를 읽는 공통 함수: 줄이 나뉘면 줄마다 PSM 7, 아니면 통짜 PSM 6 */
async function ocrHudCanvas(canvas) {
  if (!canvas) return { text: '', confidence: 0 };
  const lines = splitTextLines(canvas);
  if (!lines) return OCR.recognize(canvas, 0);
  try { canvas.width = 0; canvas.height = 0; } catch (e) {}
  const parts = []; let confSum = 0, confN = 0;
  for (const lc of lines) {
    try {
      const r = await OCR.recognize(lc, 0, { psm: '7' });
      if (r.text) parts.push(r.text);
      if (r.confidence) { confSum += r.confidence; confN++; }
    } catch (e) { try { lc.width = 0; lc.height = 0; } catch (e2) {} throw e; }
  }
  return { text: parts.join('\n'), confidence: confN ? confSum / confN : 0 };
}

/* 나침반 방향: 파란 N 배지와 빨간 S 배지의 무게중심으로 바라보는 각도(0=북, 시계방향) 계산 */
const compassCanvas = document.createElement('canvas');
const compassCtx = compassCanvas.getContext('2d', { willReadFrequently: true });
function analyzeCompass(source, region) {
  const size = getSourceSize(source); if (!size) return null;
  const { sx, sy, sw, sh } = regionPixelRect(region, size.w, size.h);
  if (sw < 12 || sh < 12) return null;
  const scale = Math.min(1, 420 / sw);
  const cw = Math.max(12, Math.round(sw * scale)), ch = Math.max(12, Math.round(sh * scale));
  compassCanvas.width = cw; compassCanvas.height = ch;
  try { compassCtx.drawImage(source, sx, sy, sw, sh, 0, 0, cw, ch); } catch (e) { return null; }
  const d = compassCtx.getImageData(0, 0, cw, ch).data;
  let bx = 0, by = 0, bn = 0, rx = 0, ry = 0, rn = 0;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const i = (y * cw + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
      if (b > 110 && b - r > 40 && b - g > 16) { bx += x; by += y; bn++; }
      else if (r > 110 && r - g > 45 && r - b > 45) { rx += x; ry += y; rn++; }
    }
  }
  const minPix = Math.max(8, Math.round(cw * ch * 0.0004));
  if (bn < minPix || rn < minPix) return null;
  bx /= bn; by /= bn; rx /= rn; ry /= rn;
  const dx = (bx - rx) / 2, dy = (by - ry) / 2;
  const len = Math.hypot(dx, dy);
  if (len < Math.max(5, cw * 0.07)) return null;
  let heading = Math.atan2(dx, -dy) * 180 / Math.PI;
  if (heading < 0) heading += 360;
  return { heading, bn, rn };
}

/* --------------------------------------------------------------------------
   9) 캡처 루프 · 자동 기록
   -------------------------------------------------------------------------- */
const CAP = {
  active: false, mode: '', stream: null, track: null, demo: null, timer: null,
  frameInfo: '',
  catch: { prev: null, lastSig: null, lastAt: 0, busy: false, pendingAt: 0, motionStart: 0, forcedAt: 0 },
  hud: { prevTop: null, prevBot: null, busy: false, pendingAt: 0, motionStart: 0, lastForced: 0, tentative: {}, promise: null, lastDoneAt: 0, tentRetries: 0 },
  compass: { tentative: null },
  stats: { checks: 0, ocr: 0, hudOcr: 0, skips: 0, saves: 0, startedAt: 0 },
  lastTick: { catch: 0, hud: 0, compass: 0, ui: 0 },
};

function getRegion(k) { return (state.settings.regions && state.settings.regions[k]) || REGION_PRESETS['1920x1080'].regions[k]; }

function resetCaptureSigs() {
  CAP.catch.prev = null; CAP.catch.lastSig = null; CAP.catch.pendingAt = 0; CAP.catch.motionStart = 0;
  CAP.hud.prevTop = null; CAP.hud.prevBot = null; CAP.hud.pendingAt = 0; CAP.hud.motionStart = 0; CAP.hud.tentative = {};
  CAP.hud.lastDoneAt = 0; CAP.hud.tentRetries = 0;
  CAP.compass.tentative = null;
}
function resetCaptureAll() {
  resetCaptureSigs();
  CAP.stats = { checks: 0, ocr: 0, hudOcr: 0, skips: 0, saves: 0, startedAt: performance.now() };
  CAP.lastTick = { catch: 0, hud: 0, compass: 0, ui: 0 };
}

async function startShare(demo) {
  if (CAP.active) return;
  let stream;
  if (demo) {
    try { stream = createDemoStream(); }
    catch (e) { toast('데모 화면을 만들지 못했습니다: ' + (e.message || e), 'err'); return; }
  } else {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      toast('이 브라우저는 화면 공유를 지원하지 않습니다. PC의 Chrome 또는 Edge 최신 버전에서 열어 주세요.', 'err', 5000);
      return;
    }
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 10, max: 15 }, width: { ideal: 3840 }, height: { ideal: 2160 } },
        audio: false, selfBrowserSurface: 'exclude', surfaceSwitching: 'exclude',
      });
    } catch (err) {
      if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) toast('화면 공유가 취소되었습니다.', 'warn');
      else toast('화면 공유를 시작하지 못했습니다: ' + ((err && err.message) || err), 'err', 5000);
      return;
    }
  }
  const track = stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
  if (!track) { toast('공유할 화면 트랙을 찾지 못했습니다.', 'err'); return; }
  CAP.stream = stream; CAP.track = track;
  CAP.demo = (demo && stream._demo) ? stream._demo : null;
  CAP.mode = demo ? 'demo' : 'screen';
  if (!demo) { try { track.contentHint = 'text'; } catch (e) {} }
  const v = els.shareVideo;
  v.srcObject = stream;
  try { await v.play(); } catch (e) {}
  if (!demo && v.videoWidth && v.videoHeight) {
    const autoKey = resolutionPresetKey(v.videoWidth, v.videoHeight);
    if (autoKey && state.settings.preset !== 'custom' && state.settings.preset !== autoKey && REGION_PRESETS[autoKey]) {
      state.settings.regions = cloneRegions(REGION_PRESETS[autoKey].regions);
      state.settings.preset = autoKey;
      saveSettings();
      logCapture(`해상도(${v.videoWidth}×${v.videoHeight})에 맞춰 '${REGION_PRESETS[autoKey].label}' 프리셋을 자동 적용했습니다.`, 'ok');
    }
  }
  track.addEventListener('ended', () => { if (CAP.active) { stopShare('화면 공유가 종료되었습니다.'); } });
  resetCaptureAll();
  CAP.active = true;
  updateShareUI();
  // 첫 HUD 값을 빨리 채워 두기 위해 시작 직후 한 번 읽는다 (이후에는 바뀐 칸만 읽음)
  CAP.initialHudTimer = setTimeout(() => { if (CAP.active && !CAP.hud.busy) runHudOcr(); }, 500);
  logCapture(demo ? '데모 화면 공유를 시작했습니다. 가짜 RF4 화면으로 자동 기록을 연습합니다.' : '화면 공유를 시작했습니다. OCR 엔진을 준비하는 동안 잠시 기다려 주세요.', 'ok');
  OCR.ensure().catch(err => { handleOcrError(err); });
  clearInterval(CAP.timer);
  CAP.timer = setInterval(loopTick, 100);
}

function stopShare(msg) {
  if (!CAP.active && !CAP.stream) return;
  clearInterval(CAP.timer); CAP.timer = null;
  clearTimeout(CAP.initialHudTimer); CAP.initialHudTimer = null;
  if (CAP.demo) { try { CAP.demo.stop(); } catch (e) {} CAP.demo = null; }
  try { if (CAP.track) CAP.track.stop(); } catch (e) {}
  try { if (CAP.stream) CAP.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
  try { els.shareVideo.pause(); } catch (e) {}
  els.shareVideo.srcObject = null;
  CAP.active = false; CAP.stream = null; CAP.track = null; CAP.mode = ''; CAP.frameInfo = '';
  updateShareUI();
  if (msg) logCapture(msg);
}

function onTrackEnded() { if (CAP.active) stopShare('화면 공유가 종료되었습니다.'); }

function loopTick() {
  if (!CAP.active) return;
  const v = els.shareVideo; const now = performance.now();
  if (!v.videoWidth || !v.videoHeight) return;
  CAP.stats.checks++;
  if (now - CAP.lastTick.catch >= 190) { CAP.lastTick.catch = now; checkCatch(now); }
  const hudEvery = state.settings.lowSpec ? 3000 : 1000;
  if (now - CAP.lastTick.hud >= hudEvery) { CAP.lastTick.hud = now; checkHud(now); }
  if (now - CAP.lastTick.compass >= 450 && state.settings.compass) { CAP.lastTick.compass = now; checkCompass(now); }
  if (now - CAP.lastTick.ui >= 1000) { CAP.lastTick.ui = now; renderCaptureStats(); renderHudAge(); }
}

function checkCatch(now) {
  if (CAP.catch.busy) return;
  const sig = regionSignature(getRegion('catch'), 64);
  if (!sig) return;
  const prev = CAP.catch.prev; CAP.catch.prev = sig;
  if (!prev) return;
  const thr = state.settings.sensitivity;
  const d = sigDiff(sig, prev);
  if (d >= thr) {
    CAP.catch.pendingAt = now;
    if (!CAP.catch.motionStart) CAP.catch.motionStart = now;
    if (now - CAP.catch.motionStart > 3500 && now - CAP.catch.forcedAt > 2500) {
      CAP.catch.forcedAt = now; CAP.catch.motionStart = 0; CAP.catch.pendingAt = 0;
      runCatchOcr(sig);
    }
    return;
  }
  if (!CAP.catch.pendingAt) { CAP.stats.skips++; return; }
  if (now - CAP.catch.pendingAt < 350) return;
  CAP.catch.pendingAt = 0; CAP.catch.motionStart = 0;
  if (CAP.catch.lastSig && sigDiff(sig, CAP.catch.lastSig) < Math.max(2, thr * 0.5)) { CAP.stats.skips++; return; }
  runCatchOcr(sig);
}

async function runCatchOcr(sig) {
  if (CAP.catch.busy) return;
  CAP.catch.busy = true; CAP.catch.lastSig = sig; CAP.catch.lastAt = performance.now(); CAP.stats.ocr++;
  try {
    await OCR.ensure();
    const canvas = prepareOcrCanvas(els.shareVideo, getRegion('catch'), 'catch', 0);
    if (!canvas) return;
    let res = await OCR.recognize(canvas, 1);
    let parsed = parseCatchText(res.text);
    // 어종이나 무게를 놓쳤으면 다른 배율로 한 번 더 읽어 본다 (조과 창이 떠 있는 동안)
    if ((!parsed.name || parsed.weightG == null) && CAP.active) {
      const canvas2 = prepareOcrCanvas(els.shareVideo, getRegion('catch'), 'catch', 1);
      if (canvas2) {
        const res2 = await OCR.recognize(canvas2, 1);
        const parsed2 = parseCatchText(res2.text);
        const score = p => (p.name ? 1 : 0) + (p.weightG != null ? 1 : 0) + (p.lengthCm != null ? 1 : 0);
        if (score(parsed2) > score(parsed)) { res = res2; parsed = parsed2; }
      }
    }
    state.lastOcr = { kind: 'catch', text: res.text, parsed, confidence: res.confidence, at: Date.now() };
    renderLastOcr();
    if (parsed.name && parsed.weightG != null) {
      // HUD 값을 최근에 읽은 적이 없으면 지금 읽어서 함께 저장한다.
      // 값이 바뀐 직후라 ‘두 번 확인’ 대기 중이면 한 번 더 읽어 확인을 끝낸다.
      if (!state.hud.readAt || Date.now() - state.hud.readAt > 3500) {
        try { await ensureFreshHudForCatch(); } catch (e) {}
      }
      const rec = addAutoRecord(parsed);
      if (rec) {
        CAP.stats.saves++;
        const snapNote = parsed.snapped ? ` (어종 보정: “${parsed.rawName}” → “${parsed.name}”)` : '';
        logCapture(`기록 저장: ${rec.fish} ${fmtW(rec.weightG)}${rec.lengthCm != null ? ' · ' + rec.lengthCm + ' cm' : ''} · ${coordText(rec.x, rec.y)}${snapNote}`, 'ok');
        toast(`자동 기록: ${rec.fish} ${fmtW(rec.weightG)}${parsed.snapped ? ' · 어종 자동 보정' : ''}`, 'ok');
      } else {
        logCapture('방금 저장한 조과와 같아 건너뛰었습니다.');
      }
    } else {
      const preview = res.text ? `“${collapse(res.text).slice(0, 46)}”` : '(글자 없음)';
      logCapture(`조과 창 글자를 읽었지만 어종·무게를 확정하지 못했어요: ${preview}`);
    }
  } catch (err) { handleOcrError(err); }
  finally { CAP.catch.busy = false; }
}

function checkHud(now) {
  if (CAP.hud.busy) return;
  const topSig = regionSignature(getRegion('hudTop'), 72);
  const botSig = regionSignature(getRegion('hudBottom'), 56);
  if (!topSig || !botSig) return;
  const pt = CAP.hud.prevTop, pb = CAP.hud.prevBot;
  CAP.hud.prevTop = topSig; CAP.hud.prevBot = botSig;
  if (!pt || !pb) return;
  const thr = clamp(state.settings.sensitivity * 0.7, 3, 12);
  const topChanged = sigDiff(topSig, pt) >= thr;
  const botChanged = sigDiff(botSig, pb) >= thr;
  if (topChanged || botChanged) {
    CAP.hud.pendingAt = now;
    CAP.hud.tentRetries = 0;
    if (!CAP.hud.motionStart) CAP.hud.motionStart = now;
    if (now - CAP.hud.motionStart > 7000 && now - CAP.hud.lastForced > 3000) {
      CAP.hud.lastForced = now; CAP.hud.motionStart = 0; CAP.hud.pendingAt = 0;
      runHudOcr();
    }
    return;
  }
  if (!CAP.hud.pendingAt) {
    // 값이 바뀐 뒤 ‘두 번 연속 같은 값’을 기다리는 중이면 한 번 더 읽어 확인을 끝낸다 (최대 2번)
    if (Object.keys(CAP.hud.tentative).length && now - CAP.hud.lastDoneAt > 1100 && CAP.hud.tentRetries < 2) {
      CAP.hud.tentRetries++;
      runHudOcr();
    }
    return;
  }
  if (now - CAP.hud.pendingAt < 250) return;
  CAP.hud.pendingAt = 0; CAP.hud.motionStart = 0;
  runHudOcr();
}

function runHudOcr() {
  if (CAP.hud.busy) return CAP.hud.promise || Promise.resolve();
  CAP.hud.busy = true; CAP.stats.hudOcr++;
  CAP.hud.promise = (async () => {
    try {
      await OCR.ensure();
      const v = els.shareVideo;
      const topRes = await ocrHudCanvas(prepareOcrCanvas(v, getRegion('hudTop'), 'hud'));
      const botRes = await ocrHudCanvas(prepareOcrCanvas(v, getRegion('hudBottom'), 'hud'));
      const parsed = parseHud(topRes.text, botRes.text);
      state.lastHudOcr = { top: topRes.text, bottom: botRes.text, parsed, at: Date.now() };
      applyHudParsed(parsed, false);
    } catch (err) { handleOcrError(err); }
    finally {
      CAP.hud.busy = false; CAP.hud.promise = null;
      CAP.hud.lastDoneAt = performance.now();
      if (!Object.keys(CAP.hud.tentative).length) CAP.hud.tentRetries = 0;
    }
  })();
  return CAP.hud.promise;
}

async function ensureFreshHudForCatch() {
  await runHudOcr();
  const needMore = Object.keys(CAP.hud.tentative).length > 0 || !state.hud.readAt || Date.now() - state.hud.readAt > 3500;
  if (needMore) {
    await new Promise(r => setTimeout(r, 140));
    await runHudOcr();
  }
}

function applyHudParsed(p, direct) {
  const h = state.hud; const tent = CAP.hud.tentative; let touched = false, any = false;
  const eq1 = (a, b) => a === b;
  const conf = (key, val, eq) => {
    if (val == null) return;
    any = true;
    if (eq(h[key], val)) return;
    // 이전 값이 없으면 첫 인식이라도 받아들인다. 기존 값과 다를 때만 두 번 연속 같은 값이어야 바꿈.
    if (direct || h[key] == null) { h[key] = val; touched = true; delete tent[key]; return; }
    if (tent[key] != null && eq(tent[key], val)) { h[key] = val; touched = true; delete tent[key]; }
    else tent[key] = val;
  };
  if (p.coord) {
    any = true;
    const { x, y } = p.coord;
    if (h.x === x && h.y === y) { /* 같음 */ }
    else if (direct || h.x == null || h.y == null) { h.x = x; h.y = y; touched = true; delete tent.coord; }
    else if (tent.coord && tent.coord.x === x && tent.coord.y === y) { h.x = x; h.y = y; touched = true; delete tent.coord; }
    else tent.coord = { x, y };
  }
  conf('clock', p.clock, eq1);
  conf('weather', p.weather, eq1);
  conf('temp', p.temp, (a, b) => a != null && b != null && Math.abs(a - b) < 0.11);
  conf('wind', p.wind, (a, b) => a != null && b != null && Math.abs(a - b) < 0.11);
  if (p.direction != null) conf('direction', Math.round(p.direction) % 360, (a, b) => a != null && b != null && angleDiff(a, b) <= 10);
  // 실제로 값이 반영됐거나, 값이 모두 기존과 같아 확인된 경우에만 ‘읽은 시각’을 갱신한다.
  // (확인 대기 중인 후보만 있을 때 갱신하면, 낡은 값으로 조과를 저장하게 된다)
  if (touched || (any && !Object.keys(tent).length)) h.readAt = Date.now();
  if (any) { saveHud(); renderHud(); drawMap(); }
  return touched;
}

function checkCompass(now) {
  const res = analyzeCompass(els.shareVideo, getRegion('compass'));
  if (!res) { CAP.compass.tentative = null; return; }
  const h = state.hud;
  const same = (a, b) => a != null && b != null && angleDiff(a, b) <= 10;
  if (same(h.direction, res.heading)) { return; }
  if (same(CAP.compass.tentative, res.heading)) {
    // 나침반은 매 틱마다 갱신되므로 HUD ‘읽은 시각(readAt)’은 건드리지 않는다 (조과 저장 시 HUD 신선도 판단용)
    h.direction = Math.round(res.heading) % 360; h.dirSource = 'compass';
    CAP.compass.tentative = null;
    saveHud(); renderHud(); drawMap();
    logCapture(`방향 인식: ${Math.round(h.direction)}° ${compassLabel(h.direction)}`);
  } else {
    CAP.compass.tentative = res.heading;
  }
}

function addAutoRecord(parsed) {
  const now = Date.now();
  const norm = s => String(s || '').toLowerCase().replace(/[^0-9a-z가-힣а-я]+/g, '');
  const recent = state.records.find(r => r.source === 'auto' && norm(r.fish) === norm(parsed.name) && r.weightG === parsed.weightG && now - Date.parse(r.createdAt) < 15000);
  if (recent) return null;
  const h = state.hud;
  const rec = {
    fish: parsed.name, weightG: parsed.weightG, lengthCm: parsed.lengthCm,
    x: h.x, y: h.y, direction: h.direction, gameTime: h.clock, temp: h.temp, wind: h.wind, weather: h.weather,
    map: state.settings.map || '', tackle: state.settings.tackle || '', memo: state.settings.memo || '',
    source: 'auto',
  };
  return addRecord(rec, true);
}

async function readNow() {
  if (!CAP.active) { toast('먼저 게임 화면 공유를 시작하세요.', 'warn'); return; }
  try {
    await OCR.ensure();
    const v = els.shareVideo;
    if (!v.videoWidth) { toast('공유 화면이 아직 준비되지 않았습니다.', 'warn'); return; }
    const topRes = await ocrHudCanvas(prepareOcrCanvas(v, getRegion('hudTop'), 'hud'));
    const botRes = await ocrHudCanvas(prepareOcrCanvas(v, getRegion('hudBottom'), 'hud'));
    const hp = parseHud(topRes.text, botRes.text);
    applyHudParsed(hp, true);
    const comp = analyzeCompass(v, getRegion('compass'));
    if (comp) { state.hud.direction = Math.round(comp.heading) % 360; saveHud(); renderHud(); drawMap(); }
    const cc = prepareOcrCanvas(v, getRegion('catch'), 'catch');
    const cr = cc ? await OCR.recognize(cc, 1) : { text: '', confidence: 0 };
    const cp = parseCatchText(cr.text);
    state.lastOcr = {
      kind: 'catch', text: cr.text, parsed: cp, confidence: cr.confidence, at: Date.now(),
      hud: { coord: hp.coord, direction: state.hud.direction, clock: hp.clock, temp: hp.temp, wind: hp.wind, weather: hp.weather },
    };
    renderLastOcr();
    const ok = !!(cp.name || cp.weightG != null);
    logCapture(`한 번 읽기: ${cp.name || '어종 ?'} ${cp.weightG != null ? fmtW(cp.weightG) : ''}`.trim(), ok ? 'ok' : undefined);
    toast(ok ? `읽음: ${cp.name || '?'} ${cp.weightG != null ? fmtW(cp.weightG) : ''}`.trim() : '글자를 읽었지만 조과를 확정하지 못했어요. 원문을 확인하세요.', ok ? 'ok' : 'warn');
  } catch (err) { handleOcrError(err); }
}

/* --------------------------------------------------------------------------
   10) 공유 UI · HUD 표시
   -------------------------------------------------------------------------- */
function updateShareUI() {
  const active = CAP.active, demo = CAP.mode === 'demo';
  const btn = els.btnShare;
  if (active) { btn.textContent = '■ 공유 중지'; btn.classList.remove('pri'); btn.classList.add('danger'); }
  else { btn.textContent = '📺 게임 화면 공유 시작'; btn.classList.add('pri'); btn.classList.remove('danger'); }
  els.btnDemo.disabled = active;
  els.btnDemo.textContent = active && demo ? '🎬 데모 화면 공유 중…' : '🎬 데모 화면으로 연습하기';
  const dot = els.captureDot;
  dot.className = 'rec-dot' + (active ? (demo ? ' demo' : ' active') : '');
  dot.title = active ? (demo ? '데모 화면 기록 중' : '화면 공유 중') : '자동 기록 꺼짐';
  const pill = els.pillShare;
  if (active) {
    pill.textContent = (demo ? '데모 화면 공유 중' : '화면 공유 중') + (CAP.frameInfo ? ' · ' + CAP.frameInfo : '');
    pill.className = 'pill live';
  } else {
    pill.textContent = '화면 공유 꺼짐'; pill.className = 'pill';
  }
  renderCaptureStats();
}
function renderCaptureStats() {
  const v = els.shareVideo;
  if (!CAP.active) { els.captureStats.textContent = '아직 화면을 공유하지 않았습니다.'; return; }
  const w = v.videoWidth, h = v.videoHeight;
  if (w && h) {
    CAP.frameInfo = `${w}×${h}`;
    els.pillShare.textContent = (CAP.mode === 'demo' ? '데모 화면 공유 중 · ' : '화면 공유 중 · ') + CAP.frameInfo;
  }
  const s = CAP.stats;
  const modeTxt = state.settings.lowSpec ? '저사양 모드 · 조과 5fps · HUD 3초' : '일반 모드 · 조과 5fps · HUD 1초';
  els.captureStats.innerHTML = `${CAP.mode === 'demo' ? '데모' : '화면'} ${CAP.frameInfo || '—'} · ${modeTxt}<br>확인 ${s.checks}회 · OCR ${s.ocr + s.hudOcr}회(조과 ${s.ocr} · HUD ${s.hudOcr}) · 건너뜀 ${s.skips} · 저장 ${s.saves}`;
}

function renderHud() {
  const h = state.hud;
  const chips = [
    ['위치', h.x != null && h.y != null ? `${fmtCoordNum(h.x)}:${fmtCoordNum(h.y)}` : null],
    ['방향', h.direction != null ? `${Math.round(h.direction)}° ${compassLabel(h.direction)}` : null],
    ['시간', h.clock || null],
    ['기온', h.temp != null ? `${h.temp}°C` : null],
    ['바람', h.wind != null ? `${h.wind} m/s` : null],
    ['날씨', h.weather || null],
  ];
  els.hudChips.innerHTML = chips.map(([k, v]) => `<span class="hud-chip${v == null ? ' blank' : ''}"><b>${k}</b>${esc(v == null ? '—' : String(v))}</span>`).join('');
  els.mapHud.textContent = (h.x != null && h.y != null)
    ? `현재 위치 ${fmtCoordNum(h.x)}:${fmtCoordNum(h.y)}${h.direction != null ? ` · ${Math.round(h.direction)}° ${compassLabel(h.direction)}` : ' · 방향 —'}`
    : '현재 위치 — (HUD 또는 직접 입력)';
  const sync = (el, val) => { if (el && document.activeElement !== el) el.value = val == null ? '' : val; };
  sync(els.hudX, h.x); sync(els.hudY, h.y); sync(els.hudDir, h.direction != null ? Math.round(h.direction) : null);
  sync(els.hudClock, h.clock); sync(els.hudTemp, h.temp); sync(els.hudWind, h.wind);
  if (els.hudWeather && document.activeElement !== els.hudWeather) els.hudWeather.value = h.weather && WEATHERS.includes(h.weather) ? h.weather : '';
  renderHudAge();
}
function renderHudAge() {
  if (!els.hudAge) return;
  els.hudAge.textContent = state.hud.readAt ? `${timeAgo(Date.now() - state.hud.readAt)} 읽음` : '—';
}

/* --------------------------------------------------------------------------
   11) 지도
   -------------------------------------------------------------------------- */
const map = {
  wrap: null, canvas: null, ctx: null, CSSW: 0, CSSH: 0, dpr: 1, ro: null,
  view: { scale: 5, ox: 0, oy: 0 }, fitScale: 5, fitted: false,
  drag: null, hover: null,
};
function worldToScreen(x, y) { const v = map.view; return { x: v.ox + x * v.scale, y: v.oy - y * v.scale }; }
function resizeMapCanvas() {
  if (!map.wrap || !map.canvas) return;
  const rect = map.wrap.getBoundingClientRect();
  const w = Math.max(120, Math.round(rect.width)), h = Math.max(120, Math.round(rect.height));
  const dpr = window.devicePixelRatio || 1;
  map.CSSW = w; map.CSSH = h; map.dpr = dpr;
  map.canvas.width = Math.round(w * dpr); map.canvas.height = Math.round(h * dpr);
  map.ctx = map.canvas.getContext('2d');
  map.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function matchSearch(r, q) {
  if (!q) return true;
  q = String(q).trim().toLowerCase(); if (!q) return true;
  return [r.fish, r.memo, r.map, r.tackle, r.weather, r.gameTime].some(v => String(v || '').toLowerCase().includes(q));
}
function getMapPoints() {
  const f = state.filters, place = state.mapPlace || '';
  return state.records.filter(r =>
    r.x != null && r.y != null &&
    (!place || (r.map || '') === place) &&
    (!f.species || r.fish === f.species) &&
    (!f.weather || r.weather === f.weather) &&
    matchSearch(r, f.q));
}
function fitMap() {
  if (!map.CSSW) return;
  const W = map.CSSW, H = map.CSSH;
  const pts = getMapPoints();
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const add = (x, y) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); };
  for (const r of pts) add(r.x, r.y);
  const h = state.hud;
  if (h.x != null && h.y != null) add(h.x, h.y);
  if (!pts.length && (h.x == null || h.y == null)) { minX = 0; maxX = 100; minY = 0; maxY = 100; }
  let sx = maxX - minX, sy = maxY - minY;
  if (sx < 10) { const c = (minX + maxX) / 2; minX = c - 5; maxX = c + 5; sx = 10; }
  if (sy < 10) { const c = (minY + maxY) / 2; minY = c - 5; maxY = c + 5; sy = 10; }
  const pad = 1.28;
  const scale = Math.max(0.001, Math.min(W / (sx * pad), H / (sy * pad)));
  map.view.scale = scale; map.fitScale = scale;
  map.view.ox = W / 2 - (minX + maxX) / 2 * scale;
  map.view.oy = H / 2 + (minY + maxY) / 2 * scale;
  map.fitted = true;
  drawMap();
}
function niceStep(raw) {
  const p = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const n = raw / p;
  let m = 1; if (n > 5) m = 10; else if (n > 2) m = 5; else if (n > 1) m = 2;
  return m * p;
}
function fmtAxis(v, step) {
  if (Math.abs(v) < 1e-9) return '0';
  const dec = step < 1 ? Math.min(3, Math.max(0, Math.ceil(-Math.log10(step) - 1e-9))) : 0;
  return v.toFixed(dec).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}
function drawMapGrid(ctx, W, H, v) {
  const step = niceStep(76 / v.scale);
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,.06)';
  ctx.fillStyle = 'rgba(150,176,184,.62)';
  ctx.font = '10.5px ui-monospace, Consolas, monospace';
  const xMin = (0 - v.ox) / v.scale, xMax = (W - v.ox) / v.scale;
  const yMax = (v.oy - 0) / v.scale, yMin = (v.oy - H) / v.scale;
  const startX = Math.ceil(xMin / step) * step, startY = Math.ceil(yMin / step) * step;
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  let guard = 0;
  for (let x = startX; x <= xMax + 1e-9 && guard++ < 200; x += step) {
    const sx = Math.round(v.ox + x * v.scale) + 0.5;
    ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, H - 16); ctx.stroke();
    ctx.fillText(fmtAxis(x, step), sx, H - 3);
  }
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  guard = 0;
  for (let y = startY; y <= yMax + 1e-9 && guard++ < 200; y += step) {
    const sy = Math.round(v.oy - y * v.scale) + 0.5;
    ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W, sy); ctx.stroke();
    if (Math.abs(sy - H / 2) > 10) ctx.fillText(fmtAxis(y, step), 6, sy - 8);
  }
  ctx.restore();
}
function drawNorthMark(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,17,22,.72)'; roundRect(ctx, 8, 8, 36, 34, 8); ctx.fill();
  ctx.fillStyle = 'rgba(150,176,184,.9)'; ctx.font = '700 11px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.fillText('N', 26, 11);
  ctx.strokeStyle = '#f6b542'; ctx.fillStyle = '#f6b542'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(26, 36); ctx.lineTo(26, 25); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(26, 22); ctx.lineTo(22, 28); ctx.lineTo(30, 28); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawCurrentPos(ctx, W, H) {
  const h = state.hud; if (h.x == null || h.y == null) return;
  const p = worldToScreen(h.x, h.y);
  const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 34);
  g.addColorStop(0, 'rgba(255,225,77,.34)'); g.addColorStop(1, 'rgba(255,225,77,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 34, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,225,77,.5)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
  if (h.direction != null) {
    const ang = (h.direction - 90) * Math.PI / 180;
    const len = 36;
    ctx.strokeStyle = '#ffe14d'; ctx.fillStyle = '#ffe14d'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x + Math.cos(ang) * 9, p.y + Math.sin(ang) * 9);
    ctx.lineTo(p.x + Math.cos(ang) * len, p.y + Math.sin(ang) * len); ctx.stroke();
    const ex = p.x + Math.cos(ang) * len, ey = p.y + Math.sin(ang) * len;
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(ang) * 4, ey + Math.sin(ang) * 4);
    ctx.lineTo(ex + Math.cos(ang + 2.5) * 8, ey + Math.sin(ang + 2.5) * 8);
    ctx.lineTo(ex + Math.cos(ang - 2.5) * 8, ey + Math.sin(ang - 2.5) * 8);
    ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2); ctx.fillStyle = '#ffe14d'; ctx.fill();
  ctx.lineWidth = 2.2; ctx.strokeStyle = '#0a1418'; ctx.stroke();
  ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2); ctx.fillStyle = '#5c4a00'; ctx.fill();
  const label = `현재 위치 ${fmtCoordNum(h.x)}:${fmtCoordNum(h.y)}${h.direction != null ? ` · ${Math.round(h.direction)}° ${compassLabel(h.direction)}` : ''}`;
  ctx.font = '600 11.5px "Noto Sans KR","Malgun Gothic",sans-serif';
  const tw = ctx.measureText(label).width;
  let lx = p.x + 14, ly = p.y + 10;
  if (lx + tw + 12 > W) lx = p.x - tw - 22;
  if (ly + 20 > H) ly = p.y - 30;
  if (lx < 4) lx = 4; if (ly < 4) ly = 4;
  ctx.fillStyle = 'rgba(7,17,22,.84)'; roundRect(ctx, lx, ly, tw + 12, 20, 6); ctx.fill();
  ctx.fillStyle = '#ffe14d'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, lx + 6, ly + 10.5);
}
function drawMap() {
  const ctx = map.ctx; if (!ctx || !map.CSSW) return;
  const W = map.CSSW, H = map.CSSH; const v = map.view;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0c212b'); bg.addColorStop(1, '#08151a');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  drawMapGrid(ctx, W, H, v);

  const pts = getMapPoints();
  const sorted = pts.slice().sort((a, b) => (b.weightG || 0) - (a.weightG || 0));
  const hoverId = map.hover ? map.hover.id : null;
  for (const r of sorted) {
    const p = worldToScreen(r.x, r.y);
    if (p.x < -20 || p.y < -20 || p.x > W + 20 || p.y > H + 20) continue;
    const rad = weightRadius(r.weightG);
    ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
    ctx.fillStyle = speciesColor(r.fish); ctx.globalAlpha = r.id === state.selectedId ? 1 : .88; ctx.fill(); ctx.globalAlpha = 1;
    if (r.id === state.selectedId || r.id === hoverId) { ctx.lineWidth = 2; ctx.strokeStyle = r.id === state.selectedId ? '#ffffff' : 'rgba(255,255,255,.6)'; ctx.stroke(); }
    else { ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(5,12,16,.78)'; ctx.stroke(); }
  }
  drawCurrentPos(ctx, W, H);
  drawNorthMark(ctx);
  const hasPos = state.hud.x != null && state.hud.y != null;
  if (els.mapEmpty) els.mapEmpty.hidden = pts.length > 0 || hasPos;
}
function zoomMapAt(factor, cx, cy) {
  const v = map.view;
  const minS = (map.fitScale || 1) * 0.25, maxS = (map.fitScale || 1) * 60;
  const ns = clamp(v.scale * factor, minS, maxS); const k = ns / v.scale;
  v.ox = cx - (cx - v.ox) * k; v.oy = cy - (cy - v.oy) * k; v.scale = ns;
  drawMap();
}
function hitTestRecord(mx, my) {
  const pts = getMapPoints(); let best = null, bd = Infinity;
  for (const r of pts) {
    const p = worldToScreen(r.x, r.y);
    const d = Math.hypot(p.x - mx, p.y - my);
    const lim = Math.max(11, weightRadius(r.weightG) + 4);
    if (d <= lim && d < bd) { best = r; bd = d; }
  }
  return best;
}
function showMapTip(r, mx, my) {
  const tip = els.mapTip; if (!tip) return;
  tip.innerHTML =
    `<b><i class="sp-dot" style="background:${speciesColor(r.fish)}"></i>${esc(r.fish)} · ${esc(fmtW(r.weightG))}</b>` +
    `<div>${r.lengthCm != null ? esc(String(r.lengthCm)) + ' cm · ' : ''}${esc(shortTime(r))}${r.gameTime ? ' · 게임 ' + esc(r.gameTime) : ''}</div>` +
    `<div class="tip-dim">${esc(coordText(r.x, r.y))}${r.direction != null ? ' · ' + esc(dirText(r.direction)) : ''}${r.weather ? ' · ' + esc(r.weather) : ''}</div>` +
    ((r.map || r.memo) ? `<div class="tip-dim">${esc([r.map, r.memo].filter(Boolean).join(' · '))}</div>` : '');
  tip.hidden = false;
  const W = els.mapWrap.clientWidth, H = els.mapWrap.clientHeight;
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  let x = mx + 14, y = my + 14;
  if (x + tw > W - 6) x = mx - tw - 12;
  if (y + th > H - 6) y = my - th - 12;
  x = clamp(x, 6, Math.max(6, W - tw - 6)); y = clamp(y, 6, Math.max(6, H - th - 6));
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
function setupMap() {
  map.wrap = els.mapWrap; map.canvas = els.mapCanvas;
  resizeMapCanvas();
  if (typeof ResizeObserver !== 'undefined') {
    map.ro = new ResizeObserver(() => { resizeMapCanvas(); if (!map.fitted) fitMap(); else drawMap(); });
    map.ro.observe(map.wrap);
  }
  const canvas = map.canvas;
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    map.drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: map.view.ox, oy: map.view.oy, moved: false };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    canvas.classList.add('dragging'); els.mapTip.hidden = true;
  });
  canvas.addEventListener('pointermove', e => {
    const rect = canvas.getBoundingClientRect(); const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    if (map.drag && map.drag.id === e.pointerId) {
      const dx = e.clientX - map.drag.sx, dy = e.clientY - map.drag.sy;
      if (Math.abs(dx) + Math.abs(dy) > 3) map.drag.moved = true;
      if (map.drag.moved) { map.view.ox = map.drag.ox + dx; map.view.oy = map.drag.oy + dy; drawMap(); }
      return;
    }
    const hit = hitTestRecord(mx, my);
    if (hit) { const changed = !map.hover || map.hover.id !== hit.id; map.hover = hit; showMapTip(hit, mx, my); if (changed) drawMap(); }
    else if (map.hover) { map.hover = null; els.mapTip.hidden = true; drawMap(); }
  });
  const endDrag = e => {
    if (!map.drag || map.drag.id !== e.pointerId) return;
    const d = map.drag; map.drag = null; canvas.classList.remove('dragging');
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
    if (!d.moved) {
      const rect = canvas.getBoundingClientRect();
      const hit = hitTestRecord(e.clientX - rect.left, e.clientY - rect.top);
      if (hit) selectRecord(hit.id, true);
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => { if (map.drag) { map.drag = null; canvas.classList.remove('dragging'); } });
  canvas.addEventListener('pointerleave', () => { if (map.hover) { map.hover = null; els.mapTip.hidden = true; drawMap(); } });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    zoomMapAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
  }, { passive: false });
  els.mapZoomIn.addEventListener('click', () => zoomMapAt(1.4, map.CSSW / 2, map.CSSH / 2));
  els.mapZoomOut.addEventListener('click', () => zoomMapAt(1 / 1.4, map.CSSW / 2, map.CSSH / 2));
  els.mapFit.addEventListener('click', () => fitMap());
}
function renderLegend() {
  const pts = getMapPoints();
  const counts = new Map();
  for (const r of pts) counts.set(r.fish, (counts.get(r.fish) || 0) + 1);
  const arr = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  let html = `<span class="lg"><i style="background:#ffe14d;box-shadow:0 0 0 1px #0a1418"></i>현재 위치</span>`;
  for (const [fish, n] of arr.slice(0, 6)) html += `<span class="lg"><i style="background:${speciesColor(fish)}"></i>${esc(fish)} ${n}</span>`;
  if (arr.length > 6) html += `<span class="lg">… 외 ${arr.length - 6}종</span>`;
  els.mapLegend.innerHTML = html;
}

/* --------------------------------------------------------------------------
   12) 기록 · 필터 · 통계
   -------------------------------------------------------------------------- */
function addRecord(rec, quiet) {
  const now = new Date();
  const full = {
    id: uid(), createdAt: now.toISOString(), realTime: fmtLocal(now),
    fish: rec.fish, weightG: numOrNull(rec.weightG), lengthCm: numOrNull(rec.lengthCm),
    x: numOrNull(rec.x), y: numOrNull(rec.y),
    direction: rec.direction != null ? normDir(rec.direction) : null,
    gameTime: rec.gameTime || null, temp: numOrNull(rec.temp), wind: numOrNull(rec.wind),
    weather: rec.weather || null, map: rec.map || '', tackle: rec.tackle || '', memo: rec.memo || '',
    source: rec.source || 'manual', editedAt: null,
  };
  state.records.unshift(full);
  saveRecords();
  const wasEmpty = state.records.length === 1;
  refreshAfterDataChange();
  if (wasEmpty) fitMap();
  if (!quiet) logCapture(`수동 기록 추가: ${full.fish} ${fmtW(full.weightG)}`, 'ok');
  return full;
}
function updateRecord(id, patch) {
  const idx = state.records.findIndex(r => r.id === id); if (idx < 0) return;
  const cur = state.records[idx];
  state.records[idx] = {
    ...cur, ...patch,
    weightG: numOrNull(patch.weightG != null ? patch.weightG : cur.weightG),
    lengthCm: numOrNull(patch.lengthCm, v => v > 0 && v < 1000),
    x: numOrNull(patch.x), y: numOrNull(patch.y),
    direction: patch.direction != null ? normDir(patch.direction) : null,
    temp: numOrNull(patch.temp), wind: numOrNull(patch.wind, v => v >= 0 && v <= 50),
    editedAt: new Date().toISOString(),
  };
  state.records[idx] = sanitizeRecord(state.records[idx]) || state.records[idx];
  saveRecords();
  refreshAfterDataChange();
}
function deleteRecord(id) {
  const r = state.records.find(x => x.id === id); if (!r) return;
  if (!window.confirm(`이 기록을 삭제할까요?\n${r.fish} · ${fmtW(r.weightG)} · ${shortTime(r)}`)) return;
  state.records = state.records.filter(x => x.id !== id);
  if (state.selectedId === id) state.selectedId = null;
  if (state.editingId === id) exitEditMode();
  saveRecords(); refreshAfterDataChange();
  toast('기록을 삭제했습니다.', 'ok');
}
function clearAllRecords() {
  if (!state.records.length) return;
  if (!window.confirm(`기록 ${state.records.length}건을 모두 삭제할까요? 되돌릴 수 없습니다.`)) return;
  state.records = []; state.selectedId = null;
  if (state.editingId) exitEditMode();
  saveRecords(); refreshAfterDataChange();
  toast('모든 기록을 삭제했습니다.', 'ok');
}
function refreshAfterDataChange() {
  populateFilterOptions();
  renderTable();
  renderStats();
  renderLegend();
  drawMap();
  renderHeader();
  renderLastOcr();
}
function renderHeader() {
  els.pillCount.textContent = `기록 ${state.records.length}건`;
  try {
    const bytes = new Blob([JSON.stringify(state.records)]).size;
    els.storageInfo.textContent = `저장 ${state.records.length}건 · 약 ${Math.max(1, Math.round(bytes / 1024))} KB`;
  } catch (e) { els.storageInfo.textContent = `저장 ${state.records.length}건`; }
}
function compareSpotKeys(a, b) {
  const [ax, ay] = a.split(':').map(Number), [bx, by] = b.split(':').map(Number);
  return (ax - bx) || (ay - by);
}
function setOptions(sel, allLabel, values, current) {
  sel.innerHTML = [`<option value="">${esc(allLabel)}</option>`].concat(values.map(v => `<option value="${esc(v)}">${esc(v)}</option>`)).join('');
  sel.value = values.includes(current) ? current : '';
  return sel.value;
}
function populateFilterOptions() {
  const species = [...new Set(state.records.map(r => r.fish))].sort((a, b) => a.localeCompare(b, 'ko'));
  state.filters.species = setOptions(els.fSpecies, '모든 어종', species, state.filters.species);
  const spots = [...new Set(state.records.map(coordKey).filter(Boolean))].sort(compareSpotKeys);
  state.filters.spot = setOptions(els.fSpot, '모든 스팟', spots, state.filters.spot);
  const places = [...new Set(state.records.map(r => r.map).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  state.mapPlace = setOptions(els.mapFilter, '모든 장소', places, state.mapPlace);
  els.mapList.innerHTML = places.map(p => `<option value="${esc(p)}"></option>`).join('');
}
function getFilteredRecords() {
  const f = state.filters;
  let list = state.records.filter(r =>
    (!f.species || r.fish === f.species) &&
    (!f.weather || r.weather === f.weather) &&
    (!f.spot || coordKey(r) === f.spot) &&
    matchSearch(r, f.q));
  list = list.slice();
  switch (f.sort) {
    case 'oldest': list.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)); break;
    case 'weightDesc': list.sort((a, b) => (b.weightG ?? -1) - (a.weightG ?? -1)); break;
    case 'weightAsc': list.sort((a, b) => (a.weightG ?? Infinity) - (b.weightG ?? Infinity)); break;
    case 'lengthDesc': list.sort((a, b) => (b.lengthCm ?? -1) - (a.lengthCm ?? -1)); break;
    case 'fish': list.sort((a, b) => a.fish.localeCompare(b.fish, 'ko') || Date.parse(b.createdAt) - Date.parse(a.createdAt)); break;
    default: list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }
  return list;
}
function weatherCellHtml(r) {
  const parts = [];
  if (r.weather) parts.push(esc(r.weather));
  if (r.temp != null) parts.push(`${esc(String(r.temp))}°C`);
  if (r.wind != null) parts.push(`${esc(String(r.wind))} m/s`);
  return parts.length ? parts.join(' <span class="dim">·</span> ') : '—';
}
function rowHtml(r) {
  const sel = r.id === state.selectedId ? ' selected' : '';
  const memo = r.memo ? `<span class="memo-text" title="${esc(r.memo)}">${esc(r.memo)}</span>` : '';
  const place = r.map ? `<span class="place">${esc(r.map)}${r.tackle ? ' · ' + esc(r.tackle) : ''}</span>` : (r.tackle ? `<span class="place">${esc(r.tackle)}</span>` : '');
  return `<tr data-id="${esc(r.id)}" class="${sel}">
    <td class="cell-time" title="${esc(r.realTime)}">${esc(shortTime(r))}<span class="src ${esc(r.source)}">${esc(srcLabel(r.source))}</span></td>
    <td class="cell-fish"><i class="sp-dot" style="background:${speciesColor(r.fish)}"></i>${esc(r.fish)}</td>
    <td class="num cell-weight">${esc(fmtW(r.weightG))}</td>
    <td class="num mono nowrap">${r.lengthCm != null ? esc(String(r.lengthCm)) + ' cm' : '—'}</td>
    <td class="mono nowrap">${esc(coordText(r.x, r.y))}</td>
    <td class="nowrap">${esc(dirText(r.direction))}</td>
    <td class="mono">${esc(r.gameTime || '—')}</td>
    <td class="cell-weather">${weatherCellHtml(r)}</td>
    <td class="cell-memo">${memo}${place}</td>
    <td class="row-actions"><button type="button" class="icon-btn" data-act="edit" title="수정" aria-label="수정">✎</button><button type="button" class="icon-btn danger" data-act="del" title="삭제" aria-label="삭제">✕</button></td>
  </tr>`;
}
function renderTable() {
  const list = getFilteredRecords();
  els.recordsBody.innerHTML = list.map(rowHtml).join('');
  const total = state.records.length;
  const filtered = !!(state.filters.q || state.filters.species || state.filters.spot || state.filters.weather);
  els.recordsTable.hidden = list.length === 0;
  els.recordsEmpty.hidden = list.length > 0;
  if (list.length === 0) {
    if (total === 0) {
      els.recordsEmpty.innerHTML = `<b>아직 기록이 없습니다</b>물고기를 잡으면 자동으로 쌓이고, 오른쪽 ‘기록 추가’ 폼에서 직접 넣을 수도 있어요.<br><button type="button" class="btn small" id="btnDemoLoad">예시 데이터로 둘러보기</button>`;
    } else {
      els.recordsEmpty.innerHTML = `<b>조건에 맞는 기록이 없습니다</b>검색어나 필터를 바꿔 보세요.<br><button type="button" class="btn small" id="btnClearFilters">필터 초기화</button>`;
    }
  }
  els.tableCount.textContent = (filtered && total > 0) ? `전체 ${total}건 중 ${list.length}건 표시` : `전체 ${list.length}건`;
  els.btnClearAll.hidden = total === 0;
  els.pillCount.textContent = `기록 ${total}건`;
}
function selectRecord(id, scroll) {
  state.selectedId = id;
  document.querySelectorAll('#recordsBody tr').forEach(tr => tr.classList.toggle('selected', tr.dataset.id === id));
  if (scroll) {
    try {
      const tr = document.querySelector(`#recordsBody tr[data-id="${window.CSS && CSS.escape ? CSS.escape(id) : id}"]`);
      if (tr) tr.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } catch (e) {}
  }
  drawMap();
}
function renderStats() {
  const list = getFilteredRecords();
  const withW = list.filter(r => r.weightG != null);
  const totalW = withW.reduce((s, r) => s + r.weightG, 0);
  const maxRec = withW.reduce((m, r) => (!m || r.weightG > m.weightG) ? r : m, null);
  const spots = new Set(list.map(coordKey).filter(Boolean));
  const species = new Set(list.map(r => r.fish));
  const chips = [
    { k: '조과 수', v: `${list.length}<small>마리</small>`, s: '' },
    { k: '총 무게', v: totalW ? esc(fmtW(totalW)) : '—', s: withW.length ? `무게 기록 ${withW.length}건` : '무게 없음' },
    { k: '최대 무게', v: maxRec ? esc(fmtW(maxRec.weightG)) : '—', s: maxRec ? maxRec.fish : '' },
    { k: '평균 무게', v: withW.length ? esc(fmtW(totalW / withW.length)) : '—', s: withW.length ? `${withW.length}건 평균` : '' },
    { k: '어종 · 스팟', v: `${species.size}<small>종</small> · ${spots.size}<small>곳</small>`, s: '' },
  ];
  els.statChips.innerHTML = chips.map(c => `<div class="stat-chip"><div class="k">${esc(c.k)}</div><div class="v">${c.v}</div><div class="s">${esc(c.s || '')}</div></div>`).join('');

  const sp = new Map();
  for (const r of list) {
    const a = sp.get(r.fish) || { fish: r.fish, count: 0, maxW: null };
    a.count++;
    if (r.weightG != null) a.maxW = a.maxW == null ? r.weightG : Math.max(a.maxW, r.weightG);
    sp.set(r.fish, a);
  }
  const spArr = [...sp.values()].sort((a, b) => b.count - a.count || (b.maxW ?? 0) - (a.maxW ?? 0));
  const maxCount = spArr.length ? spArr[0].count : 1;
  els.statSpecies.innerHTML = spArr.length
    ? spArr.slice(0, 10).map(a => `<button type="button" class="bar-row" data-stat-species="${esc(a.fish)}">
        <span class="bar-label"><i class="sp-dot" style="background:${speciesColor(a.fish)};margin-right:0"></i>${esc(a.fish)}</span>
        <span class="bar-value">${a.count}마리${a.maxW != null ? ' · 최대 ' + esc(fmtW(a.maxW)) : ''}</span>
        <span class="bar-track"><span class="bar-fill" style="width:${Math.max(6, a.count / maxCount * 100)}%"></span></span>
      </button>`).join('') + (spArr.length > 10 ? `<div class="none">… 외 ${spArr.length - 10}종</div>` : '')
    : '<div class="none">기록이 없습니다.</div>';

  const st = new Map();
  for (const r of list) {
    const k = coordKey(r); if (!k) continue;
    const a = st.get(k) || { key: k, count: 0, maxW: null, fish: new Map() };
    a.count++;
    if (r.weightG != null) a.maxW = a.maxW == null ? r.weightG : Math.max(a.maxW, r.weightG);
    a.fish.set(r.fish, (a.fish.get(r.fish) || 0) + 1);
    st.set(k, a);
  }
  const stArr = [...st.values()].sort((a, b) => b.count - a.count || (b.maxW ?? 0) - (a.maxW ?? 0));
  const maxSt = stArr.length ? stArr[0].count : 1;
  els.statSpots.innerHTML = stArr.length
    ? stArr.slice(0, 10).map(a => {
        const topFish = [...a.fish.entries()].sort((x, y) => y[1] - x[1])[0][0];
        return `<button type="button" class="bar-row" data-stat-spot="${esc(a.key)}">
          <span class="bar-label mono">${esc(a.key)}</span>
          <span class="bar-value">${a.count}마리${a.maxW != null ? ' · 최대 ' + esc(fmtW(a.maxW)) : ''}</span>
          <span class="bar-track"><span class="bar-fill" style="width:${Math.max(6, a.count / maxSt * 100)}%;background:linear-gradient(90deg, var(--teal), #a8f0e4)"></span></span>
          <span class="muted" style="grid-column:1/-1;font-size:10.5px">주로 ${esc(topFish)}</span>
        </button>`;
      }).join('') + (stArr.length > 10 ? `<div class="none">… 외 ${stArr.length - 10}곳</div>` : '')
    : '<div class="none">좌표가 있는 기록이 없습니다.</div>';
}
function focusSpot(key) {
  const [x, y] = key.split(':').map(Number);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !map.CSSW) return;
  map.view.scale = Math.max(map.view.scale, (map.fitScale || 1) * 2.2);
  map.view.ox = map.CSSW / 2 - x * map.view.scale;
  map.view.oy = map.CSSH / 2 + y * map.view.scale;
  drawMap();
}
function resetFilters() {
  state.filters = { q: '', species: '', spot: '', weather: '', sort: state.filters.sort || 'newest' };
  els.fSearch.value = ''; els.fSpecies.value = ''; els.fSpot.value = ''; els.fWeather.value = '';
  renderTable(); renderStats(); renderLegend(); drawMap();
}
function syncFilterView() { renderTable(); renderStats(); renderLegend(); drawMap(); }

/* --------------------------------------------------------------------------
   13) 내보내기 · 가져오기 · 예시 데이터
   -------------------------------------------------------------------------- */
function csvEscape(v) {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function exportCsv() {
  const list = getFilteredRecords();
  if (!list.length) { toast('내보낼 기록이 없습니다.', 'warn'); return; }
  const header = ['id', '실시간', '게임시간', '어종', '무게(g)', '무게(kg)', '길이(cm)', 'X', 'Y', '방향(°)', '방향', '기온(°C)', '바람(m/s)', '날씨', '장소', '낚시종류', '메모', '출처'];
  const rows = list.map(r => [
    r.id, r.realTime, r.gameTime || '', r.fish,
    r.weightG != null ? Math.round(r.weightG) : '',
    r.weightG != null ? +(r.weightG / 1000).toFixed(4) : '',
    r.lengthCm != null ? r.lengthCm : '', r.x != null ? r.x : '', r.y != null ? r.y : '',
    r.direction != null ? Math.round(r.direction) : '', r.direction != null ? compassLabel(r.direction) : '',
    r.temp != null ? r.temp : '', r.wind != null ? r.wind : '', r.weather || '', r.map || '', r.tackle || '', r.memo || '', srcLabel(r.source),
  ]);
  const csv = '\uFEFF' + [header, ...rows].map(row => row.map(csvEscape).join(',')).join('\r\n');
  downloadFile(`rf4-조과-${stamp()}.csv`, csv, 'text/csv;charset=utf-8');
  toast(`CSV로 ${list.length}건을 내보냈습니다.`, 'ok');
}
function exportJson() {
  const list = getFilteredRecords();
  if (!list.length) { toast('내보낼 기록이 없습니다.', 'warn'); return; }
  const payload = { app: 'RF4 조과 기록기', version: APP_VERSION, exportedAt: new Date().toISOString(), count: list.length, records: list };
  downloadFile(`rf4-조과-${stamp()}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  toast(`JSON으로 ${list.length}건을 내보냈습니다.`, 'ok');
}
async function importJsonFile(file) {
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.records) ? data.records : null);
    if (!arr) throw new Error('records 배열을 찾을 수 없습니다');
    const cleaned = arr.map(sanitizeRecord).filter(Boolean);
    if (!cleaned.length) throw new Error('가져올 수 있는 기록이 없습니다');
    if (!window.confirm(`JSON에서 ${cleaned.length}건을 찾았습니다. 기존 기록에 추가할까요?`)) return;
    const existing = new Set(state.records.map(r => r.id));
    let added = 0;
    for (const r of cleaned) {
      if (existing.has(r.id)) r.id = uid();
      existing.add(r.id);
      if (r.source === 'manual') r.source = 'import';
      state.records.push(r); added++;
    }
    state.records.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    saveRecords(); refreshAfterDataChange(); fitMap();
    toast(`JSON에서 ${added}건을 가져왔습니다.`, 'ok');
  } catch (e) { toast('JSON 가져오기 실패: ' + ((e && e.message) || e), 'err', 4500); }
}
function loadDemoRecords() {
  const now = Date.now();
  const base = [
    { minAgo: 18, fish: '비늘 잉어', weightG: 2450, lengthCm: 58, x: 78, y: 112, direction: 135, gameTime: '06:40', temp: 5.4, wind: 3.2, weather: '맑음', map: '모스크바 강', tackle: '바텀', memo: '옥수수 미끼 · 수초 끝자리' },
    { minAgo: 42, fish: '붕어', weightG: 420, lengthCm: 24, x: 80, y: 110, direction: 168, gameTime: '06:52', temp: 5.8, wind: 2.6, weather: '맑음', map: '모스크바 강', tackle: '바텀', memo: '옥수수 미끼' },
    { minAgo: 71, fish: '무지개 송어', weightG: 1360, lengthCm: 44, x: 77, y: 115, direction: 210, gameTime: '07:05', temp: 6.1, wind: 4.1, weather: '흐림', map: '모스크바 강', tackle: '스피닝', memo: '스푼 12g · 흐린 날 활발' },
    { minAgo: 118, fish: '비늘 잉어', weightG: 5120, lengthCm: 74, x: 78, y: 112, direction: 120, gameTime: '05:58', temp: 4.9, wind: 1.8, weather: '안개', map: '모스크바 강', tackle: '바텀', memo: '아침 안개 · 대물' },
    { minAgo: 152, fish: '대서양 고등어', weightG: 980, lengthCm: 38, x: 84, y: 108, direction: 90, gameTime: '05:40', temp: 4.6, wind: 2.2, weather: '안개', map: '모스크바 강', tackle: '스피닝', memo: '미노우 8cm' },
    { minAgo: 191, fish: '대서양 대구', weightG: 3280, lengthCm: 62, x: 84, y: 108, direction: 95, gameTime: '05:22', temp: 4.2, wind: 5.4, weather: '비', map: '모스크바 강', tackle: '바텀', memo: '깊은 구덩이 · 웜' },
    { minAgo: 246, fish: '붕어', weightG: 610, lengthCm: 27, x: 72, y: 118, direction: 240, gameTime: '05:05', temp: 4.0, wind: 3.0, weather: '흐림', map: '모스크바 강', tackle: '텔레스코픽', memo: '떡밥' },
    { minAgo: 303, fish: '비늘 잉어', weightG: 1980, lengthCm: 52, x: 72, y: 118, direction: 255, gameTime: '04:48', temp: 3.8, wind: 2.8, weather: '구름 조금', map: '모스크바 강', tackle: '바텀', memo: '' },
  ];
  for (const b of base) {
    const d = new Date(now - b.minAgo * 60000);
    const rec = sanitizeRecord({ ...b, createdAt: d.toISOString(), realTime: fmtLocal(d), source: 'demo' });
    if (rec) state.records.push(rec);
  }
  state.records.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  state.hud = { x: 78, y: 112, direction: 135, clock: '06:40', temp: 5.4, wind: 3.2, weather: '맑음', readAt: Date.now(), dirSource: 'manual' };
  saveHud(); saveRecords();
  renderHud(); refreshAfterDataChange(); fitMap();
  toast('예시 기록 8건을 넣었습니다. 필요 없으면 ‘전체 삭제’로 지우세요.', 'ok');
}

/* --------------------------------------------------------------------------
   14) 기록 폼 · 마지막 인식
   -------------------------------------------------------------------------- */
function setFormDefaults() {
  els.rfMap.value = state.settings.map || '';
  els.rfTackle.value = state.settings.tackle || '';
  els.rfMemo.value = state.settings.memo || '';
}
function clearMeasureFields() {
  ['rfFish', 'rfWeight', 'rfLength', 'rfX', 'rfY', 'rfDir', 'rfTime', 'rfTemp', 'rfWind'].forEach(id => { els[id].value = ''; });
  els.rfWeightUnit.value = 'g'; els.rfWeather.value = '';
  updateFishHint();
}
function populateFishList() {
  const sp = window.RF4Species;
  if (sp && els.fishList) els.fishList.innerHTML = sp.list.map(n => `<option value="${esc(n)}"></option>`).join('');
  updateFishHint();
}
function fillWeightFields(g) {
  if (g == null) { els.rfWeightUnit.value = 'g'; els.rfWeight.value = ''; return; }
  if (g >= 1000) { els.rfWeightUnit.value = 'kg'; els.rfWeight.value = +(g / 1000).toFixed(3); }
  else { els.rfWeightUnit.value = 'g'; els.rfWeight.value = Math.round(g); }
}
function startEdit(id) {
  const r = state.records.find(x => x.id === id); if (!r) return;
  state.editingId = id;
  els.formTitle.textContent = '기록 수정';
  els.btnCancelEdit.hidden = false; els.rfSubmit.textContent = '수정 저장';
  document.querySelector('.form-card').classList.add('editing');
  els.rfFish.value = r.fish;
  fillWeightFields(r.weightG);
  els.rfLength.value = r.lengthCm != null ? r.lengthCm : '';
  els.rfX.value = r.x != null ? r.x : ''; els.rfY.value = r.y != null ? r.y : '';
  els.rfDir.value = r.direction != null ? Math.round(r.direction) : '';
  els.rfTime.value = r.gameTime || ''; els.rfTemp.value = r.temp != null ? r.temp : ''; els.rfWind.value = r.wind != null ? r.wind : '';
  els.rfWeather.value = WEATHERS.includes(r.weather) ? r.weather : '';
  els.rfMap.value = r.map || ''; els.rfTackle.value = r.tackle || ''; els.rfMemo.value = r.memo || '';
  updateFishHint();
  selectRecord(id, true);
  try { document.querySelector('.form-card').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  try { els.rfFish.focus({ preventScroll: true }); } catch (e) {}
}
function exitEditMode() {
  state.editingId = null;
  els.formTitle.textContent = '기록 추가';
  els.btnCancelEdit.hidden = true; els.rfSubmit.textContent = '기록 저장';
  document.querySelector('.form-card').classList.remove('editing');
  clearMeasureFields(); setFormDefaults();
  renderTable();
}
function onSubmitRecord(e) {
  e.preventDefault();
  let fish = els.rfFish.value.trim();
  let snapMsg = '';
  if (!fish) { toast('어종을 입력해 주세요.', 'warn'); els.rfFish.focus(); return; }
  // 한국어 어종 사전으로 오탈자를 보정한다 (사전에 정확히 없고 비슷한 이름이 있을 때만)
  const sn = snapSpecies(fish);
  if (sn.snapped) { snapMsg = `어종을 사전 이름 “${sn.name}”${roJosa(sn.name)} 맞췄습니다. (입력: “${sn.raw}”)`; fish = sn.name; }
  const wRaw = els.rfWeight.value.trim();
  const wVal = NUM(wRaw);
  if (wVal == null || wVal <= 0) { toast('무게를 0보다 크게 입력해 주세요.', 'warn'); els.rfWeight.focus(); return; }
  const weightG = Math.round(wVal * (els.rfWeightUnit.value === 'kg' ? 1000 : 1));
  const rec = {
    fish,
    weightG,
    lengthCm: numOrNull(els.rfLength.value, v => v > 0 && v < 1000),
    x: numOrNull(els.rfX.value), y: numOrNull(els.rfY.value),
    direction: normDir(els.rfDir.value),
    gameTime: clockText(els.rfTime.value),
    temp: numOrNull(els.rfTemp.value, v => Math.abs(v) <= 60),
    wind: numOrNull(els.rfWind.value, v => v >= 0 && v <= 50),
    weather: els.rfWeather.value || null,
    map: els.rfMap.value.trim(), tackle: els.rfTackle.value, memo: els.rfMemo.value.trim(),
  };
  if (state.editingId) {
    updateRecord(state.editingId, rec);
    exitEditMode();
    toast(snapMsg || '기록을 수정했습니다.', 'ok', snapMsg ? 4000 : 3200);
    logCapture(`기록 수정: ${rec.fish} ${fmtW(weightG)}${snapMsg ? ' (' + snapMsg + ')' : ''}`, 'ok');
  } else {
    addRecord({ ...rec, source: 'manual' });
    els.rfFish.value = ''; els.rfWeight.value = ''; els.rfLength.value = ''; els.rfDir.value = '';
    els.rfTime.value = ''; els.rfTemp.value = ''; els.rfWind.value = ''; els.rfWeather.value = ''; els.rfX.value = ''; els.rfY.value = '';
    updateFishHint();
    toast(snapMsg || '기록을 추가했습니다.', 'ok', snapMsg ? 4000 : 3200);
    try { els.rfFish.focus(); } catch (err) {}
  }
}
function fillFormFromHud() {
  const h = state.hud;
  els.rfX.value = h.x != null ? h.x : ''; els.rfY.value = h.y != null ? h.y : '';
  els.rfDir.value = h.direction != null ? Math.round(h.direction) : '';
  els.rfTime.value = h.clock || ''; els.rfTemp.value = h.temp != null ? h.temp : '';
  els.rfWind.value = h.wind != null ? h.wind : '';
  els.rfWeather.value = WEATHERS.includes(h.weather) ? h.weather : '';
  toast('현재 HUD 값을 폼에 채웠습니다.', 'ok');
}

/* 받침 유무에 따라 ‘으로/로’ 조사를 고른다. */
function roJosa(word) {
  const s = String(word || '').trim();
  if (!s) return '로';
  const code = s.charCodeAt(s.length - 1);
  if (code >= 0xAC00 && code <= 0xD7A3 && ((code - 0xAC00) % 28) !== 0) return '으로';
  return '로';
}

/* 어종 입력칸 아래에 사전 추천(비슷한 어종) 또는 ‘사전 어종 ✓’ 표시를 그린다. */
function updateFishHint() {
  const hint = els.fishHint; if (!hint) return;
  const v = (els.rfFish.value || '').trim();
  if (!v) { hint.innerHTML = `<span class="hint-dim">한국어 어종명 ${window.RF4Species ? window.RF4Species.count : ''}종 사전에서 추천·자동 보정됩니다.</span>`; return; }
  const sp = window.RF4Species;
  if (!sp) { hint.innerHTML = ''; return; }
  const m = sp.match(v);
  if (m && m.exact) {
    hint.innerHTML = (m.name === v) ? `<span class="hint-ok">✓ 사전 어종</span>` : `<span class="hint-ok">✓ 사전 이름: “${esc(m.name)}”</span>`;
    return;
  }
  const sug = sp.suggest(v, 4);
  if (!sug.length) { hint.innerHTML = `<span class="hint-dim">사전에 없는 이름입니다. 그대로 저장할 수 있어요.</span>`; return;
  }
  const auto = m && m.matched && m.changed ? `<span class="hint-ok">저장 시 “${esc(m.name)}”${roJosa(m.name)} 보정</span> ` : '';
  hint.innerHTML = auto + `<span class="hint-dim">사전 추천:</span> ` + sug.map(s => `<button type="button" class="chip-btn" data-fish="${esc(s.name)}">${esc(s.name)}</button>`).join('');
}
function renderLastOcr() {
  const o = state.lastOcr;
  if (!o) {
    els.lastOcrText.textContent = '아직 없음';
    els.lastOcrParsed.innerHTML = ''; els.btnAddFromOcr.disabled = true;
    els.lastOcrRaw.hidden = true; els.lastOcrRaw.textContent = '';
    return;
  }
  const p = o.parsed || {};
  els.lastOcrText.textContent = `${timeAgo(Date.now() - o.at)} · ${o.kind === 'catch' ? '조과 팝업' : '화면'}에서 읽음${o.confidence ? ` · 신뢰도 ${Math.round(o.confidence)}%` : ''}`;
  els.lastOcrParsed.innerHTML =
    `<span class="k">어종</span>${p.name ? `<b>${esc(p.name)}</b>` : '<span class="muted">?</span>'}${p.snapped ? `<span class="snap-note">사전 보정: “${esc(p.rawName)}”</span>` : ''} · ` +
    `<span class="k">무게</span>${p.weightG != null ? `<b>${esc(fmtW(p.weightG))}</b>` : '<span class="muted">?</span>'} · ` +
    `<span class="k">길이</span>${p.lengthCm != null ? `<b>${esc(String(p.lengthCm))} cm</b>` : '<span class="muted">?</span>'}`;
  els.btnAddFromOcr.disabled = !(p.name || p.weightG != null);
  els.lastOcrRaw.hidden = !o.text; els.lastOcrRaw.textContent = o.text || '';
}
function fillFormFromLastOcr() {
  const o = state.lastOcr; if (!o || !o.parsed) return;
  const p = o.parsed;
  if (state.editingId) exitEditMode();
  els.rfFish.value = p.name || '';
  fillWeightFields(p.weightG);
  els.rfLength.value = p.lengthCm != null ? p.lengthCm : '';
  const h = state.hud;
  const src = o.hud ? {
    x: o.hud.coord ? o.hud.coord.x : h.x, y: o.hud.coord ? o.hud.coord.y : h.y,
    direction: o.hud.direction != null ? o.hud.direction : h.direction,
    clock: o.hud.clock || h.clock, temp: o.hud.temp != null ? o.hud.temp : h.temp,
    wind: o.hud.wind != null ? o.hud.wind : h.wind, weather: o.hud.weather || h.weather,
  } : h;
  els.rfX.value = src.x != null ? src.x : ''; els.rfY.value = src.y != null ? src.y : '';
  els.rfDir.value = src.direction != null ? Math.round(src.direction) : '';
  els.rfTime.value = src.clock || ''; els.rfTemp.value = src.temp != null ? src.temp : ''; els.rfWind.value = src.wind != null ? src.wind : '';
  els.rfWeather.value = WEATHERS.includes(src.weather) ? src.weather : '';
  setFormDefaults();
  updateFishHint();
  try { document.querySelector('.form-card').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  toast('인식 결과를 폼에 채웠습니다. 확인하고 저장하세요.', 'ok');
}

/* --------------------------------------------------------------------------
   15) 캘리브레이션 대화상자
   -------------------------------------------------------------------------- */
const CAL = { regions: null, snapshot: null, snapshotFrom: 'none', dirty: false };
function detectPresetKey(regs) {
  for (const key of Object.keys(REGION_PRESETS)) {
    const p = REGION_PRESETS[key].regions; let same = true;
    for (const k of REGION_KEYS) {
      for (const f of ['x0', 'y0', 'x1', 'y1']) if (Math.abs(p[k][f] - regs[k][f]) > 0.0015) { same = false; break; }
      if (!same) break;
    }
    if (same) return key;
  }
  return null;
}
function resolutionPresetKey(w, h) {
  const r = w / h;
  if (r > 2.0) return 'ultrawide';
  if (Math.abs(r - 1.6) < 0.04) return '16:10';
  if (Math.abs(r - 16 / 9) < 0.03) {
    if (w >= 3400) return '3840x2160';
    if (w >= 2200) return '2560x1440';
    return '1920x1080';
  }
  return null;
}
function buildCropBoxes() {
  for (const k of REGION_KEYS) {
    const meta = REGION_META[k];
    const box = document.createElement('div');
    box.className = 'crop-box'; box.dataset.region = k; box.style.setProperty('--c', meta.color);
    box.innerHTML = `<b>${esc(meta.short)}</b>` + ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(h => `<i data-handle="${h}"></i>`).join('');
    box.addEventListener('pointerdown', onCropPointerDown);
    els.calibStage.appendChild(box);
  }
}
function applyBoxStyle(k) {
  const r = CAL.regions && CAL.regions[k]; if (!r) return;
  const box = els.calibStage.querySelector(`.crop-box[data-region="${k}"]`); if (!box) return;
  box.style.left = (r.x0 * 100).toFixed(2) + '%';
  box.style.top = (r.y0 * 100).toFixed(2) + '%';
  box.style.width = ((r.x1 - r.x0) * 100).toFixed(2) + '%';
  box.style.height = ((r.y1 - r.y0) * 100).toFixed(2) + '%';
}
function syncAllBoxes() { for (const k of REGION_KEYS) applyBoxStyle(k); updateCalibFieldInputs(); }
function buildCalibFields() {
  els.calibFields.innerHTML = REGION_KEYS.map(k => {
    const m = REGION_META[k];
    return `<div class="calib-field" data-region="${k}">
      <div class="cf-head"><i style="background:${m.color}"></i>${esc(m.label)}</div>
      <div class="cf-grid">
        <label>좌상 X<input type="number" data-rk="${k}" data-rf="x0" min="0" max="100" step="0.1"></label>
        <label>좌상 Y<input type="number" data-rk="${k}" data-rf="y0" min="0" max="100" step="0.1"></label>
        <label>우하 X<input type="number" data-rk="${k}" data-rf="x1" min="0" max="100" step="0.1"></label>
        <label>우하 Y<input type="number" data-rk="${k}" data-rf="y1" min="0" max="100" step="0.1"></label>
      </div>
      <div class="cf-px" data-px="${k}"></div>
    </div>`;
  }).join('');
  els.calibFields.addEventListener('input', e => {
    const inp = e.target; if (!inp.dataset || !inp.dataset.rk) return;
    const k = inp.dataset.rk, f = inp.dataset.rf; const v = parseFloat(inp.value);
    if (!Number.isFinite(v)) return;
    const r = CAL.regions[k]; let val = clamp(v / 100, 0, 1); const min = 0.02;
    if (f === 'x0') val = Math.min(val, r.x1 - min);
    if (f === 'y0') val = Math.min(val, r.y1 - min);
    if (f === 'x1') val = Math.max(val, r.x0 + min);
    if (f === 'y1') val = Math.max(val, r.y0 + min);
    r[f] = val; applyBoxStyle(k); updateCalibPx(k); markCalibDirty();
  });
}
function updateCalibFieldInputs() {
  if (!CAL.regions) return;
  els.calibFields.querySelectorAll('input[data-rk]').forEach(inp => {
    const k = inp.dataset.rk, f = inp.dataset.rf;
    if (document.activeElement !== inp) inp.value = +(CAL.regions[k][f] * 100).toFixed(1);
  });
  for (const k of REGION_KEYS) updateCalibPx(k);
}
function updateCalibPx(k) {
  const el = els.calibFields.querySelector(`[data-px="${k}"]`); if (!el) return;
  const r = CAL.regions[k];
  const size = CAL.snapshot ? { w: CAL.snapshot.width, h: CAL.snapshot.height } : (els.shareVideo.videoWidth ? { w: els.shareVideo.videoWidth, h: els.shareVideo.videoHeight } : null);
  if (!size) { el.textContent = '픽셀: 화면 공유 후 표시'; return; }
  const x0 = Math.round(r.x0 * size.w), y0 = Math.round(r.y0 * size.h), x1 = Math.round(r.x1 * size.w), y1 = Math.round(r.y1 * size.h);
  el.textContent = `픽셀 ${size.w}×${size.h}: (${x0}, ${y0}) → (${x1}, ${y1}) · ${x1 - x0}×${y1 - y0}`;
}
function markCalibDirty() { CAL.dirty = true; els.calibPreset.value = 'custom'; }
function onCropPointerDown(e) {
  if (!CAL.regions) return;
  const box = e.target.closest('.crop-box'); if (!box) return;
  e.preventDefault(); e.stopPropagation();
  const key = box.dataset.region;
  const handle = (e.target.dataset && e.target.dataset.handle) ? e.target.dataset.handle : 'move';
  const rect = els.calibStage.getBoundingClientRect();
  const start = { cx: e.clientX, cy: e.clientY, w: rect.width, h: rect.height, r: { ...CAL.regions[key] }, handle, key };
  const onMove = ev => {
    const dx = (ev.clientX - start.cx) / start.w, dy = (ev.clientY - start.cy) / start.h;
    const r = { ...start.r }; const min = 0.02;
    if (start.handle === 'move') {
      const w = r.x1 - r.x0, h = r.y1 - r.y0;
      r.x0 = clamp(r.x0 + dx, 0, 1 - w); r.y0 = clamp(r.y0 + dy, 0, 1 - h);
      r.x1 = r.x0 + w; r.y1 = r.y0 + h;
    } else {
      const hd = start.handle;
      if (hd.includes('w')) r.x0 = clamp(r.x0 + dx, 0, r.x1 - min);
      if (hd.includes('e')) r.x1 = clamp(r.x1 + dx, r.x0 + min, 1);
      if (hd.includes('n')) r.y0 = clamp(r.y0 + dy, 0, r.y1 - min);
      if (hd.includes('s')) r.y1 = clamp(r.y1 + dy, r.y0 + min, 1);
    }
    CAL.regions[key] = r; applyBoxStyle(key); updateCalibFieldInputs(); markCalibDirty();
  };
  const onUp = () => {
    window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
  };
  window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
}
function updateCalibFrameInfo() {
  if (CAL.snapshot) els.calibFrameInfo.textContent = `${CAL.snapshot.width}×${CAL.snapshot.height} 화면 기준입니다. 상자를 끌어 옮기고, 모서리·변 손잡이로 크기를 조절한 뒤 ‘이 영역으로 OCR 테스트’로 확인하세요.`;
  else els.calibFrameInfo.textContent = '화면 공유를 시작하면 실제 게임 화면이 여기에 나타납니다. 상자는 지금도 드래그해 옮길 수 있고, ‘샘플 화면으로 테스트’로 연습할 수도 있습니다.';
}
function setCalibSnapshot(canvas, from) {
  CAL.snapshot = canvas; CAL.snapshotFrom = from;
  els.calibBg.width = canvas.width; els.calibBg.height = canvas.height;
  els.calibBg.getContext('2d').drawImage(canvas, 0, 0);
  els.calibEmpty.hidden = true;
  els.calibStage.style.aspectRatio = `${canvas.width} / ${canvas.height}`;
  updateCalibFrameInfo(); updateCalibFieldInputs();
  const key = resolutionPresetKey(canvas.width, canvas.height);
  if (key && !CAL.dirty && els.calibPreset.value === 'custom') els.calibPreset.value = key;
}
function takeCalibSnapshot(silent) {
  const v = els.shareVideo;
  if (CAP.active && v.videoWidth && v.videoHeight) {
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    try { c.getContext('2d').drawImage(v, 0, 0); } catch (e) { return false; }
    setCalibSnapshot(c, 'live');
    if (!silent) toast('현재 화면을 불러왔습니다.', 'ok');
    return true;
  }
  if (!silent) toast('공유 중인 화면이 없습니다. 먼저 화면 공유를 시작하거나 ‘샘플 화면으로 테스트’를 눌러 주세요.', 'warn');
  return false;
}
function openCalib() {
  CAL.regions = cloneRegions(state.settings.regions);
  CAL.snapshot = null; CAL.snapshotFrom = 'none'; CAL.dirty = false;
  // 이전 박스/값 초기화
  els.calibEmpty.hidden = false;
  els.calibBg.width = 1280; els.calibBg.height = 720;
  els.calibStage.style.aspectRatio = '16 / 9';
  els.calibResult.innerHTML = '<span class="muted">아직 테스트하지 않았습니다.</span>';
  els.calibPreset.value = detectPresetKey(CAL.regions) || 'custom';
  if (!els.calibDlg.open) els.calibDlg.showModal();
  syncAllBoxes();
  takeCalibSnapshot(true);
  updateCalibFrameInfo();
}
function applyCalibPreset(key) {
  if (!REGION_PRESETS[key]) { toast('직접 조정한 값이 적용되어 있습니다.', 'warn'); return; }
  CAL.regions = cloneRegions(REGION_PRESETS[key].regions);
  CAL.dirty = false; els.calibPreset.value = key;
  syncAllBoxes();
  toast(REGION_PRESETS[key].label + ' 배치를 적용했습니다.', 'ok');
}
function loadSampleIntoCalib() {
  const c = document.createElement('canvas'); c.width = 1920; c.height = 1080;
  const g = c.getContext('2d');
  drawMockScene(g, 1920, 1080, 0.4, DEMO_SCRIPT[0].fish, DEMO_SCRIPT[0].hud);
  CAL.dirty = false;
  setCalibSnapshot(c, 'sample');
  const key = detectPresetKey(CAL.regions); els.calibPreset.value = key || 'custom';
  toast('샘플 화면을 불러왔습니다. ‘이 영역으로 OCR 테스트’를 눌러 보세요.', 'ok');
}
function resBlock(kind, title, parsedText, raw, conf) {
  const color = REGION_META[kind].color;
  return `<div class="res-block"><h4><i style="background:${color}"></i>${esc(title)}${conf ? ` <span class="muted" style="font-weight:400">· 신뢰도 ${Math.round(conf)}%</span>` : ''}</h4><div class="res-parsed">${esc(parsedText)}</div><pre>${esc(raw || '(읽은 글자 없음)')}</pre></div>`;
}
async function runCalibOcrTest() {
  if (!CAL.snapshot) {
    if (!takeCalibSnapshot(false) || !CAL.snapshot) {
      els.calibResult.innerHTML = '<span class="muted">먼저 화면 공유를 시작하거나 ‘샘플 화면으로 테스트’를 눌러 주세요.</span>';
      return;
    }
  }
  const src = CAL.snapshot;
  els.calibResult.innerHTML = '<span class="muted">OCR 엔진 준비 중… (처음 한 번은 20~60초 걸릴 수 있어요)</span>';
  try { await OCR.ensure(); }
  catch (err) {
    els.calibResult.innerHTML = `<span style="color:var(--red)">${esc((err && err.message) || String(err))}</span>`;
    handleOcrError(err); return;
  }
  els.calibResult.innerHTML = '<span class="muted">글자를 읽는 중…</span>';
  const out = [];
  try {
    const c1 = prepareOcrCanvas(src, CAL.regions.catch, 'catch');
    const r1 = c1 ? await OCR.recognize(c1, 0) : { text: '', confidence: 0 };
    const p1 = parseCatchText(r1.text);
    out.push(resBlock('catch', '조과 팝업', `어종 ${p1.name || '?'} · 무게 ${p1.weightG != null ? fmtW(p1.weightG) : '?'} · 길이 ${p1.lengthCm != null ? p1.lengthCm + ' cm' : '?'}`, r1.text, r1.confidence));

    const r2 = await ocrHudCanvas(prepareOcrCanvas(src, CAL.regions.hudTop, 'hud'));
    const p2 = parseHud(r2.text, '');
    const topParts = [];
    if (p2.clock) topParts.push('시간 ' + p2.clock);
    if (p2.temp != null) topParts.push('기온 ' + p2.temp + '°C');
    if (p2.wind != null) topParts.push('바람 ' + p2.wind + ' m/s');
    if (p2.weather) topParts.push('날씨 ' + p2.weather);
    out.push(resBlock('hudTop', '상단 HUD (시간·기온·바람·날씨)', topParts.join(' · ') || '읽은 값 없음', r2.text, r2.confidence));

    const r3 = await ocrHudCanvas(prepareOcrCanvas(src, CAL.regions.hudBottom, 'hud'));
    const p3 = parseHud('', r3.text);
    const botParts = [];
    if (p3.coord) botParts.push(`좌표 ${p3.coord.x}:${p3.coord.y}`);
    if (p3.direction != null) botParts.push('방향 ' + Math.round(p3.direction) + '°');
    out.push(resBlock('hudBottom', '하단 HUD (좌표)', botParts.join(' · ') || '읽은 값 없음', r3.text, r3.confidence));

    const comp = analyzeCompass(src, CAL.regions.compass);
    out.push(`<div class="res-block"><h4><i style="background:${REGION_META.compass.color}"></i>나침반 (방향)</h4><div class="res-parsed">${comp ? `방향 ${Math.round(comp.heading)}° ${compassLabel(comp.heading)} (파란 픽셀 ${comp.bn} · 빨간 픽셀 ${comp.rn})` : '파란 N · 빨간 S 표시를 찾지 못했습니다. 상자를 나침반 원에 맞춰 주세요.'}</div></div>`);
    els.calibResult.innerHTML = out.join('');
  } catch (err) {
    els.calibResult.innerHTML = `<span style="color:var(--red)">${esc((err && err.message) || String(err))}</span>`;
    handleOcrError(err);
  }
}
function saveCalib() {
  if (!CAL.regions) return;
  state.settings.regions = cloneRegions(CAL.regions);
  state.settings.preset = detectPresetKey(state.settings.regions) || 'custom';
  saveSettings();
  resetCaptureSigs();
  CAL.dirty = false;
  try { els.calibDlg.close(); } catch (e) {}
  toast('화면 영역을 저장했습니다. 이제 자동 기록에 적용됩니다.', 'ok');
  logCapture('화면 캘리브레이션을 저장했습니다.');
}

/* --------------------------------------------------------------------------
   16) 데모 · 샘플 가짜 RF4 화면
   -------------------------------------------------------------------------- */
function demoHudAt(tt) {
  let cur = DEMO_SCRIPT[0];
  for (const e of DEMO_SCRIPT) if (tt >= e.popupFrom - 0.8) cur = e;
  return cur.hud;
}
function drawMockScene(g, W, H, t, fish, hud) {
  const s = W / 1920;
  // 하늘
  let grd = g.createLinearGradient(0, 0, 0, H * 0.52);
  grd.addColorStop(0, '#20323f'); grd.addColorStop(0.6, '#4a6470'); grd.addColorStop(1, '#7f9494');
  g.fillStyle = grd; g.fillRect(0, 0, W, H * 0.52);
  // 먼 언덕
  g.fillStyle = '#22312c';
  g.beginPath();
  g.moveTo(0, H * 0.50);
  g.lineTo(W * 0.10, H * 0.40); g.lineTo(W * 0.22, H * 0.46); g.lineTo(W * 0.36, H * 0.36);
  g.lineTo(W * 0.50, H * 0.44); g.lineTo(W * 0.66, H * 0.34); g.lineTo(W * 0.80, H * 0.43);
  g.lineTo(W * 0.92, H * 0.38); g.lineTo(W, H * 0.44); g.lineTo(W, H * 0.53); g.lineTo(0, H * 0.53);
  g.closePath(); g.fill();
  // 물
  grd = g.createLinearGradient(0, H * 0.50, 0, H);
  grd.addColorStop(0, '#42606b'); grd.addColorStop(0.35, '#2b4854'); grd.addColorStop(1, '#132730');
  g.fillStyle = grd; g.fillRect(0, H * 0.50, W, H * 0.50);
  // 물결
  g.strokeStyle = 'rgba(190,220,225,.10)'; g.lineWidth = 2 * s;
  for (let i = 0; i < 14; i++) {
    const y = H * (0.55 + i * 0.03) + Math.sin(t * 0.8 + i) * 2 * s;
    const x = ((t * 18 * s + i * 173 * s) % (W + 300 * s)) - 150 * s;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + W * 0.12, y); g.stroke();
  }
  // 낚싯대
  g.strokeStyle = 'rgba(15,20,22,.85)'; g.lineWidth = 4 * s;
  g.beginPath(); g.moveTo(W * 0.08, H); g.lineTo(W * 0.30, H * 0.48); g.stroke();
  g.strokeStyle = 'rgba(230,235,230,.45)'; g.lineWidth = 1.5 * s;
  g.beginPath(); g.moveTo(W * 0.30, H * 0.48); g.lineTo(W * 0.46, H * 0.72); g.stroke();

  // ---- 상단 HUD (오른쪽 위) ----
  g.save();
  g.fillStyle = 'rgba(7,14,18,.62)'; g.fillRect(W * 0.895, H * 0.004, W * 0.103, H * 0.124);
  g.fillStyle = '#edf3f1'; g.textAlign = 'left'; g.textBaseline = 'top';
  g.font = `600 ${Math.round(27 * s)}px "Noto Sans CJK KR","Noto Sans KR","Malgun Gothic",sans-serif`;
  g.fillText(hud.clock, W * 0.903, H * 0.010);
  g.fillText(hud.temp, W * 0.903, H * 0.039);
  g.fillText(hud.wind, W * 0.903, H * 0.068);
  g.fillText(hud.weather, W * 0.903, H * 0.097);
  g.restore();

  // ---- 좌표 (오른쪽 아래) ----
  g.save();
  g.fillStyle = 'rgba(7,14,18,.62)'; g.fillRect(W * 0.912, H * 0.904, W * 0.078, H * 0.060);
  g.fillStyle = '#edf3f1'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = `600 ${Math.round(30 * s)}px "Noto Sans CJK KR","Noto Sans KR","Malgun Gothic",sans-serif`;
  g.fillText(hud.coord, W * 0.922, H * 0.936);
  g.restore();

  // ---- 나침반 ----
  g.save();
  const cx = W * 0.905, cy = H * 0.855, R = 44 * s;
  g.fillStyle = 'rgba(7,14,18,.62)'; g.beginPath(); g.arc(cx, cy, R * 1.35, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(210,225,228,.35)'; g.lineWidth = 3 * s; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  const a = (hud.heading || 0) * Math.PI / 180;
  const nx = cx + Math.sin(a) * R, ny = cy - Math.cos(a) * R;
  const sx2 = cx - Math.sin(a) * R, sy2 = cy + Math.cos(a) * R;
  g.fillStyle = '#2f7dff'; g.beginPath(); g.arc(nx, ny, 16 * s, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.font = `800 ${Math.round(19 * s)}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + 1 * s);
  g.fillStyle = '#ff4b45'; g.beginPath(); g.arc(sx2, sy2, 16 * s, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.fillText('S', sx2, sy2 + 1 * s);
  g.fillStyle = 'rgba(230,235,230,.7)'; g.beginPath(); g.arc(cx, cy, 4 * s, 0, Math.PI * 2); g.fill();
  g.restore();

  // ---- 조과 팝업 ----
  if (fish) {
    g.save();
    g.fillStyle = 'rgba(4,9,12,.45)'; g.fillRect(0, 0, W, H);
    const rg = g.createRadialGradient(W / 2, H * 0.45, 40 * s, W / 2, H * 0.45, W * 0.42);
    rg.addColorStop(0, 'rgba(220,235,230,.10)'); rg.addColorStop(1, 'rgba(220,235,230,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'top';
    g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 10 * s; g.shadowOffsetY = 3 * s;
    g.fillStyle = '#f4f8f5';
    g.font = `700 ${Math.round(56 * s)}px "Noto Sans CJK KR","Noto Sans KR","Malgun Gothic",sans-serif`;
    g.fillText(fish.name, W / 2, H * 0.058);
    g.font = `600 ${Math.round(38 * s)}px "Noto Sans CJK KR","Noto Sans KR","Malgun Gothic",sans-serif`;
    g.fillStyle = '#ffe6ad';
    g.fillText(`${fish.weight}  ·  ${fish.length}`, W / 2, H * 0.126);
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.font = `600 ${Math.round(30 * s)}px "Noto Sans CJK KR","Noto Sans KR","Malgun Gothic",sans-serif`;
    const btnY = H * 0.865;
    const drawBtn = (label, bx) => {
      const tw = g.measureText(label).width + 70 * s;
      g.fillStyle = 'rgba(12,22,27,.82)'; roundRect(g, bx - tw / 2, btnY, tw, 62 * s, 12 * s); g.fill();
      g.strokeStyle = 'rgba(235,242,240,.55)'; g.lineWidth = 2 * s; roundRect(g, bx - tw / 2, btnY, tw, 62 * s, 12 * s); g.stroke();
      g.fillStyle = '#eef4f1'; g.textBaseline = 'middle'; g.fillText(label, bx, btnY + 32 * s);
    };
    drawBtn('보관', W / 2 - 120 * s); drawBtn('풀어주기', W / 2 + 120 * s);
    g.restore();
  }
}
function createDemoStream() {
  const W = 1920, H = 1080;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const stream = c.captureStream(10);
  const t0 = performance.now();
  const renderAt = (t) => {
    const tt = t % DEMO_LOOP;
    const hud = demoHudAt(tt);
    const entry = DEMO_SCRIPT.find(e => tt >= e.popupFrom && tt < e.popupTo);
    drawMockScene(g, W, H, t, entry ? entry.fish : null, hud);
  };
  renderAt(0);
  const timer = setInterval(() => renderAt((performance.now() - t0) / 1000), 100);
  stream._demo = { stop() { clearInterval(timer); } };
  return stream;
}

/* --------------------------------------------------------------------------
   17) 이벤트 연결 · 초기화
   -------------------------------------------------------------------------- */
function fillSelects() {
  const opts = '<option value="">선택 안 함</option>' + WEATHERS.map(w => `<option value="${w}">${w}</option>`).join('');
  els.rfWeather.innerHTML = opts;
  els.hudWeather.innerHTML = opts;
  els.fWeather.innerHTML = '<option value="">모든 날씨</option>' + WEATHERS.map(w => `<option value="${w}">${w}</option>`).join('');
}
function applySettingsToUI() {
  els.chkLowSpec.checked = !!state.settings.lowSpec;
  els.rngSens.value = state.settings.sensitivity; els.sensVal.textContent = state.settings.sensitivity;
  els.selLang.value = state.settings.lang;
  els.chkCompass.checked = state.settings.compass !== false;
  setFormDefaults();
}
let filterTimer = null;
function bindEvents() {
  // 상단
  els.btnOpenCalib.addEventListener('click', openCalib);
  els.btnOpenHelp.addEventListener('click', () => els.helpDlg.showModal());
  els.helpClose.addEventListener('click', () => els.helpDlg.close());
  els.helpOk.addEventListener('click', () => els.helpDlg.close());
  els.helpDlg.addEventListener('click', e => { if (e.target === els.helpDlg) els.helpDlg.close(); });

  // 자동 기록
  els.btnShare.addEventListener('click', () => { if (CAP.active) stopShare('공유를 중지했습니다.'); else startShare(false); });
  els.btnDemo.addEventListener('click', () => startShare(true));
  els.chkLowSpec.addEventListener('change', () => {
    state.settings.lowSpec = els.chkLowSpec.checked; saveSettings();
    renderCaptureStats();
    toast(state.settings.lowSpec ? '저사양 모드: HUD를 3초마다 확인하고 OCR 해상도를 낮춥니다.' : '일반 모드로 돌아왔습니다.', 'ok');
  });
  els.rngSens.addEventListener('input', () => {
    state.settings.sensitivity = clamp(Math.round(+els.rngSens.value || 8), 2, 30);
    els.sensVal.textContent = state.settings.sensitivity; saveSettingsSoon();
  });
  els.selLang.addEventListener('change', async () => {
    state.settings.lang = els.selLang.value === 'eng' ? 'eng' : 'kor+eng'; saveSettings();
    try { await OCR.terminate(); } catch (e) {}
    updateOcrPill();
    if (CAP.active || els.calibDlg.open) OCR.ensure(state.settings.lang).catch(handleOcrError);
    toast(state.settings.lang === 'eng' ? 'OCR 언어: English 전용' : 'OCR 언어: 한국어 + English', 'ok');
  });
  els.chkCompass.addEventListener('change', () => {
    state.settings.compass = els.chkCompass.checked; saveSettings();
    CAP.compass.tentative = null;
  });
  els.hudForm.addEventListener('submit', e => {
    e.preventDefault();
    const h = state.hud;
    h.x = numOrNull(els.hudX.value); h.y = numOrNull(els.hudY.value);
    h.direction = normDir(els.hudDir.value);
    h.clock = clockText(els.hudClock.value);
    h.temp = numOrNull(els.hudTemp.value, v => Math.abs(v) <= 60);
    h.wind = numOrNull(els.hudWind.value, v => v >= 0 && v <= 50);
    h.weather = els.hudWeather.value || null;
    h.readAt = Date.now(); h.dirSource = h.direction != null ? 'manual' : null;
    CAP.hud.tentative = {};
    saveHud(); renderHud(); drawMap(); renderLegend();
    toast('현재 HUD 값을 적용했습니다.', 'ok');
  });
  els.btnReadNow.addEventListener('click', readNow);
  els.btnAddFromOcr.addEventListener('click', fillFormFromLastOcr);
  els.shareVideo.addEventListener('resize', () => { if (CAP.active) renderCaptureStats(); });
  els.shareVideo.addEventListener('loadedmetadata', () => { if (CAP.active) { renderCaptureStats(); } });

  // 지도 필터
  els.mapFilter.addEventListener('change', () => { state.mapPlace = els.mapFilter.value; renderLegend(); drawMap(); });

  // 기록 필터
  els.fSearch.addEventListener('input', () => {
    state.filters.q = els.fSearch.value;
    clearTimeout(filterTimer);
    filterTimer = setTimeout(syncFilterView, 120);
  });
  els.fSpecies.addEventListener('change', () => { state.filters.species = els.fSpecies.value; syncFilterView(); });
  els.fSpot.addEventListener('change', () => { state.filters.spot = els.fSpot.value; syncFilterView(); });
  els.fWeather.addEventListener('change', () => { state.filters.weather = els.fWeather.value; syncFilterView(); });
  els.fSort.addEventListener('change', () => { state.filters.sort = els.fSort.value; syncFilterView(); });

  // 표
  els.recordsBody.addEventListener('click', e => {
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    const id = tr.dataset.id;
    const act = e.target.closest('button[data-act]');
    if (act) { if (act.dataset.act === 'edit') startEdit(id); else if (act.dataset.act === 'del') deleteRecord(id); return; }
    selectRecord(id, false);
  });
  els.recordsEmpty.addEventListener('click', e => {
    if (e.target.closest('#btnDemoLoad')) loadDemoRecords();
    else if (e.target.closest('#btnClearFilters')) resetFilters();
  });
  els.btnClearAll.addEventListener('click', clearAllRecords);
  els.btnExportCsv.addEventListener('click', exportCsv);
  els.btnExportJson.addEventListener('click', exportJson);
  els.btnImportJson.addEventListener('click', () => els.importFile.click());
  els.importFile.addEventListener('change', () => {
    const file = els.importFile.files && els.importFile.files[0];
    els.importFile.value = '';
    if (file) importJsonFile(file);
  });

  // 통계 클릭 필터
  els.statSpecies.addEventListener('click', e => {
    const b = e.target.closest('[data-stat-species]'); if (!b) return;
    const v = b.dataset.statSpecies;
    state.filters.species = state.filters.species === v ? '' : v;
    els.fSpecies.value = state.filters.species;
    syncFilterView();
  });
  els.statSpots.addEventListener('click', e => {
    const b = e.target.closest('[data-stat-spot]'); if (!b) return;
    const v = b.dataset.statSpot;
    state.filters.spot = state.filters.spot === v ? '' : v;
    els.fSpot.value = state.filters.spot;
    if (state.filters.spot) focusSpot(state.filters.spot);
    syncFilterView();
  });

  // 기록 폼
  els.recordForm.addEventListener('submit', onSubmitRecord);
  els.btnCancelEdit.addEventListener('click', exitEditMode);
  els.btnFillHud.addEventListener('click', fillFormFromHud);
  els.recordForm.addEventListener('reset', () => {
    setTimeout(() => {
      if (state.editingId) exitEditMode();
      else { clearMeasureFields(); setFormDefaults(); }
    }, 0);
  });
  els.rfMap.addEventListener('input', () => { if (!state.editingId) { state.settings.map = els.rfMap.value.trim(); saveSettingsSoon(); } });
  els.rfTackle.addEventListener('change', () => { if (!state.editingId) { state.settings.tackle = els.rfTackle.value; saveSettings(); } });
  els.rfMemo.addEventListener('input', () => { if (!state.editingId) { state.settings.memo = els.rfMemo.value; saveSettingsSoon(); } });
  els.rfFish.addEventListener('input', updateFishHint);
  els.fishHint.addEventListener('click', e => {
    const b = e.target.closest('button[data-fish]'); if (!b) return;
    els.rfFish.value = b.dataset.fish; updateFishHint();
    try { els.rfFish.focus(); } catch (err) {}
  });

  // 캘리브레이션
  els.calibClose.addEventListener('click', () => els.calibDlg.close());
  els.calibDlg.addEventListener('close', () => { CAL.regions = null; CAL.snapshot = null; CAL.snapshotFrom = 'none'; });
  els.calibDlg.addEventListener('click', e => { if (e.target === els.calibDlg) els.calibDlg.close(); });
  els.calibPreset.addEventListener('change', () => { /* 적용 버튼을 눌러야 적용됨 */ });
  els.calibApplyPreset.addEventListener('click', () => applyCalibPreset(els.calibPreset.value));
  els.calibReset.addEventListener('click', () => { els.calibPreset.value = '1920x1080'; applyCalibPreset('1920x1080'); });
  els.calibRefresh.addEventListener('click', () => takeCalibSnapshot(false));
  els.calibSample.addEventListener('click', loadSampleIntoCalib);
  els.calibOcrTest.addEventListener('click', runCalibOcrTest);
  els.calibSave.addEventListener('click', saveCalib);

  window.addEventListener('beforeunload', () => { try { if (CAP.track) CAP.track.stop(); } catch (e) {} });
}

function init() {
  fillSelects();
  populateFishList();
  buildCropBoxes();
  buildCalibFields();
  applySettingsToUI();
  bindEvents();
  setupMap();
  renderHud();
  refreshAfterDataChange();
  fitMap();
  updateOcrPill();
  renderCaptureStats();
  updateShareUI();
  // HUD 나이 주기 갱신
  setInterval(() => { renderHudAge(); }, 1000);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
