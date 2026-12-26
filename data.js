'use strict';
/* Campaign data. Maps: . land, ^ mountain, ~ sea, C city (land).
   Pieces: UPPER = you, lower = enemy. p n b r q k a(rtillery) f(leet). Row 0 is the enemy edge.

   Structure (see the 100-level plan): 14 confrontations of 7 levels, plus 2 finale levels = 100.
   Each confrontation follows one rhythm: recon, skirmish, pressure, objective, elite, gauntlet, boss.
   Phases 1 to 5 build confrontations 1 to 14 and the finale (levels 1 to 100).
   LEVELS holds only the playable levels, in order, so LEVELS[i].n === i + 1. */

const TOTAL_LEVELS = 100;
const RANKS = ['Recruit', 'Lieutenant', 'Captain', 'Colonel', 'General', 'Marshal', 'Superpower'];
const ROLES = ['recon', 'skirmish', 'pressure', 'objective', 'elite', 'gauntlet', 'boss'];

/* tier = the rule set that confrontation uses: 1 pawns, 2 rook and king, 3 knight, bishop and Armory, 4 queen, mountains and strikes */
const ACTS = [
  { n: 1, name: 'The Frontier', domain: 'land', theme: 'meadow', tier: 1, blurb: 'Pawns and territory.' },
  { n: 2, name: 'Border Cities', domain: 'land', theme: 'desert', tier: 2, blurb: 'Rook, King and income.' },
  { n: 3, name: 'The Armory', domain: 'land', theme: 'forest', tier: 3, blurb: 'Knight, Bishop and powers.' },
  { n: 4, name: 'Alpine Pass', domain: 'land', theme: 'alpine', tier: 4, blurb: 'Queen, mountains and strikes.' },
  { n: 5, name: 'Steppe Front', domain: 'land', theme: 'steppe', tier: 5, blurb: 'Artillery, regions, Blitz and Annex.' },
  { n: 6, name: 'Iron City', domain: 'land', theme: 'steppe', tier: 5, blurb: 'Walls, fog of war and a neutral militia.' },
  { n: 7, name: 'Coastal Landing', domain: 'sea', theme: 'world', tier: 5, blurb: 'Fleets, ports and landing barges.' },
  { n: 8, name: 'Archipelago', domain: 'sea', theme: 'world', tier: 5, blurb: 'Islands, sea lanes and naval supply.' },
  { n: 9, name: 'Frozen Strait', domain: 'sea', theme: 'alpine', tier: 5, blurb: 'Ice squares that crack and open.' },
  { n: 10, name: 'Skyfield', domain: 'air', theme: 'sky', tier: 5, blurb: 'Jets fly over terrain but cannot claim land.' },
  { n: 11, name: 'Storm Belt', domain: 'air', theme: 'sky', tier: 5, blurb: 'Cloud squares ground the jets.' },
  { n: 12, name: "Eagle's Nest", domain: 'air', theme: 'sky', tier: 5, blurb: 'Radar towers, anti-air and air supremacy.' },
  { n: 13, name: 'Three Crowns', domain: 'mixed', theme: 'world', tier: 5, blurb: 'Three players.' },
  { n: 14, name: 'Four Corners', domain: 'mixed', theme: 'world', tier: 5, blurb: 'Four players, or two against two.' }
];
ACTS.forEach(a => { a.from = (a.n - 1) * 7 + 1; a.to = a.n * 7; a.playable = a.n <= 14; });
ACTS.push({ n: 15, name: 'Joint Chiefs and Superpower', domain: 'mixed', theme: 'world', tier: 5, blurb: 'A war of two teams, then the final.', from: 99, to: 100, playable: true });

/* cost = coins. max = how many of it one player can buy in one game (no max = no limit, but never more than 3 in stock). */
const POWERS = {
  reinforce: { name: 'Reinforce', cost: 25, at: 17, icon: 'plus', short: 'Drop a Pawn', desc: 'Drop a new Pawn on any empty square you own.' },
  fortify:   { name: 'Fortify',   cost: 20, at: 18, icon: 'shield', short: 'Shield a piece', desc: 'Shield one of your pieces. It cannot be captured until the enemy turn ends.' },
  airstrike: { name: 'Airstrike', cost: 45, at: 25, icon: 'target', short: 'Destroy a piece', desc: 'Destroy any enemy piece except the King, anywhere on the board.' },
  mobilize:  { name: 'Evolve', cost: 40, at: 26, icon: 'up', short: 'Change a piece type', desc: 'Evolve one of your pieces other than the King into a different type: Pawn, Knight, Bishop, Rook or Queen. Base price 40 coins. The final price depends on the types.' },
  blitz:     { name: 'Blitz',     cost: 60, max: 2, at: 33, icon: 'bolt', short: 'Move twice', desc: 'Take two moves this turn. Your next move does not end the turn. Up to 2 in each game.' },
  annex:     { name: 'Annex',     cost: 60, at: 34, icon: 'flag', short: 'Flip an invader', desc: 'Convert an enemy piece (not King or Queen) that is on your land, or on a square beside it.' }
};
const POWER_ORDER = ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'];
/* A power is on sale in a level only if the level lists it. */
const powerOn = (k, L) => !!(L && L.powers && L.powers.indexOf(k) >= 0);

/* Difficulty dials. AI noise starts at AI_BASE for the confrontation and moves by AI_SLOT for the level's place in the rhythm.
   Lower noise means a sharper enemy. The rhythm makes difficulty rise, drop, then rise again inside each confrontation. */
const AI_BASE = [150, 110, 80, 55, 35, 20, 18, 16, 14, 13, 12, 11, 10, 9];
const AI_SLOT = [40, 20, 0, 10, -30, -20, -45];

function mk(n, o) {
  const act = Math.ceil(n / 7), slot = ((n - 1) % 7) + 1, A = ACTS[act - 1];
  const L = Object.assign({
    n, act, slot, role: ROLES[slot - 1], tier: A.tier, theme: A.theme, bo: slot === 7 ? 3 : 1,
    ownRows: 2, income: false, dbl: false, promo: null, maxRounds: 30, grant: 0, award: 40 + 3 * n, powers: []
  }, o);
  L.W = L.map[0].length; L.H = L.map.length;
  if (!L.ai) {
    if (AI_BASE[act - 1] === undefined) throw new Error('AI_BASE has no entry for act ' + act + '; add one before building its levels');
    const d = act === 1 ? (slot === 7 ? 2 : 1) : act === 2 ? (slot >= 5 ? 2 : 1) : 2;
    L.ai = { d, noise: Math.max(0, AI_BASE[act - 1] + AI_SLOT[slot - 1]) };
  }
  if (!L.bonus) L.bonus = { turns: Math.round(L.maxRounds * 0.55), loss: slot === 7 ? 3 : 2 };
  /* surviving is scored on the turn after the last one, so the turn star may never ask for less */
  if (L.survive) L.bonus.turns = Math.max(L.bonus.turns, L.survive + 1);
  if (!L.chips) L.chips = L.news.slice(0, 4).map(x => x.t);
  return L;
}

