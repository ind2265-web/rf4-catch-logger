/* ==========================================================================
   RF4 조과 스냅 메모장 — 앱 로직 (v2.0.3)

   · OCR( Tesseract.js ) 완전 제거 — 인터넷/CDN 다운로드 없음, 준비 시간 0초
   · 조과 창이 뜨는 순간(또는 F12 스샷이 저장되는 순간) 화면에서 조과 부분만
     픽셀 단위로 잘라(약 10~30ms) WebP 스냅으로 메모장에 저장
   · 📺 자동 인식(화면 공유) · 📸 수동 인식(F12 스샷 폴더 감시 · 직접 열기 · Ctrl+V)
   · 조과 스냅 메모장 · 전체 PNG 시트 저장 · 알림음 ‘띠링~’ · 수역 지도
   · 모든 데이터는 localStorage 에만 저장. 영상·스샷은 어디에도 업로드하지 않음.
   ========================================================================== */
'use strict';

/* --------------------------------------------------------------------------
   1) 상수
   -------------------------------------------------------------------------- */
const APP_VERSION = '2.0.4';
const LS = {
  records: 'rf4catchlog.clips.v2',     // 스냅 목록(인덱스 JSON)
  clipPrefix: 'rf4clip.v2.',           // 스냅 이미지 데이터URL (키 하나에 스냅 하나)
  settings: 'rf4catchlog.settings.v1',
  customMap: 'rf4catchlog.custommap.v1',
};

/* RF4 수역(맵) 18곳. RF4DB 공개 메타데이터의 좌표 범위와 종이 지도 이미지(maps/). */
const RF4_MAPS = [
  { id: 'level_001_lake',            ko: '모기 호수',            en: 'Mosquito Lake',          level: 1,  bounds: [30, 34, 112, 115],      img: 'maps/map_level_001_lake.webp',          aliases: ['Mosquito Lake', '모스키토 호수'] },
  { id: 'level_002_kirzah_river',    ko: '굽이치는 시내',        en: 'Winding Rivulet',        level: 1,  bounds: [45, 54, 142, 151],      img: 'maps/map_level_002_kirzah.webp',        aliases: ['굽이치는 개울', 'Winding Rivulet', 'Kirzah River'] },
  { id: 'level_004_torfyanoe_ozero', ko: '올드 버그 호수',       en: 'Old Burg Lake',          level: 12, bounds: [-2, -2, 83, 83],        img: 'maps/map_level_004_torfyanoe.webp',     aliases: ['Old Burg Lake', 'Old Burg'] },
  { id: 'level_010_belaya',          ko: '벨라야 강',            en: 'Belaya River',           level: 12, bounds: [0, -6, 114, 107],      img: 'maps/map_level_010_belaya.webp',        aliases: ['Belaya River', 'Belaya'] },
  { id: 'level_003_viiveri_lake',    ko: '쿠오리 호수',          en: 'Kuori Lake',             level: 16, bounds: [53, 53, 149, 149],      img: 'maps/map_level_003_viiveri_lake.webp',  aliases: ['Kuori Lake'] },
  { id: 'level_007_grass_lake',      ko: '곰 호수',              en: 'Bear Lake',              level: 18, bounds: [4, 3, 95, 93],         img: 'maps/map_level_007_grass_lake.webp',    aliases: ['Bear Lake'] },
  { id: 'level_005_volhov',          ko: '볼호프 강',            en: 'Volkhov River',          level: 20, bounds: [-9, -8, 210, 208],     img: 'maps/map_level_005_volhov.webp',        aliases: ['Volkhov River', 'Volkhov'] },
  { id: 'level_013_sev_don',         ko: '세베르스키 도네츠 강', en: 'Seversky Donets River',  level: 22, bounds: [5, 4, 196, 195],       img: 'maps/map_level_013_sev_don.webp',       aliases: ['Seversky Donets River', 'Seversky Donets'] },
  { id: 'level_008_sura_river',      ko: '수라 강',              en: 'Sura River',             level: 24, bounds: [-5, -4, 162, 165],     img: 'maps/map_level_008_sura_river.webp',    aliases: ['Sura River', 'Sura'] },
  { id: 'level_006_ladoga',          ko: '라도가 호수',          en: 'Ladoga Lake',            level: 26, bounds: [5, 0, 102, 97],        img: 'maps/map_level_006_ladoga.webp',        aliases: ['Ladoga Lake'] },
  { id: 'level_014_carp_lake',       ko: '엠버 호수',            en: 'The Amber Lake',         level: 26, bounds: [0, 18, 194, 213],      img: 'maps/map_level_014_carp_lake.webp',     aliases: ['Amber Lake', 'The Amber Lake'] },
  { id: 'level_011_ladoga_02',       ko: '라도가 군도',          en: 'Ladoga Archipelago',     level: 27, bounds: [-25, -25, 625, 625],   img: 'maps/map_level_011_ladoga_02.webp',     aliases: ['Ladoga archipelago', 'Ladoga Archipelago'] },
  { id: 'level_009_ahtuba',          ko: '아흐투바 강',          en: 'Akhtuba River',          level: 28, bounds: [-8, -7, 208, 207],     img: 'maps/map_level_009_ahtuba.webp',        aliases: ['악투바 강', 'Akhtuba River', 'Akhtuba'] },
  { id: 'level_018_moskitnoe',       ko: '카퍼 호수',            en: 'Copper Lake',            level: 29, bounds: [23, 23, 78, 78],       img: 'maps/map_level_018_moskitnoe.webp',     aliases: ['코퍼 호수', 'Copper Lake', 'Copper lake'] },
  { id: 'level_015_tunguska',        ko: '로어 퉁구스카 강',     en: 'Lower Tunguska River',   level: 30, bounds: [-10, -10, 251, 251],   img: 'maps/map_level_015_tunguska.webp',      aliases: ['니즈냐야 퉁구스카 강', 'Nizhnyaya Tunguska', 'Lower Tunguska River'] },
  { id: 'level_016_yama',            ko: '야마 강',              en: 'Yama River',             level: 32, bounds: [-12, -12, 310, 311],   img: 'maps/map_level_016_yama.webp',          aliases: ['Yama River', 'Yama'] },
  { id: 'level_012_north_sea',       ko: '노르웨이 해',          en: 'Norwegian Sea',          level: 34, bounds: [-40, -40, 1036, 1036], img: 'maps/map_level_012_north_sea.webp',     aliases: ['Norwegian Sea'] },
  { id: 'level_019_american_pond',   ko: '엘크 호수',            en: 'Elk Lake',               level: 1,  bounds: [38, 38, 162, 162],      img: 'maps/map_level_019_american_pond.webp', aliases: ['Elk Lake'] },
];
const RF4_MAP_BY_ID = new Map(RF4_MAPS.map(m => [m.id, m]));

const REGION_KEYS = ['catch'];
const REGION_META = {
  catch: { label: '조과 팝업 (어종 이름 · 무게 · 길이 배지)', short: '조과 팝업', color: '#f6b542' },
};

/* RF4 실제 UI 배치 기준 조과 팝업 영역.
   무게·길이 배지를 못 찾은 화면(직접 맞춤 영역 등)의 기본 크롭 영역으로 쓰인다. */
const REGION_REV = 3;
const REGION_PRESETS = {
  '1920x1080': {
    label: '1920×1080 (FHD) 기본',
    regions: { catch: { x0: 0.240, y0: 0.040, x1: 0.760, y1: 0.182 } },
  },
  '2560x1440': {
    label: '2560×1440 (QHD) 기본',
    regions: { catch: { x0: 0.240, y0: 0.040, x1: 0.760, y1: 0.182 } },
  },
  '3840x2160': {
    label: '3840×2160 (4K UHD) 기본',
    regions: { catch: { x0: 0.240, y0: 0.040, x1: 0.760, y1: 0.182 } },
  },
  '16:10': {
    label: '16:10 (1920×1200 · 2560×1600)',
    regions: { catch: { x0: 0.211, y0: 0.040, x1: 0.789, y1: 0.182 } },
  },
  'ultrawide': {
    label: '21:9 울트라와이드 기본',
    regions: { catch: { x0: 0.304, y0: 0.040, x1: 0.696, y1: 0.182 } },
  },
};

/* 스냅 이미지 규격 — 최대 폭 520px WebP(품질 0.92) → 장당 약 15~25KB */
const SNAP_MAX_WIDTH = 520;
const SNAP_WEBP_QUALITY = 0.92;

/* --------------------------------------------------------------------------
   2) DOM 참조
   -------------------------------------------------------------------------- */
const $id = (id) => document.getElementById(id);
const els = {};
[
  'modeAuto', 'modeManual', 'btnShare', 'btnOpenShot', 'shotFile', 'btnSound',
  'rngSoundVol', 'soundVolVal', 'soundVolWrap', 'mapWaterbody', 'topResPreset',
  'captureDot', 'pillShare', 'pillSpeed', 'pillCount', 'btnToggleMap', 'btnOpenCalib', 'btnOpenHelp',
  'mapCard', 'mapTitle', 'mapZoomIn', 'mapZoomOut', 'mapFit', 'mapBounds',
  'mapCustomBtn', 'mapCustomFile', 'mapCustomClear', 'mapWrap', 'mapCanvas', 'mapBadge',
  'recordsCard', 'recordsTitle', 'btnSaveSheet', 'btnClearAll', 'clipList', 'recordsEmpty',
  'tableCount', 'storageInfo', 'clipDlg', 'clipDlgTitle', 'clipDlgSub', 'clipDlgClose', 'clipDlgImg',
  'calibDlg', 'calibTitle', 'calibFrameInfo', 'calibClose', 'calibStage', 'calibBg', 'calibEmpty',
  'calibPreset', 'calibApplyPreset', 'calibFields', 'calibRefresh', 'calibSample', 'calibPreview',
  'calibReset', 'calibResult', 'calibSave',
  'helpDlg', 'helpTitle', 'helpClose', 'helpOk', 'toasts', 'shareVideo',
].forEach(id => { els[id] = $id(id); });

/* --------------------------------------------------------------------------
   3) 상태
   -------------------------------------------------------------------------- */
const state = {
  records: loadClips(),
  settings: loadSettings(),
  selectedId: null,
};

/* --------------------------------------------------------------------------
   4) 작은 유틸
   -------------------------------------------------------------------------- */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function pad2(n) { return String(n).padStart(2, '0'); }
function uid() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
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
function clockSecOf(ms) {
  const d = new Date(ms);
  if (isNaN(d)) return '—';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}
