'use strict';
/* ChessRisk engine: rules, territory, income and the computer opponent. No DOM in this file.
   Board cells are indexes r*W+c. A piece code is side*10+type (side 1 = you, side 2 = enemy).
   Types: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king, 7 artillery, 8 fleet, 9 barge, 0 jet (a Jet is code side*10+0, so it is never mistaken for an empty square).
   Terrain TR: 0 land, 1 mountain, 2 sea. OW is the territory owner: 0 none, 1 you, 2 enemy. */

const TY = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6, a: 7, f: 8, g: 9, j: 0 };
const TK = ['j', 'p', 'n', 'b', 'r', 'q', 'k', 'a', 'f', 'g'];
const VAL = [340, 100, 320, 330, 500, 900, 20000, 350, 300, 280];
const EVOLVE_TYPES = [TY.p, TY.n, TY.b, TY.r, TY.q];
const EVOLVE_VALUE = [3, 1, 3, 3, 5, 9, null, 4, 3, 3];
const PTS = [12, 5, 10, 10, 15, 25, 0, 12, 12, 8];
const NAMES = ['Jet', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King', 'Artillery', 'Fleet', 'Barge'];
const D8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const KNJ = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
/* side 3 is the neutral militia: pawns that never move, and either side may capture them.
   Sides 4 and 5 are extra armies (Phase 5). They have no pawns. st.team says who fights whom: two sides on the same team never capture each other.
   By default every side is its own team (a free-for-all). L.teams = { 4: 1 } puts side 4 on your team (an ally); { 4: 1, 5: 2 } makes it two against two. */
const sideOf = v => (v >= 50 ? 5 : v >= 40 ? 4 : v >= 30 ? 3 : v >= 20 ? 2 : 1);
const typeOf = v => v % 10;

function evolvePrice(from, to) {
  if (!EVOLVE_VALUE[from] || from === to || !Number.isInteger(from) || !EVOLVE_TYPES.includes(to)) return null;
  return Math.max(10, 40 + 10 * (EVOLVE_VALUE[to] - EVOLVE_VALUE[from]));
}
/* True when sides a and b are enemies. The militia (3) is an enemy of everyone. */
const hostile = (st, a, b) => a !== b && (a === 3 || b === 3 || st.team[a] !== st.team[b]);
/* True when side s is a hostile army from your point of view (side 1). */
const isFoe = (st, s) => s >= 2 && s !== 3 && st.team[s] !== st.team[1];
/* The computer-played sides that have pieces, in turn order. */
function aiSides(st) {
  const out = [];
  for (const s of [2, 4, 5]) for (let i = 0; i < st.N; i++) if (st.B[i] && sideOf(st.B[i]) === s) { out.push(s); break; }
  return out;
}

function makeState(L) {
  const W = L.W, H = L.H, N = W * H;
  const st = {
    W, H, N,
    B: new Int16Array(N), ID: new Int32Array(N), OW: new Int8Array(N), SH: new Uint8Array(N),
    TR: new Int8Array(N), CT: new Uint8Array(N), RG: new Int8Array(N).fill(-1), PT: new Uint8Array(N), IC: new Int8Array(N), CL: new Uint8Array(N), TW: new Uint8Array(N),
    promo: L.promo ? TY[L.promo] : 0, dbl: !!L.dbl, kingMode: !!L.king, flag: !!L.flag, nextId: 1, sidestep: [0, 0, 0],
    escort: L.escort ? TY[L.escort] : 0,
    team: [0, 1, 2, 3, 4, 5], fac: !!(L.pcs4 || L.pcs5)
  };
  if (L.teams) for (const k in L.teams) st.team[k] = L.teams[k];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const i = r * W + c, ch = L.map[r][c];
    st.TR[i] = (ch === '^' || ch === '#') ? 1 : ch === '~' ? 2 : 0;
    st.CT[i] = ch === 'C' ? 1 : 0;
    st.PT[i] = ch === 'P' ? 1 : 0;
    st.CL[i] = ch === 'c' ? 1 : 0; /* cloud: land, but jets cannot enter or cross it */
    st.TW[i] = ch === 'T' ? 1 : 0; /* radar tower: land, jets cannot land next to an enemy-owned one */
    /* a digit d is ice: land that turns to sea when round 2*d starts */
    st.IC[i] = (ch >= '1' && ch <= '9') ? 2 * (+ch) : 0;
    const pc = L.pcs[r][c];
    if (pc !== '.') {
      const side = pc === 'm' ? 3 : pc === pc.toUpperCase() ? 1 : 2;
      st.B[i] = side * 10 + (side === 3 ? 1 : TY[pc.toLowerCase()]);
      st.ID[i] = st.nextId++;
    }
    /* extra armies: L.pcs4 and L.pcs5 are rows of lower-case piece letters, like L.pcs */
    for (const s of [4, 5]) {
      const rows = L['pcs' + s];
      if (rows && rows[r][c] !== '.') { st.B[i] = s * 10 + TY[rows[r][c].toLowerCase()]; st.ID[i] = st.nextId++; }
    }
  }
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const i = r * W + c;
    if (st.TR[i] !== 0) continue;
    if (r < L.ownRows) st.OW[i] = 2; else if (r >= H - L.ownRows) st.OW[i] = 1;
    /* L.zones = { 4: [row0, col0, row1, col1] }: the starting land of an extra army */
    if (L.zones) for (const s in L.zones) { const z = L.zones[s]; if (r >= z[0] && r <= z[2] && c >= z[1] && c <= z[3]) st.OW[i] = +s; }
    if (st.B[i] && sideOf(st.B[i]) !== 3) st.OW[i] = sideOf(st.B[i]);
    if (L.regions) {
      for (let k = 0; k < L.regions.length; k++) {
        const q = L.regions[k].rect;
        if (r >= q[0] && r <= q[2] && c >= q[1] && c <= q[3]) { st.RG[i] = k; break; }
      }
    }
  }
  return st;
}

