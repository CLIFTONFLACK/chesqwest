'use strict';
/* ChessRisk UI: screens, board, turns, powers, coach marks. Uses engine.js and data.js. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function h(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- persistence ---------- */
const KEY = 'chessrisk.superpower.v2', KEY_V1 = 'chessrisk.superpower.v1';
const BOARD_VIEW_KEY = 'chesqwest.boardView';
const BOARD_CAM_KEY = 'chesqwest.boardCam';
let P = { name: '', nation: { code: 'US' }, avatar: { t: 'preset', i: 0 }, points: 0, stars: [], series: {}, muted: false }; /* points = the score: coins earned in every game won. It buys nothing. */
function load() {
  try {
    let raw = localStorage.getItem(KEY), old = false;
    if (!raw) { raw = localStorage.getItem(KEY_V1); old = !!raw; }
    const j = JSON.parse(raw || 'null');
    if (j && typeof j === 'object') {
      P = Object.assign(P, j);
      P.nation = validNation(P.nation);
      const savedCustom = validNation(P.customNation);
      if (P.nation.code === 'CUSTOM') P.customNation = P.nation;
      else if (savedCustom.code === 'CUSTOM') P.customNation = savedCustom;
      else delete P.customNation;
      if (!Array.isArray(P.stars)) P.stars = [];
      if (!P.series || typeof P.series !== 'object') P.series = {};
      if (old) migrateV1();
      /* Older saves kept bought powers between missions. Now each game starts with its own coins, so the stock becomes score. */
      const stock = POWER_ORDER.filter(k => P.inv?.[k] > 0);
      if (stock.length) stock.forEach(k => { P.points += P.inv[k] * POWERS[k].cost; });
      if (P.inv) { delete P.inv; save(); }
    }
  } catch (e) { /* storage may be blocked */ }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* ignore */ } }
/* Version 1 had 12 missions, as six tiers of two. The first four tiers became confrontations of 7 missions.
   A cleared Part II clears the whole new confrontation. A cleared Part I clears its first 3 missions. The v1 save is left untouched. */
function migrateV1() {
  const o = P.stars || [], stars = new Array(LEVELS.length).fill(0);
  for (let t = 0; t < 4; t++) {
    const a = o[2 * t] || 0, b = o[2 * t + 1] || 0, cnt = b > 0 ? 7 : a > 0 ? 3 : 0;
    for (let k = 0; k < cnt; k++) stars[t * 7 + k] = b > 0 ? b : a;
  }
  P.stars = stars; P.series = {}; P.justUnlocked = null;
  save();
}

/* ---------- countries, flags, avatars ---------- */
const COUNTRIES = [
  { code: 'US', name: 'United States', c: '#5b95ff', rgb: '91,149,255' },
  { code: 'GB', name: 'United Kingdom', c: '#7fd0ff', rgb: '127,208,255' },
  { code: 'FR', name: 'France', c: '#8aa0ff', rgb: '138,160,255' },
  { code: 'DE', name: 'Germany', c: '#f0b429', rgb: '240,180,41' },
  { code: 'CN', name: 'China', c: '#ffd23f', rgb: '255,210,63' },
  { code: 'RU', name: 'Russia', c: '#9ec5ff', rgb: '158,197,255' },
  { code: 'IN', name: 'India', c: '#ff9f43', rgb: '255,159,67' },
  { code: 'JP', name: 'Japan', c: '#f4f1ea', rgb: '244,241,234' },
  { code: 'IL', name: 'Israel', c: '#58b4ff', rgb: '88,180,255' },
  { code: 'IR', name: 'Iran', c: '#45c777', rgb: '69,199,119' }
];
const FLAG_DIRECTIONS = ['horizontal', 'vertical', 'diagonal', 'none'];
const FLAG_EMBLEMS = ['none', 'star', 'circle', 'cross'];
const FLAG_PALETTE = ['#ffffff', '#101825', '#ef4444', '#f97316', '#facc15', '#84cc16',
  '#16a34a', '#0d9488', '#38bdf8', '#2563eb', '#7c3aed', '#db2777'];
const DEFAULT_FLAG = { direction: 'horizontal', colours: ['#2563eb', '#ffffff'], emblem: 'none', emblemColour: '#facc15' };
const isFlagColour = c => typeof c === 'string' && c.length === 7 && /^#[0-9a-f]{6}$/i.test(c);
const escapeHTML = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function validFlag(flag) {
  if (!flag || !FLAG_DIRECTIONS.includes(flag.direction) || !FLAG_EMBLEMS.includes(flag.emblem) ||
      !Array.isArray(flag.colours) || !isFlagColour(flag.emblemColour)) return null;
  const { direction, emblem, emblemColour } = flag;
  const colours = flag.colours.slice(0, direction === 'none' ? 1 : 5);
  if (colours.length < (direction === 'none' ? 1 : 2) || !colours.every(isFlagColour)) return null;
  return { direction, colours, emblem, emblemColour };
}
function validNation(nation) {
  const code = typeof nation === 'string' ? nation : nation?.code;
  if (code === 'CUSTOM') {
    const name = typeof nation.name === 'string' ? nation.name.trim().slice(0, 20) : '';
    const flag = validFlag(nation.flag);
    if (name && flag) return { code, name, flag };
  }
  return { code: (COUNTRIES.find(c => c.code === code) || COUNTRIES[0]).code };
}
const country = () => P.nation.code === 'CUSTOM' ? P.nation : COUNTRIES.find(c => c.code === P.nation.code) || COUNTRIES[0];
function flagAccent(flag) {
  const colours = flag.emblem === 'none' ? flag.colours : [...flag.colours, flag.emblemColour];
  let accent, channels, best = -1;
  for (const c of colours) {
    const rgb = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const min = Math.min(...rgb), max = Math.max(...rgb);
    const saturation = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));
    if (saturation > best) { best = saturation; accent = c; channels = rgb; }
  }
  const [r, g, b] = channels.map(byte => {
    const channel = byte / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  const light = .2126 * r + .7152 * g + .0722 * b;
  return { c: accent, rgb: channels.join(','), ink: light < .21 ? '#fff' : '#0d1620' };
}
/* Test tools are for the owner only. This is a convenience gate in the browser, not security: anyone can type the name. */
const isOwner = () => String(P.name || '').trim().toLowerCase() === 'clifton';
function applyColor() {
  const nation = country(), s = nation.flag ? flagAccent(nation.flag) : nation, r = document.documentElement.style;
  r.setProperty('--me', s.c); r.setProperty('--me-rgb', s.rgb); r.setProperty('--me-ink', s.ink || '#0d1620');
  r.setProperty('--me-label', s.ink === '#fff' ? '#dce7f0' : s.c);
  const flag = 'data:image/svg+xml,' + encodeURIComponent(flagSVG(nation.code));
  r.setProperty('--me-flag', 'url("' + flag + '")');
  window.CQ3D?.setFlag?.(flag);
  STORY?.setup(PSVG, { 1: s.c });
}
function starPath(cx, cy, R, r) { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + q * Math.cos(a)).toFixed(1) + ' ' + (cy + q * Math.sin(a)).toFixed(1); } return d + 'Z'; }
function flagSVG(code, custom = P.nation.flag) {
  const hs = cols => cols.map((c, i) => '<rect y="' + (i * 40 / cols.length) + '" width="60" height="' + (40 / cols.length + .5) + '" fill="' + c + '"/>').join('');
  const vs = cols => cols.map((c, i) => '<rect x="' + (i * 60 / cols.length) + '" width="' + (60 / cols.length + .5) + '" height="40" fill="' + c + '"/>').join('');
  let b = '';
  if (code === 'CUSTOM') {
    const flag = validFlag(custom);
    if (!flag) return flagSVG(COUNTRIES[0].code);
    const { direction, colours, emblem, emblemColour } = flag;
    if (direction === 'vertical') b = vs(colours);
    else if (direction === 'diagonal') {
      b = colours.map((c, i) => {
        const x = 100 * i / colours.length, end = 100 * (i + 1) / colours.length + .25;
        return '<path d="M' + x + ' 0H' + end + 'L' + (end - 40) + ' 40H' + (x - 40) + 'Z" fill="' + c + '"/>';
      }).join('');
    } else b = hs(colours);
    if (emblem === 'star') b += '<path d="' + starPath(30, 20, 11, 4.7) + '" fill="' + emblemColour + '"/>';
    else if (emblem === 'circle') b += '<circle cx="30" cy="20" r="9" fill="' + emblemColour + '"/>';
    else if (emblem === 'cross') b += '<path d="M30 9v22M19 20h22" stroke="' + emblemColour + '" stroke-width="5"/>';
  }
  else if (code === 'US') { for (let i = 0; i < 7; i++) b += '<rect y="' + (i * 40 / 7) + '" width="60" height="' + (40 / 7 + .3) + '" fill="' + (i % 2 ? '#fff' : '#b22234') + '"/>'; b += '<rect width="27" height="22" fill="#3c3b6e"/>'; }
  else if (code === 'GB') b = '<rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="7"/><path d="M0 0L60 40M60 0L0 40" stroke="#c8102e" stroke-width="2.5"/><path d="M30 0v40M0 20h60" stroke="#fff" stroke-width="11"/><path d="M30 0v40M0 20h60" stroke="#c8102e" stroke-width="6"/>';
  else if (code === 'FR') b = vs(['#002395', '#fff', '#ed2939']);
  else if (code === 'DE') b = hs(['#000', '#dd0000', '#ffce00']);
  else if (code === 'CN') b = '<rect width="60" height="40" fill="#de2910"/><path d="' + starPath(12, 11, 6.5, 2.6) + '" fill="#ffde00"/>';
  else if (code === 'RU') b = hs(['#fff', '#0039a6', '#d52b1e']);
  else if (code === 'IN') b = hs(['#ff671f', '#fff', '#046a38']) + '<circle cx="30" cy="20" r="5" fill="none" stroke="#06038d" stroke-width="1.6"/>';
  else if (code === 'JP') b = '<rect width="60" height="40" fill="#fff"/><circle cx="30" cy="20" r="11" fill="#bc002d"/>';
  else if (code === 'IL') b = '<rect width="60" height="40" fill="#fff"/><rect y="4" width="60" height="5" fill="#0038b8"/><rect y="31" width="60" height="5" fill="#0038b8"/><path d="M30 12l6 10.4H24zM30 28l-6-10.4h12z" fill="none" stroke="#0038b8" stroke-width="1.6"/>';
  else if (code === 'IR') b = hs(['#239f40', '#fff', '#da0000']);
  return '<svg class="flag" xmlns="http://www.w3.org/2000/svg" width="60" height="40" viewBox="0 0 60 40" preserveAspectRatio="none">' + b + '</svg>';
}
const SKIN = ['#f1c9a5', '#d9a273', '#a8714a', '#6f4630', '#f7d9c4', '#c58c5f', '#8a5a3a', '#e8b98f'];
const AVATARS = [
  { bg: '#2b4a6b', hat: 'cap', hc: '#1f6f4a' }, { bg: '#5a3b5f', hat: 'beret', hc: '#b22234' },
  { bg: '#3d5a3a', hat: 'helmet', hc: '#6b7a4a' }, { bg: '#6b4b2a', hat: 'hair', hc: '#2a1a10' },
  { bg: '#2a5560', hat: 'long', hc: '#3a2314' }, { bg: '#4a4a6b', hat: 'peak', hc: '#14213d' },
  { bg: '#6b2a3a', hat: 'turban', hc: '#e0b84a' }, { bg: '#3b4652', hat: 'bald', hc: '#000' }
];
function avatarSVG(k) {
  const a = AVATARS[k % AVATARS.length], sk = SKIN[k % SKIN.length];
  let back = '', hat = '';
  if (a.hat === 'long') back = '<rect x="19" y="24" width="6" height="24" rx="3" fill="' + a.hc + '"/><rect x="39" y="24" width="6" height="24" rx="3" fill="' + a.hc + '"/>';
  if (a.hat === 'cap') hat = '<path d="M20 27c0-11 7-15 12-15s12 4 12 15z" fill="' + a.hc + '"/><rect x="18" y="25" width="30" height="3.5" rx="1.7" fill="' + a.hc + '"/>';
  if (a.hat === 'beret') hat = '<ellipse cx="33" cy="19" rx="14" ry="6.5" fill="' + a.hc + '" transform="rotate(-8 33 19)"/>';
  if (a.hat === 'helmet') hat = '<path d="M19 30c0-14 6-18 13-18s13 4 13 18z" fill="' + a.hc + '"/><rect x="18" y="27" width="28" height="3" fill="rgba(0,0,0,.35)"/>';
  if (a.hat === 'hair' || a.hat === 'long') hat = '<path d="M20 29c-1-13 6-17 12-17s13 4 12 17c-3-5-7-7-12-7s-9 2-12 7z" fill="' + a.hc + '"/>';
  if (a.hat === 'peak') hat = '<path d="M20 25c0-9 6-13 12-13s12 4 12 13z" fill="' + a.hc + '"/><rect x="18" y="23" width="28" height="4.5" rx="2" fill="#0b1018"/><circle cx="32" cy="18" r="2.4" fill="#f0b429"/>';
  if (a.hat === 'turban') hat = '<ellipse cx="32" cy="19" rx="13.5" ry="9" fill="' + a.hc + '"/><path d="M20 20c8 4 16 4 24 0" stroke="rgba(0,0,0,.25)" stroke-width="1.5" fill="none"/>';
  return '<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="' + a.bg + '"/>' + back + '<path d="M6 66c2-15 15-19 26-19s24 4 26 19z" fill="#2c3e50"/><path d="M26 47l6 7 6-7z" fill="#e8eff5"/><rect x="28" y="38" width="8" height="10" fill="' + sk + '"/><ellipse cx="32" cy="29" rx="11" ry="13" fill="' + sk + '"/><circle cx="27.5" cy="30" r="1.4" fill="#1b1b1b"/><circle cx="36.5" cy="30" r="1.4" fill="#1b1b1b"/><path d="M28.5 36q3.5 2.2 7 0" stroke="#7a3b2e" stroke-width="1.3" fill="none" stroke-linecap="round"/>' + hat + '</svg>';
}
const avatarHTML = () => P.avatar && P.avatar.t === 'img' ? '<img alt="" src="' + P.avatar.d + '">' : avatarSVG((P.avatar && P.avatar.i) || 0);

/* ---------- icons and pieces ---------- */
const IC = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  hint: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  star: '<path d="M12 2l3 6.5 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21l1.5-7L2 9.3l7-.8z"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.6c0-1.2 1.1-1.8 2.5-1.8s2.5.6 2.5 1.8-1.1 1.6-2.5 2-2.5.8-2.5 2 1.1 1.8 2.5 1.8 2.5-.6 2.5-1.8"/>',
  plus: '<circle cx="10" cy="8" r="3.5"/><path d="M5 21l2-7h6l2 7z"/><path d="M19 3v6M16 6h6"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/>',
  up: '<path d="M6 13l6-6 6 6M6 20l6-6 6 6"/>',
  bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
  flag: '<path d="M6 3v18"/><path d="M6 4h12l-3 4 3 4H6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  armory: '<path d="M3 8l9-5 9 5v2H3z"/><path d="M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18"/>',
  claim: '<path d="M4 20V4h9l-1 3h8l-2.5 5L20 17h-9l.5-3H4"/>',
  city: '<path d="M4 21V9h5v12M9 21V5h6v16M15 21v-9h5v9M3 21h18"/>',
  dom: '<path d="M3 20h18"/><path d="M5 20V10l7-6 7 6v10"/><path d="M12 20v-6"/>',
  regions: '<path d="M3 5h18v4H3zM3 11h18v4H3zM3 17h18v3H3z"/>',
  mount: '<path d="M2 20l7-13 4 7 3-4 6 10z"/>',
  sea: '<path d="M2 9q3-3 6 0t6 0 6 0M2 15q3-3 6 0t6 0 6 0"/>',
  port: '<circle cx="12" cy="5" r="2.5"/><path d="M12 8v13M8 12h8M5 16q2 5 7 5t7-5"/>',
  cloud: '<path d="M6 17a4 4 0 0 1 1-8 5.5 5.5 0 0 1 10.5-1A4.5 4.5 0 0 1 18 17z"/>',
  tower: '<path d="M10 21V12h4v9M8 21h8M12 12V7"/><path d="M7 8a7 7 0 0 1 10 0"/>',
  ice: '<path d="M12 2v20M4 7l16 10M20 7L4 17"/>'
};
const ic = (n, cls) => '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (IC[n] || '') + '</svg>';

const PSVG = {
  p: '<circle cx="50" cy="29" r="13"/><path d="M38 46h24l5 24H33z"/><rect x="26" y="72" width="48" height="12" rx="4"/>',
  r: '<path d="M27 17h12v9h8v-9h6v9h8v-9h12v24l-8 6v22l9 7v10H26V76l9-7V47l-8-6z"/>',
  b: '<path d="M50 12c13 9 22 23 16 37-2 5-7 8-9 15H43c-2-7-7-10-9-15-6-14 3-28 16-37z"/><rect x="30" y="66" width="40" height="8" rx="3"/><rect x="26" y="76" width="48" height="10" rx="3"/><path d="M43 32l13 13" style="stroke:var(--cut)" stroke-width="5" stroke-linecap="round" fill="none"/>',
  n: '<path d="M26 86V74c0-14 8-20 15-31-6 0-10-5-9-11l12-9 4-12 8 11c14 4 23 17 22 34l-2 20z"/><circle cx="50" cy="35" r="3.6" style="fill:var(--cut)"/>',
  q: '<path d="M22 38l12 20 4-26 6 26 6-30 6 30 4-26 12 26-6 36H28z"/><circle cx="22" cy="33" r="5"/><circle cx="38" cy="27" r="5"/><circle cx="50" cy="22" r="5"/><circle cx="62" cy="27" r="5"/><circle cx="78" cy="33" r="5"/><rect x="26" y="76" width="48" height="10" rx="3"/>',
  k: '<rect x="45" y="9" width="10" height="26" rx="2"/><rect x="37" y="17" width="26" height="9" rx="2"/><path d="M31 42c4-6 12-8 19-8s15 2 19 8c4 7 3 19-3 30H34c-6-11-7-23-3-30z"/><rect x="27" y="74" width="46" height="12" rx="4"/>',
  a: '<g transform="rotate(-28 50 46)"><rect x="16" y="35" width="54" height="21" rx="10"/><rect x="62" y="31" width="13" height="29" rx="4"/></g><circle cx="42" cy="68" r="16"/><circle cx="42" cy="68" r="5.5" style="fill:var(--cut)"/>',
  f: '<path d="M12 54h76l-12 22H26z"/><rect x="46" y="20" width="6" height="34"/><path d="M52 22l26 26H52z"/><path d="M14 86q9-6 18 0t18 0 18 0 18 0" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round"/>',
  j: '<path d="M50 8l7 30 36 24v10L57 56l-3 22 12 9v6L50 90l-16 5v-6l12-9-3-22L7 72V62l36-24z"/>',
  g: '<path d="M10 40h80l-8 34H18z"/><rect x="18" y="26" width="64" height="14" rx="3"/><path d="M24 40v34M76 40v34" style="stroke:var(--cut)" stroke-width="5" fill="none"/><path d="M14 86q9-6 18 0t18 0 18 0 18 0" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round"/>'
};
const CLOUD_SVG = '<svg viewBox="0 0 100 100"><path d="M26 70a16 16 0 0 1 2-32 22 22 0 0 1 42-4 18 18 0 0 1 4 36z" fill="#fff" opacity=".82"/></svg>';
const TOWER_SVG = '<svg viewBox="0 0 100 100"><path d="M42 84V46h16v38zM34 84h32M50 46V30" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M30 32a28 28 0 0 1 40 0M38 40a16 16 0 0 1 24 0" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg>';
const PORT_SVG = '<svg viewBox="0 0 100 100"><circle cx="50" cy="26" r="9" fill="none" stroke="currentColor" stroke-width="6"/><path d="M50 35v46M32 46h36M20 62q4 22 30 22t30-22" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg>';
const pieceSVG = k => '<svg viewBox="0 0 100 100" fill="currentColor">' + (PSVG[k] || '') + '</svg>';
const WALL_SVG = '<svg viewBox="0 0 100 100"><rect x="8" y="22" width="84" height="58" rx="4" fill="#6b6f78"/><path d="M8 40h84M8 60h84M30 22v18M60 22v18M45 40v20M75 40v20M30 60v20M60 60v20" stroke="#3d4048" stroke-width="4" fill="none"/></svg>';
const MTN_SVG = '<svg viewBox="0 0 100 100"><path d="M6 82L38 24l14 26 12-18 30 50z" fill="var(--mt)"/><path d="M38 24l-9 17 9-4 6 7z" fill="#fff" opacity=".85"/><path d="M64 32l-8 14 8-3 6 6z" fill="#fff" opacity=".7"/></svg>';
const CITY_SVG = '<svg viewBox="0 0 100 100"><path d="M14 82V46h16V32h16V20h16v12h16v14h16v36z" fill="currentColor" opacity=".92"/><rect x="24" y="56" width="7" height="9" fill="var(--sqbg)"/><rect x="46" y="44" width="7" height="9" fill="var(--sqbg)"/><rect x="46" y="62" width="7" height="9" fill="var(--sqbg)"/><rect x="70" y="56" width="7" height="9" fill="var(--sqbg)"/></svg>';