function dateOf(ms) {
  const d = new Date(ms);
  if (isNaN(d)) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function stamp() {
  const d = new Date();
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
}
/* 플레이 시간 — 화면 공유·폴더 감시를 시작한 뒤 흐른 시간 (예: 00:14:32) */
function fmtPlayTime(sec) {
  if (sec == null || !Number.isFinite(+sec)) return '—';
  sec = Math.max(0, Math.round(+sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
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

/* 캡처 로그 — 화면에는 표시하지 않고 디버깅·검증용으로 최근 120줄만 메모리에 남긴다 */
const _log = [];
function logCapture(msg, kind) {
  try {
    _log.push({ at: Date.now(), msg: String(msg), kind: kind || '' });
    if (_log.length > 120) _log.shift();
    window.__rf4log = _log;
  } catch (e) {}
}

/* --------------------------------------------------------------------------
   4-b) 알림음 — 조과 스냅이 저장되면 ‘띠링~’ (Web Audio API, 외부 파일 없음)
   -------------------------------------------------------------------------- */
const SOUND = { ctx: null, master: null, previewAt: 0, keepAlive: null };
function soundVolume() {
  const v = state.settings.volume != null ? +state.settings.volume : 100;
  return clamp(Number.isFinite(v) ? v : 100, 0, 100) / 100;
}
function ensureAudioContext() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!SOUND.ctx) {
      SOUND.ctx = new AC();
      SOUND.master = SOUND.ctx.createGain();
      SOUND.master.gain.value = soundVolume();
      SOUND.master.connect(SOUND.ctx.destination);
    }
    SOUND.master.gain.value = soundVolume();
    // 게임 뒤에 탭을 두어도 소리가 나도록 사용자 클릭 시점에 미리 깨워 둔다
    if (SOUND.ctx.state === 'suspended') SOUND.ctx.resume().catch(() => {});
    return SOUND.ctx;
  } catch (e) { return null; }
}
/* 절전 방지 — 캡처 중에는 1샘플 무음 버퍼를 loop 로 0 게인에 연결해 둔다.
   소리는 전혀 들리지 않고 CPU 사용도 거의 0 이지만, 탭이 게임(RF4) 뒤로 밀려도
   브라우저가 오디오를 절전(suspended) 상태로 재우지 않으므로 ctx.state === 'running' 이 유지되고
   playCatchChime() 이 깨우는 지연 없이 조과 순간 정확히 울린다. */
function startAudioKeepAlive() {
  if (state.settings.sound === false) return;
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    if (SOUND.keepAlive) return; // 이미 유지 중
    const buf = ctx.createBuffer(1, 1, ctx.sampleRate || 44100); // 1샘플 = 완전 무음
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0; // 들리지 않음
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);
    SOUND.keepAlive = { src, gain };
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch (e) { SOUND.keepAlive = null; }
}
function stopAudioKeepAlive() {
  const ka = SOUND.keepAlive;
  SOUND.keepAlive = null;
  if (!ka) return;
  try { ka.src.stop(); } catch (e) {}
  try { ka.src.disconnect(); } catch (e) {}
  try { ka.gain.disconnect(); } catch (e) {}
}
/* forcePreview=true 이면 알림음이 꺼져 있어도 미리 듣기용으로 재생한다 */
function playCatchChime(forcePreview) {
  if (!forcePreview && state.settings.sound === false) return;
  try {
    const vol = soundVolume();
    if (vol <= 0) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    SOUND.master.gain.value = vol * 1.15; // 게임 소리 위로도 또렷하게 들리도록
    const t0 = ctx.currentTime; // 인위적 지연(20ms) 없이 지금 이 순간 바로
    // C6 → E6 두 음 ‘띠링~’
    const notes = [
      { freq: 1046.5, at: 0,    dur: 0.16, vol: 0.50 }, // C6
      { freq: 1318.5, at: 0.11, dur: 0.28, vol: 0.52 }, // E6
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator(), oscTri = ctx.createOscillator(), osc2 = ctx.createOscillator();
      const gain = ctx.createGain(), gTri = ctx.createGain(), g2 = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = n.freq;
      oscTri.type = 'triangle'; oscTri.frequency.value = n.freq; gTri.gain.value = 0.22;
      osc2.type = 'sine'; osc2.frequency.value = n.freq * 2; g2.gain.value = 0.16;
      osc.connect(gain); oscTri.connect(gTri); gTri.connect(gain); osc2.connect(g2); g2.connect(gain);
      gain.connect(SOUND.master);
      const g = gain.gain;
      g.setValueAtTime(0.0001, t0 + n.at);
      g.exponentialRampToValueAtTime(n.vol, t0 + n.at + 0.004); // 4ms 램프인 — 첫 음이 즉시 터진다
      g.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.dur);
      osc.start(t0 + n.at); oscTri.start(t0 + n.at); osc2.start(t0 + n.at);
      osc.stop(t0 + n.at + n.dur + 0.03); oscTri.stop(t0 + n.at + n.dur + 0.03); osc2.stop(t0 + n.at + n.dur + 0.03);
      osc.onended = () => { try { oscTri.disconnect(); gTri.disconnect(); osc2.disconnect(); g2.disconnect(); gain.disconnect(); } catch (e) {} };
    }
  } catch (e) {}
}
function playChimePreview() {
  const now = performance.now();
  if (now - SOUND.previewAt < 180) return;
  SOUND.previewAt = now;
  playCatchChime(true);
}
function updateSoundUI() {
  const on = state.settings.sound !== false;
  const b = els.btnSound;
  if (b) {
    b.textContent = on ? '🔔 알림음 켜짐' : '🔕 알림음 꺼짐';
    b.classList.toggle('off', !on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.title = on ? '조과 스냅을 저장하면 ‘띠링~’ 알림음이 납니다 (누르면 끄기)' : '알림음이 꺼져 있습니다 (누르면 켜기)';
  }
  const vol = Math.round(soundVolume() * 100);
  if (els.rngSoundVol && String(els.rngSoundVol.value) !== String(vol)) els.rngSoundVol.value = String(vol);
  if (els.soundVolVal) els.soundVolVal.textContent = `${vol}%`;
  if (els.soundVolWrap) els.soundVolWrap.classList.toggle('off', !on);
  if (SOUND.master) SOUND.master.gain.value = soundVolume() * 1.15;
}
function toggleSound() {
  state.settings.sound = state.settings.sound === false;
  saveSettings();
  updateSoundUI();
  if (state.settings.sound) {
    ensureAudioContext();
    if (CAP.active || WATCH.active) startAudioKeepAlive(); // 캡처 중에 켜면 절전 방지도 바로 시작
    playCatchChime();
    toast('알림음을 켰습니다. 조과 스냅이 저장되면 띠링~ 소리가 납니다.', 'ok');
  } else {
    stopAudioKeepAlive(); // 끄면 절전 방지 노드도 정리
    toast('알림음을 껐습니다.', 'ok');
  }
}
function onSoundVolumeInput() {
  const el = els.rngSoundVol; if (!el) return;
  state.settings.volume = clamp(Math.round(+el.value || 0), 0, 100);
  if (els.soundVolVal) els.soundVolVal.textContent = `${state.settings.volume}%`;
  if (SOUND.master) SOUND.master.gain.value = soundVolume() * 1.15;
  saveSettingsSoon();
  playChimePreview();
}
function onSoundVolumeChange() {
  const el = els.rngSoundVol; if (!el) return;
  state.settings.volume = clamp(Math.round(+el.value || 0), 0, 100);
  saveSettings();
  SOUND.previewAt = 0;
  playChimePreview();
}

/* --------------------------------------------------------------------------
   5) 저장소 — 인덱스(JSON) + 스냅 이미지(키 하나에 하나) → 저장이 빠르고 용량 관리가 쉽다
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
    sound: true, volume: 100,
    mapId: RF4_MAPS[0].id,
    regions: cloneRegions(REGION_PRESETS['1920x1080'].regions),
    preset: '1920x1080', regionRev: REGION_REV,
    recMode: 'auto', // 'auto' = 📺 자동 인식(화면 공유) · 'manual' = 📸 수동 인식(F12 스샷)
  };
  try {
    const raw = JSON.parse(localStorage.getItem(LS.settings) || 'null');
    if (!raw || typeof raw !== 'object') return def;
    const out = { ...def };
    out.sound = raw.sound !== false;
    out.volume = clamp(Math.round(NUM(raw.volume) != null ? NUM(raw.volume) : 100), 0, 100);
    out.mapId = RF4_MAP_BY_ID.has(raw.mapId) ? raw.mapId : (function () {
      const wb = waterbodyByName(raw.map);
      return wb ? wb.id : def.mapId;
    })();
    out.recMode = raw.recMode === 'manual' ? 'manual' : 'auto';
    out.regions = sanitizeRegions(raw.regions) || def.regions;
    out.preset = typeof raw.preset === 'string' ? raw.preset : 'custom';
    out.regionRev = Number(raw.regionRev) || 1;
    // 이전 버전(OCR 시절)의 영역 설정은 조과 팝업 프리셋으로 한 번 갱신한다. 직접 맞춤은 유지.
    if (out.regionRev < REGION_REV) {
      if (REGION_PRESETS[out.preset]) out.regions = cloneRegions(REGION_PRESETS[out.preset].regions);
      out.regionRev = REGION_REV;
    }
    return out;
  } catch (e) { return def; }
}
function saveSettings() {
  try { localStorage.setItem(LS.settings, JSON.stringify(state.settings)); } catch (e) {}
}
let saveSettingsTimer = null;
function saveSettingsSoon() { clearTimeout(saveSettingsTimer); saveSettingsTimer = setTimeout(saveSettings, 250); }

function sanitizeClipMeta(r) {
  if (!r || typeof r !== 'object') return null;
  const id = String(r.id || '').trim();
  if (!id) return null;
  const capturedAt = NUM(r.capturedAt);
  const playTimeSec = NUM(r.playTimeSec);
  const clipW = NUM(r.clipW), clipH = NUM(r.clipH);
  const src = ['auto', 'manual', 'file', 'paste'].includes(r.source) ? r.source : 'manual';
  return {
    id,
    capturedAt: capturedAt != null ? capturedAt : Date.now(),
    playTimeSec: playTimeSec != null ? Math.max(0, Math.round(playTimeSec)) : null,
    clipW: clipW != null ? Math.round(clipW) : null,
    clipH: clipH != null ? Math.round(clipH) : null,
    source: src,
    fileName: String(r.fileName || '').slice(0, 140),
  };
}
function loadClips() {
  const out = [];
  try {
    const raw = JSON.parse(localStorage.getItem(LS.records) || '[]');
    if (!Array.isArray(raw)) return out;
    for (const item of raw) {
      const meta = sanitizeClipMeta(item);
      if (!meta) continue;
      let clip = null;
      try { clip = localStorage.getItem(LS.clipPrefix + meta.id); } catch (e) { clip = null; }
      if (!clip || !/^data:image\//.test(clip)) continue;
      out.push({ ...meta, clip });
    }
  } catch (e) {}
  return out;
}
function clipIndexPayload() {
  return JSON.stringify(state.records.map(r => ({
    id: r.id, capturedAt: r.capturedAt, playTimeSec: r.playTimeSec,
    clipW: r.clipW, clipH: r.clipH, source: r.source, fileName: r.fileName,
  })));
}
function isQuotaError(e) {
  if (!e) return false;
  return e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 || e.code === 1014 || /quota/i.test(String(e.message || ''));
}
function dropOldestStored() {
  if (state.records.length <= 1) return null;
  const old = state.records.pop();
  try { localStorage.removeItem(LS.clipPrefix + old.id); } catch (e) {}
  return old;
}
/* 새 스냅(또는 갱신된 스냅)을 저장한다. 공간이 부족하면 가장 오래된 스냅부터 자동으로 정리. */
function saveClipRecord(rec) {
  let dropped = 0;
  // 1) 스냅 이미지 저장 (필요하면 오래된 것부터 정리하며 재시도)
  let clipOk = false;
  for (let i = 0; i < 120; i++) {
    try {
      localStorage.setItem(LS.clipPrefix + rec.id, rec.clip);
      clipOk = true; break;
    } catch (e) {
      if (!isQuotaError(e)) break;
      const old = dropOldestStored();
      if (!old || old.id === rec.id) break;
      dropped++;
    }
  }
  if (!clipOk) return { ok: false, dropped };
  // 2) 인덱스 저장
  for (let i = 0; i < 120; i++) {
    try {
      localStorage.setItem(LS.records, clipIndexPayload());
      return { ok: true, dropped };
    } catch (e) {
      if (!isQuotaError(e)) return { ok: false, dropped };
      const old = dropOldestStored();
      if (!old || old.id === rec.id) return { ok: false, dropped };
      dropped++;
    }
  }
  return { ok: false, dropped };
}
function saveClipIndex() {
  try { localStorage.setItem(LS.records, clipIndexPayload()); return true; } catch (e) { return false; }
}

/* --------------------------------------------------------------------------
   6) 조과 스냅 크롭 엔진 (OCR 없음 — 순수 픽셀)
   -------------------------------------------------------------------------- */
function getSourceSize(source) {
  if (!source) return null;
  if (source.__fv) return (source.W && source.H) ? { w: source.W, h: source.H } : null;
  const w = source.videoWidth || source.naturalWidth || source.width;
  const h = source.videoHeight || source.naturalHeight || source.height;
  return (w && h) ? { w, h } : null;
}
/* 화면의 일부 띠(band)만 미리 복사해 둔 '한 프레임' 뷰.
   4K <video>는 한 번 읽을 때마다 GPU→CPU 복사로 수백 ms가 걸린다. 감지·배지 찾기·크롭이
   모두 이 뷰(메모리 캔버스) 위에서 돌아가므로 영상 재읽기 0회 + 항상 같은 프레임이 보장된다.
   band = { canvas, x0, y0, x1, y1, s } — 원본 픽셀영역 [x0,x1)×[y0,y1)을 배율 s로 담은 캔버스 */
function makeFrameView(W, H, bands) {
  return { __fv: true, W, H, bands: (bands || []).filter(b => b && b.canvas) };
}
/* source(영상·이미지·프레임뷰)의 픽셀 영역을 대상 캔버스로 복사한다. */
function drawSourceRegion(g, source, sx, sy, sw, sh, dx, dy, dw, dh) {
  if (source && source.__fv) {
    for (const b of source.bands) {
      const ix0 = Math.max(sx, b.x0), iy0 = Math.max(sy, b.y0);
      const ix1 = Math.min(sx + sw, b.x1), iy1 = Math.min(sy + sh, b.y1);
      if (ix1 - ix0 < 1 || iy1 - iy0 < 1) continue;
      const s = b.s || 1, fx = dw / sw, fy = dh / sh;
      g.drawImage(b.canvas,
        (ix0 - b.x0) * s, (iy0 - b.y0) * s, (ix1 - ix0) * s, (iy1 - iy0) * s,
        dx + (ix0 - sx) * fx, dy + (iy0 - sy) * fy, (ix1 - ix0) * fx, (iy1 - iy0) * fy);
      return true;
    }
    return false;
  }
  g.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
  return true;
}
function regionPixelRect(region, W, H) {
  const x0 = clamp(Math.round(region.x0 * W), 0, Math.max(0, W - 2));
  const y0 = clamp(Math.round(region.y0 * H), 0, Math.max(0, H - 2));
  const x1 = clamp(Math.round(region.x1 * W), x0 + 2, W);
  const y1 = clamp(Math.round(region.y1 * H), y0 + 2, H);
  return { sx: x0, sy: y0, sw: x1 - x0, sh: y1 - y0 };
}
function getRegion(k) {
  return (state.settings.regions && state.settings.regions[k]) || REGION_PRESETS['1920x1080'].regions[k];
}

const sigCanvas = document.createElement('canvas');
const sigCtx = sigCanvas.getContext('2d', { willReadFrequently: true });
function regionSignature(region, sigW, source) {
  const src = source || els.shareVideo; const size = getSourceSize(src); if (!size) return null;
  const { sx, sy, sw, sh } = regionPixelRect(region, size.w, size.h);
  const dw = sigW || 56, dh = Math.max(4, Math.round(sh / sw * dw));
  sigCanvas.width = dw; sigCanvas.height = dh;
  sigCtx.imageSmoothingEnabled = true; sigCtx.imageSmoothingQuality = 'medium';
  try { if (!drawSourceRegion(sigCtx, src, sx, sy, sw, sh, 0, 0, dw, dh)) return null; } catch (e) { return null; }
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

/* 아래쪽 가운데의 흰 테두리 버튼 두 개(보관하기 · 풀어주기)를 찾아 조과 창이 떠 있는지 판단 */
function catchButtonRegion(W, H) {
  const halfW = Math.min(0.48, 0.45 * H / W);
  return { x0: 0.5 - halfW, y0: 0.83, x1: 0.5 + halfW, y1: 0.96 };
}
/* 조과 내용(이름 글씨 + 무게·길이 배지 + 색깔 배지)이 있는 위쪽 띠 — 지문(signature)과
   한 프레임 뷰의 '위쪽 띠'가 모두 이 범위를 쓴다. */
function catchSignature(source) {
  const size = getSourceSize(source); if (!size) return null;
  const halfW = Math.min(0.48, 0.45 * size.h / size.w);
  return regionSignature({ x0: 0.5 - halfW, y0: 0.01, x1: 0.5 + halfW, y1: 0.31 }, 48, source);
}
/* 버튼 영역만 작게 떠 두는 재사용 캔버스 (틱당 영상 읽기 1번) */
const catchProbe = { canvas: null, ctx: null };
const catchTop = { canvas: null, ctx: null };
function grabButtonProbe(v, W, H) {
  const reg = regionPixelRect(catchButtonRegion(W, H), W, H);
  if (reg.sw < 60 || reg.sh < 30) return null;
  // 4K 버튼 영역(≈1944×281 · 약 0.5M 픽셀)도 1:1 원본 해상도로 그대로 읽는다.
  // 0.5배 축소 + 스무딩은 라이브 화면 공유 스트림의 얇은 1~2px 흰 테두리를 뭉개
  // mn > 185 문턱 아래로 떨어뜨려 조과 창을 통째로 놓친다. (v2.0.1~2.0.3 무반응 원인)
  const cw = reg.sw, ch = reg.sh;
  if (!catchProbe.canvas) { catchProbe.canvas = document.createElement('canvas'); catchProbe.ctx = catchProbe.canvas.getContext('2d', { willReadFrequently: true }); }
  const c = catchProbe.canvas;
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  const g = catchProbe.ctx;
  g.imageSmoothingEnabled = false;
  try { g.drawImage(v, reg.sx, reg.sy, reg.sw, reg.sh, 0, 0, cw, ch); } catch (e) { return null; }
  return { canvas: c, x0: reg.sx, y0: reg.sy, x1: reg.sx + reg.sw, y1: reg.sy + reg.sh, s: 1, W, H };
}
function grabTopBand(v, W, H) {
  const halfW = Math.min(0.48, 0.45 * H / W);
  const box = { x0: 0.5 - halfW, y0: 0.01, x1: 0.5 + halfW, y1: 0.31 };
  // 배지를 못 찾았을 때(0개) regions.catch 전체로 폴백 크롭하므로, 그 영역까지 이 띠 안에 들어오도록 합집합으로 넓힌다.
  // (16:9 기본 프리셋은 좌우로 1%씩만 넓어지고, 나머지 분석 범위는 그대로다)
  try {
    const cr = getRegion('catch');
    if (cr) { box.x0 = Math.min(box.x0, cr.x0); box.y0 = Math.min(box.y0, cr.y0); box.x1 = Math.max(box.x1, cr.x1); box.y1 = Math.max(box.y1, cr.y1); }
  } catch (e) {}
  const reg = regionPixelRect(box, W, H);
  if (reg.sw < 60 || reg.sh < 30) return null;
  if (!catchTop.canvas) { catchTop.canvas = document.createElement('canvas'); catchTop.ctx = catchTop.canvas.getContext('2d', { willReadFrequently: true }); }
  const c = catchTop.canvas;
  if (c.width !== reg.sw || c.height !== reg.sh) { c.width = reg.sw; c.height = reg.sh; }
  const g = catchTop.ctx;
  g.imageSmoothingEnabled = false;
  try { g.drawImage(v, reg.sx, reg.sy, reg.sw, reg.sh, 0, 0, reg.sw, reg.sh); } catch (e) { return null; }
  return { canvas: c, x0: reg.sx, y0: reg.sy, x1: reg.sx + reg.sw, y1: reg.sy + reg.sh, s: 1, W, H };
}
/* 같은 영상 프레임 한 장에서 위쪽 띠(이름·배지)와 버튼 띠를 묶는다.
   버튼 띠는 방금 받은 probe 픽셀을 그대로 쓰고, 영상에서는 위쪽 띠만 1번 복사한다.
   두 복사 사이에 영상 프레임이 바뀌지 않았으면(currentTime 동일) 같은 프레임으로 확정. */
function grabCatchFrame(v, probe) {
  const W = v.videoWidth, H = v.videoHeight;
  if (!W || !H) return null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const ct = v.currentTime;
    const pr = (attempt === 0 && probe && probe.W === W && probe.H === H) ? probe : grabButtonProbe(v, W, H);
    if (!pr) return null;
    const top = grabTopBand(v, W, H);
    if (!top) return null;
    if (v.currentTime === ct || attempt === 1) return makeFrameView(W, H, [top, pr]);
  }
  return null;
}
const detectProbe = { canvas: null, ctx: null };
/* 버튼 영역 픽셀(d: cw×ch RGBA, s: 원본 대비 배율)에서 조과 창 여부를 판단한다. */
function detectPopupInPixels(d, cw, ch, s, W, H, reg) {
  const wm = new Uint8Array(cw * ch);
  for (let k = 0, i = 0; k < cw * ch; k++, i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    const mn = Math.min(r, gg, b), mx = Math.max(r, gg, b);
    wm[k] = (mn > 185 && mx - mn < 50) ? 1 : 0;
  }
  const Hc = H * s;                      // 캔버스 픽셀 기준 높이
  const minL = 0.09 * Hc, tol = Math.max(3 * s, 0.008 * Hc), t = Math.max(1, Math.round(H / 700 * s));
  // 1) 가로로 긴 흰 줄 (버튼의 위·아래 테두리)
  const runs = [];
  for (let y = 0; y < ch; y++) {
    let st = -1, gap = 0;
    for (let x = 0; x <= cw; x++) {
      const on = x < cw && wm[y * cw + x] === 1;
      if (on) { if (st < 0) st = x; gap = 0; }
      else if (st >= 0) {
        if (++gap > 2 || x === cw) {
          const e = x - gap;
          if (e - st >= minL) runs.push({ y, a: st, b: e });
          st = -1; gap = 0;
        }
      }
    }
  }
  if (runs.length < 4) return false;
  const colW = (x, ya, yb) => {
    let n = 0, m = 0;
    for (let y = Math.ceil(ya); y <= yb; y++) {
      m++; let hit = 0;
      for (let dx = -t; dx <= t; dx++) { const X = Math.round(x) + dx; if (X >= 0 && X < cw && wm[y * cw + X] === 1) { hit = 1; break; } }
      n += hit;
    }
    return m ? n / m : 0;
  };
  // 버튼 속은 어두운 반투명 배경 + 흰 글씨 — 밝은 하늘·구름·나무를 버튼으로 착각하지 않도록
  // 속(테두리 안쪽) 평균 밝기가 115 미만이고, 아주 밝은 픽셀(≥160)이 35% 미만이어야 버튼이다.
  const interiorDark = (L, R, T, B) => {
    const w = R - L, h = B - T;
    if (w < 4 || h < 4) return false;
    const x0 = L + w * 0.08, x1 = R - w * 0.08, y0 = T + h * 0.20, y1 = T + h * 0.85;
    const stepX = Math.max(1, Math.round((x1 - x0) / 24)), stepY = Math.max(1, Math.round((y1 - y0) / 12));
    let sum = 0, n = 0, bright = 0;
    for (let y = Math.round(y0); y <= y1; y += stepY) {
      const row = y * cw;
      for (let x = Math.round(x0); x <= x1; x += stepX) {
        const i = (row + x) * 4;
        const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
        sum += lum; n++; if (lum >= 160) bright++;
      }
    }
    return n > 0 && (sum / n) < 115 && (bright / n) < 0.35;
  };
  // 2) 위·아래 흰 줄이 같은 폭으로 짝을 이루고, 양옆 세로 테두리도 희고, 속은 어두운 직사각형 = 버튼
  const rects = [];
  for (let i = 0; i < runs.length; i++) {
    const A = runs[i];
    for (let k = i + 1; k < runs.length; k++) {
      const B = runs[k], dy = B.y - A.y;
      if (dy < 0.03 * Hc) continue;
      if (dy > 0.095 * Hc) break;
      if (Math.abs(A.a - B.a) > tol || Math.abs(A.b - B.b) > tol) continue;
      const L = (A.a + B.a) / 2, R = (A.b + B.b) / 2, ratio = (R - L) / dy;
      if (ratio < 2.0 || ratio > 6.5) continue;
      const ya = A.y + dy * 0.15, yb = A.y + dy * 0.85;
      if (colW(L, ya, yb) < 0.65 || colW(R, ya, yb) < 0.65) continue;
      const yi = Math.round(A.y + dy * 0.2); let ins = 0, n = 0;
      for (let x = L + (R - L) * 0.08; x < R - (R - L) * 0.08; x += (R - L) / 30) { n++; if (wm[yi * cw + Math.round(x)]) ins++; }
      if (n && ins / n >= 0.5) continue;
      if (!interiorDark(L, R, A.y, B.y)) continue; // ★ 밝은 속(하늘·구름·초원)은 버튼이 아니다
      rects.push({ L: (L / s) + reg.sx, R: (R / s) + reg.sx, T: (A.y / s) + reg.sy, B: (B.y / s) + reg.sy });
    }
  }
  // 3) 화면 가운데를 사이에 두고 왼쪽·오른쪽에 비슷한 크기의 버튼이 하나씩
  const mid = W / 2, tolS = tol / s;
  for (const l of rects) {
    if (l.R > mid + tolS) continue;
    for (const r of rects) {
      if (r.L < mid - tolS) continue;
      const hl = l.B - l.T, hr = r.B - r.T, wl = l.R - l.L, wr = r.R - r.L;
      if (Math.abs(l.T - r.T) < tol * 1.5 / s && Math.abs(hl - hr) < hl * 0.15 && Math.abs(wl - wr) < wl * 0.15 && Math.abs((mid - l.R) - (r.L - mid)) < 0.03 * H + tolS) return true;
    }
  }
  return false;
}
function detectCatchPopup(source) {
  const size = getSourceSize(source); if (!size) return false;
  const W = size.w, H = size.h;
  const reg = regionPixelRect(catchButtonRegion(W, H), W, H);
  if (reg.sw < 60 || reg.sh < 30) return false;
  // 프레임뷰에 버튼 띠가 있으면 그 픽셀을 그대로 사용 (영상 재읽기 0)
  if (source && source.__fv) {
    for (const b of source.bands) {
      if (b.x0 <= reg.sx + 1 && b.x1 >= reg.sx + reg.sw - 1 && b.y0 <= reg.sy + 1 && b.y1 >= reg.sy + reg.sh - 1) {
        const cw = b.canvas.width, ch = b.canvas.height;
        if (cw < 8 || ch < 8) return false;
        let d; try { d = b.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cw, ch).data; } catch (e) { return false; }
        return detectPopupInPixels(d, cw, ch, b.s || 1, W, H, reg);
      }
    }
  }
  // grabButtonProbe 와 같은 1:1 원본 해상도 — 축소·스무딩 없음
  const cw = reg.sw, ch = reg.sh;
  if (!detectProbe.canvas) { detectProbe.canvas = document.createElement('canvas'); detectProbe.ctx = detectProbe.canvas.getContext('2d', { willReadFrequently: true }); }
  const c = detectProbe.canvas;
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  const g = detectProbe.ctx;
  g.imageSmoothingEnabled = false;
  try { g.drawImage(source, reg.sx, reg.sy, reg.sw, reg.sh, 0, 0, cw, ch); } catch (e) { return false; }
  let d; try { d = g.getImageData(0, 0, cw, ch).data; } catch (e) { return false; }
  return detectPopupInPixels(d, cw, ch, 1, W, H, reg);
}