const LEVELS = [
  /* ===================== Confrontation 1: The Frontier (pawns, flag race) ===================== */
  mk(1, {
    name: 'Boot Camp', sub: 'The frontier drill',
    map: ['....', '....', '....', '....'],
    pcs: ['....', '...p', '.p..', 'PPPP'],
    ownRows: 1, flag: true, maxRounds: 25, ai: { d: 1, noise: 170 }, bonus: { turns: 10, loss: 1 },
    hype: ['FOUR PAWNS.', 'ONE BORDER.', 'HOLD THE LINE.'],
    brief: 'A rebel patrol has crossed the border. Four of your pawns hold the line. Learn how to move and capture.',
    goal: 'Plant your flag: get a pawn to the top row, or capture every enemy pawn.',
    goalShort: 'Reach the top row, or capture all enemy pawns.',
    news: [
      { k: 'p', t: 'Pawns', d: 'Pawns move one square forward and capture one square diagonally.' },
      { k: 'flag', t: 'Plant the flag', d: 'Get a pawn to the top row to win.' }
    ],
    steps: [
      { a: 'sq:3,2', title: 'Your army', t: 'The pawns at the bottom, in your colour, are your army. Tap the glowing pawn.', w: 'select', sel: [[3, 2]] },
      { a: 'sq:2,1', title: 'Move and capture', t: 'Green dots show where you can move. A red ring shows an enemy you can take. Pawns move forward and capture diagonally. Capture the red pawn.', w: 'move', mv: [[2, 1]] },
      { a: '#obj', title: 'How to win', t: 'Win by reaching the top row or capturing all enemy pawns.', w: 'next' }
    ]
  }),
  mk(2, {
    name: 'Open Ground', sub: 'Claim land, earn coins',
    map: ['....', '....', '....', '....', '....'],
    pcs: ['....', '.p..', '....', '....', 'PPP.'],
    ownRows: 1, flag: true, maxRounds: 25, bonus: { turns: 10, loss: 1 },
    hype: ['EVERY STEP COUNTS.', 'LAND PAYS COINS.', 'TAKE IT ALL.'],
    brief: 'One scout against three pawns. Win the ground, and watch your coins grow.',
    goal: 'Plant your flag on the top row, or capture the enemy scout.',
    goalShort: 'Reach the top row, or capture the scout.',
    news: [
      { k: 'claim', t: 'Territory', d: 'Every square you step on becomes yours.' },
      { k: 'coin', t: 'Coins', d: 'Land and captures earn coins. When you win, they add to your score.' }
    ],
    steps: [
      { a: 'sq:4,0', title: 'Claim ground', t: 'Tap the glowing pawn. Every square you step on becomes yours.', w: 'select', sel: [[4, 0]] },
      { a: 'sq:3,0', title: 'Step forward', t: 'Move forward. Watch the square change to your colour.', w: 'move', mv: [[3, 0]] },
      { a: '#pts', title: 'Coins', t: 'Land and captures earn coins. When you win, they add to your score.', w: 'next' }
    ]
  }),
  mk(3, {
    name: 'Pawn Storm', sub: 'Five against four',
    map: ['.....', '.....', '.....', '.....', '.....'],
    pcs: ['.....', 'p.pp.', '.p...', '.....', 'PPPPP'],
    ownRows: 1, flag: true, maxRounds: 30, bonus: { turns: 12, loss: 2 },
    hype: ['FIVE VS FOUR.', 'ADVANCE TOGETHER.', 'LEAVE NO PAWN BEHIND.'],
    brief: 'A wider front and a sharper enemy. Pawns that stand side by side protect each other, so advance together.',
    goal: 'Plant your flag on the top row, or capture every enemy pawn.', goalShort: 'Reach the top row, or capture all enemy pawns.',
    news: [{ k: 'p', t: 'Pawn chains', d: 'A pawn with a friend diagonally behind it is hard to capture for free.' }, { k: 'hint', t: 'Smarter enemy', d: 'The enemy goes for captures more often.' }],
    steps: [{ a: '#obj', title: 'Stay together', t: 'The enemy takes any free pawn. Keep pawns side by side so you can take back. Tap Hint for a safe move.', w: 'next' }]
  }),
  mk(4, {
    name: 'Hold the Line', sub: 'Survive eight turns',
    map: ['.....', '.....', '.....', '.....', '.....'],
    pcs: ['p.p.p', '.p.p.', '.....', '.....', 'PPPPP'],
    ownRows: 1, flag: true, survive: 8, maxRounds: 14, bonus: { turns: 12, loss: 2 },
    hype: ['FIVE ATTACKERS.', 'EIGHT TURNS.', 'NONE GET PAST.'],
    brief: 'The enemy pushes with everything. You do not have to win the fight. You only have to stop them for eight turns.',
    goal: 'Stop every enemy pawn from reaching the bottom row for 8 turns. Reaching the top row also wins.',
    goalShort: 'Survive 8 turns. Do not let a pawn reach the bottom row.',
    news: [{ k: 'shield', t: 'Survive', d: 'A new way to win: last 8 turns without losing the line.' }, { k: 'p', t: 'Trade smart', d: 'Capture pawns that come close. A pawn behind a friend is safe.' }],
    steps: [{ a: '#turnctr', title: 'The clock', t: 'The turn counter shows how long you must last. Hold the bottom row and take any pawn that comes close.', w: 'next' }]
  }),
  mk(5, {
    name: 'No Mistakes', sub: 'Five against four',
    map: ['.....', '.....', '.....', '.....', '.....', '.....'],
    pcs: ['..p..', 'p.p.p', '.....', '.....', 'PPPPP', '.....'],
    ownRows: 1, flag: true, maxRounds: 30, bonus: { turns: 14, loss: 2 }, ai: { d: 1, noise: 140 },
    hype: ['FIVE AGAINST FOUR.', 'A SHARPER FOE.', 'COUNT BEFORE YOU STEP.'],
    brief: 'You have one more pawn, but this enemy plays carefully. Do not give away pawns for free.',
    goal: 'Plant your flag on the top row, or capture every enemy pawn.', goalShort: 'Reach the top row, or capture all enemy pawns.',
    news: [{ k: 'hint', t: 'Sharper enemy', d: 'This enemy rarely gives pawns away. Use Hint when you are unsure.' }],
    steps: [{ a: '#obj', title: 'Careful now', t: 'Count attackers and defenders before you step forward. Tap Threats to see what the enemy can take.', w: 'next' }]
  }),
  mk(6, {
    name: 'Outnumbered', sub: 'Four against five',
    map: ['.....', '.....', '.....', '.....', '.....'],
    pcs: ['p.p.p', '.p.p.', '.....', '.....', 'PP.PP'],
    ownRows: 1, flag: true, maxRounds: 30, bonus: { turns: 14, loss: 2 }, ai: { d: 1, noise: 200 },
    hype: ['FEWER PAWNS.', 'MORE COURAGE.', 'MAKE EVERY MOVE COUNT.'],
    brief: 'You have one pawn fewer than the enemy. Make them come to you, and take back every time.',
    goal: 'Plant your flag on the top row, or capture every enemy pawn.', goalShort: 'Reach the top row, or capture all enemy pawns.',
    news: [{ k: 'p', t: 'Outnumbered', d: 'Wait behind your line. Let the enemy step into your captures.' }],
    steps: [{ a: '#obj', title: 'Let them come', t: 'You have fewer pawns. Do not run ahead. Keep your pawns side by side and take what comes close.', w: 'next' }]
  }),
  mk(7, {
    name: 'Frontier Captain', sub: 'Boss: they keep coming',
    map: ['......', '......', '......', '......', '......', '......'],
    pcs: ['..pp..', 'p....p', '......', '......', 'PPPPPP', '......'],
    ownRows: 1, flag: true, maxRounds: 32, waves: { every: 4, n: 1 }, ai: { d: 2, noise: 100 }, bonus: { turns: 16, loss: 3 },
    hype: ['THE CAPTAIN RIDES.', 'FRESH PAWNS EVERY FOUR TURNS.', 'END IT FAST.'],
    brief: 'The frontier captain calls up a new pawn every four turns. The longer you wait, the more they have.',
    goal: 'Plant your flag on the top row, or capture every enemy pawn.', goalShort: 'Reach the top row. Reinforcements arrive every 4 turns.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears on the top row every 4 turns.' }, { k: 'flag', t: 'Be quick', d: 'Win before the wave grows. Best of 3 games.' }],
    steps: [{ a: '#turnctr', title: 'Reinforcements', t: 'A new enemy pawn appears on the top row every 4 turns. Strike early.', w: 'next' }]
  }),

  /* ===================== Confrontation 2: Border Cities (Rook, King, income) ===================== */
  mk(8, {
    name: 'Rook Drill', sub: 'The straight-line piece',
    map: ['.....', '.....', '.....', '.....', '.....'],
    pcs: ['..k..', '.pp..', '.....', '..PP.', 'R.K..'],
    king: true, promo: 'r', maxRounds: 30,
    hype: ['THE ROOK ARRIVES.', 'STRAIGHT LINES.', 'NO LIMIT.'],
    brief: 'Your army has a Rook now. It moves in a straight line, as far as you like. Their King is exposed.',
    goal: 'Capture the enemy King. Lose yours and the war is over.', goalShort: 'Capture the enemy King. Protect yours.',
    news: [{ k: 'r', t: 'Rook', d: 'Moves in a straight line, as far as you like.' }, { k: 'k', t: 'King', d: 'Moves one square any way. Lose it and you lose the game.' }],
    steps: [
      { a: 'sq:4,0', title: 'The Rook', t: 'New piece: the Rook. It moves in a straight line, as far as you like. Tap your Rook.', w: 'select', sel: [[4, 0]] },
      { a: 'sq:1,0', title: 'Slide', t: 'Slide your Rook up the side of the board.', w: 'move', mv: [[1, 0]] },
      { a: 'sq:4,2', title: 'Your King', t: 'This is your King. If you lose it, you lose the game. Keep it safe.', w: 'next' }
    ]
  }),
  mk(9, {
    name: "King's Guard", sub: 'Protect your King',
    map: ['.....', '.....', '.....', '.....', '.....'],
    pcs: ['r.k..', '.pp..', '.....', '..PP.', '..K.R'],
    king: true, promo: 'r', maxRounds: 30,
    hype: ['THEIR ROOK HUNTS.', 'GUARD YOUR KING.', 'THEN STRIKE.'],
    brief: 'The enemy has a Rook too. An amber ! shows what they can capture. Keep your King out of its lines.',
    goal: 'Capture the enemy King. Protect yours.', goalShort: 'Capture the enemy King. Protect yours.',
    news: [{ k: 'k', t: 'King safety', d: 'A piece that stands in a Rook line can be taken. Watch for the amber !.' }],
    steps: [
      { a: 'sq:4,2', title: 'Protect your King', t: 'This is your King. If you lose it, you lose the game. An amber ! means a piece can be captured.', w: 'next' },
      { a: '#obj', title: 'Your goal', t: 'Capture the enemy King at the top. Stuck? Tap Hint.', w: 'next' }
    ]
  }),
  mk(10, {
    name: 'Border Skirmish', sub: 'Cities pay income',
    map: ['.....', '.....', 'C...C', '.....', '.....'],
    pcs: ['r.k..', '.pp..', '.....', '..PP.', '..K.R'],
    king: true, income: true, promo: 'r', maxRounds: 30,
    hype: ['TWO BORDER CITIES.', 'WHOEVER HOLDS THEM PAYS.', 'TAKE THE ROUTES.'],
    brief: 'Trade routes run through two border cities. Whoever holds them pays for the war.',
    goal: 'Capture the enemy King. Lose yours and the war is over.', goalShort: 'Capture the enemy King. Protect yours.',
    news: [{ k: 'city', t: 'Cities and income', d: 'Each city pays 2 coins every turn, plus a few for your land.' }, { k: 'claim', t: 'Land bar', d: 'The bar at the top shows who owns more land.' }],
    steps: [
      { a: 'sq:2,4', title: 'Take the city', t: 'Slide your Rook up to the city. Cities give you coins every turn.', w: 'next' },
      { a: '#pts', title: 'Earn coins', t: 'You get coins at the start of each turn: 2 for each city, plus a few for your land.', w: 'next' },
      { a: '#meter', title: 'Land bar', t: 'This bar shows who owns more land. Your colour is you. Red is the enemy.', w: 'next' }
    ]
  }),
  mk(11, {
    name: 'The Convoy', sub: 'Escort the Rook home',
    map: ['.....', '.....', '.....', '.....', '.....', '.....'],
    pcs: ['..r..', 'p.p.p', '.....', '.....', 'P.P.P', '..R..'],
    escort: 'r', maxRounds: 30, bonus: { turns: 14, loss: 2 },
    hype: ['ONE ROOK.', 'ONE ROAD.', 'GET IT HOME.'],
    brief: 'Your Rook carries the orders. Get it to the top row. If it falls, the mission fails.',
    goal: 'Get your Rook to the top row. Lose it and you lose.', goalShort: 'Get your Rook to the top row. Do not lose it.',
    news: [{ k: 'flag', t: 'Escort', d: 'Your Rook must reach the top row. Losing it ends the game.' }, { k: 'r', t: 'Use your pawns', d: 'If an enemy Pawn guards your road, take that Pawn first. Then the Rook can pass.' }],
    steps: [{ a: 'sq:5,2', title: 'The Rook', t: 'This Rook is the whole mission. It moves in a straight line, so find a row or column with no piece in the way. Your Pawns can take the pieces that guard it.', w: 'next' }]
  }),
  mk(12, {
    name: 'Desert Convoy', sub: 'Two rooks, two cities',
    map: ['......', '......', 'C....C', '......', '......'],
    pcs: ['r.k..r', 'ppp.p.', '......', 'PP.PP.', 'R..KR.'],
    king: true, income: true, promo: 'r', maxRounds: 30, bonus: { turns: 16, loss: 2 },
    hype: ['TWO ROOKS EACH.', 'TWO CITIES.', 'HUNT THE KING.'],
    brief: 'Two rooks and two cities each. Rooks that guard each other are hard to catch. Take the cities, then hunt the King.',
    goal: 'Capture the enemy King. Protect yours.', goalShort: 'Capture the enemy King. Protect yours.',
    news: [{ k: 'r', t: 'Rook pairs', d: 'Two rooks on the same row or column protect each other.' }, { k: 'city', t: 'Two cities', d: 'Hold both cities to double your income.' }],
    steps: [{ a: 'sq:2,0', title: 'Two cities', t: 'Grab both side cities. Cities pay you coins every turn.', w: 'next' }]
  }),
  mk(13, {
    name: 'Hold the Cities', sub: 'Own every city for five turns',
    map: ['......', '.C..C.', '......', '.C..C.', '......'],
    pcs: ['.rk.r.', '.pp.p.', '......', '.P.PP.', '.RK.R.'],
    king: true, income: true, promo: 'r', hold: 5, maxRounds: 30, bonus: { turns: 20, loss: 2 }, ai: { d: 2, noise: 50 },
    hype: ['FOUR CITIES.', 'HOLD THEM ALL.', 'FIVE TURNS TO WIN.'],
    brief: 'Four cities sit on the map. Own all four at the end of five turns in a row and the border is yours.',
    goal: 'Own every city for 5 turns in a row, or capture the enemy King.', goalShort: 'Own all 4 cities for 5 turns in a row.',
    news: [{ k: 'city', t: 'Hold', d: 'A new way to win: own every city for 5 turns in a row. The count resets if you lose one.' }],
    steps: [{ a: '#turnctr', title: 'Hold the cities', t: 'The counter beside the turn number shows how long you have held all four cities.', w: 'next' }]
  }),
  mk(14, {
    name: 'Border Warlord', sub: 'Boss: two rooks and reinforcements',
    map: ['.......', '.C...C.', '.......', '.......', '.C...C.', '.......'],
    pcs: ['r..k..r', 'p.ppp.p', '.......', '.......', 'P.PPP.P', 'R..K..R'],
    king: true, income: true, promo: 'r', maxRounds: 45, waves: { every: 5, n: 1 }, bonus: { turns: 28, loss: 3 },
    ai: { d: 2, noise: 75 },
    hype: ['THE WARLORD.', 'TWO ROOKS. FOUR CITIES.', 'END THE BORDER WAR.'],
    brief: 'The warlord holds the far cities and calls up a pawn every five turns. Take the cities and strike for the King.',
    goal: 'Capture the enemy King. Protect yours.', goalShort: 'Capture the enemy King. A new pawn arrives every 5 turns.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 5 turns.' }, { k: 'city', t: 'Four cities', d: 'Two cities on each side. Income decides a long fight.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Take the cities early so you out-earn the warlord.', w: 'next' }]
  }),

  /* ===================== Confrontation 3: The Armory (Knight, Bishop, powers) ===================== */
  mk(15, {
    name: 'Knight Drill', sub: 'The piece that jumps',
    map: ['.....', '.....', '.....', '.....', '.....'],
    pcs: ['..k..', '.p.p.', '.....', '..P..', 'N.K..'],
    king: true, income: true, promo: 'q', maxRounds: 30,
    hype: ['THE KNIGHT JUMPS.', 'NO WALL STOPS IT.', 'FORK THE KING.'],
    brief: 'A Knight joins your army. It jumps in an L shape and can hop over any piece.',
    goal: 'Capture the enemy King. Protect yours.', goalShort: 'Capture the enemy King. Protect yours.',
    news: [{ k: 'n', t: 'Knight', d: 'Jumps in an L shape. It can hop over any piece.' }],
    steps: [
      { a: 'sq:4,0', title: 'The Knight', t: 'New piece: the Knight. It jumps in an L shape and can hop over pieces. Tap your Knight.', w: 'select', sel: [[4, 0]] },
      { a: 'sq:2,1', title: 'Jump', t: 'Jump forward. From there the Knight attacks the enemy King and a pawn at once. That is a fork.', w: 'move', mv: [[2, 1]] }
    ]
  }),
  mk(16, {
    name: 'Bishop Drill', sub: 'The diagonal piece',
    map: ['.....', '.....', '.....', '.....', '.....'],
    pcs: ['..k..', '.....', '...p.', '..P..', 'B.K..'],
    king: true, income: true, promo: 'q', maxRounds: 30,
    hype: ['THE BISHOP SLIDES.', 'ONLY DIAGONALS.', 'ONE COLOUR, FOR LIFE.'],
    brief: 'A Bishop joins your army. It moves diagonally and never leaves its colour.',
    goal: 'Capture the enemy King. Protect yours.', goalShort: 'Capture the enemy King. Protect yours.',
    news: [{ k: 'b', t: 'Bishop', d: 'Moves diagonally and stays on one colour. Pieces in its way block it.' }],
    steps: [
      { a: 'sq:4,0', title: 'The Bishop', t: 'New piece: the Bishop. It moves diagonally and stays on one colour. Tap your Bishop.', w: 'select', sel: [[4, 0]] },
      { a: 'sq:2,2', title: 'Slide', t: 'Slide along the diagonal.', w: 'move', mv: [[2, 2]] },
      { a: 'sq:2,3', title: 'One colour', t: 'Your Bishop can never reach the pawn beside it. Use other pieces for squares of the other colour.', w: 'next' }
    ]
  }),
  mk(17, {
    name: 'The Armory', sub: 'Spend coins on powers',
    map: ['......', '......', '...C..', '..C...', '......', '......'],
    pcs: ['rbk.nr', '.p.ppp', '......', '......', 'PPP.P.', 'RN.KBR'],
    king: true, income: true, promo: 'q', maxRounds: 40, grant: 50, powers: ['reinforce'], bonus: { turns: 22, loss: 2 },
    hype: ['THE TREASURY IS OPEN.', 'REINFORCE.', 'BUY YOUR VICTORY.'],
    brief: 'The treasury is open. Your people will pay for Powers that bend the rules. The first one: Reinforce.',
    goal: 'Capture the enemy King. Spend coins in the Armory to gain an edge.', goalShort: 'Capture the enemy King. Use the Armory.',
    news: [{ k: 'armory', t: 'The Armory', d: 'Spend coins on powers. Reinforce adds a pawn on your land.' }, { k: 'coin', t: 'Coins', d: 'Each mission starts with its own coins. Coins and powers do not carry over.' }],
    steps: [
      { a: '#armory', title: 'The Armory', t: 'You have coins. Tap the Armory to see what you can buy.', w: 'armory-open' },
      { a: '#shop-reinforce', fb: '#armory', title: 'Buy Reinforce', t: 'Reinforce costs 25 coins. It places a new pawn on any empty square you own. Tap Buy.', w: 'buy:reinforce' },
      { a: '#shop-close', title: 'Back to the fight', t: 'Your power is ready when you need it. Close the Armory.', w: 'armory-close' },
      { a: '#pw-reinforce', pos: 'top', title: 'Use your power', t: 'Tap Reinforce, then tap a glowing square on your land. A power does not use up your move.', w: 'use:reinforce' }
    ]
  }),
  mk(18, {
    name: 'Fortify', sub: 'Shield a piece, hold the cities',
    map: ['......', '......', '...C..', '..C...', '......', '......'],
    pcs: ['r.k.nr', 'pppppp', '......', '......', 'PPPPPP', 'R.K.NR'],
    king: true, income: true, promo: 'q', hold: 5, maxRounds: 36, grant: 60, powers: ['reinforce', 'fortify'], bonus: { turns: 26, loss: 2 },
    hype: ['TWO CITIES.', 'FIVE TURNS.', 'SHIELD YOUR HOLD.'],
    brief: 'Own both cities for five turns in a row. Fortify shields one piece so the enemy cannot take it.',
    goal: 'Own both cities for 5 turns in a row, or capture the enemy King.', goalShort: 'Own both cities for 5 turns in a row.',
    news: [{ k: 'shield', t: 'Fortify', d: 'Costs 20 coins. One piece cannot be captured until the enemy turn ends.' }, { k: 'city', t: 'Hold', d: 'Own every city for 5 turns in a row.' }],
    steps: [{ a: '#armory', title: 'Fortify', t: 'Fortify costs 20 coins and protects one piece for a turn. Shield the piece that holds a city.', w: 'next' }]
  }),
  mk(19, {
    name: 'Forest Ambush', sub: 'Twin knights',
    map: ['......', '......', '..C...', '...C..', '......', '......'],
    pcs: ['rnbknr', 'pppppp', '......', '......', 'PPPPPP', 'RNBKNR'],
    king: true, income: true, promo: 'q', maxRounds: 40, grant: 60, powers: ['reinforce', 'fortify'], bonus: { turns: 24, loss: 2 },
    hype: ['TWIN KNIGHTS.', 'FULL PAWN LINE.', 'MIND THE FORKS.'],
    brief: 'A full line of pawns and two knights each. Knights can fork two pieces at once. Keep the King guarded.',
    goal: 'Capture the enemy King. Use the Armory to swing the fight.', goalShort: 'Capture the enemy King. Use powers.',
    news: [{ k: 'n', t: 'Knight forks', d: 'A knight that attacks two pieces wins one of them.' }, { k: 'shield', t: 'Fortify the King', d: 'A shielded piece cannot be captured this turn.' }],
    steps: [{ a: '#armory', title: 'Spend coins', t: 'You have coins. Buy Fortify or Reinforce before the fight gets tough.', w: 'next' }]
  }),
  mk(20, {
    name: 'Siege Lines', sub: 'Three pieces down',
    map: ['......', '......', '..C...', '...C..', '......', '......'],
    pcs: ['rnbknr', 'pppppp', '......', '......', '.PPPP.', 'R.BKNR'],
    king: true, income: true, promo: 'q', maxRounds: 40, grant: 100, powers: ['reinforce', 'fortify'], bonus: { turns: 26, loss: 3 },
    hype: ['THREE DOWN.', 'COINS IN HAND.', 'BUY BACK THE ODDS.'],
    brief: 'You start with fewer pieces. In return, you start with more coins. Spend them well.',
    goal: 'Capture the enemy King. Spend coins to even the odds.', goalShort: 'Capture the enemy King. Spend your 100 coins.',
    news: [{ k: 'coin', t: 'Handicap', d: 'You have fewer pieces and 100 coins. Reinforce adds pawns to your line.' }],
    steps: [{ a: '#armory', title: 'Even the odds', t: 'You start with 100 coins. Reinforce adds pawns. Fortify shields your King.', w: 'next' }]
  }),
  mk(21, {
    name: 'Forest Warden', sub: 'Boss: a fresh pawn every four turns',
    map: ['.......', '..C.C..', '.......', '.......', '..C.C..', '.......'],
    pcs: ['rnbkbnr', 'p.ppp.p', '.......', '.......', 'P.PPP.P', 'RNBKBNR'],
    king: true, income: true, promo: 'q', maxRounds: 50, grant: 100, powers: ['reinforce', 'fortify'], waves: { every: 5, n: 1 },
    ai: { d: 2, noise: 70 }, bonus: { turns: 34, loss: 3 },
    hype: ['THE WARDEN.', 'FOUR CITIES.', 'A PAWN EVERY FIVE TURNS.'],
    brief: 'The forest warden has a full army, four cities and a new pawn every five turns. Use every tool you have learned.',
    goal: 'Capture the enemy King. Protect yours.', goalShort: 'Capture the enemy King. A new pawn arrives every 5 turns.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 5 turns.' }, { k: 'armory', t: 'Full kit', d: 'Reinforce and Fortify are both on sale. Best of 3 games.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Take the cities for income, and keep Fortify ready for your King.', w: 'next' }]
  }),

  /* ===================== Confrontation 4: Alpine Pass (Queen, mountains, strikes) ===================== */
  mk(22, {
    name: 'The Queen', sub: 'Your strongest piece',
    map: ['.....', '.....', '.....', '.....', '.....'],
    pcs: ['..k..', '.pp..', '.....', '..P..', 'Q.K..'],
    king: true, income: true, promo: 'q', maxRounds: 30, grant: 60, powers: ['reinforce', 'fortify'],
    hype: ['THE QUEEN RIDES.', 'ROOK AND BISHOP IN ONE.', 'KEEP HER SAFE.'],
    brief: 'The Queen moves like a Rook and a Bishop together. She is your strongest piece. Do not lose her cheaply.',
    goal: 'Capture the enemy King. Protect yours.', goalShort: 'Capture the enemy King. Protect yours.',
    news: [{ k: 'q', t: 'Queen', d: 'Moves like a Rook and a Bishop together. Your strongest piece.' }],
    steps: [
      { a: 'sq:4,0', title: 'The Queen', t: 'New piece: the Queen. She moves like a Rook and a Bishop together. Tap your Queen.', w: 'select', sel: [[4, 0]] },
      { a: 'sq:1,0', title: 'Slide', t: 'Slide up the side. She also goes diagonally.', w: 'move', mv: [[1, 0]] }
    ]
  }),
  mk(23, {
    name: 'Mountains', sub: 'Walls that only Knights cross',
    map: ['......', '.^..^.', '......', '......', '.^..^.', '......'],
    pcs: ['r.kq.r', 'p.pp.p', '......', '......', 'P.PP.P', 'R.KQ.R'],
    king: true, income: true, promo: 'q', maxRounds: 36, grant: 60, powers: ['reinforce', 'fortify'], bonus: { turns: 22, loss: 2 },
    hype: ['FOUR PEAKS.', 'NOTHING PASSES.', 'EXCEPT KNIGHTS.'],
    brief: 'Four mountains split the field. Every piece is blocked by them, except Knights, which jump.',
    goal: 'Capture the enemy King. Protect yours.', goalShort: 'Capture the enemy King. Protect yours.',
    news: [{ k: 'mount', t: 'Mountains', d: 'Block every piece except Knights. You cannot claim them.' }],
    steps: [{ a: 'sq:1,1', title: 'Mountains', t: 'Mountains block every piece except Knights. You cannot claim them. Plan your lines around them.', w: 'next' }]
  }),
  mk(24, {
    name: 'Domination', sub: 'Hold 60% of the land',
    map: ['......', '..C...', '......', '......', '...C..', '......'],
    pcs: ['rn.k.r', 'pppppp', '......', '......', 'PPPPPP', 'RN.K.R'],
    king: true, dom: 0.6, income: true, promo: 'q', maxRounds: 40, grant: 60, powers: ['reinforce', 'fortify'], bonus: { turns: 26, loss: 2 },
    hype: ['LAND IS POWER.', 'SIXTY PERCENT.', 'COVER THE MAP.'],
    brief: 'A second way to win: hold 60% of all the land. The tick on the bar is the finish line.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'dom', t: 'Domination', d: 'A second way to win: hold 60% of the land.' }],
    steps: [{ a: '#meter', title: 'Second way to win', t: 'Hold 60% of the land. The tick on the bar is the finish line. Every square you step on counts.', w: 'next' }]
  }),
  mk(25, {
    name: 'Siege of the Pass', sub: 'Survive, with Airstrike',
    map: ['.......', '.......', '.^...^.', '...C...', '.^...^.', '.......', '.......'],
    pcs: ['r.bkb.r', 'pnqppnp', '.......', '.......', '.......', '.PPPQP.', 'R.BKB.R'],
    king: true, income: true, promo: 'q', survive: 10, maxRounds: 16, grant: 100, powers: ['reinforce', 'fortify', 'airstrike'], bonus: { turns: 14, loss: 3 },
    hype: ['THEY OUTNUMBER YOU.', 'TEN TURNS.', 'CALL IN THE STRIKE.'],
    brief: 'The enemy brings a full army to the pass. Survive ten turns with your King alive. Airstrike destroys any piece except a King.',
    goal: 'Keep your King alive for 10 turns, or capture the enemy King.', goalShort: 'Survive 10 turns with your King alive.',
    news: [{ k: 'target', t: 'Airstrike', d: 'Costs 45 coins. Destroys any enemy piece except the King, anywhere on the board.' }, { k: 'shield', t: 'Survive', d: 'Last 10 turns with your King alive.' }],
    steps: [{ a: '#armory', title: 'Airstrike', t: 'Airstrike (45 coins) destroys any enemy piece except the King. Use it on the piece that threatens your King.', w: 'next' }]
  }),
  mk(26, {
    name: 'Glacier Run', sub: 'Evolve and the cold front',
    map: ['.......', '.......', '^..C..^', 'C.^.^.C', '^..C..^', '.......', '.......'],
    pcs: ['r.bkb.r', 'pnqppnp', '.......', '.......', '.......', 'PNPPQNP', 'R.BKB.R'],
    king: true, dom: 0.6, income: true, promo: 'q', maxRounds: 50, enemyPowers: true, ewallet: 30, grant: 80,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize'], bonus: { turns: 30, loss: 3 },
    hype: ['EVOLVE.', 'CHANGE YOUR PIECE TYPES.', 'THE ENEMY HAS COINS TOO.'],
    brief: 'Mountains in new places and a richer enemy. Evolve changes one of your pieces other than the King into a different type: Pawn, Knight, Bishop, Rook or Queen. The enemy can buy powers now.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'up', t: 'Evolve', d: POWERS.mobilize.desc }, { k: 'target', t: 'Enemy treasury', d: 'The enemy starts with 30 coins and will spend them on strikes.' }],
    steps: [{ a: '#pts', title: 'Smarter enemy', t: 'The enemy earns coins and buys powers too. Watch out for airstrikes.', w: 'next' }]
  }),
  mk(27, {
    name: 'Mountain Pass', sub: 'Your Queen is missing',
    map: ['.......', '.......', '.^.C.^.', 'C.^.^.C', '.^.C.^.', '.......', '.......'],
    pcs: ['r.bkb.r', 'pnpqpnp', '.......', '.......', '.......', 'PNP.PNP', 'R.BKB.R'],
    king: true, dom: 0.6, income: true, promo: 'q', maxRounds: 50, enemyPowers: true, ewallet: 35, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize'], bonus: { turns: 34, loss: 4 },
    hype: ['NO QUEEN.', 'A FAT ENEMY TREASURY.', 'BUILD ONE.'],
    brief: 'You start without a Queen. Evolve changes a piece other than your King into a different type: Pawn, Knight, Bishop, Rook or Queen. The enemy holds a deep treasury.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'q', t: 'Handicap', d: 'No Queen at the start. Evolve and promotion can bring one back.' }, { k: 'up', t: 'Evolve', d: POWERS.mobilize.desc }, { k: 'coin', t: 'Coins', d: 'You start with 140 coins.' }],
    steps: [{ a: '#armory', title: 'Rebuild', t: 'Use Evolve to give any piece except the King a new type. Choose Pawn, Knight, Bishop, Rook or Queen. A Rook can become a Queen for 80 coins.', w: 'next' }]
  }),
  mk(28, {
    name: 'Mountain King', sub: 'Boss: the last peak',
    map: ['.......', '.C...C.', '^.....^', '..^C^..', '^.....^', '.C...C.', '.......'],
    pcs: ['r.bkb.r', 'pnqppnp', '.......', '.......', '.......', 'PNPPQNP', 'R.BKB.R'],
    king: true, dom: 0.6, income: true, promo: 'q', maxRounds: 60, enemyPowers: true, ewallet: 50, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize'], waves: { every: 6, n: 1 }, ai: { d: 2, noise: 30 }, bonus: { turns: 40, loss: 4 },
    hype: ['THE MOUNTAIN KING.', 'EVERY TOOL YOU HAVE.', 'WIN THE PASS.'],
    brief: 'The mountain king has a full army, five cities to fight over, a deep treasury and fresh pawns every six turns. Win the pass.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 6 turns.' }, { k: 'target', t: 'The last test', d: 'Everything you have learned so far. Best of 3 games.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Take the cities, watch for airstrikes, and keep Fortify for your King.', w: 'next' }]
  }),
  /* ===================== Confrontation 5: Steppe Front (artillery, regions, Blitz, Annex) ===================== */
  mk(29, {
    name: 'Artillery Drill', sub: 'Shoot from two squares away',
    map: ['......', '......', '......', '......', '......', '......'],
    pcs: ['..ka..', '.pppp.', '......', '......', '.PPPP.', '..KA..'],
    king: true, maxRounds: 30, ownRows: 2, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize'], grant: 50,
    hype: ['ARTILLERY.', 'IT SHOOTS OVER ANYTHING.', 'IT NEVER MOVES TO FIRE.'],
    brief: 'The steppe belongs to the guns. Artillery fires on a piece exactly two squares away, in any direction, and stays where it is.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the King.',
    news: [{ k: 'a', t: 'Artillery', d: 'Fires at a piece exactly two squares away. Walls and pieces in between do not matter. It does not move to fire.' }],
    steps: [
      { a: 'sq:5,3', title: 'Your Artillery', t: 'Artillery steps one square like a King. To attack, it fires at a piece exactly two squares away and stays put.', w: 'next' },
      { a: 'sq:0,3', title: 'Their gun', t: 'The enemy has one too. Keep your pieces more than two squares from it, or take it out first.', w: 'next' }
    ]
  }),
  mk(30, {
    name: 'Gun Line', sub: 'Two guns each',
    map: ['.......', '.......', '.......', '...C...', '.......', '.......', '.......'],
    pcs: ['.ark.a.', '.pp.pp.', '.......', '.......', '.......', '.PP.PP.', '.ARK.A.'],
    king: true, dom: 0.6, income: true, promo: 'r', maxRounds: 36, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize'], grant: 50,
    hype: ['TWO GUNS EACH.', 'KEEP THEM APART.', 'PAWNS SCREEN THE LINE.'],
    brief: 'Each side has two guns behind a screen of pawns. A pawn in range of a gun is a pawn that is about to die.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'a', t: 'Gun lines', d: 'Two Artillery each. Count the squares before you step forward.' }],
    steps: [{ a: 'sq:6,1', title: 'Your guns', t: 'Guns are fragile up close. A Pawn can capture a gun on a diagonal. Keep a screen in front of them.', w: 'next' }]
  }),
  mk(31, {
    name: 'The Regions', sub: 'Hold ground for bonus coins',
    map: ['........', '........', '........', '..C..C..', '..C..C..', '........', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 50, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize'], grant: 60,
    regions: [{ name: 'Northmark', bonus: 2, rect: [0, 0, 2, 7] }, { name: 'Heartland', bonus: 4, rect: [3, 0, 4, 7] }, { name: 'Southreach', bonus: 2, rect: [5, 0, 7, 7] }],
    hype: ['THREE REGIONS.', 'OWN 80% OF ONE.', 'EARN EVERY TURN.'],
    brief: 'The board is cut into three regions. Own 80 percent of a region and it pays coins every turn. The Heartland pays the most.',
    goal: 'Capture the enemy King, or hold 60% of the land. Hold regions for bonus coins.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'regions', t: 'Regions', d: 'Hold 80% of a region to earn bonus coins every turn.' }, { k: 'pawn', t: 'Double step', d: 'Pawns may move two squares from their first row.' }],
    steps: [{ a: '#regions', title: 'Regions', t: 'Own 80% of a region to earn bonus coins every turn. Tap a region chip to see it on the board.', w: 'next' }]
  }),
  mk(32, {
    name: 'Steppe Siege', sub: 'Hold both cities',
    map: ['........', '........', '........', '...C....', '....C...', '........', '........', '........'],
    pcs: ['r.bqkb.r', 'pppppppp', '.a....a.', '........', '........', '.A....A.', 'PPPPPPPP', 'R.BQKB.R'],
    king: true, income: true, dbl: true, promo: 'q', maxRounds: 40, hold: 6, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize'], grant: 60,
    hype: ['TWO CITIES.', 'SIX TURNS.', 'THE GUNS COVER THEM.'],
    brief: 'Two cities sit in the middle of the steppe, covered by guns on both sides. Own both of them for six turns in a row.',
    goal: 'Own both cities for 6 turns in a row, or capture the enemy King.', goalShort: 'Own both cities for 6 turns in a row.',
    news: [{ k: 'city', t: 'Hold', d: 'Own every city for 6 turns in a row.' }],
    steps: [{ a: '#turnctr', title: 'Hold counter', t: 'The turn box counts your streak. If the enemy takes a city, the count goes back to zero.', w: 'next' }]
  }),
  mk(33, {
    name: 'Blitz', sub: 'Two moves in one turn',
    map: ['........', '........', '........', '.C^..^C.', '.C^..^C.', '........', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '.a....a.', '........', '........', '.A....A.', 'PPPPPPPP', 'RNBQKBNR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, enemyPowers: true, ewallet: 30, grant: 100,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz'],
    regions: [{ name: 'Northmark', bonus: 2, rect: [0, 0, 2, 7] }, { name: 'Heartland', bonus: 4, rect: [3, 0, 4, 7] }, { name: 'Southreach', bonus: 2, rect: [5, 0, 7, 7] }],
    hype: ['BLITZ.', 'TWO MOVES. ONE TURN.', 'STRIKE BEFORE THEY REACT.'],
    brief: 'Mountains wall the centre and the cities sit on the flanks. Blitz gives you two moves in one turn. Use it to reach a city before the enemy does.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'bolt', t: 'Blitz', d: 'Costs 60 coins. Your next move does not end your turn, so you move twice. Up to 2 in each game.' }, { k: 'mount', t: 'Central wall', d: 'Only the middle gap and the edges are open.' }],
    steps: [{ a: '#armory', title: 'Blitz', t: 'Buy Blitz in the Armory, then use it from the power bar. Make one move, then a second one.', w: 'next' }]
  }),
  mk(34, {
    name: 'The Invaders', sub: 'Annex flips a piece',
    map: ['........', '.C....C.', '........', '..^..^..', '..^..^..', '........', '.C....C.', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '.a....a.', '........', '........', '.A....A.', 'PPPPPPPP', 'RNBQKB.R'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, enemyPowers: true, ewallet: 40, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'],
    hype: ['ANNEX.', 'TURN THEIR PIECE.', 'ONE KNIGHT SHORT.'],
    brief: 'You start one Knight short. Annex flips an enemy piece on your land, or beside it, to your side. Let them come close, then turn them.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'flag', t: 'Annex', d: 'Costs 60 coins. Flip an enemy piece on your land or beside it. Not a King or Queen.' }, { k: 'coin', t: 'Coins', d: 'You start with 140 coins.' }],
    steps: [{ a: '#armory', title: 'Annex', t: 'Annex works on a piece that is on your land, or on a square beside it. Wait for one to come close, then flip it.', w: 'next' }]
  }),
  mk(35, {
    name: 'Continental War', sub: 'Boss: the whole steppe',
    map: ['........', '........', '........', '..C..C..', '..C..C..', '........', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '.a....a.', '........', '........', '.A....A.', 'PPPPPPPP', 'RNBQKBNR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 60, enemyPowers: true, ewallet: 45, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], waves: { every: 6, n: 1 },
    regions: [{ name: 'Northmark', bonus: 2, rect: [0, 0, 2, 7] }, { name: 'Heartland', bonus: 4, rect: [3, 0, 4, 7] }, { name: 'Southreach', bonus: 2, rect: [5, 0, 7, 7] }],
    hype: ['THE CONTINENTAL WAR.', 'GUNS. REGIONS. EVERY POWER.', 'WIN THE STEPPE.'],
    brief: 'A full continental war. Three regions, four heartland cities, a full army each and a deep enemy treasury. A new enemy pawn arrives every six turns.',
    goal: 'Capture the enemy King, or hold 60% of the land. Hold regions for bonus coins.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 6 turns.' }, { k: 'target', t: 'Boss fight', d: 'Best of 3 games. Every power is on sale.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Hold the Heartland for coins, use Blitz to take a city, and Annex any invader.', w: 'next' }]
  }),
  /* ===================== Confrontation 6: Iron City (walls, fog of war, neutral militia) ===================== */
  mk(36, {
    name: 'The Walls', sub: 'Walls stop everything but guns and Knights',
    map: ['.......', '.......', '..#.#..', '.......', '..#.#..', '.......', '.......'],
    pcs: ['r.bkb.r', 'ppppppp', '.......', '.......', '.......', 'PPPPPPP', 'R.BKB.R'],
    king: true, dom: 0.6, income: true, promo: 'q', maxRounds: 36, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 60,
    hype: ['WALLS.', 'GUNS AND KNIGHTS GO OVER.', 'EVERYTHING ELSE GOES AROUND.'],
    brief: 'The old city is full of walls. They block every piece except Knights, and Artillery fires over them.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'mount', t: 'Walls', d: 'A wall blocks every piece except a Knight. You cannot claim it. Artillery fires over it.' }],
    steps: [{ a: 'sq:2,2', title: 'A wall', t: 'Walls cannot be crossed or claimed. Plan your road around them.', w: 'next' }]
  }),
  mk(37, {
    name: 'Wall Breakers', sub: 'Two gates in the wall',
    map: ['........', '........', '........', '##.##.##', '........', '........', '........', '........'],
    pcs: ['r.bqkb.r', 'pppppppp', '.a....a.', '........', '........', '.A....A.', 'PPPPPPPP', 'R.BQKB.R'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 50, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 60,
    hype: ['A WALL ACROSS THE BOARD.', 'TWO GATES.', 'GUNS OVER THE TOP.'],
    brief: 'A long wall splits the city with two narrow gates. Whoever holds a gate controls the road. Artillery can shoot over the rest.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'a', t: 'Guns over walls', d: 'Artillery ignores walls when it fires.' }],
    steps: [{ a: 'sq:3,2', title: 'The gate', t: 'This gap is one of two gates. A single piece standing in it can block the whole road.', w: 'next' }]
  }),
  mk(38, {
    name: 'Fog Drill', sub: 'You see only two squares',
    map: ['.......', '.......', '.......', '...C...', '.......', '.......', '.......'],
    pcs: ['r.bkb.r', 'ppppppp', '.......', '.......', '.......', 'PPPPPPP', 'R.BKB.R'],
    king: true, dom: 0.6, income: true, promo: 'q', maxRounds: 36, fog: 2, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 60,
    hype: ['FOG OF WAR.', 'TWO SQUARES OF SIGHT.', 'THE ENEMY SEES YOU.'],
    brief: 'Thick fog covers the board. You see an enemy piece only when one of your pieces is within two squares of it. The enemy sees all of yours.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'eye', t: 'Fog of war', d: 'Enemy pieces more than 2 squares from any of your pieces are hidden.' }],
    steps: [{ a: '#obj', title: 'Fog', t: 'Hidden pieces still count. Move a piece forward to scout, and keep your pieces together so they cover each other.', w: 'next' }]
  }),
  mk(39, {
    name: 'Militia Town', sub: 'Neutral pawns hold the cities',
    map: ['........', '........', '........', '...C....', '....C...', '........', '........', '........'],
    pcs: ['r.bqkb.r', 'pppppppp', '........', '...m....', '....m...', '........', 'PPPPPPPP', 'R.BQKB.R'],
    king: true, income: true, dbl: true, promo: 'q', maxRounds: 45, hold: 6, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 60,
    hype: ['THE MILITIA.', 'NEUTRAL PAWNS.', 'THEY HOLD THE CITIES.'],
    brief: 'Local militia hold both cities. They never move, and they fight for no one. Either side can take them. Take both cities and hold them for six turns.',
    goal: 'Own both cities for 6 turns in a row, or capture the enemy King.', goalShort: 'Own both cities for 6 turns in a row.',
    news: [{ k: 'pawn', t: 'Neutral militia', d: 'Grey pawns. They never move or capture. Either side can capture them.' }],
    steps: [{ a: 'sq:3,3', title: 'Militia', t: 'The grey pawn belongs to nobody. Capture it to take the city. The enemy will try the same.', w: 'next' }]
  }),
  mk(40, {
    name: 'Fog and Walls', sub: 'Blind corners',
    map: ['........', '........', '..#..#..', '........', '........', '..#..#..', '........', '........'],
    pcs: ['r.bqkb.r', 'pppppppp', '.a....a.', '........', '........', '.A....A.', 'PPPPPPPP', 'R.BQKB.R'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, fog: 2, enemyPowers: true, ewallet: 30, grant: 100,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'],
    hype: ['WALLS AND FOG.', 'YOU CANNOT SEE AROUND CORNERS.', 'THE GUNS CAN.'],
    brief: 'Walls break up the board and fog hides the enemy. Artillery fires over walls, but you can only shoot what you can see.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'eye', t: 'Fog and walls', d: 'Fog hides the enemy. Walls block the road. Scout before you shoot.' }, { k: 'target', t: 'Enemy treasury', d: 'The enemy starts with 30 coins and will spend them.' }],
    steps: [{ a: '#pts', title: 'Watch your coins', t: 'The enemy buys powers too. An Airstrike can come from out of the fog.', w: 'next' }]
  }),
  mk(41, {
    name: 'Street Fight', sub: 'Outnumbered in the old town',
    map: ['........', '........', '.#....#.', '..C..C..', '..C..C..', '.#....#.', '........', '........'],
    pcs: ['r.bqkb.r', 'pppppppp', '........', '..m..m..', '..m..m..', '........', 'PPPPPPPP', 'R.BQKB..'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, fog: 2, enemyPowers: true, ewallet: 40, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'],
    hype: ['OUTNUMBERED.', 'FOUR MILITIA.', 'FOUR CITIES.'],
    brief: 'You start a Rook down, with four militia between you and the cities. Win the streets with Blitz and Annex.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'coin', t: 'Coins', d: 'You start with 140 coins. Spend them well.' }, { k: 'pawn', t: 'Four militia', d: 'One on each city. Capture them to take the land.' }],
    steps: [{ a: '#armory', title: 'Spend early', t: 'You start behind on pieces and ahead on coins. Blitz lets you take a city and be back before the enemy replies.', w: 'next' }]
  }),
  mk(42, {
    name: 'Iron City', sub: 'Boss: the whole city',
    map: ['........', '.C....C.', '..#..#..', '...C....', '....C...', '..#..#..', '.C....C.', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '.a....a.', '...m....', '....m...', '.A....A.', 'PPPPPPPP', 'RNBQKBNR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 60, fog: 2, enemyPowers: true, ewallet: 50, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], waves: { every: 7, n: 1 },
    hype: ['THE IRON CITY.', 'WALLS. FOG. MILITIA.', 'WIN THE CITY.'],
    brief: 'Everything at once: walls, fog, neutral militia, six cities, a deep enemy treasury and a new enemy pawn every seven turns.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 7 turns.' }, { k: 'target', t: 'The last test', d: 'Everything from the land campaign. Best of 3 games.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Scout in the fog, take the militia cities, and keep Blitz and Annex for the right moment.', w: 'next' }]
  }),
  /* ===================== Confrontation 7: Coastal Landing (fleets, ports, landing barges) ===================== */
  mk(43, {
    name: 'Fleet Drill', sub: 'Ships sail on sea and shoot two squares',
    map: ['......', '......', '~~~~~~', '~~~~~~', '......', '......'],
    pcs: ['...k..', 'pp..pp', '.....f', 'F.....', 'PP..PP', '...K..'],
    king: true, maxRounds: 30, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 60,
    hype: ['FLEETS.', 'SAIL. THEN SHOOT.', 'THE SEA IS A ROAD.'],
    brief: 'A strait splits the board. Pawns cannot cross it, but your Fleet can sail it. A Fleet slides along the sea in straight lines and shoots any piece one or two squares away.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the King.',
    news: [{ k: 'f', t: 'Fleet', d: 'Slides over sea in straight lines. Shoots a piece 1 or 2 squares away, even on land. It stays where it is when it shoots.' }, { k: 'sea', t: 'Sea', d: 'Land pieces cannot enter the sea. A Knight can jump over one square of it.' }],
    steps: [
      { a: 'sq:3,0', title: 'Your Fleet', t: 'Tap your Fleet. Green dots show where it can sail. It can only move on sea.', w: 'select', sel: [[3, 0]] },
      { a: 'sq:0,3', title: 'The enemy King', t: 'A Fleet shoots a piece up to two squares away in any of 8 directions. Sail close to the enemy King, then fire.', w: 'next' }
    ]
  }),
  mk(44, {
    name: 'Shore Battery', sub: 'Guns cover the channel',
    map: ['.......', '.......', '.......', '~~~~~~~', '.......', '.......', '.......'],
    pcs: ['..nkn..', '.a.p.a.', 'p.....p', 'F.....f', 'P.....P', '.A.P.A.', '..NKN..'],
    king: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 60,
    hype: ['THE CHANNEL.', 'GUNS COVER EVERY SECOND SQUARE.', 'KNIGHTS JUMP IT.'],
    brief: 'A narrow channel with guns on both shores. A gun hits any piece exactly two squares away, so some squares of the channel are deadly. Knights jump the channel. Fleets sail it.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the King.',
    news: [{ k: 'a', t: 'Shore guns', d: 'A gun fires at a piece exactly two squares away, over anything. Count before you sail.' }, { k: 'n', t: 'Knights cross', d: 'A Knight jumps over a one-square channel.' }],
    steps: [{ a: 'sq:3,0', title: 'Count the squares', t: 'The gun at the top left covers the channel squares two steps from it. Stay out of those squares, or take the gun out first.', w: 'next' }]
  }),
  mk(45, {
    name: 'First Port', sub: 'Dock a ship, earn coins',
    map: ['.......', '.......', '...P...', '~~~~~~~', '...P...', '.......', '.......'],
    pcs: ['.rnknr.', 'ppp.ppp', '.......', 'F.....f', '.......', 'PPP.PPP', '.RNKNR.'],
    king: true, dom: 0.6, income: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 60,
    hype: ['PORTS.', 'DOCK AND CLAIM.', 'PORTS PAY EVERY TURN.'],
    brief: 'Each shore has a port. A Fleet can sail into a port to dock, and it claims the square. Every port you own pays 2 coins a turn.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'port', t: 'Ports', d: 'A Fleet or Barge can end its sail in an empty port. Land pieces can walk in. Each port you own pays 2 coins a turn.' }],
    steps: [{ a: 'sq:4,3', title: 'A port', t: 'This anchor square is a port. Sail a Fleet along the channel to the square next to a port, then into it.', w: 'next' }]
  }),
  mk(46, {
    name: 'Landing Craft', sub: 'Barges carry the attack ashore',
    map: ['.......', '.......', '.......', '~~~~~~~', '~~~~~~~', '.......', '.......', '.......'],
    pcs: ['..nkn..', '.p.p.p.', '.......', '......f', 'F.G.G..', '.P.P.P.', '.......', '...K...'],
    king: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 60,
    hype: ['LANDING CRAFT.', 'SAIL. LAND. STRIKE.', 'THE CHANNEL IS TOO WIDE TO WALK.'],
    brief: 'The channel is two squares wide, so nothing can jump it. Barges can. A Barge sails like a Fleet and steps onto land one square at a time, and it captures there. A Fleet shoots them down, so bring an escort.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the King.',
    news: [{ k: 'g', t: 'Barge', d: 'Slides over sea, steps one square onto land and captures there. It cannot shoot, and a Fleet can sink it.' }],
    steps: [{ a: 'sq:4,2', title: 'Your Barges', t: 'Sail a Barge across the channel, then step onto the far shore. Keep your Fleet close so the enemy Fleet cannot pick them off.', w: 'next' }]
  }),
  mk(47, {
    name: 'Beachhead', sub: 'Hold all four ports',
    map: ['.......', '.......', '..P.P..', '~~~~~~~', '~~~~~~~', '..P.P..', '.......', '.......'],
    pcs: ['..rkr..', '.pp.pp.', 'p.....p', '..g...f', 'F.GG...', 'P.....P', '.PP.PP.', '..RKR..'],
    king: true, hold: 6, income: true, maxRounds: 45, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 80,
    hype: ['FOUR PORTS.', 'SIX TURNS.', 'TAKE THE FAR SHORE.'],
    brief: 'Two ports on each shore. Own all four at once for six turns in a row. You must land on the far shore to take the enemy ports, and keep them.',
    goal: 'Own all 4 ports for 6 turns in a row, or capture the enemy King.', goalShort: 'Own all ports for 6 turns in a row.',
    news: [{ k: 'port', t: 'Hold the ports', d: 'Cities and ports both count. Own every one for 6 turns in a row.' }],
    steps: [{ a: '#turnctr', title: 'Hold counter', t: 'The turn box counts your streak. If the enemy retakes a port, the count goes back to zero.', w: 'next' }]
  }),
  mk(48, {
    name: 'Naval Gauntlet', sub: 'Two fleets each, sharper enemy',
    map: ['........', '........', '.P....P.', '~~~~~~~~', '~~~~~~~~', '.P....P.', '........', '........'],
    pcs: ['r.bqkb.r', 'pppppppp', '........', 'f......f', '...FF...', '........', 'PPPPPPPP', 'R.BQKB.R'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['TWO FLEETS EACH.', 'RULE THE CHANNEL.', 'RULE THE PORTS.'],
    brief: 'A full army on each shore and two Fleets on the water. Whoever rules the channel rules the ports, and the ports pay.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'f', t: 'Fleet duel', d: 'A Fleet shoots a Fleet. Keep yours together so one can avenge the other.' }],
    steps: [{ a: '#obj', title: 'Sea control', t: 'Sink the enemy Fleets first. Then dock at the ports on the far shore.', w: 'next' }]
  }),
  mk(49, {
    name: 'D-Day', sub: 'Boss: the great landing',
    map: ['........', '........', '.P....P.', '~~~~~~~~', '~~~~~~~~', '.P....P.', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', 'f......f', '..GFFG..', '........', 'PPPPPPPP', 'RNBQKBNR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 60, enemyPowers: true, ewallet: 45, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], waves: { every: 6, n: 1 },
    hype: ['D-DAY.', 'FLEETS. BARGES. EVERY POWER.', 'LAND THE ARMY.'],
    brief: 'The great landing. Two Fleets and two Barges against a fortified coast, with a deep enemy treasury and a new enemy pawn every six turns.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 6 turns.' }, { k: 'target', t: 'The last test', d: 'Everything from the coast. Best of 3 games.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Win the channel, land the Barges, and take the ports for income.', w: 'next' }]
  }),
  /* ===================== Confrontation 8: Archipelago (islands, sea lanes, naval supply) ===================== */
  mk(50, {
    name: 'Island Hop', sub: 'Knights jump, ships carry',
    map: ['........', '........', '~~~P~~~~', '~..~~..~', '~..~~..~', '~~~~P~~~', '........', '........'],
    pcs: ['..nkn...', 'pp.pp.pp', '.g...f..', '........', '........', '..F...G.', 'PP.PP.PP', '...NKN..'],
    king: true, dom: 0.6, income: true, maxRounds: 45, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 80,
    hype: ['ISLANDS.', 'KNIGHTS HOP THE GAPS.', 'SHIPS CARRY THE REST.'],
    brief: 'A chain of islands. A Knight jumps a one-square gap. Everything else needs a ship. The small islands and the ports pay the owner.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'sea', t: 'Islands', d: 'Take the small islands. Only Knights, Fleets and Barges can reach them.' }],
    steps: [{ a: 'sq:3,1', title: 'An island', t: 'A Knight can jump from your shore to this island. Barges can land on it from the sea.', w: 'next' }]
  }),
  mk(51, {
    name: 'The Islet', sub: 'One city in the middle of the sea',
    map: ['.......', '.......', '~~~~~~~', '~~.C.~~', '~~~~~~~', '.......', '.......'],
    pcs: ['...k...', 'ppnpnpp', '......f', '.......', 'F......', 'PPNPNPP', '...K...'],
    king: true, hold: 5, income: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 80,
    hype: ['ONE CITY.', 'FIVE TURNS.', 'NO WAY BUT THE SEA.'],
    brief: 'A single city on a tiny island. Knights jump to it, and the Fleets shoot at it. Own the city for five turns in a row.',
    goal: 'Own the city for 5 turns in a row, or capture the enemy King.', goalShort: 'Own the city for 5 turns in a row.',
    news: [{ k: 'city', t: 'Hold', d: 'Own every city for 5 turns in a row.' }],
    steps: [{ a: 'sq:3,3', title: 'The islet city', t: 'Your Knights beside the sea can jump here. A Fleet shoots anything standing on it, so bring support.', w: 'next' }]
  }),
  mk(52, {
    name: 'Sea Lanes', sub: 'A wide sea, ships rule',
    map: ['........', '........', '..~~~~..', '~~~~~~~~', '~~~~~~~~', '..~~~~..', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '..g.f...', '........', '........', '...F.G..', 'PPPPPPPP', 'RNBQKBNR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['THE WIDE SEA.', 'ONLY SHIPS CROSS.', 'GUNS AND AIRSTRIKES REACH.'],
    brief: 'The sea is too wide for anything but ships. The land armies cannot meet, so the war is fought on the water.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'f', t: 'Sea war', d: 'Armies on the shore cannot reach each other. Fleets shoot and Barges land. Airstrike reaches anywhere.' }],
    steps: [{ a: '#obj', title: 'Ships decide it', t: 'Your Fleet shoots two squares. Escort your Barge, land it next to the King, and capture.', w: 'next' }]
  }),
  mk(53, {
    name: 'Supply Line', sub: 'Hold four ports for six turns',
    map: ['........', '........', 'P.~~~~.P', '~~~~~~~~', '~~~~~~~~', 'P.~~~~.P', '........', '........'],
    pcs: ['r.bqkb.r', 'pppppppp', '..f..g..', '........', '........', '..G..F..', 'PPPPPPPP', 'R.BQKB.R'],
    king: true, hold: 6, income: true, dbl: true, promo: 'q', maxRounds: 55, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['NAVAL SUPPLY.', 'FOUR PORTS.', 'CUT THE LINE.'],
    brief: 'A port sits in each corner of the sea. Ports pay 2 coins a turn, so a fleet that holds the ports starves the other side. Own all four for six turns.',
    goal: 'Own all 4 ports for 6 turns in a row, or capture the enemy King.', goalShort: 'Own all ports for 6 turns in a row.',
    news: [{ k: 'port', t: 'Naval supply', d: 'Each port pays 2 coins a turn. Take the far ports to cut the enemy income and add your own.' }],
    steps: [{ a: 'sq:2,0', title: 'The far port', t: 'Sail a Fleet or a Barge to the water next to a port, then into it.', w: 'next' }]
  }),
  mk(54, {
    name: 'Fleet Action', sub: 'Three ships each',
    map: ['........', '........', 'P.~~~~.P', '~~~~~~~~', '~~~~~~~~', 'P.~~~~.P', '........', '........'],
    pcs: ['r.bqkb.r', 'pppppppp', '..fgf...', '........', '........', '...FGF..', 'PPPPPPPP', 'R.BQKB.R'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['THREE SHIPS EACH.', 'A FLEET ACTION.', 'SINK THEM FIRST.'],
    brief: 'Two Fleets and a Barge on each side. The side that loses its Fleets loses the sea, and then the ports.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'f', t: 'Fleet action', d: 'Shoot first. A Fleet cannot shoot back once it is gone.' }],
    steps: [{ a: '#obj', title: 'Mind the range', t: 'A Fleet shoots 2 squares in any direction. Stay 3 squares away until you can shoot first.', w: 'next' }]
  }),
  mk(55, {
    name: 'Typhoon', sub: 'You cannot see the enemy fleets',
    map: ['........', '........', '~~~P~~~~', '~..~~..~', '~..~~..~', '~~~~P~~~', '........', '........'],
    pcs: ['..nkn...', 'pp.pp.pp', '.g...f..', '........', '........', '..F...G.', 'PP.PP.PP', '...NKN..'],
    king: true, dom: 0.6, income: true, maxRounds: 50, fog: 2, enemyPowers: true, ewallet: 30, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['TYPHOON.', 'TWO SQUARES OF SIGHT.', 'THE SEA HIDES THEM.'],
    brief: 'A typhoon covers the archipelago. You see an enemy piece only when one of yours is within two squares. The enemy sees all of yours.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'eye', t: 'Storm fog', d: 'Enemy ships and pieces more than 2 squares from any of yours are hidden.' }],
    steps: [{ a: '#obj', title: 'Scout', t: 'Move a ship ahead to see what is out there. A hidden Fleet can still shoot you.', w: 'next' }]
  }),
  mk(56, {
    name: 'The Archipelago', sub: 'Boss: the island war',
    map: ['........', '........', '~~~P~~~~', '~..~~..~', '~..~~..~', '~~~~P~~~', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '.g...f..', '........', '........', '..F...G.', 'PPPPPPPP', 'RNBQKBNR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 60, enemyPowers: true, ewallet: 45, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], waves: { every: 6, n: 1 },
    hype: ['THE ISLAND WAR.', 'KNIGHTS, FLEETS AND BARGES.', 'TAKE THE CHAIN.'],
    brief: 'A full army on each home island, four small islands between them, two ports and a deep enemy treasury. A new enemy pawn lands every six turns.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 6 turns.' }, { k: 'target', t: 'The last test', d: 'Everything from the sea. Best of 3 games.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Hop the islands with Knights, hold the ports, and keep your Fleet alive.', w: 'next' }]
  }),
  /* ===================== Confrontation 9: Frozen Strait (ice that cracks) ===================== */
  mk(57, {
    name: 'Thin Ice', sub: 'The ice cracks on turn 6',
    map: ['......', '......', '333333', '333333', '......', '......'],
    pcs: ['..kr..', '.pppp.', '......', '......', '.PPPP.', '..KR..'],
    king: true, maxRounds: 20, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 60,
    hype: ['THIN ICE.', 'IT CRACKS ON TURN SIX.', 'DO NOT BE ON IT.'],
    brief: 'The strait is frozen, so you can walk across. Each ice square shows a number: the turns left before it cracks. When it cracks it becomes sea, and any piece standing on it drowns.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the King.',
    news: [{ k: 'ice', t: 'Cracking ice', d: 'The number on an ice square counts down. At zero it turns to sea. A piece on it drowns. A Fleet or Barge floats on.' }],
    steps: [{ a: 'sq:2,2', title: 'Ice', t: 'You can walk on ice. Watch the number in the corner. Be across, or be back, before it reaches zero.', w: 'next' }]
  }),
  mk(58, {
    name: 'Cold Crossing', sub: 'Only the causeway lasts',
    map: ['.......', '.......', '123.321', '123.321', '123.321', '.......', '.......'],
    pcs: ['rn.k.nr', 'ppppppp', '.......', '.......', '.......', 'PPPPPPP', 'RN.K.NR'],
    king: true, dom: 0.6, income: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 80,
    hype: ['THE CAUSEWAY.', 'THE EDGES CRACK FIRST.', 'ONE LANE.'],
    brief: 'The ice cracks from the edges inward. In the end only one narrow causeway of solid ground is left between the two shores.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'ice', t: 'Edges first', d: 'The outer ice cracks on turn 2, then 4, then 6. The middle lane never cracks.' }],
    steps: [{ a: 'sq:3,3', title: 'The causeway', t: 'This lane stays solid. Whoever controls it controls the crossing.', w: 'next' }]
  }),
  mk(59, {
    name: 'Icebreaker', sub: 'The ice opens the sea',
    map: ['.......', '.......', '~~333~~', '~~444~~', '~~333~~', '.......', '.......'],
    pcs: ['..nkn..', 'ppppppp', 'f......', 'g.....G', '......F', 'PPPPPPP', '..NKN..'],
    king: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 80,
    hype: ['ICEBREAKER.', 'THE STRAIT OPENS.', 'THE SHIPS TAKE OVER.'],
    brief: 'A block of ice sits in the middle of the strait with open water on both sides. As it cracks, the whole strait becomes a sea, and the ships decide the war.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the King.',
    news: [{ k: 'f', t: 'Ships on ice', d: 'A Fleet or Barge floats when the ice cracks under it. Everything else drowns.' }],
    steps: [{ a: '#obj', title: 'Plan the thaw', t: 'The centre ice lasts longest. Keep your army on the shore and let your ships open the strait.', w: 'next' }]
  }),
  mk(60, {
    name: 'Frozen Port', sub: 'Hold ports across the ice',
    map: ['.......', '.......', '..P.P..', '~44444~', '~44444~', '..P.P..', '.......', '.......'],
    pcs: ['..rkr..', '.pp.pp.', 'p.....p', 'f......', '......F', 'P.....P', '.PP.PP.', '..RKR..'],
    king: true, hold: 6, income: true, maxRounds: 45, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['FOUR PORTS.', 'THE ICE CRACKS ON TURN EIGHT.', 'WALK NOW, SAIL LATER.'],
    brief: 'Four ports sit on the shores of a frozen strait. Walk across while the ice holds, or sail when it breaks. Own all four ports for six turns in a row.',
    goal: 'Own all 4 ports for 6 turns in a row, or capture the enemy King.', goalShort: 'Own all ports for 6 turns in a row.',
    news: [{ k: 'port', t: 'Ports and ice', d: 'The ice cracks on turn 8. After that only Fleets and Barges can reach the far ports.' }],
    steps: [{ a: '#turnctr', title: 'Hold counter', t: 'The turn box counts your streak. Take the far ports early, while you can still walk.', w: 'next' }]
  }),
  mk(61, {
    name: 'Floe Hunter', sub: 'Ships stalk the melting floes',
    map: ['........', '........', 'P.~~~~.P', '~~2442~~', '~~2442~~', 'P.~~~~.P', '........', '........'],
    pcs: ['r.bqkb.r', 'pppppppp', '..fgf...', '........', '........', '...FGF..', 'PPPPPPPP', 'R.BQKB.R'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['FLOES.', 'A SMALL ICE ISLAND.', 'AND SHARP ENEMY SHIPS.'],
    brief: 'Two ships and a Barge each, and a small floe of ice in the middle of the sea. Land on the floe and it pays nothing, and it cracks in a few turns.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'ice', t: 'The floe', d: 'A small ice island in the middle. A Fleet shoots anything standing on it, and it cracks on turn 4 and 8.' }],
    steps: [{ a: '#obj', title: 'Sharp enemy', t: 'The enemy ships shoot first if you let them. Keep your Fleets 3 squares away until they step in range.', w: 'next' }]
  }),
  mk(62, {
    name: 'Whiteout', sub: 'Fog on the ice',
    map: ['.......', '.......', '.......', '2.333.2', '.......', '.......', '.......'],
    pcs: ['..nkn..', 'ppppppp', '.......', '.......', '.......', 'PPPPPPP', '..NKN..'],
    king: true, dom: 0.6, income: true, maxRounds: 45, fog: 2, enemyPowers: true, ewallet: 35, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['WHITEOUT.', 'TWO SQUARES OF SIGHT.', 'THE ICE DOES NOT CARE.'],
    brief: 'A blizzard hides the enemy and the ice cracks in the middle of the board. You see an enemy only when your piece is within two squares.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'eye', t: 'Blizzard', d: 'Enemy pieces more than 2 squares from any of yours are hidden. Ice still cracks on time.' }],
    steps: [{ a: '#obj', title: 'Mind the numbers', t: 'The numbers on the ice tell you when a square cracks. A hidden enemy on it will drown too.', w: 'next' }]
  }),
  mk(63, {
    name: 'Frozen Strait', sub: 'Boss: the cracking sea',
    map: ['........', '........', '.P....P.', '~~~44~~~', '~~~44~~~', '.P....P.', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', 'f......f', '..F..F..', '...GG...', 'PPPPPPPP', 'RNBQKBNR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 60, enemyPowers: true, ewallet: 50, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], waves: { every: 7, n: 1 },
    hype: ['THE FROZEN STRAIT.', 'ICE. PORTS. SHIPS.', 'WIN THE THAW.'],
    brief: 'The whole sea campaign in one battle. Ports, fleets and barges, a block of ice that cracks on turn eight, a deep enemy treasury and a new enemy pawn every seven turns.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 7 turns.' }, { k: 'target', t: 'The last test', d: 'Everything from the sea campaign. Best of 3 games.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Use the ice while it lasts, then win with ships.', w: 'next' }]
  }),
  /* ===================== Confrontation 10: Skyfield (jets) ===================== */
  mk(64, {
    name: 'Jet Drill', sub: 'Fly three squares over anything',
    map: ['......', '......', '......', '......', '......', '......'],
    pcs: ['..kj..', '.pppp.', '......', '......', '.PPPP.', '..KJ..'],
    king: true, maxRounds: 30, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 60,
    hype: ['JETS.', 'THREE SQUARES. OVER ANYTHING.', 'THEY CLAIM NO LAND.'],
    brief: 'A Jet flies up to three squares in any direction, over pieces, mountains and walls, and captures on the square where it lands. It never claims the land under it.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the King.',
    news: [{ k: 'j', t: 'Jet', d: 'Flies 1 to 3 squares in any of 8 directions over everything. Lands on land or sea, and captures where it lands. It does not claim land.' }],
    steps: [
      { a: 'sq:5,3', title: 'Your Jet', t: 'Tap your Jet. It can land on any empty square up to three steps away, in a straight line or a diagonal, even past the pawns.', w: 'select', sel: [[5, 3]] },
      { a: 'sq:0,2', title: 'The enemy King', t: 'Fly in two hops: get level with the King, then land on it.', w: 'next' }
    ]
  }),
  mk(65, {
    name: 'Air Raid', sub: 'Jets claim nothing',
    map: ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
    pcs: ['.rjkjr.', 'ppppppp', '.......', '.......', '.......', 'PPPPPPP', '.RJKJR.'],
    king: true, dom: 0.6, income: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 60,
    hype: ['AIR RAID.', 'JETS STRIKE FAST.', 'GROUND TROOPS HOLD THE LAND.'],
    brief: 'Two Jets each. A Jet can strike deep, but it never claims the square it lands on. Land is won only by ground pieces, so use your Jets to clear the way.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'claim', t: 'No land from the air', d: 'A Jet that lands on enemy land does not turn it to your colour. Only ground pieces claim land.' }],
    steps: [{ a: '#obj', title: 'Jets and land', t: 'Use the Jets to take the pieces that guard the land, and the pawns to take the land itself.', w: 'next' }]
  }),
  mk(66, {
    name: 'Over the Wall', sub: 'Jets and Knights cross it',
    map: ['.......', '.......', '.......', '#######', '.......', '.......', '.......'],
    pcs: ['.jnknj.', 'ppppppp', '.......', '.......', '.......', 'PPPPPPP', '.JNKNJ.'],
    king: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 80,
    hype: ['A WALL ACROSS THE BOARD.', 'ONLY THE SKY CROSSES.', 'AND KNIGHTS.'],
    brief: 'A solid wall splits the board. Pawns cannot cross it. Jets and Knights can. A Jet cannot land on the wall itself.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the King.',
    news: [{ k: 'mount', t: 'Over the top', d: 'Jets and Knights jump over a wall or a mountain. Nothing can land on one.' }],
    steps: [{ a: 'sq:3,3', title: 'The wall', t: 'Your pawns are stuck behind it. Send the Jets and Knights.', w: 'next' }]
  }),
  mk(67, {
    name: 'Air Base', sub: 'Survive the raid',
    map: ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
    pcs: ['.j.kj.j', 'ppppppp', '.......', '.......', '.......', 'PPPPPPP', '..JKJ..'],
    king: true, survive: 8, maxRounds: 14, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 80,
    hype: ['THREE ENEMY JETS.', 'EIGHT TURNS.', 'KEEP YOUR KING.'],
    brief: 'The enemy sends three Jets against your base. You have two. Last eight turns with your King alive, or capture theirs.',
    goal: 'Keep your King alive for 8 turns, or capture the enemy King.', goalShort: 'Survive 8 turns with your King.',
    news: [{ k: 'shield', t: 'Survive', d: 'Last 8 turns. Fortify the King when a Jet can reach it.' }],
    steps: [{ a: '#turnctr', title: 'The clock', t: 'A Jet reaches any square up to three steps away. Keep your King out of reach or guarded by a piece that can take back.', w: 'next' }]
  }),
  mk(68, {
    name: 'Fighter Wing', sub: 'Full armies and four Jets',
    map: ['........', '........', '........', '........', '........', '........', '........', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['FOUR JETS.', 'THE SKY IS CROWDED.', 'STRIKE FIRST.'],
    brief: 'A full army with two Jets on each side. Jets trade well, so count what can strike a square before you land on it.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'j', t: 'Jet duel', d: 'A Jet can take a Jet. Land only where nothing of theirs can reach you.' }],
    steps: [{ a: '#obj', title: 'Count the reach', t: 'A Jet attacks every square up to 3 away. Tap Threats to see what the enemy can take.', w: 'next' }]
  }),
  mk(69, {
    name: 'Jet Peaks', sub: 'Mountains do not stop the sky',
    map: ['........', '........', '..^..^..', '........', '........', '..^..^..', '........', '........'],
    pcs: ['rnjqkjnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNJQKJNR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, enemyPowers: true, ewallet: 30, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['PEAKS.', 'JETS FLY OVER.', 'THE ENEMY HAS COINS.'],
    brief: 'Mountains block the ground armies, not the Jets. The enemy also has a treasury and will buy powers.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'target', t: 'Enemy treasury', d: 'The enemy starts with 30 coins and will spend them.' }],
    steps: [{ a: '#pts', title: 'Watch the coins', t: 'The enemy can buy an Airstrike. A Jet is worth enough to be a target.', w: 'next' }]
  }),
  mk(70, {
    name: 'Skyfield', sub: 'Boss: the air war',
    map: ['........', '.C....C.', '........', '........', '........', '........', '.C....C.', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 60, enemyPowers: true, ewallet: 45, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], waves: { every: 6, n: 1 },
    hype: ['THE AIR WAR.', 'JETS. CITIES. EVERY POWER.', 'OWN THE SKY.'],
    brief: 'The first air campaign boss. Two Jets each, four cities, a deep enemy treasury and a new enemy pawn every six turns.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 6 turns.' }, { k: 'target', t: 'The last test', d: 'Everything from Skyfield. Best of 3 games.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Keep your Jets back until a strike is safe, and send the pawns for the cities.', w: 'next' }]
  }),
  /* ===================== Confrontation 11: Storm Belt (clouds ground the jets) ===================== */
  mk(71, {
    name: 'Cloud Bank', sub: 'Jets cannot cross a cloud',
    map: ['.......', '.......', '.cc.cc.', '.......', '.cc.cc.', '.......', '.......'],
    pcs: ['.rjkjr.', 'ppppppp', '.......', '.......', '.......', 'PPPPPPP', '.RJKJR.'],
    king: true, dom: 0.6, income: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 80,
    hype: ['CLOUDS.', 'JETS CANNOT ENTER THEM.', 'NOR FLY THROUGH THEM.'],
    brief: 'White cloud squares are land, so soldiers walk on them. A Jet cannot land on a cloud, and a cloud stops the Jet flying through it.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'cloud', t: 'Clouds', d: 'Ground pieces ignore clouds. A Jet cannot land on one or fly across one.' }],
    steps: [{ a: 'sq:2,1', title: 'A cloud', t: 'A Jet in line behind a cloud cannot fly past it. Use the gaps.', w: 'next' }]
  }),
  mk(72, {
    name: 'Cloud Wall', sub: 'One gap in the sky',
    map: ['.......', '.......', '.......', 'ccc.ccc', '.......', '.......', '.......'],
    pcs: ['.rjkjr.', 'ppppppp', '.......', '.......', '.......', 'PPPPPPP', '.RJKJR.'],
    king: true, dom: 0.6, income: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 80,
    hype: ['A WALL OF CLOUD.', 'ONE GAP.', 'WHO OWNS THE GAP?'],
    brief: 'A band of cloud runs across the board with one open square. Jets cannot cross the band except through that gap. The soldiers can walk straight over it.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'cloud', t: 'The gap', d: 'The open square in the cloud band is the only way for a Jet to cross.' }],
    steps: [{ a: 'sq:3,3', title: 'The gap', t: 'Whoever holds this square controls the sky lane.', w: 'next' }]
  }),
  mk(73, {
    name: 'Storm Front', sub: 'Clouds on every flank',
    map: ['........', '..c..c..', '........', 'c......c', 'c......c', '........', '..c..c..', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['STORM FRONT.', 'CLOUDS ON THE FLANKS.', 'THE CENTRE IS OPEN.'],
    brief: 'Clouds cover the flanks and the pawn rows. The centre of the board is open sky, so every Jet fight happens there.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'j', t: 'Open sky', d: 'Jets work best in the clear centre. Clouds shield the flanks from them.' }],
    steps: [{ a: '#obj', title: 'Shelter', t: 'A piece behind a cloud cannot be reached by a Jet that must fly across it.', w: 'next' }]
  }),
  mk(74, {
    name: 'Eye of the Storm', sub: 'A city only soldiers can reach',
    map: ['.......', '.......', '..ccc..', '..cCc..', '..ccc..', '.......', '.......'],
    pcs: ['.rjkjr.', 'ppppppp', '.......', '.......', '.......', 'PPPPPPP', '.RJKJR.'],
    king: true, hold: 6, income: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 80,
    hype: ['THE EYE.', 'CLOUD ALL AROUND.', 'JETS CANNOT TOUCH IT.'],
    brief: 'The only city sits in the middle of a ring of cloud. No Jet can land on it, or fly in from outside. Only soldiers on foot can take it. Own it for six turns.',
    goal: 'Own the city for 6 turns in a row, or capture the enemy King.', goalShort: 'Own the city for 6 turns in a row.',
    news: [{ k: 'city', t: 'Hold', d: 'Own every city for 6 turns in a row.' }],
    steps: [{ a: 'sq:3,3', title: 'The eye', t: 'March a pawn or Rook in through the cloud. Your Jets can clear the road, but cannot enter.', w: 'next' }]
  }),
  mk(75, {
    name: 'Cloud Hunters', sub: 'Sharper enemy Jets',
    map: ['........', '..c..c..', '........', 'c......c', 'c......c', '........', '..c..c..', '........'],
    pcs: ['rjnqknjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJNQKNJR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['HUNTERS.', 'FOUR JETS AND FOUR KNIGHTS.', 'THEY HIDE IN THE CLOUD.'],
    brief: 'Jets and Knights on both sides, and a sharper enemy. Knights hop clouds that a Jet cannot cross.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'n', t: 'Knights and clouds', d: 'A Knight jumps. It can land on a cloud square. A Jet cannot.' }],
    steps: [{ a: '#obj', title: 'Mix it up', t: 'Use Knights where the clouds stop your Jets.', w: 'next' }]
  }),
  mk(76, {
    name: 'Thunderhead', sub: 'Fog, cloud and walls',
    map: ['........', '..c..c..', '.#....#.', '........', '........', '.#....#.', '..c..c..', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, fog: 2, enemyPowers: true, ewallet: 30, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['THUNDERHEAD.', 'FOG. CLOUD. WALLS.', 'FLY BLIND.'],
    brief: 'A storm of fog, cloud and walls. You see an enemy only when one of your pieces is within two squares of it. The enemy sees all of yours.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'eye', t: 'Storm fog', d: 'Enemy pieces more than 2 squares from any of yours are hidden. Jets fly over walls, but not through clouds.' }],
    steps: [{ a: '#obj', title: 'Scout', t: 'A Jet can scout three squares ahead and land safely if nothing can strike back.', w: 'next' }]
  }),
  mk(77, {
    name: 'Storm Belt', sub: 'Boss: the great storm',
    map: ['........', '.C.cc.C.', '........', '...cc...', '...cc...', '........', '.C.cc.C.', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 60, enemyPowers: true, ewallet: 45, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], waves: { every: 6, n: 1 },
    hype: ['THE STORM BELT.', 'CLOUD IN THE CENTRE.', 'FOUR CITIES.'],
    brief: 'Clouds fill the middle and the pawn rows hold four cities. Two Jets each, a deep enemy treasury and a new enemy pawn every six turns.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 6 turns.' }, { k: 'target', t: 'The last test', d: 'Everything from the storm. Best of 3 games.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Win the flanks, where the clouds do not block your Jets.', w: 'next' }]
  }),
  /* ===================== Confrontation 12: Eagle's Nest (radar towers and air supremacy) ===================== */
  mk(78, {
    name: 'Radar', sub: 'A tower protects the nest',
    map: ['.......', '...T...', '.......', '.......', '.......', '...T...', '.......'],
    pcs: ['j.rkr.j', 'ppp.ppp', '.......', '.......', '.......', 'PPP.PPP', 'J.RKR.J'],
    king: true, maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 80,
    hype: ['RADAR.', 'NO JET LANDS NEXT TO IT.', 'TAKE THE TOWER FIRST.'],
    brief: 'A radar tower guards each King. A Jet cannot land on a tower owned by the other side, or on any square next to it. The enemy King is inside that ring, so Jets cannot reach it. Take the tower on foot.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the King.',
    news: [{ k: 'tower', t: 'Radar tower', d: 'A Jet cannot land on or next to a tower owned by the other side. Walk a piece onto it to take it.' }],
    steps: [{ a: 'sq:1,3', title: 'The enemy tower', t: 'Squares around it are closed to your Jets. Capture it with a ground piece.', w: 'next' }]
  }),
  mk(79, {
    name: 'Anti-Air Belt', sub: 'Two towers each',
    ownRows: 3,
    map: ['........', '........', '..T..T..', '........', '........', '..T..T..', '........', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['TWO TOWERS EACH.', 'A BELT OF RADAR.', 'BREAK IT ON THE GROUND.'],
    brief: 'Each side holds two towers. Their pawns stand under the radar umbrella, safe from Jets. Take a tower and the umbrella is yours.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'tower', t: 'Umbrella', d: 'Squares next to an enemy tower are closed to your Jets. Once you own the tower, they are closed to theirs.' }],
    steps: [{ a: 'sq:2,2', title: 'A tower', t: 'Capture it with a pawn, Bishop or Rook. Then the squares around it open up.', w: 'next' }]
  }),
  mk(80, {
    name: 'Tower Raid', sub: 'Four free towers',
    map: ['........', '........', '........', '.T....T.', '.T....T.', '........', '........', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['FOUR TOWERS.', 'NONE OWNED YET.', 'RUN FOR THEM.'],
    brief: 'Four radar towers stand in no-man’s land. Whoever takes one shuts the sky around it to the other side. Race for them.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'tower', t: 'Free towers', d: 'A tower nobody owns closes nothing. The first side to step on it owns it.' }],
    steps: [{ a: 'sq:3,1', title: 'Take it first', t: 'These towers belong to nobody. Step on one to claim it.', w: 'next' }]
  }),
  mk(81, {
    name: 'Hold the Towers', sub: 'Own all four for six turns',
    ownRows: 3,
    map: ['........', '........', '..T..T..', '........', '........', '..T..T..', '........', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    king: true, hold: 6, income: true, dbl: true, promo: 'q', maxRounds: 55, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['ALL FOUR TOWERS.', 'SIX TURNS.', 'SWEEP THE SKY.'],
    brief: 'Own all four radar towers at the same time and keep them for six turns in a row. That means taking both enemy towers and holding your own.',
    goal: 'Own all 4 towers for 6 turns in a row, or capture the enemy King.', goalShort: 'Own all towers for 6 turns in a row.',
    news: [{ k: 'tower', t: 'Hold the towers', d: 'Cities, ports and towers all count. Own every one for 6 turns in a row.' }],
    steps: [{ a: '#turnctr', title: 'Hold counter', t: 'The turn box counts your streak. If the enemy retakes a tower, the count goes back to zero.', w: 'next' }]
  }),
  mk(82, {
    name: 'Air Supremacy', sub: 'Clouds, towers and a sharp enemy',
    ownRows: 3,
    map: ['........', '.c....c.', '..T..T..', '........', '........', '..T..T..', '.c....c.', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, enemyPowers: true, ewallet: 35, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 120,
    hype: ['AIR SUPREMACY.', 'CLOUD AND RADAR.', 'NO ROOM FOR MISTAKES.'],
    brief: 'Radar towers and cloud together. Jets have very few safe landing squares, so a careless Jet is a lost Jet.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'j', t: 'Few safe squares', d: 'Check every landing square for a cloud, a tower and an enemy that can reach it.' }],
    steps: [{ a: '#obj', title: 'Landing check', t: 'Before you land a Jet, ask what can strike that square next turn.', w: 'next' }]
  }),
  mk(83, {
    name: 'Fogbound Radar', sub: 'Towers in the fog',
    ownRows: 3,
    map: ['........', '........', '..T..T..', '........', '........', '..T..T..', '........', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 55, fog: 2, enemyPowers: true, ewallet: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 120,
    hype: ['FOG OVER THE RADAR.', 'YOU CANNOT SEE THEM.', 'THEY SEE YOU.'],
    brief: 'The enemy radar sees all of your pieces. Your own sight reaches two squares. Scout with a Jet, and take a tower to open the sky.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'eye', t: 'Fog and radar', d: 'Enemy pieces more than 2 squares from any of yours are hidden.' }],
    steps: [{ a: '#obj', title: 'Scout', t: 'A Jet shows the squares around where it lands. Take the tower on foot and hold it.', w: 'next' }]
  }),
  mk(84, {
    name: "Eagle's Nest", sub: 'Boss: the whole sky',
    ownRows: 3,
    map: ['........', '.C....C.', '..T..T..', '...cc...', '...cc...', '..T..T..', '.C....C.', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    king: true, dom: 0.6, income: true, dbl: true, promo: 'q', maxRounds: 60, enemyPowers: true, ewallet: 50, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], waves: { every: 7, n: 1 },
    hype: ["THE EAGLE'S NEST.", 'JETS. CLOUD. RADAR.', 'WIN THE SKY.'],
    brief: 'The whole air campaign in one battle. Four towers, four cities, a cloud bank in the centre, a deep enemy treasury and a new enemy pawn every seven turns.',
    goal: 'Capture the enemy King, or hold 60% of the land.', goalShort: 'Capture the King, or hold 60% of the land.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 7 turns.' }, { k: 'target', t: 'The last test', d: 'Everything from the air campaign. Best of 3 games.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Take a tower early, hold the cities, and keep your Jets for the final strike.', w: 'next' }]
  }),
  /* ===================== Confrontation 13: Three Crowns (a third army fights everyone) ===================== */
  mk(85, {
    name: 'The Third Crown', sub: 'A violet army joins the war',
    ownRows: 2,
    map: ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
    pcs: ['..rkr..', '.pp.pp.', '.......', '.......', '.......', '.PP.PP.', '..RKR..'],
    pcs4: ['.......', '.......', '.......', '..n.n..', '.......', '.......', '.......'],
    zones: { 4: [3, 0, 3, 6] },
    king: true, income: true, dbl: true, promo: 'q', maxRounds: 30, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['A THIRD ARMY.', 'VIOLET RAIDERS.', 'THEY FIGHT EVERYONE.'],
    brief: 'Two Knights in violet sit between you and the enemy. They have no King and they take sides with nobody. They attack you and the enemy alike.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the enemy King.',
    news: [{ k: 'flag', t: 'A third army', d: 'The violet raiders attack both of you. You win by taking the enemy King, not theirs.' }],
    steps: [{ a: '#obj', title: 'Three armies', t: 'Violet pieces are neither yours nor the enemy\'s. Each army moves in turn: you, the enemy, then violet.', w: 'next' }]
  }),
  mk(86, {
    name: 'Crossfire', sub: 'Violet sits in the middle',
    ownRows: 2,
    map: ['........', '........', '........', '........', '........', '........', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    pcs4: ['........', '........', '........', '.r....r.', '...bn...', '........', '........', '........'],
    zones: { 4: [3, 0, 3, 7] },
    king: true, income: true, dbl: true, promo: 'q', maxRounds: 35, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 100,
    hype: ['CROSSFIRE.', 'THREE ARMIES.', 'ONE KING TO TAKE.'],
    brief: 'The violet raiders now have a Bishop, a Knight and two Rooks. Let them hit the enemy first, or strike them while they are alone.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the enemy King.',
    news: [{ k: 'target', t: 'Let them fight', d: 'Violet attacks the enemy too. Sometimes the best move is to wait.' }],
    steps: [{ a: '#meter', title: 'Land bars', t: 'The bar shows land for every army. Violet land counts against you at the turn limit.', w: 'next' }]
  }),
  mk(87, {
    name: "No Man's Land", sub: 'A mountain splits the raiders',
    ownRows: 2,
    map: ['........', '........', '........', '...^^...', '...^^...', '........', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    pcs4: ['........', '........', '........', '.rn..nr.', '..q..b..', '........', '........', '........'],
    zones: { 4: [3, 0, 4, 7] },
    king: true, income: true, dbl: true, promo: 'q', maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 110,
    hype: ["NO MAN'S LAND.", 'A MOUNTAIN IN THE MIDDLE.', 'VIOLET HAS A QUEEN.'],
    brief: 'Violet holds both sides of a mountain and has a Queen. Pawns and Rooks cannot cross the rock, so every lane is narrow.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the enemy King.',
    news: [{ k: 'q', t: 'A violet Queen', d: 'The raiders have a Queen on the open side. Keep your Rooks and Bishops covered.' }],
    steps: [{ a: '#obj', title: 'Narrow lanes', t: 'Count the squares each lane gives. The violet Queen can hit any piece that stands alone.', w: 'next' }]
  }),
  mk(88, {
    name: 'Let Them Bleed', sub: 'Survive while two armies fight',
    ownRows: 2,
    map: ['........', '........', '........', '........', '........', '........', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    pcs4: ['........', '........', '........', '..rqkr..', '.b....b.', '........', '........', '........'],
    zones: { 4: [3, 0, 4, 7] },
    king: true, survive: 10, income: true, dbl: true, promo: 'q', maxRounds: 16, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 110,
    hype: ['LET THEM BLEED.', 'TEN TURNS.', 'KEEP YOUR KING.'],
    brief: 'The violet army has a King, a Queen and two Bishops. It will hit you and the enemy. Hold on for ten turns, or take every King.',
    goal: 'Survive 10 turns, or capture every enemy King.', goalShort: 'Survive 10 turns.',
    news: [{ k: 'k', t: 'Every King counts', d: 'To win by capture you must take the enemy King and the violet King.' }],
    steps: [{ a: '#turnctr', title: 'Survive', t: 'The turn box counts to ten. Stay safe, take cheap trades, and let the other armies wear each other down.', w: 'next' }]
  }),
  mk(89, {
    name: 'Two Crowns Fall', sub: 'Take both Kings',
    ownRows: 2,
    map: ['........', '........', '........', '........', '........', '........', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    pcs4: ['........', '........', '........', '..nkq...', '.r....r.', '........', '........', '........'],
    zones: { 4: [3, 0, 4, 7] },
    king: true, income: true, dbl: true, promo: 'q', maxRounds: 45, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 120,
    hype: ['TWO CROWNS FALL.', 'TWO KINGS.', 'ONE VICTORY.'],
    brief: 'You must capture the enemy King and the violet King. The game ends when no hostile King is left. If either of them takes the other\'s King, you only need the last one.',
    goal: 'Capture every enemy King.', goalShort: 'Capture both enemy Kings.',
    news: [{ k: 'k', t: 'Two Kings to take', d: 'The enemy King and the violet King must both fall. Their fights help you.' }],
    steps: [{ a: '#obj', title: 'Both Kings', t: 'Look for the violet King in the middle row. It is guarded by a Knight and a Queen.', w: 'next' }]
  }),
  mk(90, {
    name: 'Fog of Three', sub: 'Three armies, two squares of sight',
    ownRows: 2,
    map: ['........', '........', '.C....C.', '........', '........', '.C....C.', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    pcs4: ['........', '........', '........', '.r.kq.r.', '...nn...', '........', '........', '........'],
    zones: { 4: [3, 0, 4, 7] },
    king: true, income: true, dbl: true, promo: 'q', maxRounds: 50, fog: 2, enemyPowers: true, ewallet: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 120,
    hype: ['FOG OF THREE.', 'YOU CANNOT SEE.', 'THEY CAN.'],
    brief: 'You see two squares around your pieces. Violet and the enemy hide in the fog and the enemy has a treasury. Take both Kings.',
    goal: 'Capture every enemy King.', goalShort: 'Capture both enemy Kings.',
    news: [{ k: 'eye', t: 'Fog and three armies', d: 'Violet pieces are hidden in the fog too, until one of yours stands close.' }],
    steps: [{ a: '#obj', title: 'Scout', t: 'Move a piece forward to light up the squares around it before you commit.', w: 'next' }]
  }),
  mk(91, {
    name: 'Three Crowns', sub: 'Boss: the whole table',
    ownRows: 2,
    map: ['........', '........', '..C..C..', '...^^...', '...^^...', '..C..C..', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    pcs4: ['........', '........', '........', '.rn..nr.', '..k..q..', '........', '........', '........'],
    zones: { 4: [3, 0, 4, 7] },
    king: true, dom: 0.5, income: true, dbl: true, promo: 'q', maxRounds: 60, enemyPowers: true, ewallet: 50, grant: 140,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], waves: { every: 7, n: 1 },
    hype: ['THREE CROWNS.', 'ONE TABLE.', 'TAKE IT ALL.'],
    brief: 'Four cities, a mountain in the centre, a full violet army and a deep enemy treasury. A new enemy pawn arrives every seven turns.',
    goal: 'Capture every enemy King, or hold 50% of the land.', goalShort: 'Both Kings, or 50% of the land.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 7 turns.' }, { k: 'dom', t: 'Half the board', d: 'With three armies, holding half of the land is a real win.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Take cities for income, keep your King safe, and let the other two armies fight.', w: 'next' }]
  }),

  /* ===================== Confrontation 14: Four Corners (a fourth army, and allies) ===================== */
  mk(92, {
    name: 'The Fourth Banner', sub: 'Raiders on both flanks',
    ownRows: 2,
    map: ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
    pcs: ['..rkr..', '.pp.pp.', '.......', '.......', '.......', '.PP.PP.', '..RKR..'],
    pcs4: ['.......', '.......', '.......', 'n......', '.......', '.......', '.......'],
    pcs5: ['.......', '.......', '.......', '......n', '.......', '.......', '.......'],
    zones: { 4: [3, 0, 3, 0], 5: [3, 6, 3, 6] },
    king: true, income: true, dbl: true, promo: 'q', maxRounds: 30, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 120,
    hype: ['A FOURTH ARMY.', 'ORANGE AND VIOLET.', 'FOUR CORNERS.'],
    brief: 'One Knight waits on the left in violet and one on the right in orange. Neither has a King. Both attack everyone.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the enemy King.',
    news: [{ k: 'flag', t: 'Four armies', d: 'Orange is a fourth army. The turn order is you, the enemy, violet, then orange.' }],
    steps: [{ a: '#obj', title: 'Four armies', t: 'Each army has its own colour. Watch the flanks as well as the front.', w: 'next' }]
  }),
  mk(93, {
    name: 'An Ally', sub: 'Teal fights beside you',
    ownRows: 2,
    map: ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
    pcs: ['..rkr..', '.pp.pp.', '.......', '.......', '.......', '.PP.PP.', '..RKR..'],
    pcs4: ['.......', '.......', '.......', 'rn.....', '.......', '.......', '.......'],
    pcs5: ['.......', '.......', '.......', '.....nr', '.......', '.......', '.......'],
    zones: { 4: [3, 0, 3, 1], 5: [3, 5, 3, 6] },
    teams: { 4: 1 },
    king: true, income: true, dbl: true, promo: 'q', maxRounds: 30, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 120,
    hype: ['AN ALLY.', 'TEAL FIGHTS FOR YOU.', 'ORANGE DOES NOT.'],
    brief: 'The teal army on the left is on your side. It plays by itself, after the main enemy moves. Orange on the right is still against everyone.',
    goal: 'Capture the enemy King.', goalShort: 'Capture the enemy King.',
    news: [{ k: 'shield', t: 'An ally', d: 'Teal pieces never capture yours. You cannot move them. Their land counts as your team\'s land.' }],
    steps: [{ a: '#obj', title: 'Your ally', t: 'You cannot command teal. It moves on its own turn. Help it by taking the targets it cannot reach.', w: 'next' }]
  }),
  mk(94, {
    name: 'The Crossroads', sub: 'Four armies, one road',
    ownRows: 2,
    map: ['........', '........', '........', '........', '........', '........', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    pcs4: ['........', '........', '........', 'rn......', 'b.......', '........', '........', '........'],
    pcs5: ['........', '........', '........', '......nr', '.......b', '........', '........', '........'],
    zones: { 4: [3, 0, 4, 1], 5: [3, 6, 4, 7] },
    king: true, dom: 0.5, income: true, dbl: true, promo: 'q', maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 130,
    hype: ['THE CROSSROADS.', 'FOUR ARMIES.', 'NO ALLIES.'],
    brief: 'Violet and orange each hold a flank with a Rook, a Knight and a Bishop. Nobody is on your side. Take the enemy King, or hold half of the land.',
    goal: 'Capture the enemy King, or hold 50% of the land.', goalShort: 'Capture the King, or hold 50%.',
    news: [{ k: 'dom', t: 'Half the land', d: 'Land held by violet and orange counts against you.' }],
    steps: [{ a: '#meter', title: 'Four bars', t: 'The land bar shows every army. Reach half of the board to win without a King hunt.', w: 'next' }]
  }),
  mk(95, {
    name: 'Hold the Crossroads', sub: 'Four cities in the centre',
    ownRows: 2,
    map: ['........', '........', '...CC...', '........', '........', '...CC...', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    pcs4: ['........', '........', '........', 'rn......', 'b.......', '........', '........', '........'],
    pcs5: ['........', '........', '........', '......nr', '.......b', '........', '........', '........'],
    zones: { 4: [3, 0, 4, 1], 5: [3, 6, 4, 7] },
    king: true, hold: 5, income: true, dbl: true, promo: 'q', maxRounds: 40, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 130,
    hype: ['HOLD THE ROADS.', 'FOUR CITIES.', 'FIVE TURNS.'],
    brief: 'Own all four central cities at the same time for five turns in a row. Three armies will try to take one back.',
    goal: 'Own all 4 cities for 5 turns in a row, or capture the enemy King.', goalShort: 'Own all cities for 5 turns in a row.',
    news: [{ k: 'city', t: 'Hold the crossroads', d: 'Every city must be yours at the end of each round. One lost city resets the count.' }],
    steps: [{ a: '#turnctr', title: 'Hold counter', t: 'The turn box counts your streak. If one army takes a city back, the count goes to zero.', w: 'next' }]
  }),
  mk(96, {
    name: 'Two Against Two', sub: 'Teal and you, orange and the enemy',
    ownRows: 2,
    map: ['........', '........', '........', '........', '........', '........', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    pcs4: ['........', '........', '........', 'rn......', 'kb......', '........', '........', '........'],
    pcs5: ['........', '........', '........', '......nr', '......bk', '........', '........', '........'],
    zones: { 4: [3, 0, 4, 1], 5: [3, 6, 4, 7] },
    teams: { 4: 1, 5: 2 },
    king: true, income: true, dbl: true, promo: 'q', maxRounds: 45, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 130,
    hype: ['TWO AGAINST TWO.', 'TEAL AND YOU.', 'ORANGE AND THE ENEMY.'],
    brief: 'Orange is the enemy\'s ally. You must capture the enemy King and the orange King. Your teal ally has a King too, but losing it does not lose you the game.',
    goal: 'Capture both enemy Kings.', goalShort: 'Capture both enemy Kings.',
    news: [{ k: 'shield', t: 'Teams', d: 'Teal and you are one team. Orange and the enemy are the other. Only your own King must stay alive.' }],
    steps: [{ a: '#obj', title: 'Two teams', t: 'Two Kings to take: the enemy at the top and orange on the right. Teal plays on its own and helps you.', w: 'next' }]
  }),
  mk(97, {
    name: 'Fog of Four', sub: 'Two teams in the fog',
    ownRows: 2,
    map: ['........', '........', '..C..C..', '........', '........', '..C..C..', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    pcs4: ['........', '........', '........', 'rn......', 'kb......', '........', '........', '........'],
    pcs5: ['........', '........', '........', '......nr', '......bk', '........', '........', '........'],
    zones: { 4: [3, 0, 4, 1], 5: [3, 6, 4, 7] },
    teams: { 4: 1, 5: 2 },
    king: true, income: true, dbl: true, promo: 'q', maxRounds: 50, fog: 2, enemyPowers: true, ewallet: 45, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], grant: 130,
    hype: ['FOG OF FOUR.', 'TEAL SEES FOR YOU.', 'ORANGE HIDES.'],
    brief: 'The fog is back. Your teal ally lights up the squares near it, so it is also your eyes. The enemy has a treasury.',
    goal: 'Capture both enemy Kings.', goalShort: 'Capture both enemy Kings.',
    news: [{ k: 'eye', t: 'Shared sight', d: 'Teal pieces see two squares, just like yours. What they see, you see.' }],
    steps: [{ a: '#obj', title: 'Shared sight', t: 'Move toward the left flank to share sight with teal. The right side is orange, so scout it with care.', w: 'next' }]
  }),
  mk(98, {
    name: 'Four Corners', sub: 'Boss: everyone against everyone',
    ownRows: 2,
    map: ['........', '........', '..C..C..', '...^^...', '........', '..C..C..', '........', '........'],
    pcs: ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'],
    pcs4: ['........', '........', '........', 'rn......', 'kb......', '........', '........', '........'],
    pcs5: ['........', '........', '........', '......nr', '......bk', '........', '........', '........'],
    zones: { 4: [3, 0, 4, 1], 5: [3, 6, 4, 7] },
    king: true, dom: 0.45, income: true, dbl: true, promo: 'q', maxRounds: 60, enemyPowers: true, ewallet: 55, grant: 150,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], waves: { every: 7, n: 1 },
    hype: ['FOUR CORNERS.', 'EVERYONE AGAINST EVERYONE.', 'LAST CROWN STANDING.'],
    brief: 'Four armies, four Kings and four cities. Nobody is on your side. A new enemy pawn arrives every seven turns and the enemy has a deep treasury.',
    goal: 'Capture every enemy King, or hold 45% of the land.', goalShort: 'All three Kings, or 45% of the land.',
    news: [{ k: 'bolt', t: 'Reinforcements', d: 'A new enemy pawn appears every 7 turns.' }, { k: 'target', t: 'Three Kings', d: 'The enemy, violet and orange each have a King. Take all three, or take the land.' }],
    steps: [{ a: '#obj', title: 'Boss fight', t: 'This is a best of 3. Let the other armies hurt each other. Take cities, then pick your target.', w: 'next' }]
  }),

  /* ===================== Confrontation 15: Joint Chiefs and Superpower ===================== */
  mk(99, {
    name: 'Joint Chiefs', sub: 'Air, land and radar, two against two',
    role: 'war', ai: { d: 2, noise: 14 },
    ownRows: 2,
    map: ['........', '........', '..T..C..', '...c....', '....c...', '..C..T..', '........', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    pcs4: ['........', '........', '........', '........', 'rk......', 'bj......', '........', '........'],
    pcs5: ['........', '........', '......jb', '......kr', '........', '........', '........', '........'],
    zones: { 4: [4, 0, 5, 1], 5: [2, 6, 3, 7] },
    teams: { 4: 1, 5: 2 },
    king: true, dom: 0.55, income: true, dbl: true, promo: 'q', maxRounds: 60, enemyPowers: true, ewallet: 45, grant: 150,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'],
    hype: ['JOINT CHIEFS.', 'TWO AGAINST TWO.', 'ALL THE WAY UP.'],
    brief: 'Jets, towers, clouds and cities, with a teal ally and an orange enemy ally. Capture both enemy Kings, or hold more than half of the land with your ally.',
    goal: 'Capture both enemy Kings, or hold 55% of the land with your ally.', goalShort: 'Both Kings, or 55% with your ally.',
    news: [{ k: 'j', t: 'Joint war', d: 'Everything you learned works together here. Your ally also flies Jets.' }],
    steps: [{ a: '#obj', title: 'Joint command', t: 'Land held by teal counts as yours. Orange land counts for the enemy.', w: 'next' }]
  }),
  mk(100, {
    name: 'Superpower', sub: 'Final: three armies against you',
    role: 'boss', slot: 7, bo: 3, ai: { d: 2, noise: 0 },
    ownRows: 2,
    map: ['........', '.C....C.', '..T..T..', '...cc...', '...cc...', '..T..T..', '.C....C.', '........'],
    pcs: ['rjbqkbjr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RJBQKBJR'],
    pcs4: ['........', '........', '........', 'rn......', 'kb......', '........', '........', '........'],
    pcs5: ['........', '........', '........', '......nr', '......bk', '........', '........', '........'],
    zones: { 4: [3, 0, 4, 1], 5: [3, 6, 4, 7] },
    king: true, dom: 0.45, income: true, dbl: true, promo: 'q', maxRounds: 70, enemyPowers: true, ewallet: 60, grant: 170,
    powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz', 'annex'], waves: { every: 6, n: 1 },
    hype: ['SUPERPOWER.', 'THREE ARMIES AGAINST YOU.', 'THE LAST CROWN.'],
    brief: 'The final battle. Jets, towers, clouds and cities. The enemy, violet and orange all fight you, and a new enemy pawn arrives every six turns.',
    goal: 'Capture every enemy King, or hold 45% of the land.', goalShort: 'All three Kings, or 45% of the land.',
    news: [{ k: 'flag', t: 'The final', d: 'Every rule in the game is in play. Best of 3 games.' }],
    steps: [{ a: '#obj', title: 'The last battle', t: 'This is a best of 3. Use your Jets to strike the weak side, and your towers to keep them safe.', w: 'next' }]
  })
];

/* Two-player boards. Each one is a mission map that is the same for both sides, with its own turn limit and the same coins for both players.
   They are not missions: they earn no stars and never touch the campaign save. */
const duel = (n, o) => Object.assign({}, LEVELS[n - 1], { pvp: true, bo: 1, steps: [], waves: null, enemyPowers: false }, o);
const DUELS = [
  duel(10, {
    name: 'Quick clash', sub: '5 by 5, up to 16 turns', maxRounds: 16, grant: 50, powers: ['reinforce', 'fortify'],
    goal: 'Capture the other King. If the turns run out, more land wins.',
    news: [{ k: 'k', t: 'Win', d: 'Capture the other King.' }, { k: 'city', t: 'Cities', d: 'Each city pays 2 coins every turn.' }, { k: 'armory', t: 'Armory', d: 'Reinforce and Fortify are on sale. You both start with 50 coins.' }]
  }),
  duel(17, {
    name: 'Two cities', sub: '6 by 6, up to 24 turns', maxRounds: 24, grant: 60, powers: ['reinforce', 'fortify'],
    goal: 'Capture the other King. If the turns run out, more land wins.',
    news: [{ k: 'k', t: 'Win', d: 'Capture the other King.' }, { k: 'city', t: 'Cities', d: 'Each city pays 2 coins every turn.' }, { k: 'armory', t: 'Armory', d: 'Reinforce and Fortify are on sale. You both start with 60 coins.' }]
  }),
  duel(23, {
    name: 'Mountain pass', sub: '6 by 6, up to 24 turns', maxRounds: 24, grant: 60, powers: ['reinforce', 'fortify', 'airstrike'],
    goal: 'Capture the other King. If the turns run out, more land wins.',
    news: [{ k: 'k', t: 'Win', d: 'Capture the other King.' }, { k: 'mount', t: 'Mountains', d: 'Only Knights can jump them. Nobody can claim them.' }, { k: 'armory', t: 'Armory', d: 'Airstrike is on sale too. You both start with 60 coins.' }]
  }),
  duel(33, {
    name: 'Full war', sub: '8 by 8, up to 40 turns', maxRounds: 40, grant: 80, powers: ['reinforce', 'fortify', 'airstrike', 'mobilize', 'blitz'],
    goal: 'Capture the other King, or hold 60% of the land.',
    news: [{ k: 'k', t: 'Win', d: 'Capture the other King, or hold 60% of the land.' }, { k: 'mount', t: 'Central wall', d: 'Only the middle gap and the edges are open.' }, { k: 'flag', t: 'Regions', d: 'Own 80% of a region for bonus coins every turn.' }, { k: 'armory', t: 'Armory', d: 'Every power except Annex is on sale. You both start with 80 coins.' }]
  })
];
