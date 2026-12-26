/* chesQwest mission briefing: one screen before each mission.
   1. The face-off: two flags crash together and a voice says "Israel will face China". A tap skips it.
   2. The example: demo.js plays the mission on its own board, with one short line of text at a time.
   Deploy works at any moment. ui.js calls openBriefing() and stopBrief(). */
let BR = { i: 0, step: 0, beats: [] };
const announced = new Set();                                     /* missions that had their face-off since the page was opened */
const LONG_NAMES = { US: 'the United States', GB: 'the United Kingdom' };
const spokenName = c => LONG_NAMES[c.code] || c.name;
const capital = s => s[0].toUpperCase() + s.slice(1);

/* who else is on the board, in one sentence ('' in a mission with two armies) */
function othersLine(L) {
  const team = s => (L.teams && L.teams[s]) || s, extra = [L.pcs4 && 4, L.pcs5 && 5].filter(Boolean), rivals = extra.filter(s => team(s) > 2).length;
  const parts = [];
  if (extra.some(s => team(s) === 1)) parts.push('An ally fights on your side.');
  if (extra.some(s => team(s) === 2)) parts.push('Another army joins the enemy.');
  if (rivals) parts.push(rivals === 1 ? 'Another army wants the same land.' : 'Two more armies want the same land.');
  return parts.join(' ');
}

/* ---------- the recorded announcer ----------
   One short file for each part of the sentence, in audio/voice. They play through the sound effects context of ui.js.
   A country that the player made has no file: then the device voice below speaks. */
const OTHER_CLIPS = { 'An ally fights on your side.': 'other-ally', 'Another army joins the enemy.': 'other-joins', 'Another army wants the same land.': 'other-rival', 'Two more armies want the same land.': 'other-rivals' };
const CLIPS = {
  bufs: {}, srcs: [],
  names(me, foe, tail) { return ['me-' + me.code.toLowerCase(), 'will-face', 'foe-' + foe.code.toLowerCase()].concat(Object.keys(OTHER_CLIPS).filter(t => tail.includes(t)).map(t => OTHER_CLIPS[t])); },
  can(me) { return !P.muted && me.code !== 'CUSTOM' && !!(window.AudioContext || window.webkitAudioContext) && !!window.fetch; },
  load(name) {
    return this.bufs[name] || (this.bufs[name] = fetch('audio/voice/' + name + '.mp3').then(r => { if (!r.ok) throw new Error('voice ' + r.status); return r.arrayBuffer(); })
      .then(data => new Promise((ok, no) => AC.decodeAudioData(data, ok, no)))
      .catch(e => { delete this.bufs[name]; throw e; }));
  },
  /* play the parts one after the other. Returns the start of each part and the end, in milliseconds. */
  play(list) {
    const t0 = AC.currentTime + .06, starts = [];
    let t = 0;
    this.stop();
    for (const buffer of list) {
      const s = AC.createBufferSource();
      s.buffer = buffer; s.connect(AC.destination); s.start(t0 + t);
      this.srcs.push(s); starts.push(60 + t * 1000); t += buffer.duration;
    }
    return { starts, end: 60 + t * 1000 };
  },
  stop() { this.srcs.splice(0).forEach(s => { try { s.stop(); } catch (e) { /* already stopped */ } }); }
};

/* ---------- the voice ----------
   The device's own speech, for a country that the player made and for when the clips cannot play. A voice that needs the internet is the last choice,
   and it never gets a country name that the player typed. */
const VOICE = {
  run: 0,                                                      /* goes up at each stop: some browsers still send events for words that were cancelled */
  api: typeof window !== 'undefined' && window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null,
  pick(privateText) {
    const list = this.api.getVoices().filter(v => /^en/i.test(v.lang) && (v.localService || !privateText));
    const score = v => (v.localService ? 4 : 0) + (/daniel|george|ryan|arthur|oliver|james|guy|david|mark|alex|male/i.test(v.name) && !/female/i.test(v.name) ? 3 : 0) + (/gb/i.test(v.lang) ? 1 : 0);
    return list.sort((a, b) => score(b) - score(a))[0] || null;
  },
  /* say the lines one after the other. onLine(k) runs when line k starts, onEnd when the last one is finished. */
  say(lines, privateText, onLine, onEnd) {
    this.stop();
    const voice = !P.muted && this.api && this.pick(privateText);
    if (!voice) return false;
    const run = this.run, live = f => () => { if (run === this.run) f(); };
    lines.forEach((text, k) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.rate = .88; u.pitch = .72; u.volume = 1;
      u.onstart = live(() => onLine(k));
      if (k === lines.length - 1) u.onend = live(onEnd);
      this.api.speak(u);
    });
    return true;
  },
  stop() { this.run++; CLIPS.stop(); if (this.api) this.api.cancel(); }
};
/* browsers load the list of voices late: ask for it once at the start */
if (VOICE.api) VOICE.api.getVoices();