function ownedCount(st, side) { let n = 0; for (let i = 0; i < st.N; i++) if (st.TR[i] === 0 && st.OW[i] === side) n++; return n; }
function ownableCount(st) { let n = 0; for (let i = 0; i < st.N; i++) if (st.TR[i] === 0) n++; return n; }

function regionStats(st, L) {
  const R = L.regions || [];
  const out = R.map(() => ({ t: 0, a: 0, b: 0, by: [0, 0, 0, 0, 0, 0] }));
  for (let i = 0; i < st.N; i++) {
    const k = st.RG[i];
    if (k < 0 || st.TR[i] !== 0) continue;
    out[k].t++;
    if (st.OW[i] === 1) out[k].a++; else if (st.OW[i] === 2) out[k].b++;
    out[k].by[st.OW[i]]++;
  }
  return out;
}

/* Annex can turn a piece that stands on the land of side s, or on a square that touches that land on one of its 4 sides. */
function inAnnexReach(st, i, s) {
  const c = i % st.W;
  return st.OW[i] === s || (i >= st.W && st.OW[i - st.W] === s) || (i + st.W < st.N && st.OW[i + st.W] === s) ||
    (c > 0 && st.OW[i - 1] === s) || (c < st.W - 1 && st.OW[i + 1] === s);
}
function incomeFor(st, L, side) {
  const own = ownedCount(st, side);
  let cities = 0;
  for (let i = 0; i < st.N; i++) if (st.CT[i] && st.OW[i] === side) cities++;
  let reg = 0;
  const thr = L.regThr || 0.8;
  regionStats(st, L).forEach((s, k) => {
    const o = s.by[side];
    if (s.t && o / s.t >= thr) reg += L.regions[k].bonus;
  });
  const base = Math.floor(own / 8);
  let ports = 0;
  for (let i = 0; i < st.N; i++) if (st.PT[i] && st.TR[i] === 0 && st.OW[i] === side) ports++;
  return { base, cities: cities * 2, ports: ports * 2, reg, total: base + cities * 2 + ports * 2 + reg, own };
}

