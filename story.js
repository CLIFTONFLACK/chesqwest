/* chesQwest mission stories: every mission has a small film, drawn live. There are no video files.
   STORY.map() puts the films, the weather and the marching column on the mission map.
   STORY.brief() plays the film of one mission, large, at the top of its briefing.
   Each film is a pure function of time. The pieces move with the same table as on the board (motion.js). */
const STORY = (() => {
  const W = 160, H = 90, FLOOR = 70, LOOP = 6.4;                 /* one film: width, height, floor line, length in seconds */
  const TYPE = { j: 0, p: 1, n: 2, b: 3, r: 4, q: 5, k: 6, a: 7, f: 8, g: 9 };
  const SLOW = 1.45;                                             /* films play the board motions a little slower */
  const PI2 = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, floor = Math.floor;
  const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const ease = (t, a, b) => { const x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); };
  const pulse = (t, a, d) => t < a || t > a + d ? 0 : sin(Math.PI * (t - a) / d);
  const rnd = n => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); };   /* the same number each time */
  const num = (v, d) => v === undefined ? d : +v;

  /* ---------- the plot of each mission: a scene and its cast ----------
     b = your pieces, r = theirs, o = obstacle, x = extra setting. Letters are the piece letters of the game. */
  const PLOTS = `
1 hold b=pppp r=ppp|2 claim k=p|3 clash b=ppppp r=pppp|4 hold b=pppp r=ppppp|5 clash b=ppppp r=pppp n=1|6 hold b=ppp r=ppppp|7 boss k=p b=pppp n=1
8 dash k=r r=ppp|9 guard r=rpr|10 cities n=2 k=p|11 convoy k=r|12 clash b=ppr r=rp x=city|13 cities n=4 k=r|14 boss k=r b=pprk x=city
15 leap k=n o=wall|16 zig|17 chest|18 guard r=ppp x=city|19 clash b=ppnn r=nnp x=tree|20 chest r=rnb|21 boss k=n b=ppnb n=1 x=tree
22 dash k=q r=prn|23 leap k=n o=peak|24 claim k=q|25 strike r=ppr x=peak|26 morph|27 morph q=1|28 boss k=k b=pnbq x=peak
29 guns k=a o=wall|30 duel k=a|31 claim k=n|32 guns k=a o=city|33 blitz k=r|34 annex k=n|35 boss k=a b=prqa
36 leap k=n o=wall|37 guns k=a o=gate|38 dark r=prn|39 cities n=2 k=n m=1|40 dark r=an o=wall|41 hold b=pn r=pppr x=city|42 boss k=r b=pnaq x=wall
43 guns k=f o=wave|44 duel k=a o=wave|45 dock|46 landing|47 landing x=port|48 duel k=f o=wave|49 landing x=war
50 leap k=n o=sea|51 dock x=city|52 strike r=ff o=sea|53 convoy k=f|54 dash k=f r=fff|55 dark r=ff o=sea|56 landing x=isle
57 ice k=p|58 ice k=n|59 ice k=f|60 dock x=ice|61 ice k=r|62 dark r=pn x=snow|63 ice k=f x=war
64 dash k=j r=ppp|65 strike r=prp|66 leap k=j o=wall|67 guard r=jjj|68 dogfight|69 leap k=j o=peak|70 dogfight x=city
71 cloud|72 cloud g=1|73 dogfight x=storm|74 cloud e=1|75 dogfight x=hunt|76 dark r=jn x=storm|77 boss k=j b=pnjq x=storm
78 radar|79 radar n=2|80 radar r=1|81 cities n=4 k=p t=1|82 dogfight x=radar|83 dark r=jj x=radar|84 boss k=j b=prjq x=radar
85 crowns n=3|86 crowns n=3 m=1|87 crowns n=3 x=peak|88 guard r=qrn x=two|89 crowns n=3 f=1|90 dark r=qrn x=three|91 crowns n=3 b=1
92 crowns n=4|93 ally b=pnp r=pnp|94 crowns n=4 m=1|95 cities n=4 k=q|96 ally b=rnp r=rnp|97 dark r=qrjn x=four|98 crowns n=4 b=1
99 ally b=jqr r=jqr|100 finale`;
  const PLOT = {};
  PLOTS.trim().split(/[|\r\n]+/).forEach(row => {
    const [n, scene, ...rest] = row.trim().split(' '), o = { scene, n: +n };
    rest.forEach(p => { const [k, v] = p.split('='); o[k] = v; });
    PLOT[n] = o;
  });

  /* sky top, sky bottom, far hills, ground, and what drifts across the band on the map */
  const LOOK = [null,
    ['#7fb6d8', '#dfe9c0', '#7ea35c', '#5f8a3f', 'birds'], ['#e8b46a', '#f6dfa8', '#c79a5e', '#b98a4c', 'sand'],
    ['#4f7f72', '#b5c98f', '#3a6246', '#2f5236', 'leaves'], ['#8fb2d0', '#eaf2f8', '#9db3c6', '#d9e4ec', 'snow'],
    ['#c98f52', '#f0cf90', '#a88545', '#8f7336', 'dust'], ['#3b3f4c', '#a8705a', '#40424b', '#33343a', 'embers'],
    ['#6fb4cf', '#e9e2bd', '#cdb27c', '#d3b97f', 'gulls'], ['#3f87b0', '#bfe3e2', '#4d8a63', '#3f7a55', 'gulls'],
    ['#48708e', '#c6dde8', '#a9c3d4', '#cfe0ea', 'snow'], ['#4f94cf', '#d5ecfa', '#9fc3de', '#8fae7c', 'jets'],
    ['#2f2a4a', '#75629a', '#3d3658', '#36324a', 'storm'], ['#16233a', '#54708c', '#2c3c4e', '#2b3a40', 'sweep'],
    ['#4a2d63', '#c0799a', '#53386b', '#4c3b5c', 'banners'], ['#3f5f8c', '#e2a066', '#6b5a62', '#5c5048', 'banners'],
    ['#0f1b38', '#41639c', '#25375f', '#22314e', 'stars']];

  /* ---------- drawing tools ---------- */
  let c = null, now = 0, look = LOOK[1];                         /* the canvas in use, film time, colours of the theatre */
  let art = {}, paint = { 1: '#5b9dff', 2: '#ff5a5f', 3: '#b8b2a2', 4: '#a874ff', 5: '#ff9a3c', 6: '#2fc7b5' };
  /* pieces look like the ones on the board: ivory for your team, near black for the others, with an edge in the army's colour */
  let edge = '#2456c9';
  const BODY = { 1: '#e6d8b8', 2: '#24262f', 3: '#b8b2a2', 4: '#24262f', 5: '#24262f', 6: '#e6d8b8' };
  const sprites = new Map();
  function sprite(k, side) {
    const rim = side === 1 ? edge : side === 3 ? '#5d584c' : paint[side], id = k + side + rim;
    let s = sprites.get(id);
    if (!s) {
      s = new Image();
      /* a dark edge first, then the army's colour, then the body, so a piece reads on any ground */
      const body = art[k].split('var(--cut)').join(BODY[side]);
      s.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 100 100">' +
        '<g fill="#0b111b" color="#0b111b" stroke="#0b111b" stroke-width="13" stroke-linejoin="round">' + body + '</g>' +
        '<g fill="' + rim + '" color="' + rim + '" stroke="' + rim + '" stroke-width="8" stroke-linejoin="round">' + body + '</g>' +
        '<g fill="' + BODY[side] + '" color="' + BODY[side] + '">' + body + '</g></svg>');
      sprites.set(id, s);
    }
    return s.complete && s.naturalWidth ? s : null;
  }
  const disc = (x, y, r, colour, a) => { c.globalAlpha = a === undefined ? 1 : a; c.fillStyle = colour; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, PI2); c.fill(); c.globalAlpha = 1; };
  const oval = (x, y, rx, ry, colour, a) => { c.globalAlpha = a; c.fillStyle = colour; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, PI2); c.fill(); c.globalAlpha = 1; };
  const box = (x, y, w, h, colour, a) => { c.globalAlpha = a === undefined ? 1 : a; c.fillStyle = colour; c.fillRect(x, y, w, h); c.globalAlpha = 1; };
  const line = (x1, y1, x2, y2, colour, w, a) => { c.globalAlpha = a === undefined ? 1 : a; c.strokeStyle = colour; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.globalAlpha = 1; };
  const poly = (pts, colour, a) => { c.globalAlpha = a === undefined ? 1 : a; c.fillStyle = colour; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); c.globalAlpha = 1; };
  const ring = (x, y, r, colour, w, a) => { c.globalAlpha = a; c.strokeStyle = colour; c.lineWidth = w; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, PI2); c.stroke(); c.globalAlpha = 1; };

  /* A piece that plays a list of steps: [start second, act, to x, to y].
     Acts are move, attack, fire and die from motion.js, "drop" (falls in from above) and "face" (looks the other way). */
  function actor(k, side, x, y, steps, size) {
    const type = TYPE[k];
    let pose = null, dir = side === 1 || side === 6 ? 1 : -1, px = x, py = y, gone = false, high = 0;
    size = size || 25;
    for (const [at, act, tx, ty] of steps || []) {
      if (act === 'drop') { if (now < at) return null; high = 60 * (1 - cl((now - at) / .4)) ** 2; continue; }
      if (now < at) break;
      if (act === 'face') { dir = tx; continue; }
      const u = (now - at) * 1000 / (MOTION.ms(type, act) * SLOW), nx = tx === undefined ? x : tx, ny = ty === undefined ? y : ty;
      if (act !== 'die' && act !== 'fire' && nx !== x) dir = nx > x ? 1 : -1;
      if (u >= 1) { if (act === 'die') { gone = true; break; } if (act !== 'fire') { x = px = nx; y = py = ny; } pose = null; continue; }
      pose = MOTION.pose(type, act, u);
      if (act === 'die') dir = tx || (side === 1 ? -1 : 1);
      if (act === 'move' || act === 'attack') { px = x + (nx - x) * pose.p; py = y + (ny - y) * pose.p; } else { px = x; py = y; }
      px += dir * pose.d * size; py -= pose.l * size * .4;
      break;
    }
    if (gone) return null;
    const p = pose || MOTION.pose(type, 'move', 0), lift = p.z * size + high, idle = pose ? 0 : sin(now * 2.4 + px * .3) * .025;
    oval(px, py + 1, size * .36 * Math.max(.4, 1 - lift / 70), size * .1, '#000', .34 * p.o);
    const img = sprite(k, side);
    if (!img) return { x: px, y: py };
    c.save();
    c.globalAlpha = p.o;
    if (lift < 0) { c.beginPath(); c.rect(px - size * 2, py - size * 3, size * 4, size * 3 + 2); c.clip(); }   /* goes under the surface */
    c.translate(px, py - lift);
    c.rotate(dir * p.pitch * .9 + p.roll * .55 + idle);
    c.scale(p.k * p.w * (abs(cos(p.yaw)) * .85 + .15) * (k === 'n' && dir < 0 ? -1 : 1), p.k * p.s);
    c.drawImage(img, -size / 2, -size * .9, size, size);
    c.restore();
    return { x: px, y: py - lift };
  }
  /* seconds from the start of a step until its blow lands */
  const lands = (k, act) => MOTION.hit(TYPE[k], act || 'attack') * SLOW / 1000;

  function blast(x, y, at, big) {
    const t = now - at, s = big || 1;
    if (t < 0 || t > .9) return;
    disc(x, y, 13 * s * ease(t, 0, .12) * (1 - ease(t, .1, .4)), '#fff3c4', .95);
    ring(x, y, 24 * s * ease(t, 0, .5), '#ffcf5a', 2.4 * s, cl(1 - t / .5));
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + at, r = 25 * s * (1 - Math.exp(-4 * t)) * (.5 + rnd(i + at));
      disc(x + cos(a) * r, y + sin(a) * r * .8 - 7 * t + 22 * t * t, 2.4 * s * (1 - t / .9), i % 3 ? '#ffb347' : '#ff6a3c', 1 - t / .9);
    }
    for (let i = 0; i < 4; i++) disc(x + (rnd(i + 7) - .5) * 22 * s, y - 20 * t * s, 7 * s * (.5 + t), '#4a4a50', .3 * (1 - t / .9));
  }
  function coin(x, y, at) {
    const t = now - at;
    if (t < 0 || t > .9) return;
    const h = 24 * t - 6 * t * t, a = cl((.9 - t) * 4);
    oval(x, y - h, 4.6 * abs(cos(t * 9)) + .6, 4.6, '#ffcf3f', a);
    oval(x, y - h, 2.6 * abs(cos(t * 9)) + .2, 2.8, '#c98a10', a);
  }
  function flag(x, y, side, h, up) {
    h = h || 26;
    line(x, y, x, y - h, '#e9e2cf', 1.3);
    const w = 13, top = y - h * (up === undefined ? 1 : .35 + .65 * up);
    c.fillStyle = paint[side]; c.beginPath(); c.moveTo(x, top);
    for (let i = 0; i <= 6; i++) c.lineTo(x + w * i / 6, top + sin(now * 7 - i * .9) * 1.2 * i / 6);
    for (let i = 6; i >= 0; i--) c.lineTo(x + w * i / 6, top + 8.5 + sin(now * 7 - i * .9) * 1.2 * i / 6);
    c.closePath(); c.fill();
  }
  function city(x, y, side, s) {
    s = s || 1;
    [[-13, 13], [-6, 20], [2, 27], [9, 16]].forEach(([dx, h], i) => {
      box(x + dx * s, y - h * s, 7 * s, h * s, i % 2 ? '#39414f' : '#4a5364');
      for (let j = 0; j < 3; j++) if (h > 6 + j * 6) box(x + (dx + 1.6) * s, y - (h - 3 - j * 6) * s, 1.5 * s, 2 * s, '#ffd98a', rnd(i * 5 + j) > .3 ? .9 : .2);
    });
    if (side) flag(x + 5 * s, y - 27 * s, side, 15 * s);
  }
  function wall(x, y, h) {
    h = h || 34;
    for (let r = 0; r * 6 < h; r++) for (let i = 0; i < 2; i++) box(x - 7 + i * 7 + (r % 2 ? 1 : -1), y - 6 - r * 6, 6.4, 5.4, r % 2 ? '#7b8089' : '#6a6f79');
    for (let i = 0; i < 3; i++) box(x - 9 + i * 7, y - h - 5, 4.6, 5.5, '#868b95');
  }
  const peak = (x, y, s) => { poly([[x - 26 * s, y], [x - 2 * s, y - 50 * s], [x + 25 * s, y]], '#5c6a7a'); poly([[x - 2 * s, y - 50 * s], [x + 25 * s, y], [x + 4 * s, y]], '#465261'); poly([[x - 10 * s, y - 33 * s], [x - 2 * s, y - 50 * s], [x + 7 * s, y - 32 * s], [x + 1 * s, y - 36 * s], [x - 4 * s, y - 30 * s]], '#f2f7fb'); };
  const tree = (x, y, s) => { box(x - 1 * s, y - 5 * s, 2 * s, 5 * s, '#4a3522'); for (let i = 0; i < 3; i++) poly([[x - (9 - i * 2) * s, y - (4 + i * 6) * s], [x + sin(now + x) * .6, y - (17 + i * 6) * s], [x + (9 - i * 2) * s, y - (4 + i * 6) * s]], i % 2 ? '#2f6a42' : '#27573a'); };
  /* one path for the five puffs, so they do not show through each other */
  function cloud(x, y, s, a, colour) {
    c.globalAlpha = a; c.fillStyle = colour || '#fff'; c.beginPath();
    [[-11, 0, 8], [-3, -5, 10], [7, -2, 9], [14, 2, 6], [0, 3, 9]].forEach(([dx, dy, r]) => { c.moveTo(x + (dx + r) * s, y + dy * s); c.arc(x + dx * s, y + dy * s, r * s, 0, PI2); });
    c.fill(); c.globalAlpha = 1;
  }
  function bolt(x, y, h, seed, a) {
    c.globalAlpha = a; c.strokeStyle = '#f4ecff'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(x, y);
    for (let i = 1; i <= 5; i++) c.lineTo(x + (rnd(seed + i) - .5) * 13, y + h * i / 5);
    c.stroke(); c.globalAlpha = 1;
  }
  /* the sea: three rows of waves from line y down */
  function sea(y, x0, x1) {
    x0 = x0 || 0; x1 = x1 === undefined ? W : x1;
    ['#2f7ea6', '#276d94', '#1f5b80'].forEach((colour, r) => {
      c.fillStyle = colour; c.beginPath(); c.moveTo(x0, H);
      for (let x = x0; x <= x1; x += 4) c.lineTo(x, y + r * 6 + sin(x * .16 + now * (1.6 + r * .4) + r * 2) * 1.6);
      c.lineTo(x1, H); c.closePath(); c.fill();
    });
    for (let i = 0; i < 6; i++) { const x = x0 + (rnd(i) * (x1 - x0) + now * 5) % (x1 - x0); line(x, y + 4 + i * 2.5, x + 6, y + 4 + i * 2.5, '#d8f1f7', .8, .5); }
  }
  function port(x, y, side) { box(x - 12, y - 2, 24, 3.4, '#7b5a38'); for (let i = 0; i < 4; i++) box(x - 11 + i * 7, y, 2, 9, '#5b4128'); box(x - 3, y - 14, 10, 12, '#5a6474'); if (side) flag(x + 2, y - 13, side, 16); }
  function tower(x, y, side) {
    line(x - 6, y, x, y - 30, '#8b95a5', 1.7); line(x + 6, y, x, y - 30, '#8b95a5', 1.7); line(x - 4, y - 10, x + 4, y - 10, '#8b95a5', 1.2);
    const a = now * 1.7;
    c.save(); c.translate(x, y - 32); c.scale(cos(a) * .85 + .15, 1); c.strokeStyle = paint[side]; c.lineWidth = 2.6; c.beginPath(); c.arc(0, -3, 8, .25, Math.PI - .25); c.stroke(); c.restore();
    for (let i = 0; i < 2; i++) { const r = (now * 16 + i * 17) % 34; ring(x, y - 34, r, paint[side], 1.2, .55 * (1 - r / 34)); }
  }
  function dome(x, y, r, hit) {
    const g = .2 + .5 * (hit || 0);
    c.globalAlpha = g; c.fillStyle = '#6cc7ff'; c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.fill();
    c.globalAlpha = .55 + .45 * (hit || 0); c.strokeStyle = '#d3f0ff'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.stroke(); c.globalAlpha = 1;
  }
  function shell(x0, y0, x1, y1, at, d, high) {
    const u = (now - at) / d;
    if (u < 0 || u > 1) return;
    for (let i = 5; i >= 0; i--) { const v = u - i * .035; if (v >= 0) disc(x0 + (x1 - x0) * v, y0 + (y1 - y0) * v - high * 4 * v * (1 - v), i ? 1.7 - i * .2 : 2.6, i ? '#ffb95c' : '#2a2a30', i ? .5 - i * .07 : 1); }
  }
  const obstacle = (o, x) => { if (o === 'wall') wall(x, FLOOR + 2); else if (o === 'peak') peak(x, FLOOR + 3, 1); else if (o === 'city') city(x, FLOOR + 1, 2, 1.1); else if (o === 'gate') { wall(x, FLOOR - 6, 30); wall(x, FLOOR + 14, 12); } };
  const setting = x => {
    if (x === 'city') { city(38, FLOOR - 8, 1, .8); city(126, FLOOR - 8, 2, .8); }
    if (x === 'tree') [8, 30, 118, 134, 152].forEach((tx, i) => tree(tx, FLOOR - 6 + i % 2 * 2, .9 + i % 3 * .15));
    if (x === 'peak') { peak(28, FLOOR - 4, .8); peak(134, FLOOR - 4, .95); }
    if (x === 'wall') { wall(20, FLOOR - 4, 26); wall(142, FLOOR - 4, 32); }
    if (x === 'radar') { tower(22, FLOOR - 4, 1); tower(140, FLOOR - 4, 2); }
    if (x === 'storm' || x === 'hunt') for (let i = 0; i < 4; i++) cloud(20 + i * 42 + sin(now * .5 + i) * 5, 15 + i % 2 * 8, 1, .5, '#6a5c8c');
    if (x === 'storm') { const n = floor(now / 1.7), a = cl(1 - (now % 1.7) * 5); if (a > 0) { bolt(30 + rnd(n) * 100, 14, 42, n, a); box(0, 0, W, H, '#e8dcff', a * .22); } }
  };
  const row = (letters, side, x, gap, plan, y) => letters.split('').map((k, i) => actor(k, side, x + i * gap, (y || FLOOR) + i % 2 * 7, plan ? plan(k, i, x + i * gap) : null, k === 'p' ? 22 : 25));

  /* ---------- the scenes ---------- */
  const SCENES = {
    /* two lines march at each other and yours breaks through */
    clash(o) {
      setting(o.x);
      const b = o.b, r = o.r, hero = b[b.length - 1], tx = 98, first = 2.1 + lands(hero), second = 3.6 + lands(hero);
      row(r, 2, 104, 13, (k, i, x) => i === 0 ? [[.9, 'move', tx], [first, 'die', 1]] : i === 1 ? [[1.1, 'move', x - 6], [second, 'die', 1]] : [[1.2 + i * .1, 'move', x - 6], [4.4 + i * .12, 'move', x + 16]]);
      row(b, 1, 60 - b.length * 11, 12, (k, i, x) => i === b.length - 1 ? [[.5, 'move', x + 12], [2.1, 'attack', tx], [3.6, 'attack', 111]] : [[.4 + i * .1, 'move', x + 10], [2.8 + i * .1, 'move', x + 24], [4.4 + i * .1, 'move', x + 34]]);
      blast(tx, FLOOR - 9, first, .8); blast(111, FLOOR - 9, second, .8);
      [0, 1].forEach(i => coin(100 + i * 12, FLOOR - 12, 2.8 + i * 1.5));
    },
    /* your line stands and each wave breaks on it */
    hold(o) {
      setting(o.x);
      const n = o.b.length, front = 20 + (n - 1) * 13;
      line(front + 16, FLOOR - 8, front + 12, FLOOR + 14, paint[1], 2, .5 + .4 * sin(now * 4));
      const gap = Math.min(1.5, 4.6 / o.r.length), hits = [];
      o.r.split('').forEach((k, i) => {
        const at = .5 + i * gap, hit = at + .7 + lands(k), y = FLOOR + i % 2 * 7;
        hits.push(hit);
        actor(k, 2, 148 - i * 3, y, [[at, 'move', 100], [at + .7, 'attack', front + 17], [hit + .05, 'die', 1]], k === 'p' ? 22 : 25);
        blast(front + 17, y - 9, hit, .6);
      });
      row(o.b, 1, 20, 13, (k, i) => { const near = hits.filter((_, j) => j % n === n - 1 - i)[0]; return near ? [[near - lands(k) + .05, 'move', 20 + i * 13]] : null; });
      hits.forEach(h => { const a = pulse(now, h, .4); if (a) line(front + 14, FLOOR - 26, front + 14, FLOOR + 12, '#fff', 3, a * .8); });
      flag(12, FLOOR - 4, 1, 32);
    },
    /* each square turns to your colour as the piece passes, and pays */
    claim(o) {
      const k = o.k, steps = [], seen = [];
      for (let i = 0; i < 6; i++) { const at = .5 + i * .8, x = 22 + i * 23; if (i) steps.push([at, 'move', x]); seen.push([x, i ? at + .4 : 0]); }
      seen.forEach(([x, at], i) => {
        const a = ease(now, at, at + .3);
        poly([[x - 11, FLOOR + 9], [x - 8, FLOOR - 5], [x + 12, FLOOR - 5], [x + 10, FLOOR + 9]], i % 2 ? '#d9d2ac' : '#b9b086', .75);
        poly([[x - 11, FLOOR + 9], [x - 8, FLOOR - 5], [x + 12, FLOOR - 5], [x + 10, FLOOR + 9]], paint[1], a * .8);
        coin(x, FLOOR - 24, at + .1);
        if (at && now > at) flag(x + 8, FLOOR - 4, 1, 15, ease(now, at, at + .4));
      });
      actor(k, 1, 22, FLOOR + 4, steps);
    },
    /* a giant walks in, the ground shakes, and your army answers */
    boss(o) {
      const shake = [1, 1.7, 2.4].reduce((s, at) => s + pulse(now, at + .32, .3), 0);
      c.translate(sin(now * 70) * 1.6 * shake, cos(now * 61) * 1.3 * shake);
      setting(o.x);
      const heroK = o.b[o.b.length - 1], hit = 4.1 + lands(heroK);
      box(0, 0, W, H, '#7a0f12', .16 + .09 * sin(now * 5));
      if (now < hit + 1.5) flag(140, FLOOR - 10, 2, 48);
      actor(o.k, 2, 172, FLOOR + 3, [[.7, 'move', 152], [1.4, 'move', 132], [2.1, 'move', 114], [hit, 'die', 1]], 52);
      if (o.n) [0, 1].forEach(i => actor('p', 2, 128 + i * 16, FLOOR + 10, [[2.8 + i * .3, 'drop'], [hit + .4 + i * .2, 'die', 1]], 20));
      row(o.b, 1, 16, 14, (k, i, x) => i === o.b.length - 1 ? [[4.1, 'attack', 106]] : [[1.9 + i * .06, 'move', x - 5], [3.7, 'move', x + 8], [4.9 + i * .1, 'move', x + 24]]);
      blast(112, FLOOR - 20, hit, 1.7);
      for (let i = 0; i < 4; i++) coin(98 + i * 9, FLOOR - 16, hit + .5 + i * .12);
    },
    /* one strong piece runs through a whole row */
    dash(o) {
      const k = o.k, steps = [[.4, 'move', 32]], gap = 1.35, atSea = k === 'f', y = k === 'j' ? FLOOR - 16 : FLOOR;
      if (atSea) sea(FLOOR - 6);
      o.r.split('').forEach((r, i) => {
        const at = 1.3 + i * gap, hit = at + lands(k), x = 66 + i * 32;
        steps.push([at, 'attack', x]);
        actor(r, 2, x, FLOOR + 2, [[hit, 'die', 1]], 24);
        const v = pulse(now, at + .1, .5);
        if (v) for (let j = 0; j < 5; j++) line(x - 42 - j * 3, y - 4 - j * 4, x - 14, y - 4 - j * 4, '#fff', 1.1, v * .75);
        blast(x, FLOOR - 9, hit, .8); coin(x, FLOOR - 14, hit + .25);
      });
      actor(k, 1, 14, y, steps, 28);
    },
    /* the King stands under a shield and nothing gets in */
    guard(o) {
      setting(o.x === 'two' ? '' : o.x);
      const hits = [];
      o.r.split('').forEach((k, i) => {
        const left = i % 2, at = .6 + i * 1.35, x0 = left ? 6 : 154, x1 = left ? 48 : 112, hit = at + .75 + lands(k), y = k === 'j' ? FLOOR - 22 : FLOOR + 2;
        hits.push([hit, x1, y]);
        actor(k, o.x === 'two' && i === 1 ? 4 : 2, x0, y, [[0, 'face', left ? 1 : -1], [at, 'move', left ? 26 : 134], [at + .75, 'attack', x1], [hit + .04, 'die', left ? -1 : 1]]);
        blast(x1, y - 9, hit, .7);
      });
      actor('k', 1, 80, FLOOR + 1, null, 32);
      actor('p', 1, 62, FLOOR + 7, null, 21); actor('p', 1, 98, FLOOR + 7, null, 21);
      dome(80, FLOOR + 6, 36, hits.reduce((s, h) => Math.max(s, pulse(now, h[0], .5)), 0));
    },
    /* a piece must get home and its escort clears the road */
    convoy(o) {
      const k = o.k, wet = k === 'f', hit = 2.7 + lands('p');
      if (wet) { sea(FLOOR - 6); port(146, FLOOR - 1, 1); } else { box(0, FLOOR - 4, W, 15, '#a98552', .6); for (let i = 0; i < 9; i++) box(((i * 20 - now * 14) % 180 + 180) % 180 - 12, FLOOR + 3, 9, 1.3, '#f3dfb0', .6); city(146, FLOOR - 5, 1); }
      actor(wet ? 'f' : 'p', 2, 98, FLOOR + 2, [[1.9, 'drop'], [wet ? 2.7 + lands('f') : hit, 'die', 1]], 23);
      actor(wet ? 'f' : 'p', 1, 48, FLOOR + 5, [[.5, 'move', 64], [2.7, 'attack', 98], [4.2, 'move', 116]], 22);
      actor(k, 1, 18, FLOOR + 2, [[.7, 'move', 36], [1.6, 'move', 50], [3.7, 'move', 84], [4.6, 'move', 112], [5.3, 'move', 128]], 30);
      blast(98, FLOOR - 9, wet ? 2.7 + lands('f') : hit, .8);
      for (let i = 0; i < 3; i++) coin(126 + i * 8, FLOOR - 18, 5.4 + i * .1);
    },
    /* cities (or towers, or the militia's towns) change hands one after the other */
    cities(o) {
      const n = +o.n, gap = 116 / (n - 1 || 1), steps = [], each = 5 / n;
      for (let i = 0; i < n; i++) {
        const x = 24 + i * gap * .96, at = .5 + i * each;
        const held = now > at + .5;
        if (o.t) tower(x, FLOOR - 6, held ? 1 : 3); else city(x, FLOOR - 6, held ? 1 : o.m ? 3 : 2, n > 2 ? .85 : 1.1);
        if (o.m) actor('p', 3, x + 9, FLOOR + 7, [[at + .5, 'die', 1]], 19);
        steps.push([at, o.m ? 'attack' : 'move', x + 4]);
        ring(x, FLOOR - 14, 30 * ease(now, at + .5, at + 1), paint[1], 2, held ? cl(1 - (now - at - .5) * 1.6) : 0);
        coin(x - 5, FLOOR - 22, at + .7); coin(x + 6, FLOOR - 20, at + .85);
      }
      actor(o.k, 1, 6, FLOOR + 9, steps);
    },
    /* over the top of what stops the others */
    leap(o) {
      const k = o.k, hit = 2.6 + lands(k), x = 78;
      if (o.o === 'sea') { sea(FLOOR - 4, 48, 110); } else obstacle(o.o, x);
      actor('p', 1, 28, FLOOR + 6, [[.5, 'move', 50], [1.4, 'move', 38], [3.9, 'move', 48]], 21);
      actor('p', 2, 122, FLOOR + 1, [[hit, 'die', 1]], 23);
      c.save();
      if (now > 2.6 && now < hit + .3) c.translate(0, -26 * sin(Math.PI * cl((now - 2.6) / (hit - 2.6))));
      const at = actor(k, 1, 20, FLOOR + 1, [[1.5, 'move', 42], [2.6, 'attack', 122]], 29);
      c.restore();
      if (at && now > 2.7 && now < hit) for (let i = 1; i < 6; i++) disc(at.x - i * 6, at.y - 22 + i * i * .8, 2 - i * .25, '#fff', .5);
      blast(122, FLOOR - 9, hit, .9); coin(122, FLOOR - 14, hit + .3);
    },
    /* the Bishop: corner to corner across the board */
    zig() {
      for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) if ((r + i) % 2) box(8 + i * 16, 24 + r * 13, 16, 13, '#e9dcb4', .28);
      const stops = [[16, 70], [48, 44], [80, 70], [112, 44], [144, 70]], steps = [];
      stops.forEach(([x, y], i) => {
        if (!i) return;
        const at = .4 + (i - 1) * 1.25, foe = i % 2 === 0, hit = at + lands('b');
        if (now > at) line(stops[i - 1][0], stops[i - 1][1] - 4, stops[i - 1][0] + (x - stops[i - 1][0]) * ease(now, at, at + .7), stops[i - 1][1] - 4 + (y - stops[i - 1][1]) * ease(now, at, at + .7), '#ffd76a', 2.4, cl(1.8 - (now - at)));
        steps.push([at, foe ? 'attack' : 'move', x, y]);
        if (foe) { actor('p', 2, x, y, [[hit, 'die', 1]], 21); blast(x, y - 9, hit, .7); }
      });
      actor('b', 1, 16, 70, steps, 28);
    },
    /* the treasury opens and coins turn into soldiers */
    chest(o) {
      const lid = ease(now, .5, 1);
      box(64, FLOOR - 12, 32, 17, '#7a4b22'); box(64, FLOOR - 6, 32, 2.4, '#e0b84f'); box(77, FLOOR - 9, 6, 7, '#ffd76a');
      c.save(); c.translate(64, FLOOR - 12); c.rotate(-1.15 * lid); box(0, -8, 32, 8, '#8f5a2b'); box(0, -3, 32, 2, '#e0b84f'); c.restore();
      oval(80, FLOOR - 13, 26 * lid, 9 * lid, '#ffe08a', .35 + .15 * sin(now * 6));
      for (let i = 0; i < 16; i++) {
        const t = now - 1 - i * .09;
        if (t < 0 || t > 1.1) continue;
        const side = i % 2 ? 1 : -1;
        oval(80 + side * t * (30 + i * 2), FLOOR - 14 - 62 * t + 58 * t * t, 3.4 * abs(cos(t * 8 + i)) + .6, 3.6, '#ffcf3f', 1);
      }
      (o.r ? 'rnbp' : 'pppp').split('').forEach((k, i) => { const x = [28, 46, 114, 132][i]; actor(k, 1, x, FLOOR + 5, [[2.1 + i * .35, 'drop'], [4.6 + i * .08, 'move', x]], 25); ring(x, FLOOR + 5, 18 * ease(now, 2.45 + i * .35, 2.9 + i * .35), '#ffd76a', 2, cl(1 - (now - 2.45 - i * .35) * 2) * (now > 2.45 + i * .35 ? 1 : 0)); });
    },
    /* a Pawn climbs through every rank */
    morph(o) {
      const cast = (o.q ? 'pppqq' : 'pnbrq').split(''), i = Math.min(4, floor(now / 1.2)), t = now - i * 1.2, big = 40 * (1 + .22 * cl(1 - t * 3.4));
      for (let j = 0; j < 12; j++) { const a = j * PI2 / 12 + now * .5; poly([[80, 40], [80 + cos(a) * 95, 40 + sin(a) * 95], [80 + cos(a + .16) * 95, 40 + sin(a + .16) * 95]], '#ffe39a', .13); }
      actor(cast[i], 1, 80, FLOOR + 3, null, big * (i === 4 ? 1.25 : 1));
      if (i) { disc(80, FLOOR - 16, 30 * cl(1 - t * 4), '#fff', .85); ring(80, FLOOR - 16, 50 * ease(t, 0, .5), '#ffd76a', 3, cl(1 - t * 2)); }
      for (let j = 0; j < 10; j++) { const h = (now * 22 + j * 9) % 62; disc(52 + j * 6.2, FLOOR + 6 - h, 1.3, '#ffe39a', 1 - h / 62); }
    },
    /* the sights lock, a plane goes over, and the target is gone */
    strike(o) {
      if (o.o === 'sea') sea(FLOOR - 6);
      setting(o.x);
      const drop = 2.9, hit = 3.7, cast = o.r.split(''), mid = floor((cast.length - 1) / 2) + (cast.length === 2 ? 1 : 0), tx = 78 + mid * 26;
      cast.forEach((k, i) => actor(k, 2, 78 + i * 26, FLOOR + 2, i === mid ? [[hit, 'die', 1]] : [[4.3 + i * .1, 'move', 92 + i * 26]], 26));
      const s = 30 - 14 * ease(now, .6, 1.7), x = tx + (1 - ease(now, .3, 1.5)) * -58, y = FLOOR - 10;
      if (now < hit) { ring(x, y, s, '#ff4d3d', 1.8, .9); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + now * .8; line(x + cos(a) * (s - 5), y + sin(a) * (s - 5), x + cos(a) * (s + 6), y + sin(a) * (s + 6), '#ff4d3d', 1.8, now > 1.7 && sin(now * 24) < 0 ? .2 : 1); } }
      const jx = -20 + (now - 2) * 105;
      if (now > 1.9 && jx < 200) {
        for (let i = 0; i < 9; i++) disc(jx - 8 - i * 7, 20, 2.6 + i * .5, '#fff', .4 - i * .04);
        const img = sprite('j', 1); if (img) { c.save(); c.translate(jx, 20); c.rotate(Math.PI / 2); c.drawImage(img, -15, -15, 30, 30); c.restore(); }
      }
      const f = cl((now - drop) / (hit - drop));
      if (now > drop && now < hit) { c.save(); c.translate(tx - 8 * (1 - f), 22 + (y - 22) * f * f); c.rotate(.3 * (1 - f)); oval(0, 0, 2.4, 5.4, '#20242c', 1); box(-2.4, -7, 4.8, 2.4, '#c33'); c.restore(); }
      blast(tx, y, hit, 1.6);
    },
    /* a gun or a ship fires over what stands in the way */
    guns(o) {
      const k = o.k, wet = k === 'f';
      if (wet) sea(FLOOR - 6);
      obstacle(o.o, 82);
      const shots = [[1, 118], [3.1, 140]];
      shots.forEach(([at, x], i) => {
        const go = at + lands(k, 'fire'), hit = go + .75;
        actor(wet ? 'f' : i ? 'r' : 'p', 2, x, FLOOR + 1 + i * 5, [[hit, 'die', 1]], 24);
        shell(42, FLOOR - 17, x, FLOOR - 6, go, .75, 46);
        disc(44, FLOOR - 18, 9 * pulse(now, go - .02, .2), '#ffe9a8', .9);
        blast(x, FLOOR - 7, hit, 1.1); coin(x, FLOOR - 14, hit + .3);
      });
      actor(k, 1, 30, FLOOR + 3, shots.map(s => [s[0], 'fire', 60]), 34);
    },
    /* gun against gun: whoever is right first */
    duel(o) {
      const k = o.k, wet = k === 'f';
      if (o.o) sea(FLOOR - 6, wet ? 0 : 44, wet ? W : 116);
      const a1 = .7, a2 = 2.1, a3 = 3.6, d = .8, f = lands(k, 'fire');
      shell(38, FLOOR - 16, 112, FLOOR - 1, a1 + f, d, 38); blast(112, FLOOR - 1, a1 + f + d, .7);
      shell(122, FLOOR - 16, 50, FLOOR - 1, a2 + f, d, 38); blast(50, FLOOR - 1, a2 + f + d, .7);
      shell(38, FLOOR - 16, 134, FLOOR - 8, a3 + f, d, 44); blast(134, FLOOR - 8, a3 + f + d, 1.5);
      actor(k, 2, 134, FLOOR + 3, [[a2, 'fire', 0], [a3 + f + d, 'die', 1]], 34);
      actor(k, 1, 26, FLOOR + 3, [[a1, 'fire', 60], [a3, 'fire', 60]], 34);
      if (!wet) { actor('p', 1, 47, FLOOR + 8, null, 19); actor('p', 2, 113, FLOOR + 8, [[a3 + f + d + .3, 'move', 128]], 19); }
    },
    /* two moves before they can answer */
    blitz(o) {
      const k = o.k, h1 = 1.7 + lands(k), h2 = 2.6 + lands(k), flash = Math.max(pulse(now, 1.3, .3), pulse(now, 2.5, .25));
      box(0, 0, W, H, '#fff6c8', flash * .55);
      if (flash) { bolt(26 + (now > 2 ? 48 : 0), 0, FLOOR - 24, floor(now * 9), 1); }
      actor('n', 2, 78, FLOOR + 1, [[h1, 'die', 1]], 27); actor('q', 2, 128, FLOOR + 1, [[h2, 'die', 1]], 30);
      [[1.7, 26, 78], [2.6, 78, 128]].forEach(([at, a, b]) => { const v = pulse(now, at + .15, .6); if (v) for (let i = 0; i < 6; i++) line(a, FLOOR - 4 - i * 4, b - 8, FLOOR - 4 - i * 4, '#ffe680', 1.6, v * .8); });
      actor(k, 1, 26, FLOOR + 1, [[1.7, 'attack', 78], [2.6, 'attack', 128]], 32);
      blast(78, FLOOR - 9, h1, 1); blast(128, FLOOR - 9, h2, 1.4);
      for (let i = 0; i < 4; i++) coin(108 + i * 11, FLOOR - 14, h2 + .5 + i * .1);
    },
    /* an invader changes his coat */
    annex(o) {
      const turn = 2.7, mine = now > turn, r = ease(now, turn - .5, turn + .5);
      oval(66, FLOOR + 6, 70 * (.6 + .4 * r), 13, paint[1], .3 + .2 * r);
      flag(26, FLOOR - 2, 1, 34);
      if (now > turn - .5 && now < turn + .7) for (let i = 0; i < 14; i++) { const a = i * PI2 / 14 + now * 4; disc(78 + cos(a) * 24 * (1.3 - r), FLOOR - 12 + sin(a) * 22 * (1.3 - r), 2, '#ffd76a', 1 - r); }
      const hit = 4.2 + lands(o.k);
      actor('p', 2, 128, FLOOR + 2, [[hit, 'die', 1]], 23); actor('p', 2, 146, FLOOR + 7, [[3.2, 'move', 150]], 22);
      if (!mine) actor(o.k, 2, 136, FLOOR + 1, [[.5, 'move', 106], [1.4, 'move', 78]], 32);
      else actor(o.k, 1, 78, FLOOR + 1, [[4.2, 'attack', 128]], 32 * (1 + .25 * pulse(now, turn, .4)));
      disc(78, FLOOR - 14, 28 * pulse(now, turn - .12, .3), '#fff', .9);
      actor('p', 1, 44, FLOOR + 7, null, 21); actor('k', 1, 12, FLOOR + 6, null, 24);
      blast(128, FLOOR - 9, hit, .9);
    },
    /* fog of war: you see only what your light touches */
    dark(o) {
      const wet = o.o === 'sea', cast = o.r.split('');
      if (wet) sea(FLOOR - 6);
      if (o.o === 'wall') { wall(72, FLOOR + 1); wall(112, FLOOR + 1, 24); }
      setting(o.x === 'radar' ? 'radar' : '');
      const lx = 30 + 110 * ease(now, .5, 2.6) - 34 * ease(now, 3, 3.9), hero = wet ? 'f' : 'n', tx = 90, hit = 4.4 + lands(hero), sides = o.x === 'three' ? [2, 4, 2] : o.x === 'four' ? [2, 5, 2, 5] : [2, 2, 2];
      const spots = cast.map((k, i) => { const x = 90 + i * (54 / Math.max(1, cast.length - 1)), y = k === 'j' ? FLOOR - 20 : FLOOR + i % 2 * 5; actor(k, sides[i], x, y, i ? null : [[hit, 'die', 1]], 27); return [x, y]; });
      const film = c;
      /* paint the night on its own sheet, then cut the light out of it */
      const n = night(film.getTransform());
      if (n) {
        c = n;
        c.globalCompositeOperation = 'source-over'; c.clearRect(-20, -20, W + 40, H + 40);
        box(-20, -20, W + 40, H + 40, o.x === 'snow' ? '#c9d7e2' : '#0a0f1c', o.x === 'snow' ? .93 : .92);
        c.globalCompositeOperation = 'destination-out';
        const hole = (x, y, r) => { const g = c.createRadialGradient(x, y, r * .45, x, y, r); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, PI2); c.fill(); };
        hole(24, FLOOR - 10, 27); hole(lx, FLOOR - 12, 25);
        c.globalCompositeOperation = 'source-over';
        c = film;
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(n.canvas, 0, 0, film.canvas.width, film.canvas.height, 0, 0, film.canvas.width, film.canvas.height); c.restore();
      }
      spots.forEach(([x, y], i) => { if (abs(x - lx) > 22 && (i || now < hit)) { const a = sin(now * 1.7 + i * 2) > -.8 ? .95 : 0; disc(x - 3, y - 15, 1.5, '#ff5a4a', a); disc(x + 3, y - 15, 1.5, '#ff5a4a', a); } });
      ring(lx, FLOOR - 12, 24, '#ffe9b0', 1, .5);
      actor(hero, 1, 24, FLOOR + 1, [[4.4, 'attack', tx]], 28);
      blast(tx, FLOOR - 9, hit, 1.1);
    },
    /* ships come in, the flag goes up, and the port pays */
    dock(o) {
      sea(FLOOR - 7);
      if (o.x === 'ice') [20, 62, 104].forEach((x, i) => poly([[x - 9, FLOOR + 6 + i], [x - 6, FLOOR + 1 + i], [x + 8, FLOOR + 2 + i], [x + 11, FLOOR + 7 + i]], '#eef6fb', .95));
      const home = now > 3.1;
      if (o.x === 'city') { oval(124, FLOOR + 3, 30, 8, '#5d8a55', 1); city(126, FLOOR, home ? 1 : 2, 1.2); } else port(126, FLOOR, home ? 1 : 3);
      actor('f', 1, 8, FLOOR + 5, [[.4, 'move', 40], [1.3, 'move', 70], [2.2, 'move', 98]], 34);
      if (home) for (let i = 0; i < 7; i++) coin(112 + i * 5, FLOOR - 18 + i % 2 * 5, 3.2 + i * .28);
      ring(126, FLOOR - 12, 40 * ease(now, 3.1, 3.8), paint[1], 2.4, home ? cl(1 - (now - 3.1) * 1.4) : 0);
    },
    /* barges hit the beach and the army runs out */
    landing(o) {
      poly([[86, H], [98, FLOOR - 5], [W, FLOOR - 11], [W, H]], o.x === 'isle' ? '#6f9460' : '#dcc58c');
      sea(FLOOR - 4, 0, 100);
      if (o.x === 'port') port(140, FLOOR - 7, now > 5 ? 1 : 2);
      const hit = 4.3 + lands('p');
      actor('p', 2, 140, FLOOR - 1, [[hit, 'die', 1]], 23); actor(o.x === 'war' ? 'a' : 'p', 2, 152, FLOOR + 6, [[4.9, 'move', 156]], 24);
      if (o.x === 'war') { for (let i = 0; i < 4; i++) { const at = .6 + i * .8, x = 24 + rnd(i) * 50; shell(150, FLOOR - 14, x, FLOOR + 6, at, .6, 40); if (now > at + .6 && now < at + 1.3) { const t = now - at - .6; for (let j = 0; j < 6; j++) disc(x + (j - 2.5) * 5 * t * 2, FLOOR + 6 - 46 * t + 64 * t * t, 2.2, '#e4f6fc', 1 - t / .7); } } }
      actor('g', 1, 6, FLOOR + 8, [[.3, 'move', 38], [1.2, 'move', 66], [2, 'move', 88]], 40);
      if (now > 2.8) [0, 1, 2].forEach(i => actor('p', 1, 92, FLOOR + 1 + i * 5, i === 2 ? [[2.8, 'move', 108], [3.5, 'move', 120], [4.3, 'attack', 140]] : [[2.9 + i * .3, 'move', 104 + i * 4], [3.8 + i * .3, 'move', 118 + i * 6]], 22));
      blast(140, FLOOR - 10, hit, 1);
    },
    /* the ice breaks: be off it in time */
    ice(o) {
      const k = o.k, crack = 3, ship = k === 'f';
      sea(FLOOR - 5);
      const w = ship ? 0 : 1, open = ease(now, crack, crack + 1.6);
      [[12, 34], [46, 30], [78, 34], [112, 40]].forEach(([x, len], i) => {
        const melts = i === 1 || i === 2, dy = melts ? 15 * open : 0, tilt = melts ? (i === 1 ? -.35 : .35) * open : 0;
        c.save(); c.translate(x + len / 2 + (melts ? (i - 1.5) * 14 * open : 0), FLOOR + 2 + dy); c.rotate(tilt); c.globalAlpha = melts ? 1 - .75 * open : 1;
        poly([[-len / 2, 5], [-len / 2 + 3, -4], [len / 2 - 2, -4], [len / 2 + 1, 5]], '#eaf4fa', c.globalAlpha); poly([[-len / 2, 5], [len / 2 + 1, 5], [len / 2 - 2, 9], [-len / 2 + 4, 9]], '#a8cbe0', c.globalAlpha);
        c.restore();
      });
      if (now > 1.4 && now < crack + .7) { const g = ease(now, 1.4, crack); c.strokeStyle = '#1f5b80'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(77, FLOOR - 3); for (let i = 1; i <= 6; i++) c.lineTo(77 + (rnd(i) - .5) * 40 * g, FLOOR - 3 + i * 2 * g); c.stroke(); }
      const quake = pulse(now, crack - .2, .5); if (quake) box(0, 0, W, H, '#fff', quake * .4);
      actor('p', 2, 92, FLOOR + 1, [[crack + .2, 'die', 1]], 23); if (now > crack + .4 && now < crack + 1.2) for (let j = 0; j < 8; j++) { const t = now - crack - .4; disc(92 + (j - 3.5) * 9 * t, FLOOR - 50 * t + 62 * t * t, 2, '#e4f6fc', 1 - t / .8); }
      if (ship) {
        actor('p', 1, 60, FLOOR + 1, [[1.7, 'move', 40], [2.4, 'move', 24]], 22);
        actor('f', 1, -14, FLOOR + 7, [[crack + .7, 'move', 30], [crack + 1.6, 'move', 70], [crack + 2.4, 'move', 104]], 36);
      } else actor(k, 1, 26, FLOOR + 1, [[.6, 'move', 58], [2.1, 'move', 88 * w], [2.75, 'move', 130]], 29);
      if (o.x === 'war') blast(140, FLOOR - 12, 5.2, 1.2);
    },
    /* planes turn around each other, and one goes down */
    dogfight(o) {
      setting(o.x);
      const hit = 4.1;
      for (let i = 0; i < 4; i++) cloud(((i * 53 - now * 9) % 210 + 210) % 210 - 24, 24 + i % 2 * 30, .9, .4);
      const fly = (side, phase, down) => {
        const at = s => { const a = s * 1.5 + phase; return [80 + cos(a) * 54, 38 + sin(a * 2) * 17]; };
        const s = down ? Math.min(now, hit) : now, [x, y] = at(s), [x2, y2] = at(s + .03), fall = down ? Math.max(0, now - hit) : 0;
        if (fall > 1.3) return;
        for (let i = 1; i < 10; i++) { const [tx, ty] = at(s - i * .05); disc(tx, ty, 1 + i * .32, fall ? '#3a3a40' : '#fff', .42 - i * .04); }
        const img = sprite('j', side);
        if (img) { c.save(); c.translate(x + fall * 18, y + fall * fall * 44); c.rotate(Math.atan2(y2 - y, x2 - x) + Math.PI / 2 + fall * 8); c.drawImage(img, -14, -14, 28, 28); c.restore(); }
      };
      fly(2, Math.PI, 1); fly(1, 0); if (o.x === 'hunt') fly(1, 1);
      for (let i = 0; i < 7; i++) { const t = now - 3.4 - i * .1; if (t > 0 && t < .16) { const a = 3.4 * 1.5; line(80 + cos(a) * 54, 38 + sin(a * 2) * 17, 80 - cos(a) * 54 * (t / .16), 38 + 17 * sin(a * 2) * t * 4, '#ffe066', 1.4, .9); } }
      const a = hit * 1.5 + Math.PI; blast(80 + cos(a) * 54, 38 + sin(a * 2) * 17, hit, 1.3);
    },
    /* clouds turn a jet back, until it finds the gap or the men on the ground do the job */
    cloud(o) {
      const gap = !o.e, x = 92;
      [8, 24, 40, 56].forEach((y, i) => { if (gap && i === 2) return; cloud(x + sin(now + i) * 2, y, 1.05, .93, i % 2 ? '#b9b3d2' : '#d5d0e6'); });
      if (o.e) { city(x, FLOOR + 2, now > 5 ? 1 : 2, .9); [0, 1, 2, 3].forEach(i => cloud(x - 34 + i * 23, 24 + i % 2 * 5, .9, .85, '#c9c3de')); }
      const back = pulse(now, 1.7, .5); ring(x - 16, 24, 20 * ease(now, 1.7, 2.2), '#fff', 2, back);
      const go = gap ? 3.4 : 9, hit = go + 1.1, jx = now < 1.8 ? 12 + 60 * ease(now, .4, 1.8) : now < 3 ? 72 - 46 * ease(now, 1.8, 2.8) : 26 + 112 * ease(now, go, go + 1.1), jy = now < 3 ? 24 : 24 + 16 * ease(now, go - .4, go);
      for (let i = 1; i < 8; i++) disc(jx - (now > 1.8 && now < 3 ? -1 : 1) * i * 5, jy, 1 + i * .3, '#fff', .35 - i * .04);
      const img = sprite('j', 1);
      if (img) { c.save(); c.translate(jx, jy); c.rotate(now > 1.8 && now < 3 ? -Math.PI / 2 : Math.PI / 2); c.drawImage(img, -15, -15, 30, 30); c.restore(); }
      if (gap) { actor('j', 2, 142, 52, [[hit, 'die', 1]], 28); blast(142, 40, hit, 1.2); actor('p', 1, 34, FLOOR + 6, null, 20); } else actor('p', 1, 14, FLOOR + 7, [[2.8, 'move', 36], [3.5, 'move', 56], [4.3, 'move', 80]], 23);
    },
    /* no plane gets past the radar, so a Pawn takes the tower */
    radar(o) {
      const at = 3.1 + lands('p'), mine = now > at;
      tower(96, FLOOR, o.r && !mine ? 3 : mine ? 1 : 2); if (o.n) tower(142, FLOOR - 4, 2);
      if (!mine) { c.globalAlpha = .16; c.fillStyle = paint[o.r ? 3 : 2]; c.beginPath(); c.arc(96, FLOOR - 34, 40, 0, PI2); c.fill(); c.globalAlpha = 1; } else ring(96, FLOOR - 34, 44 * ease(now, at, at + .7), paint[1], 2.4, cl(1 - (now - at)));
      const jx = now < 1.6 ? 8 + 44 * ease(now, .3, 1.4) : now < 2.8 ? 52 - 36 * ease(now, 1.6, 2.6) : 16 + 180 * ease(now, at + .5, at + 1.7), turn = now > 1.6 && now < 2.8;
      for (let i = 1; i < 8; i++) disc(jx - (turn ? -1 : 1) * i * 5, 20, 1 + i * .3, '#fff', .35 - i * .04);
      const img = sprite('j', 1); if (img) { c.save(); c.translate(jx, 20); c.rotate((turn ? -1 : 1) * Math.PI / 2); c.drawImage(img, -15, -15, 30, 30); c.restore(); }
      if (now > 1.4 && now < 2) { line(96, FLOOR - 34, 56, 20, '#ff5a4a', 2, pulse(now, 1.4, .6)); }
      if (!o.r) actor('p', 2, 98, FLOOR + 6, [[at, 'die', 1]], 22);
      actor('p', 1, 20, FLOOR + 6, [[1.1, 'move', 40], [1.9, 'move', 62], [3.1, 'attack', 92]], 24);
      blast(96, FLOOR - 6, at, .8);
    },
    /* three or four armies want one crown */
    crowns(o) {
      const n = +o.n, homes = [[16, 76, 1], [144, 76, 2], [144, 34, 4], [16, 34, 5]].slice(0, n), kinds = ['q', 'r', 'n', 'b'];
      if (o.x === 'peak') peak(80, 62, .8);
      homes.forEach(([x, y, s]) => { poly([[80, 54], [x, y - 30], [x, y + 14]], paint[s], .2); flag(x < 80 ? 6 : 141, y - 2, s, 24); });
      const lift = o.x === 'peak' ? 20 : 0, win = 5, glow = ease(now, win, win + .4);
      homes.slice(1).forEach(([x, y, s], i) => {
        const at = .5 + i * .3, near = 80 + (x - 80) * .42, ny = 54 + (y - 54) * .45, out = 2.3 + i * .85;
        actor(o.f ? 'k' : kinds[i + 1], s, x + (x < 80 ? 12 : -12), y, [[at, 'move', near, ny], [out, 'die', x < 80 ? -1 : 1]], 27);
        actor('p', s, x + (x < 80 ? 4 : -4), y + 6, [[at + .5, 'move', x + (x < 80 ? 22 : -22), y + 2]], 18);
        blast(near, ny - 9, out, .9);
      });
      actor(kinds[0], 1, 28, 76, [[.6, 'move', 52, 66], [win - .6, 'move', 74, 62]], o.b ? 34 : 29); actor('p', 1, 18, 82, [[1.2, 'move', 36, 76]], 19);
      crown(80, 42 - lift + sin(now * 2) * 2 - 6 * glow, 1 + .4 * glow, glow);
      if (o.b && glow) fireworks(win);
    },
    /* friends on your side, two against two */
    ally(o) {
      const at = i => 1.5 + i * 1.15;
      flag(8, FLOOR - 24, 1, 28); flag(24, FLOOR - 28, 6, 28); flag(138, FLOOR - 24, 2, 28); flag(122, FLOOR - 28, 5, 28);
      o.r.split('').forEach((k, i) => { const hero = o.b[i], hit = at(i) + lands(hero), y = FLOOR - 9 + i * 9; actor(k, i % 2 ? 5 : 2, 146, y, [[.4 + i * .1, 'move', 102 + i * 5], [hit, 'die', 1]], 26); blast(102 + i * 5, y - 9, hit, .8); });
      o.b.split('').forEach((k, i) => actor(k, i % 2 ? 6 : 1, 14, FLOOR - 9 + i * 9, [[.4 + i * .1, 'move', 50 + i * 5], [at(i), 'attack', 102 + i * 5]], 26));
      const cheer = ease(now, 5, 5.3); if (cheer) { ring(104, FLOOR - 16, 60 * ease(now, 5, 5.9), paint[6], 2.5, 1 - ease(now, 5, 5.9)); ring(104, FLOOR - 16, 46 * ease(now, 5, 5.9), paint[1], 2.5, 1 - ease(now, 5, 5.9)); }
    },
    /* three armies fall, one King stands */
    finale() {
      const win = 4;
      for (let i = 0; i < 14; i++) { const a = i * PI2 / 14 + now * .16; poly([[80, 40], [80 + cos(a) * 130, 40 + sin(a) * 130], [80 + cos(a + .15) * 130, 40 + sin(a + .15) * 130]], '#ffd76a', .05 + .16 * ease(now, win, win + 1)); }
      poly([[30, H], [66, FLOOR - 12], [94, FLOOR - 12], [130, H]], '#39507e');
      [[20, 78, 2, 'q', 1], [140, 78, 4, 'r', 1.9], [122, 50, 5, 'n', 2.8]].forEach(([x, y, s, k, at]) => { const fall = ease(now, at + .3, at + .9), side = x < 80 ? -1 : 1; c.save(); c.translate(x + side * 11, y); c.rotate(side * 1.45 * fall); c.globalAlpha = 1; flag(0, 0, s, 30); c.restore(); actor(k, s, x, y, [[at + .3, 'die', side]], 28); blast(x, y - 9, at + .3, 1); });
      actor('k', 1, 80, FLOOR - 10, [[1, 'move', 80], [1.9, 'move', 80], [2.8, 'move', 80]], 38 + 8 * ease(now, win, win + .5));
      crown(80, 15 - 3 * sin(now * 2), .5 + ease(now, win, win + .5), ease(now, win, win + .5));
      if (now > win) fireworks(win);
    }
  };
  function crown(x, y, s, glow) {
    if (glow) for (let i = 0; i < 10; i++) { const a = i * PI2 / 10 + now; line(x + cos(a) * 14 * s, y + sin(a) * 14 * s, x + cos(a) * 21 * s, y + sin(a) * 21 * s, '#ffe39a', 1.6, glow * .8); }
    poly([[x - 11 * s, y + 7 * s], [x - 12 * s, y - 6 * s], [x - 5 * s, y], [x, y - 9 * s], [x + 5 * s, y], [x + 12 * s, y - 6 * s], [x + 11 * s, y + 7 * s]], '#f2bd3d');
    box(x - 11 * s, y + 4 * s, 22 * s, 3.4 * s, '#c98a10'); [-12, 0, 12].forEach((d, i) => disc(x + d * s, y - (i === 1 ? 10 : 7) * s, 2 * s, '#fff1c0')); disc(x, y + 1.5 * s, 1.7 * s, '#e2483d');
  }
  function fireworks(from) {
    for (let i = 0; i < 6; i++) {
      const at = from + i * .36, t = now - at, x = 24 + rnd(i * 3 + 1) * 112, y = 12 + rnd(i * 3 + 2) * 26;
      if (t < 0 || t > 1) continue;
      for (let j = 0; j < 16; j++) { const a = j * PI2 / 16, r = 20 * (1 - Math.exp(-4 * t)); disc(x + cos(a) * r, y + sin(a) * r + 9 * t * t, 1.5, [paint[1], '#ffd76a', '#fff', paint[2]][i % 4], 1 - t); }
    }
  }
  /* one spare sheet for the fog scenes, the size of the canvas in use */
  let sheet = null;
  function night(m) {
    const cv = c.canvas;
    if (!sheet) sheet = document.createElement('canvas').getContext('2d');
    if (!sheet) return null;
    if (sheet.canvas.width < cv.width || sheet.canvas.height < cv.height) { sheet.canvas.width = Math.max(cv.width, sheet.canvas.width); sheet.canvas.height = Math.max(cv.height, sheet.canvas.height); }
    sheet.setTransform(m);
    return sheet;
  }

  /* one frame of a film, in its own 160 by 90 space. pad = extra space painted around it. */
  function film(n, t, act, pad) {
    const plot = PLOT[n]; if (!plot) return;
    now = t; look = LOOK[act] || LOOK[1]; pad = pad || 0;
    const g = c.createLinearGradient(0, -pad, 0, FLOOR); g.addColorStop(0, look[0]); g.addColorStop(1, look[1]);
    c.fillStyle = g; c.fillRect(-pad, -pad, W + pad * 2, H + pad * 2);
    disc(124, 18, 8, '#fff6d8', act === 6 || act === 11 || act === 12 || act === 15 ? .35 : .75);
    [[.7, 10, 0], [1.1, 6, 3]].forEach(([f, h, s], i) => { c.globalAlpha = i ? 1 : .55; c.fillStyle = look[2]; c.beginPath(); c.moveTo(-pad, H); for (let x = -pad; x <= W + pad; x += 5) c.lineTo(x, FLOOR - 13 + i * 5 - h * (sin(x * .045 * f + s + n) + sin(x * .021 + n * 2) + 1) * .6); c.lineTo(W + pad, H); c.fill(); });
    c.globalAlpha = 1;
    if (act === 15) for (let i = 0; i < 24; i++) disc(rnd(i) * W, rnd(i + 50) * 46, .7, '#fff', .4 + .5 * sin(now * 2 + i));
    box(-pad, FLOOR - 9, W + pad * 2, H - FLOOR + 9 + pad, look[3]);
    for (let i = 0; i < 5; i++) box(-pad, FLOOR - 9 + i * 5, W + pad * 2, 1, '#000', .05);
    c.save(); SCENES[plot.scene](plot); c.restore();
    c.globalAlpha = 1;
    if (act === 4 || act === 9) for (let i = 0; i < 16; i++) disc((rnd(i) * W + t * (6 + i % 5) + sin(t + i) * 5) % W, (rnd(i + 30) * H + t * (12 + i % 7)) % H, .9 + i % 3 * .3, '#fff', .8);
    if (act === 11) for (let i = 0; i < 16; i++) { const x = (rnd(i) * W - t * 40 + 4000) % W, y = (rnd(i + 30) * H + t * 120) % H; line(x, y, x - 2, y + 7, '#cfd2ff', .7, .4); }
  }

  /* ---------- weather over a whole map band (in screen pixels) ---------- */
  const WEATHER = {
    birds(t, w, h) { for (let i = 0; i < 7; i++) { const x = (rnd(i) * w + t * (16 + i * 3)) % (w + 60) - 30, y = 150 + rnd(i + 9) * (h - 200) + sin(t + i) * 12, f = sin(t * 8 + i * 2) * 4; c.strokeStyle = '#1d2a18'; c.globalAlpha = .6; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - 7, y - f); c.quadraticCurveTo(x - 3, y - 3, x, y); c.quadraticCurveTo(x + 3, y - 3, x + 7, y - f); c.stroke(); } shade(t, w, h); },
    sand(t, w, h) { for (let i = 0; i < 46; i++) { const x = (rnd(i) * w + t * (50 + rnd(i + 3) * 70)) % (w + 80) - 40, y = rnd(i + 9) * h + sin(t * 1.4 + i) * 8; line(x, y, x + 13 + rnd(i) * 18, y - 1, '#f8e3b0', 1.2, .34); } },
    dust(t, w, h) { WEATHER.sand(t * .5, w, h); for (let i = 0; i < 6; i++) { const y = 200 + i * (h - 260) / 6, p = (t * .4 + rnd(i)) % 1, x = i % 2 ? w - 26 : 26; disc(x, y, 14 * p + 3, i % 3 ? '#ffb95c' : '#fff0c0', p < .1 ? .8 : 0); disc(x, y - 26 * p, 7 + 16 * p, '#6b5a3c', .28 * (1 - p)); } },
    leaves(t, w, h) { for (let i = 0; i < 18; i++) { const y = (rnd(i) * h + t * (16 + rnd(i + 4) * 16)) % h, x = rnd(i + 8) * w + sin(t * 1.2 + i) * 22; c.save(); c.translate(x, y); c.rotate(t * 1.5 + i); oval(0, 0, 4, 1.8, i % 3 ? '#a8b45c' : '#d2934a', .75); c.restore(); } for (let i = 0; i < 16; i++) disc(rnd(i + 60) * w + sin(t * .7 + i) * 14, rnd(i + 80) * h + cos(t * .6 + i) * 14, 2, '#eaff9a', cl(sin(t * 2 + i * 1.7)) * .9); },
    snow(t, w, h) { for (let i = 0; i < 70; i++) disc((rnd(i) * w + sin(t * .7 + i) * 18 + t * 8) % w, (rnd(i + 90) * h + t * (24 + rnd(i) * 32)) % h, 1 + rnd(i + 5) * 1.9, '#fff', .8); },
    embers(t, w, h) { for (let i = 0; i < 26; i++) { const p = (t * (.09 + rnd(i) * .1) + rnd(i + 3)) % 1, x = (i % 2 ? w * .88 : w * .1) + (rnd(i + 7) - .5) * 60 + sin(t + i) * 9; disc(x, h - p * h, 1.7, '#ff9a4a', (1 - p) * .9); } for (let i = 0; i < 9; i++) { const p = (t * .13 + i / 9) % 1, x = i % 2 ? w * .92 : w * .06; disc(x + 16 * p, 160 + i * (h - 200) / 9 - 80 * p, 9 + 24 * p, '#26262b', .32 * (1 - p)); } },
    gulls(t, w, h) { WEATHER.birds(t * 1.2, w, h); for (let i = 0; i < 30; i++) { const y = rnd(i) * h, a = cl(sin(t * 1.6 + i * 1.9)); line(rnd(i + 5) * w - 8 * a, y, rnd(i + 5) * w + 8 * a, y, '#e9fbff', 1.3, a * .55); } },
    jets(t, w, h) { for (let i = 0; i < 3; i++) { const p = (t * .13 + i / 3) % 1, x = -80 + p * (w + 160), y = 190 + i * (h - 300) / 2.4 - p * 90; for (let j = 0; j < 16; j++) disc(x - j * 8, y + j * 1.8, 1.6 + j * .22, '#fff', .55 - j * .033); const s = sprite('j', i === 1 ? 2 : 1); if (s) { c.save(); c.translate(x, y); c.rotate(Math.PI / 2 - .22); c.drawImage(s, -13, -13, 26, 26); c.restore(); } } shade(t, w, h, '#fff', .16); },
    storm(t, w, h) { for (let i = 0; i < 60; i++) { const x = (rnd(i) * (w + 60) - t * 60 + 60000) % (w + 60), y = (rnd(i + 50) * h + t * (320 + rnd(i) * 160)) % h; line(x, y, x - 4, y + 15, '#cfd3ff', 1, .3); } const n = floor(t / 2.3), a = cl(1 - (t % 2.3) * 3.4) * (sin(t * 60) > -.5 ? 1 : .3); if (a > 0) { const x = rnd(n) > .5 ? w * .1 : w * .88, y = 130 + rnd(n + 3) * (h - 320); c.save(); c.translate(x, y); c.scale(3, 3); bolt(0, 0, 42, n, a); c.restore(); box(0, 0, w, h, '#d9ccff', a * .16); } },
    sweep(t, w, h) { for (let i = 0; i < 4; i++) { const x = i % 2 ? w : 0, y = 190 + i * (h - 240) / 4, a = (i % 2 ? Math.PI : 0) + sin(t * .7 + i * 1.7) * .75; const g = c.createLinearGradient(x, y, x + cos(a) * 260, y + sin(a) * 260); g.addColorStop(0, 'rgba(214,236,255,.42)'); g.addColorStop(1, 'rgba(214,236,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.lineTo(x + cos(a - .13) * 270, y + sin(a - .13) * 270); c.lineTo(x + cos(a + .13) * 270, y + sin(a + .13) * 270); c.fill(); } },
    banners(t, w, h) { const set = [2, 4, 1, 5]; for (let i = 0; i < 40; i++) { const p = (t * (.05 + rnd(i) * .05) + rnd(i + 4)) % 1; c.save(); c.translate(rnd(i + 8) * w + sin(t + i) * 16, p * h); c.rotate(sin(t * 2 + i)); box(-2.5, -4, 5, 8 * abs(cos(t * 2.4 + i)), paint[set[i % 4]], .7 * sin(Math.PI * p)); c.restore(); } },
    stars(t, w, h) { for (let i = 0; i < 60; i++) disc(rnd(i) * w, rnd(i + 70) * h, 1.3, '#fff', .25 + .55 * abs(sin(t * 1.2 + i * 2.1))); for (let i = 0; i < 3; i++) { const p = (t * .22 + i / 3) % 1, x0 = w * .16, y0 = h * (.8 - i * .2), x1 = w * .84, y1 = h * (.35 + i * .2); for (let j = 0; j < 14; j++) { const u = p - j * .013; if (u > 0) disc(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - 150 * 4 * u * (1 - u) * .5, 2.5 - j * .15, j ? '#ffb95c' : '#fff', .9 - j * .06); } disc(x1, y1, 40 * cl((p - .96) * 25), '#ffd76a', p > .96 ? .5 : 0); } }
  };
  function shade(t, w, h, colour, a) { for (let i = 0; i < 3; i++) { const x = (rnd(i + 20) * w + t * 9) % (w + 260) - 130, y = 180 + i * (h - 260) / 2.5; cloud(x, y, 4.4, a || .045, colour || '#000'); } }

  /* ---------- the map ---------- */
  const calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  let bands = [], watcher = null, timer = 0, last = 0, big = null;
  /* where the film of a mission sits: beside its badge, on the free side of the road */
  function frameOf(m, w) {
    const mid = m.x > 40 && m.x < 60, left = w * m.x / 100 + 56, s = mid ? Math.min(.82, (w - 10 - left) / W) : Math.min(1.45, (w * .62 - 40) / W);
    const cx = mid ? left + W * s / 2 : m.x < 50 ? w - 14 - W * s / 2 : 14 + W * s / 2;
    return { s, x: cx - W * s / 2, y: m.y - H * s / 2 + 12, w: W * s, h: H * s };
  }
  const point = (a, b, u) => { const my = (a.y + b.y) / 2, v = 1 - u; return { x: v * v * v * a.x + 3 * v * v * u * a.x + 3 * v * u * u * b.x + u * u * u * b.x, y: v * v * v * a.y + 3 * v * v * u * my + 3 * v * u * u * my + u * u * u * b.y }; };

  function drawBand(band, t) {
    const { cv, ctx, missions, act } = band, w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    c = ctx; look = LOOK[act];
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const top = -cv.getBoundingClientRect().top, bottom = top + window.innerHeight;
    now = t; WEATHER[look[4]](t, w, h);
    /* your column marches up the part of the road you hold */
    const held = missions.filter((m, i) => m.done || (i && missions[i - 1].done)), legs = held.length - 1;
    if (legs > 0) for (let i = 0; i < 4; i++) {
      const at = ((t * .32 - i * .085) % legs + legs) % legs, k = floor(at), a = held[k], b = held[k + 1], p = point(a, b, at - k), hop = abs(sin((t * 5 + i * 1.3))) * 3, s = sprite(i ? 'p' : 'n', 1);
      if (p.y < top - 40 || p.y > bottom + 40) continue;
      oval(p.x * w / 100, p.y + 2, 6, 2, '#000', .35);
      if (s) c.drawImage(s, p.x * w / 100 - 11, p.y - 19 - hop, 22, 22);
    }
    for (const m of missions) {
      const f = frameOf(m, w);
      if (f.y > bottom || f.y + f.h < top) continue;
      const start = m.next ? band.reveal : 0, show = start ? ease((performance.now() - start) / 1000, .5, 1.5) : 1, r = 9;
      c.save();
      c.shadowColor = m.next ? 'rgba(127,178,255,.95)' : 'rgba(0,0,0,.7)'; c.shadowBlur = (m.next ? 13 + 5 * sin(t * 3) : 8) * dpr; c.fillStyle = '#0a0f14';
      c.beginPath(); trace(f.x, f.y, f.w, f.h, r); c.fill();
      c.shadowBlur = 0; c.shadowColor = 'transparent';
      c.beginPath(); trace(f.x, f.y, f.w, f.h, r); c.clip();
      c.save(); c.translate(f.x, f.y); c.scale(f.s, f.s);
      const local = (t + m.n * 1.7) % LOOP;
      film(m.n, m.open ? local : 1.2 + sin(t * .3 + m.n) * .15, act);
      c.restore();
      const dip = m.open ? Math.max(cl(1 - local * 4), cl((local - LOOP + .25) * 4)) : 0;
      if (dip) box(f.x, f.y, f.w, f.h, '#0a0f14', dip);
      if (!m.open || show < 1) mist(f, t + m.n, m.open ? 1 - show : 1);
      c.restore();
      c.save(); c.globalAlpha = m.open ? 1 : .5; c.strokeStyle = m.next ? '#cfe2ff' : m.done ? '#e0b84f' : '#69736c'; c.lineWidth = m.next ? 2.6 : 1.8; c.beginPath(); trace(f.x, f.y, f.w, f.h, r); c.stroke(); c.restore();
    }
  }
  /* the fog of war that covers a mission you have not reached */
  function mist(f, t, a) {
    box(f.x, f.y, f.w, f.h, '#141a22', .62 * a);
    for (let i = 0; i < 6; i++) cloud(f.x + ((rnd(i) * (f.w + 90) + t * (6 + i)) % (f.w + 90)) - 45, f.y + f.h * (.2 + .13 * i), 1.5, .13 * a, '#c3ccd8');
  }
  function trace(x, y, w, h, r) { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  /* ---------- the briefing film ---------- */
  function drawBig(t) {
    const { cv, ctx, n, act } = big, w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    c = ctx;
    const run = calm.matches ? 3.2 : (performance.now() - big.start) / 1000, local = calm.matches ? run : run % LOOP, zoom = 1 + .05 * sin(run * .35), s = w / W * zoom;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    c.translate(w / 2, Math.min(h * .5, H * s * .5 + 6)); c.scale(s, s); c.translate(-W / 2, -H / 2);
    film(n, local, act, 60);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!calm.matches) { const dip = Math.max(run < LOOP ? 0 : cl(1 - local * 4), cl((local - LOOP + .25) * 4)); if (dip) box(0, 0, w, h, '#09131c', dip); }
  }

  /* ---------- the clock: about 30 frames a second, and only for what can be seen ---------- */
  function covered() { const m = document.getElementById('modal'); return !!(m && !m.classList.contains('hidden')); }
  function tick(ms) {
    timer = 0;
    if (big && !big.cv.isConnected) big = null;
    bands = bands.filter(b => b.cv.isConnected);
    if (ms - last >= 31) {
      last = ms;
      try {
        if (big) drawBig(ms / 1000);
        else if (!covered()) bands.forEach(b => { if (b.seen) drawBand(b, calm.matches ? 3.2 : ms / 1000); });
      } catch (e) { console.warn('story:', e); bands = []; big = null; return; }   /* a film must never stop the game */
    }
    wake();
  }
  function wake() {
    if (timer || document.hidden) return;
    const map = document.getElementById('scr-map');
    if (!big && !(bands.length && map && !map.classList.contains('hidden'))) return;
    if (calm.matches && last && performance.now() - last < 400) { timer = setTimeout(() => { timer = 0; timer = requestAnimationFrame(tick); }, 400); return; }
    timer = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', wake);

  return {
    plots: PLOT, scenes: Object.keys(SCENES), LOOP,
    /* the painted pieces, also used by the mission examples (demo.js) */
    sprite, paint,
    /* the piece drawings, the army colours of the game, and the edge colour of your own pieces */
    setup(pieces, colours, rim) { art = pieces; Object.assign(paint, colours); if (rim) edge = rim; sprites.clear(); },
    /* list = one entry for each theatre: { sec, act, missions: [{ n, x (percent), y (pixels), open, done, next }], fresh } */
    map(list, open) {
      if (watcher) watcher.disconnect();
      bands = [];
      watcher = window.IntersectionObserver ? new IntersectionObserver(es => { es.forEach(e => { const b = bands.find(x => x.cv === e.target); if (!b) return; b.seen = e.isIntersecting; if (!b.seen) b.cv.width = b.cv.height = 1; }); wake(); }, { rootMargin: '120px' }) : null;
      list.forEach(item => {
        const cv = document.createElement('canvas'), ctx = cv.getContext && cv.getContext('2d');
        if (!ctx) return;
        cv.className = 'mapfilm'; cv.setAttribute('aria-hidden', 'true');
        const band = { cv, ctx, act: item.act, missions: item.missions, seen: !watcher, reveal: item.fresh ? performance.now() : 0 };
        /* a tap on a film opens its mission, the same as a tap on the badge */
        cv.addEventListener('click', e => {
          const box = cv.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
          const m = band.missions.find(q => { const f = frameOf(q, cv.clientWidth); return q.open && x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h; });
          if (m) open(m.n - 1);
        });
        item.sec.appendChild(cv); bands.push(band);
        if (watcher) watcher.observe(cv);
      });
      wake();
    },
    brief(cv, n, act) {
      const ctx = cv && cv.getContext && cv.getContext('2d');
      if (!ctx) { big = null; return; }
      big = { cv, ctx, n, act, start: big && big.n === n ? big.start : performance.now() };
      wake();
    },
    wake,
    /* tests: draw one frame of one film on any canvas */
    still(ctx, n, t, act, scale) { const keep = c; c = ctx; c.save(); c.scale(scale || 1, scale || 1); try { film(n, t, act); } finally { c.restore(); c = keep; } }
  };
})();
