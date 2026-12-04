// Beautiful Banff fold-out poster (3D): drag to turn it, click or "next" to unfold.
// The poster is a 4 x 2 grid of portrait cells (A-H). Three half-folds close it into a packet:
//   al: right half (E F G H) folds behind the left half, hinged at x = 2
//   be: bottom row (A B E F) folds behind the top row, hinged at y = HH
//   ga: right half of what is left (B D E G) closes over the left, hinged at x = 1
// Unfolding runs ga, then be, then al, with the whole piece turned in the hand between stages.
var Fold = (function () {
  var PI = Math.PI, HH = 910 / 644, G = 0.006, ZA = -G / 2, ZB = -1.5 * G, ZG = G / 2;
  var CELLS = [
    { n: 'A', x: 0, row: 0 }, { n: 'B', x: 1, row: 0 }, { n: 'E', x: 2, row: 0 }, { n: 'F', x: 3, row: 0 },
    { n: 'C', x: 0, row: 1 }, { n: 'D', x: 1, row: 1 }, { n: 'G', x: 2, row: 1 }, { n: 'H', x: 3, row: 1 }
  ];
  var IN_A = 'EFGH', IN_B = 'ABEF', IN_G = 'BDEG';
  var LX = [0, 1, 1, 0], LY = [0, 0, 1, 1];

  function I() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  function mul(a, b) {
    var o = new Array(16);
    for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) {
      var s = 0; for (var k = 0; k < 4; k++) s += a[i * 4 + k] * b[k * 4 + j];
      o[i * 4 + j] = s;
    }
    return o;
  }
  function tr(x, y, z) { var m = I(); m[3] = x; m[7] = y; m[11] = z; return m; }
  function rx(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1]; }
  function ry(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1]; }
  function about(x, y, z, R) { return mul(mul(tr(x, y, z), R), tr(-x, -y, -z)); }
  function apply(m, p) {
    return [
      m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
      m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
      m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]
    ];
  }
  function qAxis(x, y, z, a) { var s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; }
  function qmul(a, b) {
    return [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
    ];
  }
  function qslerp(a, b, t) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    var s = 1; if (d < 0) { d = -d; s = -1; }
    var k0, k1;
    if (d > 0.9995) { k0 = 1 - t; k1 = t * s; }
    else { var th = Math.acos(d), sn = Math.sin(th); k0 = Math.sin((1 - t) * th) / sn; k1 = s * Math.sin(t * th) / sn; }
    return [a[0] * k0 + b[0] * k1, a[1] * k0 + b[1] * k1, a[2] * k0 + b[2] * k1, a[3] * k0 + b[3] * k1];
  }
  function qrot(q, v) {
    var tx = 2 * (q[1] * v[2] - q[2] * v[1]), ty = 2 * (q[2] * v[0] - q[0] * v[2]), tz = 2 * (q[0] * v[1] - q[1] * v[0]);
    return [
      v[0] + q[3] * tx + (q[1] * tz - q[2] * ty),
      v[1] + q[3] * ty + (q[2] * tx - q[0] * tz),
      v[2] + q[3] * tz + (q[0] * ty - q[1] * tx)
    ];
  }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function ease(t) { t = clamp01(t); return t * t * (3 - 2 * t); }

  var Q_PACKET = qAxis(0, 0, 1, PI);
  var Q_TURNED = qAxis(0, 1, 0, PI);
  var Q_UPRIGHT = qmul(qAxis(0, 0, 1, PI / 2), Q_TURNED);

  // T = 0 packet, 1 wildlife, 2 Explore Banff, 3 full poster.
  function pose(T) {
    var al = PI, be = PI, ga = PI, q = Q_PACKET;
    if (T < 1) {
      ga = PI * (1 - ease(T));
    } else if (T < 2) {
      ga = 0;
      be = PI * (1 - ease((T - 1) / 0.5));
      if (T > 1.5) q = qslerp(Q_PACKET, Q_TURNED, ease((T - 1.5) / 0.5));
    } else {
      ga = 0; be = 0;
      al = PI * (1 - ease((T - 2) / 0.65));
      q = qslerp(Q_TURNED, Q_UPRIGHT, ease((T - 2.55) / 0.45));
    }
    return { al: al, be: be, ga: ga, q: q };
  }

  function layout(T) {
    var P = pose(T), mats = {}, pts = [];
    var Ma = about(2, 0, ZA, ry(P.al)), Mb = about(0, HH, ZB, rx(P.be)), Mg = about(1, 0, ZG, ry(-P.ga));
    var mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    CELLS.forEach(function (c) {
      var m = I();
      if (IN_A.indexOf(c.n) >= 0) m = mul(Ma, m);
      if (IN_B.indexOf(c.n) >= 0) m = mul(Mb, m);
      if (IN_G.indexOf(c.n) >= 0) m = mul(Mg, m);
      mats[c.n] = m;
      for (var k = 0; k < 4; k++) {
        var p = apply(m, [c.x + LX[k], (c.row + LY[k]) * HH, 0]);
        pts.push(p);
        for (var a = 0; a < 3; a++) { if (p[a] < mn[a]) mn[a] = p[a]; if (p[a] > mx[a]) mx[a] = p[a]; }
      }
    });
    var cen = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
    var wmn = [1e9, 1e9], wmx = [-1e9, -1e9], R = 0;
    pts.forEach(function (p) {
      var v = qrot(P.q, [p[0] - cen[0], p[1] - cen[1], p[2] - cen[2]]);
      for (var a = 0; a < 2; a++) { if (v[a] < wmn[a]) wmn[a] = v[a]; if (v[a] > wmx[a]) wmx[a] = v[a]; }
      R = Math.max(R, Math.hypot(v[0], v[1], v[2]));
    });
    return { mats: mats, c: cen, q: P.q, ext: [wmx[0] - wmn[0], wmx[1] - wmn[1]], radius: R };
  }
  return { CELLS: CELLS, HH: HH, LX: LX, LY: LY, layout: layout };
})();