/* ---------- audio ---------- */
/* music.js plays the soundtrack. If it fails to load, the game runs on with silent stand-ins. */
if (typeof MUSIC === 'undefined') window.MUSIC = { play() {}, ensureBattle() {}, sync() {}, mood() {}, locked: () => false, muted: null };
/* The same for the motion table and the mission stories: without them the pieces slide and the map stands still. */
if (typeof MOTION === 'undefined') window.MOTION = null;
if (typeof STORY === 'undefined') window.STORY = null;
let AC = null, BUS = null, NBUF = null;
/* master bus: gentle compressor into a short echo tail for a big, cinematic feel */
function bus() {
  if (BUS) return BUS;
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
  const dry = AC.createGain(); dry.gain.value = .9;
  const dl = AC.createDelay(.5); dl.delayTime.value = .13;
  const fb = AC.createGain(); fb.gain.value = .3;
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
  const wet = AC.createGain(); wet.gain.value = .22;
  dry.connect(comp); dry.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(comp);
  comp.connect(AC.destination);
  const len = AC.sampleRate, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  NBUF = buf; BUS = dry; return BUS;
}
/* pitch sweep with optional detuned twin: the "power" core */
function sweep(f0, f1, d, type, v, t0, det) {
  const n = AC.currentTime + (t0 || 0);
  [0, det || 0].forEach((cents, k) => {
    if (k && !det) return;
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.detune.value = cents;
    o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + d);
    g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime((v || .08) / (det ? 1.6 : 1), n + .012); g.gain.exponentialRampToValueAtTime(.0001, n + d);
    o.connect(g); g.connect(bus()); o.start(n); o.stop(n + d + .03);
  });
}
/* filtered noise burst: whoosh, impact, crackle */
function noise(d, fa, fb, v, t0, kind, q) {
  const n = AC.currentTime + (t0 || 0); bus();
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NBUF; f.type = kind || 'bandpass'; f.Q.value = q || 1;
  f.frequency.setValueAtTime(fa, n); f.frequency.exponentialRampToValueAtTime(Math.max(40, fb), n + d);
  g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v || .1, n + .01); g.gain.exponentialRampToValueAtTime(.0001, n + d);
  s.connect(f); f.connect(g); g.connect(bus()); s.start(n); s.stop(n + d + .03);
}
const SFX = {
  /* soft heavy step: low thump plus a little air */
  move: () => { sweep(180, 70, .16, 'sine', .12); noise(.08, 900, 300, .04, 0, 'bandpass', .8); },
  /* hit: sub boom, crack, rumble */
  cap: () => { sweep(140, 38, .5, 'sine', .22); noise(.22, 3200, 300, .16, 0, 'bandpass', .7); noise(.45, 500, 80, .1, .02, 'lowpass', .5); sweep(300, 90, .18, 'sawtooth', .05, 0, 12); },
  /* shimmer: rising glassy chime with a tail */
  coin: () => { [1175, 1568, 2349].forEach((f, i) => sweep(f * .98, f, .5, 'sine', .035, i * .06)); noise(.25, 7000, 4000, .018, 0, 'highpass', .5); },
  /* heroic rising power chord with a swell */
  win: () => { noise(.7, 300, 3500, .07, 0, 'bandpass', .6); [[196, 0], [294, .0], [392, .0], [494, .14], [587, .14], [784, .28]].forEach(([f, t]) => sweep(f, f, .9, 'sawtooth', .05, t, 9)); sweep(98, 98, 1.1, 'sine', .14, 0); },
  /* sinking minor drop */
  lose: () => { sweep(330, 55, 1.2, 'sawtooth', .08, 0, 14); sweep(110, 36, 1.3, 'sine', .16, .1); noise(.9, 900, 70, .06, 0, 'lowpass'); },
  /* airstrike / beam: charge-up zap then impact */
  shot: () => { sweep(2400, 140, .35, 'sawtooth', .06, 0, 10); noise(.3, 6000, 500, .09); sweep(110, 32, .55, 'sine', .2, .22); noise(.4, 700, 70, .1, .22, 'lowpass'); },
  /* quiet tick, not a beep */
  ui: () => { noise(.045, 2600, 1500, .05, 0, 'bandpass', 2); sweep(300, 220, .06, 'sine', .035); },
  /* short triumphant sting for coins earned */
  coinfan: () => {
    [[523, 0], [659, .09], [784, .18], [1047, .27]].forEach(([f, t]) => { sweep(f, f * 1.005, .26, 'sawtooth', .04, t, 10); });
    sweep(1047, 1047, .7, 'sawtooth', .035, .36, 10); sweep(131, 70, .5, 'sine', .16, .0);
    [2093, 2637, 3136].forEach((f, i) => sweep(f, f, .4, 'sine', .026, .4 + i * .07));
  },
  /* screen wipe */
  whoosh: () => { noise(.5, 300, 4200, .09, 0, 'bandpass', .8); sweep(120, 360, .45, 'sine', .06); },
  /* level cleared: timpani rolls, brass-style rising triad, held chord, sparkle */
  fanfare: () => {
    [0, .16, .32].forEach(t => sweep(95, 45, .4, 'sine', .22, t));
    [[392, 0], [523, .18], [659, .36], [784, .54]].forEach(([f, t]) => { sweep(f, f * 1.01, .3, 'sawtooth', .05, t, 12); sweep(f / 2, f / 2, .3, 'square', .02, t); });
    [[523, 0], [659, 0], [784, 0], [1047, 0]].forEach(([f]) => sweep(f, f, 1.6, 'sawtooth', .045, .78, 10));
    sweep(65, 65, 1.6, 'sine', .2, .78); sweep(130, 45, .9, 'sine', .22, .78); noise(.9, 5000, 1200, .1, .78, 'bandpass', .7);
    [2093, 2637, 3136, 4186].forEach((f, i) => sweep(f, f, .55, 'sine', .028, 1.0 + i * .09));
  },
  /* power-up: swelling energy riser into a flare */
  power: () => { sweep(180, 900, .38, 'sawtooth', .05, 0, 10); noise(.38, 400, 5000, .07, 0, 'bandpass', 1.2); sweep(900, 1800, .35, 'sine', .06, .34); sweep(90, 45, .5, 'sine', .14, .34); }
};
function sfx(k) {
  if (P.muted) return;
  try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); SFX[k](); } catch (e) { /* audio blocked */ }
}

/* ---------- screens and modal ---------- */
let S = null;               // current battle
function show(id) {
  $$('.screen').forEach(s => { const off = s.id !== id; s.classList.toggle('hidden', off); s.inert = off; s.setAttribute('aria-hidden', off ? 'true' : 'false'); if (!off) { s.classList.remove('enter'); void s.offsetWidth; s.classList.add('enter'); } });
  if (id !== 'scr-game') { hideCoach(); if (capEl) { capEl.remove(); capEl = null; } }
  if (id === 'scr-title') MUSIC.play('title'); else if (id === 'scr-map') { MUSIC.play('map'); STORY?.wake(); }
}
let modalKind = '';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let stopCounts = null;
function stopModalMotion() {
  stopCounts?.();
  stopCounts = null;
  $('.result-sparks', $('#modal'))?.remove();
}
if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', e => { if (e.matches) stopModalMotion(); });

function countValue(value, from = 0, prefix = '') {
  const digits = prefix.length + Math.max(String(from).length, String(value).length);
  return '<span class="motion-count" style="min-width:' + digits + 'ch" data-from="' + from + '" data-prefix="' + prefix + '">' +
    '<span class="count-value">' + prefix + value + '</span></span>';
}

const countBriefNumbers = text => text.replace(/(^|\s)([1-9]\d*)(?=[.,;!?:]?(?:\s|$))/g,
  (_, space, value) => space + countValue(value));

function startModalCounts(delay, stagger) {
  if (reducedMotion.matches) return;
  const counts = $$('.motion-count', $('#modal-body')).flatMap((el, i) => {
    const value = $('.count-value', el), from = +el.dataset.from, prefix = el.dataset.prefix;
    const to = Number(value.textContent.slice(prefix.length));
    if (from === to) return [];
    const display = h('span', 'count-display');
    display.setAttribute('aria-hidden', 'true');
    display.textContent = prefix + from;
    el.appendChild(display);
    return [{ display, from, to, prefix, delay: delay + i * stagger }];
  });
  if (!counts.length) return;
  const start = performance.now();
  let frame = requestAnimationFrame(tick);
  stopCounts = () => {
    cancelAnimationFrame(frame);
    counts.forEach(({ display }) => display.remove());
    stopCounts = null;
  };
  function tick(now) {
    let active = false;
    for (const { display, from, to, prefix, delay } of counts) {
      if (!display.parentNode) continue;
      const progress = Math.max(0, (now - start - delay) / 680);
      if (progress >= 1) { display.remove(); continue; }
      active = true;
      const text = prefix + Math.round(from + (to - from) * (1 - (1 - progress) ** 3));
      if (display.textContent !== text) display.textContent = text;
    }
    if (active) frame = requestAnimationFrame(tick);
    else stopCounts = null;
  }
}

function openModal(html, kind) {
  stopModalMotion();
  $('#modal-body').innerHTML = html; $('#modal').classList.remove('hidden'); modalKind = kind || ''; $('#modal-body').dataset.kind = modalKind;
  const sheet = $('#modal-body');
  sheet.removeAttribute('aria-labelledby');
  const focusedSheet = kind === 'evolve' || !!S?.paused || $('#scr-title').inert && !$('#scr-title').classList.contains('hidden');
  if (focusedSheet) {
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    const title = $('h2', sheet);
    if (title) sheet.setAttribute('aria-label', title.textContent);
    $('button:not(:disabled)', sheet)?.focus();
  } else {
    sheet.removeAttribute('role');
    sheet.removeAttribute('aria-modal');
    sheet.removeAttribute('aria-label');
  }
  $('#modal-body').scrollTop = 0;
}
let homeOpener = '#btn-settings'; /* the title button that gets the focus back when its sheet closes */
function closeModal() {
  stopModalMotion();
  $('#modal').classList.add('hidden'); $('#modal-body').innerHTML = ''; modalKind = '';
  if (S?.paused && history.state?.cqPause) history.back();
  const home = $('#scr-title');
  if (!home.classList.contains('hidden') && home.inert) {
    home.inert = false;
    $(homeOpener).focus();
  }
}
function toast(msg, cls) {
  const t = h('div', 'toast ' + (cls || ''), msg);
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2300);
  setTimeout(() => t.remove(), 2700);
}

/* Caption card over the board. opts.ok = text of an OK button (waits for a click); otherwise it fades by itself. */
let capEl = null;
/* Level 1 waits for an OK click; later levels show the caption for 2 seconds. */
function capOpts(o) { if (S && S.li === 0) o.ok = 'OK'; else o.ms = 2000; return o; }
function caption(title, sub, opts) {
  opts = opts || {};
  if (capEl) { capEl.remove(); capEl = null; }
  const host = $('#boardwrap') || document.body;
  const r = host.getBoundingClientRect();
  const el = h('div', 'caption ' + (opts.cls || '') + (opts.ok ? ' wait' : ''));
  el.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
  el.setAttribute('role', opts.ok ? 'alertdialog' : 'status');
  el.innerHTML = '<div class="capcard"><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + (opts.ok ? '<button class="btn" type="button">' + opts.ok + '</button>' : '') + '</div>';
  document.body.appendChild(el); capEl = el;
  let done = false;
  const close = () => {
    if (done) return; done = true;
    el.classList.add('out');
    setTimeout(() => { el.remove(); if (capEl === el) capEl = null; }, 220);
    if (opts.then) opts.then();
  };
  if (opts.ok) { const b = el.querySelector('button'); b.addEventListener('click', close); b.focus(); }
  else setTimeout(close, opts.ms || 1100);
  return close;
}

/* Full-screen wipe between stages. cb runs while the screen is covered. */
/* What the soundtrack needs to know to choose its part: the mission that starts or runs, and on the map the theatre you have reached. */
let songL = null;
function songInfo() {
  if (!$('#scr-map').classList.contains('hidden')) {
    const next = LEVELS.find((_, i) => !(P.stars[i] > 0)) || LEVELS[LEVELS.length - 1];
    return { n: next.n, domain: ACTS[next.act - 1].domain };
  }
  const L = songL || LEVELS[0], sr = S && !S.pvp && P.series[S.li];
  return { n: L.n || 0, boss: L.slot === 7 || L.n === 100, clear: !!S && (S.pvp || L.bo !== 3 || (sr ? sr.w : 0) >= 1), domain: L.act ? ACTS[L.act - 1].domain : 'land' };
}
/* The feel of the battle, from what the player can see. A King that only a hidden enemy threatens does not change the music. */
function battleMood() {
  const { st, L } = S;
  const threat = [1, 2, 4, 5].filter(foeOf).some(s => genAll(st, s).some(m => m.k > 0 && st.B[m.t] === me() * 10 + 6 && !(L.fog && !visible(m.f))));
  if (threat || (L.maxRounds && !L.survive && L.maxRounds - S.round < 3)) return 'peril';
  const foes = Array.from(st.B).filter(v => v && foeOf(sideOf(v))).length;
  if (!L.fog && foes <= Math.max(1, S.foes0 * .4)) return 'final';
  return S.taken ? 'fight' : 'battle';
}
function curtain(eyebrow, title, cb, opts) {
  opts = opts || {};
  const el = h('div', 'curtain' + (opts.cls ? ' ' + opts.cls : ''));
  el.innerHTML = '<div class="ctin"><div class="eyebrow">' + eyebrow + '</div><h2>' + title + '</h2><div class="ld-bar"><b style="animation-duration:' + (420 + (opts.hold || 650)) + 'ms"></b></div></div>';
  document.body.appendChild(el); sfx('whoosh');
  if (opts.L) songL = opts.L;
  if (opts.music) MUSIC.play(opts.music);
  setTimeout(() => { try { cb && cb(); } finally { setTimeout(() => el.classList.add('out'), opts.hold || 650); setTimeout(() => el.remove(), (opts.hold || 650) + 450); } }, 420);
}
/* Short loading screen between screens: spinning ring around a pawn, a progress bar and a tip. */
const TIPS = ['Pawns strike diagonally.', 'Claim land to earn more coins.', 'Cities pay income every turn.', 'Spend coins in the Armory.', 'Protect your King.', 'An amber ! marks a piece under threat.'];
let tipN = 0;
function loader(cb, ms) {
  if (document.querySelector('.loader')) return;
  ms = ms || 750;
  const el = h('div', 'loader');
  el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'Loading');
  el.innerHTML = '<div class="ld-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="ld-track"/><circle cx="50" cy="50" r="44" class="ld-arc"/></svg><span class="ld-pawn">' + pieceSVG('p') + '</span></div>' +
    '<div class="ld-txt">Loading<i>.</i><i>.</i><i>.</i></div><div class="ld-bar"><b style="animation-duration:' + ms + 'ms"></b></div><p class="ld-tip">' + TIPS[tipN++ % TIPS.length] + '</p>';
  document.body.appendChild(el); sfx('whoosh');
  setTimeout(() => { try { cb && cb(); } finally { setTimeout(() => el.classList.add('out'), 120); setTimeout(() => el.remove(), 480); } }, ms);
}
function resultSparks(big) {
  if (reducedMotion.matches) return;
  const layer = h('div', 'result-sparks');
  layer.setAttribute('aria-hidden', 'true');
  const flagColours = [...flagSVG(country().code).matchAll(/(?:fill|stroke)="(#[\da-f]{3,8})"/gi)].map(m => m[1]);
  const colours = [...new Set(['var(--me)', ...flagColours])];
  for (let i = 0; i < (big ? 60 : 36); i++) {
    const spark = h('i'), side = i % 2 ? 1 : -1;
    spark.style.setProperty('--x', side === 1 ? '8%' : '92%');
    spark.style.setProperty('--y', (28 + Math.random() * 34) + '%');
    spark.style.setProperty('--dx', (side * (8 + Math.random() * 39)) + 'vw');
    spark.style.setProperty('--rise', (-10 - Math.random() * 23) + 'vh');
    spark.style.setProperty('--fall', (9 + Math.random() * 29) + 'vh');
    spark.style.setProperty('--spin', (side * (90 + Math.random() * 420)) + 'deg');
    spark.style.setProperty('--d', ((big && i >= 36 ? .42 : 0) + Math.random() * .24) + 's');
    spark.style.setProperty('--c', colours[i % colours.length]);
    layer.appendChild(spark);
  }
  layer.addEventListener('animationend', e => { if (e.target === layer) layer.remove(); });
  $('#modal').appendChild(layer);
}

/* ---------- mini board and news icons ---------- */
function miniBoard(L) {
  let s = '<div class="mini th-' + L.theme + '" style="grid-template-columns:repeat(' + L.W + ',1fr);aspect-ratio:' + L.W + '/' + L.H + '">';
  for (let r = 0; r < L.H; r++) for (let c = 0; c < L.W; c++) {
    const ch = L.map[r][c], pc = L.pcs[r][c];
    let cls = 'm ' + ((r + c) % 2 ? 'dk' : 'lt') + (ch === '~' ? ' sea' : (ch === '^' || ch === '#') ? ' mt' : ch === 'C' ? ' ct' : ch === 'P' ? ' pt' : ch === 'T' ? ' tw' : ch === 'c' ? ' cl' : (ch >= '1' && ch <= '9') ? ' ice' : '');
    let dot = '';
    const p4 = L.pcs4 ? L.pcs4[r][c] : '.', p5 = L.pcs5 ? L.pcs5[r][c] : '.';
    if (pc !== '.') dot = '<i class="' + (pc === 'm' ? 'n' : pc === pc.toUpperCase() ? 'a' : 'b') + '"></i>';
    else if (p4 !== '.') dot = '<i class="' + (L.teams && L.teams[4] === 1 ? 't' : 'c') + '"></i>';
    else if (p5 !== '.') dot = '<i class="d"></i>';
    s += '<span class="' + cls + '">' + dot + '</span>';
  }
  return s + '</div>';
}
function newsIcon(k) {
  if (PSVG[k]) return '<span class="ni tok">' + pieceSVG(k) + '</span>';
  return '<span class="ni">' + ic(k === 'claim' ? 'claim' : k) + '</span>';
}

