/* chesQwest soundtrack. One Mozart track, "One King Standing", cut into cues.
   Times are seconds inside each file.
   cq-a.mp3 = the original track from 0 to 95 s.
   cq-b.mp3 = the original track from 149 to 208 s (so original time minus 149).
   cq-c.mp3 = the original track from 94 to 149 s (so original time minus 94).
   Original layout: intro 0-13, verse 13-36, build 36-51, chorus 52-84, break 84-94, verse 2 94-117,
   chorus 2 117-149, bridge 150-174, final chorus 174-208.
   Each place in the game has its own part of the song, so no short loop plays for long. */
const MUSIC = (() => {
  const FILES = { a: 'audio/cq-a.mp3', b: 'audio/cq-b.mp3', c: 'audio/cq-c.mp3' };
  const XF = .5;                     /* crossfade between two parts of one cue, in seconds */
  /* one part of a cue: file, start, end. "far" pushes the singer back (see backdrop), for music under the play */
  const P = (f, a, b, far) => ({ f, a, b, far: !!far });
  const CUES = {
    /* home screen: the song from its first note up to the chorus, then verse and build again */
    title:  { segs: [P('a', 0, 51), P('a', 13, 51)], wrap: 1, vol: .85, xf: .6 },
    /* mission map: each kind of theatre has its own music */
    map:    { vol: .6, xf: 1.5, pick: i => i.domain || 'land', of: {
      land:  { segs: [P('c', 0, 23), P('a', 84.5, 94.2), P('a', 13, 36)], wrap: 0 },
      sea:   { segs: [P('a', 52, 84, 1), P('a', 3, 13)], wrap: 0 },
      air:   { segs: [P('a', 36, 51), P('a', 3, 13), P('c', 0, 23, 1)], wrap: 0 },
      mixed: { segs: [P('c', 23, 54.5, 1), P('b', .5, 21)], wrap: 0 } } },
    /* mission start: a lift, then settle under the game. Three lifts take turns, and a boss has the final chorus. */
    build:  { then: 'battle', vol: .95, xf: .7, pick: i => i.boss ? 'boss' : (i.n || 0) % 3, of: {
      0:     { segs: [P('a', 50, 62)] },
      1:     { segs: [P('a', 64, 76)] },
      2:     { segs: [P('c', 22.5, 34)] },
      boss:  { segs: [P('b', 23.5, 38)] } } },
    /* in the game the music follows the battle. ui.js names the mood, and mood() below changes over.
       xf is the fade-in, so the lift eases down into this over 2.5 seconds. */
    battle: { segs: [P('a', 3, 13), P('a', 13, 36, 1), P('a', 84.5, 94.2), P('c', 0, 23, 1)], wrap: 0, vol: .32, lp: 2600, xf: 2.5 },
    fight:  { segs: [P('c', 23, 54.5, 1), P('a', 52, 84, 1)], wrap: 0, vol: .38, lp: 5000, xf: 2 },
    peril:  { segs: [P('b', .5, 21, 1), P('a', 36, 51, 1)], wrap: 0, vol: .42, lp: 4000, xf: 1.6 },
    final:  { segs: [P('b', 25, 58, 1)], wrap: 0, vol: .42, lp: 7000, xf: 2 },
    /* next mission: chorus lift, held while the screen wipe runs, then back to the map loop */
    lift:   { then: 'map', hold: 1.8, vol: .95, xf: .7, pick: i => (i.n || 0) % 2, of: {
      0:     { segs: [P('a', 51.6, 66)] },
      1:     { segs: [P('c', 22.5, 37)] } } },
    /* win: one game of a series, a cleared mission, or a boss */
    win:    { vol: .95, xf: .5, pick: i => i.boss && i.clear ? 'boss' : i.clear ? 'clear' : 'game', of: {
      game:  { segs: [P('c', 38, 54.5)], fade: 4 },
      clear: { segs: [P('a', 64, 84)], fade: 4 },
      boss:  { segs: [P('b', 25, 58)], fade: 4 } } },
    /* loss: the bridge, "Odin whispers" */
    lose:   { segs: [P('b', .5, 21)], vol: .7, fade: 4, xf: .8 }
  };
  const MOODS = { battle: 1, fight: 1, peril: 1, final: 1 };
  const MOOD_HOLD = 12;              /* seconds a battle mood plays before the next one may start */
  /* xf = seconds the cue takes to fade in, and the other cue fades out over the same time. */
  /* ui.js sets muted (is the music off?) and info (what is on now: { domain, n, boss, clear }) */
  const api = { muted: null, info: null };
  let AC = null, master = null, cur = null, want = null, seq = 0, holdUntil = 0, moodUntil = 0;
  const bufs = {}, loading = {};
  /* the cue as it must play now. A cue with "of" has several versions, and "pick" chooses one. */
  function cue(name) {
    const c = CUES[name];
    if (!c.of) return c;
    let i = {};
    try { i = (api.info && api.info()) || {}; } catch (e) { warn(e); }
    return Object.assign({}, c, c.of[c.pick(i)]);
  }
  const partNext = {};               /* a loop goes on with its next part when it comes back, not with the first one again */
  const isMuted = () => !!(api.muted && api.muted());

  function ensure() {
    if (AC) return AC;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    AC = new Ctor();
    master = AC.createGain(); master.gain.value = .9; master.connect(AC.destination);
    if (AC.addEventListener) AC.addEventListener('statechange', () => { try { settle(); } catch (e) { warn(e); } });
    load('a').then(() => load('b')).then(() => load('c')).catch(() => { /* files load again when a cue asks for them */ });   /* so the first win has no wait */
    return AC;
  }
  /* when sound is running again, make sure the cue we want is the one that plays.
     A request made while the tab was hidden or the phone interrupted sound is only remembered in "want". */
  function settle() {
    if (AC.state === 'running' && want && !isMuted() && (!cur || cur.dead || want !== (cur.next || cur.name))) play(want);
  }
  function warn(e) { try { console.warn('music:', e); } catch (x) { /* no console */ } }
  /* a music fault must never stop the game: wrap what ui.js calls */
  const safe = f => function () { try { return f.apply(null, arguments); } catch (e) { warn(e); } };
  function load(k) {
    if (bufs[k]) return Promise.resolve(bufs[k]);
    if (loading[k]) return loading[k];
    loading[k] = fetch(FILES[k]).then(r => { if (!r.ok) throw new Error('audio ' + r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((ok, no) => AC.decodeAudioData(ab, ok, no)))
      .then(b => (bufs[k] = b), e => { loading[k] = null; throw e; });
    return loading[k];
  }

  /* fade a running cue out from time "when" over xf seconds, then drop it */
  function fadeOut(v, when, xf) {
    v.dead = true; clearTimeout(v.timer);
    /* start from the level the cue has reached, so a cue that is still fading in does not jump */
    const lvl = v.c.vol * Math.max(0, Math.min(1, (when - v.t0) / v.xf));
    v.g.gain.cancelScheduledValues(when);
    v.g.gain.setValueAtTime(lvl, when); v.g.gain.linearRampToValueAtTime(0, when + xf);
    v.srcs.forEach(s => { try { s.stop(when + xf + .05); } catch (e) { /* already stopped */ } });
    setTimeout(() => { try { v.g.disconnect(); } catch (e) { /* ignore */ } }, Math.max(0, (when + xf - AC.currentTime) * 1000) + 200);
  }

  /* start the cue named "name" at audio time "when", fading in over xf seconds */
  function enter(name, when, xf, c) {
    when = Math.max(when || 0, AC.currentTime + .03);
    xf = xf == null ? (c.xf || .9) : xf;
    const v = { c, name, g: AC.createGain(), n: 0, srcs: [], timer: 0, dead: false, next: c.then, t0: when, xf };
    if (c.lp) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = c.lp; f.Q.value = .5; f.connect(v.g); v.in = f; } else v.in = v.g;
    if (c.segs.some(p => p.far)) v.far = backdrop(v.in);
    v.g.gain.setValueAtTime(0, when); v.g.gain.linearRampToValueAtTime(c.vol, when + xf);
    v.g.connect(master);
    if (cur) fadeOut(cur, when, xf);
    cur = v; want = c.then || name;      /* if sound is muted and unmuted mid-cue, resume at the cue that follows */
    if (c.hold) holdUntil = performance.now() + c.hold * 1000;
    if (MOODS[name]) moodUntil = performance.now() + MOOD_HOLD * 1000;
    seg(v, c.wrap === 0 ? (partNext[c.segs[0].f + c.segs[0].a + name] || 0) % c.segs.length : 0, when);
  }

  /* The singer is in the middle of the stereo picture, equal on both sides. Left minus right removes most of that,
     so the voice goes far back and the band stays. The bass is in the middle too, so it is added again below 180 Hz.
     The result is the same on both sides, because a phone with one speaker would cancel a wide one. */
  function backdrop(out) {
    const split = AC.createChannelSplitter(2), bass = AC.createBiquadFilter();
    const add = (channel, gain, to) => { const g = AC.createGain(); g.gain.value = gain; split.connect(g, channel); g.connect(to); };
    bass.type = 'lowpass'; bass.frequency.value = 180; bass.connect(out);
    add(0, .9, out); add(1, -.9, out); add(0, .5, bass); add(1, .5, bass);
    return split;
  }

  /* play part number i of a cue, and schedule the part that follows it */
  function seg(v, i, when) {
    if (v.dead) return;
    const c = v.c, p = c.segs[i], dur = p.b - p.a, first = v.n++ === 0, end = when + dur;
    const s = AC.createBufferSource(); s.buffer = bufs[p.f];
    const e = AC.createGain(); s.connect(e); e.connect(p.far ? v.far : v.in);
    e.gain.setValueAtTime(first ? 1 : 0, when);
    if (!first) e.gain.linearRampToValueAtTime(1, when + XF);
    s.start(when, p.a, dur); v.srcs.push(s);
    s.onended = () => { const k = v.srcs.indexOf(s); if (k >= 0) v.srcs.splice(k, 1); };
    if (c.wrap === 0) partNext[c.segs[0].f + c.segs[0].a + v.name] = i + 1;
    const nx = i + 1 < c.segs.length ? i + 1 : (c.wrap != null ? c.wrap : -1);
    let at = null;
    if (nx >= 0) { e.gain.setValueAtTime(1, end - XF); e.gain.linearRampToValueAtTime(0, end); at = end - XF; }
    else if (v.next) { at = end - (CUES[v.next].xf || .9); }
    else {                                              /* last part with nothing after it: fade away */
      const f = c.fade || 3;
      e.gain.setValueAtTime(1, end - f); e.gain.linearRampToValueAtTime(0, end);
      setTimeout(() => { v.dead = true; if (cur === v) { cur = null; if (want === v.name) want = null; } }, Math.max(0, (end - AC.currentTime) * 1000) + 100);
    }
    if (at != null) v.timer = setTimeout(() => {
      if (v.dead) return;
      const t = Math.max(at, AC.currentTime);
      if (nx >= 0) seg(v, nx, t); else go(v.next, t, () => !v.dead && cur === v);
    }, Math.max(0, (at - AC.currentTime - 1.5) * 1000));
  }

  /* move on to a cue at a set time, loading its files first if they are not ready.
     still() says whether the cue is still wanted once the file is ready (a later request may have replaced it).
     The audio clock does the timing, so a cue entered while the tab is hidden starts when sound resumes. */
  function go(name, t, still) {
    const c = cue(name);
    Promise.all(c.segs.map(p => load(p.f))).then(() => { if (!isMuted() && still()) enter(name, t, null, c); }).catch(warn);   /* no audio file: stay quiet */
  }

  /* ask for a cue. Safe to call often: asking for the cue that already plays does nothing. */
  function play(name, o) {
    o = o || {};
    if (!CUES[name]) return;
    const my = ++seq;
    if (o.delay) { setTimeout(() => { if (seq === my) play(name); }, o.delay); return; }
    if (cur && !cur.dead && cur.name === name) { want = name; return; }
    if (name !== 'win' && name !== 'lose' && cur && !cur.dead && holdUntil > performance.now() && cur.next) {
      cur.next = name; want = name; return;
    }
    want = name;
    if (isMuted() || !ensure() || AC.state !== 'running') return;   /* waits for a first tap */
    go(name, undefined, () => seq === my && !(cur && !cur.dead && cur.name === name));
  }
  /* the game screen asks for this when it starts without the mission-start cue (dev jump) */
  function ensureBattle() { if (!cur || cur.dead || (cur.name !== 'build' && !MOODS[cur.name])) play('battle'); }
  /* The battle changed its mood. A mood plays for some time before the next one, so the music does not jump about.
     Asked for on every turn, so a change that comes too early is made on a later turn. */
  function mood(name) {
    if (!MOODS[name] || !cur || cur.dead) return;
    if (cur.name === 'build') { cur.next = name; want = name; return; }
    if (!MOODS[cur.name] || !MOODS[want] || cur.name === name || want === name || performance.now() < moodUntil) return;
    play(name);
  }

  /* call after the sound switch changes */
  function sync() {
    if (!AC) { if (!isMuted()) arm(); return; }
    if (isMuted()) { if (cur && !cur.dead) { want = cur.next || cur.name; fadeOut(cur, AC.currentTime, .3); cur = null; } }
    else if (!cur && want) play(want);
  }

  /* first tap or key: browsers allow sound only after one */
  function arm() {
    if (!ensure()) return;
    if (AC.state !== 'running') AC.resume().catch(() => {});   /* also 'interrupted' on iOS after a call or alarm */
    settle();
  }
  function locked() { return !AC || AC.state !== 'running'; }

  ['pointerdown', 'keydown', 'touchend'].forEach(ev => window.addEventListener(ev, safe(arm), { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!AC) return;
    if (document.hidden) AC.suspend().catch(() => {});
    else if (!isMuted()) AC.resume().catch(() => {});
  });

  /* quieter while the announcer speaks */
  function duck(on) { if (AC) { const g = master.gain, t = AC.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(on ? .2 : .9, t, on ? .08 : .5); } }
  api.duck = safe(duck); api.play = safe(play); api.ensureBattle = safe(ensureBattle); api.sync = safe(sync); api.mood = safe(mood); api.locked = locked; api.cues = CUES;
  api.now = () => (cur && !cur.dead ? cur.name : null);
  return api;
})();