(function () {
  var root = document.querySelector('.fold');
  if (!root || !window.THREE) return;
  var HH = Fold.HH;
  var canvas = root.querySelector('.fold-gl');
  var view = root.querySelector('.fold-view');
  var loading = root.querySelector('.fold-loading');
  var base = root.getAttribute('data-src');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  } catch (e) {
    loading.textContent = 'This view needs WebGL, which isn’t available here.';
    return;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(30, 1, 0.3, 120);
  var rig = new THREE.Group(), orient = new THREE.Group(), centerG = new THREE.Group();
  scene.add(rig); rig.add(orient); orient.add(centerG);
  var restQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04, -0.07, 0));
  rig.quaternion.copy(restQ);

  var STEPS = [
    { name: 'Folded', next: 'Unfold' },
    { name: 'Wildlife of Banff', next: 'Unfold' },
    { name: 'Explore Banff', next: 'Unfold' },
    { name: 'Full poster', next: 'Fold up' }
  ];

  var loader = new THREE.TextureLoader();
  function load(url) {
    return new Promise(function (res, rej) {
      loader.load(url, function (t) {
        t.encoding = THREE.sRGBEncoding;
        t.anisotropy = renderer.capabilities.getMaxAnisotropy();
        res(t);
      }, undefined, rej);
    });
  }
  function start() {
    var tex = window.BANFF_FOLD_TEX || {};
    Promise.all([load(tex.back || base + 'back.jpg'), load(tex.front || base + 'front.jpg')]).then(function (t) { init(t[0], t[1]); })
      .catch(function () { loading.textContent = 'The poster images didn’t load.'; });
  }
  // browsers won't hand file:// pictures to WebGL, so when opened from disk use the inlined copies
  if (location.protocol === 'file:') {
    var sc = document.createElement('script');
    sc.src = base + 'textures.js'; sc.onload = start;
    sc.onerror = function () { loading.textContent = 'The poster images didn’t load.'; };
    document.body.appendChild(sc);
  } else start();

  function init(back, front) {
    var panels = {};
    Fold.CELLS.forEach(function (cell) {
      var r = cell.x, c = cell.row;
      var pos = new Float32Array(12), uv1 = new Float32Array(8), uv2 = new Float32Array(8);
      for (var i = 0; i < 4; i++) {
        var lx = Fold.LX[i], ly = Fold.LY[i];
        pos[i * 3] = cell.x + lx; pos[i * 3 + 1] = (cell.row + ly) * HH; pos[i * 3 + 2] = 0;
        uv1[i * 2] = (c + ly) / 2; uv1[i * 2 + 1] = 1 - (r + lx) / 4;
        uv2[i * 2] = 1 - (c + ly) / 2; uv2[i * 2 + 1] = 1 - (r + lx) / 4;
      }
      function geo(uv) {
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos.slice(), 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        return g;
      }
      var m1 = new THREE.Mesh(geo(uv1), new THREE.MeshBasicMaterial({ map: back, side: THREE.FrontSide, toneMapped: false }));
      var m2 = new THREE.Mesh(geo(uv2), new THREE.MeshBasicMaterial({ map: front, side: THREE.BackSide, toneMapped: false }));
      var g = new THREE.Group();
      g.matrixAutoUpdate = false;
      g.add(m1, m2);
      centerG.add(g);
      panels[cell.n] = { g: g, m1: m1, m2: m2 };
    });

    function clamp01(x) { return Math.max(0, Math.min(1, x)); }
    var Lw = new THREE.Vector3(-0.3, 0.45, 0.85).normalize();
    var nrm = new THREE.Vector3();
    var fitW = 1, fitH = 1, fitR = 1;

    function setPose(T) {
      var L = Fold.layout(T);
      Fold.CELLS.forEach(function (cell) {
        var m = panels[cell.n].g.matrix;
        m.set.apply(m, L.mats[cell.n]);
      });
      orient.quaternion.set(L.q[0], L.q[1], L.q[2], L.q[3]);
      centerG.position.set(-L.c[0], -L.c[1], -L.c[2]);
      fitW = L.ext[0]; fitH = L.ext[1]; fitR = L.radius;
      scene.updateMatrixWorld(true);
      Fold.CELLS.forEach(function (cell) {
        var p = panels[cell.n];
        nrm.set(0, 0, 1).transformDirection(p.m1.matrixWorld);
        var lit = clamp01(nrm.dot(Lw) / 0.85), litB = clamp01(-nrm.dot(Lw) / 0.85);
        p.m1.material.color.setScalar(0.78 + 0.22 * lit);
        p.m2.material.color.setScalar(0.78 + 0.22 * litB);
      });
    }

    var tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    var step = 0, target = 0, T = 0, dist = 10, tFrom = 0, tTo = 0, tStart = 0, tDur = 1;
    // zoom: 1 = whole piece in view; smaller = closer. While zoomed in, dragging pans instead of rotating
    var zoomF = 1, panX = 0, panY = 0, ZMIN = 1, ZMAX = 1;   // zoom turned off in the portfolio
    var pointers = new Map(), pinchD = 0;
    var dragging = false, moved = 0, t0 = 0, lx = 0, ly = 0, vx = 0, vy = 0, resetting = false;
    var qx = new THREE.Quaternion(), qy = new THREE.Quaternion();
    var AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);

    // what the arrows step through: the folded front, turned over to the postcard side, then the three unfold stages
    var VIEWS = [
      { name: 'Folded, front', pose: 0, back: false },
      { name: 'Folded, postcard side', pose: 0, back: true },
      { name: 'Wildlife of Banff', pose: 1, back: false },
      { name: 'Explore Banff', pose: 2, back: false },
      { name: 'Full poster', pose: 3, back: false },
      { name: 'Full poster, back', pose: 3, back: true }
    ];
    var LAST = VIEWS.length - 1, ui = 0;
    var backQ = restQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
    var aimQ = restQ;
    var fprev = root.querySelector('.fprev'), fnext = root.querySelector('.fnext');
    function go(s) {
      ui = s; step = VIEWS[s].pose; target = step; aimQ = VIEWS[s].back ? backQ : restQ;
      resetting = true; vx = vy = 0; zoomF = 1; panX = panY = 0;
      canvas.setAttribute('aria-label', 'Beautiful Banff folding poster: ' + VIEWS[s].name + ', ' + (s + 1) + ' of ' + VIEWS.length + '. Use the arrows to turn and unfold it.');
      if (fprev) fprev.disabled = ui === 0;
      if (fnext) fnext.setAttribute('aria-label', ui === LAST ? 'Fold it back up' : 'Next');
    }
    if (fprev) fprev.addEventListener('click', function () { if (ui > 0) go(ui - 1); });
    if (fnext) fnext.addEventListener('click', function () { go(ui === LAST ? 0 : ui + 1); });   // after the back of the full poster it folds all the way up again
    canvas.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(ui === LAST ? 0 : ui + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (ui > 0) go(ui - 1); }
    });

    function applyRot(dx, dy) {
      qy.setFromAxisAngle(AY, dx * 0.0085);
      qx.setFromAxisAngle(AX, dy * 0.0085);
      rig.quaternion.premultiply(qy).premultiply(qx);
    }
    function zoomed() { return zoomF < 0.97; }
    // world units per screen pixel at the current camera distance
    function unitPx() { return 2 * dist * tanHalf / Math.max(1, view.clientHeight); }
    function clampPan() {
      var mx = fitW * 0.6, my = fitH * 0.6;
      panX = Math.max(-mx, Math.min(mx, panX)); panY = Math.max(-my, Math.min(my, panY));
      if (!zoomed()) { panX = panY = 0; }
    }
    // zoom by factor k, keeping the point under (cx, cy) in place
    function zoomBy(k, cx, cy) {
      var nz = Math.max(ZMIN, Math.min(ZMAX, zoomF * k));
      if (cx !== undefined) {
        var r = view.getBoundingClientRect(), u = unitPx();
        var ox = (cx - r.left - r.width / 2) * u, oy = -(cy - r.top - r.height / 2) * u;
        var s = 1 - nz / zoomF;
        panX += ox * s; panY += oy * s;
      }
      zoomF = nz; clampPan(); resetting = false;
    }
    canvas.addEventListener('pointerdown', function (e) {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        var a = Array.from(pointers.values());
        pinchD = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); moved = 99; dragging = false; return;
      }
      dragging = true; moved = 0; t0 = performance.now(); lx = e.clientX; ly = e.clientY; vx = vy = 0; resetting = false;
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        var a = Array.from(pointers.values());
        var nd = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
        if (pinchD > 0 && nd > 0) zoomBy(pinchD / nd, (a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2);
        pinchD = nd; return;
      }
      if (!dragging) return;
      var dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      moved += Math.hypot(dx, dy);
      if (zoomed()) { var u = unitPx(); panX -= dx * u; panY += dy * u; clampPan(); vx = vy = 0; return; }
      // the poster only turns with the arrows now (no free 360 rotation)
    });
    function endPointer(e) {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchD = 0;
      if (!dragging) return;
      var wasClick = moved < 5 && performance.now() - t0 < 500 && e.type === 'pointerup';
      dragging = false;
      if (reduce) vx = vy = 0;
      if (wasClick) go(ui === LAST ? 0 : ui + 1);
    }
    // trackpad pinch (and ctrl/cmd + scroll) zooms; a plain scroll still scrolls the page
    canvas.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault(); e.stopPropagation();
      zoomBy(Math.exp(e.deltaY * 0.01), e.clientX, e.clientY);
    }, { passive: false });
    var zin = root.querySelector('.fold-zin'), zout = root.querySelector('.fold-zout');
    if (zin) zin.addEventListener('click', function () { zoomBy(1 / 1.4); });
    if (zout) zout.addEventListener('click', function () { zoomBy(1.4); });
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    function resize() {
      var r = view.getBoundingClientRect();
      var vw = Math.max(1, Math.floor(r.width)), vh = Math.max(1, Math.floor(r.height));
      renderer.setSize(vw, vh, false);
      camera.aspect = vw / vh; camera.updateProjectionMatrix();
    }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(view);
    window.addEventListener('resize', resize);
    resize();

    loading.hidden = true;
    tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    function wantDist() {
      var d = Math.max(fitH / (0.8 * 2 * tanHalf), fitW / (0.86 * 2 * tanHalf * camera.aspect));
      return Math.max(Math.max(d, fitR * 1.4 + 1) * zoomF, fitR + 0.35);
    }
    setPose(0);
    dist = wantDist();

    // only animate while the viewer is on screen
    var visible = true, running = false, last = 0;
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (en) {
        visible = en[0].isIntersecting;
        if (visible && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
      }).observe(view);
    }
    function frame(now) {
      if (!visible) { running = false; return; }
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      // smooth unfold: each move to a new step eases in and out over a fixed time instead of moving at a constant speed
      if (target !== tTo) { tFrom = T; tTo = target; tStart = now; tDur = (target < T ? Math.min(3, 1.4 + 0.55 * (T - target)) : Math.min(2.4, 1.15 + 0.45 * (target - T))) * 1000; }   // folding up takes a little longer
      if (T !== tTo) {
        if (reduce) { T = tTo; }
        else {
          var p = Math.min(1, (now - tStart) / tDur);
          var e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
          T = p >= 1 ? tTo : tFrom + (tTo - tFrom) * e;
        }
      }
      setPose(T);
      if (!dragging && (Math.abs(vx) > 0.02 || Math.abs(vy) > 0.02)) { applyRot(vx, vy); vx *= 0.93; vy *= 0.93; }
      if (resetting) {
        rig.quaternion.slerp(aimQ, reduce ? 1 : 0.07);
        if (rig.quaternion.angleTo(aimQ) < 0.003) { rig.quaternion.copy(aimQ); resetting = false; }
      }
      // camera glides at the same pace on any screen; while the poster is moving it may pull back but never pushes in,
      // so when it folds up the view stays zoomed out for the first half, then settles in while it finishes
      var want = wantDist(), moving = T !== tTo && (now - tStart) / tDur < .5;   // start settling in about halfway through the fold
      if (moving && want < dist) want = dist;
      dist += (want - dist) * (reduce ? 1 : 1 - Math.exp(-dt * (moving ? 5 : 2.6)));
      camera.position.set(panX, panY, dist);
      camera.lookAt(panX, panY, 0);
      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }
    running = true; last = performance.now(); requestAnimationFrame(frame);
  }
})();
