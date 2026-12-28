'use strict';

/* =========================================================
   التلات الممتاز — تطبيق إدارة اليوم الأسبوعي
   كل البيانات بتتحفظ على الجهاز نفسه (localStorage)
   ========================================================= */

const KEY = 'eltalat.v1';
const DEMO = new URLSearchParams(location.search).has('demo');

const DEFAULT_SETTINGS = {
  goal: 5,
  assist: 3,
  cs: 4,
  app: 2,
  yellow: -1,
  red: -3,
  squadSize: 7,
  budget: 40,
  starters: 5,
  bench: 2
};

const TEAMS = [
  { id: 'karitha', name: 'الكارثة الخماسية', short: 'الخماسية', color: '#F5C518' },
  { id: 'real', name: 'ريال مفيش', short: 'ريال مفيش', color: '#35C6F4' },
  { id: 'shalal', name: 'شلل يوناتيد', short: 'شلل يوناتيد', color: '#FF4D80' },
  { id: 'kaab', name: 'كعب داير', short: 'كعب داير', color: '#3ADB8A' }
];

const POSITIONS = { GK: 'حارس', DEF: 'مدافع', MID: 'وسط', FWD: 'مهاجم' };

/* الأربعة فرق والـ٢٨ لاعب من صورة التقسيم — القيم بالمليون يورو */
const ROSTER = [
  ['karitha', 'احمد بحيري', 7],
  ['karitha', 'احمد بن سعد', 8],
  ['karitha', 'احمد خطاب', 4],
  ['karitha', 'حسني', 8],
  ['karitha', 'شعبان عيد', 6],
  ['karitha', 'منص', 3],
  ['karitha', 'عبدالعظيم', 3],

  ['real', 'احمد محمود', 8],
  ['real', 'دكتور رجب', 3],
  ['real', 'عبدالرحمن مجدي', 8],
  ['real', 'عبدالله خميس', 3],
  ['real', 'م. خميس', 8],
  ['real', 'محمد سامي زينهم', 5],
  ['real', 'محمد شميسة', 3],

  ['shalal', 'ابراهيم عبدالله', 8],
  ['shalal', 'خالد صلاح', 8],
  ['shalal', 'عبدالرحمن محمود', 3],
  ['shalal', 'محمد القصاص', 4],
  ['shalal', 'عبدالله سعيد', 4],
  ['shalal', 'محمد افراج', 7],
  ['shalal', 'عبدالله بلحه', 3],

  ['kaab', 'احمد رافت ايوب', 3],
  ['kaab', 'احمد علي', 3],
  ['kaab', 'أمير عماد', 8],
  ['kaab', 'رجب داوود', 6],
  ['kaab', 'سعيد ابراهيم', 8],
  ['kaab', 'عبدالرحمن عماد', 7],
  ['kaab', 'مصطفى عبدالله', 3]
];

/* ============ helpers ============ */

const $ = (s, r) => (r || document).querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p) => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);

const DATE_FMT = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
const MONTH_FMT = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' });

function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T12:00:00');
  if (isNaN(d)) return iso;
  return DATE_FMT.format(d);
}
function isoToday() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + day;
}
function monthLabel(d) {
  try { return MONTH_FMT.format(d || new Date()); } catch (e) { return ''; }
}
function teamById(id) { return TEAMS.find((t) => t.id === id) || { id: id, name: '؟', color: '#888' }; }
function playerById(id) { return S.players.find((p) => p.id === id); }
function posOf(p) { return p && p.pos ? p.pos : ''; }
function posLabel(p) { return p && p.pos ? POSITIONS[p.pos] : 'غير محدد'; }

/* ============ هيكل الليلة: 8 ماتشات + نهائي ============ */

const FIXED = { 1: ['real', 'karitha'], 2: ['shalal', 'kaab'] };
const BRACKET = {
  3: [[1, 'W'], [2, 'W']],
  4: [[1, 'L'], [2, 'L']],
  5: [[4, 'W'], [3, 'L']],
  6: [[4, 'L'], [3, 'W']],
  7: [[5, 'W'], [6, 'W']],
  8: [[5, 'L'], [6, 'L']]
};
const SLOT_LABEL = {
  3: ['الفايز في الماتش ١', 'الفايز في الماتش ٢'],
  4: ['الخاسر في الماتش ١', 'الخاسر في الماتش ٢'],
  5: ['الفايز في الماتش ٤', 'الخاسر في الماتش ٣'],
  6: ['الخاسر في الماتش ٤', 'الفايز في الماتش ٣'],
  7: ['الفايز في الماتش ٥', 'الفايز في الماتش ٦'],
  8: ['الخاسر في الماتش ٥', 'الخاسر في الماتش ٦']
};

function isoOf(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return isoOf(d);
}
function makeFixtures(nightId) {
  const out = [];
  for (let i = 1; i <= 8; i++) out.push({ id: nightId + '-f' + i, slot: i, done: false, p: {}, winner: '' });
  return out;
}
function buildSeasonNights(lg) {
  const out = [];
  const weeks = Number(lg.weeks) || 4;
  for (let i = 0; i < weeks; i++) {
    const date = addDays(lg.firstDate, 7 * i);
    out.push({ id: 'n' + i, date: date, label: 'تلات ' + (i + 1), matches: makeFixtures('n' + i) });
  }
  if (lg.finalDate) out.push({ id: 'nf', date: lg.finalDate, label: 'النهائي', matches: makeFixtures('nf') });
  return out;
}

function slotResult(md, slot) {
  const m = (md.matches || []).find((x) => Number(x.slot) === Number(slot));
  if (!m || !m.done || !m.home || !m.away) return null;
  const hg = teamGoals(m, m.home), ag = teamGoals(m, m.away);
  if (hg === ag) {
    if (!m.winner) return null;
    return m.winner === 'home' ? m.home : m.away;
  }
  return hg > ag ? m.home : m.away;
}

function resolveTeams(md, m) {
  if (!m.slot) return { home: m.home || '', away: m.away || '' };
  const slot = Number(m.slot);
  if (FIXED[slot]) return { home: FIXED[slot][0], away: FIXED[slot][1] };
  const br = BRACKET[slot];
  if (!br) return { home: m.home || '', away: m.away || '' };
  const pick = (fromSlot, kind) => {
    const fm = (md.matches || []).find((x) => Number(x.slot) === Number(fromSlot));
    if (!fm) return '';
    const winner = slotResult(md, fromSlot);
    if (!winner) return '';
    if (kind === 'W') return winner;
    const other = winner === fm.home ? fm.away : fm.home;
    return other || '';
  };
  return { home: pick(br[0][0], br[0][1]), away: pick(br[1][0], br[1][1]) };
}

function hydrateAll(state, md) {
  (md.matches || []).forEach((m) => {
    const slot = Number(m.slot);
    if (!slot) return;
    if (FIXED[slot]) { m.home = FIXED[slot][0]; m.away = FIXED[slot][1]; return; }
    const br = BRACKET[slot];
    if (!br) return;
    const pick = (fromSlot, kind) => {
      const fm = (md.matches || []).find((x) => Number(x.slot) === Number(fromSlot));
      if (!fm || !fm.done || !fm.home || !fm.away) return '';
      const hg = (fm.p && Object.keys(fm.p).length) ? Object.keys(fm.p).reduce((t, id) => {
        const pl = state.players.find((x) => x.id === id);
        return (pl && pl.team === fm.home) ? t + (fm.p[id].g || 0) : t;
      }, 0) : 0;
      const ag = (fm.p && Object.keys(fm.p).length) ? Object.keys(fm.p).reduce((t, id) => {
        const pl = state.players.find((x) => x.id === id);
        return (pl && pl.team === fm.away) ? t + (fm.p[id].g || 0) : t;
      }, 0) : 0;
      let win = '';
      if (hg === ag) win = fm.winner === 'home' ? fm.home : (fm.winner === 'away' ? fm.away : '');
      else win = hg > ag ? fm.home : fm.away;
      if (!win) return '';
      return kind === 'W' ? win : (win === fm.home ? fm.away : fm.home);
    };
    m.home = pick(br[0][0], br[0][1]);
    m.away = pick(br[1][0], br[1][1]);
  });
}

function hydrate() {
  (S.matchdays || []).forEach((md) => {
    (md.matches || []).forEach((m) => {
      const t = resolveTeams(md, m);
      m.home = t.home;
      m.away = t.away;
    });
  });
}

function fixtureTime(lg, slot) {
  const parts = String(lg.startTime || '19:00').split(':');
  const start = (Number(parts[0]) || 19) * 60 + (Number(parts[1]) || 0);
  const step = (Number(lg.matchMinutes) || 20) + (Number(lg.restMinutes) || 3);
  const mins = start + (Number(slot) - 1) * step;
  const h24 = Math.floor(mins / 60) % 24;
  const mm = mins % 60;
  const suffix = h24 >= 12 ? 'م' : 'ص';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return h12 + ':' + String(mm).padStart(2, '0') + ' ' + suffix;
}

/* ============ state ============ */

const DEFAULT_LEAGUE = {
  firstDate: '2026-12-29',
  weeks: 4,
  finalDate: '2027-01-26',
  startTime: '19:00',
  matchMinutes: 20,
  restMinutes: 3
};

function seedState() {
  const st = {
    v: 1,
    seasonNo: 1,
    seasonName: monthLabel(),
    seasonStart: isoToday(),
    settings: Object.assign({}, DEFAULT_SETTINGS),
    league: Object.assign({}, DEFAULT_LEAGUE),
    players: ROSTER.map((r, i) => ({ id: 'p' + (i + 1), team: r[0], name: r[1], value: r[2], pos: '' })),
    matchdays: [],
    archive: [],
    fantasy: { owner: '', squad: [] },
    admin: { pin: '' }
  };
  st.matchdays = buildSeasonNights(st.league);
  return st;
}

function demoState() {
  const st = seedState();
  const put = (fx, teamId, n) => {
    const ps = st.players.filter((p) => p.team === teamId);
    for (let i = 0; i < n; i++) {
      const p = ps[i % ps.length];
      const cur = fx.p[p.id] || { g: 0, a: 0, played: true, y: 0, r: false };
      cur.g++;
      fx.p[p.id] = cur;
    }
  };
  const play = (slot, hg, ag, winner) => {
    const n0 = st.matchdays[0];
    hydrateAll(st, n0);
    const fx = n0.matches.find((m) => m.slot === slot);
    if (!fx || !fx.home || !fx.away) return;
    fx.p = {};
    put(fx, fx.home, hg);
    put(fx, fx.away, ag);
    fx.done = true;
    if (winner) fx.winner = winner;
  };
  play(1, 1, 3);
  play(2, 2, 2, 'home');
  play(3, 2, 1);
  play(4, 0, 4);
  play(5, 1, 1, 'away');
  play(6, 3, 2);
  play(7, 2, 0);
  play(8, 1, 3);
  st.admin = { pin: '1234' };
  st.managers = st.players.map((p) => ({ id: 'mgr-' + p.id, playerId: p.id, name: p.name, code: makeCode(), squad: [], created: isoToday() }));
  st.managers[0].squad = ['p1', 'p2', 'p3', 'p8', 'p9', 'p15', 'p20'];
  return st;
}

function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return seedState();
    const d = JSON.parse(raw);
    if (!d || d.v !== 1 || !Array.isArray(d.players)) return seedState();
    d.settings = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
    d.matchdays = Array.isArray(d.matchdays) ? d.matchdays : [];
    d.archive = Array.isArray(d.archive) ? d.archive : [];
    if (!d.fantasy || !Array.isArray(d.fantasy.squad)) d.fantasy = { owner: '', squad: [] };
    d.league = Object.assign({}, DEFAULT_LEAGUE, d.league || {});
    if (!d.admin) d.admin = { pin: '', unlocked: false, managers: [] };
    if (!d.matchdays.length) d.matchdays = buildSeasonNights(d.league);
    return d;
  } catch (e) {
    return seedState();
  }
}

let S = DEMO ? demoState() : loadState();
if (DEMO) { try { localStorage.setItem('eltalat.admin', '1'); } catch (e) {} }

const UI = { tab: 'teams', scope: 'month', mdTeam: null, sheetPos: '' };

const SB_URL = 'https://xlzqryhdpxmdzkjilhoa.supabase.co';
const SB_KEY = 'sb_publishable_JXtOjpumoCl_gU2e5ABFyQ_EPI2QGX9';
const SYNC = { on: false, busy: false, timer: null };