/* ---------- title and war table ---------- */
function hasCampaignProgress() {
  return P.stars.some(stars => stars > 0) || P.points > 0 || Object.keys(P.series).length > 0;
}

function renderTitle() {
  const cleared = P.stars.filter(s => s > 0).length;
  const mission = LEVELS.find(L => !(P.stars[L.n - 1] > 0));
  const started = hasCampaignProgress();
  $('#btn-play').textContent = started ? (mission ? 'Continue: Mission ' + mission.n : 'Mission map') : 'Play';
  const progress = $('#home-progress');
  progress.classList.toggle('hidden', !started);
  progress.textContent = '★ ' + P.stars.reduce((total, stars) => total + (stars || 0), 0) + ' · ' + cleared + '/' + LEVELS.length + ' cleared';
  const silent = P.muted && P.musicMuted;
  $('#snd-label').textContent = silent ? 'Sound off' : 'Sound on';
  $('#snd-ic').innerHTML = ic(silent ? 'mute' : 'sound');
  $('#btn-sound').setAttribute('aria-pressed', String(!silent));
}
function renderNationCard() {
  const { code, name } = country();
  $('#nation-name').innerHTML = '<span class="lg">' + escapeHTML(name) + '</span>' +
    (code === 'CUSTOM' ? '' : '<span class="sh">' + escapeHTML({ US: 'USA', GB: 'UK' }[code] || name) + '</span>');
  $('#nation-who').textContent = P.name ? P.name + ' \u00b7 Military Architect' : 'Military Architect';
  $('#nation-flag').innerHTML = flagSVG(code);
  $('#nation-av').innerHTML = avatarHTML();
}
function renderMap() {
  const cleared = P.stars.filter(s => s > 0).length;
  renderNationCard();
  $('#rank-name').textContent = RANKS[Math.min(Math.floor(cleared / 14), 6)];
  $('#map-pts').textContent = P.points;
  $('#rank-bar').innerHTML = LEVELS.map((_, i) => '<i class="' + (P.stars[i] > 0 ? 'on' : '') + '"></i>').join('');
  const box = $('#map-list'); box.innerHTML = ''; box.className = 'maplist route';
  /* The journey runs bottom to top, like a level map on a phone: mission 1 is at the foot, the finale at the top.
     Each confrontation is a "theatre": a painted backdrop band, a banner, and seven badges on a winding supply route. */
  const SLOT_X = [50, 22, 72, 28, 74, 26, 52]; /* sideways position of each of the 7 badges, in percent */
  const ROW = 126, TOP = 120, FOOT = 100; /* pixels: row spacing, banner height, space under the first badge */
  const firstOpen = LEVELS.findIndex((_, i) => !(P.stars[i] > 0)); /* the mission the player should play next */
  const here = firstOpen; /* -1 once every mission is cleared: no marker, no pulse */
  const theatres = [], films = []; /* films = what story.js draws in each theatre */
  ACTS.forEach(A => {
    const inAct = LEVELS.filter(x => x.act === A.n);
    const sec = h('section', 'theatre ' + A.domain + (A.playable ? '' : ' soon')); sec.setAttribute('aria-label', 'Theatre ' + A.n + ': ' + A.name);
    sec.style.setProperty('--art', 'url(img/map/act' + String(A.n).padStart(2, '0') + '.webp)');
    if (!inAct.length) {
      sec.innerHTML = '<div class="thead"><small>Theatre ' + A.n + '</small><b>' + A.name + '</b><span>' + A.blurb + '</span><em>Coming soon</em></div>';
      theatres.push(sec); return;
    }
    const won = inAct.filter(x => P.stars[x.n - 1] > 0).length, height = TOP + FOOT + (inAct.length - 1) * ROW + 70;
    sec.style.height = height + 'px';
    const pts = inAct.map((L, k) => ({ x: SLOT_X[k % SLOT_X.length], y: height - FOOT - k * ROW }));
    let svg = '<svg class="lane" viewBox="0 0 100 ' + height + '" preserveAspectRatio="none" aria-hidden="true">';
    for (let k = 0; k + 1 < pts.length; k++) {
      const a = pts[k], b = pts[k + 1], my = (a.y + b.y) / 2, cleared = P.stars[inAct[k].n - 1] > 0;
      svg += '<path class="' + (cleared ? 'done' : '') + '" d="M' + a.x + ' ' + a.y + ' C' + a.x + ' ' + my + ' ' + b.x + ' ' + my + ' ' + b.x + ' ' + b.y + '"/>';
    }
    sec.innerHTML = '<div class="thead"><small>Theatre ' + A.n + ' &middot; ' + ({ land: 'Land', sea: 'Sea', air: 'Air', mixed: 'Combined arms' }[A.domain] || '') + '</small><b>' + A.name + '</b><span>' + A.blurb + '</span><em>' + won + '/' + inAct.length + '</em></div>' + svg + '</svg>';
    inAct.forEach((L, k) => {
      const i = L.n - 1, open = i === 0 || P.stars[i - 1] > 0, st = P.stars[i] || 0, sr = P.series[i] || { w: 0, l: 0 }, boss = L.slot === 7 || L.n === 100;
      const node = h('button', 'node' + (open ? '' : ' locked') + (st ? ' done' : '') + (i === here && open ? ' next' : '') + (boss ? ' boss' : ''));
      node.disabled = !open; node.dataset.i = i;
      node.style.left = pts[k].x + '%'; node.style.top = pts[k].y + 'px';
      node.setAttribute('aria-label', 'Mission ' + L.n + ': ' + L.name + (boss ? ', boss' : '') + (open ? (st ? ', cleared with ' + st + (st === 1 ? ' star' : ' stars') : ', ready to play') : ', locked') + (open && !st && L.bo === 3 ? ', best of 3: ' + sr.w + ' won, ' + sr.l + ' lost' : ''));
      node.innerHTML = (i === here && open ? '<span class="you">' + avatarHTML() + '</span>' : '') +
        '<span class="badge"><i class="num">' + (open ? L.n : ic('lock')) + '</i></span>' +
        '<span class="cap"><b>' + L.name + '</b><span class="stars">' + [0, 1, 2].map(s => '<i class="' + (s < st ? 'on' : '') + '">&#9733;</i>').join('') + '</span></span>';
      if (P.justUnlocked === i) node.classList.add('unlocked');
      node.onclick = () => { sfx('ui'); openBriefing(i); };
      sec.appendChild(node);
    });
    films.push({ sec, act: A.n, fresh: inAct.some(L => L.n - 1 === P.justUnlocked), missions: inAct.map((L, k) => {
      const i = L.n - 1;
      return { n: L.n, x: pts[k].x, y: pts[k].y, open: i === 0 || P.stars[i - 1] > 0, done: P.stars[i] > 0, next: i === here };
    }) });
    theatres.push(sec);
  });
  theatres.reverse().forEach(s => box.appendChild(s)); /* newest theatre on top */
  STORY?.map(films, i => { sfx('ui'); openBriefing(i); });
  setTimeout(() => { const t = box.querySelector('.node.next') || box.querySelector('.node.done'); if (t && P.justUnlocked == null) t.scrollIntoView({ block: 'center' }); }, 80);
  if (P.justUnlocked != null) { const ju = P.justUnlocked; P.justUnlocked = null; setTimeout(() => { const c = box.querySelector('[data-i="' + ju + '"]'); if (c) { c.scrollIntoView({ block: 'center', behavior: 'smooth' }); sfx('coin'); } }, 500); }
  const done = cleared >= LEVELS.length;
  $('#map-foot').innerHTML = done ? (LEVELS.length >= TOTAL_LEVELS ? '<b>You have cleared all ' + TOTAL_LEVELS + ' missions.</b> Replay any mission to chase three stars.' : '<b>You have cleared every mission built so far (' + LEVELS.length + ' of ' + TOTAL_LEVELS + ').</b> More confrontations are coming. Replay any mission to chase three stars.') : 'Clear a mission to unlock the next. Boss missions are best of 3. Each mission gives you its own coins.';
}

let BR = { i: 0, p: 0 };
function openBriefing(i) { BR = { i, p: 0 }; renderBrief(); }
const firstSentence = t => t.length <= 95 ? t : (t.match(/^[^.!?]*[.!?]/) || [t])[0];
function renderBrief() {
  const L = LEVELS[BR.i], p = BR.p, tot = 3;
  const dots = '<div class="bdots">' + [0, 1, 2].map(k => '<i class="' + (k === p ? 'on' : k < p ? 'past' : '') + '"></i>').join('') + '</div>';
  let body = '';
  if (p === 0) {
    const hy = L.hype || [L.sub];
    body = '<div class="bpage"><div class="bk">Briefing</div><div class="hype">' + hy.map((t, k) => '<b style="--i:' + k + '"' + (k === hy.length - 1 ? ' class="hot"' : '') + '>' + t + '</b>').join('') + '</div></div>';
  } else if (p === 1) {
    body = '<div class="bpage"><div class="bk">New on the front</div><div class="tiles">' + L.news.slice(0, 3).map((n, k) =>
      '<div class="tile" style="--i:' + k + '">' + newsIcon(n.k) + '<span><b>' + n.t + '</b><small>' + firstSentence(n.d) + '</small></span></div>').join('') + '</div></div>';
  } else {
    body = '<div class="bpage"><div class="bk">Your mission</div><p class="goalhit">' + countBriefNumbers(L.goalShort) + '</p>' +
      '<div class="stats"><div class="stat series" style="--i:0">' + (L.bo === 3 ? '<b><span>Best of ' + countValue(L.bo) + '</span></b><span>Win ' + countValue(2) + ' games</span>' : '<b>One game</b><span>Win to clear it</span>') + '</div>' +
      '<div class="stat" style="--i:1"><b>' + ic('star') + ' ' + countValue(L.bonus.turns) + '</b><span>turns or fewer</span></div>' +
      '<div class="stat" style="--i:2"><b>' + ic('star') + ' ' + countValue(L.bonus.loss) + '</b><span>piece' + (L.bonus.loss === 1 ? '' : 's') + ' lost or fewer</span></div></div></div>';
  }
  const nxt = p < tot - 1 ? '<button class="btn primary" data-act="brief-next">Next</button>' : '<button class="btn primary" data-act="deploy" data-i="' + BR.i + '">Deploy</button>';
  const bk = p === 0 ? '<button class="btn ghost" data-act="close">Back</button>' : '<button class="btn ghost" data-act="brief-back">Back</button>';
  openModal('<div class="brief"><div class="bhero" data-theme="' + L.theme + '"><canvas class="bfilm" aria-hidden="true"></canvas><div class="bh-top"><span class="bh-num">Mission ' + (L.n < 10 ? '0' : '') + L.n + '<small> / ' + TOTAL_LEVELS + '</small></span></div>' + '<div class="bh-bot">' + vsLine(L) + '<h2 class="bname">' + L.name + '</h2><div class="bsub">' + L.sub + '</div>' + dots + '</div></div>' + body +
    '<div class="row">' + bk + nxt + '</div></div>', 'brief');
  STORY?.brief($('.bfilm'), L.n, L.act);
  if (p === 2) startModalCounts(120, 80);
}

function openNationSetup(then) {
  openNationSetup.then = then;
  countryCtx = null;
  if (!P.name) return openNameStep();
  openCountryStep();
}
/* The picker as used in a battle: from the pause menu or before a restart. `then` runs after the main button.
   opts.cancel adds a Back button, opts.keep keeps the Pause sheet open, opts.leave marks the battle as ending. */
let countryCtx = null;
function openCountryPicker(label, then, opts = {}) {
  openNationSetup.then = then;
  countryCtx = { label, ...opts };
  openCountryStep();
}
/* The enemy country for a mission. It is fixed per mission and never the same as yours. */
function foeCountry(L) {
  const pool = COUNTRIES.filter(c => c.code !== P.nation.code);
  return pool[(L.n * 7 + 3) % pool.length];
}
function vsLine(L) {
  const me = country(), foe = foeCountry(L);
  return '<div class="bvs" aria-label="' + escapeHTML(me.name) + ' versus ' + escapeHTML(foe.name) + '">' +
    '<span>' + flagSVG(me.code) + '<b>' + escapeHTML(me.name) + '</b></span><em>vs</em>' +
    '<span>' + flagSVG(foe.code) + '<b>' + escapeHTML(foe.name) + '</b></span></div>';
}
function openNameStep() {
  openModal('<div class="setup"><div class="eyebrow">Command briefing</div><h2>Who is taking command?</h2><p class="story">Enter your username.</p>' +
    '<label for="name-input">Username</label><input id="name-input" maxlength="20" placeholder="Your name" autocomplete="off" aria-describedby="name-err">' +
    '<p id="name-err" class="ferr hidden" role="alert">Please enter a username.</p>' +
    '<div class="row"><button class="btn primary" data-act="name-ok">Continue</button></div></div>', 'setup');
  setTimeout(() => { const e = $('#name-input'); if (e) e.focus(); }, 50);
}
function openCountryStep() {
  const custom = P.nation.code === 'CUSTOM';
  const flags = COUNTRIES.map(c => '<button class="ctry' + (c.code === P.nation.code ? ' on' : '') + '" data-c="' + c.code + '" aria-label="' + c.name + '">' + flagSVG(c.code) + '<span>' + c.name + '</span></button>').join('') +
    (!custom && P.customNation ? '<button type="button" class="ctry" data-restore="custom" aria-label="' + escapeHTML(P.customNation.name) + '">' + flagSVG('CUSTOM', P.customNation.flag) + '<span>' + escapeHTML(P.customNation.name) + '</span></button>' : '') +
    '<button type="button" class="ctry ctry-custom' + (custom ? ' on' : '') + '" data-act="custom-country">' +
    (custom ? flagSVG('CUSTOM') + '<span>' + escapeHTML(P.nation.name) + '</span><small>Edit</small>' : ic('plus') + '<span>Create your own country</span>') + '</button>';
  const avs = AVATARS.map((_, k) => '<button class="avb' + (P.avatar.t === 'preset' && P.avatar.i === k ? ' on' : '') + '" data-a="' + k + '" aria-label="Avatar ' + (k + 1) + '">' + avatarSVG(k) + '</button>').join('');
  const nm = P.name.replace(/[<>&"]/g, '');
  if (countryCtx) {
    openModal('<div class="setup"><div class="eyebrow">Command briefing</div><h2>Choose your country</h2><p class="story">Pick the nation that fights this mission.</p>' +
      '<label>Your country</label><div class="countries">' + flags + '</div>' +
      '<div class="row">' + (countryCtx.cancel ? '<button type="button" class="btn ghost" data-act="country-cancel">Back</button>' : '') +
      '<button class="btn primary" data-act="nation-ok">' + countryCtx.label + '</button></div></div>', 'setup');
    return;
  }
  openModal('<div class="setup"><div class="eyebrow">Command briefing</div><h2>Welcome ' + nm + ', our newest Military Architect.</h2><p class="story">Choose your Nation and build a Superpower.</p>' +
    '<label>Your country</label><div class="countries">' + flags + '</div>' +
    '<label>Your avatar</label><div class="avgrid">' + avs + '<label class="avb up' + (P.avatar.t === 'img' ? ' on' : '') + '" for="av-file"><span id="av-up-prev">' + (P.avatar.t === 'img' ? '<img alt="" src="' + P.avatar.d + '">' : ic('plus')) + '</span><em>Upload</em></label></div>' +
    '<input id="av-file" type="file" accept="image/*" class="hidden">' +
    '<div class="row"><button class="btn primary" data-act="nation-ok">Take command</button></div></div>', 'setup');
}
function openCustomCountry() {
  const flag = P.nation.flag || DEFAULT_FLAG;
  const options = (values, selected) => values.map(value => '<option' + (value === selected ? ' selected' : '') + ' value="' + value + '">' +
    (typeof value === 'string' ? value[0].toUpperCase() + value.slice(1) : value) + '</option>').join('');
  const swatches = FLAG_PALETTE.map(colour => '<button type="button" data-colour="' + colour + '" style="--swatch:' + colour +
    '" aria-label="Use ' + colour + '"></button>').join('');
  const picker = (id, label, colour) => '<fieldset class="flag-colour"><legend>' + label + '</legend><div>' +
    '<input type="color" id="' + id + '" aria-label="' + label + '" value="' + colour + '">' + swatches + '</div></fieldset>';
  const stripes = Array.from({ length: 5 }, (_, i) => picker('flag-stripe-' + i, 'Stripe ' + (i + 1), flag.colours[i] || FLAG_PALETTE[i + 2]));
  openModal('<form id="custom-country" class="setup"><div class="eyebrow">Command briefing</div><h2>Create your own country</h2>' +
    '<label for="custom-name">Country name</label><input id="custom-name" required maxlength="20" autocomplete="off" aria-describedby="custom-name-err">' +
    '<p id="custom-name-err" class="ferr hidden" role="alert">Please enter a country name.</p>' +
    '<div id="flag-preview" role="img" aria-label="Flag preview"></div>' +
    '<div class="flag-fields"><label for="flag-direction">Stripe direction</label><select id="flag-direction">' + options(FLAG_DIRECTIONS, flag.direction) + '</select>' +
    '<label for="flag-count">Stripe count</label><select id="flag-count">' + options([2, 3, 4, 5], Math.max(2, flag.colours.length)) + '</select>' +
    stripes.join('') + '<label for="flag-emblem">Emblem</label><select id="flag-emblem">' + options(FLAG_EMBLEMS, flag.emblem) + '</select>' +
    picker('flag-emblem-colour', 'Emblem colour', flag.emblemColour) + '</div>' +
    '<div class="row"><button type="button" class="btn ghost" data-act="country-back">Back</button><button class="btn primary" type="submit">Save country</button></div></form>', 'setup');
  const form = $('#custom-country'), name = $('#custom-name', form);
  const direction = $('#flag-direction', form), count = $('#flag-count', form), emblem = $('#flag-emblem', form);
  const stripeInputs = stripes.map((_, i) => $('#flag-stripe-' + i, form));
  const emblemColour = $('#flag-emblem-colour', form);
  name.value = P.nation.code === 'CUSTOM' ? P.nation.name : '';
  const readFlag = () => ({
    direction: direction.value, emblem: emblem.value, emblemColour: emblemColour.value,
    colours: stripeInputs.slice(0, direction.value === 'none' ? 1 : clamp(Number(count.value) || 2, 2, 5)).map(input => input.value)
  });
  const preview = () => {
    const draft = readFlag();
    count.disabled = draft.direction === 'none';
    stripeInputs.forEach((input, i) => { input.closest('fieldset').hidden = i >= draft.colours.length; });
    $('legend', stripeInputs[0].closest('fieldset')).textContent = count.disabled ? 'Background colour' : 'Stripe 1';
    stripeInputs[0].setAttribute('aria-label', count.disabled ? 'Background colour' : 'Stripe 1');
    emblemColour.closest('fieldset').hidden = draft.emblem === 'none';
    $('#flag-preview', form).innerHTML = flagSVG('CUSTOM', draft);
  };
  form.addEventListener('click', e => {
    const swatch = e.target.closest('[data-colour]');
    if (!swatch) return;
    $('input', swatch.closest('fieldset')).value = swatch.dataset.colour;
    preview();
  });
  form.addEventListener('input', e => { if (e.target !== name) preview(); });
  form.addEventListener('change', e => { if (e.target !== name) preview(); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const nation = validNation({ code: 'CUSTOM', name: name.value, flag: readFlag() });
    if (nation.code !== 'CUSTOM') {
      $('#custom-name-err', form).classList.remove('hidden');
      name.setAttribute('aria-invalid', 'true');
      name.focus();
      return;
    }
    P.nation = nation;
    P.customNation = nation;
    save(); applyColor(); renderNationCard(); openCountryStep();
    $('[data-act="custom-country"]').focus();
  });
  preview();
  name.focus();
}
function pickFile(file) {
  if (!file) return;
  const fr = new FileReader();
  fr.onload = () => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'), n = 128, m = Math.min(img.width, img.height);
      c.width = c.height = n;
      c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, n, n);
      P.avatar = { t: 'img', d: c.toDataURL('image/jpeg', .85) };
      save(); $$('.avb').forEach(x => x.classList.remove('on')); $('.avb.up').classList.add('on');
      $('#av-up-prev').innerHTML = '<img alt="" src="' + P.avatar.d + '">';
    };
    img.onerror = () => toast('That file could not be read as an image.');
    img.src = fr.result;
  };
  fr.readAsDataURL(file);
}

