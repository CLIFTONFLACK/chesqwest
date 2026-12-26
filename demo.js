/* chesQwest mission examples: before you deploy, the briefing plays the mission on its own board.
   DEMO.plan(L) works out what to show. It uses the rules in engine.js, so every example move is a legal one.
   DEMO.play(canvas, L, options) draws it. Every frame is a pure function of time.
   The enemy stands still in an example, unless the lesson is about something the enemy does. */
const DEMO = (() => {
  /* ---------- part 1: the plan ---------- */
  const KEYS = 'jpnbrqkafg';                                      /* index = piece type in engine.js */
  const at = (st, i) => [(i / st.W) | 0, i % st.W];
  const own = v => v && sideOf(v) === 1;
  const cells = (st, f) => { const out = []; for (let i = 0; i < st.N; i++) if (f(i)) out.push(i); return out; };
  const copy = st => Object.assign(clone(st), { ID: null, IC: st.IC.slice(), TR: st.TR.slice(), team: st.team, fac: st.fac });
  const gap = (st, a, b) => { const [r, c] = at(st, a), [q, d] = at(st, b); return Math.max(Math.abs(r - q), Math.abs(c - d)); };
  const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
  const site = (st, i) => st.CT[i] || st.PT[i] || st.TW[i];

  /* one part of the example: a heading, and the things that happen in order */
  class Beat {
    constructor(L, tag, head, icon, st) { this.L = L; this.tag = tag; this.head = head; this.icon = icon; this.st = st || makeState(L); this.acts = []; }
    put(k, ms, more) { const before = copy(this.st); this.acts.push(Object.assign({ k, ms, before }, more)); return this; }
    done() { this.acts[this.acts.length - 1].after = copy(this.st); return this; }
    say(text) { return this.put('say', 0, { text }).done(); }
    wait(ms) { return this.put('wait', ms).done(); }
    /* style: reach, path, aim, home, no, danger. A mark stays until the next clear(). */
    mark(list, style, ms) { return this.put('mark', ms === undefined ? 600 : ms, { list, style }).done(); }
    clear() { return this.put('clear', 0).done(); }
    move(m) {
      const v = this.st.B[m.f], w = this.st.B[m.t], act = m.k === 2 ? 'fire' : w ? 'attack' : 'move', t = typeOf(v);
      const hit = MOTION.hit(t, act) * SLOW, own = MOTION.ms(t, act) * SLOW;
      this.put('move', Math.max(own, w ? hit + MOTION.ms(typeOf(w), 'die') * .8 : 0) + 160, { m, v, w, act, hit: w ? hit : own * .85, own });
      apply(this.st, m);
      return this.done();
    }
    /* set one square: ways are drop (a piece lands), turn (it changes), strike, bounce (an attack that fails) */
    piece(i, v, way, ms) { this.put(way, ms || 900, { i, v, w: this.st.B[i] }); this.st.B[i] = v; if (way === 'drop' && v && this.st.TR[i] === 0) this.st.OW[i] = sideOf(v); return this.done(); }
    shield(i) { this.put('shield', 800, { i }); this.st.SH[i] = 1; return this.done(); }
    bounce(m) { return this.put('bounce', 1200, { m, v: this.st.B[m.f] }).done(); }
    paint(list, side, ms, more) { this.put('paint', ms, Object.assign({ list, side }, more)); for (const i of list) this.st.OW[i] = side; return this.done(); }
    coins(list, n) { return this.put('coins', 900, { list, n }).done(); }
    count(word, from, to, ms, list) { return this.put('count', ms, { word, from, to, list }).done(); }
    meter(share) { return this.put('meter', 0, { goal: share }).done(); }
    melt(round) { const r = this.put('melt', 1500); meltIce(this.st, round); return r.done(); }
    fog(r) { return this.put('fog', 1500, { r }).done(); }
    win(title) { return this.put('win', 1500, { title }).done(); }
  }
  const SLOW = 1.35;

  /* the cheapest road for the piece on square `from`: a list of moves that ends when goal(state, move) is true. null = there is none.
     A square that an enemy can hit costs more, so the example does not teach a careless move.
     cap: stop when no road can be cheaper than this. */
  function road(st, from, goal, most, cap) {
    const best = new Map([[from, 0]]), open = [{ i: from, cost: 0, st, moves: [] }];
    let expanded = 0;
    while (open.length && expanded++ < 70) {
      let k = 0;
      for (let q = 1; q < open.length; q++) if (open[q].cost < open[k].cost) k = q;
      const node = open.splice(k, 1)[0];
      if (node.cost >= cap) return null;
      if (node.end) return node;
      if (node.cost > (best.get(node.i) || 0) || node.moves.length >= (most || 7)) continue;
      for (const m of gen(node.st, node.i, [])) {
        const end = goal(node.st, m), v = node.st.B[m.t];
        if (m.k === 2 && !end) continue;
        const next = copy(node.st); apply(next, m);
        let cost = node.cost + 1 - (v && !end ? .2 : 0);
        if (!end) {
          if (best.has(m.t) && best.get(m.t) <= cost) continue;       /* the slow check below only adds to the cost */
          if (attacked(next, m.t)) cost += 1.3;
          if (best.has(m.t) && best.get(m.t) <= cost) continue;
          best.set(m.t, cost);
        }
        open.push({ i: m.t, cost, st: next, moves: node.moves.concat(m), end });
      }
    }
    return null;
  }
  function attacked(st, i) {
    for (let j = 0; j < st.N; j++) {
      const v = st.B[j];
      if (v && sideOf(v) !== 1 && sideOf(v) !== 3 && hostile(st, sideOf(v), 1)) for (const m of gen(st, j, [])) if (m.t === i) return true;
    }
    return false;
  }
  /* the best road of any of your pieces. `like` gives a piece type that should star in this mission. */
  function anyRoad(st, goal, opt) {
    opt = opt || {};
    let best = null;
    for (const i of cells(st, j => own(st.B[j]) && !(opt.not && opt.not(j)))) {
      const t = typeOf(st.B[i]);
      if (opt.type !== undefined && t !== opt.type) continue;
      const extra = (t === TY.k ? 3 : 0) - (t === opt.like ? 1.6 : 0), r = road(st, i, goal, opt.most, best ? best.rank - extra : Infinity);
      if (!r) continue;
      const cost = r.cost + extra;
      if (!best || cost < best.rank) best = { moves: r.moves, rank: cost };
    }
    return best && best.moves;
  }
  /* the same, after one move of another piece that opens the way */
  function openRoad(st, goal, opt) {
    const direct = anyRoad(st, goal, opt);
    if (direct && direct.length <= 5) return direct;
    let best = direct;
    for (const m of genAll(st, 1)) {
      if (m.k === 2 || typeOf(st.B[m.f]) !== TY.p) continue;
      const next = copy(st); apply(next, m);
      const r = anyRoad(next, goal, opt);
      if (r && (!best || r.length + 1 < best.length)) best = [m, ...r];
    }
    return best;
  }
  /* squares a move passes on its way, the last one included */
  function lane(st, m) {
    const [r, c] = at(st, m.f), [q, d] = at(st, m.t), n = Math.max(Math.abs(q - r), Math.abs(d - c));
    if (Math.abs(q - r) !== Math.abs(d - c) && q !== r && d !== c) return [m.t];
    return Array.from({ length: n }, (_, k) => (r + (q - r) / n * (k + 1)) * st.W + c + (d - c) / n * (k + 1));
  }
  /* mark the squares, then move */
  function walk(b, moves, pause) {
    for (const m of moves) { b.clear().mark(m.k === 2 ? [m.t] : lane(b.st, m), m.k === 2 ? 'aim' : 'path', pause === undefined ? 420 : pause); b.move(m); }
    return b.clear();
  }

  const STAR = L => { for (const n of L.news) if (n.k in TY && n.k !== 'p' && n.k !== 'k') return TY[n.k]; };
  const isLand = L => Math.round(L.dom * 100) + '%';

  /* ----- how to win ----- */
  const GOALS = {
    flag(L) {
      const b = new Beat(L, L.survive ? 'Another way to win' : 'Your mission', 'Reach the top row', 'flag'), st = b.st;
      const moves = anyRoad(st, (s, m) => m.t < s.W && m.k !== 2, { type: TY.p });
      b.say('Walk one Pawn to the top row.').mark(cells(st, i => i < st.W && st.TR[i] === 0), 'home', 1000);
      if (moves) walk(b, moves, 300);
      b.win('You win');
      return b.say('You also win if you capture every enemy Pawn.').wait(1500);
    },
    escort(L) {
      const word = NAMES[TY[L.escort]], b = new Beat(L, 'Your mission', 'Get your ' + word + ' to the top row', L.escort), st = b.st;
      const i = cells(st, j => own(st.B[j]) && typeOf(st.B[j]) === st.escort)[0];
      b.say('This ' + word + ' is the whole mission.').mark([i], 'aim', 1300).clear();
      b.say('It must land on one of these squares.').mark(cells(st, j => j < st.W && st.TR[j] === 0), 'home', 1300);
      const moves = openRoad(st, (s, m) => m.t < s.W && typeOf(s.B[m.f]) === st.escort, { type: st.escort });
      moves.forEach((m, k) => {
        const last = k === moves.length - 1;
        b.say(last ? 'An empty line to the top is your road.' : 'Find a line with no piece in the way.');
        b.mark(lane(b.st, m), 'path', last ? 1000 : 700).move(m).clear();
      });
      return b.win(word + ' is home').say('Lose the ' + word + ' and you lose the mission.').wait(1500);
    },
    king(L) {
      const b = new Beat(L, L.hold || L.survive ? 'Another way to win' : 'Your mission', 'Capture the enemy King', 'k'), st = b.st;
      const kings = cells(st, i => st.B[i] && typeOf(st.B[i]) === TY.k && isFoe(st, sideOf(st.B[i])));
      if (kings.length > 1) b.head = kings.length === 2 ? 'Capture both enemy Kings' : 'Capture all ' + kings.length + ' enemy Kings';
      b.say(kings.length > 1 ? 'These are your targets.' : 'This King is your target.').mark(kings, 'aim', 1300).clear();
      kings.forEach((king, k) => {
        const moves = openRoad(b.st, (s, m) => m.t === king, { like: STAR(L), most: kings.length > 1 ? 9 : 7 });
        b.say(kings.length > 1 ? (k ? 'Then take the next one.' : 'Break through and take the first one.') : 'Find a way in, then capture it.');
        if (moves) walk(b, moves, kings.length > 1 ? 160 : 380); else b.piece(king, 0, 'strike');
      });
      b.win(kings.length > 1 ? 'Kings captured' : 'King captured');
      const mine = cells(b.st, i => b.st.B[i] === 10 + TY.k);
      return mine.length ? b.say('Lose your own King and you lose.').mark(mine, 'danger', 1700).clear() : b;
    },
    dom(L) {
      const b = new Beat(L, L.goalShort.startsWith('Both') || L.goalShort.startsWith('All') || L.king ? 'Another way to win' : 'Your mission', 'Hold ' + isLand(L) + ' of the land', 'dom');
      b.meter(L.dom).say('Each square you land on becomes yours.');
      const used = new Set();
      for (let n = 0; n < 4; n++) {
        const st = b.st;
        const pick = genAll(st, 1).filter(m => m.k !== 2 && st.TR[m.t] === 0 && st.OW[m.t] !== 1 && typeOf(st.B[m.f]) !== 0 && typeOf(st.B[m.f]) !== TY.k)
          .map(m => ({ m, s: (site(st, m.t) ? 3 : 0) + (st.B[m.t] ? 2 : 0) + (st.OW[m.t] > 1 ? 1 : 0) - (used.has(m.f) ? 2 : 0) - (attacked(st, m.t) ? 1.5 : 0) + (m.t % 3) * .1 }))
          .sort((x, y) => y.s - x.s)[0];
        if (!pick) break;
        used.add(pick.m.t);
        b.move(pick.m);
      }
      const st = b.st, all = ownableCount(st), team = i => st.OW[i] && st.team[st.OW[i]] === st.team[1];
      const need = Math.ceil(all * L.dom) - cells(st, i => st.TR[i] === 0 && team(i)).length;
      const front = cells(st, i => st.TR[i] === 0 && !team(i)).sort((x, y) => Math.floor(y / st.W) - Math.floor(x / st.W) || x - y).slice(0, Math.max(0, need));
      return b.say('Keep going until the bar reaches ' + isLand(L) + '.').paint(front, 1, 1700, { sweep: 1 }).win(isLand(L) + ' is yours');
    },
    hold(L) {
      const b = new Beat(L, 'Your mission', '', 'city'), sites = cells(b.st, i => site(b.st, i)), one = sites.length === 1;
      const word = sites.every(i => b.st.PT[i]) ? 'port' : sites.every(i => b.st.TW[i]) ? 'tower' : sites.every(i => b.st.CT[i]) ? 'city' : 'site';
      const many = one ? 'the ' + word : (sites.length === 2 ? 'both ' : 'all ' + sites.length + ' ') + (word === 'city' ? 'cities' : word + 's');
      b.head = 'Hold ' + many + ' for ' + L.hold + ' turns';
      b.say('Land a piece on ' + (one ? 'it' : 'each one') + ' to own it.').mark(sites, 'home', 1300).clear();
      for (const i of sites) {
        if (b.st.OW[i] === 1) continue;
        const moves = anyRoad(b.st, (s, m) => m.t === i && m.k !== 2 && typeOf(s.B[m.f]) !== 0, { not: j => site(b.st, j), most: 6 });
        if (moves && moves.length < 5) walk(b, moves, 0); else b.paint([i], 1, 700);
      }
      b.say('Now keep ' + (one ? 'it' : many) + ' for ' + L.hold + ' turns in a row.').count('Turn', 1, L.hold, 420 * L.hold + 300, sites).win('Mission won');
      return b.say('Lose ' + (one ? 'it' : 'one') + ' and the count starts again.').mark([sites[0]], 'danger', 1500).clear();
    },
    survive(L) {
      const b = new Beat(L, 'Your mission', 'Survive ' + L.survive + ' turns', 'shield'), st = b.st, mine = cells(st, i => st.B[i] === 10 + TY.k);
      if (mine.length) b.say('Keep this King alive.').mark(mine, 'aim', 1200).clear();
      else b.say('No enemy Pawn may reach this row.').mark(cells(st, i => i >= st.N - st.W), 'danger', 1500).clear();
      b.say('The enemy attacks. Hold your ground.');
      for (let n = 0; n < 3; n++) for (const side of [1].concat(aiSides(b.st))) {
        const m = aiMove(b.st, side, 2, 0);
        if (!m) continue;
        const next = copy(b.st); apply(next, m);
        if (winner(next, L, { round: 1, hold: 0 })) continue;
        b.move(m);
      }
      return b.say('Last until turn ' + L.survive + '.').count('Turn', 4, L.survive, 300 * L.survive).win('You survived');
    }
  };

  /* ----- the new things of a mission ----- */
  /* an empty training ground on the real map */
  function yard(L) { const st = makeState(L); st.B.fill(0); st.SH.fill(0); st.team = [0, 1, 2, 3, 4, 5]; return st; }
  const upper = (st, i) => at(st, i)[0] <= st.H / 2;
  /* put a piece where it has the most moves, low on the board */
  function stand(st, t, only) {
    const [mr, mc] = [st.H * .62, (st.W - 1) / 2];
    let best = -1, top = -Infinity;
    for (let i = 0; i < st.N; i++) {
      if (st.B[i] || st.CL[i] || st.TW[i] || (t === 8 || t === 9 ? st.TR[i] !== 2 && !st.PT[i] : st.TR[i] !== 0) || (only && !only(i))) continue;
      st.B[i] = 10 + t;
      const [r, c] = at(st, i), s = Math.min(14, gen(st, i, []).length) - Math.abs(r - mr) * 1.1 - Math.abs(c - mc) * .9;
      st.B[i] = 0;
      if (s > top) { top = s; best = i; }
    }
    if (best >= 0) { st.B[best] = 10 + t; if (st.TR[best] === 0 && t) st.OW[best] = 1; }
    return best;
  }
  /* a square for an enemy that the piece on i can take now */
  function bait(st, i, score) {
    let best = -1, top = -Infinity;
    for (let j = 0; j < st.N; j++) {
      if (st.B[j] || st.TR[j] === 1 || st.TR[j] === 2) continue;
      st.B[j] = 21;
      const m = gen(st, i, []).find(x => x.t === j && x.k);
      st.B[j] = 0;
      if (!m) continue;
      const s = score ? score(j, m) : (upper(st, j) ? 2 : 0) + Math.min(3, gap(st, i, j));
      if (s > top) { top = s; best = j; }
    }
    return best;
  }
  const hits = (st, i, j) => gen(st, i, []).find(m => m.t === j);

  const LESSONS = {
    /* one kind of piece: where it can go, then a capture */
    mover(b, t, note) {
      const st = b.st, i = stand(st, t, t === TY.n && cells(st, j => st.TR[j] === 1).length ? j => cells(st, w => st.TR[w] === 1 && gap(st, w, j) === 1).length : null);
      if (i < 0) return null;
      if (t === TY.n) for (const j of cells(st, w => gap(st, w, i) === 1 && w < i && !st.B[w] && st.TR[w] === 0).slice(0, 3)) st.B[j] = 11;
      if (t === TY.a) { const j = cells(st, w => gap(st, w, i) === 1 && w < i && !st.B[w] && st.TR[w] === 0)[1]; if (j !== undefined) st.B[j] = 11; }
      const j = bait(st, i, t === TY.p ? null : (q, m) => (upper(st, q) ? 2 : 0) + Math.min(3, gap(st, i, q)) + (t === TY.g && m.k === 1 ? 3 : 0) + (st.OW[q] === 2 ? 1 : 0));
      if (j >= 0) st.B[j] = 21;
      const all = gen(st, i, []);
      b.mark([i], 'aim', 500).mark([...new Set(all.map(m => m.t))], 'reach', 1500);
      if (note) b.say(note);
      const step = all.filter(m => !m.k).sort((x, y) => gap(st, i, y.t) - gap(st, i, x.t) || x.t - y.t)[0];
      if (j >= 0) b.clear().mark([j], 'aim', 700).move(hits(b.st, i, j)).clear().wait(700); else if (step) b.clear().move(step).wait(500);
      return b;
    },
    pawn(b) {
      const st = b.st, i = stand(st, TY.p, j => at(st, j)[0] >= st.H - 2 && at(st, j)[1] > 0);
      b.mark([i - st.W], 'path', 700).move(hits(st, i, i - st.W)).clear();
      const here = i - st.W, j = here - st.W - 1;
      return b.piece(j, 21, 'drop').mark([here - st.W - 1, here - st.W + 1].filter(x => gap(st, x, here) === 1), 'aim', 900).move(hits(b.st, here, j)).clear().wait(600);
    },
    /* a guarded piece: they take it, your guard takes back */
    trade(b, t) {
      const st = b.st, mid = Math.floor(st.H / 2), c = Math.floor(st.W / 2);
      for (let r = mid; r < st.H - 1; r++) for (const d of [-1, 1]) {
        const i = r * st.W + c, guard = t === TY.r ? r * st.W + c + 2 * d : (r + 1) * st.W + c + d, foe = t === TY.r ? (r - 2) * st.W + c : (r - 1) * st.W + c - d;
        if ([i, guard, foe].some(x => x < 0 || x >= st.N || st.TR[x] !== 0) || gap(st, i, guard) > 2) continue;
        st.B[i] = st.B[guard] = 10 + t; st.B[foe] = 20 + t;
        const m = hits(st, foe, i);
        if (!m) { st.B[i] = st.B[guard] = st.B[foe] = 0; continue; }
        b.mark([guard, i], 'path', 1100).clear().move(m);
        return b.move(hits(b.st, guard, i)).wait(700);
      }
      return null;
    },
    /* one piece that hits two at the same time */
    fork(b) {
      const st = b.st, i = stand(st, TY.n);
      const two = gen(st, i, []).map(m => m.t).filter(j => j < i).slice(0, 2);
      if (two.length < 2) return null;
      st.B[two[0]] = 20 + TY.r; st.B[two[1]] = 20 + TY.b;
      return b.mark(two, 'aim', 1500).clear().move(hits(st, i, two[0])).wait(700);
    },
    /* a King in the line of a Rook steps out of it */
    line(b) {
      const st = b.st, i = stand(st, TY.k), r = i % st.W;
      const foe = cells(st, j => j % st.W === r && j < i && st.TR[j] === 0)[0];
      if (foe === undefined) return null;
      st.B[foe] = 20 + TY.r;
      const m = hits(st, foe, i), out = gen(st, i, []).find(x => x.t % st.W !== r);
      if (!m || !out) return null;
      return b.mark(lane(st, m), 'danger', 1500).clear().move(out).wait(900);
    },
    /* a Pawn takes the piece that guards the road of the Rook */
    clearRoad(b) {
      const st = b.st, c = 1, r = Math.floor(st.H / 2) - 1, rook = (st.H - 1) * st.W + c, foe = r * st.W + c + 1, pawn = (r + 1) * st.W + c + 2;
      st.B[rook] = 10 + TY.r; st.B[foe] = 21; st.B[pawn] = 11;
      b.mark([(r + 1) * st.W + c], 'danger', 1200).clear().move(hits(st, pawn, foe));
      const m = hits(b.st, rook, c);
      return b.mark(lane(b.st, m), 'path', 800).move(m).clear().wait(700);
    },
    claim(b) {
      const st = b.st, i = stand(st, TY.p, j => at(st, j)[0] >= st.H - 2);
      if (b.L.n > 2) b.meter(0);
      let here = i;
      for (let n = 0; n < 3 && hits(b.st, here, here - st.W); n++, here -= st.W) b.move(hits(b.st, here, here - st.W));
      return b.wait(700);
    },
    coins(b) {
      const st = b.st, i = stand(st, TY.p, j => at(st, j)[0] >= st.H - 2 && j % st.W > 0), j = i - st.W - 1;
      st.B[j] = 21;
      return b.wait(300).move(hits(st, i, j)).coins([j], 5).coins(cells(b.st, x => b.st.OW[x] === 1).slice(0, 4), 1);
    },
    /* walk onto a city or a port, and it pays */
    income(b) {
      const st = b.st, ship = cells(st, i => st.CT[i]).length === 0, sites = cells(st, i => ship ? st.PT[i] : st.CT[i]);
      const target = sites.filter(i => st.OW[i] !== 1).pop() ?? sites[0];
      if (target === undefined) return null;
      st.OW[target] = 0;
      const t = ship && cells(st, i => st.TR[i] === 2).length ? TY.f : TY.r;
      let go = null;
      const start = stand(st, t, i => { if (i === target) return false; st.B[i] = 10 + t; const r = road(st, i, (s, m) => m.t === target && m.k !== 2, 2); st.B[i] = 0; return !!r; });
      if (start >= 0) go = road(st, start, (s, m) => m.t === target && m.k !== 2, 2);
      if (!go) return null;
      b.mark([target], 'home', 800);
      walk(b, go.moves, 0);
      return b.coins([target], 2).coins([target], 2);
    },
    fortify(b) {
      const st = b.st, i = stand(st, TY.k), foe = cells(st, j => j < i && j % st.W === i % st.W && st.TR[j] === 0)[0];
      if (foe === undefined) return null;
      st.B[foe] = 20 + TY.r;
      const m = hits(st, foe, i);
      return m ? b.mark([foe], 'danger', 600).clear().shield(i).bounce(m).wait(500) : null;
    },
    reinforce(b, many) {
      const st = b.st, back = cells(st, i => st.OW[i] === 1 && st.TR[i] === 0 && !site(st, i)).reverse();
      stand(st, TY.k, i => at(st, i)[0] === st.H - 1);
      const free = back.filter(i => !st.B[i]);
      b.mark(free, 'reach', 900).clear();
      for (let n = 0; n < many; n++) b.piece(free[(n * 2 + 1) % free.length], 11, 'drop');
      return b.wait(600);
    },
    strike(b, side) {
      const st = b.st, i = stand(st, side === 2 ? TY.k : TY.q), j = cells(st, x => st.OW[x] === 2 && st.TR[x] === 0 && !st.B[x])[1];
      if (j !== undefined) st.B[j] = 20 + (side === 2 ? TY.q : TY.k);
      const target = side === 2 ? j : i;
      return target === undefined ? null : b.mark([target], 'aim', 1100).clear().piece(target, 0, 'strike', 1500).wait(400);
    },
    evolve(b) {
      const i = stand(b.st, TY.p);
      b.mark([i], 'aim', 700).clear().piece(i, 10 + TY.q, 'turn', 1100);
      return b.mark(gen(b.st, i, []).map(m => m.t), 'reach', 1200).clear();
    },
    blitz(b) {
      const st = b.st, i = stand(st, TY.r), j = bait(st, i);
      if (j < 0) return null;
      st.B[j] = 21;
      b.move(hits(st, i, j));
      const m = gen(b.st, j, []).sort((x, y) => gap(st, j, y.t) - gap(st, j, x.t))[0];
      return m ? b.move(m).wait(700) : b;
    },
    wave(b) {
      const w = b.L.waves;
      b.st = makeState(b.L);
      if (!w) return null;
      b.count('Turn', 1, w.every, 380 * w.every).mark(cells(b.st, i => i < b.st.W && b.st.TR[i] === 0), 'danger', 500);
      const next = copy(b.st);
      for (const i of applyWave(next, b.L, w.every + 1)) b.piece(i, next.B[i], 'drop');
      return b.wait(800).clear();
    },
    annex(b) {
      const st = b.st, i = cells(st, x => st.OW[x] === 1 && st.TR[x] === 0).find(x => x >= st.W && st.TR[x - st.W] === 0 && x % st.W === Math.floor(st.W / 2));
      if (i === undefined) return null;
      const j = i - st.W;
      st.B[j] = 20 + TY.r;
      return b.mark([j], 'aim', 1100).clear().piece(j, 10 + TY.r, 'turn', 1200).wait(700);
    },
    /* a Rook is stopped, then something flies over */
    block(b, over) {
      const st = b.st, walls = cells(st, i => st.TR[i] === 1);
      if (!walls.length) return null;
      for (const w of walls) for (const d of [st.W, 1, -1]) {
        const i = w + d;
        if (i < 0 || i >= st.N || gap(st, i, w) !== 1 || st.TR[i] !== 0) continue;
        st.B[i] = 10 + TY.r;
        b.mark([w], 'no', 1300).clear();
        b.st.B[i] = 0;
        const t = over || TY.n, j = stand(b.st, t, x => gap(st, x, w) === 1);
        if (j < 0) return b;
        const m = gen(b.st, j, []).filter(x => gap(st, x.t, j) > 1 && x.t < j).sort((x, y) => gap(st, x.t, w) - gap(st, y.t, w))[0];
        return m ? b.piece(j, 10 + t, 'drop', 600).move(m).wait(700) : b;
      }
      return null;
    },
    regions(b) {
      const st = b.st, mine = b.L.regions && b.L.regions.length - 1, list = cells(st, i => st.RG[i] === mine && st.TR[i] === 0);
      if (!list.length) return null;
      for (const i of list) st.OW[i] = 0;
      return b.mark(list, 'home', 900).clear().paint(list.slice(0, Math.ceil(list.length * .8)), 1, 1400, { sweep: 1 }).coins(list.slice(0, 3), b.L.regions[mine].bonus).wait(400);
    },
    twoStep(b) {
      const st = b.st, i = cells(st, x => at(st, x)[0] === st.H - 2 && st.TR[x] === 0)[Math.floor(st.W / 2)];
      st.B[i] = 11;
      const m = hits(st, i, i - 2 * st.W);
      return m ? b.mark(lane(st, m), 'path', 900).move(m).clear().wait(700) : null;
    },
    militia(b) {
      const real = makeState(b.L), grey = cells(real, i => real.B[i] === 31);
      if (!grey.length) return null;
      for (const i of grey) b.st.B[i] = 31;
      const target = grey[grey.length - 1];
      const i = stand(b.st, TY.r, x => { b.st.B[x] = 10 + TY.r; const m = hits(b.st, x, target); b.st.B[x] = 0; return !!m; });
      return i < 0 ? null : b.mark(grey, 'aim', 1200).clear().move(hits(b.st, i, target)).wait(800);
    },
    fog(b) { b.st = makeState(b.L); return b.wait(700).fog(b.L.fog || 2).wait(100); },
    sea(b) {
      const st = b.st, sea = cells(st, i => st.TR[i] === 2);
      if (!sea.length) return null;
      const i = stand(st, TY.r, x => sea.some(w => gap(st, x, w) === 1));
      if (i < 0) return null;
      b.mark(sea.filter(w => gap(st, w, i) < 3), 'no', 1400).clear();
      return b;
    },
    ice(b) {
      const st = b.st, first = Math.min(...cells(st, i => st.IC[i]).map(i => st.IC[i])), list = cells(st, i => st.IC[i] === first);
      if (!list.length) return null;
      const mid = list[Math.floor(list.length / 2)], t = b.L.news.some(n => n.k === 'f') ? TY.f : 0;
      st.B[mid] = 21;
      if (t && list.length > 1) st.B[list[0]] = 10 + t;
      return b.mark(list, 'danger', 900).count('Turn', 1, first, 420 * first).clear().melt(first).wait(700);
    },
    cloud(b) {
      const st = b.st, list = cells(st, i => st.CL[i]);
      if (!list.length) return null;
      const i = stand(st, 0, x => list.some(w => gap(st, x, w) <= 2 && x > w));
      if (i < 0) return null;
      b.mark(list, 'no', 1300).clear();
      const m = gen(b.st, i, []).sort((x, y) => x.t - y.t)[0];
      return m ? b.mark([m.t], 'path', 500).move(m).clear().wait(500) : b;
    },
    tower(b) {
      const st = b.st, all = cells(st, i => st.TW[i]), w = all.find(i => upper(st, i)) ?? all[0];
      if (w === undefined) return null;
      if (st.OW[w] !== 2) st.OW[w] = 2;
      b.mark(cells(st, i => gap(st, i, w) <= 1 && st.TR[i] !== 1), 'no', 1500).clear();
      const i = stand(st, TY.r, x => { st.B[x] = 10 + TY.r; const m = hits(st, x, w); st.B[x] = 0; return !!m; });
      return i < 0 ? b : b.piece(i, 10 + TY.r, 'drop', 600).move(hits(b.st, i, w)).wait(800);
    },
    /* show who is on the board, then one capture between two of the others */
    armies(b, first) {
      b.st = makeState(b.L);
      const st = b.st;
      for (const s of first) { const list = cells(st, i => st.B[i] && sideOf(st.B[i]) === s); if (list.length) b.mark(list, st.team[s] === st.team[1] ? 'home' : 'danger', 1100).clear(); }
      for (const s of first) for (let n = 0; n < 2; n++) { const m = aiMove(b.st, s, 1, 0); if (m && typeOf(b.st.B[m.t]) !== TY.k) b.move(m); }
      return b.wait(500);
    }
  };

  /* which lesson goes with a news item. An item with no picture (a hint, a boss) gives null. */
  const short = text => { let out = ''; for (const s of text.match(/[^.!?]+[.!?]+/g) || [text]) { if (out && (out + s).length > 118) break; out += s; } return out; };   /* whole sentences, three lines at most */
  function lessonOf(L, n) {
    const b = new Beat(L, 'New on the front', n.t, n.k, yard(L)), t = n.t, X = LESSONS;
    b.say(short(n.d));
    if (t === 'Pawns') return X.pawn(b);
    if (t === 'Rook pairs') return X.trade(b, TY.r);
    if (t === 'Use your pawns') return X.clearRoad(b);
    if (t === 'Knight forks') return X.fork(b);
    if (t === 'King safety') return X.line(b);
    if (t === 'Handicap') return n.k === 'coin' ? X.reinforce(b, 2) : X.evolve(b);
    if (t === 'Full kit') return X.reinforce(b, 1);
    if (t === 'Blitz') return X.blitz(b);
    if (t === 'Reinforcements') return X.wave(b);
    if (t === 'Annex') return X.annex(b);
    if (t === 'Airstrike') return X.strike(b, 2);
    if (t === 'Enemy treasury') return X.strike(b, 1);
    if (t === 'Over the top') return X.block(b);
    if (t === 'No land from the air') return X.mover(b, 0);
    if (t === 'Double step') return X.twoStep(b);
    if (t === 'Teams' || t === 'An ally') return X.armies(b, [4]);
    if (t === 'A third army' || t === 'Let them fight' || t === 'A violet Queen') return X.armies(b, [4]);
    if (t === 'Four armies') return X.armies(b, [2, 4, 5]);
    if (n.k === 'p') return X.trade(b, TY.p);
    if (n.k in TY && n.k !== 'k') return X.mover(b, TY[n.k]);
    if (n.k === 'k' && t === 'King') return X.mover(b, TY.k);
    if (n.k === 'claim') return X.claim(b);
    if (n.k === 'coin') return L.n > 2 ? X.reinforce(b, 2) : X.coins(b);
    if ((n.k === 'city' || n.k === 'port') && !L.hold) return X.income(b);
    if (n.k === 'shield' && t.startsWith('Fortify')) return X.fortify(b);
    if (n.k === 'armory') return X.reinforce(b, 1);
    if (n.k === 'up') return X.evolve(b);
    if (n.k === 'mount') return X.block(b);
    if (n.k === 'regions') return X.regions(b);
    if (n.k === 'pawn') return X.militia(b);
    if (n.k === 'eye') return X.fog(b);
    if (n.k === 'sea') return X.sea(b);
    if (n.k === 'ice') return X.ice(b);
    if (n.k === 'cloud') return X.cloud(b);
    if (n.k === 'tower' && !L.hold) return X.tower(b);
    return null;
  }

  /* what counts first in this mission, in the order of the goal text */
  function goalsOf(L) {
    if (L.escort) return ['escort'];
    if (L.hold) return L.king ? ['hold', 'king'] : ['hold'];
    if (L.survive) return L.king ? ['survive', 'king'] : L.flag ? ['survive', 'flag'] : ['survive'];
    if (L.king) return L.dom ? ['king', 'dom'] : ['king'];
    return ['flag'];
  }
  function plan(L) {
    const beats = [];
    const add = f => { try { const b = f(); if (b) beats.push(b); } catch (e) { console.warn('demo:', L.n, e); } };   /* one bad example must not stop the briefing */
    for (const g of goalsOf(L)) add(() => GOALS[g](L));
    for (const n of L.news.slice(0, 2)) add(() => lessonOf(L, n));
    return beats.map(compile);
  }

  /* give every act its start time, and find the text and the marks that belong to each moment */
  function compile(b) {
    let t = 350, text = '', marks = [], meter = null;
    const acts = b.acts.map(a => {
      if (a.k === 'say') text = a.text;
      if (a.k === 'mark') marks = marks.concat({ list: a.list, style: a.style, t });
      if (a.k === 'clear') marks = [];
      if (a.k === 'meter') meter = a.goal;
      const out = Object.assign({}, a, { t, text, marks, meter });
      t += a.ms;
      return out;
    });
    return { tag: b.tag, head: b.head, icon: b.icon, acts, ms: t + 550, lines: b.acts.filter(a => a.k === 'say').map(a => a.text) };
  }

  /* ---------- part 2: the picture ---------- */
  const LAND = { meadow: ['#a6d07a', '#93c068', '#4f7440'], desert: ['#e8c882', '#d9b46c', '#8f6d36'], forest: ['#6a9e68', '#578c57', '#33583a'], alpine: ['#c6d5e0', '#aabccb', '#64798a'],
    steppe: ['#cdbd90', '#bba97c', '#75673f'], world: ['#86b57d', '#74a46c', '#426840'], sky: ['#d3e3f1', '#b8cfe3', '#6a86a0'] };
  const cl = v => v < 0 ? 0 : v > 1 ? 1 : v, ease = (t, a, b) => { const x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); };
  const pop = x => x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;                                             /* goes a little too far, then settles */
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  let show = null, timer = 0;

  function draw(s, beat, t) {
    const { ctx: c, L } = s, w = s.w, h = s.h, W = L.W, H = L.H, KEEN = .3, TILT = .84;
    const acts = beat.acts;
    let n = 0; while (n < acts.length - 1 && acts[n + 1].t <= t) n++;
    const a = acts[n], dt = t - a.t, u = a.ms ? cl(dt / a.ms) : 1, st = a.before, col = side => side === 1 ? s.mine : STORY.paint[side === 4 && L.teams && L.teams[4] === 1 ? 6 : side];
    /* the camera: a low view of the table that swings a little all the time */
    const S = Math.min((w - 14) / (W * 1.02), (h - 20) / (H * TILT / (1 + KEEN * .75) + .9)), yaw = (s.still ? 0 : .045 * sin(t / 1700)) + .22 * (1 - ease(t, 0, 700)), cy = cos(yaw), sy = sin(yaw);
    const deep = H * S * TILT / (1 + KEEN), floor = (h + deep + S * .45) / 2;
    const at3 = (x, y, z) => { const dx = x - W / 2, dy = y - H / 2, rx = dx * cy - dy * sy, d = H / 2 - (dx * sy + dy * cy), k = 1 / (1 + KEEN * d / H); return [w / 2 + rx * S * k, floor - (d * TILT + (z || 0)) * S * k, k]; };
    const quad = (x, y, inset, z) => { const q = inset || 0; return [at3(x + q, y + q, z), at3(x + 1 - q, y + q, z), at3(x + 1 - q, y + 1 - q, z), at3(x + q, y + 1 - q, z)]; };
    const poly = (p, fill, alpha) => { c.globalAlpha = alpha === undefined ? 1 : alpha; c.fillStyle = fill; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fill(); c.globalAlpha = 1; };
    const edge = (p, colour, wide, alpha) => { c.globalAlpha = alpha === undefined ? 1 : alpha; c.strokeStyle = colour; c.lineWidth = wide; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.stroke(); c.globalAlpha = 1; };
    const round = (x, y, rx, ry, fill, alpha) => { c.globalAlpha = alpha === undefined ? 1 : alpha; c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU); c.fill(); c.globalAlpha = 1; };
    const word = (text, x, y, size, fill, back) => { c.font = '800 ' + size + 'px ' + s.font; c.textAlign = 'center'; c.textBaseline = 'middle'; if (back) { c.strokeStyle = back; c.lineWidth = size * .22; c.lineJoin = 'round'; c.strokeText(text, x, y); } c.fillStyle = fill; c.fillText(text, x, y); };
    const [lt, dk, side] = LAND[L.theme] || LAND.meadow;

    c.clearRect(0, 0, w, h);
    if (a.k === 'strike' && dt > 620 && dt < 1000 && !s.still) c.translate(sin(dt) * 5 * (1 - (dt - 620) / 380), 0);
    /* the slab */
    const f = [at3(0, H), at3(W, H), at3(W, H, -.32), at3(0, H, -.32)];
    round(w / 2, floor + S * .4, w * .47, S * .3, '#000', .35);
    poly(f, side); poly(f, '#000', .25);
    const flank = yaw > 0 ? [at3(0, 0), at3(0, H), at3(0, H, -.32), at3(0, 0, -.32)] : [at3(W, 0), at3(W, H), at3(W, H, -.32), at3(W, 0, -.32)];
    poly(flank, side); poly(flank, '#000', .4);

    /* the land. A square that changes hands flips up in the new colour when the piece lands. */
    const landing = a.k === 'move' ? a.hit : a.k === 'piece' || a.k === 'drop' ? 360 : 0;
    const swept = a.k === 'paint' ? i => { const k = a.list.indexOf(i); return k < 0 ? -1 : dt - (a.sweep ? k / a.list.length * (a.ms - 450) : 0); } : i => a.before.OW[i] !== a.after.OW[i] ? dt - landing : -1;
    let held = 0, total = 0;
    for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) {
      const i = r * W + q, melted = a.k === 'melt' && dt > 500, tr = melted ? a.after.TR[i] : st.TR[i], age = swept(i), ow = age > 0 ? a.after.OW[i] : st.OW[i], base = quad(q, r);
      if (tr === 2) {
        poly(base, (r + q) % 2 ? '#2d7aa2' : '#276d94');
        const m = at3(q + .5, r + .5), z = S * .2 * m[2]; c.strokeStyle = '#8fd0ea'; c.globalAlpha = .4; c.lineWidth = 1.3; c.beginPath();
        for (let k = 0; k <= 8; k++) { const x = m[0] - z + k * z / 4, y = m[1] + sin(t / 420 + k * .9 + q + r) * S * .035; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.globalAlpha = 1;
        if (melted && st.TR[i] !== 2) { const k = cl((dt - 500) / 900); poly(quad(q, r, .1 + .35 * k, -.06 * k), '#eaf5fb', 1 - k); }
        continue;
      }
      poly(base, (r + q) % 2 ? dk : lt);
      if (tr === 0) { total++; if (ow && a.before.team[ow] === a.before.team[1]) held++; }
      if (st.IC[i] && !melted) { poly(base, '#e2f2fb', .8); const m = at3(q + .5, r + .78); word(String(Math.ceil(st.IC[i] / 2)), m[0], m[1], S * .24 * m[2], '#1f5b80'); }
      if (ow && tr === 0) {
        const flip = age > 0 ? pop(cl(age / 420)) : 1;
        poly(quad(q, r, .5 - .5 * flip), col(ow), .34); edge(quad(q, r, .53 - .48 * flip), col(ow), 2, .85);
        if (age > 0 && age < 600) edge(quad(q, r, -.35 * age / 600), '#fff', 3, 1 - age / 600);
      }
      edge(base, '#000', .6, .16);
    }

    /* marks under the pieces */
    const beatRate = .5 + .5 * sin(t / 190);
    const MARK = { reach: '#ffe27a', path: '#ffd23f', home: '#7dffb0', aim: '#ff5a5f', no: '#ff5a5f', danger: '#ff5a5f' };
    for (const m of a.marks) m.list.forEach((i, k) => {
      const age = t - m.t - (m.style === 'path' || m.style === 'reach' ? k * 55 : 0), q = i % W, r = (i / W) | 0;
      if (age < 0) return;
      const g = pop(cl(age / 260)), o = at3(q + .5, r + .5), colour = MARK[m.style];
      if (m.style === 'reach') { round(o[0], o[1], S * .2 * g * o[2], S * .15 * g * o[2], '#1b1d26', .55); round(o[0], o[1], S * .15 * g * o[2], S * .11 * g * o[2], colour, .95); }
      else if (m.style === 'path') { poly(quad(q, r, .5 - .44 * g), colour, .55 + .25 * beatRate); edge(quad(q, r, .5 - .44 * g), '#fff', 2, .9); }
      else if (m.style === 'no') { poly(quad(q, r, .08), '#c21d2b', .3 + .15 * beatRate); }
      else { poly(quad(q, r, .04), colour, .2 + .22 * beatRate); edge(quad(q, r, .05), colour, 3, .95); }
    });

    /* everything that stands on the board, from the back to the front */
    const things = [];
    const push = (y, f2) => things.push({ y, f: f2 });
    const image = (type, sd) => STORY.sprite(KEYS[type], sd === 4 && L.teams && L.teams[4] === 1 ? 6 : sd);
    const figure = (x, y, v, pose, dir, extra) => {
      const type = typeOf(v), sd = sideOf(v), o = at3(x, y), z = S * o[2], p = pose || REST, e = extra || {}, size = z * 1.06 * (e.k === undefined ? 1 : e.k) * p.k, lift = (p.z + (e.z || 0)) * z;
      const body = sd === 1 || (sd === 4 && L.teams && L.teams[4] === 1) ? '#e6d8b8' : sd === 3 ? '#b8b2a2' : '#24262f', alpha = p.o * (e.o === undefined ? 1 : e.o);
      round(o[0], o[1] + z * .05, z * .4 * Math.max(.45, 1 - lift / z * .4), z * .25 * Math.max(.45, 1 - lift / z * .4), '#000', .36 * alpha);
      if (lift > -z * .05) {
        round(o[0], o[1] - lift + z * .03, z * .35, z * .22, '#0b111b', alpha); round(o[0], o[1] - lift, z * .34, z * .21, sd === 1 ? s.rim : col(sd), alpha); round(o[0], o[1] - lift - z * .03, z * .27, z * .16, body, alpha);
      }
      const img = image(type, sd);
      if (img) {
        c.save(); c.globalAlpha = alpha;
        if (lift < 0) { c.beginPath(); c.rect(o[0] - z * 2, o[1] - z * 3, z * 4, z * 3 + 2); c.clip(); }
        c.translate(o[0], o[1] - lift); c.rotate(dir * p.pitch * .8 + p.roll * .5); c.scale(p.w * (Math.abs(cos(p.yaw)) * .85 + .15), p.s);
        c.drawImage(img, -size / 2, -size * .92, size, size); c.restore();
      }
      if (e.bright) { c.globalCompositeOperation = 'lighter'; round(o[0], o[1] - z * .4, z * .7, z * .7, '#ffe9b0', e.bright * .7); c.globalCompositeOperation = 'source-over'; }
    };
    const REST = MOTION.pose(1, 'move', 0);
    const house = (q, r, i) => {
      const ow = swept(i) > 0 ? a.after.OW[i] : st.OW[i], o = at3(q + .5, r + .2), z = S * o[2], flagged = ow ? col(ow) : '#e9e2cf';
      if (st.CT[i]) [[-.32, .34], [-.12, .52], [.1, .42]].forEach(([dx, tall], k) => { c.fillStyle = k % 2 ? '#39414f' : '#4d586b'; c.fillRect(o[0] + dx * z, o[1] - tall * z, z * .2, tall * z); c.fillStyle = '#ffd98a'; for (let j = 0; j < 2; j++) c.fillRect(o[0] + (dx + .07) * z, o[1] - (tall - .1 - j * .14) * z, z * .06, z * .07); });
      if (st.PT[i]) { c.strokeStyle = '#1d3547'; c.lineWidth = z * .07; c.beginPath(); c.moveTo(o[0], o[1] - z * .42); c.lineTo(o[0], o[1]); c.moveTo(o[0] - z * .2, o[1] - z * .3); c.lineTo(o[0] + z * .2, o[1] - z * .3); c.arc(o[0], o[1] - z * .16, z * .22, 0, Math.PI); c.stroke(); }
      if (st.TW[i]) { c.strokeStyle = '#2b3442'; c.lineWidth = z * .07; c.beginPath(); c.moveTo(o[0] - z * .16, o[1]); c.lineTo(o[0], o[1] - z * .6); c.lineTo(o[0] + z * .16, o[1]); c.stroke(); c.beginPath(); c.arc(o[0], o[1] - z * .62, z * .16, t / 500 % TAU, t / 500 % TAU + 2.4); c.stroke(); }
      c.fillStyle = '#2b3442'; c.fillRect(o[0] + z * .34, o[1] - z * .62, z * .035, z * .62); poly([[o[0] + z * .37, o[1] - z * .62], [o[0] + z * .6 + sin(t / 200) * z * .02, o[1] - z * .53], [o[0] + z * .37, o[1] - z * .42]], flagged);
    };
    for (let i = 0; i < st.N; i++) {
      const q = i % W, r = (i / W) | 0;
      if (st.TR[i] === 1) push(r + .5, () => {
        const wall = L.map[r][q] === '#', z = S;
        if (wall) { const b = quad(q, r, .04), top = quad(q, r, .04, .5); poly([b[3], b[2], top[2], top[3]], '#6b7079'); poly([b[0], b[3], top[3], top[0]], '#565b64'); poly([b[1], b[2], top[2], top[1]], '#565b64'); poly(top, '#9298a2'); edge([b[3], b[2], top[2], top[3]], '#3f444c', 1); const m1 = at3(q + .04, r + .96, .25), m2 = at3(q + .96, r + .96, .25); c.strokeStyle = '#474c55'; c.beginPath(); c.moveTo(m1[0], m1[1]); c.lineTo(m2[0], m2[1]); c.stroke(); return; }
        const o = at3(q + .5, r + .85), k = z * o[2];
        poly([[o[0] - k * .48, o[1]], [o[0] - k * .05, o[1] - k * .95], [o[0] + k * .46, o[1]]], '#66788a'); poly([[o[0] - k * .05, o[1] - k * .95], [o[0] + k * .46, o[1]], [o[0] + k * .06, o[1]]], '#4a5968');
        poly([[o[0] - k * .19, o[1] - k * .64], [o[0] - k * .05, o[1] - k * .95], [o[0] + k * .12, o[1] - k * .64], [o[0] - k * .02, o[1] - k * .7]], '#f4f8fb');
      });
      if (site(st, i)) push(r + .3, () => house(q, r, i));
      if (st.CL[i]) push(r + .9, () => { const o = at3(q + .5 + .04 * sin(t / 900 + i), r + .6, .55), k = S * o[2]; [[-.22, 0, .2], [0, -.08, .25], [.22, 0, .19], [0, .06, .22]].forEach(([dx, dy, rr]) => round(o[0] + dx * k, o[1] + dy * k, rr * k, rr * k * .8, '#fff', .62)); });
    }
    /* the pieces that stand still now. They drop in one after the other when the first part starts. */
    const busy = new Set();
    if (a.k === 'move' || a.k === 'bounce') { busy.add(a.m.f); if (a.k === 'move' && a.w) busy.add(a.m.t); }
    if (a.k === 'drop' || a.k === 'turn' || a.k === 'strike') busy.add(a.i);
    const melting = a.k === 'melt' ? dt - 500 : -1;
    for (let i = 0; i < st.N; i++) {
      const v = st.B[i];
      if (!v || busy.has(i)) continue;
      const q = i % W, r = (i / W) | 0;
      const wait = s.still || !s.entrance ? 1 : cl((t - i * 14) / 420);
      let dim = 1;
      if (a.k === 'fog' && sideOf(v) !== 1 && !cells(st, j => own(st.B[j]) && gap(st, i, j) <= a.r).length) dim = 1 - ease(dt, 100, 700);
      if (wait <= 0) continue;
      push(r + .5, () => {
        if (melting > 0 && !a.after.B[i]) { const p = MOTION.pose(typeOf(v), 'die', cl(melting / 900)); figure(q + .5, r + .5, v, Object.assign({}, p, { z: -1.1 * cl(melting / 800) }), 1); return; }
        figure(q + .5, r + .5, v, null, 1, { z: 2.2 * (1 - ease(wait, 0, 1)) ** 2, o: Math.min(1, wait * 3) * dim });
        if (st.SH[i] || (a.k === 'shield' && a.i === i)) { const o = at3(q + .5, r + .5), z = S * o[2], g = a.k === 'shield' && a.i === i ? pop(cl(dt / 450)) : 1; round(o[0], o[1] - z * .36, z * .56 * g, z * .62 * g, '#59c4ff', .24); c.strokeStyle = '#aee4ff'; c.lineWidth = 2; c.globalAlpha = .9; c.beginPath(); c.ellipse(o[0], o[1] - z * .36, z * .56 * g, z * .62 * g, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; }
      });
    }
    const boom = (x, y, age, big) => {
      if (age < 0 || age > 800) return;
      const o = at3(x, y), z = S * o[2] * (big || 1), k = age / 800;
      round(o[0], o[1] - z * .35, z * .55 * ease(age, 0, 110) * (1 - ease(age, 90, 380)), z * .5 * ease(age, 0, 110) * (1 - ease(age, 90, 380)), '#fff3c4', .95);
      c.globalAlpha = cl(1 - k * 1.7); c.strokeStyle = '#ffcf5a'; c.lineWidth = 4 * (1 - k); c.beginPath(); c.ellipse(o[0], o[1], z * 1.2 * ease(age, 0, 500), z * .8 * ease(age, 0, 500), 0, 0, TAU); c.stroke(); c.globalAlpha = 1;
      for (let i = 0; i < 12; i++) { const an = i * 2.4, d = z * (.5 + (i * 37 % 10) / 12) * (1 - Math.exp(-4 * k)); round(o[0] + cos(an) * d, o[1] - z * .35 + sin(an) * d * .7 - z * .3 * k + z * .9 * k * k, z * .07 * (1 - k), z * .07 * (1 - k), i % 3 ? '#ffb347' : '#ff6a3c', 1 - k); }
    };
    const after = [];
    if (a.k === 'move') {
      const { m, v } = a, fx = m.f % W + .5, fy = ((m.f / W) | 0) + .5, tx = m.t % W + .5, ty = ((m.t / W) | 0) + .5, len = Math.hypot(tx - fx, ty - fy) || 1;
      const p = MOTION.pose(typeOf(v), a.act, cl(dt / a.own)), go = a.act === 'fire' ? 0 : p.p, dir = Math.abs(tx - fx) < .4 ? .45 * (tx >= fx ? 1 : -1) : tx > fx ? 1 : -1, x = fx + (tx - fx) * go + (tx - fx) / len * p.d, y = fy + (ty - fy) * go + (ty - fy) / len * p.d;
      const grown = dt >= a.own && a.after.B[a.act === 'fire' ? m.f : m.t] || v;
      push(y + .02, () => figure(x, y, grown, dt >= a.own ? null : p, dir));
      if (a.w) {
        const gone = dt - a.hit;
        push(ty - .02, () => { if (gone < 0) figure(tx, ty, a.w, null, 1); else { const du = gone / (MOTION.ms(typeOf(a.w), 'die') * SLOW * .8); if (du < 1) figure(tx, ty, a.w, MOTION.pose(typeOf(a.w), 'die', du), tx >= fx ? 1 : -1); } });
        after.push(() => boom(tx, ty, gone));
        if (a.act === 'fire' && gone < 0 && gone > -260) after.push(() => { const k = 1 + gone / 260, o = at3(fx + (tx - fx) * k, fy + (ty - fy) * k, .5 + 1.4 * k * (1 - k)); round(o[0], o[1], S * .09, S * .09, '#2b2017'); round(o[0], o[1], S * .05, S * .05, '#ffcf5a'); });
      }
    }
    if (a.k === 'bounce') {
      const { m, v } = a, fx = m.f % W + .5, fy = ((m.f / W) | 0) + .5, tx = m.t % W + .5, ty = ((m.t / W) | 0) + .5, len = Math.hypot(tx - fx, ty - fy), reach = Math.max(0, len - .8) / len, k = dt < 480 ? ease(dt, 0, 480) * reach : reach * (1 - ease(dt, 480, 1000));
      push(fy + (ty - fy) * k + .02, () => figure(fx + (tx - fx) * k, fy + (ty - fy) * k, v, null, 1));
      after.push(() => { const age = dt - 460; if (age > 0 && age < 500) { const o = at3(tx, ty), z = S * o[2]; c.globalAlpha = 1 - age / 500; c.strokeStyle = '#aee4ff'; c.lineWidth = 5; c.beginPath(); c.ellipse(o[0], o[1] - z * .36, z * (.56 + age / 700), z * (.62 + age / 700), 0, 0, TAU); c.stroke(); c.globalAlpha = 1; } });
    }
    if (a.k === 'drop' || a.k === 'turn' || a.k === 'strike') {
      const q = a.i % W + .5, r = ((a.i / W) | 0) + .5;
      if (a.k === 'drop') { push(r, () => figure(q, r, a.v, null, 1, { z: 2.6 * (1 - ease(dt, 0, 360)) ** 2, o: cl(dt / 120) })); after.push(() => { const age = dt - 340; if (age > 0 && age < 450) { const o = at3(q, r), z = S * o[2]; c.globalAlpha = 1 - age / 450; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.ellipse(o[0], o[1], z * (.3 + age / 700), z * (.2 + age / 900), 0, 0, TAU); c.stroke(); c.globalAlpha = 1; } }); }
      if (a.k === 'turn') push(r, () => figure(q, r, dt < 520 ? a.w : a.v, Object.assign({}, REST, { yaw: ease(dt, 100, 940) * TAU, z: .35 * sin(Math.PI * cl(dt / 1000)) }), 1, { bright: sin(Math.PI * cl(dt / 1050)) }));
      if (a.k === 'strike') {
        if (dt < 620) push(r, () => figure(q, r, a.w, null, 1)); else push(r, () => { const du = (dt - 620) / 800; if (du < 1 && a.w) figure(q, r, a.w, MOTION.pose(typeOf(a.w), 'die', du), 1); });
        after.push(() => { const o = at3(q, r); if (dt < 640) { const k = ease(dt, 180, 640), y = -20 + (o[1] - S * .3 + 20) * k; poly([[o[0] - S * .09, y - S * .5], [o[0] + S * .09, y - S * .5], [o[0] + S * .09, y - S * .1], [o[0], y + S * .08], [o[0] - S * .09, y - S * .1]], '#e9ecf2'); poly([[o[0] - S * .18, y - S * .56], [o[0] + S * .18, y - S * .56], [o[0], y - S * .3]], '#d8202a'); } boom(q, r, dt - 620, 1.5); });
      }
    }
    if (a.k === 'fog') {
      const k = ease(dt, 0, 700);
      for (let i = 0; i < st.N; i++) if (!cells(st, j => own(st.B[j]) && gap(st, i, j) <= a.r).length) push(((i / W) | 0) + .95, () => { const o = at3(i % W + .5 + .06 * sin(t / 800 + i), ((i / W) | 0) + .6, .25), z = S * o[2]; round(o[0], o[1], z * .72, z * .5, '#aeb9c6', .62 * k); });
    }
    things.sort((x, y) => x.y - y.y).forEach(x => x.f());
    after.forEach(x => x());

    /* marks above the pieces */
    for (const m of a.marks) m.list.forEach((i, k) => {
      const age = t - m.t - k * 40; if (age < 0) return;
      const o = at3(i % W + .5, ((i / W) | 0) + .5), z = S * o[2], g = pop(cl(age / 300));
      if (m.style === 'aim') { const y = o[1] - z * .4, R = z * (.95 - .33 * g + .05 * beatRate); c.strokeStyle = '#fff'; c.lineWidth = 4; for (const colour of ['#fff', '#ff3d45']) { c.strokeStyle = colour; c.lineWidth = colour === '#fff' ? 5 : 2.6; c.beginPath(); for (let j = 0; j < 4; j++) { const an = j * TAU / 4 + t / 1400; c.moveTo(o[0] + cos(an + .3) * R, y + sin(an + .3) * R); c.arc(o[0], y, R, an + .3, an + 1.27); } c.stroke(); } }
      if (m.style === 'no') { const R = z * .17 * g; for (const colour of ['#fff', '#d5202c']) { c.strokeStyle = colour; c.lineCap = 'round'; c.lineWidth = z * (colour === '#fff' ? .17 : .1); c.beginPath(); c.moveTo(o[0] - R, o[1] - R * .8); c.lineTo(o[0] + R, o[1] + R * .8); c.moveTo(o[0] + R, o[1] - R * .8); c.lineTo(o[0] - R, o[1] + R * .8); c.stroke(); } }
      if (m.style === 'home' && m.list.length <= 8) { const y = o[1] - z * (.95 + .12 * beatRate); poly([[o[0] - z * .17, y - z * .2], [o[0] + z * .17, y - z * .2], [o[0], y]], '#0b111b'); poly([[o[0] - z * .13, y - z * .18], [o[0] + z * .13, y - z * .18], [o[0], y - z * .03]], '#7dffb0'); }
    });
    if (a.k === 'coins') a.list.forEach((i, k) => {
      const age = dt - k * 90; if (age < 0 || age > 800) return;
      const o = at3(i % W + .5, ((i / W) | 0) + .5), z = S * o[2], y = o[1] - z * (.5 + age / 800), al = cl((800 - age) / 250);
      c.globalAlpha = al; round(o[0] - z * .18, y, z * .17 * Math.abs(cos(age / 110)) + 1, z * .17, '#ffcf3f', al); word('+' + a.n, o[0] + z * .22, y, z * .42, '#ffe27a', '#1b1405'); c.globalAlpha = 1;
    });
    /* the land bar, the turn counter and the victory ribbon */
    if (a.meter !== null && a.meter !== undefined) {
      const share = held / total, x = w * .14, wide = w * .72, y = 14;
      c.fillStyle = '#0b111bcc'; c.fillRect(x - 3, y - 3, wide + 6, 16); c.fillStyle = s.mine; c.fillRect(x, y, wide * share, 10);
      if (a.meter) { c.fillStyle = '#fff'; c.fillRect(x + wide * a.meter - 1, y - 6, 3, 22); }
      word(Math.round(share * 100) + '%', x + wide * share + (share > .8 ? -20 : 20), y + 5, 15, '#fff', '#0b111b');
    }
    if (a.k === 'count') {
      const k = Math.min(a.to, a.from + Math.floor(u * (a.to - a.from + 1))), part = (u * (a.to - a.from + 1)) % 1, g = 1 + .35 * (1 - cl(part * 4));
      c.fillStyle = '#0b111bd9'; c.beginPath(); c.arc(w / 2, 46, 36, 0, TAU); c.fill(); c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.arc(w / 2, 46, 34, -TAU / 4, -TAU / 4 + TAU * k / a.to); c.stroke();
      word(String(k), w / 2, 50, 32 * g, '#fff'); word(a.word.toUpperCase(), w / 2, 27, 11, '#ffd23f');
      if (a.list) a.list.forEach(i => { const o = at3(i % W + .5, ((i / W) | 0) + .5); edge(quad(i % W, (i / W) | 0, -.12 * part), '#7dffb0', 3, 1 - part); });
    }
    if (a.k === 'win') {
      const g = pop(cl(dt / 340)), y = h * .42;
      c.save(); c.translate(w / 2, y); c.rotate(-.05); c.scale(g, g); c.globalAlpha = cl((a.ms - dt) / 220);
      poly([[-w * .46, -26], [w * .46, -26], [w * .43, 26], [-w * .49, 26]], '#0b111b', .92 * c.globalAlpha); c.globalAlpha = cl((a.ms - dt) / 220);
      c.fillStyle = '#ffd23f'; c.fillRect(-w * .46, -26, w * .92, 3); c.fillRect(-w * .49, 23, w * .92, 3); word(a.title.toUpperCase(), 0, 1, Math.min(38, w * .85 / a.title.length * 1.9), '#ffd23f'); c.restore();
      if (!s.still) for (let i = 0; i < 26; i++) { const k = dt / 1500, x = w * ((i * 61 % 100) / 100), fall = y - 40 - 80 * sin(k * 3) * ((i % 5) / 5 + .5) + h * .8 * k * k; c.globalAlpha = cl(1.3 - k); c.fillStyle = [s.rim, '#ffd23f', '#fff', '#7dffb0'][i % 4]; c.fillRect(x + sin(dt / 160 + i) * 7, fall, 5, 8 * Math.abs(cos(dt / 130 + i)) + 1); }
      c.globalAlpha = 1;
    }
    c.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    return a.text;
  }

  /* ---------- part 3: the clock ---------- */
  function size(s) {
    const w = s.cv.clientWidth, h = s.cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return false;
    if (s.w !== w || s.h !== h || s.dpr !== dpr) { s.w = w; s.h = h; s.dpr = dpr; s.cv.width = Math.round(w * dpr); s.cv.height = Math.round(h * dpr); s.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    return true;
  }
  function frame(ms) {
    timer = 0;
    const s = show;
    if (!s) return;
    if (!s.cv.isConnected) { show = null; return; }
    if (ms - s.last >= 30 && size(s)) {
      s.clock += Math.min(100, ms - (s.last || ms)); s.last = ms;
      try {
        const beat = s.beats[s.i], still = s.calm();
        s.still = still;
        /* with reduced motion each part is one still picture that stays for as long as its text needs */
        const text = draw(s, beat, still ? stillAt(beat, s.clock) : s.clock);
        if (text !== s.text) { s.text = text; s.onText(text, s.i); }
        s.onProgress(s.i, cl(s.clock / beat.ms));
        if (s.clock >= beat.ms) { s.entrance = false; go((s.i + 1) % s.beats.length); }
      } catch (e) { console.warn('demo:', e); show = null; return; }                                              /* a demo must never stop the game */
    }
    wake();
  }
  /* the moment that explains a line best: the end of the last mark or move before the text changes */
  function stillAt(beat, clock) {
    const k = Math.min(beat.lines.length - 1, Math.floor(clock / beat.ms * beat.lines.length)), text = beat.lines[k];
    const good = beat.acts.filter(a => a.text === text && a.ms), a = good.filter(x => x.k === 'mark' || x.k === 'count')[0] || good[0] || beat.acts[0];
    return a.t + a.ms * .95;
  }
  function go(i) { const s = show; if (!s) return; s.i = i; s.clock = 0; s.text = null; s.onBeat(i); wake(); }
  function wake() { if (!timer && show && !document.hidden) timer = requestAnimationFrame(frame); }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (show) show.last = 0; wake(); });

  return {
    plan,
    /* o = { beats, mine (land colour), rim (piece colour), font, onText, onBeat, onProgress } */
    play(cv, L, o) {
      const ctx = cv && cv.getContext && cv.getContext('2d');
      if (!ctx || !o.beats.length || typeof STORY === 'undefined' || !STORY) { show = null; return false; }
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
      show = Object.assign({ cv, ctx, L, i: 0, clock: 0, last: 0, text: null, entrance: true, still: false, calm: () => calm.matches }, o);
      go(0);
      return true;
    },
    go,
    stop() { show = null; if (timer) { cancelAnimationFrame(timer); timer = 0; } },
    /* tests and contact sheets: one frame on any canvas */
    still(cv, L, beat, t, o) { const s = Object.assign({ cv, ctx: cv.getContext('2d'), L, w: cv.width, h: cv.height, dpr: 1, still: false, entrance: false }, o); return draw(s, beat, t); }
  };
})();
