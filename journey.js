/* chesQwest journey: after a win, your commander walks across the mission map from the finished mission to the next one.
   JOURNEY.go(from, to, then) plays it on the open map and then calls then(). from and to are places in LEVELS (0 = mission 1).
   A tap, Escape or Skip goes to then() at once. JOURNEY.can() is false when the system asks for reduced motion. */
const JOURNEY = (() => {
  const DEPART = 450, WALK = 1300, FAR = 2100, ARRIVE = 700;      /* milliseconds. FAR = a walk into the next theatre */
  const TROOP = ['n', 'p', 'p'];                                  /* the pieces that follow the commander */
  const smooth = x => x * x * (3 - 2 * x), limit = x => x < 0 ? 0 : x > 1 ? 1 : x;
  let end = null;                                                 /* ends the running journey */

  /* the same curve as the road that renderMap() draws between two missions */
  function curve(a, b) {
    const my = (a.y + b.y) / 2;
    return {
      d: 'M' + a.x + ' ' + a.y + ' C' + a.x + ' ' + my + ' ' + b.x + ' ' + my + ' ' + b.x + ' ' + b.y,
      at(u) {
        const v = 1 - u, p = v * v * v, q = 3 * v * v * u, r = 3 * v * u * u, s = u * u * u;
        return { x: (p + q) * a.x + (r + s) * b.x, y: p * a.y + (q + r) * my + s * b.y };
      }
    };
  }

  function go(from, to, then) {
    if (end) return;
    const screen = $('#scr-map'), box = $('#map-list'), A = box.querySelector('[data-i="' + from + '"]'), B = box.querySelector('[data-i="' + to + '"]');
    if (!A || !B) { then(); return; }
    const L = LEVELS[to], far = LEVELS[from].act !== L.act, walk = far ? FAR : WALK, total = DEPART + walk + ARRIVE;
    const road = far ? null : A.parentElement.querySelectorAll('.lane path')[[...A.parentElement.querySelectorAll('.node')].indexOf(A)];
    const paved = !!road && road.classList.contains('done');
    let frame = 0, timer = 0, began = 0, set = false, arrived = false, a, b, path;

    /* the page behind: the next mission still waits in the mist, and the road to it is not paved yet */
    B.classList.remove('unlocked');
    if (!(P.stars[to] > 0)) B.classList.add('awaits');            /* a replay leads to a mission that is already open */
    box.classList.add('marching');
    if (paved) road.classList.remove('done');
    STORY?.veil(L.n, true);
    screen.inert = true;

    const layer = h('div', 'journey');
    layer.innerHTML = '<div class="jr-say" role="status"><small>' + (far ? 'New theatre: ' + ACTS[L.act - 1].name : 'Next mission') + '</small><b>Mission ' + L.n + ': ' + L.name + '</b></div>' +
      '<button type="button" class="fo-skip" aria-label="Skip. Next: mission ' + L.n + ', ' + L.name.replace(/"/g, '&quot;') + '">Skip</button>';
    const march = h('div', 'jr-march');
    march.setAttribute('aria-hidden', 'true');
    march.innerHTML = '<svg><path class="jr-dots"/><path class="jr-road" pathLength="100"/></svg>' + TROOP.map(t => '<span class="jr-man">' + pieceSVG(t) + '</span>').join('') + '<span class="jr-you">' + avatarHTML() + '</span>';
    const men = [...march.querySelectorAll('.jr-man')], you = march.querySelector('.jr-you'), paint = march.querySelector('.jr-road');

    const place = (el, u, hop) => {
      const p = path.at(limit(u));
      el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + (p.y - hop).toFixed(1) + 'px)';
      el.style.opacity = u > 0 || el === you ? 1 : 0;
    };
    const look = y => { screen.scrollTop = box.offsetTop + y - screen.clientHeight * .56; };
    /* the centre of a badge in the map. Layout positions: the map zooms in when it opens, and a measured box would be off by that zoom. */
    const centre = node => ({ x: node.parentElement.offsetLeft + node.offsetLeft, y: node.parentElement.offsetTop + node.offsetTop });
    function prepare() {
      a = centre(A); b = centre(B); path = curve(a, b);
      march.querySelectorAll('.jr-dots, .jr-road').forEach(p => p.setAttribute('d', path.d));
      box.appendChild(march);
      place(you, 0, 0); men.forEach(m => place(m, 0, 0));
      paint.style.strokeDashoffset = 100;
      A.classList.add('justwon');
      sfx('whoosh');
    }
    function reach() {
      arrived = true;
      B.classList.remove('awaits'); B.classList.add('unlocked');
      if (paved) road.classList.add('done');
      STORY?.veil(L.n, false);
      sfx('coin');
    }
    function draw(ms) {
      const t = ms - began, u = smooth(limit((t - DEPART) / walk)), going = u > 0 && u < 1;
      place(you, u, going ? Math.abs(Math.sin(t / 95)) * 5 : 0);
      men.forEach((m, i) => place(m, u - (far ? .07 : .13) * (i + 1), going ? Math.abs(Math.sin(t / 95 + i + 1)) * 4 : 0));
      paint.style.strokeDashoffset = 100 - 100 * u;
      look(a.y + (b.y - a.y) * u);
      if (u >= 1 && !arrived) reach();
    }
    function step() {
      frame = 0;
      const ms = performance.now();
      if (ms - began >= total) { finish(); return; }
      draw(ms);
      frame = requestAnimationFrame(step);
    }
    /* the curtain still covers the screen: stand at the finished mission until it opens */
    function wait() {
      if (!set) { set = true; prepare(); }
      look(a.y);
      if ($('.curtain:not(.out)')) { timer = setTimeout(wait, 80); return; }
      layer.querySelector('.fo-skip').focus({ preventScroll: true });
      began = performance.now();
      timer = setTimeout(finish, total + 900);                    /* a page that is not on screen gets no frames */
      step();
    }
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); } };
    function finish() {
      if (!end) return;
      end = null;
      cancelAnimationFrame(frame); clearTimeout(timer);
      window.removeEventListener('keydown', key, true);
      if (!arrived) { B.classList.remove('awaits'); if (paved) road.classList.add('done'); STORY?.veil(L.n, false); }
      A.classList.remove('justwon'); box.classList.remove('marching');
      look(b.y);
      march.remove(); layer.remove();
      screen.inert = false;
      then();
    }
    end = finish;
    layer.onclick = finish;
    window.addEventListener('keydown', key, true);
    document.body.appendChild(layer);
    wait();
  }

  return { can: () => !reducedMotion.matches, go, skip() { end?.(); }, get on() { return !!end; } };
})();