/* 재사용 스크래치 캔버스 — 매 픽셀 분석마다 새 캔버스를 만들지 않아 할당·GC 지연을 없앤다 */
function scratchCanvas(box, w, h) {
  if (!box.canvas) { box.canvas = document.createElement('canvas'); box.ctx = box.canvas.getContext('2d', { willReadFrequently: true }); }
  if (box.canvas.width !== w || box.canvas.height !== h) { box.canvas.width = w; box.canvas.height = h; }
  return box.ctx;
}
const chipScratch = {}, textScratch = {}, badgeScratch = {};

/* 조과 창의 무게·길이 배지(어둡고 채도 낮은 회색 상자)를 찾아 정규화 상자로 돌려준다 */
function findCatchChips(source) {
  const size = getSourceSize(source); if (!size) return [];
  const W = size.w, H = size.h;
  const x0 = Math.max(0, Math.floor(W / 2 - 0.42 * H)), x1 = Math.min(W, Math.ceil(W / 2 + 0.42 * H));
  const y0 = Math.floor(0.07 * H), y1 = Math.min(H, Math.ceil(0.30 * H));
  const w = x1 - x0, h = y1 - y0; if (w < 40 || h < 20) return [];
  const g = scratchCanvas(chipScratch, w, h);
  try { if (!drawSourceRegion(g, source, x0, y0, w, h, 0, 0, w, h)) return []; } catch (e) { return []; }
  const d = g.getImageData(0, 0, w, h).data;
  const chip = (x, y) => {
    const i = (y * w + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2];
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), a = (r + gg + b) / 3;
    return mx - mn < 18 && a > 36 && a < 140;
  };
  const th = Math.max(2, Math.round(0.006 * H));
  let by = -1, bn = 0;
  for (let y = th; y < h - th; y++) {
    let n = 0;
    for (let x = 0; x < w; x += 2) if (chip(x, y) && chip(x, y - th) && chip(x, y + th)) n++;
    if (n > bn) { bn = n; by = y; }
  }
  if (by < 0 || bn * 2 < 0.04 * H) return [];
  {
    const r0 = Math.max(0, by - Math.round(0.022 * H)), r1 = Math.min(h - 1, by + Math.round(0.022 * H));
    let bb = by, bm = 0;
    for (let y = r0; y <= r1; y++) { let n = 0; for (let x = 0; x < w; x++) if (chip(x, y)) n++; if (n > bm) { bm = n; bb = y; } }
    by = bb;
  }
  const runs = []; let st = -1, gap = 0;
  for (let x = 0; x <= w; x++) {
    const on = x < w && chip(x, by);
    if (on) { if (st < 0) st = x; gap = 0; }
    else if (st >= 0) {
      if (++gap > 2 || x === w) {
        const e = x - gap;
        if (e - st > 0.03 * H && e - st < 0.3 * H) runs.push([st, e]);
        st = -1; gap = 0;
      }
    }
  }
  return runs.map(([a, b]) => {
    let t = by, bt = by; const mid = Math.min(b - 2, a + 3);
    while (t > 0 && chip(mid, t - 1)) t--;
    while (bt < h - 1 && chip(mid, bt + 1)) bt++;
    const ch = bt - t + 1;
    return { x0: (x0 + a) / W, x1: (x0 + b) / W, y0: (y0 + t) / H, y1: (y0 + bt + 1) / H, chH: ch };
  }).filter(r => r.chH > 0.015 * H && r.chH < 0.06 * H);
}

/* 배지 바로 위에 있는 물고기 이름 칸을 배지 높이에 맞춰 계산 (배지가 2개든 3개 이상이든) */
function catchNameBoxFromChips(W, H, chips) {
  if (!chips || !chips.length) return null;
  const top = Math.min(...chips.map(c => c.y0));
  const row = chips.filter(c => Math.abs(c.y0 - top) < 0.02).slice(0, 4);
  const use = row.length ? row : chips.slice(0, 2);
  const k = use[0], chH = k.chH / H;
  const cx = (Math.min(...use.map(c => c.x0)) + Math.max(...use.map(c => c.x1))) / 2 * W;
  const half = Math.max(9 * chH * H, 0.2 * H);
  return {
    x0: Math.max(0, (cx - half) / W), y0: Math.max(0, top - 3.0 * chH),
    x1: Math.min(1, (cx + half) / W), y1: Math.max(0.01, top - 0.12 * chH),
  };
}

/* 이름 칸 안에서 밝은 흰 글씨(어종 이름)의 실제 픽셀 범위를 찾는다 */
function findBrightTextBox(source, rx0, ry0, rx1, ry1) {
  const size = getSourceSize(source); if (!size) return null;
  const W = size.w, H = size.h;
  const x0 = clamp(Math.floor(rx0), 0, W - 1), y0 = clamp(Math.floor(ry0), 0, H - 1);
  const x1 = clamp(Math.ceil(rx1), x0 + 2, W), y1 = clamp(Math.ceil(ry1), y0 + 2, H);
  const w = x1 - x0, h = y1 - y0;
  const step = Math.max(1, Math.round(Math.max(w, h) / 420));
  const sw = Math.max(2, Math.round(w / step)), sh = Math.max(2, Math.round(h / step));
  const g = scratchCanvas(textScratch, sw, sh);
  try { if (!drawSourceRegion(g, source, x0, y0, w, h, 0, 0, sw, sh)) return null; } catch (e) { return null; }
  let d; try { d = g.getImageData(0, 0, sw, sh).data; } catch (e) { return null; }
  const colCnt = new Uint16Array(sw), rowCnt = new Uint16Array(sh);
  let total = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      const r = d[i], gg = d[i + 1], b = d[i + 2];
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      // 밝은 흰 글씨 (밤·낮 화면 모두 이름은 흰색)
      if (mn >= 135 && mx - mn <= 70) { colCnt[x]++; rowCnt[y]++; total++; }
    }
  }
  if (total < 10) return null;
  const need = Math.max(2, Math.round(Math.min(sw, sh) * 0.025));
  let a = -1, b = -1, t = -1, bt = -1;
  for (let x = 0; x < sw; x++) if (colCnt[x] >= Math.min(need, 2)) { if (a < 0) a = x; b = x; }
  for (let y = 0; y < sh; y++) if (rowCnt[y] >= Math.min(need, 2)) { if (t < 0) t = y; bt = y; }
  if (a < 0 || t < 0) return null;
  if ((b - a + 1) < sw * 0.04 || (bt - t + 1) < sh * 0.10) return null;
  return { x0: x0 + a * step, x1: x0 + (b + 1) * step, y0: y0 + t * step, y1: y0 + (bt + 1) * step };
}

/* 배지 줄 옆에 붙은 색깔 배지(예: 초록색 ‘✔ 가치 있음’)를 찾는다 */
function findColoredBadgeBox(source, W, H, ux0, ux1, uy0, uy1, chH) {
  const bandTop = clamp(Math.floor(uy0 - chH * 0.35), 0, H - 1);
  const bandBot = clamp(Math.ceil(uy1 + chH * 0.35), bandTop + 2, H);
  const sx0 = clamp(Math.floor(Math.max(0, ux0 - chH * 5)), 0, W - 2);
  const sx1 = clamp(Math.ceil(Math.min(W, ux1 + chH * 12)), sx0 + 2, W);
  const w = sx1 - sx0, h = bandBot - bandTop;
  if (w < 10 || h < 4) return null;
  const g = scratchCanvas(badgeScratch, w, h);
  try { if (!drawSourceRegion(g, source, sx0, bandTop, w, h, 0, 0, w, h)) return null; } catch (e) { return null; }
  let d; try { d = g.getImageData(0, 0, w, h).data; } catch (e) { return null; }
  const colCnt = new Uint16Array(w);
  const isColored = (i) => {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), avg = (r + gg + b) / 3;
    return mx - mn > 40 && avg > 70;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (isColored((y * w + x) * 4)) colCnt[x]++;
  const minCols = Math.max(2, Math.round(h * 0.12));
  let runStart = -1; const runs = [];
  for (let x = 0; x <= w; x++) {
    const on = x < w && colCnt[x] >= minCols;
    if (on) { if (runStart < 0) runStart = x; }
    else if (runStart >= 0) {
      if (x - runStart >= chH * 0.6) runs.push([runStart, x]);
      runStart = -1;
    }
  }
  if (!runs.length) return null;
  let best = null, bd = Infinity;
  for (const [a, b] of runs) {
    const gx0 = sx0 + a, gx1 = sx0 + b;
    const gap = gx0 > ux1 ? gx0 - ux1 : (gx1 < ux0 ? ux0 - gx1 : 0);
    if (gap < chH * 1.2 && gap < bd) { bd = gap; best = [a, b]; }
  }
  if (!best) return null;
  const [a, b] = best;
  let t = -1, bt = -1;
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = a; x < b; x++) if (isColored((y * w + x) * 4)) n++;
    if (n >= Math.max(2, (b - a) * 0.08)) { if (t < 0) t = y; bt = y; }
  }
  if (t < 0 || (bt - t + 1) < chH * 0.5) return null;
  return { x0: sx0 + a, x1: sx0 + b, y0: bandTop + t, y1: bandTop + bt + 1 };
}

/* 조과 스냅으로 잘라낼 영역(픽셀)을 계산한다.
   1) 무게·길이 배지를 찾으면 → 이름 글씨 + 배지(가치 있음 등 포함) 꼭 맞게 + 여백
   2) 못 찾으면 → 조과 팝업 영역(프리셋/직접 맞춤) 그대로 */