/* Temporary level selector for testing */
function openDev() {
  const rows = LEVELS.map((L, i) => '<button class="devrow" data-act="dev-play" data-i="' + i + '"><b>' + L.n + '</b><span>' + L.name + '</span><em>' + ACTS[L.act - 1].name + ' &middot; ' + L.role + '</em></button>').join('');
  openModal('<div class="menu"><div class="eyebrow">Temporary test tool</div><h2>Mission select</h2><div class="devlist">' + rows + '</div>' +
    '<div class="row"><button class="btn ghost small" data-act="dev-unlock">Unlock all</button><button class="btn ghost small" data-act="dev-points">+200 coins</button><button class="btn ghost small" data-act="dev-powers">All powers x3</button></div>' +
    '<div class="row"><button class="btn ghost" data-act="settings-back">Back</button></div></div>', 'menu');
}

/* ---------- battle setup ---------- */
/* Extras from the test tool for the next mission. Not saved. */
let DEV = { coins: 0, inv: {} };
function startBattle(i, opt) {
  closeModal();
  if (capEl) { capEl.remove(); capEl = null; }
  const pvp = !!(opt && opt.pvp), L = pvp ? DUELS[i] : LEVELS[i];
  const st = makeState(L);
  if (!pvp && P.sidestep) st.sidestep[1] = 1;
  S = {
    li: pvp ? -1 : i, L, st, pvp, first: DUEL.first, turn: pvp ? DUEL.first : 1, round: 1, armUnlocked: pvp, armToast: pvp, busy: false, over: false, sel: -1, moves: [], mode: null, tgts: [],
    wallet: L.grant + (pvp ? 0 : DEV.coins), inv: pvp ? {} : Object.assign({}, DEV.inv), ewallet: L.ewallet || 0, hold: 0,
    lost: 0, earned: 0, powerUsed: false, extra: false, undo: [], trail: [], last: null, hint: null,
    danger: pvp || L.tier <= 3, nodes: new Map(), regHL: -1, cs: 48, spawn: new Set(),
    tut: { on: !pvp && (!!(opt && opt.dev) || !(P.stars[i] > 0) && !((P.series[i] || {}).w || (P.series[i] || {}).l)), i: 0, vis: false }
  };
  S.foes0 = Array.from(st.B).filter(v => v && foeOf(sideOf(v))).length; /* how many enemies there were, for the music */
  if (pvp) S.bank = { 1: purse(), 2: purse() }; else DEV = { coins: 0, inv: {} };
  songL = L;
  buildBoard();
  show('scr-game');
  MUSIC.ensureBattle();
  requestAnimationFrame(() => { sizeBoard(); render(); setTimeout(tutShow, 300); });
  if (pvp) toast('Player ' + S.turn + ' starts. Pass the phone after each move.', 'gold');
}

/* ---------- two players on one phone ---------- */
/* Which board, who starts, and the score since the players left the title screen. Not saved. */
let DUEL = { i: 0, first: 1, score: { 1: 0, 2: 0 } };
/* In a mission you are always side 1. With two players, "me" is whoever has the turn. */
const me = () => S.pvp ? S.turn : 1;
const myTurn = () => S.pvp || S.turn === 1;
const foeOf = s => S.pvp ? s === 3 - S.turn : isFoe(S.st, s);
/* What each player owns alone: coins and bought powers. S holds the purse of the player whose turn it is, S.bank keeps both. */
const purse = () => ({ wallet: S.wallet, inv: Object.assign({}, S.inv) });

function openDuels() {
  homeOpener = '#btn-duel';
  $('#scr-title').inert = true;
  openModal('<div class="duels"><div class="mission-head"><h2>Two players</h2>' +
    '<button class="iconbtn" type="button" data-act="close" aria-label="Close two players">&times;</button></div>' +
    '<p class="fine">Play on one phone and take turns. Choose a board to start.</p><div class="duel-list">' +
    DUELS.map((L, i) => '<button type="button" class="duel" data-act="duel" data-i="' + i + '">' + miniBoard(L) +
      '<span><b>' + L.name + '</b><small>' + L.sub + '</small></span></button>').join('') + '</div></div>', 'menu');
}
function startDuel(i, first) {
  if (S) S.leaving = true;
  Object.assign(DUEL, { i, first });
  curtain('Two players', DUELS[i].name, () => { closeModal(); S = null; startBattle(i, { pvp: true }); }, { music: 'build', L: DUELS[i] });
}

/* Hands the turn to the other player. The round closes when both have moved. */
function passTurn() {
  const next = 3 - S.turn, st = S.st;
  if (next === S.first) {
    const run = { round: S.round, hold: 0 }, res = closeDuel(st, S.L, run);
    if (res.w) return endBattle(res.w, res.why); /* S.round stays on the last turn that was played */
    S.round = run.round;
  }
  S.bank[S.turn] = purse();
  S.turn = next;
  Object.assign(S, { wallet: S.bank[next].wallet, inv: Object.assign({}, S.bank[next].inv) }); /* a copy, so Undo gets the saved purse back untouched */
  for (let i = 0; i < st.N; i++) if (st.B[i] && sideOf(st.B[i]) === next) st.SH[i] = 0; /* a shield lasts for one enemy turn */
  beginPlayerTurn();
}

function endDuel(w, why, reduced) {
  const L = S.L, land = [1, 2].map(s => ownedCount(S.st, s)), draw = w === 3;
  if (!draw) DUEL.score[w]++;
  sfx(draw ? 'ui' : 'win');
  const sub = why === 'limit' ? (draw ? 'The turns ran out and you hold the same amount of land.' : 'The turns ran out. Player ' + w + ' holds more land, ' + Math.max(...land) + ' squares to ' + Math.min(...land) + '.')
    : S.fallenKing ? 'Player ' + (3 - w) + ' lost their King on turn ' + S.round + '.' : 'Player ' + w + ' holds ' + Math.round(L.dom * 100) + '% of the land.';
  const battle = S, delay = window.CR?.resultDelay ?? (draw || reduced ? 650 : 3000);
  const showResult = () => {
    if (S !== battle) return;
    openModal('<div class="result won' + (w === 2 ? ' red-wins' : '') + '"><div class="eyebrow">Two players &middot; ' + L.name + '</div><h2>' + (draw ? 'It is a draw' : 'Player ' + w + ' wins') + '</h2><p class="story">' + sub + '</p>' +
      '<div class="seriesbar"><span>Player 1</span><b>' + DUEL.score[1] + ' to ' + DUEL.score[2] + '</b><span>Player 2</span></div>' +
      '<p class="fine">Player ' + (3 - S.first) + ' starts the next game.</p>' +
      '<div class="row"><button class="btn ghost" data-act="to-home">Home</button><button class="btn primary" data-act="rematch">Rematch</button></div></div>', 'result');
    if (!draw) resultSparks(false);
  };
  if (delay > 0) setTimeout(showResult, delay); else showResult();
}

function buildBoard() {
  const { L, st } = S, W = st.W;
  const board = $('#board');
  board.className = 'board th-' + L.theme; $('#scr-game').dataset.theme = L.theme; board.dataset.al4 = (L.teams && L.teams[4] === 1) ? '1' : '0';
  delete board.dataset.result;
  window.CQ3D?.result?.(null);
  board.style.setProperty('--W', W); board.style.setProperty('--H', st.H);
  $('#sq-layer').innerHTML = ''; $('#pc-layer').innerHTML = ''; $('#mk-layer').innerHTML = ''; $('#fx-layer').innerHTML = '';
  S.sq = [];
  for (let i = 0; i < st.N; i++) {
    const r = (i / W) | 0, c = i % W, tr = st.TR[i];
    const e = h('div', 'cell sq ' + ((r + c) % 2 ? 'dk' : 'lt') + (tr === 1 ? (S.L.map[r][c] === '#' ? ' mount wall' : ' mount') : tr === 2 ? ' sea' : ' land'));
    e.dataset.i = i; e.style.setProperty('--x', c); e.style.setProperty('--y', r);
    e.setAttribute('role', 'button'); e.tabIndex = i === 0 ? 0 : -1;
    if (tr === 1) e.innerHTML = S.L.map[r][c] === '#' ? WALL_SVG : MTN_SVG;
    else if (st.CT[i]) { e.classList.add('city'); e.innerHTML = '<span class="cty">' + CITY_SVG + '</span>'; }
    else if (st.PT[i]) { e.classList.add('port'); e.innerHTML = '<span class="cty">' + PORT_SVG + '</span>'; }
    else if (st.TW[i]) { e.classList.add('tower'); e.innerHTML = '<span class="cty">' + TOWER_SVG + '</span>'; }
    if (st.CL[i]) { e.classList.add('cloud'); e.insertAdjacentHTML('beforeend', '<span class="cld">' + CLOUD_SVG + '</span>'); }
    else if (st.IC[i]) e.innerHTML = '<span class="icn"></span>';
    $('#sq-layer').appendChild(e); S.sq.push(e);
  }
  const g = (((P.series[S.li] || {}).w || 0) + ((P.series[S.li] || {}).l || 0) + 1);
  $('#lv-num').textContent = S.pvp ? 'Two players' : 'Mission ' + L.n + (L.bo === 3 ? ' · Game ' + g + ' of 3' : '');
  $('#lv-name').textContent = L.name;
  $('#regions').classList.toggle('hidden', !L.regions);
  $('#meter-goal').hidden = !L.dom;
  if (L.dom) {
    $('#meter-goal').style.left = (L.dom * 100) + '%';
    $('#goal-label').textContent = Math.round(L.dom * 100) + '% wins';
  }
  setMissionCard(false);
  setViewChoices(false);
  hideHudTip();
  buildDock();
}

const DEFAULT_BOARD_CAM = { yaw: 0, tilt: 24 };
let boardCam = DEFAULT_BOARD_CAM;
let boardDrag = null, suppressBoardClick = false;

function loadBoardCamera() {
  try {
    const cam = JSON.parse(localStorage.getItem(BOARD_CAM_KEY));
    if (cam && Number.isFinite(cam.yaw) && Math.abs(cam.yaw) <= 180 &&
        Number.isFinite(cam.tilt) && cam.tilt >= 8 && cam.tilt <= 60) boardCam = cam;
  } catch (e) { /* storage may be blocked or malformed */ }
}

function saveBoardCamera() {
  try { localStorage.setItem(BOARD_CAM_KEY, JSON.stringify(boardCam)); } catch (e) { /* storage may be blocked */ }
}

function applyBoardCamera() {
  const board = $('#board');
  board.style.setProperty('--yaw', boardCam.yaw + 'deg');
  board.style.setProperty('--tilt', boardCam.tilt + 'deg');
  /* Adjust the lift of terrain art and popups with the camera tilt. */
  board.style.setProperty('--lift-k', (.47 * Math.sin(boardCam.tilt * Math.PI / 180)).toFixed(4));
  /* Piece lean: a token that stands fully upright looks squashed when the camera is high, so it leans back
     towards the camera (tilt + 35 degrees, never past upright) and is raised by radius x sin(lean). */
  const lean = Math.min(90, boardCam.tilt + 35);
  board.style.setProperty('--lean', lean + 'deg');
  /* the stack is centred on its middle layer, so its back layer dips by half the depth x cos(lean): lift that too */
  board.style.setProperty('--disc-lift', (.3565 * Math.sin(lean * Math.PI / 180) + .09 * Math.cos(lean * Math.PI / 180)).toFixed(4));
  sizeBoard();
  if (typeof window.CQ3D?.camera === 'function') window.CQ3D.camera();
}

function setBoardCamera(yaw, tilt) {
  boardCam = { yaw: ((yaw % 360 + 540) % 360) - 180, tilt: clamp(tilt, 8, 60) };
  applyBoardCamera();
}

function resetBoardCamera() {
  boardCam = DEFAULT_BOARD_CAM;
  applyBoardCamera();
  saveBoardCamera();
}

function toggleBoardView(view = $('#board').dataset.view === '3d' ? '2d' : '3d') {
  setBoardView(view);
  try { localStorage.setItem(BOARD_VIEW_KEY, view); } catch (e) { /* storage may be blocked */ }
}

function setBoardView(view) {
  const board = $('#board'), is3D = view === '3d';
  board.dataset.view = $('#boardwrap').dataset.view = view;
  for (const button of $$('[data-view-choice][aria-pressed]')) {
    button.setAttribute('aria-pressed', String(button.dataset.viewChoice === view));
  }
  if (is3D) {
    board.setAttribute('aria-keyshortcuts', 'Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown');
    applyBoardCamera();
  } else {
    board.removeAttribute('aria-keyshortcuts');
    board.classList.remove('orbiting');
    sizeBoard();
  }
  if (typeof window.CQ3D?.setActive === 'function') window.CQ3D.setActive(is3D);
}

function fitBoardCamera(board, w, h, cs, roomW, roomH) {
  const yaw = boardCam.yaw * Math.PI / 180, tilt = boardCam.tilt * Math.PI / 180;
  const c = Math.cos(yaw), s = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
  const distance = 3 * Math.max(w, h);
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  // Project the board, its lip and the volume occupied by the raised pieces.
  for (const [inset, z] of [[0, 0], [0, -clamp(cs * .18, 8, 18)], [cs * .1, cs * 1.15]]) {
    for (const x of [-w / 2 + inset, w / 2 - inset]) {
      for (const y of [-h / 2 + inset, h / 2 - inset]) {
        const ry = x * s + y * c, perspective = distance / (distance - ry * st - z * ct);
        const px = (x * c - y * s) * perspective, py = (ry * ct - z * st) * perspective;
        left = Math.min(left, px); right = Math.max(right, px);
        top = Math.min(top, py); bottom = Math.max(bottom, py);
      }
    }
  }
  const scale = Math.max(.01, Math.min(roomW / (right - left), roomH / (bottom - top)));
  board.style.setProperty('--camera-scale', scale);
  board.style.setProperty('--camera-x', (-scale * (left + right) / 2) + 'px');
  board.style.setProperty('--camera-y', (-scale * (top + bottom) / 2) + 'px');
}

function sizeBoard() {
  if (!S) return;
  const wrap = $('#boardwrap'), b = $('#board'), W = S.st.W, H = S.st.H;
  const is3D = b.dataset.view === '3d', roomW = wrap.clientWidth - (is3D ? 6 : 12);
  const fullH = wrap.clientHeight - 12;
  // while tips are on, leave room under the board for the adviser bubble so it never covers the squares
  const reserve = S.tut && S.tut.on ? (is3D ? clamp(fullH - 120, 0, 215) : 215) : 0;
  const roomH = fullH - reserve;
  wrap.classList.toggle('tutor', reserve > 0);
  const cs = Math.floor(Math.min(roomW / W, roomH / H, 150));
  S.cs = Math.max(is3D ? 1 : 38, cs);
  if (is3D) {
    wrap.style.setProperty('--coach-space', reserve + 'px');
    fitBoardCamera(b, S.cs * W, S.cs * H, S.cs, roomW, roomH);
  } else if (S.cs * W > roomW && !S.panTip) {
    S.panTip = true; toast('Drag the map sideways to see all of it.');
  }
  b.style.setProperty('--cs', S.cs + 'px');
  b.style.width = (S.cs * W) + 'px'; b.style.height = (S.cs * H) + 'px';
  if (S.tut && S.tut.vis) placeCoach();
  if (typeof window.CQ3D?.camera === 'function') window.CQ3D.camera();
}
window.addEventListener('resize', () => { sizeBoard(); });
if (window.ResizeObserver) new ResizeObserver(() => sizeBoard()).observe(document.getElementById('boardwrap'));

function startBoardDrag(e) {
  if (!e.isPrimary || e.button !== 0) return;
  suppressBoardClick = false;
  boardDrag = null;
  $('#board').classList.remove('orbiting');
  if ($('#board').dataset.view !== '3d' || S?.over) return;
  boardDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, cam: boardCam };
}

function moveBoardDrag(e) {
  if (!boardDrag || e.pointerId !== boardDrag.id) return;
  /* the button was let go outside the window or a dialog took it: end the drag instead of waiting for a pointerup that never comes */
  if (e.type === 'pointermove' && e.pointerType === 'mouse' && e.buttons === 0) { finishBoardDrag(e); return; }
  const dx = e.clientX - boardDrag.x, dy = e.clientY - boardDrag.y;
  const distance = Math.hypot(dx, dy), deadZone = e.pointerType === 'touch' ? 9 : 6;
  if (!suppressBoardClick && distance <= deadZone) return;
  const board = $('#board');
  if (board.dataset.view !== '3d' || S?.over) return;
  suppressBoardClick = true;
  if (e.type === 'pointermove' && !board.hasPointerCapture(e.pointerId)) board.setPointerCapture(e.pointerId);
  board.classList.add('orbiting');
  const travel = distance ? Math.max(0, distance - deadZone) / distance : 0;
  setBoardCamera(boardDrag.cam.yaw + dx * travel * .25, boardDrag.cam.tilt - dy * travel * .175);
}

function finishBoardDrag(e) {
  if (!boardDrag || e.pointerId !== boardDrag.id) return;
  if (e.type === 'pointerup') moveBoardDrag(e);
  if (boardCam !== boardDrag.cam) saveBoardCamera();
  boardDrag = null;
  $('#board').classList.remove('orbiting');
}

/* ---------- dock ---------- */
const ARM_MIN = 50;
const armoryLevel = () => !!S && S.L.powers.length > 0;
function armOpen() { if (!S || !armoryLevel()) return false; if (S.wallet >= ARM_MIN) S.armUnlocked = true; return !!S.armUnlocked; }
function buildDock() {
  const L = S.L, d = $('#powers');
  d.innerHTML = '';
  const hasArm = armoryLevel();
  $('#hint').classList.toggle('hidden', S.pvp);
  $('#armory').classList.toggle('hidden', !hasArm); d.classList.toggle('hidden', !hasArm);
  $('#armory').classList.toggle('locked', !armOpen());
  $('#armory').innerHTML = ic('armory') + '<span>Armory</span><i class="badge hidden" id="armory-badge"></i>';
  POWER_ORDER.forEach(k => {
    const p = POWERS[k];
    if (!powerOn(k, L)) return;
    const b = h('button', 'pw', ic(p.icon) + '<span class="pn">' + p.name + '</span><b class="cnt"></b>');
    b.id = 'pw-' + k; b.dataset.p = k;
    d.appendChild(b);
  });
}

/* ---------- render ---------- */
function dangerSet() {
  const set = new Set();
  if (!S.danger || !myTurn() || S.over) return set;
  [1, 2, 4, 5].filter(foeOf).forEach(s => genAll(S.st, s).forEach(m => { if (m.k > 0 && !(S.L.fog && !visible(m.f))) set.add(m.t); }));
  return set;
}

