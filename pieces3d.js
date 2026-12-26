/* Sculpted board pieces for the classic Three.js r128 build. */
(function () {
  'use strict';

  const sideVars = [null, '--me', '--foe', null, '--c4', '--c5'];
  const pieces = new Map(), seen = new WeakSet();
  const contextOptions = { alpha: true, antialias: true, premultipliedAlpha: true };
  const pieceScale = 1.27;
  let T, board, wrap, layer, canvas, renderer, scene, camera, observer, motion;
  let models, materials, shieldGeometry, shieldMaterial, ringGeometry, glowGeometry;
  let ringMaterial, glowMaterial, cssMatrix, clipMatrix, eye, point, lean;
  let auraGeometry, auraMaterial, battleResult;
  let shadowGeometry, shadowMaterial, dust, shotFrom = null;
  let flagSource = '', flagImage;
  const flagMap = { value: null }, hasFlag = { value: false };
  let lost = false, errors = 0, contextFailures = 0, permanent = false, badgeLayer = null, retryTimer = 0;
  let enabled = false, failed = false, frameId = 0, cameraDirty = true, stateDirty = true, animating = false;
  let width = 0, height = 0, boardWidth = 0, boardHeight = 0, cs = 0, dpr = 0, transform = '';

  function sculpt(type) {
    const parts = [];
    /* trim = 1 paints the part gold, whatever the army or flag colour is */
    const add = (geometry, shade = 1, trim = 0) => parts.push({ geometry, shade, trim });
    const box = (w, l, h, x, y, z, shade = 1, trim = 0) => add(new T.BoxGeometry(w, l, h).translate(x, y, z), shade, trim);
    const ball = (r, x, y, z, shade = 1, trim = 0) => add(new T.SphereGeometry(r, 28, 18).translate(x, y, z), shade, trim);
    const hoop = (r, tube, z, shade = 1, trim = 1) => add(new T.TorusGeometry(r, tube, 10, 44).translate(0, 0, z), shade, trim);
    const cylinder = (top, bottom, h, x, y, z, shade = 1, segments = 28, trim = 0) => {
      add(new T.CylinderGeometry(top, bottom, h, segments).rotateX(Math.PI / 2).translate(x, y, z), shade, trim);
    };
    /* cut every corner of a turned profile twice, so edges catch the light as a rounded bevel */
    const rounded = (points, cut) => points.flatMap((p, i) => {
      if (i === 0 || i === points.length - 1) return [p];
      const a = points[i - 1], b = points[i + 1], mix = (q, w) => [p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w];
      return [mix(a, cut), mix(b, cut)];
    });
    const lathe = (profile, shade = 1) => {
      const geometry = new T.LatheGeometry(rounded(rounded(profile, .2), .25).map(([r, z]) => new T.Vector2(r, z)), 48).rotateX(Math.PI / 2);
      add(geometry, shade);
      return geometry;
    };
    const extrude = (shape, depth, bevel = 0, thick = bevel) => new T.ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelThickness: thick, bevelSize: bevel, bevelSegments: 4, curveSegments: 14
    });
    const polygon = points => new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const foot = [[0, .031], [.249, .031], [.261, .057], [.257, .089], [.231, .121], [.189, .145]];
    const body = profile => lathe(foot.concat(profile));
    const taper = (z, r) => [[.156, .176], [r, z - .20], [r + .009, z - .108],
      [.158, z - .066], [.194, z - .042], [.190, z - .014], [.158, z], [0, z]];

    // Bright army-coloured rim on every plinth. Mobile units get a lower pedestal.
    cylinder(.274, .281, .032, 0, 0, .016, 1, 48);
    if (type >= 1 && type <= 6) hoop(.216, .011, .129);
    switch (type) {
      case 0: { // Jet
        cylinder(.094, .21, .09, 0, 0, .077, .67);
        cylinder(.062, .079, .205, 0, 0, .220, .70, 20);
        hoop(.2, .011, .05);
        const fuselage = [[0, -.356], [.051, -.35], [.068, -.28], [.082, .02],
          [.066, .212], [.032, .349], [0, .412]];
        add(new T.LatheGeometry(rounded(fuselage, .25).map(([r, y]) => new T.Vector2(r, y)), 32).translate(0, 0, .37));
        add(extrude(polygon([[0, .20], [-.32, -.22], [-.285, -.254], [0, -.193], [.285, -.254], [.32, -.22]]), .027)
          .translate(0, 0, .333), .83);
        add(extrude(polygon([[-.153, -.36], [-.124, -.27], [.124, -.27], [.153, -.36]]), .021)
          .translate(0, 0, .378), .77);
        add(extrude(polygon([[-.355, .40], [-.330, .61], [-.277, .60], [-.195, .40]]), .024)
          .translate(0, 0, -.012).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), .83);
        add(new T.SphereGeometry(.068, 24, 14).scale(.76, 1.8, .68).translate(0, .084, .424), .3);
        for (const x of [-.205, .205]) {   // missiles under the wings, and the engine ring
          add(new T.CylinderGeometry(.017, .017, .2, 12).translate(x, -.06, .312), .62);
          add(new T.ConeGeometry(.017, .05, 12).translate(x, .065, .312), 1, 1);
        }
        add(new T.TorusGeometry(.053, .011, 8, 28).rotateX(Math.PI / 2).translate(0, -.35, .37), 1, 1);
        add(new T.ConeGeometry(.024, .07, 16).translate(0, .392, .37), 1, 1);
        break;
      }
      case 1: // Pawn
        body(taper(.439, .096));
        ball(.139, 0, 0, .527);
        hoop(.166, .014, .412);
        break;
      case 2: { // Knight
        body([[.157, .173], [.137, .208], [.162, .234], [.167, .265], [.148, .285], [0, .285]]);
        // The profile's horizontal axis becomes board-up, and its extrusion spans the square left to right.
        const horse = new T.Shape();
        horse.moveTo(-.169, .28);
        horse.quadraticCurveTo(-.272, .48, -.180, .683);
        horse.lineTo(-.146, .743); horse.lineTo(-.157, .897); horse.lineTo(-.065, .814);
        horse.lineTo(.002, .878); horse.lineTo(.017, .77);
        horse.quadraticCurveTo(.144, .751, .163, .652);
        horse.lineTo(.262, .531); horse.quadraticCurveTo(.270, .488, .210, .455);
        horse.lineTo(.155, .454); horse.lineTo(.058, .542);
        horse.quadraticCurveTo(-.013, .534, -.025, .456);
        horse.lineTo(.098, .28); horse.closePath();
        add(extrude(horse, .096, .02, .052).translate(0, 0, -.048).rotateX(Math.PI / 2).rotateZ(Math.PI / 2));
        ball(.023, -.097, .08, .677, .12);
        ball(.023, .097, .08, .677, .12);
        hoop(.158, .014, .286);
        add(new T.BoxGeometry(.214, .02, .2).rotateX(-.12).translate(0, .168, .552), 1, 1);   // noseband and cheek straps
        for (const x of [-.1, .1]) add(new T.BoxGeometry(.014, .02, .2).rotateX(.95).translate(x, .083, .605), 1, 1);
        add(knightMane(), .71);
        break;
      }
      case 3: { // Bishop
        body(taper(.51, .095));
        // Two closed lathe surfaces leave a recessed, slanted cut around the mitre.
        const slant = new T.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, .32, 0, 1, 0, 0, 0, 0, 1);
        lathe([[0, .5], [.082, .5], [.139, .578], [.145, .639], [.124, .701], [0, .701]]).applyMatrix4(slant);
        lathe([[0, .724], [.114, .724], [.086, .777], [.052, .833], [.021, .854], [0, .854]]).applyMatrix4(slant);
        cylinder(.079, .094, .09, 0, 0, .712, .41);
        ball(.045, 0, 0, .868, 1, 1);
        hoop(.166, .014, .482);
        break;
      }
      case 4: { // Rook
        body([[.172, .18], [.159, .227], [.161, .489], [.182, .544], [.219, .570],
          [.220, .627], [.148, .627], [.145, .569], [0, .569]]);
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          add(new T.BoxGeometry(.086, .088, .1).translate(.176, 0, .667).rotateZ(a), .9);
        }
        for (let i = 0; i < 4; i++) add(new T.BoxGeometry(.02, .034, .11).translate(.155, 0, .395).rotateZ(Math.PI / 4 + i * Math.PI / 2), .16);
        hoop(.176, .015, .527);
        hoop(.166, .012, .235);
        break;
      }
      case 5: { // Queen
        body([[.151, .198], [.101, .308], [.098, .474], [.118, .581], [.175, .615],
          [.173, .650], [.14, .672], [.196, .761], [.158, .780], [.105, .723], [0, .723]]);
        for (let i = 0; i < 7; i++) {
          const a = i * 2 * Math.PI / 7;
          const x = .16 * Math.cos(a), y = .16 * Math.sin(a);
          add(new T.ConeGeometry(.051, .13, 14).rotateX(Math.PI / 2).rotateY(.21).translate(.159, 0, .81).rotateZ(a), .88);
          add(new T.SphereGeometry(.027, 14, 10).translate(x * 1.08, y * 1.08, .874), 1, 1);
        }
        ball(.069, 0, 0, .849, 1, 1);
        hoop(.172, .014, .632);
        hoop(.106, .01, .33);
        break;
      }
      case 6: // King
        body([[.154, .199], [.108, .321], [.106, .481], [.14, .578], [.188, .606],
          [.190, .646], [.142, .679], [.106, .715], [.063, .757], [0, .757]]);
        const cross = polygon([[-.03, .74], [.03, .74], [.026, .862], [.108, .85], [.108, .926], [.026, .914], [.04, .985], [-.04, .985],
          [-.026, .914], [-.108, .926], [-.108, .85], [-.026, .862]]);
        add(extrude(cross, .044, .009, .012).translate(0, 0, -.022).rotateX(Math.PI / 2), 1, 1);
        hoop(.187, .015, .626);
        hoop(.114, .01, .335);
        break;
      case 7: // Artillery
        box(.33, .44, .11, 0, -.035, .129, .72);
        box(.25, .235, .145, 0, .002, .234);
        for (const x of [-.192, .192]) {
          add(new T.TorusGeometry(.12, .027, 12, 36).rotateY(Math.PI / 2).translate(x, -.07, .177), .3);
          for (let i = 0; i < 4; i++) add(new T.BoxGeometry(.028, .022, .23).rotateX(i * Math.PI / 4).translate(x, -.07, .177), .78);
          add(new T.CylinderGeometry(.04, .04, .072, 20).rotateZ(Math.PI / 2).translate(x, -.07, .177), 1, 1);
        }
        add(new T.BoxGeometry(.33, .026, .2).rotateX(-.2).translate(0, .1, .318), .92);
        add(new T.CylinderGeometry(.045, .072, .61, 28).rotateX(.45).translate(0, .165, .404));
        add(new T.CylinderGeometry(.062, .062, .07, 28).rotateX(.45).translate(0, .426, .53), 1, 1);
        add(new T.CylinderGeometry(.068, .068, .03, 28).rotateX(.45).translate(0, .19, .416), 1, 1);
        add(new T.CylinderGeometry(.036, .036, .012, 20).rotateX(.45).translate(0, .458, .546), .08);
        break;
      case 8: // Fleet
        hull([[-.131, -.363], [.131, -.363], [.189, -.233], [.170, .194], [.109, .336], [0, .455],
          [-.109, .336], [-.170, .194], [-.189, -.233]], .064, .161, .033);
        box(.226, .24, .123, 0, .02, .33);
        box(.235, .136, .058, 0, .096, .422, .77);
        cylinder(.043, .058, .167, 0, -.088, .475, .70, 12);
        cylinder(.051, .051, .026, 0, -.088, .559, .47, 24);
        cylinder(.051, .051, .02, 0, -.088, .515, 1, 24, 1);
        cylinder(.072, .087, .048, 0, .247, .28, .85, 24);
        cylinder(.066, .08, .048, 0, -.25, .28, .85, 24);
        for (const x of [-.026, .026]) {
          add(new T.CylinderGeometry(.013, .017, .15, 14).rotateX(.14).translate(x, .325, .312), .34);
          add(new T.CylinderGeometry(.013, .017, .13, 14).rotateX(-.14).translate(x, -.325, .31), .34);
        }
        cylinder(.008, .012, .24, 0, .09, .56, .6, 10);
        box(.13, .012, .012, 0, .09, .63, 1, 1);
        for (const x of [-.06, 0, .06]) box(.034, .012, .026, x, .168, .425, .1);
        break;
      case 9: // Barge
        hull([[-.159, -.389], [.159, -.389], [.223, -.302], [.223, .281], [.150, .395],
          [-.150, .395], [-.223, .281], [-.223, -.302]], .066, .132, .035);
        box(.281, .172, .253, 0, -.242, .338);
        box(.308, .191, .048, 0, -.242, .486, .69);
        for (const y of [-.046, .101, .248]) {
          box(.137, .13, .124, -.081, y, .282, .72);
          box(.137, .13, .148, .081, y, .294, .89);
        }
        cylinder(.02, .026, .09, .087, -.244, .55, .62, 14);
        for (const x of [-.07, 0, .07]) box(.044, .012, .05, x, -.152, .41, .12);
        add(new T.BoxGeometry(.3, .02, .14).rotateX(-.35).translate(0, .392, .3), .6);
        for (const x of [-.217, .217]) box(.012, .5, .02, x, -.02, .222, 1, 1);
        break;
    }
    const geometry = mergeParts(parts, type);
    const { min, max } = geometry.boundingBox;
    const limit = .5 / pieceScale;
    const sx = Math.min(1, 2 * limit / (max.x - min.x));
    const sy = Math.min(1, 2 * limit / (max.y - min.y));
    const fit = (low, high, scale) => Math.max(-limit - low * scale, Math.min(0, limit - high * scale));
    const x = fit(min.x, max.x, sx), y = fit(min.y, max.y, sy);
    if (x || y || sx < 1 || sy < 1) geometry.scale(sx, sy, 1).translate(x, y, 0);
    return geometry;

    function hull(points, z, depth, bevel) {
      add(extrude(polygon(points), depth, bevel).translate(0, 0, z), .68);
      add(extrude(polygon(points.map(([x, y]) => [x * .91, y * .94])), .018).translate(0, 0, z + depth + bevel));
    }

    function knightMane() {
      const mane = polygon([[-.160, .748], [-.218, .697], [-.259, .601], [-.265, .480],
        [-.224, .368], [-.172, .376], [-.197, .497], [-.188, .647], [-.115, .727]]);
      return extrude(mane, .172, .014).translate(0, 0, -.086).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
    }
  }

  // Bake one indexed mesh per type. Vertex brightness keeps the accents in the same draw call as the body.
  function mergeParts(parts, type) {
    let vertices = 0, indices = 0;
    for (const { geometry } of parts) {
      const count = geometry.attributes.position.count;
      vertices += count;
      indices += geometry.index ? geometry.index.count : count;
    }
    const positions = new Float32Array(3 * vertices), normals = new Float32Array(3 * vertices);
    const colors = new Float32Array(3 * vertices), index = new Uint16Array(indices), gold = new Float32Array(vertices);
    let vertex = 0, element = 0;
    for (const { geometry, shade, trim } of parts) {
      const { position, normal } = geometry.attributes;
      positions.set(position.array, 3 * vertex);
      normals.set(normal.array, 3 * vertex);
      colors.fill(shade, 3 * vertex, 3 * (vertex + position.count));
      gold.fill(trim, vertex, vertex + position.count);
      if (geometry.index) {
        for (const i of geometry.index.array) index[element++] = vertex + i;
      } else {
        for (let i = 0; i < position.count; i++) index[element++] = vertex + i;
      }
      vertex += position.count;
      geometry.dispose();
    }
    const merged = new T.BufferGeometry();
    merged.setAttribute('position', new T.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new T.BufferAttribute(normals, 3));
    merged.setAttribute('color', new T.BufferAttribute(colors, 3));
    merged.setAttribute('cqTrim', new T.BufferAttribute(gold, 1));
    merged.setIndex(new T.BufferAttribute(index, 1));
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    // Project across the front of tall pieces and the top of vehicles, excluding the plinth.
    const top = type === 0 || type >= 7;
    const abovePlinth = top ? .12 : .19;
    let left = Infinity, right = -Infinity, low = Infinity, high = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      if (positions[i + 2] < abovePlinth) continue;
      const x = positions[i], v = positions[i + (top ? 1 : 2)];
      left = Math.min(left, x); right = Math.max(right, x);
      low = Math.min(low, v); high = Math.max(high, v);
    }
    const uv = new Float32Array(2 * vertices);
    for (let i = 0; i < vertices; i++) {
      uv[2 * i] = (positions[3 * i] - left) / (right - left);
      uv[2 * i + 1] = (positions[3 * i + (top ? 1 : 2)] - low) / (high - low);
    }
    merged.setAttribute('cqFlagUv', new T.BufferAttribute(uv, 2));
    return merged;
  }

  function setupRenderer() {
    T = window.THREE;
    if (!T || !window.DOMMatrixReadOnly) { permanent = true; return false; }
    canvas = document.createElement('canvas');
    canvas.id = 'pieces3d';
    canvas.setAttribute('aria-hidden', 'true');
    const context = canvas.getContext('webgl2', contextOptions) || canvas.getContext('webgl', contextOptions);
    if (!context || context.isContextLost()) return false;
    renderer = new T.WebGLRenderer({ canvas, context, ...contextOptions });
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.setClearColor(0x000000, 0);
    // A lost context is not fatal: show the coins, keep the canvas, and rebuild when the browser restores it.
    // Ignore events from an old, detached canvas: only the current canvas may mark the renderer as lost.
    const own = canvas;
    canvas.addEventListener('webglcontextlost', event => {
      if (own !== canvas) return;
      event.preventDefault();
      lost = true;
      deactivate();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      if (own !== canvas) return;
      lost = false;
      releaseGpu();
      if (enabled) { stateDirty = true; refreshCamera(); }
    });
    scene = new T.Scene();
    camera = new T.Camera();
    camera.matrixAutoUpdate = false;
    cssMatrix = new T.Matrix4();
    clipMatrix = new T.Matrix4();
    eye = new T.Vector3();
    point = new T.Vector3();
    lean = new T.Quaternion();

    const key = new T.DirectionalLight(0xfff0d6, 1.02);
    key.position.set(-3, 4, 7);
    scene.add(key, new T.HemisphereLight(0xe5efff, 0x8e8a94, .6), new T.AmbientLight(0xffffff, .16));
    models = Array.from({ length: 10 }, (_, type) => sculpt(type));
    materials = sideVars.map((_, side) => side === 0 ? null : makeMaterial(side === 1));
    loadFlag();
    shieldGeometry = new T.SphereGeometry(1, 36, 22);
    shieldMaterial = new T.MeshBasicMaterial({ color: 0x55bfff, opacity: .21, transparent: true, depthWrite: false });
    ringGeometry = new T.RingGeometry(.374, .398, 56);
    glowGeometry = new T.RingGeometry(.35, .425, 56);
    ringMaterial = new T.MeshBasicMaterial({ color: 0xffffff });
    glowMaterial = new T.MeshBasicMaterial({ color: 0xc4ecff, opacity: .32, transparent: true, depthWrite: false });
    auraGeometry = new T.PlaneGeometry(2.1, 2.1);
    auraMaterial = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { intensity: { value: 0 } },
      vertexShader: 'varying vec2 coord; void main() { coord = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float intensity; varying vec2 coord;
        void main() {
          float r = length(coord);
          float rim = 1.0 - smoothstep(0.0, 0.22, abs(r - 0.67));
          float glow = (1.0 - smoothstep(0.32, 1.0, r)) * 0.45;
          gl_FragColor = vec4(1.0, 0.71, 0.14, intensity * (glow + rim * 0.48));
        }`
    });
    shadowGeometry = new T.PlaneGeometry(1.12, 1.12);
    shadowMaterial = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 coord; void main() { coord = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 coord; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.5 * (1.0 - smoothstep(0.3, 1.0, length(coord)))); }'
    });
    dust = makeDust();
    scene.add(dust.points);
    wrap.appendChild(canvas);
    badgeLayer = document.createElement('div');
    badgeLayer.className = 'pieces3d-badges';
    badgeLayer.setAttribute('aria-hidden', 'true');
    wrap.appendChild(badgeLayer);
    return true;
  }

  function clearFlagTexture() {
    flagImage = null;
    flagMap.value?.dispose();
    flagMap.value = null;
    hasFlag.value = false;
  }

  function loadFlag() {
    clearFlagTexture();
    if (!flagSource) return;
    try {
      const image = new Image();
      flagImage = image;
      image.onload = () => {
        if (flagImage !== image) return;
        flagImage = null;
        try {
          const surface = document.createElement('canvas');
          surface.width = surface.height = 128;
          surface.getContext('2d').drawImage(image, 0, 0, surface.width, surface.height);
          flagMap.value = new T.CanvasTexture(surface);
          hasFlag.value = true;
          stateDirty = true;
          requestFrame();
        } catch (_) { clearFlagTexture(); }
      };
      image.onerror = () => { if (flagImage === image) clearFlagTexture(); };
      image.src = flagSource;
    } catch (_) { clearFlagTexture(); }
  }

  function makeMaterial(player) {
    const material = new T.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x1c1c1c });
    // The view matrix is identity. Derive the physical view direction from the CSS perspective eye.
    material.onBeforeCompile = shader => {
      shader.uniforms.cqEye = { value: eye };
      shader.vertexShader = 'attribute float cqTrim; varying float cqGold; varying float cqBase;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncqGold = cqTrim; cqBase = position.z;');
      shader.fragmentShader = 'uniform vec3 cqEye; varying float cqGold; varying float cqBase;\n' + shader.fragmentShader
        /* the view matrix is identity, so -vViewPosition.z is the height above the board: a sinking piece is cut off there */
        .replace('void main() {', 'void main() {\nif (vViewPosition.z > 0.75) discard;')
        .replace('#include <lights_fragment_begin>',
          T.ShaderChunk.lights_fragment_begin.replace('normalize( vViewPosition )', 'normalize( cqEye + vViewPosition )'))
        .replace('#include <specularmap_fragment>', `#include <specularmap_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .36, .035), cqGold);
          diffuseColor.rgb *= mix(.7, 1.0, smoothstep(.0, .3, cqBase));`)
        .replace('#include <envmap_fragment>', `
          vec3 cqView = normalize(cqEye + vViewPosition);
          vec3 cqBounce = reflect(-cqView, normal);
          /* a painted studio: dark floor, warm sky, one bright window */
          float cqSky = smoothstep(-.15, .95, cqBounce.z);
          float cqWindow = smoothstep(.80, .93, dot(cqBounce, normalize(vec3(-.55, .35, .76))));
          vec3 cqStudio = mix(vec3(.05, .06, .09), vec3(.95, .93, .86), cqSky) + vec3(1.0, .95, .84) * cqWindow * 1.4;
          float cqEdge = pow(1.0 - clamp(dot(normal, cqView), 0.0, 1.0), 3.0);
          outgoingLight += mix(cqStudio * (.035 + .3 * cqEdge), min(cqStudio, vec3(1.25)) * vec3(.9, .5, .1) * (.3 + .3 * cqEdge), cqGold);`);
      if (!player) return;
      shader.uniforms.cqFlagMap = flagMap;
      shader.uniforms.cqHasFlag = hasFlag;
      const varying = 'varying vec3 cqFlagSurface;\n';
      shader.vertexShader = 'attribute vec2 cqFlagUv;\n' + varying + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ncqFlagSurface = vec3(cqFlagUv, position.z);');
      shader.fragmentShader = varying + 'uniform sampler2D cqFlagMap;\nuniform bool cqHasFlag;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', `
          if (cqHasFlag && cqFlagSurface.z > .12) {
            vec4 flag = sRGBToLinear(texture2D(cqFlagMap, cqFlagSurface.xy));
            diffuseColor.rgb = mix(diffuseColor.rgb, flag.rgb, flag.a * smoothstep(.12, .19, cqFlagSurface.z));
          }
          #include <color_fragment>`);
    };
    material.customProgramCacheKey = () => player ? 'cq-flag' : 'cq-army';
    return material;
  }

  function updateProjection() {
    const style = getComputedStyle(board);
    const nextTransform = style.transform;
    if (!cameraDirty && nextTransform === transform) return false;
    const wrapStyle = getComputedStyle(wrap);
    const nextWidth = parseFloat(wrapStyle.width), nextHeight = parseFloat(wrapStyle.height);
    boardWidth = parseFloat(style.width);
    boardHeight = parseFloat(style.height);
    cs = parseFloat(style.getPropertyValue('--cs'));
    if (!wrap.clientWidth || !wrap.clientHeight || !boardWidth || !boardHeight || !cs || nextTransform === 'none') return false;

    const css = new DOMMatrixReadOnly(nextTransform);
    const origin = style.transformOrigin.split(' ');
    const ox = boardWidth / 2 - parseFloat(origin[0]), oy = boardHeight / 2 - parseFloat(origin[1]);
    cssMatrix.fromArray(css.toFloat64Array());
    // Three's right-handed space has Y up. Convert Y to CSS board-down before applying the CSS matrix.
    cssMatrix.multiply(clipMatrix.set(1, 0, 0, ox, 0, -1, 0, oy, 0, 0, 1, 0, 0, 0, 0, 1));

    // Remove the transformed corner bounds to recover the layout centre to subpixel precision.
    // Both rectangles share the game's entrance animation, so cancel its scale as well.
    let minX = Infinity, minY = Infinity;
    for (let i = 0; i < 4; i++) {
      point.set((i & 1 ? .5 : -.5) * boardWidth, (i & 2 ? .5 : -.5) * boardHeight, 0).applyMatrix4(cssMatrix);
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
    }
    const rect = board.getBoundingClientRect(), wrapRect = wrap.getBoundingClientRect();
    const centreX = (rect.left - wrapRect.left) * nextWidth / wrapRect.width - minX;
    const centreY = (rect.top - wrapRect.top) * nextHeight / wrapRect.height - minY;
    // Multiply the centre offset by homogeneous W through matrix composition. Nearer CSS Z
    // reduces W, so (W - 1) / W provides monotonically decreasing depth inside the board frustum.
    clipMatrix.set(2 / nextWidth, 0, 0, 2 * centreX / nextWidth - 1,
      0, -2 / nextHeight, 0, 1 - 2 * centreY / nextHeight,
      0, 0, 0, 0,
      0, 0, 0, 1);
    camera.projectionMatrix.multiplyMatrices(clipMatrix, cssMatrix);
    const p = camera.projectionMatrix.elements, m = cssMatrix.elements;
    p[2] = m[3]; p[6] = m[7]; p[10] = m[11]; p[14] = m[15] - 1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const eyeScale = -1 / (m[3] * m[3] + m[7] * m[7] + m[11] * m[11]);
    eye.set(m[3] * eyeScale - ox, m[7] * eyeScale + oy, m[11] * eyeScale);

    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (width !== nextWidth || height !== nextHeight || dpr !== ratio) {
      renderer.setDrawingBufferSize(nextWidth, nextHeight, ratio);
      width = nextWidth;
      height = nextHeight;
      dpr = ratio;
    }
    transform = nextTransform;
    cameraDirty = false;
    return true;
  }

  function addPiece(node, type, side, x, y) {
    const group = new T.Group();
    const model = new T.Mesh(models[type], materials[side]);
    const ring = new T.Mesh(ringGeometry, ringMaterial), glow = new T.Mesh(glowGeometry, glowMaterial);
    const shield = new T.Mesh(shieldGeometry, shieldMaterial);
    const aura = new T.Mesh(auraGeometry, auraMaterial);
    const shadow = new T.Mesh(shadowGeometry, shadowMaterial);
    shadow.position.z = .004;
    shadow.renderOrder = -1;
    aura.position.z = .012;
    aura.visible = false;
    ring.position.z = .009;
    glow.position.z = .007;
    ring.visible = glow.visible = shield.visible = false;
    model.add(shield);
    group.add(shadow, model, glow, ring, aura);
    scene.add(group);
    /* act = the motion that plays now. vx, vy = where the piece is seen, so a new move can start from there. dx, dy = the way it faces. */
    return { node, group, model, ring, glow, shield, aura, shadow, type: -1, side, fromX: x, fromY: y, x, y, vx: x, vy: y,
      act: null, dx: 0, dy: 1, spawn: -Infinity, flash: -Infinity, death: -Infinity, fading: null, selected: false, selectedAt: -Infinity };
  }

  function removePiece(node, piece) {
    if (scene) scene.remove(piece.group);
    if (piece.badge) piece.badge.remove();
    if (piece.fading) piece.fading.dispose();
    pieces.delete(node);
  }

  function syncPieces(now) {
    const style = getComputedStyle(board);
    for (let side = 1; side <= 5; side++) {
      materials[side].color.set(side === 3 ? '#b8b2a2' : style.getPropertyValue(sideVars[side]).trim()).convertSRGBToLinear();
    }
    /* a dying piece plays to its end, also after the page has dropped its element */
    for (const [node, piece] of pieces) if (node.parentNode !== layer && piece.death === -Infinity) removePiece(node, piece);
    const arrived = new Map(), fallen = [];
    for (const node of layer.children) {
      if (!node.classList.contains('pc')) continue;
      const classes = node.classList;
      const fresh = !seen.has(node);
      seen.add(node);
      let piece = pieces.get(node);
      if (classes.contains('dead')) {
        if (piece && piece.death === -Infinity) {
          piece.death = now;
          fallen.push(piece);
          piece.fading = materials[piece.side].clone();
          piece.fading.onBeforeCompile = materials[piece.side].onBeforeCompile;
          piece.fading.customProgramCacheKey = materials[piece.side].customProgramCacheKey;
          piece.fading.transparent = true;
          piece.model.material = piece.fading;
          piece.ring.visible = piece.glow.visible = piece.shield.visible = false;
          piece.selected = false;
        }
        continue;
      }
      const type = Number(node.dataset.t);
      let side = 1;
      while (side < 5 && !classes.contains('s' + side)) side++;
      const x = Number(node.style.getPropertyValue('--x')) + .5;
      const y = Number(node.style.getPropertyValue('--y')) + .5;
      if (!piece) {
        piece = addPiece(node, type, side, x, y);
        if (fresh && classes.contains('spawn')) piece.spawn = now;
        pieces.set(node, piece);
      }
      if (piece.type !== type) {
        if (piece.type >= 0 && classes.contains('flash')) piece.flash = now;
        piece.type = type;
        piece.model.geometry = models[type];
        const { min, max } = models[type].boundingBox;
        const centre = max.z / 2 + .016;
        piece.shield.position.z = centre;
        piece.shield.scale.set(Math.max(.347, max.x + .053, .053 - min.x),
          Math.max(.347, max.y + .053, .053 - min.y), centre + .042);
      }
      piece.side = side;
      piece.model.material = materials[side];
      if (x !== piece.x || y !== piece.y) {
        piece.fromX = piece.vx;
        piece.fromY = piece.vy;
        piece.x = x;
        piece.y = y;
        begin(piece, 'move', now, x - piece.fromX, piece.fromY - y);
        arrived.set(x + ',' + y, piece);
      }
      piece.group.visible = !classes.contains('fog');
      const selected = classes.contains('sel');
      if (selected && !piece.selected) piece.selectedAt = now;
      piece.selected = selected;
      piece.ring.visible = piece.selected;
      piece.glow.visible = piece.selected || classes.contains('mover');
      piece.shield.visible = classes.contains('shield');
      piece.danger = classes.contains('danger');
      piece.burst = classes.contains('burst-piece') || classes.contains('result-king');
      piece.golden = classes.contains('result-winner');
      if (piece.burst) {
        const style = node.style;
        piece.burstX = Number(style.getPropertyValue('--burst-x'));
        piece.burstY = Number(style.getPropertyValue('--burst-y'));
        piece.burstZ = Number(style.getPropertyValue('--burst-z'));
        piece.spin = Number(style.getPropertyValue('--burst-spin')) * Math.PI / 180;
      }
    }
    if (fallen.length) settleFallen(fallen, arrived, now);
    shotFrom = null;
  }

  /* start a motion for a piece. dx, dy = the way it goes, with y pointing up the board. */
  function begin(piece, kind, now, dx, dy) {
    const far = Math.hypot(dx, dy);
    if (far > 0) { piece.dx = dx / far; piece.dy = dy / far; }
    piece.act = { kind, start: now, ms: MOTION.ms(piece.type, kind), hit: MOTION.hit(piece.type, kind), fired: false, trail: 0, target: null };
  }

  /* Work out who took each fallen piece. The victim stands until the blow lands, then falls away from it. */
  function settleFallen(fallen, arrived, now) {
    for (const victim of fallen) {
      let killer = arrived.get(victim.x + ',' + victim.y), kind = 'attack';
      if (!killer && shotFrom && shotFrom.tx === victim.x && shotFrom.ty === victim.y) {
        kind = 'fire';
        for (const piece of pieces.values()) if (piece.x === shotFrom.x && piece.y === shotFrom.y && piece.death === -Infinity) killer = piece;
      }
      /* an attacker in the fog must stay secret, so the fall does not show where it came from */
      if (!killer || !killer.group.visible) { victim.dx = 0; victim.dy = -1; continue; }
      begin(killer, kind, now, victim.x - (kind === 'fire' ? killer.x : killer.fromX), (kind === 'fire' ? killer.y : killer.fromY) - victim.y);
      killer.act.target = victim;
      victim.met = true;
      victim.dx = killer.dx; victim.dy = killer.dy;
      if (!motion.matches) victim.death = now + killer.act.hit;
    }
  }

  /* ---- Particles: one draw call. Each one is worked out from its age, so a slow frame never breaks the flight. ---- */
  const DUST = 260;
  function makeDust() {
    const geometry = new T.BufferGeometry(), attribute = (name, size) => {
      const a = new T.BufferAttribute(new Float32Array(DUST * size), size);
      geometry.setAttribute(name, a);
      return a;
    };
    const position = attribute('position', 3), tint = attribute('tint', 4), look = attribute('look', 2);
    const material = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 tint; attribute vec2 look; varying vec4 ink; varying float puff; void main() { ink = tint; puff = look.y; gl_PointSize = look.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec4 ink; varying float puff;
        void main() {
          float r = length(gl_PointCoord * 2.0 - 1.0);
          float shape = puff > .5 ? 1.0 - smoothstep(.1, 1.0, r) : 1.0 - smoothstep(.75, 1.0, r);
          if (shape <= 0.0) discard;
          gl_FragColor = vec4(ink.rgb, ink.a * shape);
        }`
    });
    const points = new T.Points(geometry, material);
    points.frustumCulled = false;
    points.visible = false;
    return { points, geometry, material, position, tint, look, list: new Array(DUST).fill(null), next: 0 };
  }

  /* x, y, z in board squares. o.v = speed, o.dx and o.dy = the way of the blow, o.g = gravity, o.puff = soft smoke */
  function puff(now, count, x, y, z, colour, o) {
    if (!dust) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = o.v * (.35 + Math.random() * .65), up = (o.up || 0) * (.4 + Math.random() * .6);
      dust.list[dust.next] = {
        t: now, life: (o.life || 600) * (.6 + Math.random() * .4), x, y, z,
        vx: Math.cos(a) * v + (o.dx || 0) * v, vy: Math.sin(a) * v + (o.dy || 0) * v, vz: up,
        g: o.g || 0, size: o.size * (.6 + Math.random() * .6), grow: o.grow || 0, puff: o.puff ? 1 : 0, alpha: o.alpha || 1, colour
      };
      dust.next = (dust.next + 1) % DUST;
    }
  }
  const GOLD = [1, .78, .3], SMOKE = [.42, .42, .45], EARTH = [.62, .53, .4], FOAM = [.92, .97, 1], FIRE_RED = [1, .45, .12];
  const coat = side => { const c = materials[side].color; return [Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b)]; };

  function drawDust(now) {
    let alive = false;
    for (let i = 0; i < DUST; i++) {
      const d = dust.list[i];
      if (!d) { dust.look.setX(i, 0); continue; }
      const u = (now - d.t) / d.life, s = (now - d.t) / 1000;
      if (u >= 1) { dust.list[i] = null; dust.look.setX(i, 0); continue; }
      alive = true;
      const slow = (1 - Math.exp(-3 * s)) / 3;
      dust.position.setXYZ(i, cs * (d.x + d.vx * slow) - boardWidth / 2, boardHeight / 2 - cs * (d.y - d.vy * slow),
        cs * Math.max(.02, d.z + d.vz * s - d.g * s * s / 2));
      dust.tint.setXYZW(i, d.colour[0], d.colour[1], d.colour[2], d.alpha * (1 - u * u));
      dust.look.setXY(i, cs * dpr * d.size * (1 + d.grow * u), d.puff);
    }
    dust.points.visible = alive;
    if (alive) dust.position.needsUpdate = dust.tint.needsUpdate = dust.look.needsUpdate = true;
    return alive;
  }

  /* what flies off when a blow lands on a piece, by the kind of piece that is hit */
  function strikeSparks(piece, now) {
    const { x, y, type, dx, dy } = piece, colour = coat(piece.side);
    puff(now, 14, x, y, .45, GOLD, { v: 2.4, up: 2, g: 6, size: .055, life: 520, dx: dx * .7, dy: dy * .7 });
    puff(now, type === 4 ? 26 : 12, x, y, .4, colour, { v: 1.9, up: 2.4, g: 8, size: type === 4 ? .13 : .085, life: 760, dx: dx * .8, dy: dy * .8 });
    if (type === 0 || type === 7) {
      puff(now, 16, x, y, .3, FIRE_RED, { v: 1.7, up: 2.2, g: 2, size: .22, grow: .6, puff: 1, life: 480 });
      puff(now, 12, x, y, .3, SMOKE, { v: .9, up: 1.2, size: .3, grow: 1.6, puff: 1, life: 1000, alpha: .55 });
    } else if (type >= 8) puff(now, 22, x, y, .05, FOAM, { v: 1.5, up: 2.6, g: 7, size: .1, puff: 1, life: 800 });
    else if (type === 3) puff(now, 18, x, y, .2, GOLD, { v: .5, up: 1.7, size: .06, life: 900 });
    else puff(now, 8, x, y, .05, EARTH, { v: 1.2, up: .5, size: .2, grow: 1.2, puff: 1, life: 620, alpha: .5 });
  }

  /* dust, wake, smoke and muzzle flash of a piece in motion */
  function actEffects(piece, u, now) {
    const act = piece.act, type = piece.type, x = piece.vx, y = piece.vy;
    if (!act.fired && u * act.ms >= (act.hit || act.ms * .84)) {
      act.fired = true;
      if (act.kind === 'fire') {
        const mx = x + piece.dx * .5, my = y - piece.dy * .5;
        puff(now, 12, mx, my, .62, FIRE_RED, { v: 1.6, up: .5, size: .2, grow: .4, puff: 1, life: 260, dx: piece.dx * 1.4, dy: piece.dy * 1.4 });
        puff(now, 12, mx, my, .62, [.8, .8, .8], { v: 1, up: .7, size: .24, grow: 1.7, puff: 1, life: 900, alpha: .5, dx: piece.dx, dy: piece.dy });
      } else if (type === 2 || type === 4 || type === 6 || type === 1) {
        puff(now, type === 1 ? 6 : 14, x, y, .04, EARTH, { v: type === 1 ? .8 : 1.5, up: .35, size: .18, grow: 1.4, puff: 1, life: 560, alpha: .5 });
      }
      if (act.target) strikeSparks(act.target, now);
    }
    if (act.kind === 'fire' || now - act.trail < 26 || u > .9) return;
    act.trail = now;
    const z = piece.model.position.z;
    if (type === 0) puff(now, 1, x - piece.dx * .3, y + piece.dy * .3, z + .4, [.93, .94, .97], { v: .12, size: .13, grow: 2, puff: 1, life: 620, alpha: .55 });
    else if (type === 3 || type === 5) puff(now, 2, x, y, z + .4, GOLD, { v: .35, up: .3, g: 1, size: .05, life: 620 });
    else if (type >= 8) puff(now, 3, x - piece.dx * .3, y + piece.dy * .3, .02, FOAM, { v: .55, up: .4, g: 1.4, size: .11, grow: .9, puff: 1, life: 640, alpha: .75 });
    else if (type === 4 || type === 7) puff(now, 1, x - piece.dx * .2, y + piece.dy * .2, .03, EARTH, { v: .4, up: .3, size: .14, grow: 1.5, puff: 1, life: 480, alpha: .4 });
  }

  /* Lean and turn a model. The lean axis lies across the way it travels, so "forward" is right on every heading. */
  const TURNS = new Set([0, 2, 7, 8, 9]);   /* these have a front, so they turn it to where they go */
  function strike(piece, pose, facing) {
    const { model, dx, dy } = piece;
    let yaw = pose.yaw;
    if (facing > 0 && TURNS.has(piece.type)) {
      const heading = Math.atan2(-dx, dy);
      if (Math.abs(heading) <= 1.9) yaw += heading * facing;   /* going back, it reverses: a full about-turn is too slow to read */
    }
    lean.setFromAxisAngle(point.set(-dy, dx, 0), pose.pitch);
    model.quaternion.copy(lean);
    lean.setFromAxisAngle(point.set(dx, dy, 0), pose.roll);
    model.quaternion.multiply(lean);
    lean.setFromAxisAngle(point.set(0, 0, 1), yaw);
    model.quaternion.multiply(lean);
  }

  // The amber "!" sits in a DOM layer above the canvas, so a model can never hide it. Anchor it above the model's head.
  function placeBadges() {
    if (!badgeLayer) return;
    for (const piece of pieces.values()) {
      if (!piece.danger || !piece.group.visible || piece.death !== -Infinity || piece.type < 0) {
        if (piece.badge) piece.badge.style.display = 'none';
        continue;
      }
      if (!piece.badge) {
        piece.badge = document.createElement('div');
        piece.badge.className = 'pieces3d-badge';
        piece.badge.textContent = '!';
        badgeLayer.appendChild(piece.badge);
      }
      const g = piece.group.position;
      point.set(g.x, g.y, 0).applyMatrix4(camera.projectionMatrix);
      const bx = (point.x + 1) * width / 2, by = (1 - point.y) * height / 2;
      point.set(g.x + cs, g.y, 0).applyMatrix4(camera.projectionMatrix);
      const unit = Math.hypot((point.x + 1) * width / 2 - bx, (1 - point.y) * height / 2 - by);
      point.set(g.x, g.y, (models[piece.type].boundingBox.max.z * pieceScale + .1) * cs).applyMatrix4(camera.projectionMatrix);
      const px = (point.x + 1) * width / 2 + .28 * unit, py = (1 - point.y) * height / 2;
      piece.badge.style.display = '';
      piece.badge.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px)';
    }
  }

  function animate(now) {
    let moving = false;
    const reduced = battleResult?.reduced ?? motion.matches;
    const age = battleResult ? Math.max(0, now - battleResult.start) : 0;
    const expand = Math.min(1, age / (reduced ? 260 : 950));
    const gold = 1 - (1 - expand) ** 3;
    auraMaterial.uniforms.intensity.value = gold;
    /* Full-body gold pulse: it peaks a third of the way through the growth, then settles to a soft glow. */
    const pulse = new Array(materials ? materials.length : 0).fill(0);
    const pulseNow = .12 + (expand < 1 ? 1.1 * Math.sin(Math.PI * Math.min(1, expand * 1.5)) ** 2 : 0);
    for (const piece of pieces.values()) {
      const dying = piece.death !== -Infinity;
      const death = (now - piece.death) / (reduced ? 380 : MOTION.ms(piece.type, 'die'));
      if (dying && death >= 1) {
        removePiece(piece.node, piece);
        continue;
      }
      let u = 1, pose = null, facing = 0;
      if (dying && death >= 0 && !reduced) {
        pose = MOTION.pose(piece.type, 'die', death);
        if (piece.act || piece.fromX !== piece.x || piece.fromY !== piece.y) { piece.act = null; piece.fromX = piece.x; piece.fromY = piece.y; }
        if (!piece.struck) { piece.struck = true; if (!piece.met && piece.group.visible) strikeSparks(piece, now); }
      } else if (piece.act && !reduced) {
        u = (now - piece.act.start) / piece.act.ms;
        if (u < 1) {
          pose = MOTION.pose(piece.type, piece.act.kind, u);
          facing = Math.min(1, u / .2, (1 - u) / .2);
        }
      }
      if (piece.act && (u >= 1 || reduced)) { if (!reduced && piece.group.visible) actEffects(piece, 1, now); piece.act = null; }
      const travelled = pose && !dying ? pose.p : 1;
      const shift = pose ? pose.d : 0, side = pose ? pose.l : 0;
      piece.vx = piece.fromX + (piece.x - piece.fromX) * travelled + piece.dx * shift - piece.dy * side;
      piece.vy = piece.fromY + (piece.y - piece.fromY) * travelled - piece.dy * shift - piece.dx * side;
      if (!piece.act && !dying) { piece.fromX = piece.x; piece.fromY = piece.y; }
      piece.group.position.set(cs * piece.vx - boardWidth / 2, boardHeight / 2 - cs * piece.vy, 0);
      piece.group.scale.setScalar(cs);
      piece.group.rotation.set(0, 0, 0);
      piece.aura.visible = !!battleResult && piece.golden;
      piece.aura.scale.setScalar(reduced ? .5 : .5 + gold * .3);
      if (battleResult && piece.burst && !dying) {
        const t = Math.min(1, age / 1600);
        if (reduced) {
          if (battleResult.won && age >= 260) {
            piece.model.scale.setScalar(0);
            continue;
          }
        } else {
          const fly = 1 - (1 - t) ** 2;
          piece.group.position.x += cs * fly * piece.burstX;
          piece.group.position.y -= cs * fly * piece.burstY;
          piece.group.position.z = cs * Math.sin(Math.PI * fly) * piece.burstZ;
          piece.group.rotation.set(fly * piece.spin, fly * .7, fly * piece.spin / 2);
          piece.group.scale.multiplyScalar(Math.max(0, Math.min(1, (1 - t) * 2.4)));
        }
      }
      if (!piece.group.visible) {
        moving ||= dying;
        continue;
      }
      if (piece.golden && battleResult) pulse[piece.side] = reduced ? .25 : pulseNow;
      let scale = pieceScale * (piece.golden && battleResult && !reduced ? 1 + .1 * gold + .18 * Math.sin(Math.PI * Math.min(1, expand * 1.5)) ** 2 * (expand < 1 ? 1 : 0) : 1);
      const spawn = (now - piece.spawn) / 500, flash = (now - piece.flash) / 700;
      if (!reduced) {
        if (spawn < 1) scale *= Math.max(0, 1 + 2.16 * (spawn - 1) ** 3 + 1.16 * (spawn - 1) ** 2);
        if (flash < 1) scale *= 1 + .2 * Math.sin(Math.PI * flash ** .63);
      }
      if (dying && reduced) {
        scale *= (1 - death) ** 2;
        piece.fading.opacity = 1 - death;
      } else if (dying) piece.fading.opacity = pose ? pose.o : 1;
      const drop = !reduced && spawn < 1 ? 1.3 * (1 - Math.max(0, spawn)) ** 3 : 0;   /* a new piece falls in from above */
      if (pose) {
        scale *= pose.k;
        strike(piece, pose, facing);
        const wide = pose.w;
        piece.model.scale.set(scale * wide, scale * wide, scale * pose.s);
      } else {
        piece.model.quaternion.set(0, 0, 0, 1);
        piece.model.scale.setScalar(scale);
      }
      const high = (pose ? pose.z : 0) + drop, air = Math.max(0, high);
      piece.shadow.scale.setScalar(Math.max(.3, 1 - air * .45) * (dying && pose ? pose.o : 1));
      piece.shadow.position.set(air * .16, -air * .12, .004);
      // The selection bob runs for five seconds and fades out in the last one, then the frame loop goes idle.
      const bobAge = now - piece.selectedAt, bobbing = !reduced && piece.selected && bobAge < 5000;
      piece.model.position.z = piece.selected
        ? high + .076 + (bobbing ? .021 * Math.sin(now / 225) * Math.min(1, (5000 - bobAge) / 1000) : 0) : high;
      if (piece.act) actEffects(piece, u, now);
      moving ||= !!piece.act || dying || (!reduced && (spawn < 1 || flash < 1)) || bobbing;
    }
    materials?.forEach((material, side) => {
      if (!material) return;
      material.emissive.setRGB(1, .62, .08);
      material.emissiveIntensity = pulse[side];
    });
    const sparks = drawDust(now);
    return moving || sparks || !!battleResult && age < (reduced ? 300 : 1600);
  }

  function requestFrame() {
    if (enabled && !failed && !lost && !frameId) frameId = requestAnimationFrame(draw);
  }

  function draw(now) {
    frameId = 0;
    if (!enabled || board.dataset.view !== '3d') return;
    if (!wrap.clientWidth || !wrap.clientHeight) {
      cameraDirty = true;
      return;
    }
    try {
      if (!renderer) {
        // One retry timer at a time: other draws (taps, resize, orbit) must not use up the retry budget.
        if (retryTimer) return;
        if (!setupRenderer()) {
          // No THREE or no DOMMatrix is permanent. A failed context may be transient (for example the
          // browser's context limit): keep the coins, retry up to three times, then give up.
          if (permanent || ++contextFailures > 3) { fallback(); return; }
          retryTimer = setTimeout(() => { retryTimer = 0; refreshCamera(); }, 700 * contextFailures);
          return;
        }
        contextFailures = 0;
      }
      const orbiting = board.classList.contains('orbiting');
      const projected = (cameraDirty || orbiting) && updateProjection();
      if (cameraDirty) return;
      if (stateDirty) syncPieces(now);
      const moving = animate(now);
      if (projected || stateDirty || animating || moving || !board.dataset.models) {
        renderer.render(scene, camera);
        placeBadges();
        if (!board.dataset.models) board.dataset.models = 'on';
      }
      stateDirty = false;
      animating = moving;
      if (moving || orbiting) requestFrame();
      // Only a whole good frame resets the counters, so a step that fails every frame still reaches the limit.
      errors = contextFailures = 0;
    } catch (_) {
      // One bad frame must not end 3D for the session: show the coins and try again on the next change.
      // Give up for good after three errors.
      errors++;
      if (errors > 3) { fallback(); return; }
      deactivate();
      releaseGpu();
    }
  }

  function deactivate() {
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = 0; }
    cancelAnimationFrame(frameId);
    frameId = 0;
    animating = false;
    if (board) delete board.dataset.models;
    for (const [node, piece] of pieces) removePiece(node, piece);
  }

  function fallback() {
    if (failed) return;
    failed = true;
    deactivate();
    if (observer) observer.disconnect();
    window.removeEventListener('resize', refreshCamera);
    if (motion && motion.removeEventListener) motion.removeEventListener('change', requestFrame);
    releaseGpu();
  }

  // Free every GPU object and the canvas. draw() builds them again through setupRenderer().
  function releaseGpu() {
    if (canvas) canvas.remove();
    if (badgeLayer) badgeLayer.remove();
    badgeLayer = null;
    clearFlagTexture();
    if (renderer) renderer.dispose();
    if (models) for (const geometry of models) geometry.dispose();
    if (materials) for (const material of materials) if (material) material.dispose();
    if (shieldGeometry) shieldGeometry.dispose();
    if (ringGeometry) ringGeometry.dispose();
    if (glowGeometry) glowGeometry.dispose();
    if (shieldMaterial) shieldMaterial.dispose();
    if (ringMaterial) ringMaterial.dispose();
    if (glowMaterial) glowMaterial.dispose();
    if (auraGeometry) auraGeometry.dispose();
    if (auraMaterial) auraMaterial.dispose();
    if (shadowGeometry) shadowGeometry.dispose();
    if (shadowMaterial) shadowMaterial.dispose();
    if (dust) { dust.geometry.dispose(); dust.material.dispose(); }
    shadowGeometry = shadowMaterial = dust = null;
    canvas = renderer = scene = models = materials = null;
    shieldGeometry = ringGeometry = glowGeometry = shieldMaterial = ringMaterial = glowMaterial = null;
    auraGeometry = auraMaterial = null;
    stateDirty = cameraDirty = true;
    // The next renderer starts at the default 300x150: forget the cached size so it gets resized.
    width = height = dpr = 0;
    transform = '';
  }

  function refreshCamera() {
    cameraDirty = true;
    requestFrame();
  }

  window.CQ3D = {
    setFlag(source) {
      if (source === flagSource) return;
      flagSource = source;
      if (renderer) loadFlag();
      stateDirty = true;
      requestFrame();
    },
    init(boardEl) {
      if (board || !boardEl || failed) return;
      try {
        board = boardEl;
        wrap = board.parentElement;
        layer = board.querySelector('#pc-layer');
        motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (window.ResizeObserver) {
          observer = new ResizeObserver(refreshCamera);
          observer.observe(wrap);
        }
        window.addEventListener('resize', refreshCamera);
        if (motion.addEventListener) motion.addEventListener('change', requestFrame);
      } catch (_) {
        fallback();
      }
    },
    sync() {
      if (!layer || failed) return;
      if (!enabled) {
        for (const node of layer.children) seen.add(node);
        return;
      }
      stateDirty = true;
      requestFrame();
    },
    setActive(active) {
      if (failed || !board || enabled === Boolean(active)) return;
      enabled = Boolean(active);
      if (!enabled) { deactivate(); return; }
      stateDirty = true;
      refreshCamera();
    },
    camera: refreshCamera,
    /* A piece shoots without a step. Give the squares as column and row, just before the board is drawn again. */
    fire(fromC, fromR, toC, toR) {
      shotFrom = { x: fromC + .5, y: fromR + .5, tx: toC + .5, ty: toR + .5 };
    },
    result(outcome) {
      /* The end scene shows the fallen King itself, and a new battle starts with a clean board. */
      for (const [node, piece] of pieces) if (piece.death !== -Infinity && (!outcome || piece.type === 6)) removePiece(node, piece);
      battleResult = outcome ? { won: outcome === 'won', start: performance.now(), reduced: !!motion?.matches } : null;
      stateDirty = true;
      requestFrame();
    },
    debugProject(x, y, z = 0) {
      if (!board || board.dataset.models !== 'on') return null;
      point.set(x, -y, z).applyMatrix4(camera.projectionMatrix);
      return { x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2 };
    }
  };
})();
