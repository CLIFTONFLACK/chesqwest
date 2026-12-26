/* Sculpted board pieces for the classic Three.js r128 build. */
(function () {
  'use strict';

  const sideVars = [null, '--me', '--foe', null, '--c4', '--c5'];
  const pieces = new Map(), seen = new WeakSet();
  const contextOptions = { alpha: true, antialias: true, premultipliedAlpha: true };
  const pieceScale = 1.15;
  let T, board, wrap, layer, canvas, renderer, scene, camera, observer, motion;
  let models, materials, shieldGeometry, shieldMaterial, ringGeometry, glowGeometry;
  let ringMaterial, glowMaterial, cssMatrix, clipMatrix, eye, point;
  let auraGeometry, auraMaterial, battleResult;
  let flagSource = '', flagImage;
  const flagMap = { value: null }, hasFlag = { value: false };
  let lost = false, errors = 0, contextFailures = 0, permanent = false, badgeLayer = null, retryTimer = 0;
  let enabled = false, failed = false, frameId = 0, cameraDirty = true, stateDirty = true, animating = false;
  let width = 0, height = 0, boardWidth = 0, boardHeight = 0, cs = 0, dpr = 0, transform = '';

  function sculpt(type) {
    const parts = [];
    const add = (geometry, shade = 1) => parts.push({ geometry, shade });
    const box = (w, l, h, x, y, z, shade = 1) => add(new T.BoxGeometry(w, l, h).translate(x, y, z), shade);
    const ball = (r, x, y, z, shade = 1) => add(new T.SphereGeometry(r, 14, 8).translate(x, y, z), shade);
    const cylinder = (top, bottom, h, x, y, z, shade = 1, segments = 16) => {
      add(new T.CylinderGeometry(top, bottom, h, segments).rotateX(Math.PI / 2).translate(x, y, z), shade);
    };
    const lathe = (profile, shade = 1) => {
      const geometry = new T.LatheGeometry(profile.map(([r, z]) => new T.Vector2(r, z)), 24).rotateX(Math.PI / 2);
      add(geometry, shade);
      return geometry;
    };
    const extrude = (shape, depth, bevel = 0) => new T.ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 5
    });
    const polygon = points => new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const foot = [[0, .031], [.249, .031], [.261, .057], [.257, .089], [.231, .121], [.189, .145]];
    const body = profile => lathe(foot.concat(profile));
    const taper = (z, r) => [[.156, .176], [r, z - .20], [r + .009, z - .108],
      [.158, z - .066], [.194, z - .042], [.190, z - .014], [.158, z], [0, z]];

    // Bright army-coloured rim on every plinth. Mobile units get a lower pedestal.
    cylinder(.281, .281, .032, 0, 0, .016, 1, 24);
    switch (type) {
      case 0: { // Jet
        cylinder(.094, .21, .09, 0, 0, .077, .67);
        cylinder(.062, .079, .205, 0, 0, .220, .70, 12);
        const fuselage = [[0, -.356], [.051, -.35], [.068, -.28], [.082, .02],
          [.066, .212], [.032, .349], [0, .412]];
        add(new T.LatheGeometry(fuselage.map(([r, y]) => new T.Vector2(r, y)), 24).translate(0, 0, .37));
        add(extrude(polygon([[0, .20], [-.32, -.22], [-.285, -.254], [0, -.193], [.285, -.254], [.32, -.22]]), .027)
          .translate(0, 0, .333), .83);
        add(extrude(polygon([[-.153, -.36], [-.124, -.27], [.124, -.27], [.153, -.36]]), .021)
          .translate(0, 0, .378), .77);
        add(extrude(polygon([[-.355, .40], [-.330, .61], [-.277, .60], [-.195, .40]]), .024)
          .translate(0, 0, -.012).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), .83);
        add(new T.SphereGeometry(.068, 12, 7).scale(.76, 1.8, .68).translate(0, .084, .424), .49);
        break;
      }
      case 1: // Pawn
        body(taper(.439, .096));
        ball(.139, 0, 0, .527);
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
        add(extrude(horse, .150, .022).translate(0, 0, -.075).rotateX(Math.PI / 2).rotateZ(Math.PI / 2));
        ball(.024, -.099, .095, .677, .32);
        ball(.024, .099, .095, .677, .32);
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
        ball(.048, 0, 0, .865);
        break;
      }
      case 4: { // Rook
        body([[.172, .18], [.159, .227], [.161, .489], [.182, .544], [.219, .570],
          [.220, .627], [.148, .627], [.145, .569], [0, .569]]);
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          add(new T.BoxGeometry(.094, .106, .099).translate(.173, 0, .669).rotateZ(a), .87);
        }
        break;
      }
      case 5: { // Queen
        body([[.151, .198], [.101, .308], [.098, .474], [.118, .581], [.175, .615],
          [.173, .650], [.14, .672], [.196, .761], [.158, .780], [.105, .723], [0, .723]]);
        for (let i = 0; i < 7; i++) {
          const a = i * 2 * Math.PI / 7;
          const x = .16 * Math.cos(a), y = .16 * Math.sin(a);
          add(new T.ConeGeometry(.051, .13, 8).rotateX(Math.PI / 2).rotateY(.21).translate(.159, 0, .81).rotateZ(a), .88);
          add(new T.SphereGeometry(.027, 6, 4).translate(x * 1.08, y * 1.08, .874), .97);
        }
        ball(.069, 0, 0, .849);
        break;
      }
      case 6: // King
        body([[.154, .199], [.108, .321], [.106, .481], [.14, .578], [.188, .606],
          [.190, .646], [.142, .679], [.106, .715], [.063, .757], [0, .757]]);
        box(.074, .076, .238, 0, 0, .863);
        box(.238, .076, .069, 0, 0, .893, .93);
        break;
      case 7: // Artillery
        box(.33, .44, .11, 0, -.035, .129, .72);
        box(.25, .235, .145, 0, .002, .234);
        for (const x of [-.192, .192]) {
          add(new T.CylinderGeometry(.144, .144, .075, 16).rotateZ(Math.PI / 2).translate(x, -.07, .177), .52);
          add(new T.CylinderGeometry(.073, .073, .089, 12).rotateZ(Math.PI / 2).translate(x, -.07, .177));
        }
        add(new T.CylinderGeometry(.049, .074, .61, 14).rotateX(.45).translate(0, .165, .404));
        add(new T.CylinderGeometry(.064, .064, .077, 14).rotateX(.45).translate(0, .426, .53), .57);
        break;
      case 8: // Fleet
        hull([[-.131, -.363], [.131, -.363], [.189, -.233], [.170, .194], [.109, .336], [0, .455],
          [-.109, .336], [-.170, .194], [-.189, -.233]], .064, .161, .033);
        box(.226, .24, .123, 0, .02, .33);
        box(.235, .136, .058, 0, .096, .422, .77);
        cylinder(.043, .058, .167, 0, -.088, .475, .70, 12);
        cylinder(.051, .051, .026, 0, -.088, .559, .47, 12);
        cylinder(.072, .087, .048, 0, .247, .28, .85, 12);
        add(new T.CylinderGeometry(.023, .031, .127, 10).rotateX(.14).translate(0, .314, .31), .70);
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
        cylinder(.023, .026, .047, .087, -.244, .531, .62, 8);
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
      return extrude(mane, .169, .011).translate(0, 0, -.0845).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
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
    const colors = new Float32Array(3 * vertices), index = new Uint16Array(indices);
    let vertex = 0, element = 0;
    for (const { geometry, shade } of parts) {
      const { position, normal } = geometry.attributes;
      positions.set(position.array, 3 * vertex);
      normals.set(normal.array, 3 * vertex);
      colors.fill(shade, 3 * vertex, 3 * (vertex + position.count));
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

    const key = new T.DirectionalLight(0xfff2db, .92);
    key.position.set(-3, 4, 7);
    scene.add(key, new T.HemisphereLight(0xe5efff, 0xa5a5ad, .69), new T.AmbientLight(0xffffff, .19));
    models = Array.from({ length: 10 }, (_, type) => sculpt(type));
    materials = sideVars.map((_, side) => side === 0 ? null : makeMaterial(side === 1));
    loadFlag();
    shieldGeometry = new T.SphereGeometry(1, 20, 12);
    shieldMaterial = new T.MeshBasicMaterial({ color: 0x55bfff, opacity: .21, transparent: true, depthWrite: false });
    ringGeometry = new T.RingGeometry(.331, .352, 40);
    glowGeometry = new T.RingGeometry(.31, .375, 40);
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
    const material = new T.MeshPhongMaterial({ vertexColors: true, shininess: 24, specular: 0x242424 });
    // The view matrix is identity. Derive the physical view direction from the CSS perspective eye.
    material.onBeforeCompile = shader => {
      shader.uniforms.cqEye = { value: eye };
      shader.fragmentShader = 'uniform vec3 cqEye;\n' + shader.fragmentShader.replace('#include <lights_fragment_begin>',
        T.ShaderChunk.lights_fragment_begin.replace('normalize( vViewPosition )', 'normalize( cqEye + vViewPosition )'));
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
    aura.position.z = .012;
    aura.visible = false;
    ring.position.z = .009;
    glow.position.z = .007;
    ring.visible = glow.visible = shield.visible = false;
    model.add(shield);
    group.add(model, glow, ring, aura);
    scene.add(group);
    return { node, group, model, ring, glow, shield, aura, type: -1, side, fromX: x, fromY: y, x, y,
      move: -Infinity, spawn: -Infinity, flash: -Infinity, death: -Infinity, fading: null, selected: false, selectedAt: -Infinity };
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
    for (const [node, piece] of pieces) if (node.parentNode !== layer) removePiece(node, piece);
    for (const node of layer.children) {
      if (!node.classList.contains('pc')) continue;
      const classes = node.classList;
      const fresh = !seen.has(node);
      seen.add(node);
      let piece = pieces.get(node);
      if (classes.contains('dead')) {
        if (piece && piece.death === -Infinity) {
          piece.death = now;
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
        const t = moveProgress(now - piece.move);
        piece.fromX += (piece.x - piece.fromX) * t;
        piece.fromY += (piece.y - piece.fromY) * t;
        piece.x = x;
        piece.y = y;
        piece.move = now;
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

  // Match the DOM's .26s cubic-bezier(.3,.7,.3,1), including when a slide is retargeted.
  function moveProgress(elapsed) {
    const x = elapsed / 260;
    if (x >= 1) return 1;
    if (x <= 0) return 0;
    let t = x;
    for (let i = 0; i < 5; i++) t -= (((t - .9) * t + .9) * t - x) / ((3 * t - 1.8) * t + .9);
    return ((.1 * t - 1.2) * t + 2.1) * t;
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
      const death = (now - piece.death) / 380;
      if (dying && death >= 1) {
        removePiece(piece.node, piece);
        continue;
      }
      const move = reduced ? 1 : moveProgress(now - piece.move);
      piece.group.position.set(cs * (piece.fromX + (piece.x - piece.fromX) * move) - boardWidth / 2,
        boardHeight / 2 - cs * (piece.fromY + (piece.y - piece.fromY) * move), 0);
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
      if (dying) {
        scale *= (1 - death) ** 2;
        piece.fading.opacity = 1 - death;
      }
      piece.model.scale.setScalar(scale);
      // The selection bob runs for five seconds and fades out in the last one, then the frame loop goes idle.
      const bobAge = now - piece.selectedAt, bobbing = !reduced && piece.selected && bobAge < 5000;
      piece.model.position.z = piece.selected
        ? .076 + (bobbing ? .021 * Math.sin(now / 225) * Math.min(1, (5000 - bobAge) / 1000) : 0) : 0;
      moving ||= move < 1 || dying || (!reduced && (spawn < 1 || flash < 1)) || bobbing;
    }
    materials?.forEach((material, side) => {
      if (!material) return;
      material.emissive.setRGB(1, .62, .08);
      material.emissiveIntensity = pulse[side];
    });
    return moving || !!battleResult && age < (reduced ? 300 : 1600);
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
    result(outcome) {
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