/* ---------- the face-off ---------- */
let faceTimers = [], faceDone = null;
function faceOffHTML(L) {
  const me = country(), foe = foeCountry(L), side = (c, cls) => '<div class="fo-side ' + cls + '"><i class="fo-flag">' + flagSVG(c.code).replace('"none"', '"xMidYMid slice"') + '</i><b' + (c.name.length > 11 ? ' class="long"' : '') + '>' + escapeHTML(c.name) + '</b></div>';
  return '<div class="faceoff" role="img" aria-label="' + escapeHTML(capital(spokenName(me)) + ' will face ' + spokenName(foe)) + '">' + side(me, 'fo-me') + side(foe, 'fo-foe') +
    '<div class="fo-mid"><span>will face</span></div><i class="fo-spark"></i><p class="fo-sub"><b>Mission ' + L.n + ': ' + L.name + '</b>' + (othersLine(L) ? '<small>' + othersLine(L) + '</small>' : '') + '</p></div>' +
    '<button type="button" class="fo-skip" data-act="brief-skip" aria-label="Skip. ' + escapeHTML(capital(spokenName(me)) + ' will face ' + spokenName(foe) + '. ' + othersLine(L)).trim() + '">Skip</button>';
}
/* The picture follows the voice: each part appears when its words start. With no voice, a clock does it. */
function playFaceOff(L, then) {
  const me = country(), foe = foeCountry(L), box = $('.faceoff'), tail = othersLine(L);
  let at = -1, over = false;
  const later = (f, ms) => faceTimers.push(setTimeout(f, ms));
  const reveal = k => {
    if (over) return;
    while (at < k) {
      at++;
      if (at === 0) { box.classList.add('a'); sfx('slam'); }
      if (at === 1) { box.classList.add('b'); sfx('drum'); }
      if (at === 2) { box.classList.add('c'); sfx('clash'); }
      if (at === 3) box.classList.add('d');
    }
  };
  const end = () => { if (over) return; over = true; faceDone = null; CLIPS.stop(); clearFace(); then(); };   /* a phone call can leave clips that would play later */
  faceDone = end;
  const clock = () => { if (over) return; [120, 900, 1500, 2200].forEach((ms, k) => later(() => reveal(k), ms)); later(end, tail ? 5000 : 3700); };
  MUSIC?.duck?.(true);
  const lines = [capital(spokenName(me)), 'will face', spokenName(foe) + '!'].concat(tail || []);
  const speakDevice = () => {
    let started = false;
    const spoken = VOICE.say(lines, me.code === 'CUSTOM', k => { started = true; reveal(k); if (k === 2) later(() => reveal(3), 700); }, () => later(end, 700));
    if (!spoken) clock();
    else {
      /* some browsers accept the words and then say nothing, or stop half way */
      later(() => { if (!started) { VOICE.stop(); clock(); } }, 1200);
      later(() => reveal(3), 6500);
      later(end, 10000);
    }
  };
  if (!CLIPS.can(me)) { speakDevice(); return; }
  /* the recorded voice, when its files are ready in time and sound is allowed */
  let chosen = false;
  const choose = f => { if (!chosen && !over && faceDone === end) { chosen = true; f(); } };
  later(() => choose(speakDevice), 1500);
  const awake = wakeSound();
  Promise.all(CLIPS.names(me, foe, tail).map(n => CLIPS.load(n))).then(list => awake.then(() => list)).then(list => choose(() => {
    if (AC.state !== 'running') { speakDevice(); return; }
    let times;
    try { times = CLIPS.play(list); } catch (e) { CLIPS.stop(); speakDevice(); return; }
    const { starts, end: stop } = times;
    starts.slice(0, 3).forEach((ms, k) => later(() => reveal(k), ms));
    later(() => reveal(3), starts[3] || starts[2] + 700);
    later(end, stop + 350);
  })).catch(() => choose(speakDevice));
}
function clearFace() {
  faceTimers.forEach(clearTimeout); faceTimers = [];
  MUSIC?.duck?.(false);
}
/* called for each change of sheet and on Deploy */
function stopBrief() {
  if (faceDone) VOICE.stop();
  faceDone = null; clearFace();
  DEMO.stop();
}
function skipFaceOff() { const f = faceDone; if (f) { VOICE.stop(); f(); } }

