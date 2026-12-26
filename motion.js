/* chesQwest motion: how each kind of piece moves, attacks, fires and dies.
   One table for the 3D board (pieces3d.js), the 2D board (ui.js) and the mission stories (story.js).
   MOTION.pose(type, act, u) is a pure function: u runs from 0 to 1 and the answer never depends on the clock.
   Units: one board square = 1, angles in radians. "Forward" is the way the piece travels, or the way a hit throws it.
     p      share of the journey done, 0 to 1        d, l   extra shift forward and sideways
     z      height above the board                    pitch  lean forward (minus = lean back)
     roll   lean sideways                             yaw    turn about its own axis
     s      height stretch (below 1 = squashed)       k      size        o      how solid it is
     w      width that goes with s: a squashed piece gets wider, but it stays on its square */
const MOTION = (() => {
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const part = (u, a, b) => cl((u - a) / (b - a));
  const soft = (u, a, b) => { const x = part(u, a, b); return x * x * (3 - 2 * x); };      /* slow, fast, slow */
  const rush = (u, a, b) => { const x = part(u, a, b); return x * x * x; };                /* slow start, hard stop */
  const land = (u, a, b) => { const x = 1 - part(u, a, b); return 1 - x * x * x; };        /* fast start, slow stop */
  const hump = (u, a, b) => sin(PI * part(u, a, b));                                       /* up and back down */
  /* a fall that bounces twice when it hits the floor */
  const topple = (u, a, b) => { const x = part(u, a, b); return x < .62 ? (x / .62) ** 2 : 1 - .13 * abs(sin((x - .62) / .38 * 2 * PI)) * (1 - x); };
  const shake = (u, a, b, n) => sin(part(u, a, b) * PI * 2 * n) * (1 - part(u, a, b));     /* a rattle that dies away */

  /* the order is the engine's: 0 Jet, 1 Pawn, 2 Knight, 3 Bishop, 4 Rook, 5 Queen, 6 King, 7 Artillery, 8 Fleet, 9 Barge */
  const MOVE = [
    /* Jet: throttles up, climbs, banks and levels out */
    [560, u => ({ p: soft(u, .05, .95), z: .55 * hump(u, 0, 1), pitch: -.34 * hump(u, 0, .45) + .26 * hump(u, .55, 1), roll: .8 * sin(2 * PI * soft(u, .1, .9)) * .8 })],
    /* Pawn: two quick marching steps */
    [360, u => ({ p: soft(u, 0, 1), z: .1 * abs(sin(2 * PI * u)), roll: .13 * sin(2 * PI * u), pitch: .1 * hump(u, 0, 1) })],
    /* Knight: crouch, leap, land on bent legs */
    [470, u => ({ p: soft(u, .12, .84), z: .72 * hump(u, .12, .84), pitch: -.42 * cos(PI * part(u, .12, .84)) * hump(u, .05, .92), s: 1 - .16 * hump(u, 0, .16) - .18 * hump(u, .82, 1) })],
    /* Bishop: floats up and glides, robe swaying */
    [500, u => ({ p: soft(u, .06, .94), z: .27 * hump(u, 0, 1), pitch: .2 * hump(u, .05, .8) - .08 * hump(u, .75, 1), roll: .1 * sin(2 * PI * u) })],
    /* Rook: grinds along, then stops with a jolt */
    [440, u => ({ p: soft(u, .04, .84), roll: .03 * sin(u * 44) * hump(u, 0, .86), pitch: -.08 * hump(u, 0, .35) + .13 * hump(u, .8, 1), z: .015 * abs(sin(u * 36)) * hump(u, 0, .9) })],
    /* Queen: sweeps in a curve with one full turn */
    [520, u => ({ p: soft(u, .04, .96), l: .2 * hump(u, 0, 1), z: .1 * hump(u, 0, 1), yaw: 2 * PI * soft(u, .05, .95), pitch: .17 * hump(u, 0, 1) })],
    /* King: two slow heavy steps */
    [540, u => ({ p: (soft(u, 0, .46) + soft(u, .52, 1)) / 2, z: .06 * abs(sin(2 * PI * u)), roll: .1 * sin(2 * PI * u), pitch: -.05 * hump(u, 0, 1) })],
    /* Artillery: rattles over the ground on its wheels */
    [500, u => ({ p: soft(u, .05, .92), z: .022 * abs(sin(u * 30)) * hump(u, 0, .95), pitch: -.1 * hump(u, 0, .35) + .1 * hump(u, .82, 1), roll: .03 * sin(u * 23) * hump(u, 0, 1) })],
    /* Fleet: bow up through the swell */
    [580, u => ({ p: soft(u, .02, .98), z: .03 * sin(3 * PI * u) ** 2, pitch: -.16 * hump(u, 0, .55) + .08 * hump(u, .6, 1), roll: .1 * sin(2 * PI * u) })],
    /* Barge: wallows from side to side */
    [620, u => ({ p: soft(u, .02, .98), roll: .1 * sin(4 * PI * u) * (1 - .4 * u), pitch: -.08 * hump(u, 0, 1) })]
  ];

  /* third value = the moment of the hit. The piece it takes stands still until then. */
  const ATTACK = [
    /* Jet: pulls up, rolls right over and dives in */
    [680, u => ({ p: soft(u, .15, .62), z: .8 * hump(u, 0, .62) + .22 * hump(u, .62, 1), roll: 2 * PI * soft(u, .08, .6), pitch: -.5 * hump(u, 0, .3) + .75 * hump(u, .34, .74) }), .6],
    /* Pawn: draws back, then shoulder-charges */
    [460, u => ({ d: -.15 * hump(u, 0, .42), p: rush(u, .22, .6), z: .14 * hump(u, .25, .62), pitch: -.18 * hump(u, 0, .3) + .62 * hump(u, .3, .84), s: 1 - .12 * hump(u, .6, .85) }), .6],
    /* Knight: rears up, leaps high and stamps */
    [640, u => ({ p: soft(u, .28, .7), z: 1.05 * hump(u, .24, .7), pitch: -.75 * hump(u, 0, .45) + .5 * hump(u, .45, .8), s: 1 - .28 * hump(u, .7, .94) }), .7],
    /* Bishop: rises, then swoops in at a slant */
    [620, u => ({ p: rush(u, .24, .62), z: .62 * hump(u, 0, .66), roll: .55 * hump(u, .2, .75), pitch: -.22 * hump(u, 0, .3) + .62 * hump(u, .32, .82) }), .62],
    /* Rook: backs away and rams like a siege engine */
    [600, u => ({ d: -.26 * hump(u, 0, .56), p: rush(u, .3, .64), pitch: -.17 * hump(u, 0, .42) + .3 * hump(u, .5, .84), roll: .09 * shake(u, .64, 1, 3) }), .64],
    /* Queen: spins twice and cuts across */
    [660, u => ({ p: soft(u, .16, .6), l: .32 * hump(u, .1, .62), z: .36 * hump(u, .05, .66), yaw: 4 * PI * soft(u, 0, .96), pitch: .42 * hump(u, .2, .8) }), .6],
    /* King: lifts himself up and comes down like a hammer */
    [720, u => ({ p: soft(u, .1, .58), z: .8 * (u < .58 ? land(u, .06, .58) : 1 - rush(u, .58, .7)), pitch: -.2 * hump(u, .1, .6) + .2 * hump(u, .6, .9), s: 1 - .26 * hump(u, .7, .95), roll: .05 * shake(u, .7, 1, 2) }), .7],
    /* Artillery: rolls forward into the target */
    [580, u => ({ d: -.14 * hump(u, 0, .45), p: rush(u, .22, .64), pitch: .2 * hump(u, .5, .85), z: .02 * abs(sin(u * 30)) * hump(u, 0, .9) }), .64],
    /* Fleet: surges and rams bow first */
    [680, u => ({ p: rush(u, .05, .64), pitch: -.32 * hump(u, .1, .7) + .2 * hump(u, .64, 1), roll: .12 * shake(u, .64, 1, 2) }), .64],
    /* Barge: ploughs through and drops its ramp */
    [700, u => ({ d: -.1 * hump(u, 0, .35), p: rush(u, .12, .66), pitch: -.22 * hump(u, .15, .7) + .26 * hump(u, .62, .95), roll: .06 * sin(4 * PI * u) }), .66]
  ];

  /* shooting from where it stands. Only Artillery and Fleet do this in the game. */
  const RECOIL = u => ({ d: -.24 * (land(u, .24, .36) - soft(u, .42, 1)), pitch: -.2 * hump(u, .24, .62), z: .07 * hump(u, .24, .5), s: 1 - .1 * hump(u, 0, .26) });
  const FIRE = {
    7: [580, RECOIL, .28],
    8: [600, u => ({ d: -.1 * (land(u, .25, .38) - soft(u, .45, 1)), roll: .3 * shake(u, .25, 1, 1.5), pitch: -.13 * hump(u, .25, .7) }), .27]
  };

  const DIE = [
    /* Jet: flat spin, nose down, into the ground */
    [820, u => ({ z: .5 * hump(u, 0, .5) - .45 * soft(u, .45, 1), d: .7 * land(u, 0, 1), yaw: 13 * u, pitch: .95 * soft(u, .15, .8), k: 1 - .35 * u, o: 1 - soft(u, .7, 1) })],
    /* Pawn: knocked flat on his back */
    [640, u => ({ d: .3 * land(u, 0, .6), z: .12 * hump(u, 0, .35), pitch: 1.5 * topple(u, 0, .7), o: 1 - soft(u, .68, 1) })],
    /* Knight: rears one last time and falls on his side */
    [800, u => ({ pitch: -.55 * hump(u, 0, .5), roll: 1.5 * topple(u, .22, .8), d: .16 * land(u, 0, .6), z: .1 * hump(u, 0, .4), o: 1 - soft(u, .74, 1) })],
    /* Bishop: rises to heaven, turning, and is gone */
    [860, u => ({ z: 1.25 * soft(u, .08, 1), yaw: 5 * u * u, k: 1 - .42 * soft(u, .3, 1), roll: .12 * sin(2 * PI * u), o: 1 - soft(u, .3, .96) })],
    /* Rook: the walls shake, then come down */
    [760, u => ({ roll: .1 * sin(u * 52) * (1 - soft(u, .3, .8)), s: 1 - .92 * rush(u, .16, .74), k: 1 + .14 * soft(u, .3, .74), o: 1 - soft(u, .7, 1) })],
    /* Queen: whirls like a spinning top, wobbles, drops */
    [940, u => ({ yaw: 15 * land(u, 0, .85), pitch: .42 * sin(u * 17) * soft(u, .05, .5) * (1 - soft(u, .5, .62)) + 1.5 * topple(u, .5, .9), roll: .42 * cos(u * 17) * soft(u, .05, .5) * (1 - soft(u, .5, .62)), o: 1 - soft(u, .84, 1) })],
    /* King: sways, holds, then falls in the old way */
    [1150, u => ({ roll: .13 * sin(u * 15) * (1 - soft(u, .28, .5)), pitch: 1.52 * topple(u, .28, .8), o: 1 - soft(u, .86, 1) })],
    /* Artillery: the ammunition goes up */
    [760, u => ({ z: .85 * hump(u, 0, .72), d: .32 * land(u, 0, .8), roll: 4.4 * land(u, 0, .74), pitch: 1.6 * u, k: 1 - .2 * u, o: 1 - soft(u, .68, 1) })],
    /* Fleet: bow goes up and she slides under */
    [1050, u => ({ pitch: -1.05 * soft(u, .06, .7), z: -1.05 * rush(u, .2, 1), d: -.12 * u, roll: .16 * sin(u * 9) * (1 - u), o: 1 - soft(u, .9, 1) })],
    /* Barge: rolls over and sinks */
    [980, u => ({ roll: 1.25 * soft(u, .05, .72), z: -.8 * rush(u, .2, 1), o: 1 - soft(u, .88, 1) })]
  ];

  const REST = { p: 0, z: 0, d: 0, l: 0, pitch: 0, roll: 0, yaw: 0, s: 1, k: 1, o: 1 };
  const row = (t, act) => act === 'move' ? MOVE[t] : act === 'attack' ? ATTACK[t] : act === 'fire' ? (FIRE[t] || FIRE[7]) : DIE[t];
  return {
    /* how long the action takes, in milliseconds */
    ms: (t, act) => row(t, act)[0],
    /* milliseconds until the hit lands (attack and fire only, 0 for the rest) */
    hit: (t, act) => { const r = row(t, act); return r[2] ? Math.round(r[0] * r[2]) : 0; },
    pose: (t, act, u) => { const q = Object.assign({}, REST, row(t, act)[1](cl(u))); q.w = Math.min(1.22, 1 / Math.sqrt(q.s)); return q; }
  };
})();