/* Fog of war: an enemy piece shows only when one of your pieces is within L.fog squares of it. The enemy computer is not blinded. */
function visible(i) {
  const { st, L } = S, W = st.W, r = (i / W) | 0, c = i % W;
  for (let j = 0; j < st.N; j++) {
    const v = st.B[j];
    if (v && st.team[sideOf(v)] === st.team[1] && Math.max(Math.abs(((j / W) | 0) - r), Math.abs((j % W) - c)) <= L.fog) return true;
  }
  return false;
}

/* True when the square may be shown to the player: always, unless fog hides an enemy piece standing on it. */
function shown(i) {
  const v = S.st.B[i];
  return !S.L.fog || !v || !isFoe(S.st, sideOf(v)) || visible(i);
}

function render() {
  if (!S) return;
  const { L, st } = S, W = st.W;
  // squares
  for (let i = 0; i < st.N; i++) {
    const e = S.sq[i], o = st.OW[i];
    e.classList.toggle('o1', o === 1); e.classList.toggle('o2', o === 2); e.classList.toggle('o4', o === 4); e.classList.toggle('o5', o === 5);
    e.classList.toggle('last', !!S.last && (S.last[0] === i || S.last[1] === i));
    e.classList.toggle('rghl', S.regHL >= 0 && st.RG[i] === S.regHL);
    /* ice turns the square from land to sea in play, so the terrain classes follow the state */
    e.classList.toggle('sea', st.TR[i] === 2); e.classList.toggle('land', st.TR[i] === 0);
    e.classList.toggle('ice', st.IC[i] > 0);
    if (st.IC[i] > 0) {
      const left = st.IC[i] - S.round;
      e.classList.toggle('crack', left <= 1);
      let nb = e.firstChild;
      if (!(nb && nb.className === 'icn')) { nb = h('span', 'icn'); e.insertBefore(nb, e.firstChild); } /* undo can bring ice back after it cracked */
      nb.textContent = left;
    } else { e.classList.remove('crack'); if (e.firstChild && e.firstChild.className === 'icn') e.firstChild.remove(); }
    if (st.CT[i] || st.PT[i] || st.TW[i]) e.style.color = o === 1 ? 'var(--me)' : o === 2 ? 'var(--foe)' : o === 4 ? 'var(--c4)' : o === 5 ? 'var(--c5)' : 'rgba(255,255,255,.62)';
  }
  labelSquares();
  // pieces
  const dng = dangerSet(), seen = new Set(), flat = $('#board').dataset.view !== '3d' && motionOn(), went = new Map();
  if (dng.size && !S.pvp && !P.seenThreat && !(S.tut && S.tut.on)) { P.seenThreat = true; save(); toast('An amber ! marks a piece the enemy can capture next turn. Tap Threats to turn this off.', 'gold'); }
  for (let i = 0; i < st.N; i++) {
    const v = st.B[i];
    if (!v) continue;
    const id = st.ID[i], t = typeOf(v), s = sideOf(v);
    seen.add(id);
    let n = S.nodes.get(id);
    if (!n) {
      n = h('div', 'cell pc'); n.innerHTML = '<div class="disc"></div>';
      if (S.spawn.has(id)) { n.classList.add('spawn'); S.spawn.delete(id); }
      $('#pc-layer').appendChild(n); S.nodes.set(id, n);
      n.style.setProperty('--x', i % W); n.style.setProperty('--y', (i / W) | 0);
    }
    if (n.dataset.t !== String(t) || n.dataset.side !== String(s)) {
      if (n.dataset.t && n.dataset.t !== String(t)) { n.classList.add('flash'); setTimeout(() => n.classList.remove('flash'), 700); }
      n.dataset.t = t;
      n.dataset.side = s;
      n.firstChild.innerHTML = (s === 1 ? '<span class="piece-flag" aria-hidden="true"></span>' : '') +
        pieceSVG(TK[t]) + '<span class="token-rim" aria-hidden="true"></span>';
    }
    n.className = n.className.replace(/\b(s[1-5]|fog|shield|danger|mover|sel)\b/g, '').replace(/\s+/g, ' ').trim();
    n.classList.add('s' + s);
    if (!S.over && isFoe(st, s) && L.fog && !visible(i)) n.classList.add('fog');
    if (st.SH[i]) n.classList.add('shield');
    if (s === me() && dng.has(i)) n.classList.add('danger');
    if (S.last && S.last[1] === i) n.classList.add('mover');
    if (S.sel === i) n.classList.add('sel');
    const dx = i % W - n.style.getPropertyValue('--x'), dy = ((i / W) | 0) - n.style.getPropertyValue('--y');
    n.style.setProperty('--x', i % W); n.style.setProperty('--y', (i / W) | 0);
    if (flat && (dx || dy) && !n.classList.contains('fog')) went.set(i, { n, t, dx, dy });
  }
  const shot = shotAt; shotAt = null;
  for (const [id, n] of S.nodes) {
    if (seen.has(id)) continue;
    S.nodes.delete(id); n.classList.add('dead');
    let stay = 380;
    if (flat && !n.classList.contains('fog')) {
      const at = n.style.getPropertyValue('--y') * W + +n.style.getPropertyValue('--x'), by = went.get(at), t = +n.dataset.t;
      let dx = 0, dy = 1, wait = 0;
      if (by) { by.hit = true; dx = by.dx; dy = by.dy; wait = MOTION.hit(by.t, 'attack'); }
      else if (shot && shot.t === at) {
        const gun = S.nodes.get(st.ID[shot.f]), type = typeOf(st.B[shot.f]);
        dx = at % W - shot.f % W; dy = ((at / W) | 0) - ((shot.f / W) | 0); wait = MOTION.hit(type, 'fire');
        if (gun) playToken(gun, type, 'fire', dx, dy);
      }
      stay = playToken(n, t, 'die', dx, dy, wait);
    }
    setTimeout(() => n.remove(), stay);
  }
  went.forEach(m => playToken(m.n, m.t, m.hit ? 'attack' : 'move', m.dx, m.dy));
  renderMarkers();
  hud();
  if (S.tut && S.tut.vis) placeCoach();
  if (typeof window.CQ3D?.sync === 'function') window.CQ3D.sync();
  if (!S.over && !S.busy) MUSIC.mood(battleMood());
}

/* Names of the armies, for labels and the status line. Side 4 is teal when it is your ally and violet when it is not. */
function armyWord(s) {
  if (S.pvp && s !== 3) return 'Player ' + s;
  const t = S.st.team;
  return s === 1 ? 'your' : s === 3 ? 'neutral militia' : t[s] === t[1] ? 'allied' : s === 2 ? 'enemy' : s === 4 ? 'violet' : 'orange';
}
function armyName(s) { return S.pvp ? 'Player ' + s : s === 2 ? 'Enemy' : s === 4 ? (S.st.team[4] === S.st.team[1] ? 'Teal' : 'Violet') : s === 5 ? 'Orange' : 'You'; }
/* The armies in this level, in the order the land bar lists them. */
function armyOrder() {
  const { L, st } = S, out = [1];
  if (L.pcs4 && st.team[4] === st.team[1]) out.push(4);
  out.push(2);
  if (L.pcs4 && st.team[4] !== st.team[1]) out.push(4);
  if (L.pcs5) out.push(5);
  return out;
}
function labelSquares() {
  const { st } = S, W = st.W;
  for (let i = 0; i < st.N; i++) {
    const v = st.B[i], terr = st.TR[i] === 1 ? (S.L.map[(i / W) | 0][i % W] === '#' ? 'wall' : 'mountain') : st.TR[i] === 2 ? 'sea' : st.CT[i] ? 'city' : st.PT[i] ? 'port' : st.TW[i] ? 'radar tower' : st.CL[i] ? 'cloud' : st.IC[i] ? 'ice, cracks in ' + (st.IC[i] - S.round) + ' turns' : 'land', o = st.OW[i];
    const piece = v && !(S.L.fog && !shown(i)) ? armyWord(sideOf(v)) + ' ' + NAMES[typeOf(v)] : 'empty';
    S.sq[i].setAttribute('aria-label', 'Row ' + (((i / W) | 0) + 1) + ', column ' + ((i % W) + 1) + ': ' + piece + ', ' + terr + (o === 1 && !S.pvp ? ', yours' : o ? ', ' + armyWord(o) + ' territory' : ''));
  }
}
function boardKey(e) {
  if (!S || S.over || modalKind === 'evolve') return;
  const sq = e.target.closest('.sq'); if (!sq) return;
  const i = +sq.dataset.i, W = S.st.W, N = S.st.N;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!S.over && !S.busy && myTurn()) tapCell(i); return; }
  const d = { ArrowLeft: (i % W) ? -1 : 0, ArrowRight: (i % W) < W - 1 ? 1 : 0, ArrowUp: -W, ArrowDown: W }[e.key];
  if (d === undefined) return;
  e.preventDefault();
  if (e.shiftKey && e.currentTarget.dataset.view === '3d') {
    const yaw = e.key === 'ArrowLeft' ? -10 : e.key === 'ArrowRight' ? 10 : 0;
    const tilt = e.key === 'ArrowUp' ? 5 : e.key === 'ArrowDown' ? -5 : 0;
    setBoardCamera(boardCam.yaw + yaw, boardCam.tilt + tilt);
    saveBoardCamera();
    return;
  }
  const j = i + d; if (j < 0 || j >= N || j === i) return;
  S.sq.forEach(x => { x.tabIndex = -1; }); S.sq[j].tabIndex = 0; S.sq[j].focus();
}
function mk(i, cls) {
  const W = S.st.W, e = h('div', 'cell mk ' + cls);
  e.style.setProperty('--x', i % W); e.style.setProperty('--y', (i / W) | 0);
  $('#mk-layer').appendChild(e);
}
function visibleMoves() { return S.moves.filter(m => allowed('mv', m.t)); }
function renderMarkers() {
  $('#mk-layer').innerHTML = '';
  if (S.over) return;
  if (S.hint) { mk(S.hint.f, 'hint'); if (S.hint.t >= 0) mk(S.hint.t, 'hint to'); }
  if (S.sel >= 0 && !S.mode) {
    mk(S.sel, 'selring');
    visibleMoves().forEach(m => { if (!shown(m.t)) { if (m.k === 1) mk(m.t, 'mv'); } else mk(m.t, m.k === 0 ? 'mv' : m.k === 1 ? 'cap' : 'shoot'); });
  }
  if (S.mode) S.tgts.forEach(i => mk(i, 'tgt'));
}

function setStatus(txt, cls) {
  const e = $('#status');
  if (e.textContent !== txt) e.textContent = txt;
  e.className = 'status ' + (cls || '');
}

function turnLimitText(L) {
  if (L.pvp) return 'After ' + L.maxRounds + ' turns, the player with more land wins. Equal land is a draw.';
  if (L.survive) return 'Hold out for ' + L.survive + ' turns to win.';
  if (L.hold || L.escort) return 'Complete your goal within ' + L.maxRounds + ' turns or lose.';
  return 'After ' + L.maxRounds + ' turns, you win if your team holds more land than every rival team.';
}

function renderLand() {
  const { st, L } = S, total = ownableCount(st) || 1;
  const armies = armyOrder().map(side => ({
    side, name: armyName(side), share: ownedCount(st, side) / total * 100,
    color: side === 1 ? 'me' : side === 2 ? 'foe' : side === 4 && st.team[4] === st.team[1] ? 'al' : 'a' + side
  }));
  const neutral = Math.max(0, 100 - armies.reduce((sum, army) => sum + army.share, 0));
  const segments = armies.filter(army => st.team[army.side] === st.team[1])
    .concat({ color: 'neutral', share: neutral }, armies.filter(army => st.team[army.side] !== st.team[1]));
  const label = army => '<span class="' + army.color + '">' + army.name + ' ' + Math.round(army.share) + '%</span>';
  $('#meter-bar').innerHTML = segments.map(army => '<i class="' + army.color + '" style="width:' + army.share + '%"></i>').join('');
  $('#meter-txt').innerHTML = label(armies[0]) + label(armies.find(army => army.side === 2));
  $('#meter-toggle').setAttribute('aria-label', 'Land control. ' + armies.map(army => army.name + ' ' + Math.round(army.share) + '%').join(', '));
  $('#mission-shares').innerHTML = armies.map(label).join('') + '<span>Unclaimed ' + Math.round(neutral) + '%</span>';
  $('#mission-heading').textContent = S.pvp ? 'Goal' : 'Mission';
  $('#tip-goal').textContent = 'Control this share of the land to win the ' + (S.pvp ? 'game.' : 'mission.');
  $('#mission-goal').textContent = L.goal;
  $('#mission-limit').textContent = turnLimitText(L);
  $('#mission-hold').hidden = !L.hold;
  $('#hold-progress').textContent = L.hold ? S.hold + '/' + L.hold + ' consecutive turns' : '';
  $('#mission-powers').textContent = POWER_ORDER.filter(k => powerOn(k, L)).map(k => POWERS[k].name).join(', ') || 'None';
}