function computeClipBox(source, regionOverride, preChips) {
  const size = getSourceSize(source); if (!size) return null;
  const W = size.w, H = size.h;
  const region = regionOverride || getRegion('catch');
  const rr = regionPixelRect(region, W, H);
  let chips = [];
  if (Array.isArray(preChips)) chips = preChips;
  else { try { chips = findCatchChips(source) || []; } catch (e) { chips = []; } }
  if (!chips.length) {
    return { sx: rr.sx, sy: rr.sy, sw: rr.sw, sh: rr.sh, chips: 0, tight: false };
  }
  const top = Math.min(...chips.map(c => c.y0));
  const row = chips.filter(c => Math.abs(c.y0 - top) < 0.02).slice(0, 6);
  const use = row.length ? row : chips.slice(0, 3);
  let cx0 = Math.min(...use.map(c => c.x0)) * W;
  let cx1 = Math.max(...use.map(c => c.x1)) * W;
  let cy0 = Math.min(...use.map(c => c.y0)) * H;
  let cy1 = Math.max(...use.map(c => c.y1)) * H;
  const chH = use[0].chH || (cy1 - cy0);
  let badgeCount = use.length;
  let col = null;
  try { col = findColoredBadgeBox(source, W, H, cx0, cx1, cy0, cy1, chH); } catch (e) { col = null; }
  if (col) {
    cx0 = Math.min(cx0, col.x0); cx1 = Math.max(cx1, col.x1);
    cy0 = Math.min(cy0, col.y0); cy1 = Math.max(cy1, col.y1);
    badgeCount++;
  }
  const nb = catchNameBoxFromChips(W, H, chips);
  let nx0 = nb.x0 * W, nx1 = nb.x1 * W, ny0 = nb.y0 * H, ny1 = nb.y1 * H;
  let tb = null;
  try { tb = findBrightTextBox(source, nx0, ny0, nx1, ny1); } catch (e) { tb = null; }
  if (tb) { nx0 = tb.x0; nx1 = tb.x1; ny0 = tb.y0; ny1 = tb.y1; }
  else {
    const cxm = (cx0 + cx1) / 2, hw = Math.max((cx1 - cx0) * 0.6, chH * 2.5);
    nx0 = cxm - hw; nx1 = cxm + hw; ny0 = cy0 - 2.8 * chH; ny1 = cy0 - 0.15 * chH;
  }
  const pad = clamp(Math.round(0.010 * H), 10, 20); // 4K 20px · FHD 11px · 2048 12px
  let x0 = Math.floor(Math.min(nx0, cx0) - pad);
  let y0 = Math.floor(Math.min(ny0, cy0) - pad);
  let x1 = Math.ceil(Math.max(nx1, cx1) + pad);
  let y1 = Math.ceil(Math.max(ny1, cy1) + pad);
  x0 = clamp(x0, 0, W - 4); y0 = clamp(y0, 0, H - 4);
  x1 = clamp(x1, x0 + 4, W); y1 = clamp(y1, y0 + 4, H);
  return { sx: x0, sy: y0, sw: x1 - x0, sh: y1 - y0, chips: badgeCount, tight: true };
}

/* 원본(공유 화면·스크린샷 이미지)에서 조과 부분만 잘라 최대 520px WebP dataURL 로 만든다.
   drawImage 1번 + toDataURL 1번 — 보통 10~30ms. */
function captureFromSource(source, regionOverride, preChips) {
  const t0 = performance.now();
  const box = computeClipBox(source, regionOverride, preChips);
  if (!box) return null;
  const scale = Math.min(1, SNAP_MAX_WIDTH / box.sw);
  const dw = Math.max(1, Math.round(box.sw * scale));
  const dh = Math.max(1, Math.round(box.sh * scale));
  const cv = document.createElement('canvas');
  cv.width = dw; cv.height = dh;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  try { if (!drawSourceRegion(g, source, box.sx, box.sy, box.sw, box.sh, 0, 0, dw, dh)) { try { cv.width = 0; cv.height = 0; } catch (er) {} return null; } }
  catch (e) { try { cv.width = 0; cv.height = 0; } catch (er) {} return null; }
  let clip = cv.toDataURL('image/webp', SNAP_WEBP_QUALITY);
  if (!/^data:image\/webp/i.test(clip)) clip = cv.toDataURL('image/png');
  try { cv.width = 0; cv.height = 0; } catch (e) {}
  const ms = Math.round((performance.now() - t0) * 10) / 10;
  return { clip, clipW: dw, clipH: dh, box, ms };
}

/* --------------------------------------------------------------------------
   7) 조과 스냅 메모장 UI
   -------------------------------------------------------------------------- */
function srcLabel(r) {
  if (r.source === 'auto') return '📺 자동';
  if (r.source === 'paste') return '📋 붙여넣기';
  if (r.source === 'file') return '🖼 파일';
  return '📸 F12 스냅';
}
function clipRowHtml(r, num) {
  const timeTxt = clockSecOf(r.capturedAt);
  const playTxt = r.playTimeSec != null ? fmtPlayTime(r.playTimeSec) : '—';
  const tip = `#${num} · ${dateOf(r.capturedAt)} ${timeTxt}${r.fileName ? ' · ' + r.fileName : ''}`;
  const srcTitle = r.fileName ? `${srcLabel(r)} · ${r.fileName}` : srcLabel(r);
  return `<article class="clip-row" data-id="${esc(r.id)}" title="${esc(tip)}">
    <div class="clip-meta">
      <span class="clip-num">#${num}</span>
      <span class="clip-time"><b>잡은 시간</b><span class="mono">${esc(timeTxt)}</span></span>
      <span class="clip-play"><b>플레이 시간</b><span class="mono">${esc(playTxt)}</span></span>
      <span class="clip-src" title="${esc(srcTitle)}">${esc(srcLabel(r))}</span>
    </div>
    <button type="button" class="clip-thumb" data-act="view" title="누르면 크게 보기" aria-label="조과 스냅 #${num} 크게 보기">
      <img src="${r.clip}" alt="조과 스냅 #${num} · ${esc(timeTxt)}"${r.clipW ? ` width="${r.clipW}"` : ''}${r.clipH ? ` height="${r.clipH}"` : ''} loading="lazy" decoding="async">
    </button>
    <button type="button" class="icon-btn danger clip-del" data-act="del" title="이 스냅 삭제" aria-label="스냅 #${num} 삭제">✕</button>
  </article>`;
}
function updateHeader() {
  const n = state.records.length;
  if (els.pillCount) els.pillCount.textContent = `조과 ${n}건`;
  if (els.tableCount) els.tableCount.textContent = n ? `전체 ${n}건` : '';
  if (els.btnClearAll) els.btnClearAll.hidden = n === 0;
  if (els.btnSaveSheet) els.btnSaveSheet.disabled = n === 0;
  if (els.storageInfo) {
    if (!n) { els.storageInfo.textContent = '스냅은 이 브라우저에만 저장됩니다'; }
    else {
      let chars = 0;
      for (const r of state.records) chars += (r.clip ? r.clip.length : 0);
      const kb = Math.max(1, Math.round(chars / 1024));
      els.storageInfo.textContent = `저장 ${n}건 · 약 ${kb} KB (장당 약 ${Math.max(1, Math.round(chars / n / 1024))} KB)`;
    }
  }
}
function renderNotepad() {
  const list = state.records;
  const n = list.length;
  els.clipList.innerHTML = list.map((r, i) => clipRowHtml(r, n - i)).join('');
  els.clipList.hidden = n === 0;
  els.recordsEmpty.hidden = n > 0;
  if (n === 0) {
    els.recordsEmpty.innerHTML = `<b>아직 조과 스냅이 없습니다</b>게임 화면을 공유하거나 F12 스샷 폴더를 감시하면, 물고기를 잡는 순간 조과 부분만 잘라 이 메모장에 번호와 함께 쌓입니다.`;
  }
  updateHeader();
}
function prependClipRow(rec) {
  const num = state.records.length; // 가장 새 스냅 = 가장 큰 번호 (기존 번호는 그대로)
  els.recordsEmpty.hidden = true;
  els.clipList.hidden = false;
  els.clipList.insertAdjacentHTML('afterbegin', clipRowHtml(rec, num));
  updateHeader();
}
function addClipRecord(info, meta) {
  const rec = {
    id: uid(),
    capturedAt: Number.isFinite(+meta.capturedAt) ? +meta.capturedAt : Date.now(),
    playTimeSec: (meta.playTimeSec != null && Number.isFinite(+meta.playTimeSec)) ? Math.max(0, Math.round(+meta.playTimeSec)) : null,
    clip: info.clip, clipW: info.clipW, clipH: info.clipH,
    source: meta.source || 'auto',
    fileName: meta.fileName ? String(meta.fileName).slice(0, 140) : '',
  };
  state.records.unshift(rec);
  const res = saveClipRecord(rec);
  if (res.dropped > 0) renderNotepad(); else prependClipRow(rec);
  if (!res.ok) {
    toast('브라우저 저장 공간이 부족해 이 스냅은 저장되지 않았습니다. 📥 전체 PNG 저장으로 백업한 뒤 🧹 전체 비우기를 해 주세요.', 'err', 5200);
  } else if (res.dropped > 0) {
    toast(`저장 공간이 부족해 가장 오래된 스냅 ${res.dropped}개를 자동으로 정리했습니다.`, 'warn', 4200);
  }
  return { rec, saved: res.ok, dropped: res.dropped };
}
function deleteClip(id) {
  const idx = state.records.findIndex(r => r.id === id);
  if (idx < 0) return;
  const num = state.records.length - idx;
  if (!window.confirm(`조과 스냅 #${num}을(를) 삭제할까요?`)) return;
  const [removed] = state.records.splice(idx, 1);
  try { localStorage.removeItem(LS.clipPrefix + removed.id); } catch (e) {}
  saveClipIndex();
  renderNotepad();
  toast(`조과 스냅 #${num}을(를) 삭제했습니다.`, 'ok');
}
function clearAllClips() {
  const n = state.records.length;
  if (!n) return;
  if (!window.confirm(`조과 스냅 ${n}건을 모두 비울까요? 되돌릴 수 없습니다.`)) return;
  for (const r of state.records) { try { localStorage.removeItem(LS.clipPrefix + r.id); } catch (e) {} }
  state.records = [];
  try { localStorage.removeItem(LS.records); } catch (e) {}
  renderNotepad();
  toast('조과 스냅 메모장을 모두 비웠습니다.', 'ok');
}
function openClipViewer(id) {
  const idx = state.records.findIndex(r => r.id === id);
  if (idx < 0) return;
  const r = state.records[idx];
  const num = state.records.length - idx;
  els.clipDlgTitle.textContent = `조과 스냅 #${num}`;
  const parts = [`잡은 시간 ${dateOf(r.capturedAt)} ${clockSecOf(r.capturedAt)}`,
    `플레이 시간 ${r.playTimeSec != null ? fmtPlayTime(r.playTimeSec) : '—'}`];
  if (r.fileName) parts.push(r.fileName);
  els.clipDlgSub.textContent = parts.join(' · ');
  els.clipDlgImg.src = r.clip;
  els.clipDlgImg.width = r.clipW || 0;
  els.clipDlgImg.height = r.clipH || 0;
  if (!els.clipDlg.open) els.clipDlg.showModal();
}

/* --------------------------------------------------------------------------
   8) 📺 자동 인식 — 화면 공유 (약 0.08초마다 조과 창 확인 → 즉시 크롭)
   -------------------------------------------------------------------------- */
/* 백그라운드 탭에서도 빠르게 깨어나는 인라인 Web Worker 타이머
   — Chrome 은 게임(RF4)이 앞에 있으면 뒤로 밀린 탭의 메인 스레드 setInterval/setTimeout 을
     1초(이상)로 조여 버린다. Web Worker 안의 setInterval 은 그대로 동작하므로
     조과 창 감시를 진짜 ~80ms 주기로 유지한다. (워커를 못 만들면 setInterval 로 폴백) */
const WORKER_TICK_MS = 80;       // 인라인 Web Worker 타이머 기본 틱 (~0.08초)
function startTickTimer(onTick, tickMs) {
  const ms = Math.max(10, Math.round(+tickMs || WORKER_TICK_MS));
  let worker = null, url = null, intervalId = null;
  const fire = () => {
    try {
      const r = onTick();
      if (r && typeof r.catch === 'function') r.catch(err => console.error(err));
    } catch (err) { console.error(err); }
  };
  const startInterval = () => {
    if (intervalId != null) return;
    intervalId = setInterval(fire, ms);
  };
  const cleanupWorker = () => {
    if (worker) { try { worker.onmessage = null; worker.onerror = null; worker.terminate(); } catch (e) {} worker = null; }
    if (url) { try { URL.revokeObjectURL(url); } catch (e) {} url = null; }
  };
  try {
    const src = `setInterval(function(){postMessage(1)},${ms});`;
    url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    worker = new Worker(url);
    worker.onmessage = fire;
    worker.onerror = () => { cleanupWorker(); startInterval(); }; // CSP 등으로 워커를 못 쓰면 메인 스레드 타이머로 폴백
  } catch (e) {
    cleanupWorker();
    startInterval();
  }
  return {
    tickMs: ms,
    get kind() { return worker ? 'worker' : (intervalId != null ? 'interval' : 'stopped'); },
    stop() { cleanupWorker(); if (intervalId != null) { clearInterval(intervalId); intervalId = null; } },
  };
}
function stopTickTimer(t) {
  if (!t) return;
  if (typeof t.stop === 'function') { try { t.stop(); } catch (e) {} }
  else { try { clearInterval(t); } catch (e) {} }
}
const CATCH_LOOP_MS = WORKER_TICK_MS;   // 화면 공유 감시 틱 주기 (~80ms, Web Worker 타이머)
const POPUP_CHECK_MS = 70;       // 조과 창 최소 확인 간격 (~70ms — 매 틱 확인)
const POPUP_SETTLE_MS = 320;     // 같은 조과 창이 뜬 직후 페이드인 구간
const CAP = {
  active: false, mode: '', stream: null, track: null, timer: null,
  sessionId: 0, sessionStart: 0, sessionStartAt: 0, frameInfo: '',
  popupOpen: false, lastFp: null, pendingFp: null, fpSettleUntil: 0,
  lastSnapAt: 0, lastSnapFp: null, lastSnapMs: null,
  lastTick: 0,
  stats: { checks: 0, saves: 0, startedAt: 0 },
};
function resetCaptureState() {
  CAP.popupOpen = false; CAP.lastFp = null; CAP.pendingFp = null;
  CAP.fpSettleUntil = 0; CAP.lastSnapAt = 0; CAP.lastSnapFp = null;
  CAP.lastTick = 0;
}
function snapshotVideoFrame(src, canvas) {
  const size = getSourceSize(src); if (!size) return null;
  if (!canvas) canvas = document.createElement('canvas');
  if (canvas.width !== size.w || canvas.height !== size.h) { canvas.width = size.w; canvas.height = size.h; }
  try { canvas.getContext('2d').drawImage(src, 0, 0, size.w, size.h); } catch (e) { return null; }
  return canvas;
}
function updateSnapPill() {
  if (!els.pillSpeed) return;
  if (CAP.lastSnapMs == null) { els.pillSpeed.textContent = '⚡ 0.01초 스냅'; return; }
  const v = CAP.lastSnapMs < 10 ? CAP.lastSnapMs.toFixed(1) : String(Math.round(CAP.lastSnapMs));
  els.pillSpeed.textContent = `⚡ 스냅 ${v}ms`;
}