/* Move generation. kind 0 = move, 1 = capture by moving, 2 = shoot (target removed, shooter stays) */
function gen(st, i, out) {
  const { W, H, B, SH, TR } = st;
  const v = B[i];
  if (!v) return out;
  const side = sideOf(v), t = typeOf(v), r = (i / W) | 0, c = i % W;
  const inb = (rr, cc) => rr >= 0 && rr < H && cc >= 0 && cc < W;
  const foe = j => { const w = B[j]; return w !== 0 && hostile(st, side, sideOf(w)); };
  const push = (j, k) => out.push({ f: i, t: j, k });
  if (t === 1) {
    const dir = st.PD ? st.PD[i] : side === 1 ? -1 : 1, rr = r + dir; /* PD: a view that merges armies keeps each pawn's real direction */
    if (inb(rr, c)) {
      const j = rr * W + c;
      if (TR[j] === 0 && !B[j]) {
        push(j, 0);
        if (st.dbl) {
          const sr = dir === -1 ? H - 2 : 1, r2 = rr + dir;
          if (r === sr && inb(r2, c)) { const j2 = r2 * W + c; if (TR[j2] === 0 && !B[j2]) push(j2, 0); }
        }
      }
    }
    for (const dc of [-1, 1]) {
      const cc = c + dc;
      if (inb(rr, cc)) { const j = rr * W + cc; if (TR[j] === 0 && foe(j) && !SH[j]) push(j, 1); }
    }
    /* Stuck pawn: only with the Sidestep Orders upgrade (Armory), a pawn that cannot advance may step sideways onto empty land. */
    let canFwd = false;
    if (inb(rr, c)) { const j = rr * W + c; canFwd = TR[j] === 0 && !B[j]; }
    if (!canFwd && st.sidestep && st.sidestep[side]) for (const dc of [-1, 1]) {
      const cc = c + dc;
      if (cc >= 0 && cc < W) { const j = r * W + cc; if (TR[j] === 0 && !B[j]) push(j, 0); }
    }
  } else if (t === 2 || t === 6) {
    for (const d of (t === 2 ? KNJ : D8)) {
      const rr = r + d[0], cc = c + d[1];
      if (!inb(rr, cc)) continue;
      const j = rr * W + cc;
      if (TR[j] !== 0) continue;
      if (!B[j]) push(j, 0); else if (foe(j) && !SH[j]) push(j, 1);
    }
  } else if (t === 3 || t === 4 || t === 5) {
    for (const d of (t === 3 ? DIAG : t === 4 ? ORTH : D8)) {
      let rr = r + d[0], cc = c + d[1];
      while (inb(rr, cc)) {
        const j = rr * W + cc;
        if (TR[j] !== 0) break;
        if (!B[j]) push(j, 0);
        else { if (foe(j) && !SH[j]) push(j, 1); break; }
        rr += d[0]; cc += d[1];
      }
    }
  } else if (t === 7) {
    for (const d of D8) {
      const rr = r + d[0], cc = c + d[1];
      if (inb(rr, cc)) { const j = rr * W + cc; if (TR[j] === 0 && !B[j]) push(j, 0); }
      const r2 = r + 2 * d[0], c2 = c + 2 * d[1];
      if (inb(r2, c2)) { const j = r2 * W + c2; if (foe(j) && !SH[j]) push(j, 2); }
    }
  } else if (t === 8 || t === 9) {
    /* Fleet and barge slide over sea in straight lines and may end the slide on an empty port (a dock). */
    for (const d of ORTH) {
      let rr = r + d[0], cc = c + d[1];
      while (inb(rr, cc)) {
        const j = rr * W + cc;
        if (B[j]) break;
        if (TR[j] === 2) push(j, 0);
        else { if (TR[j] === 0 && st.PT[j]) push(j, 0); break; }
        rr += d[0]; cc += d[1];
      }
    }
    if (t === 9) {
      /* The barge also lands: one step onto land in any direction, capturing an enemy there. */
      for (const d of D8) {
        const rr = r + d[0], cc = c + d[1];
        if (!inb(rr, cc)) continue;
        const j = rr * W + cc;
        if (TR[j] !== 0) continue;
        if (!B[j]) push(j, 0); else if (foe(j) && !SH[j]) push(j, 1);
      }
      return out;
    }
    for (const d of D8) for (let n = 1; n <= 2; n++) {
      const rr = r + n * d[0], cc = c + n * d[1];
      if (!inb(rr, cc)) break;
      const j = rr * W + cc;
      if (foe(j) && !SH[j]) push(j, 2);
    }
  } else if (t === 0) {
    /* Jet: up to 3 squares in any of 8 directions, flying over pieces, mountains and walls. A cloud stops the flight.
       It lands on land or sea, never on a mountain, wall or cloud, and never next to an enemy-owned radar tower. */
    for (const d of D8) for (let n = 1; n <= 3; n++) {
      const rr = r + n * d[0], cc = c + n * d[1];
      if (!inb(rr, cc)) break;
      const j = rr * W + cc;
      if (st.CL[j]) break;
      if (TR[j] === 1 || airDenied(st, j, side)) continue;
      if (!B[j]) push(j, 0); else if (foe(j) && !SH[j]) push(j, 1);
    }
  }
  return out;
}