function hud() {
  const { L, st } = S;
  const pn = $('#pts-n');
  $('#pts').setAttribute('aria-label', S.wallet + ' coins');
  if (pn.textContent !== String(S.wallet)) { pn.textContent = S.wallet; const p = $('#pts'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
  { const was = S.armUnlocked, now = armOpen(); $('#armory').classList.toggle('locked', !now); if (now && !was && armoryLevel() && S.round > 0 && !S.armToast) { S.armToast = true; toast('Armory unlocked! You have ' + S.wallet + ' coins to spend.'); } }
  const limit = L.survive || L.maxRounds;
  $('#turnctr').textContent = 'Turn ' + Math.min(S.round, limit) + '/' + limit;
  $('#tip-turn').textContent = turnLimitText(L);
  if (S.over) setStatus('');
  else if (!myTurn()) setStatus(armyName(S.who || 2) + ' is planning', S.who && !isFoe(S.st, S.who) ? 'me' : 'foe');
  else if (S.mode) setStatus('Choose a target for ' + POWERS[S.mode.power].name, 'power');
  else if (S.extra) setStatus('Blitz: move again', 'power');
  else setStatus(S.pvp ? 'Player ' + S.turn + ', your move' : 'Your move', S.turn === 2 ? 'foe' : 'me');
  renderLand();
  if (L.regions) {
    const rs = regionStats(st, L), thr = L.regThr || 0.8;
    $('#regions').innerHTML = L.regions.map((r, k) => {
      const s = rs[k], cls = s.a / s.t >= thr ? 'me' : s.b / s.t >= thr ? 'foe' : '';
      return '<button class="rchip ' + cls + (S.regHL === k ? ' hl' : '') + '" data-k="' + k + '"><b>' + r.name + '</b><small>+' + r.bonus + ' &middot; ' + s.a + '/' + s.t + '</small></button>';
    }).join('');
  }
  // dock
  const busy = S.busy || !myTurn() || S.over;
  $('#hud-view').disabled = S.over;
  $('#undo').disabled = busy || !S.undo.length || (S.tut && S.tut.vis);
  $('#hint').disabled = busy;
  $('#danger').classList.toggle('on', S.danger);
  let afford = false;
  POWER_ORDER.forEach(k => {
    const p = POWERS[k], b = $('#pw-' + k);
    const evolve = k === 'mobilize';
    if (b) {
      const n = S.inv[k] || 0;
      b.querySelector('.cnt').textContent = evolve ? p.cost : n;
      if (evolve) b.setAttribute('aria-label', 'Evolve, base price ' + p.cost + ' coins');
      b.classList.toggle('empty', !evolve && n === 0); b.classList.toggle('armed', !!S.mode && S.mode.power === k);
      b.disabled = busy;
    }
    if (powerOn(k, L) && (evolve ? canEvolve() : canBuy(k))) afford = true;
  });
  const bd = $('#armory-badge'); if (bd) bd.classList.toggle('hidden', !afford || !armoryLevel());
}

/* ---------- effects ---------- */
function cellXY(i) { return { r: (i / S.st.W) | 0, c: i % S.st.W }; }
function fxEl(i, cls, html, ms) {
  const { r, c } = cellXY(i), e = h('div', 'cell fx ' + cls, html || '');
  e.style.setProperty('--x', c); e.style.setProperty('--y', r);
  $('#fx-layer').appendChild(e); setTimeout(() => e.remove(), ms || 900); return e;
}
function popup(i, text, cls) { fxEl(i, 'pop ' + (cls || ''), '<span>' + text + '</span>', 1200); }
function boom(i) { fxEl(i, 'boom', '', 650); }
/* True when the pieces play the motions of motion.js: the 3D models, or the flat tokens in a browser that can animate them. */
function motionOn() {
  const board = $('#board');
  return !!MOTION && !reducedMotion.matches && (board.dataset.view === '3d' ? board.dataset.models === 'on' : typeof board.animate === 'function');
}
/* Milliseconds until the blow of a move lands: 0 without motion. type = the kind of piece that strikes. */
const hitTime = (type, act = 'attack') => motionOn() ? MOTION.hit(type, act) : 0;
function onHit(ms, fn) { if (ms > 0) setTimeout(battleStep(fn), ms); else fn(); }

/* The flat board, seen from above: the same poses as the 3D models, turned into a transform of the round token.
   dx, dy = the journey in squares. Going up looks like coming nearer, and falling over makes the token thin. */
function playToken(node, type, act, dx, dy, delay) {
  const disc = node.firstElementChild, ms = MOTION.ms(type, act), far = Math.hypot(dx, dy) || 1, fx = dx / far, fy = dy / far, cs = S.cs, frames = [];
  const travels = act === 'move' || act === 'attack', steps = 24;
  for (let i = 0; i <= steps; i++) {
    const q = MOTION.pose(type, act, i / steps), back = travels ? 1 - q.p : 0;
    const x = (-dx * back + fx * q.d - fy * q.l) * cs, y = (-dy * back + fy * q.d + fx * q.l) * cs;
    const size = q.k * (1 + q.z * (q.z > 0 ? .34 : .7)), thin = Math.max(.24, Math.abs(Math.cos(q.pitch)));
    frames.push({ transform: 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + (q.yaw + q.roll * .7).toFixed(3) + 'rad) scale(' + (size * q.w).toFixed(3) + ',' + (size * thin * q.w).toFixed(3) + ')', opacity: q.o });
  }
  node.classList.add('acting');
  const run = disc.animate(frames, { duration: ms, delay: delay || 0, fill: 'both' });
  if (act !== 'die') run.onfinish = run.oncancel = () => { if (!node.classList.contains('dead')) node.classList.remove('acting'); if (run.playState === 'finished') run.cancel(); };
  return ms + (delay || 0);
}
let shotAt = null; /* the shot that render() must show next */
function beam(f, t) {
  const a = cellXY(f), b = cellXY(t), cs = S.cs;
  const x1 = (a.c + .5) * cs, y1 = (a.r + .5) * cs, x2 = (b.c + .5) * cs, y2 = (b.r + .5) * cs;
  const e = h('div', 'beam');
  e.style.cssText = 'left:' + x1 + 'px;top:' + y1 + 'px;width:' + Math.hypot(x2 - x1, y2 - y1) + 'px;transform:rotate(' + Math.atan2(y2 - y1, x2 - x1) + 'rad)';
  $('#fx-layer').appendChild(e); setTimeout(() => e.remove(), 500); setTimeout(() => boom(t), 160);
  shotAt = { f, t };
  window.CQ3D?.fire?.(a.c, a.r, b.c, b.r);
}
function award(n, i, label) {
  if (n <= 0) return;
  S.wallet += n; S.earned += n;
  popup(i, '+' + n + (label ? ' ' + label : ''), 'gold'); sfx('coinfan');
}

/* ---------- player input ---------- */
function curStep() { return S && S.tut && S.tut.on && S.tut.i < S.L.steps.length ? S.L.steps[S.tut.i] : null; }
function allowed(kind, idx) {
  const s = curStep();
  if (!s || !S.tut.vis) return true;
  const W = S.st.W, has = arr => !arr || arr.some(p => p[0] * W + p[1] === idx);
  if (s.w === 'select') return kind === 'sel' ? has(s.sel) : false;
  if (s.w === 'move') return kind === 'sel' ? true : has(s.mv);
  return false;
}
function nudge() { const b = $('#bubble'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }

function onBoardTap(e) {
  if (suppressBoardClick && e.detail) {
    e.preventDefault();
    return;
  }
  if (!S || S.over || S.busy || !myTurn()) return;
  /* In the tilted 3D view the browser can report the board itself over a piece's centre.
     The full hit list still has the square, so fall back to it. */
  let sq = e.target.closest('.sq');
  if (!sq && e.clientX !== undefined) sq = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.classList && x.classList.contains('sq')) || null;
  if (sq) tapCell(+sq.dataset.i);
}
function tapCell(i) {
  if (!S || S.over || S.busy || !myTurn() || modalKind === 'evolve') return;
  const st = S.st, v = st.B[i];
  S.hint = null;
  if (S.mode) {
    if (S.tgts.includes(i)) {
      if (S.mode.power === 'mobilize') openEvolve(i);
      else applyPower(S.mode.power, i);
    }
    else { S.mode = null; S.tgts = []; render(); }
    return;
  }
  if (S.sel >= 0) {
    const m = S.moves.find(x => x.t === i);
    if (m) { if (!allowed('mv', i)) { nudge(); return; } playerMove(m); return; }
  }
  if (v && sideOf(v) === me()) {
    if (!allowed('sel', i)) { nudge(); return; }
    S.sel = i; S.moves = gen(st, i, []); sfx('ui');
    if (!S.moves.length) toast('That piece has no moves right now.');
    render(); tutEvent('select', { idx: i });
  } else if (S.sel >= 0) { S.sel = -1; S.moves = []; render(); }
  else if (curStep() && S.tut.vis) nudge();
}

function snapshot() {
  const st = S.st;
  return { B: st.B.slice(), ID: st.ID.slice(), OW: st.OW.slice(), SH: st.SH.slice(), TR: st.TR.slice(), IC: st.IC.slice(), nextId: st.nextId, ss: st.sidestep.slice(), turn: S.turn, bank: S.bank && { 1: S.bank[1], 2: S.bank[2] }, trail: S.trail.length, wallet: S.wallet, earned: S.earned, inv: Object.assign({}, S.inv), lost: S.lost, powerUsed: S.powerUsed, extra: S.extra, last: S.last, round: S.round, hold: S.hold, fallenKing: S.fallenKing };
}
/* Two players: undo reaches back to the last move only, so nobody can take back a turn the other player has answered. */
function dropRivalUndo() { if (S.pvp) S.undo = S.undo.filter(u => u.turn === S.turn); }
function remember() {
  dropRivalUndo();
  S.undo.push(snapshot());
  if (S.undo.length > 12) S.undo.shift();
}
function undo() {
  if (!S || S.busy || !myTurn() || S.over || !S.undo.length || (S.tut && S.tut.vis)) return;
  const u = S.undo.pop(), st = S.st;
  st.B = u.B; st.ID = u.ID; st.OW = u.OW; st.SH = u.SH; st.TR = u.TR; st.IC = u.IC; st.nextId = u.nextId; st.sidestep = u.ss; S.turn = u.turn; S.bank = u.bank; S.trail.length = u.trail;
  S.wallet = u.wallet; S.earned = u.earned; S.inv = u.inv; S.lost = u.lost; S.powerUsed = u.powerUsed; S.extra = u.extra; S.last = u.last; S.round = u.round; S.hold = u.hold; S.fallenKing = u.fallenKing;
  S.sel = -1; S.moves = []; S.mode = null; S.tgts = []; S.hint = null;
  /* a piece that was never placed goes at once: it is not a loss, so it does not play a death */
  const back = new Set(st.ID.filter((_, i) => st.B[i]));
  for (const [id, n] of S.nodes) if (!back.has(id)) { S.nodes.delete(id); n.remove(); }
  keepSidestep(); sfx('ui'); render();
}

function playerMove(m) {
  const st = S.st, L = S.L;
  remember();
  S.busy = true; S.sel = -1; S.moves = []; S.hint = null;
  const prevOwn = st.OW[m.t], mine = me();
  const res = apply(st, m);
  S.trail.push(seenKey(st));
  rememberFallenKing(res.cap, m.t);
  if (m.k === 2) { beam(m.f, m.t); sfx('shot'); }
  else if (!res.cap) sfx('move');
  /* the coins count at once, the bang waits for the blow. A Pawn that promotes strikes as its new piece, as the board draws it. */
  const blow = res.cap ? hitTime(typeOf(st.B[m.k === 2 ? m.f : m.t]), m.k === 2 ? 'fire' : 'attack') : 0;
  if (res.cap) {
    S.taken = true;
    award(PTS[typeOf(res.cap)], m.t, NAMES[typeOf(res.cap)]);
    if (m.k !== 2) onHit(blow, () => { sfx('cap'); if (res.cap % 10 !== 6) boom(m.t); });
  }
  if (!res.shoot && st.TR[m.t] === 0 && prevOwn !== mine && st.OW[m.t] === mine) {
    setTimeout(battleStep(() => award(prevOwn ? 3 : 2, m.t, 'claim')), res.cap ? 350 : 0);
  }
  if (res.promoted) toast('Promotion! Your pawn becomes a ' + NAMES[st.promo] + '.');
  S.last = [m.f, m.t];
  render();
  tutEvent('move', { from: m.f, to: m.t, cap: res.cap });
  setTimeout(battleStep(afterPlayerAction), Math.max(420, blow + 60));
}
function afterPlayerAction() {
  if (!S || S.over) return;
  const w = winner(S.st, S.L);
  if (w) return endBattle(w);
  if (S.extra) { S.extra = false; S.busy = false; render(); return; }
  if (S.pvp) return passTurn();
  enemyTurn();
}

/* ---------- enemy ---------- */
function enemyTurn() {
  if (S.over) return;
  S.turn = 2; S.busy = true; S.sel = -1; S.moves = []; render();
  setTimeout(battleStep(() => {
    if (S.over) return;
    const L = S.L, st = S.st;
    if (L.income && S.round > 1) S.ewallet += incomeFor(st, L, 2).total;
    aiPowers();
    setTimeout(battleStep(() => { S.order = aiSides(st); if (!S.order.length) S.order = [2]; aiStep(0); }), 120);
  }), 650);
}
/* One computer-played army moves, then the next one. With two armies this is the old single enemy move. */
function aiStep(k) {
  if (!S || S.over) return;
  const L = S.L, st = S.st, order = S.order;
  const winPow = winner(st, L);
  if (winPow) return endBattle(winPow);
  if (k >= order.length) return endEnemy();
  const side = order[k];
  S.who = side;
  const mv = aiMove(st, side, L.ai.d, L.ai.noise);
  if (!mv) {
    if (order.length === 1) return caption('Enemy cannot move', 'They have no legal moves, so their turn passes.', capOpts({ cls: 'foe', then: battleStep(endEnemy) }));
    return aiStep(k + 1); /* with several armies, one that is stuck just passes */
  }
  const hid = !!L.fog && isFoe(st, side) && !visible(mv.k === 2 ? mv.f : mv.t); /* worked out before the move, while your spotters are still alive */
  const res = apply(st, mv);
  rememberFallenKing(res.cap, mv.t);
  if (mv.k === 2) { if (!hid) beam(mv.f, mv.t); sfx(hid ? 'move' : 'shot'); } else if (hid || !res.cap) sfx('move');
  const blow = res.cap && !hid ? hitTime(typeOf(st.B[mv.k === 2 ? mv.f : mv.t]), mv.k === 2 ? 'fire' : 'attack') : 0;
  if (res.cap) {
    S.taken = true;
    if (sideOf(res.cap) === 1) S.lost++;
    if (!hid && mv.k !== 2) onHit(blow, () => { sfx('cap'); if (res.cap % 10 !== 6) boom(mv.t); });
  }
  S.last = hid ? null : [mv.f, mv.t];
  render();
  setTimeout(battleStep(() => aiStep(k + 1)), Math.max(450, blow + 60));
}
function endEnemy() {
  if (!S || S.over) return;
  const st = S.st, L = S.L;
  for (let i = 0; i < st.N; i++) if (st.B[i] && sideOf(st.B[i]) === 1) st.SH[i] = 0;
  const run = { round: S.round, hold: S.hold }, res = closeRound(st, L, run);
  S.round = run.round; S.hold = run.hold;
  if (res.melted.length) {
    res.drowned.forEach(d => { rememberFallenKing(d.v, d.i); boom(d.i); if (sideOf(d.v) === 1) S.lost++; });
    const mine = res.drowned.filter(d => sideOf(d.v) === 1).length, theirs = res.drowned.filter(d => isFoe(st, sideOf(d.v))).length;
    toast('The ice cracked.' + (mine ? ' You lost ' + mine + (mine === 1 ? ' piece.' : ' pieces.') : '') + (theirs ? ' The enemy lost ' + theirs + (theirs === 1 ? ' piece.' : ' pieces.') : ''), mine ? 'foe' : 'gold');
    sfx('shot'); render();
  }
  if (res.w) return endBattle(res.w, res.why);
  if (res.spawned.length) { res.spawned.forEach(i => S.spawn.add(st.ID[i])); toast('Enemy reinforcements have arrived.', 'foe'); render(); }
  beginPlayerTurn();
}
function beginPlayerTurn() {
  if (!S.pvp) S.turn = 1;
  S.busy = false; S.powerUsed = false;
  const L = S.L;
  if (L.income && S.round > 1) {
    const inc = incomeFor(S.st, L, me());
    if (inc.total > 0) {
      S.wallet += inc.total; S.earned += inc.total; sfx('coinfan');
      toast('Income +' + inc.total + ' (' + [inc.cities ? 'cities ' + inc.cities : '', inc.ports ? 'ports ' + inc.ports : '', inc.reg ? 'regions ' + inc.reg : '', inc.base ? 'land ' + inc.base : ''].filter(Boolean).join(', ') + ')', 'gold');
    }
  }
  const mine = genAll(S.st, me());
  if (!mine.length) { S.busy = true; render(); return caption('You cannot move', 'You have no legal moves, so your turn passes.', capOpts({ then: battleStep(S.pvp ? passTurn : enemyTurn) })); }
  render(); tutShow();
}

function aiPowers() {
  const L = S.L, st = S.st;
  if (!L.enemyPowers) return;
  if (S.ewallet >= 45 && Math.random() < .55) {
    const tg = [];
    for (let i = 0; i < st.N; i++) { const v = st.B[i]; if (v && sideOf(v) === 1 && typeOf(v) !== 6 && !st.SH[i] && VAL[typeOf(v)] >= 320) tg.push(i); }
    tg.sort((a, b) => VAL[typeOf(st.B[b])] - VAL[typeOf(st.B[a])]);
    if (tg.length) {
      const i = tg[0], nm = NAMES[typeOf(st.B[i])];
      S.ewallet -= 45; st.B[i] = 0; st.ID[i] = 0; S.lost++;
      boom(i); sfx('shot'); toast('Enemy airstrike destroyed your ' + nm + '.', 'foe');
      render(); return;
    }
  }
  if (S.ewallet >= 25 && Math.random() < .5) {
    const c = [];
    for (let i = 0; i < st.N; i++) if (st.TR[i] === 0 && st.OW[i] === 2 && !st.B[i] && !st.IC[i] && ((i / st.W) | 0) !== st.H - 1) c.push(i);
    if (c.length) {
      const i = c[(Math.random() * c.length) | 0];
      S.ewallet -= 25; st.B[i] = 21; st.ID[i] = st.nextId++; S.spawn.add(st.ID[i]);
      toast('Enemy reinforcements have arrived.', 'foe'); render();
    }
  }
}

/* ---------- powers ---------- */
function powerTargets(k) {
  const st = S.st, out = [], mine = me(), far = mine === 1 ? 0 : st.H - 1; /* far = the row where your pawns promote */
  for (let i = 0; i < st.N; i++) {
    const v = st.B[i], s = v ? sideOf(v) : 0, t = v ? typeOf(v) : 0;
    if (k === 'reinforce') { if (!v && st.TR[i] === 0 && st.OW[i] === mine && ((i / st.W) | 0) !== far && !(st.IC[i] && st.IC[i] <= S.round + 1)) out.push(i); }
    else if (k === 'fortify') { if (s === mine && !st.SH[i]) out.push(i); }
    else if (k === 'airstrike') { if (v && foeOf(s) && t !== 6 && !st.SH[i] && shown(i)) out.push(i); }
    else if (k === 'mobilize') { if (s === mine && t !== 6 && st.TR[i] === 0) out.push(i); }
    else if (k === 'annex') { if (v && foeOf(s) && t !== 6 && t !== 5 && !(t === 1 && evolveBlocked(i, 1)) && !st.SH[i] && inAnnexReach(st, i, mine) && shown(i)) out.push(i); }
  }
  return out;
}
function armPower(k) {
  if (!S || S.busy || !myTurn() || S.over) return;
  if (!powerOn(k, S.L)) return;
  if (k !== 'mobilize' && !(S.inv[k] > 0)) return openShop();
  if (S.powerUsed) return toast('One Power per turn.');
  if (S.mode && S.mode.power === k) { S.mode = null; S.tgts = []; return render(); }
  S.sel = -1; S.moves = []; S.hint = null;
  if (k === 'blitz') {
    remember(); S.inv.blitz--; S.inv.blitzUsed = (S.inv.blitzUsed || 0) + 1; S.extra = true; S.powerUsed = true; sfx('power');
    toast('Blitz ready. Your next move will not end your turn.', 'gold'); render(); return tutEvent('use:blitz');
  }
  const t = powerTargets(k);
  if (!t.length) return toast('No valid target for ' + POWERS[k].name + '.');
  S.mode = { power: k }; S.tgts = t; render();
}
/* A Pawn on its promotion row has nowhere to go and cannot promote, so it may not become one there. */
function evolveBlocked(i, to) {
  if (to !== 1) return false;
  const st = S.st, last = (st.PD ? st.PD[i] === -1 : me() === 1) ? 0 : st.H - 1;
  return ((i / st.W) | 0) === last;
}
/* True when at least one of your pieces can evolve into something you can pay for. */
function canEvolve() {
  return powerTargets('mobilize').some(i => EVOLVE_TYPES.some(to => {
    const cost = evolvePrice(typeOf(S.st.B[i]), to);
    return cost !== null && cost <= S.wallet && !evolveBlocked(i, to);
  }));
}
function openEvolve(i) {
  const from = typeOf(S.st.B[i]);
  const options = EVOLVE_TYPES.filter(to => to !== from).map(to => {
    const cost = evolvePrice(from, to), blocked = evolveBlocked(i, to);
    return '<button type="button" class="btn ghost" data-act="evolve-piece" data-i="' + i + '" data-t="' + to + '"' +
      (S.wallet < cost || blocked ? ' disabled' : '') + '><span>' + NAMES[to] + '</span><b>' + (blocked ? 'Last row' : cost + ' coins') + '</b></button>';
  }).join('');
  openModal('<div class="menu"><h2>Evolve ' + NAMES[from] + '</h2><p class="fine">You have ' + S.wallet +
    ' coins.</p><div class="evolve-options">' + options + '</div><div class="row">' +
    '<button type="button" class="btn ghost" data-act="cancel-evolve">Cancel</button></div></div>', 'evolve');
}

function closeEvolve() {
  closeModal();
  $('#pw-mobilize')?.focus();
}

function applyPower(k, i, to) {
  if (!S || S.over || S.busy || !myTurn() || S.powerUsed || S.mode?.power !== k || !S.tgts.includes(i)) return;
  const st = S.st, mine = me();
  let cost;
  if (k === 'mobilize') {
    const v = st.B[i];
    cost = v && sideOf(v) === mine ? evolvePrice(typeOf(v), to) : null;
    if (cost === null || S.wallet < cost || evolveBlocked(i, to)) return;
    if (modalKind === 'evolve') closeEvolve();
  }
  remember();
  if (k === 'reinforce') { st.B[i] = mine * 10 + 1; st.ID[i] = st.nextId++; S.spawn.add(st.ID[i]); st.OW[i] = mine; }
  else if (k === 'fortify') { st.SH[i] = 1; }
  else if (k === 'airstrike') { boom(i); st.B[i] = 0; st.ID[i] = 0; }
  else if (k === 'mobilize') { st.B[i] = mine * 10 + to; S.wallet -= cost; }
  else if (k === 'annex') { st.B[i] = mine * 10 + typeOf(st.B[i]); }
  if (k !== 'mobilize') S.inv[k]--;
  S.powerUsed = true; S.mode = null; S.tgts = []; S.hint = null;
  sfx('power'); fxEl(i, 'ping', '', 800);
  render();
  tutEvent('use:' + k);
  const w = winner(st, S.L); if (w) endBattle(w);
}

/* How many of power k the current player can still buy: 3 in stock at most, and p.max in one game if the power has a max. */
function canStock(k) {
  const n = S.inv[k] || 0, max = POWERS[k].max;
  return Math.max(0, Math.min(3 - n, max ? max - n - (S.inv[k + 'Used'] || 0) : 3));
}
const canBuy = k => S.wallet >= POWERS[k].cost && canStock(k) > 0;
function openShop(purchase = '') {
  if (!S || S.paused) return;
  const L = S.L;
  const cards = POWER_ORDER.filter(k => !S.pvp || powerOn(k, L)).map((k, i) => {
    const p = POWERS[k], n = S.inv[k] || 0, locked = !powerOn(k, L);
    return '<div class="shopcard' + (locked ? ' locked' : '') + (purchase === k ? ' purchased' : '') + '" id="shop-' + k + '" style="--i:' + i + '"><span class="pi">' + ic(locked ? 'lock' : p.icon) + '</span>' +
      '<span class="pd"><b>' + p.name + '</b><small>' + (locked ? 'Unlocks in Mission ' + p.at : p.desc) + '</small></span>' +
      (locked ? '' : k === 'mobilize' ? '<span class="pb"><em>Base ' + p.cost + '</em><button class="btn small" data-act="arm-evolve"' +
        (S.powerUsed || !powerTargets(k).length ? ' disabled' : '') + '>Choose piece</button></span>' :
        '<span class="pb"><em>Owned ' + n + '/' + (n + canStock(k)) + '</em><button class="btn small" data-act="buy" data-p="' + k + '"' +
        (canBuy(k) ? '' : ' disabled') + '>' + (p.max && !n && !canStock(k) ? 'Used up' : 'Buy ' + p.cost) + '</button></span>') + '</div>';
  }).join('');
  const ssOwn = !!S.st.sidestep[me()];
  const ssCard = '<div class="shopcard' + (purchase === 'sidestep' ? ' purchased' : '') + '" id="shop-sidestep" style="--i:' + POWER_ORDER.length + '"><span class="pi">' + ic('up') + '</span><span class="pd"><b>Sidestep Orders</b><small>' + (S.pvp ? 'For this game.' : 'Permanent.') + ' A pawn that cannot move forward may step sideways onto empty land.</small></span><span class="pb"><em>' + (ssOwn ? 'Owned' : 'Upgrade') + '</em><button class="btn small" data-act="buy-ss"' + (ssOwn || S.wallet < SS_COST ? ' disabled' : '') + '>' + (ssOwn ? 'Owned' : 'Buy ' + SS_COST) + '</button></span></div>';
  openModal('<div class="shop' + (purchase ? ' purchase-update' : '') + '"><div class="eyebrow">Spend your coins</div><h2>The Armory</h2><div class="wallet">' + ic('coin') + '<b>' + S.wallet + '</b> coins</div>' +
    '<div class="shoplist">' + cards + ssCard + '</div><p class="fine">Use one Power per turn. Powers do not use up your move. Stock up to 3 of a power. Coins and powers last for this game only.</p>' +
    '<div class="row"><button class="btn primary" id="shop-close" data-act="close-shop">Done</button></div></div>', 'shop');
  tutEvent('armory-open'); tutShow();
}
const SS_COST = 30;
/* Outside a two-player game Sidestep Orders stays yours, so it is saved when you pay, not when you win. Undo gives the coins back and takes it away again. */
function keepSidestep() { if (!S.pvp) { P.sidestep = S.st.sidestep[1]; save(); } }
function buySS() {
  if (S.st.sidestep[me()] || S.wallet < SS_COST) return;
  dropRivalUndo(); S.wallet -= SS_COST; S.st.sidestep[me()] = 1; keepSidestep(); sfx('coin'); hud(); openShopKeep('sidestep'); toast('Sidestep Orders bought. Blocked pawns can step sideways.');
}
function buy(k) {
  const p = POWERS[k];
  if (k === 'mobilize') { closeShop(); return armPower(k); }
  if (!canBuy(k)) return;
  dropRivalUndo(); S.wallet -= p.cost; S.inv[k] = (S.inv[k] || 0) + 1; sfx('coin');
  hud(); openShopKeep(k); tutEvent('buy:' + k);
}
function openShopKeep(purchase) { const sc = $('#modal-body').scrollTop; openShop(purchase); $('#modal-body').scrollTop = sc; }
function closeShop() { closeModal(); render(); tutEvent('armory-close'); }

function hint() {
  if (!S || S.pvp || S.busy || S.turn !== 1 || S.over) return;
  const seen = new Map();
  S.trail.forEach(k => seen.set(k, (seen.get(k) || 0) + 1));
  const m = hintMove(S.st, S.L, S.round, seen);
  if (!m) return toast('No moves available.');
  S.sel = -1; S.moves = []; S.mode = null; S.tgts = [];
  const hid = !shown(m.t);
  S.hint = { f: m.f, t: hid ? -1 : m.t };
  const v = S.st.B[m.f];
  toast('Try moving your ' + NAMES[typeOf(v)] + (hid ? '' : m.k === 2 ? ' to fire there' : m.k === 1 ? ' to capture' : ''));
  sfx('ui'); render();
}

/* ---------- end of battle ---------- */
function rememberFallenKing(v, i) {
  if (typeOf(v) === 6 && (S.pvp || isFoe(S.st, sideOf(v)))) S.fallenKing = { v, i };
}

function burstDirection(node, x, y, strength) {
  const angle = Math.atan2(y, x) + (Math.random() - .5) * .7;
  const distance = strength * (1 + Math.random());
  node.style.setProperty('--burst-x', Math.cos(angle) * distance);
  node.style.setProperty('--burst-y', Math.sin(angle) * distance);
  node.style.setProperty('--burst-z', .5 + Math.random() * 2);
  node.style.setProperty('--burst-spin', (Math.random() - .5) * 580);
}

function resultBurst(i, count) {
  const { c, r } = cellXY(i);
  const burst = h('div', 'cell result-burst');
  burst.style.setProperty('--x', c);
  burst.style.setProperty('--y', r);
  for (let j = 0; j < count; j++) {
    const shard = h('i', 'result-shard'), angle = j * 2 * Math.PI / count;
    burstDirection(shard, Math.cos(angle), Math.sin(angle), 2.2);
    burst.appendChild(shard);
  }
  $('#fx-layer').appendChild(burst);
}

/* hero = the side whose pieces celebrate a win: you, or the player who won. */
function playBattleResult(won, reduced, hero = 1) {
  const board = $('#board'), { st } = S, foe = s => S.pvp ? s === 3 - hero : isFoe(st, s);
  const center = Math.floor(st.H / 2) * st.W + Math.floor(st.W / 2);
  const kings = new Set();
  if (won && S.fallenKing) {
    const { v, i } = S.fallenKing, { c, r } = cellXY(i), side = sideOf(v);
    const ghost = h('div', 'cell pc s' + side + ' result-king', '<div class="disc">' + pieceSVG('k') +
      '<span class="token-rim" aria-hidden="true"></span></div>');
    ghost.dataset.t = 6;
    ghost.style.setProperty('--x', c); ghost.style.setProperty('--y', r);
    $('#pc-layer .dead[data-t="6"]')?.remove();
    $('#pc-layer').appendChild(ghost);
    burstDirection(ghost, 0, -1, 1.7);
    kings.add(i);
  }
  for (let i = 0; i < st.N; i++) {
    const { c, r } = cellXY(i), node = S.nodes.get(st.ID[i]);
    if (!won && !reduced) burstDirection(S.sq[i], c - st.W / 2 + .5, r - st.H / 2 + .5, 1.8);
    if (!node) continue;
    if (!won || (typeOf(st.B[i]) === 6 && foe(sideOf(st.B[i])))) {
      node.classList.add(won ? 'result-king' : 'burst-piece');
      if (won) kings.add(i);
      if (!reduced) burstDirection(node, c - st.W / 2 + .5, r - st.H / 2 + .5, 2.7);
    } else if (st.team[sideOf(st.B[i])] === st.team[hero]) {
      node.classList.add('result-winner');
    }
    node.classList.remove('fog');
  }
  if (won) {
    if (!kings.size) {
      /* Won on a goal (flag or pawns), so no King fell. The strongest enemy piece left blows up instead. */
      let lead = -1;
      for (let i = 0; i < st.N; i++) {
        const v = st.B[i];
        if (v && foe(sideOf(v)) && S.nodes.get(st.ID[i]) && (lead < 0 || typeOf(v) > typeOf(st.B[lead]))) lead = i;
      }
      if (lead >= 0) {
        const { c, r } = cellXY(lead), node = S.nodes.get(st.ID[lead]);
        node.classList.add('result-king');
        if (!reduced) burstDirection(node, c - st.W / 2 + .5, r - st.H / 2 + .5, 2.7);
        kings.add(lead);
      } else kings.add(center);
    }
    for (const i of kings) resultBurst(i, reduced ? 0 : 30);
  } else {
    resultBurst(center, reduced ? 0 : 36);
    if (!reduced) {
      resultBurst(Math.floor(st.H / 3) * st.W + Math.floor(st.W / 3), 16);
      resultBurst(Math.floor(2 * st.H / 3) * st.W + Math.floor(2 * st.W / 3), 16);
    }
  }
  board.dataset.result = won ? 'won' : 'lost';
  window.CQ3D?.result?.(won ? 'won' : 'lost');
}

function winReason(st, L) {
  let top = false, ek = false, ep = 0;
  for (let i = 0; i < st.N; i++) {
    const v = st.B[i]; if (!v) continue;
    const s = sideOf(v), t = typeOf(v);
    if (s === 1 && t === 1 && ((i / st.W) | 0) === 0) top = true;
    if (isFoe(st, s) && t === 6) ek = true;
    if (isFoe(st, s) && t === 1) ep++;
  }
  if (L.king && !ek) return [].concat(L.pcs4 || [], L.pcs5 || []).join('').toLowerCase().includes('k') ? 'Every enemy King has fallen.' : 'The enemy King has fallen.';
  if (L.escort && st.B.some((v, i) => v === 10 + TY[L.escort] && ((i / st.W) | 0) === 0)) return 'Your Rook reached the top row.';
  if (L.hold && S.hold >= L.hold) return 'You held every city, port and tower for ' + L.hold + ' turns in a row.';
  if (L.survive && S.round > L.survive) return 'You held out for ' + L.survive + ' turns.';
  if (L.flag && top) return 'Your flag is planted on the top row.';
  if (L.flag && !ep) return 'Every enemy pawn has been captured.';
  if (L.dom) return 'You hold ' + Math.round(L.dom * 100) + '% of the land.';
  return 'The enemy has fallen.';
}
function endBattle(w, why) {
  if (!S || S.over) return;
  S.over = true; S.busy = true; S.sel = -1; S.moves = []; S.mode = null; S.tgts = [];
  setMissionCard(false); setViewChoices(false); hideHudTip();
  if (modalKind && !S.paused) closeModal();
  hideCoach(); render();
  const reduced = reducedMotion.matches;
  if (S.pvp) {
    if (w !== 3) { MUSIC.play('win'); if (window.CR?.resultDelay !== 0) { try { playBattleResult(true, reduced, w); } catch (err) { /* the result must still open */ } } }
    return endDuel(w, why, reduced);
  }
  const L = S.L, won = w === 1;
  const delay = window.CR?.resultDelay ?? (reduced ? 650 : 3000);
  MUSIC.play(won ? 'win' : 'lose');
  if (delay > 0) { try { playBattleResult(won, reduced); } catch (err) { /* the scorecard must still open */ } }
  const sr = P.series[S.li] = P.series[S.li] || { w: 0, l: 0, best: 0 };
  const need = L.bo === 3 ? 2 : 1; /* wins to clear the mission: boss missions are best of 3, the rest are one game */
  let rows = '', stars = 0, cleared = false, failed = false;
  if (won) {
    const bt = S.round <= L.bonus.turns, bl = S.lost <= L.bonus.loss;
    stars = 1 + (bt ? 1 : 0) + (bl ? 1 : 0);
    sr.w++; sr.best = Math.max(sr.best || 0, stars);
    cleared = sr.w >= need;
    const passBonus = cleared ? 30 : 0;
    const gain = S.earned + L.award + (bt ? 15 : 0) + (bl ? 15 : 0) + passBonus;
    const total = P.points + gain;
    const rewards = [
      ['Coins earned in battle', countValue(S.earned, 0, '+'), ''],
      ['Game won', countValue(L.award, 0, '+'), ''],
      [ic(bt ? 'check' : 'close') + 'Won in ' + L.bonus.turns + ' turns or fewer (turn ' + S.round + ')', countValue(bt ? 15 : 0, 0, bt ? '+' : ''), bt ? 'ok' : 'miss'],
      [ic(bl ? 'check' : 'close') + 'Lost ' + L.bonus.loss + ' or fewer pieces (lost ' + S.lost + ')', countValue(bl ? 15 : 0, 0, bl ? '+' : ''), bl ? 'ok' : 'miss']
    ];
    if (cleared) rewards.push([ic('check') + 'Mission cleared', countValue(passBonus, 0, '+'), 'ok']);
    rewards.push(['Score', P.points + ' &rarr; ' + countValue(total, P.points), 'total']);
    rows = rewards.map(([label, amount, cls], i) =>
      '<div class="rrow ' + cls + '" style="--i:' + i + '"><span>' + label + '</span><b>' + amount + '</b></div>').join('');
    P.points = total;
    if (cleared) { P.stars[S.li] = Math.max(P.stars[S.li] || 0, sr.best || 1); }
    if (!cleared) sfx('win');
  } else {
    sr.l++; failed = sr.l >= need; sfx('lose');
  }
  const lastBuilt = S.li === LEVELS.length - 1, last = lastBuilt && LEVELS.length >= TOTAL_LEVELS, next = LEVELS[S.li + 1];
  const score = sr.w + ' to ' + sr.l;
  if (cleared || failed) P.series[S.li] = { w: 0, l: 0, best: cleared ? sr.best : 0 };
  save();
  const boss = L.slot === 7, bo3 = L.bo === 3;
  const title = cleared ? (last ? 'You are a Superpower' : boss ? 'Confrontation won' : 'Mission cleared') : failed ? (bo3 ? 'Series lost' : 'Mission failed') : won ? 'Game won' : (why === 'limit' ? 'Out of time' : 'Game lost');
  const sub = won ? (why === 'limit' ? 'The turn limit passed and you held more land.' : winReason(S.st, L)) : (why === 'limit' ? 'The turn limit passed and the enemy held more land.' : 'Your army was beaten. This game adds nothing to your score.');
  const gameNo = sr.w + sr.l;
  const series = cleared ? 'Series won ' + score + '.' : failed ? 'Series lost ' + score + '. Start the mission again.' : 'Series score ' + score + '. First to 2 wins.';
  let btns = '<button class="btn ghost" data-act="to-map">Mission map</button>';
  if (cleared) btns += (next ? '<button class="btn primary" data-act="next-level">Next mission</button>' : '');
  else if (failed) btns += '<button class="btn primary" data-act="retry">Try the mission again</button>';
  else btns += '<button class="btn primary" data-act="retry">Play game ' + (gameNo + 1) + ' of 3</button>';
  if (cleared) { sfx('fanfare'); if (next) P.justUnlocked = S.li + 1; }
  const flourish = won ? (last && cleared ? ' final-win' : boss ? ' boss-win' : '') : '';
  const battle = S;
  const showResult = () => {
  if (S !== battle) return;
  openModal('<div class="result ' + (won ? 'won' : 'lost') + flourish + '"><div class="eyebrow">Mission ' + L.n + ' &middot; ' + L.name + '</div><h2>' + title + '</h2><p class="story">' + sub + '</p>' +
    (bo3 ? '<div class="seriesbar"><span>Best of 3</span><b>' + score + '</b></div><p class="fine">' + series + '</p>' : '') +
    (won ? '<div class="starrow" role="img" aria-label="' + stars + ' of 3 stars">' + [0, 1, 2].map(k => '<i class="' + (k < stars ? 'on' : '') + '" style="--i:' + k + '">&#9733;</i>').join('') + '</div><div class="rrows">' + rows + '</div>' : '') +
    (cleared && next ? '<div class="unlock"><b>Next: ' + next.name + '</b><span>' + next.news.map(n => n.t).join(', ') + '</span></div>' : '') +
    (cleared && lastBuilt && !last ? '<div class="unlock"><b>More confrontations are coming</b><span>You have cleared every mission built so far.</span></div>' : '') +
    '<div class="row">' + btns + '</div></div>', 'result');
  if (won) {
    resultSparks(!!flourish);
    startModalCounts(160, 70);
  }
  };
  if (delay > 0) setTimeout(showResult, delay); else showResult();
}

/* ---------- coach marks ---------- */
function resolveAnchor(a) {
  if (!a) return null;
  if (a.startsWith('sq:')) { const [r, c] = a.slice(3).split(',').map(Number); return S.sq[r * S.st.W + c] || null; }
  const e = $(a);
  return e && e.getClientRects().length ? e : null;
}
function tutShow() {
  if (!S || !S.tut || !S.tut.on || S.over) return hideCoach();
  if (S.tut.i >= S.L.steps.length) { S.tut.on = false; S.tut.vis = false; hideCoach(); sizeBoard(); render(); return; }
  if (S.turn !== 1 || S.busy) return;
  if (modalKind && modalKind !== 'shop') return;
  const s = S.L.steps[S.tut.i];
  S.tut.vis = true;
  $('#coach').classList.remove('hidden');
  $('#c-title').textContent = s.title || 'Tip';
  $('#c-text').textContent = s.t;
  $('#c-count').textContent = (S.tut.i + 1) + ' of ' + S.L.steps.length;
  $('#c-next').classList.toggle('hidden', s.w !== 'next');
  $('#c-do').classList.toggle('hidden', s.w === 'next');
  placeCoach(); render();
}
function hideCoach() { const c = $('#coach'); if (c) c.classList.add('hidden'); if (S && S.tut) S.tut.vis = false; }
function placeCoach() {
  const s = curStep();
  if (!s) return;
  let t = resolveAnchor(s.a); if (!t && s.fb) t = resolveAnchor(s.fb);
  const ring = $('#ring'), bub = $('#bubble'), arrow = $('#arrow');
  const vw = window.innerWidth, vh = window.innerHeight;
  bub.style.left = '0px'; bub.style.top = '0px';
  const bw = Math.min(bub.offsetWidth || 300, vw - 20), bh = bub.offsetHeight || 140;
  if (t) {
    const r = t.getBoundingClientRect();
    ring.classList.remove('hidden');
    ring.style.left = (r.left - 5) + 'px'; ring.style.top = (r.top - 5) + 'px'; ring.style.width = (r.width + 10) + 'px'; ring.style.height = (r.height + 10) + 'px';
    let below = r.bottom + bh + 22 < vh, top = null;
    const br = $('#board').getBoundingClientRect(), inBoard = r.top >= br.top - 2 && r.bottom <= br.bottom + 2 && r.left >= br.left - 2 && r.right <= br.right + 2;
    if (inBoard) {
      // sit clear of the whole board so the bubble never covers the squares it describes
      const sa = br.top - 8, sb = vh - br.bottom - 8, useBelow = sb >= sa;
      if ((useBelow ? sb : sa) >= bh + 14) { below = useBelow; top = below ? br.bottom + 14 : br.top - bh - 14; }
      else { below = (r.top + r.height / 2) < (br.top + br.height / 2) ? r.bottom + bh + 22 < vh : false; }
    }
    if (top === null) { if (!below && r.top - bh - 22 < 8) below = true; top = below ? r.bottom + 14 : Math.max(8, r.top - bh - 14); }
    const left = clamp(r.left + r.width / 2 - bw / 2, 10, vw - bw - 10);
    bub.style.left = left + 'px'; bub.style.top = top + 'px';
    arrow.className = 'arrow ' + (below ? 'up' : 'down');
    arrow.style.left = clamp(r.left + r.width / 2 - left - 8, 14, bw - 30) + 'px';
    arrow.classList.remove('hidden');
    if (s.pos === 'top') { bub.style.left = ((vw - bw) / 2) + 'px'; bub.style.top = '60px'; arrow.classList.add('hidden'); }
  } else {
    ring.classList.add('hidden'); arrow.classList.add('hidden');
    bub.style.left = ((vw - bw) / 2) + 'px'; bub.style.top = (vh / 2 - bh / 2) + 'px';
  }
}
function tutEvent(name, d) {
  const s = curStep();
  if (!s || s.w === 'next') return;
  let ok = s.w === name;
  const W = S.st.W, has = (arr, idx) => !arr || arr.some(p => p[0] * W + p[1] === idx);
  if (ok && name === 'select') ok = has(s.sel, d.idx);
  if (ok && name === 'move') ok = has(s.mv, d.to);
  if (!ok) return;
  S.tut.i++; S.tut.vis = false; hideCoach();
  setTimeout(tutShow, name === 'move' ? 200 : 450);
}
function tutNext() {
  const s = curStep();
  if (!s || s.w !== 'next') return;
  S.tut.i++; S.tut.vis = false; hideCoach(); sfx('ui');
  setTimeout(() => { tutShow(); render(); }, 250);
}

/* ---------- menus ---------- */
function menuTile(action, icon, label, pressed) {
  return '<button type="button" class="menu-tile" data-act="' + action + '"' +
    (pressed === undefined ? '' : ' aria-pressed="' + pressed + '"') + '><span class="menu-icon icon-' + icon +
    '" aria-hidden="true"></span><span class="tile-label">' + label + '</span></button>';
}

function openMenu(focusAction = 'resume') {
  if (!S || S.over) return;
  const is3D = $('#board').dataset.view === '3d';
  if (!S.paused) {
    S.paused = true;
    if (!history.state?.cqPause) history.pushState({ cqPause: true }, '');
    setMissionCard(false);
    hideHudTip();
    hideCoach();
    $('#scr-game').inert = true;
    if (capEl) capEl.inert = true;
  }
  openModal('<div class="pause-content"><header><h2 id="pause-title">Paused</h2><p>' + (S.pvp ? 'Two players' : 'Mission ' + S.L.n) + ' · ' + S.L.name + '</p></header>' +
    '<button class="btn primary big" data-act="resume">Resume</button><div class="pause-grid">' +
    '<button type="button" class="menu-tile view-tile" data-act="board-view" aria-pressed="' + is3D + '">' +
    '<span class="view-glyph" aria-hidden="true">' + (is3D ? '3D' : '2D') + '</span><span class="tile-label">Board view &middot; tap for ' + (is3D ? '2D' : '3D') + '</span></button>' +
    menuTile('retry', 'restart', 'Restart') +
    (S.pvp ? '' : '<button type="button" class="menu-tile" data-act="country"><span class="menu-icon flagic" aria-hidden="true">' + flagSVG(country().code) +
    '</span><span class="tile-label">Country</span></button>' +
    menuTile('to-map', 'map', 'Mission map')) +
    menuTile('to-home', 'home', 'Home') +
    menuTile('rules', 'rules', 'How to play') +
    (S.pvp ? '' : menuTile('tips', 'tips', S.tut.on ? 'Tips on' : 'Tips off', S.tut.on)) +
    menuTile('sound', 'sound', P.muted ? 'Sound off' : 'Sound on', !P.muted) +
    menuTile('music', 'music', P.musicMuted ? 'Music off' : 'Music on', !P.musicMuted) +
    menuTile('camera-reset', 'camera', 'Camera reset') + '</div></div>', 'pause');
  $('#modal-body').setAttribute('aria-labelledby', 'pause-title');
  $('[data-act="' + focusAction + '"]', $('#modal-body')).focus();
}

function resumeBattle(fromHistory = false) {
  const battle = S;
  if (!battle?.paused) return;
  battle.paused = false;
  if (!fromHistory && history.state?.cqPause) history.back();
  closeModal();
  $('#scr-game').inert = false;
  if (capEl) capEl.inert = false;
  $('#btn-menu').focus();
  sizeBoard();
  tutShow();
  if (!battle.tut.vis) render();
  const steps = battle.pausedSteps || [];
  battle.pausedSteps = [];
  steps.forEach(step => step());
}

function battleStep(fn) {
  const battle = S;
  return () => {
    if (S !== battle || !battle || battle.over) return;
    if (battle.paused) (battle.pausedSteps ||= []).push(fn);
    else fn();
  };
}

function openSettings() {
  homeOpener = '#btn-settings';
  $('#scr-title').inert = true;
  openModal('<div class="settings-content"><div class="mission-head"><h2 id="settings-title">Settings</h2>' +
    '<button class="iconbtn" type="button" data-act="close" aria-label="Close settings">&times;</button></div>' +
    '<div class="menulist">' + (isOwner() ? '<button id="btn-dev" class="btn ghost" data-act="mission-select">Mission select (test)</button>' : '') +
    '<button id="btn-reset" class="btn ghost" data-act="reset">Reset progress</button></div></div>', 'settings');
  $('#modal-body').setAttribute('aria-labelledby', 'settings-title');
  $(isOwner() ? '#btn-dev' : '#btn-reset').focus();
}

function openRules() {
  if (!S) return;
  const L = S.L;
  openModal('<div class="menu"><div class="eyebrow">How to play</div><h2>' + L.name + '</h2>' +
    '<div class="goal"><b>' + (S.pvp ? 'Goal' : 'Mission') + '</b><span>' + L.goal + '</span></div>' +
    '<p class="fine">' + turnLimitText(L) + '</p>' +
    '<h3>What you can use</h3><div class="bcards">' + L.news.map((n, i) => '<div class="bcard" style="--i:' + i + '">' + newsIcon(n.k) + '<span><b>' + n.t + '</b><small>' + countBriefNumbers(n.d) + '</small></span></div>').join('') + '</div>' +
    '<p class="fine">Tap a piece, then a green dot to move. A red ring is a capture. Every land square you step on becomes yours and earns coins.</p>' +
    '<div class="row"><button class="btn primary" data-act="rules-back">Back</button></div></div>', 'menu');
  startModalCounts(120, 65);
}

/* ---------- wiring ---------- */
function setMissionCard(open) {
  $('#mission-card').hidden = !open;
  $('#obj').setAttribute('aria-expanded', String(open));
  $('#meter-toggle').setAttribute('aria-expanded', String(open));
  if (open) { hideHudTip(); setViewChoices(false); }
}

function setViewChoices(open) {
  $('#view-choices').hidden = !open;
  $('#hud-view').setAttribute('aria-expanded', String(open));
}

function closeViewChoices() {
  setViewChoices(false);
  $('#hud-view').focus();
}

let activeHudTip = null;
function hideHudTip() {
  if (activeHudTip) activeHudTip.hidden = true;
  activeHudTip = null;
}

function wireHud() {
  const card = $('#mission-card'), game = $('#scr-game');
  const choices = $('#view-choices');
  $('#hud-view').onclick = () => {
    if (!S || S.over) return;
    setMissionCard(false);
    setViewChoices(choices.hidden);
    if (!choices.hidden) $('[aria-pressed="true"]', choices).focus();
  };
  choices.onclick = e => {
    const button = e.target.closest('[data-view-choice]');
    if (!button || S?.over) return;
    const view = button.dataset.viewChoice;
    if (view === 'reset') resetBoardCamera();
    else toggleBoardView(view);
    closeViewChoices();
    sizeBoard();
  };
  let opener = null, swipeY = null;
  for (const button of [$('#obj'), $('#meter-toggle')]) {
    button.onclick = () => { opener = button; setMissionCard(card.hidden); };
  }
  const closeCard = () => { setMissionCard(false); opener?.focus(); };
  $('#mission-close').onclick = closeCard;
  card.addEventListener('touchstart', e => { swipeY = card.scrollTop === 0 ? e.touches[0].clientY : null; }, { passive: true });
  card.addEventListener('touchend', e => {
    if (swipeY !== null && swipeY - e.changedTouches[0].clientY > 45 && card.scrollTop === 0) closeCard();
    swipeY = null;
  }, { passive: true });
  game.addEventListener('click', e => {
    if (!e.target.closest('.battle-hud') || e.target.closest('#btn-menu')) setMissionCard(false);
    if (!e.target.closest('#hud-view, #view-choices')) setViewChoices(false);
    if (!e.target.closest('[data-hud-tip]')) hideHudTip();
  }, true);
  for (const button of $$('[data-hud-tip]')) {
    const tip = document.getElementById(button.getAttribute('aria-describedby'));
    const showTip = () => { hideHudTip(); activeHudTip = tip; tip.hidden = false; };
    button.addEventListener('focus', showTip);
    button.addEventListener('click', showTip);
    button.addEventListener('blur', () => { if (activeHudTip === tip) hideHudTip(); });
  }
}

function wire() {
  if (typeof window.CQ3D?.init === 'function') window.CQ3D.init($('#board'));
  let boardView = '3d';
  try { if (localStorage.getItem(BOARD_VIEW_KEY) === '2d') boardView = '2d'; } catch (e) { /* storage may be blocked */ }
  loadBoardCamera();
  setBoardView(boardView);
  wireHud();
  const board = $('#board');
  board.addEventListener('click', onBoardTap);
  board.addEventListener('keydown', boardKey);
  board.addEventListener('pointerdown', startBoardDrag);
  window.addEventListener('pointermove', moveBoardDrag);
  window.addEventListener('pointerup', finishBoardDrag);
  window.addEventListener('pointercancel', finishBoardDrag);
  $('#btn-play').onclick = () => {
    sfx('ui');
    const go = () => loader(() => {
      renderMap(); show('scr-map');
      const i = LEVELS.findIndex((_, i) => !(P.stars[i] > 0));
      if (i !== -1 && hasCampaignProgress()) openBriefing(i);
    });
    if (!P.seen) openNationSetup(() => { P.seen = true; save(); go(); });
    else go();
  };
  $('#btn-sound').onclick = () => {
    P.muted = P.musicMuted = !(P.muted && P.musicMuted);
    save(); renderTitle(); MUSIC.sync(); sfx('ui');
  };
  $('#btn-duel').onclick = () => { sfx('ui'); openDuels(); };
  $('#btn-settings').onclick = openSettings;
  $('#map-back').onclick = () => { sfx('ui'); loader(() => { renderTitle(); show('scr-title'); }, 600); };
  $('#nation-card').onclick = () => openNationSetup(() => { renderMap(); });
  $('#btn-menu').onclick = () => openMenu();
  $('#undo').onclick = undo;
  $('#hint').onclick = hint;
  $('#danger').onclick = () => { S.danger = !S.danger; render(); };
  $('#armory').onclick = () => { if (!S || S.over) return; if (!armOpen()) return toast('The Armory opens at ' + ARM_MIN + ' coins. You have ' + S.wallet + '.'); if (S.busy || !myTurn()) return toast('Wait for your turn to open the Armory.'); openShop(); };
  $('#powers').addEventListener('click', e => { const b = e.target.closest('.pw'); if (b) armPower(b.dataset.p); });
  $('#regions').addEventListener('click', e => { const b = e.target.closest('.rchip'); if (!b) return; const k = +b.dataset.k; S.regHL = S.regHL === k ? -1 : k; render(); });
  $('#c-next').onclick = tutNext;
  $('#c-skip').onclick = () => { S.tut.on = false; hideCoach(); sizeBoard(); render(); toast('Tips off. Open the menu to turn them back on.'); };
  $('#modal').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (S?.leaving) return;
    if (!b) {
      const lockedIcon = e.target.closest('.shopcard.locked')?.querySelector('.pi');
      if (lockedIcon && !reducedMotion.matches) {
        lockedIcon.classList.add('lock-tap');
        lockedIcon.onanimationend = lockedIcon.onanimationcancel = () => lockedIcon.classList.remove('lock-tap');
      }
      if (e.target.id === 'modal') {
        if (S?.paused) resumeBattle();
        else if (modalKind === 'evolve') closeEvolve();
        else if (modalKind === 'brief' || modalKind === 'menu') { closeModal(); tutShow(); }
      }
      return;
    }
    const a = b.dataset.act;
    if (modalKind === 'result' || a === 'deploy') stopModalMotion();
    if (modalKind === 'pause') {
      const armed = $('[data-confirm]', $('#modal-body'));
      if (armed && armed !== b) { $('.tile-label', armed).textContent = armed.dataset.confirm; delete armed.dataset.confirm; }
      if ((a === 'retry' || a === 'to-home') && !b.dataset.confirm) {
        const label = $('.tile-label', b);
        b.dataset.confirm = label.textContent;
        label.textContent = a === 'retry' ? 'Tap again to restart' : 'Tap again to go home';
        return;
      }
      if (a === 'to-home' || a === 'to-map') S.leaving = true;
    }
    if (a === 'close') { closeModal(); if (S && S.tut) tutShow(); }
    else if (a === 'resume') resumeBattle();
    else if (a === 'deploy') { const i = +b.dataset.i, L = LEVELS[i]; curtain('Mission ' + L.n, L.name, () => startBattle(i), { music: 'build', L }); }
    else if (a === 'buy') buy(b.dataset.p);
    else if (a === 'arm-evolve') buy('mobilize');
    else if (a === 'evolve-piece' && modalKind === 'evolve') applyPower('mobilize', +b.dataset.i, +b.dataset.t);
    else if (a === 'cancel-evolve') closeEvolve();
    else if (a === 'close-shop') closeShop();
    else if (a === 'to-map') loader(() => { closeModal(); S = null; renderMap(); show('scr-map'); });
    else if (a === 'to-home') loader(() => { closeModal(); S = null; renderTitle(); show('scr-title'); });
    else if (a === 'install-ok') closeModal();
    else if (a === 'duel') { DUEL.score = { 1: 0, 2: 0 }; startDuel(+b.dataset.i, 1); }
    else if (a === 'rematch') startDuel(DUEL.i, 3 - S.first);
    else if (a === 'retry' && S.pvp) startDuel(DUEL.i, S.first);
    else if (a === 'retry') {
      const restart = () => {
        const i = S.li, L = LEVELS[i], sr = P.series[i] || { w: 0, l: 0 };
        curtain('Mission ' + L.n + ' &middot; ' + L.name, L.bo === 3 ? 'Game ' + (sr.w + sr.l + 1) + ' of 3' : 'Try again', () => { closeModal(); S = null; startBattle(i); }, { music: 'build', L });
      };
      /* From the pause menu, Back returns to it; from the result sheet there is nothing to go back to. */
      openCountryPicker('Restart mission', restart, { leave: true, cancel: modalKind === 'pause' ? () => openMenu('retry') : null });
    }
    else if (a === 'country') openCountryPicker('Done', () => openMenu('country'), { keep: true, cancel: () => openMenu('country') });
    else if (a === 'country-cancel') { const cb = countryCtx?.cancel; countryCtx = null; openNationSetup.then = null; if (cb) cb(); }
    else if (a === 'next-level') { const i = S.li + 1, L = LEVELS[i]; curtain('Next stage', 'Mission ' + L.n + ': ' + L.name, () => { closeModal(); S = null; renderMap(); openBriefing(i); show('scr-map'); }, { cls: 'next', hold: 900, music: 'lift' }); }
    else if (a === 'rules') openRules();
    else if (a === 'rules-back') openMenu('rules');
    else if (a === 'tips') { S.tut.on = !S.tut.on; if (S.tut.on) S.tut.i = 0; openMenu(a); }
    else if (a === 'sound') { P.muted = !P.muted; save(); renderTitle(); openMenu(a); }
    else if (a === 'music') { P.musicMuted = !P.musicMuted; save(); MUSIC.sync(); openMenu(a); }
    else if (a === 'camera-reset') { resetBoardCamera(); toast('Camera reset.'); }
    else if (a === 'board-view') { toggleBoardView(); openMenu(a); }
    else if (a === 'settings-back') openSettings();
    else if ((a === 'mission-select' || a.startsWith('dev-')) && !isOwner()) return;
    else if (a === 'mission-select') openDev();
    else if (a === 'reset') {
      openModal('<div class="menu"><h2>Reset progress?</h2><p class="story">This clears your stars, score and upgrades. It cannot be undone.</p><div class="row"><button class="btn ghost" data-act="settings-back">Cancel</button><button class="btn danger" data-act="reset-ok">Reset everything</button></div></div>', 'menu');
    }
    else if (a === 'reset-ok') {
      Object.assign(P, { sidestep: 0, points: 0, stars: [], series: {} });
      save(); renderTitle(); openSettings();
    }
    else if (a === 'dev-play') { const i = +b.dataset.i; closeModal(); S = null; startBattle(i, { dev: true }); }
    else if (a === 'dev-unlock') { LEVELS.forEach((_, i) => { P.stars[i] = P.stars[i] || 1; }); save(); toast('All missions unlocked.'); }
    else if (a === 'dev-points') { DEV.coins += 200; toast('+200 coins (applies to the next battle).'); }
    else if (a === 'dev-powers') { POWER_ORDER.filter(k => k !== 'mobilize').forEach(k => { DEV.inv[k] = POWERS[k].max || 3; }); toast('A full stock of each stockable power (applies to the next battle).'); }
    else if (a === 'buy-ss') buySS();
    else if (a === 'brief-next') { BR.p++; renderBrief(); }
    else if (a === 'brief-back') { BR.p--; renderBrief(); }
    else if (a === 'name-ok') { const v = ($('#name-input').value || '').trim(); if (!v) { $('#name-err').classList.remove('hidden'); $('#name-input').setAttribute('aria-invalid', 'true'); $('#name-input').focus(); return; } P.name = v.slice(0, 20); save(); openCountryStep(); }
    else if (a === 'custom-country') openCustomCountry();
    else if (a === 'country-back') { openCountryStep(); $('[data-act="custom-country"]').focus(); }
    else if (a === 'nation-ok') {
      /* Done from the Pause picker swaps the sheet back to Pause. Closing it would step browser history and resume the battle. */
      const keep = !!countryCtx?.keep && !!S?.paused;
      if (countryCtx?.leave && S) S.leaving = true;
      save(); if (!keep) closeModal(); applyColor();
      const cb = openNationSetup.then; openNationSetup.then = null; countryCtx = null; if (cb) cb();
    }
  });
  $('#modal').addEventListener('click', e => {
    const restore = e.target.closest('.ctry[data-restore]');
    if (restore && P.customNation) {
      P.nation = validNation(P.customNation);
      applyColor(); save(); renderNationCard();
      openCountryStep(); $('.ctry.on').focus();
      return;
    }
    const c = e.target.closest('.ctry[data-c]');
    if (c) {
      const wasCustom = P.nation.code === 'CUSTOM';
      P.nation = { code: c.dataset.c };
      applyColor(); save(); renderNationCard();
      if (wasCustom) { openCountryStep(); $('.ctry.on').focus(); }
      else $$('.ctry').forEach(x => x.classList.toggle('on', x === c));
      return;
    }
    const av = e.target.closest('.avb[data-a]');
    if (av) { P.avatar = { t: 'preset', i: +av.dataset.a }; $$('.avb').forEach(x => x.classList.toggle('on', x === av)); save(); }
  });
  $('#modal').addEventListener('change', e => { if (e.target.id === 'av-file') pickFile(e.target.files[0]); });
  window.addEventListener('popstate', e => {
    if (S?.paused && !S.leaving && !e.state?.cqPause) resumeBattle(true);
  });
  window.addEventListener('keydown', e => {
    if (S?.paused && e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    if (e.key !== 'Escape' || S?.leaving) return;
    if (S?.paused) resumeBattle();
    else if (modalKind === 'shop') closeShop();
    else if (modalKind === 'evolve') closeEvolve();
    else if (modalKind === 'setup' && countryCtx && !countryCtx.cancel) return; /* result-sheet restart picker: no Back, so Escape must not strand the player */
    else if (modalKind && modalKind !== 'result') closeModal();
    else if (activeHudTip) hideHudTip();
    else if (!$('#view-choices').hidden) closeViewChoices();
    else if (!$('#mission-card').hidden) { setMissionCard(false); $('#obj').focus(); }
  });
}

/* ---------- install to home screen ---------- */
let deferredInstall = null;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function syncInstallBtn() { $('#btn-install').classList.toggle('hidden', isStandalone()); }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; syncInstallBtn(); });
window.addEventListener('appinstalled', () => { deferredInstall = null; syncInstallBtn(); toast('chesQwest is on your home screen.', 'gold'); });
function installApp() {
  sfx('ui');
  if (deferredInstall) { const d = deferredInstall; deferredInstall = null; d.prompt(); d.userChoice.finally(syncInstallBtn); return; }
  const guide = isIOS()
    ? 'In Safari, tap <b>Share</b>, then <b>Add to Home Screen</b> and <b>Add</b>.'
    : 'Open your browser menu and choose <b>Install app</b> or <b>Add to Home Screen</b> if available.';
  openModal('<div class="menu"><div class="eyebrow">Install</div><h2>Add to Home Screen</h2>' +
    '<p class="fine">' + guide + '</p>' +
    '<div class="row"><button class="btn primary" data-act="install-ok">Got it</button></div></div>', 'menu');
}
$('#btn-install').onclick = installApp; syncInstallBtn();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});

MUSIC.muted = () => !!P.musicMuted;
MUSIC.info = songInfo;
load();
P.musicMuted ??= P.muted;
applyColor(); wire(); renderTitle(); show('scr-title');
window.CR = { resultDelay: null, get S() { return S; }, get P() { return P; }, startBattle, tapCell, enemyTurn, render, endBattle, openShop, buy, armPower, afterPlayerAction, tutNext, openBriefing, renderMap };