async function startShare() {
  if (CAP.active) return;
  if (WATCH.active) stopFolderWatch('화면 공유를 시작하며 F12 스샷 폴더 감시를 중지했습니다.');
  ensureAudioContext(); // 사용자 클릭 시점에 오디오를 깨워 두어 게임 뒤에서도 알림음이 나게 함
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
    toast('이 브라우저는 화면 공유를 지원하지 않습니다. PC의 Chrome 또는 Edge 최신 버전에서 열어 주세요.', 'err', 5000);
    return;
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 12, max: 15 }, width: { ideal: 3840 }, height: { ideal: 2160 } },
      audio: false, selfBrowserSurface: 'exclude', surfaceSwitching: 'exclude',
    });
  } catch (err) {
    if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) toast('화면 공유가 취소되었습니다.', 'warn');
    else toast('화면 공유를 시작하지 못했습니다: ' + ((err && err.message) || err), 'err', 5000);
    return;
  }
  const track = stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
  if (!track) { toast('공유할 화면 트랙을 찾지 못했습니다.', 'err'); return; }
  CAP.stream = stream; CAP.track = track; CAP.mode = 'screen';
  try { track.contentHint = 'text'; } catch (e) {}
  const v = els.shareVideo;
  v.srcObject = stream;
  try { await v.play(); } catch (e) {}
  const applyAutoPreset = () => {
    const w = v.videoWidth, h = v.videoHeight; if (!w || !h) return;
    CAP.frameInfo = `${w}×${h}`;
    const autoKey = resolutionPresetKey(w, h);
    if (autoKey && state.settings.preset !== 'custom' && state.settings.preset !== autoKey && REGION_PRESETS[autoKey]) {
      state.settings.regions = cloneRegions(REGION_PRESETS[autoKey].regions);
      state.settings.preset = autoKey;
      saveSettings();
      syncPresetSelects();
      logCapture(`해상도(${w}×${h})에 맞춰 '${REGION_PRESETS[autoKey].label}' 프리셋을 자동 적용했습니다.`, 'ok');
    }
    if (CAP.active) updateShareUI();
  };
  applyAutoPreset();
  v.addEventListener('loadedmetadata', applyAutoPreset, { once: true });
  track.addEventListener('ended', () => { if (CAP.active) stopShare('화면 공유가 종료되었습니다.'); });
  resetCaptureState();
  CAP.sessionId++;
  CAP.sessionStart = Date.now(); CAP.sessionStartAt = performance.now();
  CAP.stats = { checks: 0, saves: 0, startedAt: performance.now() };
  CAP.active = true;
  startAudioKeepAlive(); // 캡처 중 오디오 절전 방지 (알림음이 켜져 있을 때만)
  updateShareUI();
  logCapture('화면 공유를 시작했습니다. 조과 창이 뜨는 순간 0.01초 만에 잘라 저장합니다.', 'ok');
  toast('📺 화면 공유 시작 — 조과 창이 뜨면 0.01초 만에 잘라 저장합니다.', 'ok', 3000);
  stopTickTimer(CAP.timer);
  CAP.timer = startTickTimer(loopTick, CATCH_LOOP_MS);
}
function stopShare(msg) {
  if (!CAP.active && !CAP.stream) return;
  stopTickTimer(CAP.timer); CAP.timer = null;
  stopAudioKeepAlive();
  try { if (CAP.track) CAP.track.stop(); } catch (e) {}
  try { if (CAP.stream) CAP.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
  try { els.shareVideo.pause(); } catch (e) {}
  els.shareVideo.srcObject = null;
  CAP.active = false; CAP.stream = null; CAP.track = null; CAP.mode = ''; CAP.frameInfo = '';
  CAP.sessionId++;
  resetCaptureState();
  updateShareUI();
  if (msg) { logCapture(msg); toast(msg, 'warn', 2400); }
}
function loopTick() {
  if (!CAP.active) return;
  const v = els.shareVideo;
  if (!v.videoWidth || !v.videoHeight) return;
  if (!CAP.frameInfo) { CAP.frameInfo = `${v.videoWidth}×${v.videoHeight}`; updateShareUI(); }
  const now = performance.now();
  if (now - CAP.lastTick < POPUP_CHECK_MS) return;
  CAP.lastTick = now;
  CAP.stats.checks++;
  try { checkCatch(now); } catch (e) { console.error(e); }
}
function checkCatch(now) {
  const v = els.shareVideo;
  const W = v.videoWidth, H = v.videoHeight;
  if (!W || !H) return;
  // 이번 틱: 아래 버튼 영역만 한 번 떠서 조과 창이 떴는지 본다 (4K는 절반으로 축소)
  const probe = grabButtonProbe(v, W, H);
  const probeView = probe ? makeFrameView(W, H, [probe]) : null;
  const popup = probeView ? detectCatchPopup(probeView) : false;
  if (popup) {
    if (!CAP.popupOpen) {
      // 같은 조과 창이 아주 잠깐(0.4초 안) 안 보였다 다시 보인 것이면 새 캡처가 아니다 (프레임 끊김 대비)
      let flickerSame = false;
      if (CAP.lastSnapAt && now - CAP.lastSnapAt < 400 && CAP.lastSnapFp) {
        try {
          const fpNow = catchSignature(v);
          if (fpNow && sigDiff(fpNow, CAP.lastSnapFp) <= 8) flickerSame = true;
        } catch (e) {}
      }
      CAP.popupOpen = true; CAP.pendingFp = null;
      if (flickerSame) { CAP.fpSettleUntil = now + POPUP_SETTLE_MS; return; }
      snapAutoCatch('popup', probe);
      return;
    }
    // 창을 닫지 않고 다음 물고기가 이어 뜨는 경우 → 이름·숫자 부분이 바뀌면 새 조과로 본다
    if (now < CAP.fpSettleUntil) {
      const fp = catchSignature(v);
      if (fp) CAP.lastFp = fp;
      CAP.pendingFp = null;
      return;
    }
    const fp = catchSignature(v);
    if (fp && CAP.lastFp && sigDiff(fp, CAP.lastFp) > 8) {
      if (CAP.pendingFp && sigDiff(fp, CAP.pendingFp) <= 8) {
        CAP.pendingFp = null;
        // 같은 틱의 버튼 프로브(방금 읽음)로 확인 → 같은 프레임으로 스냅
        if (detectCatchPopup(probeView)) { CAP.lastFp = fp; snapAutoCatch('popup-next', probe); }
      } else CAP.pendingFp = fp;
    } else CAP.pendingFp = null;
    return;
  }
  if (CAP.popupOpen) {
    CAP.popupOpen = false; CAP.lastFp = null; CAP.pendingFp = null;
  }
}
function snapAutoCatch(trigger, probe) {
  const v = els.shareVideo;
  const t0 = performance.now();
  // ① 같은 영상 프레임 한 장을 메모리로 복사 (버튼 띠=probe, 위쪽 이름·배지 띠만 영상에서 1번 복사)
  const frame = grabCatchFrame(v, probe);
  if (!frame) return null;
  // ② 그 같은 프레임에 조과 창(어두운 속 버튼 두 개)이 있으면 진짜 조과다.
  //    detectCatchPopup 이 버튼 속 밝기(avg<115 · brightFrac<0.35)까지 확인하므로 하늘·나무·밝은 속은 이미 걸러진다.
  //    라이브 스트림이 압축·흐림이면 findCatchChips 가 배지를 1개만 찾거나 0개로 놓칠 수 있다 — 그래도 버리지 않는다!
  if (!detectCatchPopup(frame)) { CAP.popupOpen = false; return null; }
  const chips = findCatchChips(frame);
  // 배지가 0개면 방금 받은 probe 가 ‘이미 닫힌 창의 낡은 프로브’가 아닌지 현재 영상으로 딱 한 번 더 확인한다.
  // (닫힌 뒤의 빈 화면 캡처 원천 봉쇄 — 진짜 조과 창이 아직 떠 있으면 그대로 통과)
  if (chips.length === 0 && !detectCatchPopup(v)) { CAP.popupOpen = false; return null; }
  // ③ 통과하자마자 ‘띠링~’ — 인코딩·저장보다 소리부터! (사용자가 삑소리를 바로 듣도록)
  CAP.lastSnapMs = Math.round((performance.now() - t0) * 10) / 10;
  playCatchChime();
  // ④ 크롭·인코딩은 메모리 안의 frame에서만 (영상 재읽기 0회, 같은 프레임 보장 + 배지 재탐색 생략)
  //    배지 ≥1: 배지 기준 타이트 크롭 · 배지 0: regions.catch 전체 크롭 (computeClipBox 가 알아서)
  const info = captureFromSource(frame, null, chips);
  if (!info) return null;
  const nowMs = Date.now();
  const play = CAP.sessionStart ? Math.max(0, Math.round((nowMs - CAP.sessionStart) / 1000)) : null;
  const res = addClipRecord(info, { capturedAt: nowMs, playTimeSec: play, source: 'auto' });
  res.rec.clipTight = !!(info.box && info.box.tight);
  const doneMs = Math.round((performance.now() - t0) * 10) / 10;
  CAP.lastSnapAt = performance.now();
  try { CAP.lastSnapFp = catchSignature(frame) || null; } catch (e) { CAP.lastSnapFp = null; }
  CAP.lastFp = CAP.lastSnapFp;
  CAP.fpSettleUntil = performance.now() + POPUP_SETTLE_MS;
  CAP.lastSnapMs = doneMs;
  CAP.stats.saves++;
  updateSnapPill();
  const num = state.records.length;
  toast(`🔔 조과 스냅 저장 #${num} · ${doneMs < 10 ? doneMs.toFixed(1) : Math.round(doneMs)}ms`, 'ok', 1800);
  logCapture(`조과 스냅 저장 #${num} · ${trigger} · ${info.clipW}×${info.clipH} · ${doneMs}ms`, 'ok');
  scheduleAutoRefresh(res.rec.id);
  return res.rec;
}
/* 감지 직후 뜬 창이 페이드인 중이었을 수 있으니, 같은 창이 아직 떠 있으면 0.32초 뒤 한 번 더 떠서 더 선명한 스냅으로 갱신.
   단, 그 새 프레임에도 조과 창이 그대로 떠 있고(어두운 속 버튼) 서명이 같을 때만! 창이 닫혔으면 절대 덮어쓰지 않는다.
   배지 개수(0~1개)로는 버리지 않는다 — 0개면 regions.catch 전체 크롭. */
function scheduleAutoRefresh(recId) {
  const sid = CAP.sessionId;
  setTimeout(() => {
    if (!CAP.active || sid !== CAP.sessionId) return;
    try {
      const v = els.shareVideo; if (!v.videoWidth) return;
      const frame = grabCatchFrame(v, null);       // 새 프레임 한 장 (버튼 띠 + 위쪽 띠)
      if (!frame) return;
      if (!detectCatchPopup(frame)) return;
      const chips = findCatchChips(frame);
      const fp = catchSignature(frame);
      if (!fp || !CAP.lastFp || sigDiff(fp, CAP.lastFp) > 10) return;
      const rec = state.records.find(r => r.id === recId); if (!rec) return;
      // 이 갱신은 더 선명한 타이트 크롭으로 다듬는 용도 — 배지 0개 프레임으로 타이트 크롭을 조과 영역 크롭으로 덮어쓰지 않는다
      if (!chips.length && rec.clipTight !== false) return;
      const info = captureFromSource(frame, null, chips); if (!info) return;
      if (info.clip !== rec.clip) {
        rec.clip = info.clip; rec.clipW = info.clipW; rec.clipH = info.clipH;
        rec.clipTight = !!(info.box && info.box.tight);
        try { localStorage.setItem(LS.clipPrefix + rec.id, rec.clip); } catch (e) {}
        const row = els.clipList.querySelector(`.clip-row[data-id="${rec.id}"] img`);
        if (row) row.src = rec.clip;
        logCapture(`조과 스냅 #${state.records.length - state.records.indexOf(rec)} 선명하게 갱신 (${Math.round(info.ms)}ms)`, 'ok');
      }
    } catch (e) {}
  }, POPUP_SETTLE_MS);
}

/* --------------------------------------------------------------------------
   9) 📸 수동 인식 — F12 스샷 폴더 감시 · 직접 열기 · Ctrl+V
   -------------------------------------------------------------------------- */
const WATCH_POLL_MS = 500;       // 폴더를 확인하는 주기 (~0.5초)
const SHOT_SETTLE_MS = 100;      // 새 스샷을 발견한 뒤 파일 쓰기가 끝나기를 기다리는 시간
const SHOT_EXT_RE = /\.(png|jpe?g|webp)$/i;
const WATCH = {
  active: false, dir: null, name: '', timer: null, startedAt: 0,
  seen: new Set(), baseline: 0, queue: [], busy: false, scanning: false,
  errCount: 0, errLogged: false,
  stats: { checks: 0, found: 0, saves: 0, misses: 0, errors: 0, startedAt: 0 },
};
function sleepMs(ms) { return new Promise(r => setTimeout(r, ms)); }
function isShotImageName(name) { return SHOT_EXT_RE.test(String(name || '')); }

/* 디렉터리 핸들에서 이미지 파일 목록을 읽는다 (values() 우선, 없으면 entries()). */
async function listDirImages(dir) {
  const out = [];
  if (!dir) return out;
  let it = null;
  try {
    if (typeof dir.values === 'function') it = dir.values();
    else if (typeof dir.entries === 'function') it = dir.entries();
    else if (typeof dir[Symbol.asyncIterator] === 'function') it = dir[Symbol.asyncIterator]();
  } catch (e) { it = null; }
  if (!it) return out;
  for await (const item of it) {
    let name = '', handle = item;
    if (Array.isArray(item)) { name = item[0]; handle = item[1]; }
    else if (item && typeof item === 'object') name = item.name || '';
    if (!handle) continue;
    if (handle.kind && handle.kind !== 'file') continue;
    if (!name) name = handle.name || '';
    if (!name || !isShotImageName(name)) continue;
    if (name.startsWith('.') || name.startsWith('~')) continue; // 숨김·임시 파일 제외
    out.push({ name, handle });
  }
  out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return out;
}
async function loadShotImage(file) {
  // 4K 스크린샷은 createImageBitmap 이 첫 픽셀 읽기까지 훨씬 빠르다 (디코딩 1번 + 크롭 ~15ms)
  if (typeof window.createImageBitmap === 'function') {
    try {
      const bmp = await window.createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      if (bmp && bmp.width && bmp.height) return { img: bmp, url: null, bitmap: true };
      if (bmp && bmp.close) { try { bmp.close(); } catch (e) {} }
    } catch (e) { /* 아래 Image 경로로 대체 */ }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      try { if (img.decode) await img.decode(); } catch (e) {}
      resolve({ img, url, bitmap: false });
    };
    img.onerror = () => { try { URL.revokeObjectURL(url); } catch (e) {} reject(new Error('이미지를 읽지 못했습니다.')); };
    img.src = url;
  });
}
function shotAspectFamily(key) { return (key === '16:10' || key === 'ultrawide') ? key : '16:9'; }
function autoMatchShotPreset(w, h) {
  const key = resolutionPresetKey(w, h);
  if (!key) return;
  const cur = state.settings.preset;
  if (cur === 'custom' || !REGION_PRESETS[key]) return;
  if (shotAspectFamily(cur) === shotAspectFamily(key)) return;
  applyPreset(key, { silent: true });
  logCapture(`스샷 해상도(${w}×${h})에 맞춰 '${REGION_PRESETS[key].label}' 프리셋을 적용했습니다.`, 'ok');
}
async function startFolderWatch() {
  if (WATCH.active) return;
  if (typeof window.showDirectoryPicker !== 'function') {
    toast('이 브라우저는 폴더 감시(File System Access API)를 지원하지 않아요. PC용 Chrome/Edge 최신 버전에서 열거나 ‘🖼 스샷 파일 직접 열기’·Ctrl+V 붙여넣기를 사용해 주세요.', 'err', 6000);
    logCapture('이 브라우저는 F12 스샷 폴더 감시를 지원하지 않습니다. ‘🖼 스샷 파일 직접 열기’를 사용해 주세요.', 'err');
    return;
  }
  ensureAudioContext();
  let dir;
  try {
    dir = await window.showDirectoryPicker({ mode: 'read' });
  } catch (err) {
    if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) toast('폴더 선택이 취소되었습니다.', 'warn');
    else if (err && err.name === 'SecurityError') toast('폴더 감시를 시작할 수 없어요. https 주소나 localhost에서 열어 주세요.', 'err', 5000);
    else toast('F12 스샷 폴더를 열지 못했습니다: ' + ((err && err.message) || err), 'err', 5000);
    return;
  }
  if (!dir || WATCH.active) return;
  if (CAP.active) stopShare('수동 인식 폴더 감시를 시작하며 화면 공유를 중지했습니다.');
  let files = [];
  try { files = await listDirImages(dir); }
  catch (err) { toast('스샷 폴더를 읽지 못했습니다: ' + ((err && err.message) || err), 'err', 5000); return; }
  if (WATCH.active) return;
  WATCH.dir = dir; WATCH.name = dir.name || 'Screenshots';
  WATCH.seen = new Set(files.map(f => f.name));
  WATCH.baseline = files.length;
  WATCH.queue = []; WATCH.busy = false; WATCH.scanning = false; WATCH.errCount = 0; WATCH.errLogged = false;
  WATCH.startedAt = Date.now();
  WATCH.stats = { checks: 0, found: 0, saves: 0, misses: 0, errors: 0, startedAt: performance.now() };
  WATCH.active = true;
  startAudioKeepAlive(); // 감시 중 오디오 절전 방지 (알림음이 켜져 있을 때만)
  CAP.sessionId++;
  CAP.sessionStart = WATCH.startedAt; CAP.sessionStartAt = performance.now();
  CAP.frameInfo = '';
  resetCaptureState();
  updateShareUI();
  stopTickTimer(WATCH.timer); WATCH.timer = null;
  WATCH.timer = startTickTimer(watchTick, WATCH_POLL_MS);
  logCapture(`F12 스샷 폴더 감시를 시작했습니다 — ‘${WATCH.name}’ 폴더에 이미 있던 스샷 ${WATCH.baseline}장은 건너뛰고, 지금부터 새로 저장되는 스샷만 스냅합니다.`, 'ok');
  toast(`📁 ‘${WATCH.name}’ 감시 시작 — 기존 스샷 ${WATCH.baseline}장은 건너뛰고 새 스샷만 스냅합니다.`, 'ok', 4200);
}
function stopFolderWatch(msg) {
  if (!WATCH.active && !WATCH.timer) return;
  stopTickTimer(WATCH.timer); WATCH.timer = null;
  stopAudioKeepAlive();
  WATCH.active = false; WATCH.dir = null; WATCH.queue = []; WATCH.busy = false;
  CAP.sessionId++;
  updateShareUI();
  if (msg) { logCapture(msg); toast(msg, 'warn', 2400); }
}
async function watchTick() {
  if (!WATCH.active || WATCH.scanning) return;
  WATCH.scanning = true;
  try {
    WATCH.stats.checks++;
    let files = [];
    try { files = await listDirImages(WATCH.dir); }
    catch (err) { WATCH.stats.errors++; WATCH.errCount++; throw err; }
    WATCH.errCount = 0;
    let added = 0; const newNames = [];
    for (const f of files) {
      if (!WATCH.active) break;
      if (WATCH.seen.has(f.name)) continue;
      WATCH.seen.add(f.name);
      WATCH.queue.push(f);
      newNames.push(f.name);
      added++;
      WATCH.stats.found++;
    }
    if (added) logCapture(`새 F12 스샷 ${added}장을 찾았습니다: ${newNames.join(', ')}`);
    runShotQueue();
  } catch (err) {
    if (WATCH.errCount >= 3) {
      logCapture('F12 스샷 폴더를 읽지 못해 감시를 멈췄습니다: ' + ((err && err.message) || err), 'err');
      toast('스샷 폴더에 접근할 수 없어 폴더 감시를 멈췄어요.', 'err', 5000);
      stopFolderWatch();
    } else if (!WATCH.errLogged) {
      WATCH.errLogged = true;
      logCapture('F12 스샷 폴더를 읽지 못했습니다(다시 시도): ' + ((err && err.message) || err), 'err');
    }
  } finally {
    WATCH.scanning = false;
  }
}
async function runShotQueue() {
  if (WATCH.busy) return;
  WATCH.busy = true;
  try {
    while (WATCH.queue.length) {
      if (!WATCH.active && !WATCH.queue[0].direct) { WATCH.queue = []; break; }
      const entry = WATCH.queue.shift();
      if (!WATCH.active && !entry.direct) continue;
      try { await processShotEntry(entry); }
      catch (err) {
        WATCH.stats.errors++;
        logCapture(`스샷 ‘${entry.name}’을(를) 처리하지 못했습니다: ${(err && err.message) || err}`, 'err');
      }
    }
  } finally { WATCH.busy = false; }
}
async function processShotEntry(entry) {
  const sid = CAP.sessionId;
  const name = entry.name || 'screenshot.png';
  const direct = !!entry.direct;
  const alive = () => sid === CAP.sessionId && (direct || WATCH.active);
  if (!alive()) return;
  // 게임이 스샷을 다 쓴 뒤에 읽도록 잠깐 기다렸다가, 파일이 비어 있으면 조금 더 기다린다
  let file = null;
  for (let i = 0; i < 6; i++) {
    await sleepMs(i === 0 ? SHOT_SETTLE_MS : 120);
    if (!alive()) return;
    try { file = entry.handle && entry.handle.getFile ? await entry.handle.getFile() : entry.handle; } catch (e) { file = null; }
    if (file && file.size > 0) break;
    file = null;
  }
  if (!file || !file.size) {
    WATCH.stats.misses++;
    logCapture(`스샷 파일 ‘${name}’이(가) 아직 비어 있어 건너뛰었습니다.`, 'warn');
    return;
  }
  let loaded = null;
  try {
    loaded = await loadShotImage(file);
  } catch (err) {
    WATCH.stats.errors++;
    logCapture(`스샷 ‘${name}’을(를) 열지 못했습니다: ${(err && err.message) || err}`, 'err');
    toast(`스샷을 열지 못했어요: ${name}`, 'err');
    return;
  }
  const img = loaded.img;
  try {
    const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    if (!W || !H) { logCapture(`스샷 ‘${name}’에서 그림 크기를 읽지 못했습니다.`, 'err'); return; }
    autoMatchShotPreset(W, H);
    CAP.frameInfo = `${W}×${H}`;
    if (!alive()) return;
    const t0 = performance.now();
    const info = captureFromSource(img);
    if (!info) { WATCH.stats.misses++; logCapture(`스샷 ‘${name}’에서 조과 부분을 자르지 못했습니다.`, 'warn'); return; }
    playCatchChime(); // ‘띠링~’ — 저장(localStorage)보다 먼저, 클립이 확인되는 즉시
    const capturedAt = (file.lastModified && Number.isFinite(file.lastModified)) ? file.lastModified : Date.now();
    const sessionStart = WATCH.active ? WATCH.startedAt : CAP.sessionStart;
    const playTimeSec = sessionStart ? Math.max(0, Math.round((capturedAt - sessionStart) / 1000)) : 0;
    const source = direct ? (entry.paste ? 'paste' : 'file') : 'manual';
    const res = addClipRecord(info, { capturedAt, playTimeSec, source, fileName: name });
    const doneMs = Math.round((performance.now() - t0) * 10) / 10;
    WATCH.stats.saves++;
    CAP.lastSnapMs = doneMs;
    updateSnapPill();
    const num = state.records.length;
    toast(`🔔 조과 스냅 저장 #${num} · ${doneMs < 10 ? doneMs.toFixed(1) : Math.round(doneMs)}ms`, 'ok', 1800);
    logCapture(`스샷 스냅 저장 #${num}: ${name} · ${info.clipW}×${info.clipH} · ${doneMs}ms`, 'ok');
  } finally {
    try { if (loaded.url) URL.revokeObjectURL(loaded.url); } catch (e) {}
    try { if (loaded.bitmap && img && img.close) img.close(); } catch (e) {}
  }
}
/* 🖼 스샷 파일 직접 열기 — 폴더 감시가 안 되는 브라우저나 한 장만 스냅하고 싶을 때 */
async function onShotFilesPicked() {
  const files = els.shotFile && els.shotFile.files ? Array.from(els.shotFile.files) : [];
  if (els.shotFile) els.shotFile.value = '';
  const imgs = files.filter(f => isShotImageName(f.name) || /^image\//.test(f.type || ''));
  if (!imgs.length) { toast('스크린샷 이미지 파일(PNG · JPG · WEBP)을 골라 주세요.', 'warn'); return; }
  ensureAudioContext();
  if (CAP.active) stopShare('수동 인식(스샷 파일 열기)을 시작하며 화면 공유를 중지했습니다.');
  if (!WATCH.active) { CAP.sessionId++; CAP.sessionStart = Date.now(); CAP.sessionStartAt = performance.now(); }
  logCapture(`스샷 파일 ${imgs.length}장을 직접 열어 조과 스냅을 만듭니다: ${imgs.map(f => f.name).join(', ')}`);
  for (const f of imgs) {
    const name = f.name || 'screenshot.png';
    WATCH.queue.push({ name, direct: true, handle: { kind: 'file', name, getFile: async () => f } });
  }
  runShotQueue();
}
/* Ctrl+V — 클립보드에 복사해 둔 스크린샷 이미지를 조과 스냅으로 */
function onClipboardPaste(e) {
  const items = e.clipboardData && e.clipboardData.items;
  if (!items || !items.length) return;
  let file = null;
  for (const it of items) {
    if (it.kind === 'file' && /^image\//.test(it.type || '')) { file = it.getAsFile(); if (file) break; }
  }
  if (!file) return;
  e.preventDefault();
  ensureAudioContext();
  if (!CAP.active && !WATCH.active) { CAP.sessionId++; CAP.sessionStart = Date.now(); CAP.sessionStartAt = performance.now(); }
  const name = file.name || `clipboard_${stamp()}.png`;
  WATCH.queue.push({ name, direct: true, paste: true, handle: { kind: 'file', name, getFile: async () => file } });
  toast('📋 클립보드 이미지를 조과 스냅으로 처리합니다…', 'ok', 1500);
  runShotQueue();
}

/* --------------------------------------------------------------------------
   10) 공유 UI · 모드 전환
   -------------------------------------------------------------------------- */
function updateShareUI() {
  const active = CAP.active, watching = WATCH.active, manual = state.settings.recMode === 'manual';
  const btn = els.btnShare;
  if (manual) {
    if (watching) { btn.textContent = '■ 폴더 감시 중지'; btn.classList.remove('pri'); btn.classList.add('danger'); }
    else { btn.textContent = '📁 F12 스샷 폴더 감시 시작'; btn.classList.add('pri'); btn.classList.remove('danger'); }
    btn.title = watching ? 'F12 스샷 폴더 감시를 멈춥니다'
      : 'RF4 F12 스크린샷 폴더(예: 문서\\Russian Fishing 4\\Screenshots)를 골라 감시를 시작합니다 — 기존 스샷은 건너뛰고 새 스샷만 스냅합니다';
  } else if (active) {
    btn.textContent = '■ 공유 중지'; btn.classList.remove('pri'); btn.classList.add('danger');
    btn.title = '게임 화면 공유를 멈춥니다';
  } else {
    btn.textContent = '📺 게임 화면 공유 시작'; btn.classList.add('pri'); btn.classList.remove('danger');
    btn.title = '게임 화면을 공유하면 조과 창이 뜨는 순간 조과 부분만 0.01초 만에 잘라 메모장에 저장합니다';
  }
  const setModeBtn = (el, sel) => { if (!el) return; el.setAttribute('aria-selected', sel ? 'true' : 'false'); el.classList.toggle('active', !!sel); };
  setModeBtn(els.modeAuto, !manual);
  setModeBtn(els.modeManual, manual);
  if (els.btnOpenShot) els.btnOpenShot.hidden = !manual;
  const dot = els.captureDot;
  dot.className = 'rec-dot' + (active || watching ? ' active' : '');
  dot.title = active ? '화면 공유 중' : watching ? 'F12 스샷 폴더 감시 중' : '자동 기록 꺼짐';
  const pill = els.pillShare;
  if (active) {
    pill.textContent = '화면 공유 중' + (CAP.frameInfo ? ' · ' + CAP.frameInfo : '');
    pill.className = 'pill live';
  } else if (watching) {
    pill.textContent = `📸 스샷 폴더 감시 중 · ${WATCH.name}`;
    pill.className = 'pill live';
  } else {
    pill.textContent = manual ? '스샷 폴더 감시 꺼짐' : '화면 공유 꺼짐';
    pill.className = 'pill';
  }
  updateSnapPill();
}
function setRecMode(mode, opts) {
  opts = opts || {};
  mode = mode === 'manual' ? 'manual' : 'auto';
  const prev = state.settings.recMode === 'manual' ? 'manual' : 'auto';
  if (prev === mode) { updateShareUI(); return; }
  if (CAP.active) stopShare('인식 모드를 바꾸며 화면 공유를 중지했습니다.');
  if (WATCH.active) stopFolderWatch('인식 모드를 바꾸며 F12 스샷 폴더 감시를 중지했습니다.');
  state.settings.recMode = mode;
  saveSettings();
  updateShareUI();
  if (!opts.silent) {
    toast(mode === 'manual' ? '📸 수동 인식 모드 — F12 스샷 폴더를 감시해 새 스크린샷을 스냅합니다.' : '📺 자동 인식 모드 — 게임 화면을 공유해 조과 창이 뜨면 0.01초 만에 스냅합니다.', 'ok');
    logCapture(mode === 'manual' ? '인식 모드: 📸 수동 인식 (F12 스샷)' : '인식 모드: 📺 자동 인식 (화면 공유)');
  }
}

/* --------------------------------------------------------------------------
   11) 수역 지도 (maps/*.webp · 접었다 펴는 카드)
   -------------------------------------------------------------------------- */
const map = {
  wrap: null, canvas: null, ctx: null, CSSW: 0, CSSH: 0, dpr: 1, ro: null,
  view: { scale: 5, ox: 0, oy: 0 }, fitScale: 5, fitted: false,
  drag: null, images: new Map(), custom: null,
};
function normPlace(s) {
  return String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[\s_]+/g, ' ').replace(/[·.,/]+/g, ' ').trim();
}
function waterbodyByName(name) {
  const q = normPlace(name); if (!q) return null;
  for (const m of RF4_MAPS) {
    if (normPlace(m.ko) === q || normPlace(m.en) === q) return m;
    if ((m.aliases || []).some(a => normPlace(a) === q)) return m;
  }
  return null;
}
function activeWaterbody() { return RF4_MAP_BY_ID.get(state.settings.mapId) || RF4_MAPS[0]; }
function loadWaterbodyImage(wb) {
  if (!wb) return null;
  let entry = map.images.get(wb.id);
  if (entry) return entry;
  const img = new Image();
  entry = { img, loaded: false, failed: false };
  map.images.set(wb.id, entry);
  img.decoding = 'async';
  img.onload = () => { entry.loaded = true; if (activeWaterbody().id === wb.id) drawMap(); };
  img.onerror = () => { entry.failed = true; if (activeWaterbody().id === wb.id) drawMap(); };
  img.src = wb.img;
  return entry;
}
function currentWaterbodyImage(wb) {
  if (!wb) return null;
  if (map.custom && map.custom.mapId === wb.id && map.custom.img && map.custom.img.complete && map.custom.img.naturalWidth) return map.custom.img;
  const entry = loadWaterbodyImage(wb);
  if (entry && entry.loaded && entry.img.naturalWidth) return entry.img;
  return null;
}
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
function fitMap() {
  if (!map.CSSW) return;
  const W = map.CSSW, H = map.CSSH;
  const wb = activeWaterbody();
  let minX = wb.bounds[0], minY = wb.bounds[1], maxX = wb.bounds[2], maxY = wb.bounds[3];
  if (!(maxX > minX) || !(maxY > minY)) { minX = 0; maxX = 100; minY = 0; maxY = 100; }
  const sx = Math.max(1, maxX - minX), sy = Math.max(1, maxY - minY);
  const pad = 1.04;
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
function drawMapGrid(ctx, W, H, v, onImage) {
  const step = niceStep(76 / v.scale);
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = onImage ? 'rgba(10,24,30,.20)' : 'rgba(255,255,255,.06)';
  ctx.fillStyle = onImage ? 'rgba(8,20,26,.85)' : 'rgba(150,176,184,.62)';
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
function drawWaterbodyImage(ctx, wb, img, v) {
  const b = wb.bounds;
  const x = v.ox + b[0] * v.scale, y = v.oy - b[3] * v.scale;
  const w = (b[2] - b[0]) * v.scale, h = (b[3] - b[1]) * v.scale;
  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, x, y, w, h);
  ctx.fillStyle = 'rgba(7,18,24,.10)';
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}
function drawWaterbodyStatus(ctx, W, H, wb) {
  const entry = map.images.get(wb.id);
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '600 13px "Noto Sans KR","Malgun Gothic",sans-serif';
  const failed = !!(entry && entry.failed);
  const msg = failed ? `지도 이미지를 불러오지 못했습니다 (${wb.img}) — maps 폴더를 확인해 주세요` : `${wb.ko} 지도 불러오는 중…`;
  const tw = Math.min(W - 24, ctx.measureText(msg).width + 24);
  ctx.fillStyle = 'rgba(7,17,22,.84)'; roundRect(ctx, (W - tw) / 2, H / 2 - 17, tw, 34, 9); ctx.fill();
  ctx.fillStyle = failed ? '#ff8078' : '#cfe0e1';
  ctx.fillText(msg, W / 2, H / 2);
  ctx.restore();
}
function drawMap() {
  const ctx = map.ctx; if (!ctx || !map.CSSW) return;
  const W = map.CSSW, H = map.CSSH; const v = map.view;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0c212b'); bg.addColorStop(1, '#08151a');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const wb = activeWaterbody();
  const img = wb ? currentWaterbodyImage(wb) : null;
  if (img && wb) drawWaterbodyImage(ctx, wb, img, v);
  drawMapGrid(ctx, W, H, v, !!img);
  if (wb && !img) drawWaterbodyStatus(ctx, W, H, wb);
  drawNorthMark(ctx);
}
function zoomMapAt(factor, cx, cy) {
  const v = map.view;
  const minS = (map.fitScale || 1) * 0.25, maxS = (map.fitScale || 1) * 60;
  const ns = clamp(v.scale * factor, minS, maxS); const k = ns / v.scale;
  v.ox = cx - (cx - v.ox) * k; v.oy = cy - (cy - v.oy) * k; v.scale = ns;
  drawMap();
}
function setupMap() {
  map.wrap = els.mapWrap; map.canvas = els.mapCanvas;
  if (!map.wrap || !map.canvas) return;
  resizeMapCanvas();
  if (typeof ResizeObserver !== 'undefined') {
    map.ro = new ResizeObserver(() => {
      resizeMapCanvas();
      // 전체 보기 상태(직접 확대하지 않은 상태)면 창 크기 변화에 맞춰 다시 맞춘다
      if (!map.fitted || Math.abs(map.view.scale - map.fitScale) < 1e-6) fitMap(); else drawMap();
    });
    map.ro.observe(map.wrap);
  }
  const canvas = map.canvas;
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    map.drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: map.view.ox, oy: map.view.oy, moved: false };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', e => {
    if (!map.drag || map.drag.id !== e.pointerId) return;
    const dx = e.clientX - map.drag.sx, dy = e.clientY - map.drag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) map.drag.moved = true;
    if (map.drag.moved) { map.view.ox = map.drag.ox + dx; map.view.oy = map.drag.oy + dy; drawMap(); }
  });
  const endDrag = e => {
    if (!map.drag || map.drag.id !== e.pointerId) return;
    map.drag = null; canvas.classList.remove('dragging');
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => { if (map.drag) { map.drag = null; canvas.classList.remove('dragging'); } });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    zoomMapAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
  }, { passive: false });
  els.mapZoomIn.addEventListener('click', () => zoomMapAt(1.4, map.CSSW / 2, map.CSSH / 2));
  els.mapZoomOut.addEventListener('click', () => zoomMapAt(1 / 1.4, map.CSSW / 2, map.CSSH / 2));
  els.mapFit.addEventListener('click', () => fitMap());
}
function updateMapHeader() {
  const wb = activeWaterbody(); if (!wb) return;
  const b = wb.bounds;
  const custom = !!(map.custom && map.custom.mapId === wb.id);
  if (els.mapBounds) els.mapBounds.textContent = `좌표 X ${b[0]}~${b[2]} · Y ${b[1]}~${b[3]}`;
  if (els.mapBadge) {
    const sub = `Lv.${wb.level} · X ${b[0]}~${b[2]} · Y ${b[1]}~${b[3]}` + (custom ? ` · 사용자 지도: ${map.custom.name}` : '');
    els.mapBadge.innerHTML = `<b>${esc(wb.ko)}</b><span>${esc(sub)}</span>`;
    els.mapBadge.title = `${wb.ko} (${wb.en}) · ${sub}`;
  }
  if (els.mapCustomClear) els.mapCustomClear.hidden = !custom;
  if (els.mapCustomBtn) els.mapCustomBtn.textContent = custom ? '🖼 지도 교체' : '🖼 내 지도 이미지';
  if (els.mapWaterbody && els.mapWaterbody.value !== wb.id) els.mapWaterbody.value = wb.id;
}
function setWaterbody(id, opts) {
  opts = opts || {};
  const wb = RF4_MAP_BY_ID.get(id) || RF4_MAPS[0];
  const changed = state.settings.mapId !== wb.id;
  state.settings.mapId = wb.id;
  saveSettings();
  if (els.mapWaterbody && els.mapWaterbody.value !== wb.id) els.mapWaterbody.value = wb.id;
  loadWaterbodyImage(wb);
  updateMapHeader();
  if (map.CSSW && (!els.mapCard || !els.mapCard.hidden)) {
    if (changed || opts.force) fitMap(); else drawMap();
  }
}
function applyCustomMap(dataUrl, name, mapId) {
  return new Promise(resolve => {
    if (!dataUrl || !RF4_MAP_BY_ID.has(mapId)) return resolve(false);
    const img = new Image();
    img.onload = () => { map.custom = { img, name: name || '내 지도', mapId, dataUrl }; updateMapHeader(); drawMap(); resolve(true); };
    img.onerror = () => resolve(false);
    img.src = dataUrl;
  });
}
async function loadCustomMapFile(file) {
  if (!file || !/^image\//.test(file.type || '')) { toast('이미지 파일(PNG · JPG · WebP 등)을 골라 주세요.', 'warn'); return; }
  if (file.size > 12 * 1024 * 1024) { toast('이미지가 너무 큽니다. 12MB 이하 파일을 골라 주세요.', 'warn'); return; }
  let dataUrl = '';
  try {
    dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result || '')); r.onerror = () => rej(new Error('파일을 읽지 못했습니다.')); r.readAsDataURL(file); });
  } catch (e) { toast('파일을 읽지 못했습니다.', 'err'); return; }
  if (!dataUrl) return;
  const wb = activeWaterbody();
  const ok = await applyCustomMap(dataUrl, file.name, wb.id);
  if (!ok) { toast('이미지를 열지 못했습니다. 다른 파일을 골라 주세요.', 'err'); return; }
  let saved = true;
  try {
    if (dataUrl.length > 2800000) throw new Error('too big');
    localStorage.setItem(LS.customMap, JSON.stringify({ mapId: wb.id, name: file.name, dataUrl }));
  } catch (e) { saved = false; }
  toast(`‘${file.name}’ 지도를 ${wb.ko} 배경으로 불러왔습니다 (좌표 X ${wb.bounds[0]}~${wb.bounds[2]} · Y ${wb.bounds[1]}~${wb.bounds[3]}).` + (saved ? '' : ' 용량이 커서 이번 세션에만 표시됩니다.'), 'ok', 4500);
}
function clearCustomMap() {
  map.custom = null;
  try { localStorage.removeItem(LS.customMap); } catch (e) {}
  updateMapHeader(); drawMap();
  toast('기본 수역 지도로 되돌렸습니다.', 'ok');
}
function loadStoredCustomMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS.customMap) || 'null');
    if (!raw || !raw.dataUrl || !RF4_MAP_BY_ID.has(raw.mapId)) return;
    applyCustomMap(raw.dataUrl, raw.name, raw.mapId);
  } catch (e) {}
}