/* True when an enemy-owned radar tower stands on square j or next to it. */
function airDenied(st, j, side) {
  const W = st.W, r = (j / W) | 0, c = j % W;
  for (let rr = Math.max(0, r - 1); rr <= Math.min(st.H - 1, r + 1); rr++) for (let cc = Math.max(0, c - 1); cc <= Math.min(W - 1, c + 1); cc++) {
    const k = rr * W + cc;
    if (st.TW[k] && st.OW[k] && hostile(st, side, st.OW[k])) return true;
  }
  return false;
}

function genAll(st, side) {
  const out = [];
  for (let i = 0; i < st.N; i++) { const v = st.B[i]; if (v && sideOf(v) === side) gen(st, i, out); }
  return out;
}

function clone(st) {
  return { W: st.W, H: st.H, N: st.N, B: st.B.slice(), ID: null, OW: st.OW.slice(), SH: st.SH.slice(), TR: st.TR, CT: st.CT, RG: st.RG, PT: st.PT, IC: st.IC, CL: st.CL, TW: st.TW, promo: st.promo, dbl: st.dbl, kingMode: st.kingMode, flag: st.flag, sidestep: st.sidestep, escort: st.escort, team: st.team, fac: st.fac, PD: st.PD ? st.PD.slice() : null };
}

/* A two-sided copy of the board for `side` to think with. Everything on the same team as `side` becomes one side and everything else
   becomes the other, so the search (which only knows two sides) works unchanged with three or four armies.
   Your team always keeps number 1, so pawn directions stay right for you and for the main enemy. The militia is left alone. */
function view(st, side) {
  const t = st.team, mine = t[side], a = mine === t[1] ? 1 : 2;
  const c = clone(st);
  c.team = [0, 1, 2, 3, 4, 5]; c.fac = false;
  c.PD = new Array(st.N).fill(0);
  for (let i = 0; i < st.N; i++) {
    const v = st.B[i];
    if (v && typeOf(v) === 1) c.PD[i] = sideOf(v) === 1 ? -1 : 1;
    if (v) { const s = sideOf(v); c.B[i] = s === 3 ? v : (t[s] === mine ? a : 3 - a) * 10 + typeOf(v); }
    const o = st.OW[i];
    if (o) c.OW[i] = t[o] === mine ? a : 3 - a;
  }
  return { st: c, side: a };
}

/* Pick a move for any side, with any number of armies on the board. Same result as search() on a two-army level. */
function aiMove(st, side, depth, noise) {
  if (!st.fac) return search(st, side, depth, noise);
  const v = view(st, side), only = {};
  /* the view merges team-mates into one side, so the root of the search must be limited to this army's own pieces */
  for (let i = 0; i < st.N; i++) if (st.B[i] && sideOf(st.B[i]) === side) only[i] = 1;
  return search(v.st, v.side, depth, noise, only);
}