/* ---------- the screen ---------- */
function openBriefing(i) {
  BR = { i, step: 0, beats: DEMO.plan(LEVELS[i]) };
  renderBrief();
  if (announced.has(i)) startDemo(); else showFaceOff();
}
function showFaceOff() {
  const L = LEVELS[BR.i];
  DEMO.stop();
  announced.add(BR.i);
  $('.fo-layer')?.remove();                      /* one that is still fading away */
  const layer = h('div', 'fo-layer');
  layer.innerHTML = faceOffHTML(L);
  /* the page behind it cannot be reached with the keyboard, and a screen reader gets the announcement with the Skip button */
  const page = [...$('.brief').children], hide = on => page.forEach(e => { e.inert = on; });
  hide(true);
  $('.brief').appendChild(layer);
  $('.fo-skip').focus({ preventScroll: true });
  layer.onclick = skipFaceOff;
  const done = () => {
    const held = layer.contains(document.activeElement);
    hide(false);
    if (held) $('.bname').focus({ preventScroll: true });
    layer.classList.add('gone');
    setTimeout(() => layer.remove(), motionOn() ? 420 : 0);
    startDemo();
  };
  /* after a win the curtain still covers the screen: wait until it opens */
  const begin = () => { if ($('.curtain:not(.out)')) faceTimers.push(setTimeout(begin, 80)); else playFaceOff(L, done); };
  begin();
}
function startDemo() {
  if (!$('.dfilm')) return;
  const L = LEVELS[BR.i], root = getComputedStyle(document.documentElement), steps = $$('.dstep'), say = $('.dsay span'), head = $('.dsay b');
  startModalCounts(120, 80);
  const text = t => { say.textContent = t; };
  const ok = DEMO.play($('.dfilm'), L, {
    beats: BR.beats, mine: root.getPropertyValue('--me').trim(), rim: root.getPropertyValue('--me-a').trim(), font: root.getPropertyValue('--display').trim() || 'sans-serif',
    onText: text,
    onBeat(k) {
      BR.step = k; head.textContent = BR.beats[k].head;
      steps.forEach((b, q) => { b.classList.toggle('past', q < k); if (q === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); b.style.setProperty('--fill', q < k ? 1 : 0); });
    },
    onProgress(k, u) { steps[k]?.style.setProperty('--fill', u.toFixed(3)); }
  });
  if (!ok) { $('.demo').classList.add('plain'); text(BR.beats[0]?.lines.join(' ') || L.brief); }   /* no canvas: the words alone still explain the mission */
}
const stepLabel = b => b.tag === 'Your mission' ? 'Goal' : b.tag === 'Another way to win' ? (b.icon === 'dom' ? 'Or land' : b.icon === 'k' ? 'Or the King' : 'Or top row') : b.head;
function renderBrief() {
  const L = LEVELS[BR.i], beats = BR.beats, one = beats[0];
  openModal('<div class="brief" data-theme="' + L.theme + '">' +
    '<div class="btop"><span class="bh-num">Mission ' + (L.n < 10 ? '0' : '') + L.n + '<small> / ' + TOTAL_LEVELS + '</small></span>' + vsLine(L) + '</div>' +
    '<h2 class="bname" tabindex="-1">' + L.name + '</h2>' +
    '<div class="demo"><div class="dsteps">' + beats.map((b, k) => '<button type="button" class="dstep" data-act="demo-step" data-k="' + k + '" aria-label="Example ' + (k + 1) + ': ' + escapeHTML(b.head) + '"><span>' + stepLabel(b) + '</span></button>').join('') + '</div>' +
    '<div class="dstage"><canvas class="dfilm" aria-hidden="true"></canvas><span class="dtag">Example</span></div>' +
    '<p class="dsay" aria-hidden="true"><b>' + (one ? one.head : L.name) + '</b><span></span></p>' +
    '<ol class="vh">' + beats.map(b => '<li>' + escapeHTML(b.head) + '. ' + escapeHTML(b.lines.join(' ')) + '</li>').join('') + '</ol></div>' +
    '<p class="goalhit"><small>To win</small>' + countBriefNumbers(L.goalShort) + '</p>' +
    '<div class="stats"><div class="stat series" style="--i:0">' + (L.bo === 3 ? '<b><span>Best of ' + countValue(L.bo) + '</span></b><span>Win ' + countValue(2) + ' games</span>' : '<b>One game</b><span>Win to clear it</span>') + '</div>' +
    '<div class="stat" style="--i:1"><b>' + ic('star') + ' ' + countValue(L.bonus.turns) + '</b><span>turns or fewer</span></div>' +
    '<div class="stat" style="--i:2"><b>' + ic('star') + ' ' + countValue(L.bonus.loss) + '</b><span>piece' + (L.bonus.loss === 1 ? '' : 's') + ' lost or fewer</span></div></div>' +
    '<div class="row"><button class="btn ghost" data-act="close">Back</button><button class="btn primary" data-act="deploy" data-i="' + BR.i + '">Deploy</button></div></div>', 'brief');
}
/* The enemy country for a mission. It is fixed per mission and never the same as yours. */
function foeCountry(L) {
  const pool = COUNTRIES.filter(c => c.code !== P.nation.code);
  return pool[(L.n * 7 + 3) % pool.length];
}
/* the two flags at the top of the briefing. A tap plays the face-off again. */
function vsLine(L) {
  const me = country(), foe = foeCountry(L);
  return '<button type="button" class="bvs" data-act="brief-again" aria-label="' + escapeHTML(me.name) + ' versus ' + escapeHTML(foe.name) + '. Play the announcement again.">' +
    '<span>' + flagSVG(me.code) + '<b>' + escapeHTML(me.name) + '</b></span><em>vs</em>' +
    '<span>' + flagSVG(foe.code) + '<b>' + escapeHTML(foe.name) + '</b></span></button>';
}