/* --------------------------------------------------------------------------
   12) 📥 전체 PNG 저장 — 모든 스냅 + 번호·잡은 시간·플레이 시간을 한 장의 시트로
   -------------------------------------------------------------------------- */
const SHEET = { W: 680, M: 20, GAP: 8, SCALE: 2, PAD: 10, NUMW: 38, IMGW: 260, IMGH: 140 };
const SHEET_FONT = '"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo","Segoe UI",system-ui,sans-serif';
const SHEET_MONO = 'ui-monospace,"Cascadia Mono","Consolas","SFMono-Regular",Menlo,monospace';
function loadImageSrc(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      try { if (img.decode) await img.decode(); } catch (e) {}
      resolve(img);
    };
    img.onerror = () => reject(new Error('이미지를 불러오지 못했습니다.'));
    img.src = src;
  });
}
async function buildSheetCanvas() {
  const list = state.records.slice().reverse(); // 오래된 것부터 #1, #2, …
  if (!list.length) return null;
  const imgs = await Promise.all(list.map(r => loadImageSrc(r.clip).catch(() => null)));
  const S = SHEET.SCALE, W = SHEET.W * S, M = SHEET.M * S, innerW = W - M * 2, gap = SHEET.GAP * S;
  const cardPad = SHEET.PAD * S, numW = SHEET.NUMW * S, imgMaxW = SHEET.IMGW * S, imgMaxH = SHEET.IMGH * S;
  const colGap = 10 * S, metaH = 34 * S, headH = 92 * S, footH = 34 * S;
  const items = list.map((r, i) => {
    const im = imgs[i];
    const natW = im ? (im.naturalWidth || im.width) : (r.clipW || 480);
    const natH = im ? (im.naturalHeight || im.height) : (r.clipH || 160);
    const sc = Math.min(1, imgMaxW / natW, imgMaxH / natH);
    const dw = Math.max(1, Math.round(natW * sc)), dh = Math.max(1, Math.round(natH * sc));
    return { r, im, num: i + 1, dw, dh, cardH: cardPad * 2 + Math.max(dh, metaH) };
  });
  const slotW = Math.min(imgMaxW, Math.max(...items.map(it => it.dw))); // 스냅 폭에 맞춘 이미지 칸(왼쪽 정렬)
  let totalH = M + headH;
  for (const it of items) totalH += it.cardH + gap;
  totalH += footH + M - gap;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = Math.max(160 * S, totalH);
  const g = cv.getContext('2d');
  // 배경
  const bgGrad = g.createLinearGradient(0, 0, 0, cv.height);
  bgGrad.addColorStop(0, '#0c1d26'); bgGrad.addColorStop(1, '#081319');
  g.fillStyle = bgGrad; g.fillRect(0, 0, cv.width, cv.height);
  // 헤더
  const d = new Date();
  const wbKo = activeWaterbody().ko;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#f6b542';
  g.font = `800 ${Math.round(22 * S)}px ${SHEET_FONT}`;
  g.fillText('🎣 RF4 조과 스냅', M, M + 28 * S);
  g.fillStyle = '#cfe0e1';
  g.font = `600 ${Math.round(11.5 * S)}px ${SHEET_FONT}`;
  g.fillText(`${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 · ${wbKo} · 총 ${list.length}마리`, M, M + 50 * S);
  g.fillStyle = '#90aab2';
  g.font = `500 ${Math.round(9.5 * S)}px ${SHEET_FONT}`;
  g.fillText('잡은 시간 · 플레이 시간과 함께 조과 창을 0.01초 만에 잘라 모은 스냅입니다', M, M + 68 * S);
  // 라벨 + 값 한 쌍을 그리고, 이어지는 x 위치를 돌려준다
  const drawPair = (label, value, x, cy) => {
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(10.5 * S)}px ${SHEET_FONT}`;
    g.fillStyle = '#90aab2';
    g.fillText(label, x, cy);
    const lw = g.measureText(label).width;
    g.font = `600 ${Math.round(14 * S)}px ${SHEET_MONO}`;
    g.fillStyle = '#eef5f3';
    g.fillText(value, x + lw + 6 * S, cy);
    return x + lw + 6 * S + g.measureText(value).width;
  };
  // 카드들 — 한 줄에 번호 · 스냅 · 시간 (앱 메모장과 같은 콤팩트 가로 배열)
  let y = M + headH;
  for (const it of items) {
    const cardH = it.cardH;
    g.fillStyle = '#12222b';
    roundRect(g, M, y, innerW, cardH, 12 * S); g.fill();
    g.strokeStyle = '#24414e'; g.lineWidth = Math.max(1, S * 0.8);
    roundRect(g, M, y, innerW, cardH, 12 * S); g.stroke();
    // 번호
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = '#f6b542';
    g.font = `800 ${Math.round(16 * S)}px ${SHEET_MONO}`;
    g.fillText(`#${it.num}`, M + cardPad, y + cardH / 2);
    // 스냅 이미지 (왼쪽 정렬 · 카드 안에서 세로 가운데)
    const ix = M + cardPad + numW + colGap;
    const iy = y + Math.round((cardH - it.dh) / 2);
    if (it.im) {
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(it.im, ix, iy, it.dw, it.dh);
      g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = Math.max(1, S * 0.5);
      g.strokeRect(ix + 0.5, iy + 0.5, it.dw - 1, it.dh - 1);
    } else {
      g.fillStyle = '#0c1a21'; g.fillRect(ix, iy, it.dw, it.dh);
      g.fillStyle = '#90aab2'; g.textAlign = 'center';
      g.font = `600 ${Math.round(11 * S)}px ${SHEET_FONT}`;
      g.fillText('스냅 이미지를 불러오지 못했습니다', ix + it.dw / 2, iy + it.dh / 2);
    }
    // 메타 2줄: 잡은 시간 / 플레이 시간 · 출처
    const mx = ix + slotW + colGap;
    const metaTop = y + Math.round((cardH - metaH) / 2);
    const cy1 = metaTop + Math.round(metaH * 0.27);
    const cy2 = metaTop + Math.round(metaH * 0.76);
    drawPair('잡은 시간', clockSecOf(it.r.capturedAt), mx, cy1);
    const endX = drawPair('플레이 시간', it.r.playTimeSec != null ? fmtPlayTime(it.r.playTimeSec) : '—', mx, cy2);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `600 ${Math.round(10.5 * S)}px ${SHEET_FONT}`;
    g.fillStyle = '#90aab2';
    g.fillText(`·  ${srcLabel(it.r)}`, endX + 10 * S, cy2);
    y += cardH + gap;
  }
  // 푸터
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#6f8a94';
  g.font = `500 ${Math.round(9.5 * S)}px ${SHEET_FONT}`;
  g.fillText('RF4 조과 스냅 메모장 · OCR 없이 0.01초 픽셀 크롭 · 모든 스냅은 이 브라우저에만 저장', W / 2, y + footH / 2);
  return cv;
}
async function exportSheetPng() {
  if (!state.records.length) { toast('저장할 조과 스냅이 없습니다.', 'warn'); return; }
  if (els.btnSaveSheet) els.btnSaveSheet.disabled = true;
  try {
    const cv = await buildSheetCanvas();
    if (!cv) return;
    const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
    if (!blob) throw new Error('PNG 이미지를 만들지 못했습니다.');
    const d = new Date();
    const fn = `RF4_조과스냅_${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}_${pad2(d.getHours())}${pad2(d.getMinutes())}.png`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fn; a.style.display = 'none';
    document.body.appendChild(a); a.click();
    window.__lastSheet = { width: cv.width, height: cv.height, count: state.records.length, filename: fn };
    setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (e) {} }, 1200);
    toast(`전체 조과 스냅 ${state.records.length}건을 PNG 이미지로 저장했습니다.`, 'ok', 3500);
    logCapture(`전체 PNG 저장: ${fn} (${cv.width}×${cv.height}, ${state.records.length}건)`, 'ok');
  } catch (err) {
    toast('PNG 저장 실패: ' + ((err && err.message) || err), 'err', 4500);
  } finally {
    if (els.btnSaveSheet) els.btnSaveSheet.disabled = state.records.length === 0;
  }
}