function apply(st, m) {
  const { W, H, B, SH, OW, ID } = st;
  const v = B[m.f], side = sideOf(v), cap = B[m.t];
  let capId = 0, promoted = false;
  if (m.k === 2) {
    if (ID) { capId = ID[m.t]; ID[m.t] = 0; }
    B[m.t] = 0; SH[m.t] = 0;
    return { cap, capId, promoted, shoot: true };
  }
  if (ID) { capId = ID[m.t]; ID[m.t] = ID[m.f]; ID[m.f] = 0; }
  B[m.t] = v; B[m.f] = 0; SH[m.t] = SH[m.f]; SH[m.f] = 0;
  if (st.PD) { st.PD[m.t] = st.PD[m.f]; st.PD[m.f] = 0; }
  /* a Jet never claims land, and nobody takes land away from a team-mate by walking over it */
  if (st.TR[m.t] === 0 && typeOf(v) !== 0 && (!OW[m.t] || OW[m.t] === side || hostile(st, side, OW[m.t]))) OW[m.t] = side;
  if (typeOf(v) === 1 && st.promo) {
    const row = (m.t / W) | 0;
    if (row === ((st.PD ? st.PD[m.t] === -1 : side === 1) ? 0 : H - 1)) { B[m.t] = side * 10 + st.promo; promoted = true; }
  }
  return { cap, capId, promoted, shoot: false };
}

/* Static evaluation from the point of view of `side` */
function evalFor(st, side) {
  const { W, H, B, OW, CT, N } = st;
  let e = 0, k1 = 0, k2 = 0, f1 = false, f2 = false, esc = 0, escHome = false;
  for (let i = 0; i < N; i++) {
    const v = B[i];
    if (v && sideOf(v) !== 3) {
      const s = sideOf(v), t = typeOf(v);
      let x = VAL[t];
      if (st.escort && s === 1 && t === st.escort) { esc++; if (((i / W) | 0) === 0) escHome = true; }
      if (t === 6) { if (s === 1) k1 = 1; else k2 = 1; }
      if (t === 1) {
        const r = (i / W) | 0, prog = (st.PD ? st.PD[i] !== -1 : s === 2) ? r : H - 1 - r;
        x += prog * prog * 3 + prog * 4;
        if (st.flag && prog === H - 1) { if (s === 1) f1 = true; else f2 = true; }
      }
      e += s === 2 ? x : -x;
    }
    const o = OW[i];
    if (o) { const w = CT[i] ? 35 : st.PT[i] ? 25 : 9; e += o === 2 ? w : -w; }
  }
  if (st.kingMode) { if (!k1) e += 60000; if (!k2) e -= 60000; }
  if (st.flag) { if (f2) e += 60000; if (f1) e -= 60000; }
  if (st.escort) { if (!esc) e += 60000; if (escHome) e -= 60000; }
  return side === 2 ? e : -e;
}

function orderMoves(ms, st) {
  const B = st.B;
  for (const m of ms) {
    const vic = B[m.t] ? VAL[typeOf(B[m.t])] : 0;
    m.o = vic ? vic * 10 - VAL[typeOf(B[m.f])] / 10 : 0;
  }
  ms.sort((a, b) => b.o - a.o);
}