function sbHeaders() {
  return { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' };
}

async function sbGetRows() {
  try {
    const r = await fetch(SB_URL + '/rest/v1/eltalat_state?select=id,data', { headers: sbHeaders(), cache: 'no-store' });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

async function sbPutRow(id, data) {
  try {
    const r = await fetch(SB_URL + '/rest/v1/eltalat_state', {
      method: 'POST',
      headers: Object.assign(sbHeaders(), { Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({ id: id, data: data, updated_at: new Date().toISOString() })
    });
    return r.ok;
  } catch (e) { return false; }
}

// المسح شغال بـ tombstone (صف فاضي عليه deleted) لأن الحذف المباشر
// مرفوض من صلاحيات المفتاح العام.
async function sbDelRow(id) {
  // نلغي أي حفظة مستنية للصف ده، وإلا هتكتب فوق الـ tombstone بعد شوية
  clearTimeout(MGR_T[id]);
  const prev = MGR_Q[id] || Promise.resolve();
  MGR_Q[id] = prev.then(() => sbPutRow(id, { id: id, deleted: true }));
  return MGR_Q[id];
}

// الصف main فيه إعدادات الدوري والنتايج واللاعبين — من غيره managers.
// كل مدير (لاعب أو حد من برّه) ليه صف لوحده mgr:<id>، فحفظ تشكيلة حد
// مش بيمسح تشكيلة حد تاني.
async function sbPush() {
  if (!SYNC.on || DEMO) return;
  SYNC.busy = true;
  const g = Object.assign({}, S);
  delete g.managers;
  const ok = await sbPutRow('main', g);
  SYNC.ok = ok;
  SYNC.busy = false;
  paintSync();
}

const MGR_Q = {}, MGR_T = {};
function saveManager(m) {
  if (!m || DEMO) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  if (!SYNC.on) return;
  const id = 'mgr:' + m.id;
  // تجميع الضغطات المتتابعة في حفظة واحدة، وطابور لكل مدير عشان
  // الحفظات توصل للسيرفر بترتيبها (من غير ده آخر حفظة قديمة بتكسب).
  clearTimeout(MGR_T[id]);
  MGR_T[id] = setTimeout(() => {
    const prev = MGR_Q[id] || Promise.resolve();
    MGR_Q[id] = prev.then(() => sbPutRow(id, m)).then((ok) => { SYNC.ok = ok; paintSync(); });
  }, 400);
}

function paintSync() {
  const el = document.getElementById('sync');
  if (!el) return;
  el.textContent = !SYNC.on ? 'على الجهاز' : (SYNC.ok ? 'متزامن' : 'بيحاول يتزامن');
  el.className = 'sync ' + (!SYNC.on ? 'local' : (SYNC.ok ? 'ok' : 'wait'));
}

function save() {
  if (DEMO) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('مش قادر أحفظ على الجهاز'); }
  if (SYNC.on) {
    clearTimeout(SYNC.timer);
    SYNC.timer = setTimeout(sbPush, 1200);
  }
}

async function bootSync() {
  const rows = await sbGetRows();
  if (rows === null) { SYNC.on = false; render(); paintSync(); return; }

  let main = null;
  const mgrs = [];
  rows.forEach((r) => {
    if (r.id === 'main') main = r.data;
    else if (String(r.id).indexOf('mgr:') === 0 && r.data && r.data.id && !r.data.deleted) mgrs.push(r.data);
  });

  if (main && main.players && main.players.length) {
    S = main;
    S.settings = Object.assign({}, DEFAULT_SETTINGS, S.settings || {});
    S.league = Object.assign({}, DEFAULT_LEAGUE, S.league || {});
    if (!S.fantasy || !Array.isArray(S.fantasy.squad)) S.fantasy = { owner: '', squad: [] };
    if (!S.admin) S.admin = { pin: '' };
    if (!S.matchdays || !S.matchdays.length) S.matchdays = buildSeasonNights(S.league);

    const legacy = Array.isArray(S.managers) ? S.managers : [];
    S.managers = mgrs.length ? mgrs : legacy;

    // ترحيل مرة واحدة: الأكواد القديمة كانت جوه الصف main
    if (legacy.length) {
      const known = {};
      mgrs.forEach((m) => { known[m.id] = 1; });
      legacy.forEach((m) => { if (m && m.id && !known[m.id]) sbPutRow('mgr:' + m.id, m); });
      const g = Object.assign({}, S);
      delete g.managers;
      sbPutRow('main', g);
    }

    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    SYNC.on = true; SYNC.ok = true;
  } else {
    SYNC.on = true; SYNC.ok = false;
    const keep = Array.isArray(S.managers) ? S.managers : [];
    sbPush();
    keep.forEach((m) => { if (m && m.id) sbPutRow('mgr:' + m.id, m); });
  }
  snapshotSquads();
  render();
  paintSync();
}

/* ============ calculations ============ */

function teamGoals(match, teamId) {
  let g = 0;
  for (const p of S.players) {
    if (p.team !== teamId) continue;
    const st = match.p && match.p[p.id];
    if (st && st.g) g += Number(st.g) || 0;
  }
  return g;
}
function opponentOf(match, teamId) { return match.home === teamId ? match.away : match.home; }
function keptCleanSheet(match, teamId) {
  return teamGoals(match, opponentOf(match, teamId)) === 0;
}

function matchPoints(match, player) {
  const st = (match.p && match.p[player.id]) || {};
  const s = S.settings;
  let pts = 0;
  if (st.played) pts += Number(s.app) || 0;
  pts += (Number(st.g) || 0) * (Number(s.goal) || 0);
  pts += (Number(st.a) || 0) * (Number(s.assist) || 0);
  if (st.played && keptCleanSheet(match, player.team)) pts += Number(s.cs) || 0;
  pts += (Number(st.y) || 0) * (Number(s.yellow) || 0);
  if (st.r) pts += Number(s.red) || 0;
  return pts;
}

function doneMatchdays() { return S.matchdays.filter((md) => (md.matches || []).some((m) => m.done)); }

function playerStats(matchdays) {
  const out = {};
  for (const p of S.players) {
    out[p.id] = { id: p.id, matches: 0, goals: 0, assists: 0, cs: 0, motm: 0, yellow: 0, red: 0, pts: 0 };
  }
  for (const md of matchdays) {
    for (const m of md.matches || []) {
      if (!m.done || !m.home || !m.away) continue;
      for (const p of S.players) {
        const st = m.p && m.p[p.id];
        if (!st) continue;
        const r = out[p.id];
        if (st.played) r.matches++;
        r.goals += Number(st.g) || 0;
        r.assists += Number(st.a) || 0;
        if (st.played && keptCleanSheet(m, p.team)) r.cs++;
        if (st.motm) r.motm++;
        r.yellow += Number(st.y) || 0;
        if (st.r) r.red++;
        r.pts += matchPoints(m, p);
      }
    }
  }
  return out;
}

function teamTable() {
  const rows = TEAMS.map((t) => ({ team: t, played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
  const byId = {};
  rows.forEach((r) => { byId[r.team.id] = r; });
  for (const md of S.matchdays) {
    for (const m of md.matches || []) {
      if (!m.done || !m.home || !m.away) continue;
      const h = byId[m.home], a = byId[m.away];
      if (!h || !a) continue;
      const hg = teamGoals(m, m.home), ag = teamGoals(m, m.away);
      h.played++; a.played++;
      h.gf += hg; h.ga += ag;
      a.gf += ag; a.ga += hg;
      if (hg > ag) { h.w++; a.l++; h.pts += 3; }
      else if (hg < ag) { a.w++; h.l++; a.pts += 3; }
      else { h.d++; a.d++; h.pts += 1; a.pts += 1; }
    }
  }
  rows.sort((x, y) => (y.pts - x.pts) || ((y.gf - y.ga) - (x.gf - x.ga)) || (y.gf - x.gf));
  return rows;
}

function latestDoneMatchday() {
  const done = S.matchdays.filter((md) => (md.matches || []).some((m) => m.done));
  if (!done.length) return null;
  return done.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-1)[0];
}

/* ============ routing ============ */

function parseHash() {
  const raw = (location.hash || '').replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  if (parts[0] === 'match' && parts[1] && parts[2]) return { name: 'match', md: parts[1], m: parts[2] };
  if (parts[0] === 'squads') return { name: 'squads', mgr: parts[1] || '' };
  if (['standings', 'record', 'fantasy', 'players', 'settings', 'admin'].indexOf(parts[0]) >= 0) return { name: parts[0] };
  return { name: 'standings' };
}
function go(path) { location.hash = '#/' + path; }

/* ============ render ============ */

let lastRoute = '';

function render() {
  hydrate();
  const r = parseHash();
  const routeKey = r.name + '/' + (r.md || '') + '/' + (r.m || '') + '/' + (r.mgr || '');
  const keepY = routeKey === lastRoute ? window.scrollY : 0;
  lastRoute = routeKey;

  let html = '';
  if (r.name === 'standings') html = viewStandings();
  else if (r.name === 'record') html = viewRecord();
  else if (r.name === 'fantasy') html = viewFantasy();
  else if (r.name === 'match') html = viewMatch(r.md, r.m);
  else if (r.name === 'players') html = viewPlayers();
  else if (r.name === 'admin') html = viewAdmin();
  else if (r.name === 'squads') html = viewSquadsAdmin(r.mgr);
  else html = viewSettings();

  $('#app').innerHTML = html;
  document.querySelectorAll('.tabbar .tab').forEach((t) => {
    const on = t.dataset.route === (r.name === 'match' ? 'record' : r.name);
    t.classList.toggle('on', on);
  });
  window.scrollTo(0, keepY);
  paintSync();
}

/* ---------- 1. الترتيب ---------- */

/* كارت النهاردة: ماتشات الليلة ونتايجها */
function todayCard() {
  const today = isoToday();
  const nights = (S.matchdays || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const md = nights.find((x) => String(x.date) === today);
  if (!md) {
    const next = nights.filter((x) => String(x.date) > today)[0];
    if (!next) return '';
    return '<div class="card"><div class="card-h"><span>الليلة الجاية</span><span class="hint">' + esc(fmtDate(next.date)) + '</span></div>' +
      '<div class="note">مفيش ماتشات النهاردة. الليلة الجاية: ' + esc(next.label) + ' — ' + esc(fmtDate(next.date)) + ' الساعة ' + esc(String(S.league.startTime || '19:00')) + '.</div></div>';
  }
  hydrateAll(S, md);
  const list = (md.matches || []).slice().sort((a, b) => a.slot - b.slot);
  const doneN = list.filter((m) => m.done && m.home && m.away).length;
  const rows = list.map((m) => {
    const ready = !!(m.home && m.away);
    const h = ready ? teamById(m.home) : null;
    const a = ready ? teamById(m.away) : null;
    const lab = SLOT_LABEL[m.slot] || [];
    const hg = ready ? teamGoals(m, m.home) : 0;
    const ag = ready ? teamGoals(m, m.away) : 0;
    const score = m.done && ready ? (hg + ' - ' + ag) : (ready ? 'لسه' : 'مستني');
    return '<div class="res"><span class="fx-time mono" style="font-size:11px;opacity:.7;min-width:44px">' + fixtureTime(S.league, m.slot) + '</span>' +
      '<span class="side h' + (m.done && ready && hg > ag ? ' w' : '') + '">' + esc(h ? h.short : (lab[0] || '—')) + '</span>' +
      '<b>' + score + '</b>' +
      '<span class="side a' + (m.done && ready && ag > hg ? ' w' : '') + '">' + esc(a ? a.short : (lab[1] || '—')) + '</span></div>';
  }).join('');
  return '<div class="card"><div class="card-h"><span>النهاردة · ' + esc(md.label) + '</span>' +
    '<span class="hint">' + doneN + ' من ' + list.length + ' ماتش</span></div>' + rows +
    '<div class="note" style="margin-top:8px">النتايج بتنزل هنا أول ما المدير يسجلها، وترتيبك في الفانتازي بيتحدث معاها.</div></div>';
}

function viewStandings() {
  const table = teamTable();
  const stats = playerStats(S.matchdays);
  const mdWeek = latestDoneMatchday();
  const weekStats = mdWeek ? playerStats([mdWeek]) : stats;
  const scope = UI.scope === 'week' ? weekStats : stats;
  const playersSorted = S.players.slice().sort((a, b) => (scope[b.id].pts - scope[a.id].pts) || (scope[b.id].goals - scope[a.id].goals));

  const doneCount = S.matchdays.filter((md) => (md.matches || []).some((m) => m.done)).length;

  let body = '';
  if (UI.tab === 'teams') {
    body = '<div class="card">' + table.map((r, i) => {
      const diff = r.gf - r.ga;
      const diffTxt = (diff > 0 ? '+' : '') + diff;
      return '<div class="trow">' +
        '<span class="rank' + (i === 0 ? ' top' : '') + '">' + (i + 1) + '</span>' +
        '<span class="dot" style="background:' + r.team.color + '"></span>' +
        '<div class="tmain"><div class="tname">' + esc(r.team.name) + '</div>' +
        '<div class="tmeta">لعب ' + r.played + ' · ف ' + r.w + ' · ت ' + r.d + ' · خ ' + r.l + ' · <span class="mono">' + diffTxt + '</span></div></div>' +
        '<div class="tpts"><b>' + r.pts + '</b><span>نقطة</span></div>' +
        '</div>';
    }).join('') + '</div>';
  } else {
    const rows = playersSorted.slice(0, 30).map((p, i) => {
      const s = scope[p.id];
      const t = teamById(p.team);
      return '<div class="prow">' +
        '<span class="rank' + (i === 0 ? ' top' : '') + '">' + (i + 1) + '</span>' +
        '<span class="dot" style="background:' + t.color + ';height:22px"></span>' +
        '<div class="pname">' + esc(p.name) + '<div class="psub">' + esc(t.short) + ' · ' + s.goals + ' هدف · ' + s.assists + ' أسيست</div></div>' +
        '<span class="ppts">' + s.pts + '<small>ن</small></span>' +
        '</div>';
    }).join('');
    body = '<div class="seg tiny" style="margin-bottom:10px">' +
      '<button data-act="scope" data-scope="week" class="' + (UI.scope === 'week' ? 'on' : '') + '">الأسبوع</button>' +
      '<button data-act="scope" data-scope="month" class="' + (UI.scope === 'month' ? 'on' : '') + '">الشهر</button>' +
      '</div>' +
      (rows ? '<div class="card">' + rows + '</div>' : '<div class="card"><div class="empty"><b>مفيش نقط لسه</b>سجّل نتيجة أول تلات</div></div>');
  }

  const lastMd = mdWeek;
  const resultsCard = lastMd ? '<div class="card"><div class="card-h">آخر تلات · ' + esc(fmtDate(lastMd.date)) + '</div>' +
    (lastMd.matches || []).filter((m) => m.done).map((m) => {
      const h = teamById(m.home), a = teamById(m.away);
      const hg = teamGoals(m, m.home), ag = teamGoals(m, m.away);
      return '<div class="res"><span class="side h' + (hg > ag ? ' w' : '') + '">' + esc(h.short) + '</span>' +
        '<b>' + hg + ' - ' + ag + '</b>' +
        '<span class="side a' + (ag > hg ? ' w' : '') + '">' + esc(a.short) + '</span></div>';
    }).join('') + '</div>' : '';

  const onb = S.matchdays.length ? '' : '<div class="card"><div class="card-h">ابدأ من هنا</div>' +
    '<div class="note">١) افتح «سجّل» واعمل تلات جديد.<br>٢) ضيف الماتشات واملأ الأهداف والصناعة.<br>٣) اضغط «خلص الماتش» والترتيب والنقط بيتحسبوا لوحدهم.</div>' +
    '<button class="btn primary" style="margin-top:12px" data-act="newMatchday">+ ابدأ أول تلات</button></div>';

  return '<header class="hero">' +
    '<div class="hero-top"><span class="chip green">موسم ' + S.seasonNo + ' · ' + esc(S.seasonName) + '</span>' +
    '<span class="chip">' + doneCount + ' تلات متسجل</span></div>' +
    '<h1>التلات <em>الممتاز</em></h1>' +
    '<p class="hero-sub">ملعب VIP سقارة · التلات ٧ م · ٢٨ لاعب</p>' +
    '</header>' +
    onb +
    todayCard() +
    roundCountHtml() +
    fantasyBoardHtml() +
    '<div class="seg">' +
    '<button data-act="tab" data-tab="teams" class="' + (UI.tab === 'teams' ? 'on' : '') + '">ترتيب الفرق</button>' +
    '<button data-act="tab" data-tab="players" class="' + (UI.tab === 'players' ? 'on' : '') + '">اللاعبين</button>' +
    '</div>' + body + resultsCard;
}

/* ---------- 2. سجّل ---------- */

function viewRecord() {
  const nights = S.matchdays.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!nights.length) return '<div class="card"><div class="empty"><b>مفيش تلاتات</b>افتح الإعدادات وظبط تاريخ أول تلات</div></div>';
  const md = nights.find((n) => n.id === UI.night) || nights[0];
  const lg = S.league;
  const table = teamTable();
  const playedCount = nights.reduce((t, n) => t + (n.matches || []).filter((m) => m.done && m.home && m.away).length, 0);
  const totalCount = nights.reduce((t, n) => t + (n.matches || []).length, 0);

  const chips = nights.map((n) =>
    '<button class="chip' + (n.id === md.id ? ' on' : '') + '" data-act="nightPick" data-md="' + n.id + '">' +
    esc(n.label) + ' · ' + esc(fmtDate(n.date).replace(/،/g, '')) + '</button>').join('');

  const fixtures = (md.matches || []).slice().sort((a, b) => a.slot - b.slot).map((m) => {
    const ready = !!(m.home && m.away);
    const h = ready ? teamById(m.home) : null;
    const a = ready ? teamById(m.away) : null;
    const hg = ready ? teamGoals(m, m.home) : 0;
    const ag = ready ? teamGoals(m, m.away) : 0;
    const lab = SLOT_LABEL[m.slot] || [];
    const homeName = h ? h.short : (lab[0] || '—');
    const awayName = a ? a.short : (lab[1] || '—');
    const score = m.done && ready ? hg + ' - ' + ag : (ready ? 'لسه' : 'مستني');
    return '<button class="fx' + (ready ? '' : ' pending') + '" data-act="openMatch" data-md="' + md.id + '" data-m="' + m.id + '">' +
      '<span class="fx-time">' + fixtureTime(lg, m.slot) + '</span>' +
      '<span class="fx-n">' + m.slot + '</span>' +
      '<span class="fx-t">' + esc(homeName) + '</span>' +
      '<span class="fx-s">' + score + '</span>' +
      '<span class="fx-t left">' + esc(awayName) + '</span>' +
      '</button>';
  }).join('');

  const rows = table.map((r, i) => {
    const diff = r.gf - r.ga;
    return '<div class="trow">' +
      '<span class="rank' + (i === 0 ? ' top' : '') + '">' + (i + 1) + '</span>' +
      '<span class="dot" style="background:' + r.team.color + '"></span>' +
      '<div class="tmain"><div class="tname">' + esc(r.team.name) + '</div>' +
      '<div class="tmeta">لعب ' + r.played + ' · ف ' + r.w + ' · ت ' + r.d + ' · خ ' + r.l + ' · <span class="mono">' + (diff > 0 ? '+' : '') + diff + '</span></div></div>' +
      '<div class="tpts"><b>' + r.pts + '</b><span>نقطة</span></div>' +
      '</div>';
  }).join('');

  return '<header class="page-h"><div class="ph-row"><h1>الدوري</h1>' +
    '<button class="mini-btn" data-act="openAdmin">الإدارة</button></div><p>' + playedCount + ' من ' + totalCount + ' ماتش اتلعب · كل فريق بيلعب ٤ ماتشات في الليلة</p></header>' +
    '<div class="card"><div class="card-h"><span>الترتيب التراكمي</span><span class="hint">' + nights.length + ' ليالي</span></div>' + rows + '</div>' +
    '<div class="chips-row">' + chips + '</div>' +
    '<div class="card">' +
    '<div class="card-h"><span>' + esc(fmtDate(md.date)) + '</span><span class="hint">أول ماتش ' + fixtureTime(lg, 1) + '</span></div>' +
    fixtures +
    '</div>' +
    '<div class="note" style="padding:0 4px 14px">الماتشات من ٣ لـ٨ بتتولد لوحدها من نتايج اللي قبلها. لو ماتش خلص تعادل، اختار الفايز من صفحة الماتش عشان البطولة تكمل.</div>';
}

/* ---------- 3. محرر الماتش ---------- */

function findMatch(mdId, mId) {
  const md = S.matchdays.find((x) => x.id === mdId);
  if (!md) return null;
  const m = (md.matches || []).find((x) => x.id === mId);
  if (!m) return null;
  return { md: md, m: m };
}

function viewMatch(mdId, mId) {
  const found = findMatch(mdId, mId);
  if (!found) return '<div class="card"><div class="empty">الماتش مش موجود</div></div>';
  const md = found.md, m = found.m;
  hydrate();
  if (!m.home || !m.away) {
    const lab = SLOT_LABEL[m.slot] || [];
    return '<div class="mhead"><button class="icon-btn" data-act="back" aria-label="رجوع">→</button>' +
      '<div style="flex:1"><div class="t">' + esc(fmtDate(md.date)) + '</div><div class="s">ماتش ' + m.slot + '</div></div></div>' +
      '<div class="card"><div class="empty"><b>مستني نتيجة اللي قبله</b>' +
      esc(lab[0] || '') + ' ضد ' + esc(lab[1] || '') + '<br>سجّل الماتشات اللي قبله الأول.</div></div>';
  }
  const h = teamById(m.home), a = teamById(m.away);
  const hg = teamGoals(m, m.home), ag = teamGoals(m, m.away);

  if (!UI.mdTeam || (UI.mdTeam !== m.home && UI.mdTeam !== m.away)) UI.mdTeam = m.home;
  const activeTeam = UI.mdTeam;

  const roster = S.players.filter((p) => p.team === activeTeam);
  const cards = roster.map((p) => {
    const st = (m.p && m.p[p.id]) || {};
    const pts = matchPoints(m, p);
    const played = !!st.played;
    const cs = keptCleanSheet(m, activeTeam);
    return '<div class="pcard' + (played ? '' : ' off') + (played ? ' acted' : '') + '">' +
      '<div class="pc-top">' +
      '<span class="pc-name">' + esc(p.name) + '</span>' +
      '<span class="pc-val">' + (p.value || 0) + 'M</span>' +
      (played && cs ? '<span class="pos-tag cs">شباك نظيف</span>' : '') +
      '<span class="pc-pts">' + pts + '</span>' +
      '</div>' +
      '<div class="pc-ctl">' +
      '<div class="step"><span class="lbl">هدف</span>' +
      '<button data-act="step" data-f="g" data-d="-1" data-pid="' + p.id + '">−</button>' +
      '<span class="num' + (st.g ? ' nz' : '') + '">' + (Number(st.g) || 0) + '</span>' +
      '<button data-act="step" data-f="g" data-d="1" data-pid="' + p.id + '">+</button></div>' +
      '<div class="step"><span class="lbl">أسيست</span>' +
      '<button data-act="step" data-f="a" data-d="-1" data-pid="' + p.id + '">−</button>' +
      '<span class="num' + (st.a ? ' nz' : '') + '">' + (Number(st.a) || 0) + '</span>' +
      '<button data-act="step" data-f="a" data-d="1" data-pid="' + p.id + '">+</button></div>' +
      '<button class="tog' + (st.y ? ' on' : '') + '" data-act="tog" data-f="y" data-pid="' + p.id + '" aria-label="إنذار"><span class="cbox y"></span></button>' +
      '<button class="tog' + (st.r ? ' on' : '') + '" data-act="tog" data-f="r" data-pid="' + p.id + '" aria-label="طرد"><span class="cbox r"></span></button>' +
      '<button class="tog wide' + (played ? ' on' : '') + '" data-act="tog" data-f="played" data-pid="' + p.id + '">حضر</button>' +
      '</div>' +
      '</div>';
  }).join('');

  return '<div class="mhead">' +
    '<button class="icon-btn" data-act="back" aria-label="رجوع">→</button>' +
    '<div style="flex:1"><div class="t">' + esc(fmtDate(md.date)) + '</div>' +
    '<div class="s">' + (m.done ? 'النتيجة متسجلة' : 'مسودة — لسه ما اتقفلتش') + '</div></div>' +
    '</div>' +
    '<div class="scoreboard">' +
    '<div class="sb-side"><span class="sb-name">' + esc(h.name) + '</span><b class="sb-num">' + hg + '</b><span class="sb-bar" style="background:' + h.color + '"></span></div>' +
    '<div class="sb-dash">-</div>' +
    '<div class="sb-side"><span class="sb-name">' + esc(a.name) + '</span><b class="sb-num">' + ag + '</b><span class="sb-bar" style="background:' + a.color + '"></span></div>' +
    '</div>' +
    '<div class="seg">' +
    '<button data-act="teamTab" data-team="' + m.home + '" class="' + (activeTeam === m.home ? 'on' : '') + '">' + esc(h.short) + '</button>' +
    '<button data-act="teamTab" data-team="' + m.away + '" class="' + (activeTeam === m.away ? 'on' : '') + '">' + esc(a.short) + '</button>' +
    '</div>' +
    '<div class="tools">' +
    '<button class="btn" data-act="allPlayed" data-team="' + activeTeam + '">الكل حضر</button>' +
    '<button class="btn" data-act="nonePlayed" data-team="' + activeTeam + '">ولا واحد</button>' +
    '</div>' +
    cards +
    '<div style="height:6px"></div>' +
    (m.done && hg === ag
      ? '<div class="card"><div class="card-h">الماتش تعادل — مين الفايز؟</div>' +
        '<div class="row2">' +
        '<button class="btn' + (m.winner === 'home' ? ' primary' : '') + '" data-act="setWinner" data-side="home">' + esc(h.short) + '</button>' +
        '<button class="btn' + (m.winner === 'away' ? ' primary' : '') + '" data-act="setWinner" data-side="away">' + esc(a.short) + '</button>' +
        '</div><div class="note" style="margin-top:8px">من غير ما تحدد الفايز، ماتشات البطولة اللي بعد كده مش هتعرف مين يلعب.</div></div>'
      : '') +
    (m.done
      ? '<button class="btn" data-act="unfinish">رجّع الماتش مسودة</button>'
      : '<button class="btn primary big" data-act="finish">خلص الماتش</button>') +
    '<button class="btn danger" style="margin-top:8px" data-act="delMatch">حذف الماتش</button>' +
    '<div style="height:10px"></div>' +
    '<div class="note">النقط: هدف ' + (S.settings.goal) + ' · أسيست ' + (S.settings.assist) + ' · كلين شيت ' + (S.settings.cs) + ' · مشاركة ' + (S.settings.app) + ' · إنذار ' + (S.settings.yellow) + ' · طرد ' + (S.settings.red) + '. كلين شيت بيتحسب لوحده لو الخصم مجابش ولا هدف.</div>';
}


/* ---------- 3.b الفانتازي ---------- */

function adminUnlocked() { try { return localStorage.getItem('eltalat.admin') === '1'; } catch (e) { return false; } }
function setAdminUnlocked(v) { try { localStorage.setItem('eltalat.admin', v ? '1' : '0'); } catch (e) {} }

function managers() { if (!S.managers) S.managers = []; return S.managers; }
function sessionId() { try { return localStorage.getItem('eltalat.session') || ''; } catch (e) { return ''; } }
function setSession(id) { try { localStorage.setItem('eltalat.session', id || ''); } catch (e) {} }
function me() { const id = sessionId(); return id ? (managers().find((m) => m.id === id) || null) : null; }

function squadIds() {
  const t = editTarget();
  if (t) return Array.isArray(t.squad) ? t.squad : [];
  const m = me();
  return (m && Array.isArray(m.squad)) ? m.squad : [];
}
function setSquad(ids) { const t = editTarget(); if (t) { t.squad = ids; saveManager(t); } }
function squadCost() {
  return squadIds().reduce((t, id) => { const p = playerById(id); return t + (p ? Number(p.value) || 0 : 0); }, 0);
}

function fantasyLocked() {
  const now = new Date();
  if (now.getDay() !== 2) return false;
  const mins = now.getHours() * 60 + now.getMinutes();
  return mins >= 18 * 60 && mins <= 22 * 60 + 1;
}
// الأدمن بيعدّل في أي وقت، القفل على اللاعيبة بس
function editLocked() { return adminUnlocked() && UI.editMgr ? false : fantasyLocked(); }


/* ---------- نقط الفانتازي جولة بجولة ---------- */

function nightHasResults(md) { return (md.matches || []).some((m) => m.done && m.home && m.away); }

function playerNightPoints(p, md) {
  let t = 0;
  for (const m of md.matches || []) {
    if (!m.done || !m.home || !m.away) continue;
    if (!(m.p && m.p[p.id])) continue;
    t += matchPoints(m, p);
  }
  return t;
}

// الاحتياطي بياخد نقط زيه زي الأساسي على طول (قرار طه)
function scoringIdsOf(m) {
  return (m && Array.isArray(m.squad)) ? m.squad.slice() : [];
}

function squadForNight(m, md) {
  if (m && m.snap && Array.isArray(m.snap[md.id])) return m.snap[md.id];
  return scoringIdsOf(m);
}

function managerNightPoints(m, md) {
  return squadForNight(m, md).reduce((t, id) => {
    const p = playerById(id);
    return t + (p ? playerNightPoints(p, md) : 0);
  }, 0);
}

// الليلة بتتقفل التلات ٦:٠٠ م، وبعد كده التشكيلة اللي عليها هي اللي بتحسب
function nightLocked(md) {
  const d = String(md.date || '');
  const today = isoToday();
  if (!d) return false;
  if (d < today) return true;
  if (d > today) return false;
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() >= 18 * 60;
}

function nightSettled(md) { return nightHasResults(md) || nightLocked(md); }

// بيحفظ تشكيلة كل مدير في الليلة اللي قفلت أو نتيجتها بتتسجل، عشان النقط
// القديمة متتغيرش لو غيّر تشكيلته بعد كده.
function snapshotSquads() {
  const played = (S.matchdays || []).filter(nightSettled);
  if (!played.length) return;
  managers().forEach((m) => {
    if (!Array.isArray(m.squad) || !m.squad.length) return;
    if (!m.snap) m.snap = {};
    let changed = false;
    played.forEach((md) => {
      if (!Array.isArray(m.snap[md.id])) { m.snap[md.id] = scoringIdsOf(m); changed = true; }
    });
    if (changed) saveManager(m);
  });
}

// الفريق بيتحسب «دخل» لما صاحبه يدخل بكوده أو يبني تشكيلة
function hasJoined(m) {
  return !!(m && (m.joined || m.self || (Array.isArray(m.squad) && m.squad.length)));
}

function fantasyTable(includeAll) {
  const nights = (S.matchdays || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return managers().filter((m) => includeAll || hasJoined(m)).map((m) => {
    const per = {};
    let total = 0;
    nights.forEach((md) => { const v = managerNightPoints(m, md); per[md.id] = v; total += v; });
    return { m: m, per: per, total: total };
  }).sort((a, b) => b.total - a.total || String(a.m.name).localeCompare(String(b.m.name)));
}

function shortRoundLabel(md) {
  const l = String(md.label || '');
  if (l.indexOf('نهائي') >= 0) return 'نهائي';
  const n = l.replace('تلات ', '').trim();
  return n ? 'ت' + n : l;
}

function fantasyBoardHtml() {
  const nights = (S.matchdays || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const rows = fantasyTable();
  const playedN = nights.filter(nightHasResults).length;
  const head = '<div class="card-h"><span>الترتيب العام</span><span class="hint">' +
    (playedN ? playedN + ' جولة اتلعبت' : 'بيبدأ مع أول جولة') + '</span></div>';
  if (!rows.length) return '<div class="card">' + head + '<div class="note">لسه محدش دخل بفريقه. اعمل فريقك وابقى أول واحد في الترتيب.</div></div>';
  const myId = (me() || {}).id;
  const th = nights.map((md) => '<th>' + esc(shortRoundLabel(md)) + '</th>').join('');
  const body = rows.map((r, i) =>
    '<tr' + (r.m.id === myId ? ' class="mine"' : '') + '>' +
    '<td class="rankc">' + (i + 1) + '</td>' +
    '<td class="namec">' + esc(r.m.name) + (r.m.id === myId ? ' <span class="you">انت</span>' : '') + '</td>' +
    nights.map((md) => '<td class="num">' + (r.per[md.id] || 0) + '</td>').join('') +
    '<td class="total">' + r.total + '</td>' +
    '</tr>').join('');
  return '<div class="card">' + head +
    '<div class="note" style="margin-bottom:8px">الترتيب بالمجاميع: كل جولة بتضيف نقط فريقك، واللي مجموعه أكبر في الآخر هو الفايز.</div>' +
    '<div class="tbl-wrap"><table class="ftbl"><thead><tr><th>#</th><th class="namec">الفريق</th>' + th + '<th>المجموع</th></tr></thead>' +
    '<tbody>' + body + '</tbody></table></div></div>';
}

function editTarget() {
  // الأدمن يقدر يعدّل أي فريق، وصاحب الفريق بيعدّل فريقه بكوده
  if (adminUnlocked() && UI.editMgr) {
    const m = managers().find((x) => x.id === UI.editMgr);
    if (m) return m;
  }
  return me();
}

function viewFantasy() {
  const who = me();
  if (!who) {
    return '<header class="page-h"><h1>فانتازي التلات</h1><p>اعمل فريقك وشارك — أي حد ينفع يلعب</p></header>' +
      '<div class="card">' +
      '<div class="card-h">مش معاك كود؟ اعمل فريقك</div>' +
      '<div class="note">اكتب اسمك، واختار كود لنفسك (حروف وأرقام إنجليزي). احتفظ بالكود — بترجع بيه من أي فون وتلاقي فريقك زي ما هو.</div>' +
      '<input class="owner" id="newname" type="text" placeholder="اسمك (اللي هيظهر في الترتيب)" autocomplete="name">' +
      '<input class="owner mono" id="newcode" type="text" placeholder="كودك — مثلاً AHMED7" autocapitalize="characters" autocomplete="off" maxlength="12">' +
      '<div class="note" style="margin-top:6px">٤ حروف/أرقام على الأقل. الكود ده هو مفتاح فريقك، فمتنساهوش ومتقولوش لحد.</div>' +
      '<button class="btn primary big" style="margin-top:10px" data-act="selfJoin">ابدأ فريقك</button>' +
      '</div>' +
      '<div class="card">' +
      '<div class="card-h">معاك كود؟</div>' +
      '<div class="note">اكتب كودك اللي أخدته قبل كده وادخل على فريقك.</div>' +
      '<input class="owner mono" id="code" type="text" placeholder="XXX-XXX" autocapitalize="characters">' +
      '<button class="btn" style="margin-top:10px" data-act="enterCode">ادخل بالكود</button>' +
      '</div>' +
      '<div class="note" style="padding:0 4px">ترتيب الفانتازي ونقطك بيظهروا بعد ما تعمل فريقك.</div>' +
      '<div class="note" style="padding:0 4px">' + (S.admin && S.admin.unlocked ? 'انت في وضع المدير — الأكواد كلها في لوحة الإدارة.' : '') + '</div>';
  }
  return squadScreen(who, true, false);
}

/* شاشة تشكيلة: editable=false يعرض للقراءة بس، adminMode للوحة الإدارة */
function squadScreen(who, editable, adminMode) {
  const size = Number(S.settings.squadSize) || 7;
  const startersN = Number(S.settings.starters) || 5;
  const budget = Number(S.settings.budget) || 40;
  const ids = Array.isArray(who.squad) ? who.squad.slice() : [];
  const cost = ids.reduce((t, id) => { const p = playerById(id); return t + (p ? Number(p.value) || 0 : 0); }, 0);
  const left = budget - cost;
  const full = ids.length >= size;
  const locked = editable && !adminMode ? fantasyLocked() : false;
  const pct = budget > 0 ? Math.min(100, Math.round((cost / budget) * 100)) : 0;
  const benchN = Math.max(0, size - startersN);

  const slotHtml = (p, i, isStarter) => {
    if (!p) return '<div class="slot empty"><span class="slot-n">' + (i + 1) + '</span><span class="slot-name">فاضي</span></div>';
    return '<div class="slot"><span class="slot-n">' + (i + 1) + '</span>' +
      '<span class="slot-name">' + esc(p.name) + '</span>' +
      '<span class="slot-meta">' + esc(teamById(p.team).short) + ' · ' + (p.value || 0) + 'M</span>' +
      (editable
        ? '<button class="slot-x alt" data-act="squadMove" data-pid="' + p.id + '"' + (locked ? ' disabled' : '') + ' aria-label="بدّل">' + (isStarter ? '↓' : '↑') + '</button>' +
          '<button class="slot-x" data-act="squadRemove" data-pid="' + p.id + '"' + (locked ? ' disabled' : '') + ' aria-label="شيل">×</button>'
        : '') +
      '</div>';
  };

  let startersHtml = '';
  for (let i = 0; i < startersN; i++) startersHtml += slotHtml(ids[i] ? playerById(ids[i]) : null, i, true);
  let benchHtml = '';
  for (let i = 0; i < benchN; i++) benchHtml += slotHtml(ids[startersN + i] ? playerById(ids[startersN + i]) : null, startersN + i, false);

  const teamsHtml = editable ? TEAMS.map((t) => {
    const roster = S.players.filter((p) => p.team === t.id);
    const rows = roster.map((p) => {
      const inSquad = ids.indexOf(p.id) >= 0;
      const blocked = !inSquad && (full || (Number(p.value) || 0) > left);
      return '<button class="frow' + (inSquad ? ' on' : '') + (blocked || locked ? ' dis' : '') + '"' +
        (blocked || locked ? ' disabled' : '') + ' data-act="squadToggle" data-pid="' + p.id + '">' +
        '<span class="fname">' + esc(p.name) + '</span>' +
        '<span class="fval">' + (p.value || 0) + 'M</span>' +
        '<span class="fmark">' + (inSquad ? '✓' : '+') + '</span></button>';
    }).join('');
    return '<div class="card"><div class="card-h"><span>' + esc(t.name) + '</span>' +
      '<span class="hint">' + roster.reduce((a, p) => a + (Number(p.value) || 0), 0) + ' مليون</span></div>' + rows + '</div>';
  }).join('') : '';

  const head = adminMode
    ? '<div class="mhead"><button class="icon-btn" data-act="squadsBack" aria-label="رجوع">→</button>' +
      '<div style="flex:1"><div class="t">تشكيلة ' + esc(who.name) + '</div><div class="s">' + esc(who.code) + '</div></div></div>'
    : '<header class="page-h"><h1>فانتازي التلات</h1><p>' + startersN + ' أساسي و' + benchN + ' احتياطي في حدود ' + budget + ' مليون</p></header>';

  const rankRow = (function () {
    const tbl = fantasyTable(true);
    const at = tbl.findIndex((r) => r.m.id === who.id);
    if (at < 0) return '';
    return 'المركز <b>' + (at + 1) + '</b> من ' + tbl.length + ' · مجموعك <b>' + tbl[at].total + '</b> نقطة';
  })();

  return head +
    (locked
      ? '<div class="card"><div class="card-h">التشكيل مقفول</div><div class="note">التشكيل بيتقفل التلات ٦:٠٠ م ويفتح تاني بعد آخر ماتش في الليل.</div></div>'
      : '') +
    '<div class="card">' +
    '<div class="budget"><span>صرفت</span><b>' + cost + ' من ' + budget + ' مليون</b></div>' +
    '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
    '<div class="note" style="margin-top:8px">فاضل <b>' + left + '</b> مليون · مختار ' + ids.length + ' من ' + size + '</div>' +
    '<div class="note" style="margin-top:4px;color:var(--accent)">✓ التشكيلة بتتحفظ لوحدها مع كل تغيير، وزرار الحفظ تحت لو حبيت تتأكد</div>' +
    (adminMode ? '' : '<div class="who">بتلعب باسم <b>' + esc(who.name) + '</b> <span class="mono" style="opacity:.8">' + esc(who.code) + '</span> <button class="linkout" data-act="logout">تغيير</button> <button class="linkout" data-act="rotateCode">كود جديد</button></div>') +
    (rankRow ? '<div class="note" style="margin-top:6px">' + rankRow + '</div>' : '') +
    '<div class="slot-h">الأساسي (' + startersN + ')</div>' +
    '<div class="slots">' + startersHtml + '</div>' +
    (benchN ? '<div class="slot-h">الاحتياطي (' + benchN + ')</div><div class="slots">' + benchHtml + '</div>' : '') +
    (editable ? '<button class="btn primary big" style="margin-top:10px" data-act="saveSquad">احفظ تشكيلتي</button>' : '') +
    '<div class="row2">' +
    '<button class="btn" data-act="squadCopy">انسخ التشكيلة</button>' +
    (editable ? '<button class="btn ghost" data-act="squadClear"' + (locked ? ' disabled' : '') + '>امسح التشكيلة</button>' : '') +
    '</div>' +
    '</div>' +
    '<div class="note" style="padding:0 4px 10px">' +
    (editable
      ? 'التشكيلة بتتحفظ على السيرفر باسم صاحبها، فتعدّلها من أي فون بكودك. النقط: هدف '
      : 'التشكيلة معروضة للقراءة بس. النقط: هدف ') +
    S.settings.goal + ' · أسيست ' + S.settings.assist + ' · كلين شيت ' + S.settings.cs + ' · مشاركة ' + S.settings.app + '.</div>' +
    squadHistoryHtml(who) +
    (adminMode ? '' : roundCountHtml()) +
    (adminMode ? '' : fantasyBoardHtml()) +
    teamsHtml;
}

/* صفحة تشكيلات الفرق في لوحة الإدارة */

/* تشكيلة كل جولة: المقفولة بتعرض اللي كانت عليه، والجاية بتعرض اللي دلوقتي */
function squadHistoryHtml(m) {
  const nights = (S.matchdays || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!nights.length) return '';
  const cur = Array.isArray(m.squad) ? m.squad : [];
  const rows = nights.map((md) => {
    const snap = m.snap && Array.isArray(m.snap[md.id]) ? m.snap[md.id] : null;
    const settled = nightSettled(md);
    const ids = snap || (settled ? [] : cur);
    const pts = managerNightPoints(m, md);
    const names = ids.map((id) => { const p = playerById(id); return p ? p.name : ''; }).filter(Boolean);
    const state = snap ? 'مقفولة' : (settled ? 'مفيش تشكيلة' : 'بتعدّل دلوقتي');
    return '<div class="fxhist"><div class="fxh-top"><span class="fxh-n">' + esc(md.label) + '</span>' +
      '<span class="fxh-s">' + state + '</span>' +
      '<span class="fxh-p mono">' + (pts || 0) + ' نقطة</span></div>' +
      (names.length ? '<div class="fxh-names">' + names.map(esc).join(' · ') + '</div>' : '') +
      '</div>';
  }).join('');
  return '<div class="card"><div class="card-h"><span>تشكيلتك جولة بجولة</span><span class="hint">' + nights.length + ' جولة</span></div>' +
    '<div class="note" style="margin-bottom:8px">قبل كل جولة تقدر تبيع وتشتري وتغيّر لاعيبتك في حدود الميزانية. التشكيلة بتتقفل التلات ٦:٠٠ م، واللي كان عليها في الجولة بيفضل محفوظ.</div>' +
    rows + '</div>';
}


function currentRoundMd() {
  const nights = (S.matchdays || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!nights.length) return null;
  const open = nights.filter((md) => !nightSettled(md))[0];
  return open || nights[nights.length - 1];
}

function roundSubsHtml() {
  const md = currentRoundMd();
  if (!md) return '';
  const size = Number(S.settings.squadSize) || 7;
  const teams = managers().filter(hasJoined);
  const nOf = (m) => (Array.isArray(m.squad) ? m.squad.length : 0);
  const ready = teams.filter((m) => nOf(m) >= size);
  const partial = teams.filter((m) => nOf(m) > 0 && nOf(m) < size);
  const none = teams.filter((m) => nOf(m) === 0);
  const names = (arr) => (arr.length ? arr.map((m) => esc(m.name)).join(' · ') : '—');
  return '<div class="card"><div class="card-h"><span>تشكيلات ' + esc(md.label) + '</span>' +
    '<span class="hint">' + esc(fmtDate(md.date)) + '</span></div>' +
    '<div class="note"><b>' + ready.length + '</b> جاهزين · <b>' + partial.length + '</b> ناقصين · <b>' + none.length + '</b> لسه معملوش</div>' +
    '<div class="sub-list"><b>جاهز (' + ready.length + '):</b> ' + names(ready) + '</div>' +
    (partial.length ? '<div class="sub-list"><b>ناقص (' + partial.length + '):</b> ' + names(partial) + '</div>' : '') +
    (none.length ? '<div class="sub-list"><b>لسه (' + none.length + '):</b> ' + names(none) + '</div>' : '') +
    '</div>';
}


function roundCountHtml() {
  const md = currentRoundMd();
  if (!md) return '';
  const size = Number(S.settings.squadSize) || 7;
  const teams = managers().filter(hasJoined);
  const ready = teams.filter((m) => (m.squad || []).length >= size).length;
  const none = teams.filter((m) => !(m.squad || []).length).length;
  const partial = teams.length - ready - none;
  return '<div class="card"><div class="card-h"><span>تشكيلات ' + esc(md.label) + '</span>' +
    '<span class="hint">' + esc(fmtDate(md.date)) + '</span></div>' +
    '<div class="note"><b>' + ready + '</b> فريق سلّم تشكيلته من <b>' + teams.length + '</b>' +
    (partial ? ' · <b>' + partial + '</b> ناقصين' : '') +
    (none ? ' · <b>' + none + '</b> لسه معملوش' : '') + '</div></div>';
}

function viewSquadsAdmin(mgrId) {
  if (mgrId) {
    const m = managers().find((x) => x.id === mgrId);
    if (m) return squadScreen(m, true, true);
  }
  const tbl = fantasyTable();
  const order = {};
  S.players.forEach((p, i) => { order[p.id] = i; });
  const rows = tbl.slice().sort((a, b) => {
    const ai = a.m.playerId && order[a.m.playerId] !== undefined ? order[a.m.playerId] : 900;
    const bi = b.m.playerId && order[b.m.playerId] !== undefined ? order[b.m.playerId] : 900;
    return ai - bi;
  }).map((r) =>
    '<button class="prow" data-act="editSquad" data-id="' + r.m.id + '" style="width:100%;text-align:right">' +
    '<div class="pname">' + esc(r.m.name) + '<div class="psub mono">' + esc(r.m.code) + ' · ' +
      (hasJoined(r.m) ? '<span style="color:var(--accent)">دخل</span>' : 'لسه مجاش') + '</div></div>' +
    '<span class="ppts" style="font-size:11px;color:var(--dim)">' + (r.m.squad || []).length + '/' + (Number(S.settings.squadSize) || 7) + '</span>' +
    '<span class="ppts">' + r.total + '</span>' +
    '</button>').join('');
  return '<div class="mhead"><button class="icon-btn" data-act="back" aria-label="رجوع">→</button>' +
    '<div style="flex:1"><div class="t">تشكيلات الفرق</div><div class="s">' + managers().length + ' فريق</div></div></div>' +
    roundSubsHtml() +
    '<div class="card"><div class="note">اضغط على أي اسم تعدّل تشكيلته. «دخل» يعني صاحب الفريق فتح التطبيق بكوده، و«لسه مجاش» يعني الكود متاح ولسه محدش استخدمه.</div>' + rows + '</div>';
}

/* ---------- 4. اللاعبين ---------- */

function viewPlayers() {
  const stats = playerStats(S.matchdays);
  const blocks = TEAMS.map((t) => {
    const roster = S.players.filter((p) => p.team === t.id);
    const total = roster.reduce((a, p) => a + (Number(p.value) || 0), 0);
    const rows = roster.map((p) => {
      const st = stats[p.id];
      return '<button class="prow" data-act="openPlayer" data-pid="' + p.id + '" style="width:100%;text-align:right">' +
        '<span class="dot" style="background:' + t.color + ';height:20px"></span>' +
        '<div class="pname">' + esc(p.name) + '<div class="psub"><span class="mono">' + (p.value || 0) + 'M</span> · ' + st.goals + ' هدف · ' + st.assists + ' أسيست</div></div>' +
        '<span class="ppts">' + st.pts + '</span>' +
        '</button>';
    }).join('');
    return '<div class="card">' +
      '<div class="card-h"><span>' + esc(t.name) + '</span><span class="hint">' + total + ' مليون · ' + roster.length + ' لاعب</span></div>' +
      rows +
      '<button class="btn sm" style="margin-top:10px" data-act="addPlayer" data-team="' + t.id + '">+ أضف لاعب</button>' +
      '</div>';
  }).join('');

  return '<header class="page-h"><h1>اللاعبين</h1><p>اضغط على أي لاعب تعدّل اسمه أو سعره</p></header>' +
    '<div class="card"><div class="note">الأسعار دي هي اللي بتتحسب في ميزانية الفانتازي. لو غيّرت سعر لاعب، التشكيلات اللي عليها هتتأثر على طول.</div></div>' +
    blocks;
}

/* ---------- 6. لوحة الإدارة ---------- */

function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 6; i++) c += A[Math.floor(Math.random() * A.length)];
  return c.slice(0, 3) + '-' + c.slice(3);
}

function copyText(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

function genCodesForRoster(force) {
  const have = {};
  managers().forEach((m) => { if (m.playerId) have[m.playerId] = 1; });
  const added = [];
  S.players.forEach((p) => {
    if (have[p.id]) return;
    const m = { id: uid('mgr'), playerId: p.id, name: p.name, code: makeCode(), squad: [], created: isoToday() };
    managers().push(m);
    added.push(m);
  });
  return added;
}

function viewAdmin() {
  const a = S.admin || (S.admin = { pin: '', unlocked: false, managers: [] });

  if (!adminUnlocked()) {
    return '<div class="mhead"><button class="icon-btn" data-act="back" aria-label="رجوع">→</button>' +
      '<div style="flex:1"><div class="t">وضع المدير</div><div class="s">محمي برقم سري</div></div></div>' +
      '<div class="card">' +
      '<div class="card-h">' + (a.pin ? 'ادخل الرقم السري' : 'حدد رقم سري جديد') + '</div>' +
      '<div class="note">' + (a.pin ? 'الرقم اللي حددته قبل كده.' : 'أول مرة — اختار رقم ٤ أرقام هتحتاجه بعد كده عشان تعدّل النتايج والأسعار والأكواد.') + '</div>' +
      '<input class="owner" id="pin" type="tel" inputmode="numeric" maxlength="4" placeholder="٤ أرقام">' +
      '<button class="btn primary" style="margin-top:10px" data-act="' + (a.pin ? 'unlockPin' : 'setPin') + '">' +
      (a.pin ? 'افتح' : 'حدد الرقم') + '</button>' +
      '</div>' +
      '<div class="note" style="padding:0 4px">لو نسيت الرقم، مفيش استرجاع — البيانات على الجهاز ومحدش يقدر يفتحها غيرك.</div>';
  }

  const order = {};
  S.players.forEach((p, i) => { order[p.id] = i; });
  const list = managers().slice().sort((a, b) => {
    const ai = a.playerId && order[a.playerId] !== undefined ? order[a.playerId] : 900;
    const bi = b.playerId && order[b.playerId] !== undefined ? order[b.playerId] : 900;
    return ai - bi;
  });
  const mgrs = list.map((m) =>
    '<div class="prow code-row">' +
    '<div class="pname">' + esc(m.name) + '<div class="psub mono code">' + esc(m.code) +
      (hasJoined(m) ? ' · دخل' : ' · لسه مجاش') + '</div></div>' +
    '<span class="ppts" style="font-size:11px;color:var(--dim)">' + (m.squad || []).length + '/' + (Number(S.settings.squadSize) || 7) + '</span>' +
    '<button class="icon-btn" style="width:32px;height:32px" data-act="copyCode" data-code="' + esc(m.code) + '" aria-label="انسخ">⧉</button>' +
    '<button class="icon-btn" style="width:32px;height:32px" data-act="regenCode" data-id="' + m.id + '" aria-label="كود جديد">↻</button>' +
    '<button class="icon-btn" style="width:32px;height:32px" data-act="delManager" data-id="' + m.id + '" aria-label="امسح">×</button>' +
    '</div>').join('');

  return '<div class="mhead"><button class="icon-btn" data-act="back" aria-label="رجوع">→</button>' +
    '<div style="flex:1"><div class="t">وضع المدير</div><div class="s">مفتوح</div></div>' +
    '<button class="btn sm" style="width:auto;padding:8px 12px" data-act="adminLock">اقفل</button></div>' +

    '<div class="card"><div class="card-h">النتايج والأسعار</div>' +
    '<div class="row2"><button class="btn" data-act="goRecord">النتايج</button>' +
    '<button class="btn" data-act="goPlayers">الأسعار</button></div>' +
    '<div class="note" style="margin-top:8px">سجّل نتيجة كل ماتش من صفحة الدوري، وغيّر أسعار اللاعيبة من صفحة اللاعبين.</div></div>' +

    '<div class="card"><div class="card-h">تشكيلات الفرق</div>' +
    '<div class="note">' + (function () {
      const md = currentRoundMd();
      if (!md) return 'تعديل تشكيلة أي حد.';
      const size = Number(S.settings.squadSize) || 7;
      const teams = managers().filter(hasJoined);
      const ready = teams.filter((m) => (m.squad || []).length >= size).length;
      return 'تشكيلات ' + esc(md.label) + ': <b>' + ready + '</b> جاهزين من <b>' + teams.length + '</b> داخلين.';
    })() + '</div>' +
    '<button class="btn primary" style="margin-top:10px" data-act="goSquads">تشكيلات الفرق (' + managers().length + ')</button></div>' +

    '<div class="card"><div class="card-h">أكواد اللاعبين<span class="hint">' + managers().length + ' كود</span></div>' +
    '<div class="note">كل واحد بيدخل بكوده ويبني تشكيلته. الأكواد بتفضل محفوظة وتقدر تنسخها في أي وقت.</div>' +
    '<button class="btn primary" style="margin-top:10px" data-act="genAllCodes">ولّد كود لكل اللاعبين (' + S.players.length + ')</button>' +
    (managers().length
      ? '<button class="btn primary big" style="margin-top:8px" data-act="copyAllCodes">انسخ كل الأكواد (' + managers().length + ')</button>' +
        '<textarea class="codes-box" id="codesbox" readonly rows="8">' + esc(list.map((m) => m.name + ' — ' + m.code).join('\n')) + '</textarea>' +
        '<div class="note" style="margin-top:6px">اضغط على المربع عشان يتحدد كله، وبعدين «انسخ» من الفون.</div>' +
        '<button class="btn ghost sm" style="margin-top:8px" data-act="genMissing">زوّد الناقص بس</button>'
      : '') +
    '<div class="addrow"><input class="owner" id="mname" type="text" placeholder="اسم واحد من برّه الجروب">' +
    '<button class="btn" data-act="addManager">+</button></div>' +
    (mgrs ? '<div style="margin-top:12px">' + mgrs + '</div>' : '') +
    '</div>' +

    '<div class="card"><div class="card-h">إعدادات اللعبة</div>' +
    '<div class="note">قيم النقط وعدد لاعيبة التشكيلة والميزانية ومواعيد الليالي كلها في شاشة الإعدادات.</div>' +
    '<button class="btn" style="margin-top:10px" data-act="goSettings">افتح الإعدادات</button></div>' +

    '<div class="note" style="padding:0 4px 14px">الأكواد محفوظة في قاعدة البيانات، فبتفضل موجودة على أي فون تفتح منه لوحة الإدارة.</div>';
}

/* ---------- 5. الإعدادات ---------- */

function leagueField(key, label, type) {
  return '<label class="fld">' + label +
    '<input type="' + (type || 'text') + '" data-league="' + key + '" value="' + esc(S.league[key]) + '">' +
    '</label>';
}

function numField(key, label) {
  return '<label class="fld">' + label +
    '<input type="number" inputmode="numeric" step="1" data-set="' + key + '" value="' + S.settings[key] + '">' +
    '</label>';
}

function viewSettings() {
  const arch = (S.archive || []).slice().reverse().map((a) => {
    const champ = (a.teams && a.teams[0]) ? a.teams[0].name : '—';
    const top = (a.top && a.top[0]) ? (a.top[0].name + ' (' + a.top[0].pts + ' نقطة)') : '—';
    return '<div class="arch"><div class="an">موسم ' + a.no + ' · ' + esc(a.name) + '</div>' +
      '<div class="ad">البطل: ' + esc(champ) + ' · أفضل لاعب: ' + esc(top) + ' · ' + (a.matchdays || 0) + ' تلات</div></div>';
  }).join('');

  return '<header class="page-h"><h1>الإعدادات</h1><p>قيم النقط والموسم والبيانات</p></header>' +
    '<button class="admin-cta" data-act="openAdmin">' +
    '<span class="admin-ico">⚙</span>' +
    '<span class="admin-txt"><b>لوحة الإدارة</b><i>النتايج · الأسعار · أكواد اللاعبين</i></span>' +
    '<span class="admin-arrow">‹</span>' +
    '</button>' +

    '<section class="card">' +
    '<div class="card-h">نظام النقط<span class="hint">عدّل أي رقم والنقط بتتحسب فورًا</span></div>' +
    '<div class="grid2">' +
    numField('goal', 'هدف') +
    numField('assist', 'أسيست') +
    numField('cs', 'كلين شيت') +
    numField('app', 'مشاركة') +
    numField('yellow', 'إنذار') +
    numField('red', 'طرد') +
    numField('squadSize', 'عدد لاعيبة التشكيلة') +
    numField('budget', 'ميزانية التشكيلة (مليون)') +
    '</div>' +
    '<button class="btn ghost sm" style="margin-top:10px" data-act="resetPoints">رجّع القيم الافتراضية</button>' +
    '</section>' +

    '<section class="card">' +
    '<div class="card-h">الدوري<span class="hint">٨ ماتشات كل ليلة</span></div>' +
    '<div class="grid2">' +
    leagueField('firstDate', 'تاريخ أول تلات', 'date') +
    leagueField('weeks', 'عدد التلاتاء', 'number') +
    leagueField('finalDate', 'تاريخ النهائي', 'date') +
    leagueField('startTime', 'بداية أول ماتش', 'time') +
    leagueField('matchMinutes', 'مدة الماتش (دقيقة)', 'number') +
    leagueField('restMinutes', 'الراحة بين الماتشات (دقيقة)', 'number') +
    '</div>' +
    '<button class="btn sm" style="margin-top:10px" data-act="rebuildNights">ولّد الليالي من التواريخ دي</button>' +
    '<div class="note" style="margin-top:8px">لو غيّرت التواريخ، اضغط «ولّد الليالي» — ده بيمسح النتايج المسجلة.</div>' +
    '</section>' +


    '<section class="card">' +
    '<div class="card-h">الموسم</div>' +
    '<div class="row"><span>الموسم الحالي</span><b>' + S.seasonNo + ' · ' + esc(S.seasonName) + '</b></div>' +
    '<div class="row"><span>بدأ في</span><b>' + esc(fmtDate(S.seasonStart)) + '</b></div>' +
    '<div class="row"><span>تلاتات متسجلة</span><b>' + S.matchdays.length + '</b></div>' +
    '<button class="btn" style="margin-top:10px" data-act="closeSeason">اقفل الشهر وابدأ موسم جديد</button>' +
    '<div class="note" style="margin-top:8px">لما تقفل الموسم، الترتيب والنقط بيبدأوا من الصفر، والنتايج القديمة بتتحفظ في الأرشيف تحت.</div>' +
    (arch ? '<div class="sep"></div><div class="card-h" style="margin-bottom:6px">الأرشيف</div>' + arch : '') +
    '</section>' +

    '<section class="card">' +
    '<div class="card-h">البيانات<span class="hint">تتحفظ على الفون</span></div>' +
    '<button class="btn" data-act="csvPlayers">تصدير اللاعبين والنقط (CSV)</button>' +
    '<button class="btn" data-act="csvMatches">تصدير كل النتايج (CSV)</button>' +
    '<button class="btn" data-act="backup">نسخة احتياطية (JSON)</button>' +
    '<label class="btn file">استيراد نسخة احتياطية<input type="file" accept="application/json,.json" data-act="import"></label>' +
    '<button class="btn danger" data-act="wipe">مسح كل البيانات</button>' +
    '<div class="note" style="margin-top:8px">الـCSV بيفتح في جوجل شيتس أو إكسل على طول.</div>' +
    '</section>' +

    '<section class="card">' +
    '<div class="card-h">على الفون</div>' +
    '<div class="note">من كروم على أندرويد: اضغط ⋮ فوق يمين ← «تثبيت التطبيق» أو «إضافة للشاشة الرئيسية». بعد كده بيفتح زي أي أبلكيشن وبيشتغل من غير نت.</div>' +
    '</section>' +

    '<div class="note" style="text-align:center;padding:6px 0 18px">التلات الممتاز · نسخة ١</div>';
}

/* ============ toast & sheet ============ */

let toastT = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 1900);
}

function openSheet(html) {
  const w = $('#sheet');
  w.innerHTML = '<div class="sheet-backdrop" data-act="closeSheet"></div><div class="sheet">' + html + '</div>';
  w.hidden = false;
}
function closeSheet() {
  const w = $('#sheet');
  w.hidden = true;
  w.innerHTML = '';
}

function playerSheet(pid) {
  const p = pid ? playerById(pid) : null;
  const isNew = !p;
  const cur = p || { name: '', team: UI.lastTeam || TEAMS[0].id, value: 5 };
  openSheet(
    '<div class="sheet-h">' + (isNew ? 'لاعب جديد' : 'تعديل اللاعب') + '</div>' +
    '<label class="fld">الاسم<input type="text" id="f-name" value="' + esc(cur.name) + '" placeholder="اسم اللاعب"></label>' +
    '<label class="fld">الفريق<select id="f-team">' +
    TEAMS.map((t) => '<option value="' + t.id + '"' + (t.id === cur.team ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') +
    '</select></label>' +
    '<label class="fld">السعر في الفانتازي (مليون)<input type="number" inputmode="numeric" id="f-val" value="' + (cur.value || 0) + '" step="1" min="0"></label>' +
    '<div class="sheet-actions">' +
    '<button class="btn primary" data-act="savePlayer" data-pid="' + (p ? p.id : '') + '">حفظ</button>' +
    (p ? '<button class="btn danger ghost" data-act="delPlayer" data-pid="' + p.id + '">حذف اللاعب</button>' : '') +
    '<button class="btn ghost" data-act="closeSheet">إلغاء</button>' +
    '</div>'
  );
}

function teamPickSheet(mdId, m) {
  const md = S.matchdays.find((x) => x.id === mdId);
  if (!md) return;
  const used = {};
  (md.matches || []).forEach((x) => { if (x.id !== m.id) { used[x.home] = 1; used[x.away] = 1; } });
  const opts = TEAMS.map((t) => '<button class="btn' + (used[t.id] && t.id !== m.home && t.id !== m.away ? ' ghost' : '') + '" data-act="setSide" data-md="' + mdId + '" data-m="' + m.id + '" data-side="home" data-team="' + t.id + '">' + esc(t.name) + '</button>').join('');
  openSheet(
    '<div class="sheet-h">اختار الفريق الأول</div>' + opts +
    '<div class="sheet-actions"><button class="btn ghost" data-act="closeSheet">إلغاء</button></div>'
  );
}

function secondTeamSheet(mdId, m, homeId) {
  const opts = TEAMS.filter((t) => t.id !== homeId).map((t) =>
    '<button class="btn" data-act="setSide" data-md="' + mdId + '" data-m="' + m + '" data-side="away" data-team="' + t.id + '">' + esc(t.name) + '</button>').join('');
  openSheet('<div class="sheet-h">والتاني؟</div>' + opts +
    '<div class="sheet-actions"><button class="btn ghost" data-act="closeSheet">إلغاء</button></div>');
}

/* ============ actions ============ */

function newMatchday() {
  const md = { id: uid('md'), date: isoToday(), matches: [] };
  S.matchdays.push(md);
  save();
  render();
  toast('تلات جديد · ضيف ماتش');
}

function addMatch(mdId) {
  const md = S.matchdays.find((x) => x.id === mdId);
  if (!md) return;
  const m = { id: uid('m'), home: TEAMS[0].id, away: TEAMS[1].id, done: false, p: {} };
  md.matches.push(m);
  save();
  teamPickSheet(mdId, m);
  render();
}

function slot(m, pid) {
  if (!m.p) m.p = {};
  if (!m.p[pid]) m.p[pid] = { g: 0, a: 0, motm: false, played: false, m60: false, y: 0, r: false };
  return m.p[pid];
}

function bindClicks() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;

    if (act === 'closeSheet') { closeSheet(); return; }

    /* ---- tabs ---- */
    if (act === 'tab') { UI.tab = btn.dataset.tab; render(); return; }
    if (act === 'scope') { UI.scope = btn.dataset.scope; render(); return; }
    if (act === 'back') { go('record'); return; }

    /* ---- الدوري ---- */
    if (act === 'nightPick') { UI.night = btn.dataset.md; render(); return; }

    if (act === 'newMatchday') { newMatchday(); return; }

    if (act === 'addMatch') { addMatch(btn.dataset.md); return; }

    if (act === 'openMatch') { go('match/' + btn.dataset.md + '/' + btn.dataset.m); return; }

    if (act === 'delMatchday') {
      const id = btn.dataset.md;
      if (!confirm('تحذف التلات ده بكل ماتشاته؟')) return;
      S.matchdays = S.matchdays.filter((x) => x.id !== id);
      save(); render(); toast('اتحذف');
      return;
    }

    if (act === 'setSide') {
      const md = S.matchdays.find((x) => x.id === btn.dataset.md);
      const m = md && md.matches.find((x) => x.id === btn.dataset.m);
      if (!m) { closeSheet(); return; }
      const side = btn.dataset.side;
      const team = btn.dataset.team;
      if (side === 'home') {
        m.home = team;
        if (m.away === team) m.away = TEAMS.find((t) => t.id !== team).id;
        closeSheet();
        secondTeamSheet(md.id, m.id, team);
      } else {
        if (team === m.home) { toast('الفريقين لازم يكونوا مختلفين'); return; }
        m.away = team;
        m.p = {};
        save(); closeSheet(); UI.mdTeam = m.home; render();
        toast('الماتش جاهز · املأ النتيجة');
      }
      save();
      return;
    }

    /* ---- match editor ---- */
    if (act === 'teamTab') { UI.mdTeam = btn.dataset.team; render(); return; }

    const r = parseHash();
    if (r.name === 'match') {
      const found = findMatch(r.md, r.m);
      if (!found) return;
      const m = found.m;

      if (act === 'step') {
        const pid = btn.dataset.pid;
        const f = btn.dataset.f;
        const d = Number(btn.dataset.d) || 0;
        const st = slot(m, pid);
        st[f] = Math.max(0, (Number(st[f]) || 0) + d);
        if (d > 0) { st.played = true; }
        save(); render(); return;
      }

      if (act === 'tog') {
        const pid = btn.dataset.pid;
        const f = btn.dataset.f;
        const st = slot(m, pid);
        if (f === 'played') { st.played = !st.played; }
        else if (f === 'y') { st.y = st.y ? 0 : 1; }
        else { st[f] = !st[f]; }
        save(); render(); return;
      }

      if (act === 'allPlayed' || act === 'nonePlayed') {
        const team = btn.dataset.team;
        const on = act === 'allPlayed';
        S.players.filter((p) => p.team === team).forEach((p) => {
          const st = slot(m, p.id);
          st.played = on;
          if (!on) st.m60 = false;
        });
        save(); render(); return;
      }

      if (act === 'setWinner') { m.winner = m.winner === btn.dataset.side ? '' : btn.dataset.side; save(); render(); return; }

      if (act === 'finish') { m.done = true; save(); snapshotSquads(); go('record'); toast('النتيجة اتسجلت'); return; }
      if (act === 'unfinish') { m.done = false; save(); render(); toast('الماتش بقى مسودة'); return; }

      if (act === 'delMatch') {
        if (!confirm('تحذف الماتش ده؟')) return;
        const md = found.md;
        md.matches = md.matches.filter((x) => x.id !== m.id);
        save(); go('record'); toast('اتحذف');
        return;
      }
      return;
    }

    /* ---- players ---- */
    if (act === 'openPlayer') { playerSheet(btn.dataset.pid); return; }
    if (act === 'addPlayer') { UI.lastTeam = btn.dataset.team; playerSheet(null); return; }
    if (act === 'posPick') {
      UI.sheetPos = btn.dataset.pos;
      document.querySelectorAll('#f-pos button').forEach((b) => b.classList.toggle('on', b.dataset.pos === btn.dataset.pos));
      return;
    }
    if (act === 'savePlayer') {
      const pid = btn.dataset.pid;
      const name = ($('#f-name').value || '').trim();
      if (!name) { toast('اكتب اسم اللاعب'); return; }
      const team = $('#f-team').value;
      const value = Number($('#f-val').value) || 0;
      if (pid) {
        const p = playerById(pid);
        if (p) { p.name = name; p.team = team; p.value = value; }
      } else {
        S.players.push({ id: uid('p'), name: name, team: team, value: value, pos: '' });
      }
      save(); closeSheet(); render(); toast('اتحفظ');
      return;
    }
    if (act === 'delPlayer') {
      const pid = btn.dataset.pid;
      if (!confirm('تحذف اللاعب؟ نتايجه القديمة هتتشال معاه.')) return;
      S.players = S.players.filter((p) => p.id !== pid);
      S.matchdays.forEach((md) => (md.matches || []).forEach((m) => { if (m.p) delete m.p[pid]; }));
      save(); closeSheet(); render(); toast('اتحذف');
      return;
    }

    /* ---- fantasy ---- */
    if (act === 'squadToggle') {
      if (editLocked()) { toast('التشكيل مقفول لحد ما الماتشات تخلص'); return; }
      const pid = btn.dataset.pid;
      const size = Number(S.settings.squadSize) || 7;
      const budget = Number(S.settings.budget) || 40;
      const ids = squadIds().slice();
      const at = ids.indexOf(pid);
      if (at >= 0) { ids.splice(at, 1); }
      else {
        const p = playerById(pid);
        const cost = ids.reduce((t, id) => { const q = playerById(id); return t + (q ? Number(q.value) || 0 : 0); }, 0);
        if (ids.length >= size) { toast('التشكيلة كاملة'); return; }
        if (p && cost + (Number(p.value) || 0) > budget) { toast('الميزانية مش كفاية'); return; }
        ids.push(pid);
      }
      setSquad(ids); render(); return;
    }
    if (act === 'squadMove') {
      if (editLocked()) { toast('التشكيل مقفول'); return; }
      const ids = squadIds().slice();
      const at = ids.indexOf(btn.dataset.pid);
      const startersN = Number(S.settings.starters) || 5;
      if (at < 0) return;
      if (at < startersN) {
        if (ids.length <= startersN) { toast('مفيش احتياطي تبدل معاه'); return; }
        const target = startersN;
        const tmp = ids[at]; ids[at] = ids[target]; ids[target] = tmp;
      } else {
        const target = startersN - 1;
        if (target < 0) return;
        const tmp = ids[at]; ids[at] = ids[target]; ids[target] = tmp;
      }
      setSquad(ids); render(); return;
    }
    if (act === 'squadRemove') {
      if (editLocked()) { toast('التشكيل مقفول'); return; }
      setSquad(squadIds().filter((id) => id !== btn.dataset.pid)); render(); return;
    }
    if (act === 'squadClear') {
      setSquad([]); render(); toast('التشكيلة اتمسحت'); return;
    }
    if (act === 'selfJoin') {
      const raw = ($('#newname').value || '').trim().replace(/\s+/g, ' ');
      if (raw.length < 3) { toast('اكتب اسمك — ٣ حروف على الأقل'); return; }
      const norm = (x) => String(x || '').replace(/\s+/g, ' ').trim().toLowerCase();
      const taken = managers().find((m) => norm(m.name) === norm(raw));
      if (taken) { toast('الاسم ده موجود — لو هو انت، اكتب كودك تحت وادخل'); return; }

      const codeRaw = ($('#newcode').value || '').trim().toUpperCase().replace(/\s+/g, '');
      if (codeRaw.length < 4) { toast('اكتب كود ٤ حروف أو أرقام على الأقل'); return; }
      if (!/^[A-Z0-9-]{4,12}$/.test(codeRaw)) { toast('الكود بحروف وأرقام إنجليزي بس (وممكن شرطة)'); return; }
      if (managers().some((m) => String(m.code || '').toUpperCase() === codeRaw)) { toast('الكود ده مستخدم — اختار غيره'); return; }

      const m = { id: uid('mgr'), name: raw, code: codeRaw, squad: [], created: isoToday(), self: true };
      managers().push(m);
      saveManager(m);
      setSession(m.id);
      render();
      toast('أهلاً ' + raw + ' — كودك ' + m.code + ' (احتفظ بيه)');
      return;
    }
    if (act === 'enterCode') {
      const v = ($('#code').value || '').trim().toUpperCase();
      const m = managers().find((x) => String(x.code).toUpperCase() === v);
      if (!m) { toast('الكود غلط'); return; }
      if (!m.joined) { m.joined = true; saveManager(m); }
      setSession(m.id); render(); toast('أهلاً ' + m.name);
      return;
    }
    if (act === 'logout') { setSession(''); render(); return; }
    if (act === 'rotateCode') {
      const m = me();
      if (!m) return;
      if (!confirm('كودك القديم هيبقى مش شغال. هيتعملك كود جديد تحتفظ بيه. تمام؟')) return;
      m.code = makeCode();
      saveManager(m);
      render();
      toast('كودك الجديد: ' + m.code + ' — احتفظ بيه');
      return;
    }
    if (act === 'saveSquad') {
      const t = editTarget();
      if (!t) { toast('ادخل بكودك الأول'); return; }
      const size = Number(S.settings.squadSize) || 7;
      const n = (t.squad || []).length;
      saveManager(t);
      if (SYNC.on) {
        const id = 'mgr:' + t.id;
        clearTimeout(MGR_T[id]);
        MGR_Q[id] = (MGR_Q[id] || Promise.resolve()).then(() => sbPutRow(id, t));
      }
      if (n < size) toast('اتحفظت — بس ناقصك ' + (size - n) + ' لاعب');
      else toast('تشكيلتك اتحفظت');
      render();
      return;
    }
    if (act === 'squadCopy') {
      const ids = squadIds();
      if (!ids.length) { toast('مفيش لاعبين مختارين'); return; }
      const lines = ids.map((id) => playerById(id)).filter(Boolean)
        .map((p) => p.name + ' (' + (p.value || 0) + 'M)');
      const text = 'تشكيلة ' + ((editTarget() || me() || {}).name || '') + '\n' + lines.join('\n') + '\nالإجمالي: ' + squadCost() + ' مليون';
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      toast(ok ? 'التشكيلة اتنسخت' : 'مش قادر أنسخ — اكتبها بإيدك');
      return;
    }

    /* ---- league / admin ---- */
    if (act === 'rebuildNights') {
      if (!confirm('هيتولّد ٤ تلاتاء + نهائي من التواريخ الجديدة، وكل النتايج المسجلة هتتمسح. تمام؟')) return;
      S.matchdays = buildSeasonNights(S.league);
      save(); render(); toast('الليالي اتولدت من جديد');
      return;
    }
    if (act === 'openAdmin') { go('admin'); return; }
    if (act === 'editSquad') { UI.editMgr = btn.dataset.id; go('squads/' + btn.dataset.id); return; }
    if (act === 'squadsBack') { UI.editMgr = ''; go('squads'); return; }
    if (act === 'setPin') {
      const v = ($('#pin').value || '').trim();
      if (!/^[0-9]{4}$/.test(v)) { toast('لازم ٤ أرقام'); return; }
      S.admin.pin = v; setAdminUnlocked(true); save(); render(); toast('الرقم اتحدد — وضع المدير مفتوح');
      return;
    }
    if (act === 'unlockPin') {
      const v = ($('#pin').value || '').trim();
      if (v !== S.admin.pin) { toast('الرقم غلط'); return; }
      setAdminUnlocked(true); save(); render(); toast('وضع المدير مفتوح');
      return;
    }
    if (act === 'adminLock') { setAdminUnlocked(false); render(); toast('اتقفل'); return; }
    if (act === 'addManager') {
      const n = ($('#mname').value || '').trim();
      if (!n) { toast('اكتب اسم اللاعب'); return; }
      const m = { id: uid('mgr'), name: n, code: makeCode(), squad: [], created: isoToday() };
      managers().push(m);
      saveManager(m); render(); toast('الكود اتولد');
      return;
    }
    if (act === 'delManager') {
      if (!confirm('تمسح الكود ده؟')) return;
      S.managers = managers().filter((m) => m.id !== btn.dataset.id);
      sbDelRow('mgr:' + btn.dataset.id);
      save(); render(); return;
    }
    if (act === 'copyCode') { toast(copyText(btn.dataset.code) ? 'الكود اتنسخ' : 'مش قادر أنسخ'); return; }
    if (act === 'genAllCodes') {
      const added = genCodesForRoster(true);
      added.forEach(saveManager); save(); render();
      toast(added.length ? 'اتولّد ' + added.length + ' كود' : 'كل اللاعبين عندهم أكواد');
      return;
    }
    if (act === 'genMissing') {
      const added = genCodesForRoster(false);
      added.forEach(saveManager); save(); render();
      toast(added.length ? 'اتولّد ' + added.length + ' كود' : 'مفيش ناقص');
      return;
    }
    if (act === 'regenCode') {
      const m = managers().find((x) => x.id === btn.dataset.id);
      if (!m) return;
      m.code = makeCode();
      saveManager(m); render(); toast('كود جديد لـ' + m.name);
      return;
    }
    if (act === 'copyAllCodes') {
      const txt = managers().map((m) => m.name + ' — ' + m.code).join('\n');
      if (!txt) { toast('مفيش أكواد'); return; }
      toast(copyText(txt) ? 'كل الأكواد اتنسخت' : 'مش قادر أنسخ');
      return;
    }
    if (act === 'goSquads') { UI.editMgr = ''; go('squads'); return; }
    if (act === 'goRecord') { go('record'); return; }
    if (act === 'goPlayers') { go('players'); return; }
    if (act === 'goSettings') { go('settings'); return; }

    /* ---- settings ---- */
    if (act === 'resetPoints') {
      S.settings = Object.assign({}, DEFAULT_SETTINGS);
      save(); render(); toast('رجعت القيم الافتراضية');
      return;
    }
    if (act === 'closeSeason') { closeSeason(); return; }
    if (act === 'csvPlayers') { exportPlayersCsv(); return; }
    if (act === 'csvMatches') { exportMatchesCsv(); return; }
    if (act === 'backup') { exportBackup(); return; }
    if (act === 'wipe') {
      if (!confirm('هيتشال كل حاجة: الفرق، النتايج، الإعدادات. متأكد؟')) return;
      if (!confirm('آخر تأكيد — مفيش رجوع بعد المسح.')) return;
      S = seedState();
      save(); go('standings'); render(); toast('اتمسح كله');
      return;
    }
  });

  document.addEventListener('click', (e) => {
    const box = e.target.closest('#codesbox');
    if (box && box.select) { if (box.focus) box.focus(); box.select(); }
  });

  document.addEventListener('input', (e) => {
    const inp = e.target.closest('[data-set]');
    if (inp) {
      const k = inp.dataset.set;
      const v = Number(inp.value);
      if (!isNaN(v)) { S.settings[k] = v; save(); }
      return;
    }
    const lg = e.target.closest('[data-league]');
    if (lg) { S.league[lg.dataset.league] = lg.value; save(); return; }
    const ow = e.target.closest('[data-act="squadOwner"]');
    if (ow) { S.fantasy.owner = ow.value; save(); return; }
    const dt = e.target.closest('[data-act="mdDate"]');
    if (dt) {
      const md = S.matchdays.find((x) => x.id === dt.dataset.md);
      if (md) { md.date = dt.value; save(); }
    }
  });

  document.addEventListener('change', (e) => {
    const lg = e.target.closest('[data-league]');
    if (lg) { S.league[lg.dataset.league] = lg.value; save(); return; }
    const ow = e.target.closest('[data-act="squadOwner"]');
    if (ow) { S.fantasy.owner = ow.value; save(); return; }
    const dt = e.target.closest('[data-act="mdDate"]');
    if (dt) { render(); return; }
    const imp = e.target.closest('[data-act="import"]');
    if (imp && imp.files && imp.files[0]) {
      const file = imp.files[0];
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const d = JSON.parse(String(fr.result));
          if (!d || d.v !== 1 || !Array.isArray(d.players)) throw new Error('bad');
          S = d;
          S.settings = Object.assign({}, DEFAULT_SETTINGS, S.settings || {});
          save(); go('standings'); render(); toast('النسخة اتحملت');
        } catch (err) { toast('الملف مش نسخة صالحة'); }
      };
      fr.readAsText(file);
    }
  });

  window.addEventListener('hashchange', render);
}

/* ============ season ============ */

function closeSeason() {
  if (!S.matchdays.length) { toast('مفيش تلاتات تقفلها'); return; }
  if (!confirm('تقفل موسم «' + S.seasonName + '» وتبدأ موسم جديد من الصفر؟')) return;
  const table = teamTable();
  const stats = playerStats(S.matchdays);
  const top = S.players.map((p) => ({ name: p.name, team: teamById(p.team).name, pts: stats[p.id].pts, goals: stats[p.id].goals }))
    .sort((a, b) => b.pts - a.pts).slice(0, 5);
  S.archive.push({
    no: S.seasonNo,
    name: S.seasonName,
    start: S.seasonStart,
    closedAt: new Date().toISOString(),
    matchdays: S.matchdays.length,
    teams: table.map((r) => ({ name: r.team.name, pts: r.pts, played: r.played, w: r.w, d: r.d, l: r.l, gf: r.gf, ga: r.ga })),
    top: top,
    data: S.matchdays
  });
  S.seasonNo = (S.seasonNo || 1) + 1;
  S.seasonName = monthLabel();
  S.seasonStart = isoToday();
  S.matchdays = [];
  save(); render();
  toast('موسم جديد · ' + S.seasonName);
}

/* ============ export ============ */

function csvCell(v) {
  const s = String(v == null ? '' : v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function csvText(rows) {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}
function download(name, text, type) {
  const blob = new Blob(['\ufeff' + text], { type: type || 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

function exportPlayersCsv() {
  const stats = playerStats(S.matchdays);
  const rows = [['اللاعب', 'الفريق', 'السعر', 'ماتشات', 'أهداف', 'أسيست', 'شباك نظيف', 'إنذار', 'طرد', 'النقط']];
  TEAMS.forEach((t) => {
    S.players.filter((p) => p.team === t.id).forEach((p) => {
      const s = stats[p.id];
      rows.push([p.name, t.name, p.value || 0, s.matches, s.goals, s.assists, s.cs, s.yellow, s.red, s.pts]);
    });
  });
  download('eltalat-players-' + isoToday() + '.csv', csvText(rows));
  toast('اتصدّر · اللاعبين');
}

function exportMatchesCsv() {
  const rows = [['التاريخ', 'الفريق', 'اللاعب', 'حضر', 'أهداف', 'أسيست', 'شباك نظيف', 'إنذار', 'طرد', 'نقط الماتش']];
  S.matchdays.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((md) => {
    (md.matches || []).forEach((m) => {
      if (!m.done) return;
      [m.home, m.away].forEach((tid) => {
        const t = teamById(tid);
        S.players.filter((p) => p.team === tid).forEach((p) => {
          const st = (m.p && m.p[p.id]) || {};
          if (!st.played && !st.g && !st.a) return;
          rows.push([
            md.date, t.name, p.name,
            st.played ? 'نعم' : 'لا',
            Number(st.g) || 0, Number(st.a) || 0,
            (st.played && keptCleanSheet(m, tid)) ? 'نعم' : 'لا',
            Number(st.y) || 0, st.r ? 1 : 0,
            matchPoints(m, p)
          ]);
        });
      });
    });
  });
  download('eltalat-results-' + isoToday() + '.csv', csvText(rows));
  toast('اتصدّر · النتايج');
}

function exportBackup() {
  download('eltalat-backup-' + isoToday() + '.json', JSON.stringify(S, null, 2), 'application/json');
  toast('اتعملت نسخة احتياطية');
}

/* ============ boot ============ */

bindClicks();
if (!location.hash) location.hash = '#/standings';
render();
if (!DEMO) bootSync();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    }).catch(() => {});
  });
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'eltalat-updated' && !reloading) {
      reloading = true;
      setTimeout(() => location.reload(), 400);
    }
  });
}
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}