/* --------------------------------------------------------------------------
   13) 프리셋 · 캘리브레이션 (조과 팝업 상자 하나)
   -------------------------------------------------------------------------- */
const CAL = { regions: null, snapshot: null, snapshotFrom: 'none', dirty: false, presetKey: null };
function regionsMatchPreset(regs, presetRegions) {
  if (!regs || !presetRegions) return false;
  for (const k of REGION_KEYS) {
    for (const f of ['x0', 'y0', 'x1', 'y1']) if (Math.abs(presetRegions[k][f] - regs[k][f]) > 0.0015) return false;
  }
  return true;
}
function detectPresetKey(regs) {
  for (const key of Object.keys(REGION_PRESETS)) {
    if (regionsMatchPreset(regs, REGION_PRESETS[key].regions)) return key;
  }
  return null;
}
function currentPresetKey() {
  const p = state.settings.preset;
  if (p && REGION_PRESETS[p] && regionsMatchPreset(state.settings.regions, REGION_PRESETS[p].regions)) return p;
  return detectPresetKey(state.settings.regions) || 'custom';
}
function presetShortLabel(key) {
  if (key === '16:10') return '2560×1600 / 16:10';
  if (key === 'ultrawide') return '3440×1440 / 21:9';
  if (key === 'custom') return '직접 맞춤';
  return String(key || '').replace('x', '×');
}
function syncPresetSelects() {
  const key = currentPresetKey();
  if (els.topResPreset) {
    const customOpt = els.topResPreset.querySelector('option[value="custom"]');
    if (customOpt) customOpt.hidden = key !== 'custom';
    els.topResPreset.value = key;
  }
  if (els.calibPreset) els.calibPreset.value = key;
  return key;
}
function applyPreset(key, opts) {
  opts = opts || {};
  const p = REGION_PRESETS[key];
  if (!p) { syncPresetSelects(); return false; }
  state.settings.regions = cloneRegions(p.regions);
  state.settings.preset = key;
  saveSettings();
  try { resetCaptureState(); } catch (e) {}
  if (CAL.regions) { CAL.regions = cloneRegions(p.regions); CAL.dirty = false; CAL.presetKey = key; try { syncAllBoxes(); } catch (e) {} }
  syncPresetSelects();
  if (!opts.silent) {
    toast(`해상도 프리셋(${presetShortLabel(key)})을 적용했습니다.`, 'ok');
    logCapture(`해상도 프리셋(${presetShortLabel(key)})을 상단 바에서 적용했습니다.`, 'ok');
  }
  return true;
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
function markCalibDirty() { CAL.dirty = true; CAL.presetKey = 'custom'; els.calibPreset.value = 'custom'; }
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
  if (CAL.snapshot) els.calibFrameInfo.textContent = `${CAL.snapshot.width}×${CAL.snapshot.height} 화면 기준입니다. 상자를 끌어 옮기고, 모서리·변 손잡이로 크기를 조절한 뒤 ‘📸 조과 스냅 미리보기’로 잘리는 부분을 확인하세요.`;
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
  if (key && !CAL.dirty && els.calibPreset.value === 'custom') { els.calibPreset.value = key; CAL.presetKey = key; }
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
  CAL.presetKey = currentPresetKey();
  els.calibEmpty.hidden = false;
  els.calibBg.width = 1280; els.calibBg.height = 720;
  els.calibStage.style.aspectRatio = '16 / 9';
  els.calibResult.innerHTML = '<span class="muted">아직 미리보지 않았습니다. ‘📸 조과 스냅 미리보기’를 눌러 실제로 잘릴 부분을 확인하세요.</span>';
  els.calibPreset.value = CAL.presetKey;
  if (!els.calibDlg.open) els.calibDlg.showModal();
  syncAllBoxes();
  takeCalibSnapshot(true);
  updateCalibFrameInfo();
}
function applyCalibPreset(key) {
  if (!REGION_PRESETS[key]) { toast('직접 조정한 값이 적용되어 있습니다.', 'warn'); return; }
  CAL.regions = cloneRegions(REGION_PRESETS[key].regions);
  CAL.dirty = false; CAL.presetKey = key; els.calibPreset.value = key;
  syncAllBoxes();
  toast(REGION_PRESETS[key].label + ' 배치를 적용했습니다.', 'ok');
}
/* 샘플 화면 — RF4 조과 창처럼 이름 + 무게·길이·가치 있음 배지를 그린 1920×1080 화면 */
function drawSampleScene(g, W, H) {
  const s = W / 1920;
  let grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#20323f'); grd.addColorStop(0.5, '#3d5866'); grd.addColorStop(1, '#132730');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(190,220,225,.10)'; g.lineWidth = 2 * s;
  for (let i = 0; i < 12; i++) {
    const y = H * (0.52 + i * 0.035);
    g.beginPath(); g.moveTo(W * 0.06, y); g.lineTo(W * (0.22 + (i % 4) * 0.17), y); g.stroke();
  }
  g.fillStyle = 'rgba(4,9,12,.45)'; g.fillRect(0, 0, W, H);
  const rg = g.createRadialGradient(W / 2, H * 0.45, 40 * s, W / 2, H * 0.45, W * 0.42);
  rg.addColorStop(0, 'rgba(220,235,230,.10)'); rg.addColorStop(1, 'rgba(220,235,230,0)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 10 * s;
  g.fillStyle = '#f4f8f5';
  g.font = `700 ${Math.round(60 * s)}px "Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
  g.fillText('붕어', W / 2, H * 0.082);
  g.shadowColor = 'transparent'; g.shadowBlur = 0;
  const bh = Math.round(40 * s), by = Math.round(H * 0.122);
  const badges = [
    { w: Math.round(156 * s), bg: '#4a4e50', text: '0.42 kg' },
    { w: Math.round(132 * s), bg: '#4a4e50', text: '24 cm' },
    { w: Math.round(156 * s), bg: '#7cc142', text: '✓ 가치 있음' },
  ];
  const gap = Math.round(6 * s);
  const total = badges.reduce((a, b) => a + b.w, 0) + gap * (badges.length - 1);
  let x = Math.round(W / 2 - total / 2);
  for (const b of badges) {
    g.fillStyle = b.bg; roundRect(g, x, by, b.w, bh, Math.round(7 * s)); g.fill();
    g.fillStyle = '#f6f8f6';
    g.font = `600 ${Math.round(22 * s)}px "Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
    g.fillText(b.text, x + b.w / 2, by + bh / 2 + 1 * s);
    x += b.w + gap;
  }
  const btnY = H * 0.862, btnW = Math.round(230 * s), btnH = Math.round(62 * s);
  const drawBtn = (label, bx) => {
    g.fillStyle = 'rgba(12,22,27,.82)'; roundRect(g, bx - btnW / 2, btnY, btnW, btnH, 2 * s); g.fill();
    g.strokeStyle = '#e8efed'; g.lineWidth = 2.5 * s; roundRect(g, bx - btnW / 2, btnY, btnW, btnH, 2 * s); g.stroke();
    g.fillStyle = '#eef4f1';
    g.font = `600 ${Math.round(30 * s)}px "Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
    g.fillText(label, bx, btnY + btnH / 2);
  };
  drawBtn('보관하기', W / 2 - 122 * s); drawBtn('풀어주기', W / 2 + 122 * s);
}
function loadSampleIntoCalib() {
  const c = document.createElement('canvas'); c.width = 1920; c.height = 1080;
  const g = c.getContext('2d');
  drawSampleScene(g, 1920, 1080);
  CAL.dirty = false;
  setCalibSnapshot(c, 'sample');
  const key = (CAL.presetKey && REGION_PRESETS[CAL.presetKey] && regionsMatchPreset(CAL.regions, REGION_PRESETS[CAL.presetKey].regions)) ? CAL.presetKey : (detectPresetKey(CAL.regions) || 'custom');
  CAL.presetKey = key; els.calibPreset.value = key;
  toast('샘플 화면을 불러왔습니다. ‘📸 조과 스냅 미리보기’를 눌러 잘리는 부분을 확인하세요.', 'ok');
}
function runCalibPreview() {
  if (!CAL.snapshot) {
    if (!takeCalibSnapshot(false) || !CAL.snapshot) {
      els.calibResult.innerHTML = '<span class="muted">먼저 화면 공유를 시작하거나 ‘샘플 화면으로 테스트’를 눌러 주세요.</span>';
      return;
    }
  }
  const src = CAL.snapshot;
  try {
    const info = captureFromSource(src, CAL.regions.catch);
    if (!info) { els.calibResult.innerHTML = '<span style="color:var(--red)">스냅을 만들지 못했습니다. 영역을 확인해 주세요.</span>'; return; }
    const b = info.box;
    const kind = b.tight ? `배지 ${b.chips}개 감지 → 이름·배지에 꼭 맞게 크롭` : '배지를 못 찾음 → 조과 팝업 영역 그대로 크롭';
    els.calibResult.innerHTML = `<div class="res-block"><h4>📸 조과 스냅 미리보기 <span class="muted" style="font-weight:400">· ${info.clipW}×${info.clipH} · ${Math.round(info.ms)}ms</span></h4>`
      + `<img class="calib-preview-img" src="${info.clip}" alt="조과 스냅 미리보기">`
      + `<div class="res-parsed">${esc(kind)}</div>`
      + `<div class="muted" style="font-size:10.5px">원본 ${src.width}×${src.height} · 잘린 영역 (${b.sx}, ${b.sy}) ${b.sw}×${b.sh}</div></div>`;
  } catch (err) {
    els.calibResult.innerHTML = `<span style="color:var(--red)">${esc((err && err.message) || String(err))}</span>`;
  }
}
function saveCalib() {
  if (!CAL.regions) return;
  state.settings.regions = cloneRegions(CAL.regions);
  const keep = (CAL.presetKey && REGION_PRESETS[CAL.presetKey] && regionsMatchPreset(state.settings.regions, REGION_PRESETS[CAL.presetKey].regions)) ? CAL.presetKey : null;
  state.settings.preset = keep || detectPresetKey(state.settings.regions) || 'custom';
  saveSettings();
  resetCaptureState();
  CAL.dirty = false;
  syncPresetSelects();
  try { els.calibDlg.close(); } catch (e) {}
  toast('조과 팝업 영역을 저장했습니다. 이제 조과 스냅에 적용됩니다.', 'ok');
  logCapture('화면 캘리브레이션을 저장했습니다.');
}

/* --------------------------------------------------------------------------
   14) 초기화 · 이벤트
   -------------------------------------------------------------------------- */
function fillSelects() {
  if (els.mapWaterbody) els.mapWaterbody.innerHTML = RF4_MAPS.map(m => `<option value="${esc(m.id)}">${esc(m.ko)}</option>`).join('');
}
function applySettingsToUI() {
  updateSoundUI();
  syncPresetSelects();
  if (els.mapWaterbody) els.mapWaterbody.value = activeWaterbody().id;
}
function bindEvents() {
  if (els.topResPreset) els.topResPreset.addEventListener('change', () => {
    const key = els.topResPreset.value;
    if (key === 'custom') { syncPresetSelects(); return; }
    applyPreset(key);
  });
  els.btnOpenCalib.addEventListener('click', openCalib);
  els.btnOpenHelp.addEventListener('click', () => els.helpDlg.showModal());
  els.helpClose.addEventListener('click', () => els.helpDlg.close());
  els.helpOk.addEventListener('click', () => els.helpDlg.close());
  els.helpDlg.addEventListener('click', e => { if (e.target === els.helpDlg) els.helpDlg.close(); });

  // 인식 모드 전환
  if (els.modeAuto) els.modeAuto.addEventListener('click', () => setRecMode('auto'));
  if (els.modeManual) els.modeManual.addEventListener('click', () => setRecMode('manual'));
  els.btnShare.addEventListener('click', () => {
    ensureAudioContext();
    if (state.settings.recMode === 'manual') {
      if (WATCH.active) stopFolderWatch('F12 스샷 폴더 감시를 중지했습니다.');
      else startFolderWatch();
    } else {
      if (CAP.active) stopShare('공유를 중지했습니다.');
      else startShare();
    }
  });
  if (els.btnOpenShot) els.btnOpenShot.addEventListener('click', () => { if (els.shotFile) els.shotFile.click(); });
  if (els.shotFile) els.shotFile.addEventListener('change', onShotFilesPicked);
  if (els.btnSound) els.btnSound.addEventListener('click', toggleSound);
  if (els.rngSoundVol) {
    els.rngSoundVol.addEventListener('input', onSoundVolumeInput);
    els.rngSoundVol.addEventListener('change', onSoundVolumeChange);
  }

  // 지도
  els.mapWaterbody.addEventListener('change', () => setWaterbody(els.mapWaterbody.value));
  els.mapCustomBtn.addEventListener('click', () => els.mapCustomFile.click());
  els.mapCustomFile.addEventListener('change', () => {
    const f = els.mapCustomFile.files && els.mapCustomFile.files[0];
    els.mapCustomFile.value = '';
    if (f) loadCustomMapFile(f);
  });
  els.mapCustomClear.addEventListener('click', clearCustomMap);
  if (els.btnToggleMap && els.mapCard) {
    els.btnToggleMap.addEventListener('click', () => {
      const show = els.mapCard.hidden;
      els.mapCard.hidden = !show;
      els.btnToggleMap.setAttribute('aria-expanded', show ? 'true' : 'false');
      els.btnToggleMap.textContent = show ? '🗺 지도 숨기기' : '🗺 수역 지도';
      if (show) {
        map.fitted = false;
        try { resizeMapCanvas(); fitMap(); drawMap(); } catch (e) {}
        try { els.mapCard.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
      }
    });
  }

  // 메모장
  els.clipList.addEventListener('click', e => {
    const row = e.target.closest('.clip-row'); if (!row) return;
    const id = row.dataset.id;
    const act = e.target.closest('[data-act]');
    if (act) {
      if (act.dataset.act === 'view') openClipViewer(id);
      else if (act.dataset.act === 'del') deleteClip(id);
      return;
    }
    openClipViewer(id);
  });
  els.btnSaveSheet.addEventListener('click', exportSheetPng);
  els.btnClearAll.addEventListener('click', clearAllClips);

  // 스냅 크게 보기
  els.clipDlgClose.addEventListener('click', () => els.clipDlg.close());
  els.clipDlg.addEventListener('click', e => { if (e.target === els.clipDlg) els.clipDlg.close(); });

  // 캘리브레이션
  els.calibClose.addEventListener('click', () => els.calibDlg.close());
  els.calibDlg.addEventListener('close', () => { CAL.regions = null; CAL.snapshot = null; CAL.snapshotFrom = 'none'; CAL.presetKey = null; syncPresetSelects(); });
  els.calibDlg.addEventListener('click', e => { if (e.target === els.calibDlg) els.calibDlg.close(); });
  els.calibApplyPreset.addEventListener('click', () => applyCalibPreset(els.calibPreset.value));
  els.calibReset.addEventListener('click', () => { els.calibPreset.value = '1920x1080'; applyCalibPreset('1920x1080'); });
  els.calibRefresh.addEventListener('click', () => takeCalibSnapshot(false));
  els.calibSample.addEventListener('click', loadSampleIntoCalib);
  els.calibPreview.addEventListener('click', runCalibPreview);
  els.calibSave.addEventListener('click', saveCalib);

  // Ctrl+V 클립보드 이미지
  window.addEventListener('paste', onClipboardPaste);
  window.addEventListener('beforeunload', () => { try { if (CAP.track) CAP.track.stop(); } catch (e) {} });
}
function init() {
  fillSelects();
  buildCropBoxes();
  buildCalibFields();
  applySettingsToUI();
  bindEvents();
  setupMap();
  setWaterbody(state.settings.mapId, { force: true });
  loadStoredCustomMap();
  renderNotepad();
  updateShareUI();
  updateSnapPill();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