function nm(st, side, depth, alpha, beta) {
  if (depth === 0) return evalFor(st, side);
  const ms = genAll(st, side);
  if (!ms.length) return evalFor(st, side);
  orderMoves(ms, st);
  let best = -Infinity;
  for (const m of ms) {
    const c = clone(st);
    const r = apply(c, m);
    if (st.kingMode && r.cap && typeOf(r.cap) === 6) return 100000 + depth;
    const s = -nm(c, 3 - side, depth - 1, -beta, -alpha);
    if (s > best) best = s;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/* Pick a move for `side`. depth is in plies; noise (in centipawn-like units) makes weaker levels less exact. */
function search(st, side, depth, noise, only) {
  let ms = genAll(st, side);
  if (only) ms = ms.filter(m => only[m.f]); /* only[sq] is set when just some of the side's pieces may move (an ally army in a team view) */
  if (!ms.length) return null;
  orderMoves(ms, st);
  let best = -Infinity, alpha = -Infinity;
  const cands = [];
  for (const m of ms) {
    const c = clone(st);
    const r = apply(c, m);
    let s;
    if (st.kingMode && r.cap && typeOf(r.cap) === 6) s = 100000 + depth;
    else if (depth <= 1) s = evalFor(c, side);
    else s = -nm(c, 3 - side, depth - 1, -Infinity, -alpha);
    if (s > alpha) {
      cands.push({ m, s });
      if (s > best) { best = s; alpha = best - noise; }
    }
  }
  if (!cands.length) return ms[0];
  let pick = cands[0], pv = -Infinity;
  for (const c of cands) { const v = c.s + Math.random() * noise; if (v > pv) { pv = v; pick = c; } }
  return pick.m;
}

/* Steps from square g to every square, on foot (over land) or by ship (over sea and ports). Pieces in the way are ignored. */
function stepsFrom(st, g, ship) {
  const W = st.W, out = new Array(st.N).fill(99), q = [g];
  out[g] = 0;
  for (let k = 0; k < q.length; k++) {
    const i = q[k], r = (i / W) | 0, c = i % W;
    for (const d of D8) {
      const rr = r + d[0], cc = c + d[1], j = rr * W + cc;
      if (rr < 0 || rr >= st.H || cc < 0 || cc >= W || out[j] < 99) continue;
      if (ship ? st.TR[j] === 2 || st.PT[j] : st.TR[j] === 0) { out[j] = out[i] + 1; q.push(j); }
    }
  }
  return out;
}

/* What the Hint needs to know about the mission: every city, port and tower to hold, with the walk and the sail to it. */
function goalMap(st, L) {
  const sites = [];
  if (L.hold) for (let i = 0; i < st.N; i++) if (st.CT[i] || st.PT[i] || st.TW[i]) sites.push({ i, walk: stepsFrom(st, i, false), sail: stepsFrom(st, i, true) });
  return sites;
}

/* How well the board serves the mission goal for side 1, on top of evalFor(). Only the Hint uses it.
   evalFor() counts material and a little land, so on its own it shuffles pieces until the turn limit when nothing can be captured. */
function goalScore(st, L, sites, round) {
  const W = st.W, kings = [], men = [];
  /* at the turn limit more land wins and equal land loses, so land counts for more as the limit comes near */
  const late = L.hold || L.escort || L.survive ? 0 : Math.min(1, round / L.maxRounds), land = 14 + 46 * late * late;
  let e = late && landLead(st) ? 200 * late : 0;
  for (let i = 0; i < st.N; i++) {
    const v = st.B[i];
    if (v && typeOf(v) === 6 && sideOf(v) === 2) kings.push(i);
    if (v && sideOf(v) === 1) {
      const t = typeOf(v);
      if (t !== 6) men.push(i);
      if (st.IC[i] && st.IC[i] <= round + 1 && t !== 0 && t !== 8 && t !== 9) e -= VAL[t]; /* this ice cracks before the piece can move again */
    }
    if (st.TR[i] === 0 && st.OW[i] && !st.IC[i]) e += st.OW[i] === 1 ? land : -land; /* ice is land that will be lost */
  }
  const dist = (a, b) => Math.max(Math.abs(((a / W) | 0) - ((b / W) | 0)), Math.abs(a % W - b % W));
  for (const i of men) {
    if (st.escort && typeOf(st.B[i]) === st.escort) e -= 40 * ((i / W) | 0);
    if (kings.length) e -= 8 * Math.min(...kings.map(k => dist(i, k)));
  }
  const prize = 200 + 900 * Math.max(0, round / L.maxRounds - 0.3); /* a hold mission is lost at the limit, so waiting gets worse with time */
  for (const g of sites) {
    if (st.OW[g.i] === 1) { e += prize; continue; }
    let near = 12; /* a Jet claims nothing, so it is not on its way anywhere */
    for (const i of men) { const t = typeOf(st.B[i]); if (t !== 0) near = Math.min(near, t === 8 ? g.sail[i] : t === 9 ? Math.min(g.sail[i], g.walk[i]) : g.walk[i]); }
    e -= prize / 8 * near;
  }
  return e;
}
const boardKeyOf = st => st.B.join();

/* The move the Hint button suggests to side 1. seen (optional) maps boardKeyOf() to how often that position came up after your moves,
   so the hint does not send a piece back and forth. */
function hintMove(st, L, round, seen) {
  const v = st.fac ? view(st, 1).st : st, sites = goalMap(v, L);
  const ms = genAll(st, 1);
  if (!ms.length) return null;
  orderMoves(ms, st);
  const look = ms.length <= 60 ? 2 : 1; /* also look at your own next move, unless the army is so large that a slow phone would wait */
  let best = null, top = -Infinity;
  for (const m of ms) {
    const c = clone(v);
    apply(c, m);
    let s;
    if (winner(c, L, { round, hold: 0 }) === 1) s = 1e6;
    else {
      const extra = goalScore(c, L, sites, round) - 90 * ((seen && seen.get(boardKeyOf(c))) || 0);
      s = extra - nm(c, 2, look, -Infinity, extra - top);
    }
    if (s > top) { top = s; best = m; }
  }
  return best;
}

/* The same key hintMove() uses, for a position on the real board. */
const seenKey = st => boardKeyOf(st.fac ? view(st, 1).st : st);

/* End of a round in a two-player game: 1 or 2 = that player wins, 3 = draw. More land wins at the turn limit, and equal land is a draw
   (closeRound() gives that tie to the computer, which would be unfair between two people). */
function closeDuel(st, L, run) {
  const w = winner(st, L, run);
  if (w) return { w, why: '' };
  run.round++;
  if (run.round <= L.maxRounds) return { w: 0, why: '' };
  const a = ownedCount(st, 1), b = ownedCount(st, 2);
  return { w: a > b ? 1 : b > a ? 2 : 3, why: 'limit' };
}

/* True when `side` owns every city, port and radar tower on the board (and there is at least one). */
function ownsAllCities(st, side) {
  let n = 0;
  for (let i = 0; i < st.N; i++) if (st.CT[i] || st.PT[i] || st.TW[i]) { n++; if (st.OW[i] !== side) return false; }
  return n > 0;
}

/* Enemy reinforcement waves. L.waves = { every, n, t }: every `every` rounds, `n` enemy pieces of type `t`
   (default pawn) appear on empty land of the enemy back row. Returns the cells used. Deterministic, so a level plays the same way each time. */
function applyWave(st, L, round) {
  const w = L.waves;
  if (!w || round < 2 || (round - 1) % w.every !== 0) return [];
  const type = TY[w.t || 'p'], out = [];
  const free = [];
  /* Use the back row. If it is full, use the next row down, up to the middle of the board. */
  for (let r = 0; r < Math.floor(st.H / 2) && !free.length; r++) {
    for (let c = 0; c < st.W; c++) { const i = r * st.W + c; if (st.TR[i] === 0 && !st.B[i] && !st.TW[i]) free.push(i); }
  }
  for (let k = 0; k < w.n && free.length; k++) {
    const pick = free.splice((round * 3 + k * 5) % free.length, 1)[0];
    st.B[pick] = 20 + type; st.OW[pick] = 2;
    if (st.ID) st.ID[pick] = st.nextId++;
    out.push(pick);
  }
  return out;
}

/* Ice cracks. Every ice square whose round has come turns to sea. Fleets and barges on it float on. Any other piece drowns.
   Changes the terrain arrays in place. Returns { melted: [cells], drowned: [{ i, v }] }. */
function meltIce(st, round) {
  const melted = [], drowned = [];
  for (let i = 0; i < st.N; i++) {
    if (!st.IC[i] || st.IC[i] > round) continue;
    st.IC[i] = 0; st.TR[i] = 2; st.OW[i] = 0; melted.push(i);
    const v = st.B[i];
    if (v && typeOf(v) !== 8 && typeOf(v) !== 9 && typeOf(v) !== 0) { drowned.push({ i, v }); st.B[i] = 0; st.SH[i] = 0; if (st.ID) st.ID[i] = 0; }
  }
  return { melted, drowned };
}

/* End of a full round (after the enemy moved). run = { round, hold } is updated in place.
   Order: count the hold streak, check for a winner, advance the round, crack the ice, check again (survive), check the turn limit, then add wave pieces.
   Returns { w, why, spawned }: w is 0 while play goes on. The game and the tests both call this, so they cannot drift apart. */
function closeRound(st, L, run) {
  if (L.hold) run.hold = ownsAllCities(st, 1) ? run.hold + 1 : 0;
  let w = winner(st, L, run);
  if (w) return { w, why: '', spawned: [], melted: [], drowned: [] };
  run.round++;
  const ice = meltIce(st, run.round);
  w = winner(st, L, run);
  if (w) return { w, why: '', spawned: [], melted: ice.melted, drowned: ice.drowned };
  /* A hold or escort mission is failed at the limit. Land majority decides only the other missions. */
  if (run.round > L.maxRounds) return { w: (L.hold || L.escort) ? 2 : landLead(st) ? 1 : 2, why: 'limit', spawned: [], melted: ice.melted, drowned: ice.drowned };
  return { w: 0, why: '', spawned: applyWave(st, L, run.round), melted: ice.melted, drowned: ice.drowned };
}

/* Land held by each team: an object { teamNumber: squares }. With no extra armies this is just your squares and the enemy's. */
function landByTeam(st) {
  const by = {};
  for (let i = 0; i < st.N; i++) if (st.TR[i] === 0 && st.OW[i]) { const t = st.team[st.OW[i]]; by[t] = (by[t] || 0) + 1; }
  return by;
}
/* True when your team holds strictly more land than every other team. The limit and the "both Kings fell" case use it. */
function landLead(st) {
  const by = landByTeam(st), mine = by[st.team[1]] || 0;
  if (!mine) return false;
  for (const t in by) if (+t !== st.team[1] && by[t] >= mine) return false;
  return true;
}

/* 0 = still playing, 1 = you win, 2 = enemy wins ("enemy" means any hostile army).
   ctx (optional): { round, hold }. round enables the survive objective, hold (turns in a row you owned every city) enables hold. */
function winner(st, L, ctx) {
  let k1 = 0, k2 = 0, n1 = 0, n2 = 0, top = false, bot = false, esc = 0, escHome = false;
  const { W, H } = st, et = st.escort;
  for (let i = 0; i < st.N; i++) {
    const v = st.B[i];
    if (!v) continue;
    const s = sideOf(v), t = typeOf(v);
    if (s === 1) { n1++; if (t === 6) k1++; if (t === 1 && ((i / W) | 0) === 0) top = true; if (et && t === et) { esc++; if (((i / W) | 0) === 0) escHome = true; } }
    else if (isFoe(st, s)) { n2++; if (t === 6) k2++; if (t === 1 && ((i / W) | 0) === H - 1) bot = true; } /* k2 counts the Kings of every hostile army */
  }
  if (L.king) {
    if (k1 && !k2) return 1; if (k2 && !k1) return 2;
    if (!k1 && !k2) return landLead(st) ? 1 : 2; /* both Kings drowned on one crack: land decides */
  }
  if (et) { if (escHome) return 1; if (!esc) return 2; }
  if (ctx && L.hold && ctx.hold >= L.hold) return 1;
  if (ctx && L.survive && ctx.round > L.survive && n1 && !(L.flag && bot)) return 1;
  if (L.flag) {
    if (top) return 1;
    if (bot) return 2;
    if (!n2) return 1;
    if (!n1) return 2;
  }
  if (L.dom) {
    const tot = ownableCount(st), by = landByTeam(st);
    if ((by[st.team[1]] || 0) / tot >= L.dom) return 1;
    for (const t in by) if (+t !== st.team[1] && by[t] / tot >= L.dom) return 2;
  }
  return 0;
}
