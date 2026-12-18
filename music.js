/* chesQwest soundtrack. One Mozart track, "One King Standing", cut into cues.
   Times are seconds inside each file.
   cq-a.mp3 = the original track from 0 to 95 s.
   cq-b.mp3 = the original track from 149 to 208 s (so original time minus 149).
   Original layout: intro 0-13, verse 13-36, build 36-51, chorus 52-84, break 84-94, verse 2 94-117,
   chorus 2 117-149, bridge 150-174, final chorus 174-208. */
const MUSIC = (() => {
  const FILES = { a: 'audio/cq-a.mp3', b: 'audio/cq-b.mp3' };
  const XF = .5;                     /* crossfade between two parts of one cue, in seconds */
  const CUES = {
    /* home screen: the song from its first note, then loops verse and chorus */
    title:  { f: 'a', segs: [[0, 84.5], [13, 84.5]], wrap: 1, vol: .85, xf: .6 },
    /* mission map: verse loop, a little quieter */
    map:    { f: 'a', segs: [[13, 36]], wrap: 0, vol: .6, xf: 1.5 },
    /* mission start: rise of the build, chorus drop, then settle under the game */
    build:  { f: 'a', segs: [[50, 62]], then: 'battle', vol: .95, xf: .7 },
    /* in the game: the two parts without a voice, soft and dull so it stays behind the play.
       xf is the fade-in, so the chorus eases down into this over 2.5 seconds. */
    battle: { f: 'a', segs: [[3, 13], [84.5, 94.2]], wrap: 0, vol: .3, lp: 1800, xf: 2.5 },
    /* next mission: chorus lift, held while the screen wipe runs, then back to the map loop */
    lift:   { f: 'a', segs: [[51.6, 66]], then: 'map', hold: 1.8, vol: .95, xf: .7 },
    /* win: the final chorus */
    win:    { f: 'b', segs: [[25, 56]], vol: .95, fade: 4, xf: .5 },
    /* loss: the bridge, "Odin whispers" */
    lose:   { f: 'b', segs: [[.5, 21]], vol: .7, fade: 4, xf: .8 }
  };
  /* xf = seconds the cue takes to fade in, and the other cue fades out over the same time. */
  const api = { muted: null };       /* ui.js sets api.muted = () => P.muted */
  let AC = null, master = null, cur = null, want = null, seq = 0, holdUntil = 0;
  const bufs = {}, loading = {};
  const isMuted = () => !!(api.muted && api.muted());

  function ensure() {
    if (AC) return AC;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    AC = new Ctor();
    master = AC.createGain(); master.gain.value = .9; master.connect(AC.destination);
    if (AC.addEventListener) AC.addEventListener('statechange', () => { try { settle(); } catch (e) { warn(e); } });
    load('a').then(() => load('b')).catch(() => { /* files load again when a cue asks for them */ });   /* so the first win has no wait */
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
  function enter(name, when, xf) {
    const c = CUES[name];
    when = Math.max(when || 0, AC.currentTime + .03);
    xf = xf == null ? (c.xf || .9) : xf;
    const v = { c, name, g: AC.createGain(), n: 0, srcs: [], timer: 0, dead: false, next: c.then, t0: when, xf };
    if (c.lp) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = c.lp; f.Q.value = .5; f.connect(v.g); v.in = f; } else v.in = v.g;
    v.g.gain.setValueAtTime(0, when); v.g.gain.linearRampToValueAtTime(c.vol, when + xf);
    v.g.connect(master);
    if (cur) fadeOut(cur, when, xf);
    cur = v; want = c.then || name;      /* if sound is muted and unmuted mid-cue, resume at the cue that follows */
    if (c.hold) holdUntil = performance.now() + c.hold * 1000;
    seg(v, 0, when);
  }

  /* play part number i of a cue, and schedule the part that follows it */
  function seg(v, i, when) {
    if (v.dead) return;
    const c = v.c, p = c.segs[i], dur = p[1] - p[0], first = v.n++ === 0, end = when + dur;
    const s = AC.createBufferSource(); s.buffer = bufs[c.f];
    const e = AC.createGain(); s.connect(e); e.connect(v.in);
    e.gain.setValueAtTime(first ? 1 : 0, when);
    if (!first) e.gain.linearRampToValueAtTime(1, when + XF);
    s.start(when, p[0], dur); v.srcs.push(s);
    s.onended = () => { const k = v.srcs.indexOf(s); if (k >= 0) v.srcs.splice(k, 1); };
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

  /* move on to a cue at a set time, loading its file first if it is not ready.
     still() says whether the cue is still wanted once the file is ready (a later request may have replaced it).
     The audio clock does the timing, so a cue entered while the tab is hidden starts when sound resumes. */
  function go(name, t, still) {
    load(CUES[name].f).then(() => { if (!isMuted() && still()) enter(name, t); }).catch(warn);   /* no audio file: stay quiet */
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
  function ensureBattle() { if (!cur || cur.dead || (cur.name !== 'build' && cur.name !== 'battle')) play('battle'); }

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

  api.play = safe(play); api.ensureBattle = safe(ensureBattle); api.sync = safe(sync); api.locked = locked; api.cues = CUES;
  api.now = () => (cur && !cur.dead ? cur.name : null);
  return api;
})();
