// ---- What's inside the box: excavation block, dig tools and learning cards ----
// The box itself is CSS 3D. The contents are three.js models drawn on a transparent canvas laid over it,
// using a camera that matches the CSS perspective exactly. Every box panel is also drawn into the depth
// buffer only (invisible), so walls and lid hide the contents exactly where they should.
// Layout as seen from the front: block on the left, tools on the right, learning cards stacked underneath.
// Model units are inches; the box floor is 7.08 in deep (front to back) × 10.48 in wide.
(() => {
  if (typeof THREE === 'undefined') return;
  const PX_PER_IN = 72 * S; // dieline points → CSS px
  const PERSP = 2600;       // must match #stage perspective

  const canvas = document.createElement('canvas');
  canvas.id = 'contents';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
  stage.after(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .96;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 50, 20000);
  camera.position.set(0, 0, PERSP); camera.lookAt(0, 0, 0);

  // Lighting matches the box: same direction as the CSS LIGHT (y flipped into three's y-up world), warm key.
  // soft sky + bounce from the box liner, one warm key, and a faint cool fill so shadows aren't dead
  scene.add(new THREE.HemisphereLight(0xfdf3e6, 0x6b6157, .58));
  const fill = new THREE.DirectionalLight(0xdfe8f0, .22); scene.add(fill, fill.target);
  const key = new THREE.DirectionalLight(0xffe9cf, 1.55);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = 1.5;
  key.shadow.radius = 4;
  Object.assign(key.shadow.camera, { left: -1100, right: 1100, top: 1100, bottom: -1100, near: 1, far: 6000 });
  scene.add(key, key.target);

  // ---------- noise ----------
  function hash(x, y) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
  function vn(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  function fbm(x, y, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * vn(x * f, y * f); f *= 2.03; a *= .5; } return s; }
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();

  // ---------- excavation block (sandstone, 7 × 4.5 × 1.8 in) ----------
  function makeBlock() {
    const hx = 3.5, hy = .9, hz = 2.25;
    let g = new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2, 160, 40, 104);
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    g = THREE.BufferGeometryUtils.mergeVertices(g);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const cMid = lin('#a8906f'), cLight = lin('#bea684'), cDark = lin('#7c664c'), tmp = new THREE.Color();
    const ridged = (a, b, o) => 1 - Math.abs(2 * fbm(a, b, o) - 1);
    for (let i = 0; i < p.count; i++) {
      const x0 = p.getX(i), y0 = p.getY(i), z0 = p.getZ(i);
      let x = x0, y = y0, z = z0;
      const ex = 1 - Math.abs(x) / hx, ez = 1 - Math.abs(z) / hz, edge = Math.min(ex, ez);
      const u = ex < ez ? z : x;
      const crag = ridged(u * .9 + 7, y * 1.6, 4), grit = fbm(u * 8, y * 8, 3);
      const ledge = Math.sin(y * 11 + fbm(u * .7, 2, 3) * 4);
      const grit2 = fbm(u * 17 + 3, y * 17, 2);
      const s = .22 * (crag - .5) + .10 * (grit - .5) + .05 * (grit2 - .5) + .035 * ledge + .05;
      const sideW = 1 - ss(0, .07, edge);
      const top = ss(.5, .9, y);
      // keep the sides inside the 4.5 in footprint so the block never pokes through the box walls
      if (ex < ez) x += Math.sign(x) * (s - .12) * sideW * (1 - top * .5); else z += Math.sign(z) * (s - .12) * sideW * (1 - top * .5);
      const big = fbm(x * .45, z * .45, 3), rid = ridged(x * 1.05 + z * .3, z * 1.25 - x * .2, 4), chips = fbm(x * 4.5, z * 4.5, 3);
      const fine = fbm(x * 11 + 5, z * 11, 2);
      let h = .30 * big + .26 * Math.pow(rid, 2.2) + .13 * chips + .06 * fine - .32;
      h *= ss(0, .2, edge) * .75 + .25;
      y += top * h;
      const r = ss(.35, .9, y0) * (1 - ss(0, .18, edge)) * (.28 + .25 * fbm(u * 1.3, 5, 3));
      y -= r;
      const lift = ss(.2, .9, y0);
      const corner = (1 - ss(0, .3, ex)) * (1 - ss(0, .3, ez));
      const pull = lift * (.08 + .4 * corner) * (.8 + .4 * fbm(u * .9, 9, 2));
      const len = Math.hypot(x, z) || 1;
      x -= x / len * pull * (Math.abs(x) / hx * .6 + .4); z -= z / len * pull * (Math.abs(z) / hz * .6 + .4);
      p.setXYZ(i, x, y, z);
      const mott = fbm(x * .8 + z * .5, y * .8 + z * .3, 4);
      tmp.copy(cMid).lerp(cLight, ss(.45, .75, mott) * .8);
      const crev = top > .5 ? (1 - Math.pow(rid, 1.5)) * .55 + ss(.55, .3, chips) * .25 : ss(.5, .2, crag) * .6 + ss(.6, 1, ledge) * .25;
      tmp.lerp(cDark, Math.min(.85, crev));
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0 });
    mat.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec3 vGrit;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrit=position;');
      sh.fragmentShader = `varying vec3 vGrit;
float gh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
vec3 gh3(vec3 p){return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);}
vec2 grit(vec3 p,float k){vec3 c=floor(p*k);float best=1e9,id=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int l=-1;l<=1;l++){vec3 n=c+vec3(i,j,l);vec3 q=(n+gh3(n))/k;float d=length(p-q);if(d<best){best=d;id=gh(n);}}
  return vec2(best*k,id);}
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{vec2 a=grit(vGrit,22.);float ra=.10+.12*fract(a.y*13.);
 if(a.y>.78)diffuseColor.rgb*=mix(.5,1.,smoothstep(ra*.75,ra,a.x));
 else if(a.y<.10)diffuseColor.rgb=mix(diffuseColor.rgb*1.22,diffuseColor.rgb,smoothstep(ra*.75,ra,a.x));
 vec2 b=grit(vGrit+7.3,55.);float rb=.12+.1*fract(b.y*7.);
 if(b.y>.6)diffuseColor.rgb*=mix(.72,1.,smoothstep(rb*.7,rb,b.x));}`);
    };
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true; m.position.y = hy;
    const grp = new THREE.Group(); grp.add(m); return grp;
  }

  // ---------- wood ----------
  function woodTex(base, streak) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = base; x.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 70; i++) { x.strokeStyle = streak; x.globalAlpha = .05 + Math.random() * .12; x.lineWidth = .5 + Math.random() * 1.8;
      const y0 = Math.random() * 64; x.beginPath(); x.moveTo(0, y0);
      for (let k = 0; k <= 512; k += 32) x.lineTo(k, y0 + Math.sin(k * .01 + i) * 3 * Math.random()); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  }
  const woodLight = new THREE.MeshStandardMaterial({ map: woodTex('#d9a985', '#87502f'), roughness: .6 });
  const woodPink = new THREE.MeshStandardMaterial({ map: woodTex('#dea184', '#924529'), roughness: .55 });
  const woodHead = new THREE.MeshStandardMaterial({ map: woodTex('#b07a58', '#58301c'), roughness: .65 });
  const shade = o => { o.traverse(c => { if (c.isMesh) c.castShadow = c.receiveShadow = true; }); return o; };

  function makeMallet() {
    const g = new THREE.Group();
    const prof = [[0, -.7], [.33, -.7], [.38, -.66], [.42, -.2], [.37, -.14], [.30, -.08], [.30, .06], [.37, .12], [.42, .18], [.38, .66], [.33, .7], [0, .7]].map(([r, y]) => new THREE.Vector2(r, y));
    const head = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), woodHead);
    head.rotation.set(Math.PI / 2, 0, 0);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 5.6, 24), woodPink);
    handle.rotation.z = Math.PI / 2; handle.position.x = 3;
    g.add(head, handle); return shade(g);
  }
  function makePick() {
    const L = 6, r = .18, taper = 1.1;
    const geo = new THREE.CylinderGeometry(r, r, L, 32, 60);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i); if (y <= L / 2 - taper) continue;
      const t = (y - (L / 2 - taper)) / taper; let x = p.getX(i), z = p.getZ(i);
      x = x > 0 ? x * (1 - t) * (1 - t * .1) : x * (1 - .75 * t);
      x -= t * t * r * .15; z *= 1 - .55 * t;
      p.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, woodLight); m.rotation.z = -Math.PI / 2; m.rotation.x = Math.PI;
    const g = new THREE.Group(); g.add(m); return shade(g);
  }
  function makeBrush() {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(0, -.26); s.lineTo(.6, -.23); s.bezierCurveTo(1.6, -.22, 2.2, -.36, 4.6, -.34);
    s.absarc(4.6, 0, .34, -Math.PI / 2, Math.PI / 2, false);
    s.bezierCurveTo(2.2, .36, 1.6, .22, .6, .23); s.lineTo(0, .26); s.closePath();
    const hg = new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 3, curveSegments: 24 });
    hg.translate(0, 0, -.035);
    const uv = hg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .22, uv.getY(i) * .6);
    const handle = new THREE.Mesh(hg, woodLight);
    const metal = new THREE.MeshStandardMaterial({ color: 0xe2e6ec, metalness: .7, roughness: .22 });
    const fer = new THREE.Mesh(new THREE.BoxGeometry(.75, .68, .2), metal); fer.position.x = -.3;
    const crimpMat = new THREE.MeshStandardMaterial({ color: 0xaeb2b8, metalness: .8, roughness: .35 });
    const crimp = new THREE.Mesh(new THREE.BoxGeometry(.06, .7, .21), crimpMat); crimp.position.x = -.38;
    const crimp2 = crimp.clone(); crimp2.position.x = -.18;
    const N = 420, bg = new THREE.BoxGeometry(1, .022, .022); bg.translate(-.5, 0, 0);
    const bm = new THREE.MeshStandardMaterial({ color: '#ff6a1f', roughness: .55 });
    const inst = new THREE.InstancedMesh(bg, bm, N), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < N; i++) {
      const yy = (Math.random() - .5) * .64, zz = (Math.random() - .5) * .15, len = .85 + Math.random() * .1 - Math.abs(yy) * .05;
      e.set(0, (Math.random() - .5) * .08, yy * .12 + (Math.random() - .5) * .05); q.setFromEuler(e);
      M4.compose(new THREE.Vector3(-.6, yy, zz), q, new THREE.Vector3(len, 1, 1)); inst.setMatrixAt(i, M4);
    }
    g.add(handle, fer, crimp, crimp2, inst);
    g.rotation.x = -Math.PI / 2;
    const wrap = new THREE.Group(); wrap.add(g); return shade(wrap);
  }

  // ---------- learning cards (7 × 5 in, from the PDF) ----------
  const loader = new THREE.TextureLoader();
  function makeCard(frontSrc, backSrc) {
    const tex = src => { const t = loader.load(src, () => render()); t.encoding = THREE.sRGBEncoding; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
    const W = 7, H = 5, TH = .02;
    const edge = new THREE.MeshStandardMaterial({ color: 0xf2ede4, roughness: .8 });
    const mats = [edge, edge, // ±x
      new THREE.MeshStandardMaterial({ map: tex(frontSrc), roughness: .55 }), // +y face (up)
      new THREE.MeshStandardMaterial({ map: tex(backSrc), roughness: .55 }),  // -y face
      edge, edge];
    const m = new THREE.Mesh(new THREE.BoxGeometry(W, TH, H), mats);
    m.position.y = TH / 2; m.castShadow = m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); return g;
  }

  // ---------- layout inside the box (x: front → back, z: left → right as seen from the front, y: up) ----------
  // The box floor runs x 0…7.08, z 0…10.48 in. z runs from the viewer's left to right; y is up out of the floor.
  const FLOOR_X = 509.67 / 72, FLOOR_Z = 754.4 / 72;
  const kit = new THREE.Group(); kit.matrixAutoUpdate = false; scene.add(kit);

  const cards = new THREE.Group();
  const card1 = makeCard('cards/card-1.jpg', 'cards/card-2.jpg'); // "You found a Parasaurolophus"
  const card2 = makeCard('cards/card-4.jpg', 'cards/card-3.jpg'); // "Assembly instructions"
  card2.rotation.y = .05; card2.position.set(-.05, 0, .12);
  card1.rotation.y = -.025; card1.position.set(.04, .021, -.05);
  // text reads upright from the front: card top points to the back of the box
  cards.add(card2, card1); cards.rotation.y = -Math.PI / 2;
  cards.position.set(FLOOR_X / 2, 0, FLOOR_Z / 2);

  const items = new THREE.Group(); items.position.y = .045; // resting on the card stack
  const block = makeBlock();  // 7 in front to back, 4.5 in across
  block.scale.setScalar(.88); // ~6.2 × 4 in, leaves breathing room to the walls
  block.position.set(FLOOR_X / 2, 0, .55 + 2.25 * .88);
  const mallet = makeMallet(); mallet.position.set(.85, .42, 7.75);
  const pick = makePick(); pick.position.set(FLOOR_X / 2 + .05, .18, 8.67); pick.rotation.y = .015;
  const brush = makeBrush(); brush.position.set(1.9, .1, 9.43); brush.rotation.y = -.02;
  items.add(block, mallet, pick, brush);
  kit.add(cards, items);
  block.userData.item = 'block'; mallet.userData.item = 'mallet'; pick.userData.item = 'pick'; brush.userData.item = 'brush'; cards.userData.item = 'cards';
  const pickables = [block, mallet, pick, brush, cards];

  // soft contact shadows on the box floor and walls (drawn over the CSS liner)
  const floorShadow = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_X, FLOOR_Z), new THREE.ShadowMaterial({ opacity: .34 }));
  floorShadow.rotation.x = -Math.PI / 2; floorShadow.position.set(FLOOR_X / 2, .001, FLOOR_Z / 2); floorShadow.receiveShadow = true;
  kit.add(floorShadow);

  // ---------- invisible box panels (depth only) ----------
  const occMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const occluders = P.map(p => {
    const [x0, y0, x1, y1] = p.r, pad = 1.2;
    const pts = p.clip ? p.clip.map(([x, y]) => [(x - x0) * S, (y - y0) * S])
                       : [[-pad, -pad], [p.w + pad, -pad], [p.w + pad, p.h + pad], [-pad, p.h + pad]];
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: T * S, bevelEnabled: false });
    geo.translate(0, 0, -T * S);
    const m = new THREE.Mesh(geo, occMat); m.matrixAutoUpdate = false; m.renderOrder = -1; m.castShadow = true;
    scene.add(m); return { p, m };
  });

  // ---------- sync with the CSS scene ----------
  const FLIP = new THREE.Matrix4().makeScale(1, -1, 1);
  const tmpM = new THREE.Matrix4();
  const toThree = (dom, out) => out.fromArray(dom.toFloat64Array());
  // base-panel px → model inches: floor sits on the inside face of the base
  const KIT_LOCAL = new THREE.Matrix4().makeTranslation(0, 0, -T * S)
    .multiply(new THREE.Matrix4().makeScale(PX_PER_IN, PX_PER_IN, PX_PER_IN))
    .multiply(new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, FLOOR_Z, 0, -1, 0, 0, 0, 0, 0, 1)); // CSS space is left-handed, so mirror once

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = 2 * Math.atan(h / 2 / PERSP) * 180 / Math.PI; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  window.renderContents = () => {
    const show = open > .01;
    canvas.style.visibility = show ? 'visible' : 'hidden';
    if (!show) return;
    // #world sits at the perspective origin unless a scene layout moves it
    const sr = stage.getBoundingClientRect(), wr = world.getBoundingClientRect();
    const off = new THREE.Matrix4().makeTranslation(wr.left - (sr.left + sr.width / 2), wr.top - (sr.top + sr.height / 2), 0);
    const pre = FLIP.clone().multiply(off);
    for (const { p, m } of occluders) { m.matrix.copy(pre).multiply(toThree(p.m, tmpM)); m.matrixWorldNeedsUpdate = true; }
    kit.matrix.copy(pre).multiply(toThree(byId.base.m, tmpM)).multiply(KIT_LOCAL); kit.matrixWorldNeedsUpdate = true;
    // light: same direction as the box shading, aimed at the box centre
    const c = new THREE.Vector3(FLOOR_X / 2, 1.5, FLOOR_Z / 2).applyMatrix4(kit.matrix);
    key.target.position.copy(c);
    key.position.set(c.x + LIGHT[0] * 3000, c.y - LIGHT[1] * 3000, c.z + LIGHT[2] * 3000);
    key.target.updateMatrixWorld();
    fill.target.position.copy(c);
    fill.position.set(c.x - LIGHT[0] * 3000, c.y + LIGHT[1] * 1500, c.z + 2000);
    fill.target.updateMatrixWorld();
    renderer.render(scene, camera);
  };
  render();

  // ================= Click anything inside for a closer look =================
  const INFO = {
    block:  { name: 'Excavation block', note: 'Dig through the sandstone to uncover 22 bone pieces.' },
    mallet: { name: 'Mallet', note: 'For tapping the pick stick into the block.' },
    pick:   { name: 'Pick stick', note: 'Chisel tip for chipping away the sandstone.' },
    brush:  { name: 'Brush', note: 'Sweeps the dust off each bone as it appears.' },
  };
  const css = document.createElement('style');
  css.textContent = `
  #inspect { position: fixed; inset: 0; z-index: 20; display: none; background: rgba(14, 24, 32, .58);
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); opacity: 0; transition: opacity .25s ease; }
  #inspect.show { opacity: 1; }
  #inspect canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; touch-action: none; }
  #inspect canvas:active { cursor: grabbing; }
  #inspect .close { position: absolute; top: 20px; right: 20px; z-index: 2; width: 44px; height: 44px; border-radius: 50%;
    border: 1px solid rgba(255,255,255,.35); background: rgba(255,255,255,.12); color: #fff; font: 300 26px/1 -apple-system, sans-serif; cursor: pointer; }
  #inspect .close:hover { background: rgba(255,255,255,.22); }
  #inspect .close:focus-visible, #inspect .flip:focus-visible { outline: 3px solid #f3b34f; outline-offset: 4px; }
  #inspect .label { position: absolute; left: 0; right: 0; bottom: 28px; text-align: center; color: #fcf2da; pointer-events: none;
    font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif; }
  #inspect .label strong { display: block; font-size: 20px; font-weight: 600; letter-spacing: .01em; color: #fff; margin-bottom: 4px; }
  #inspect .label span { opacity: .75; }
  #inspect .cards { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; flex-wrap: wrap;
    gap: 40px; padding: 80px 32px 110px; box-sizing: border-box; overflow: auto; }
  #inspect.is-cards .cards { display: flex; }
  #inspect.is-cards canvas { display: none; }
  #inspect figure { margin: 0; flex: 1 1 420px; max-width: 560px; }
  #inspect .flip { display: block; width: 100%; aspect-ratio: 7/5; padding: 0; border: 0; background: none; perspective: 1800px; cursor: pointer; border-radius: 6px; }
  #inspect .inner { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; transition: transform .7s cubic-bezier(.2,.7,.2,1); }
  #inspect .flip[aria-pressed="true"] .inner { transform: rotateY(180deg); }
  #inspect .side { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; border-radius: 6px; overflow: hidden;
    box-shadow: 0 1px 2px rgba(0,0,0,.15), 0 18px 40px rgba(0,0,0,.35); }
  #inspect .side img { width: 100%; height: 100%; display: block; object-fit: cover; }
  #inspect .side.back { transform: rotateY(180deg); }
  #inspect figcaption { display: flex; justify-content: space-between; align-items: baseline; margin-top: 14px; color: rgba(252,242,218,.75);
    font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif; }
  #inspect figcaption strong { color: #fff; font-weight: 600; font-size: 14px; }
  @media (prefers-reduced-motion: reduce) { #inspect, #inspect .inner { transition: none; } }`;
  document.head.appendChild(css);

  const ov = document.createElement('div');
  ov.id = 'inspect'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Closer look');
  const card = (front, back, name) => `<figure><button class="flip" type="button" aria-pressed="false" aria-label="${name}. Flip to see the back.">
      <div class="inner"><div class="side front"><img src="${front}" alt=""></div><div class="side back"><img src="${back}" alt=""></div></div></button>
      <figcaption><strong>${name}</strong><span>Click to flip</span></figcaption></figure>`;
  ov.innerHTML = `<canvas></canvas><button class="close" type="button" aria-label="Close">×</button>
    <div class="cards">${card('cards/card-1.jpg', 'cards/card-2.jpg', 'Parasaurolophus card')}${card('cards/card-4.jpg', 'cards/card-3.jpg', 'Assembly instructions')}</div>
    <div class="label"><strong></strong><span></span></div>`;
  document.body.appendChild(ov);
  ov.querySelectorAll('.flip').forEach(b => b.addEventListener('click', () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')));

  // the 3D close-up viewer
  const vCanvas = ov.querySelector('canvas');
  const vr = new THREE.WebGLRenderer({ canvas: vCanvas, antialias: true, alpha: true });
  vr.setClearColor(0, 0); vr.setPixelRatio(Math.min(devicePixelRatio, 2));
  vr.outputEncoding = THREE.sRGBEncoding; vr.toneMapping = THREE.ACESFilmicToneMapping; vr.toneMappingExposure = 1;
  const vScene = new THREE.Scene();
  vScene.add(new THREE.HemisphereLight(0xfdf3e6, 0x6b6157, .62));
  const vKey = new THREE.DirectionalLight(0xffe9cf, 1.5); vKey.position.set(-6, 10, 7); vScene.add(vKey);
  const vRim = new THREE.DirectionalLight(0xdfe8f0, .45); vRim.position.set(8, 4, -8); vScene.add(vRim);
  const vCam = new THREE.PerspectiveCamera(30, 1, .05, 200);
  const controls = new THREE.OrbitControls(vCam, vCanvas);
  controls.enableDamping = true; controls.enablePan = false; controls.autoRotate = false;
  let shown = null, loop = 0, lastFocus = null;

  function sizeViewer() { vr.setSize(innerWidth, innerHeight, false); vCam.aspect = innerWidth / innerHeight; vCam.updateProjectionMatrix(); }
  addEventListener('resize', () => { if (ov.style.display === 'block') sizeViewer(); });

  function openInspect(key) {
    lastFocus = document.activeElement;
    ov.classList.toggle('is-cards', key === 'cards');
    const lab = ov.querySelector('.label');
    if (key === 'cards') {
      lab.querySelector('strong').textContent = 'Learning cards'; lab.querySelector('span').textContent = 'Click a card to flip it · Esc to close';
      ov.querySelectorAll('.flip').forEach(b => b.setAttribute('aria-pressed', 'false'));
    } else {
      lab.querySelector('strong').textContent = INFO[key].name; lab.querySelector('span').textContent = INFO[key].note + ' Drag to turn · Esc to close';
      const src = pickables.find(o => o.userData.item === key);
      shown = src.clone(); shown.position.set(0, 0, 0); shown.rotation.set(0, 0, 0);
      shown.scale.copy(src.scale);
      vScene.add(shown);
      const box = new THREE.Box3().setFromObject(shown), c = box.getCenter(new THREE.Vector3());
      shown.position.sub(c);
      const r = box.getBoundingSphere(new THREE.Sphere()).radius;
      sizeViewer();
      const dist = r / Math.sin(THREE.MathUtils.degToRad(vCam.fov / 2)) * (vCam.aspect < 1 ? 1.5 : 1.15);
      const dir = key === 'block' ? new THREE.Vector3(.45, .6, .9) : new THREE.Vector3(.25, .85, .55);
      vCam.position.copy(dir.normalize().multiplyScalar(dist)); controls.target.set(0, 0, 0);
      controls.minDistance = dist * .45; controls.maxDistance = dist * 2.2; controls.update();
      const tick = () => { controls.update(); vr.render(vScene, vCam); loop = requestAnimationFrame(tick); };
      tick();
    }
    ov.style.display = 'block'; requestAnimationFrame(() => ov.classList.add('show'));
    ov.querySelector('.close').focus();
  }
  function closeInspect() {
    if (ov.style.display !== 'block') return;
    ov.classList.remove('show');
    cancelAnimationFrame(loop);
    if (shown) { vScene.remove(shown); shown = null; }
    setTimeout(() => { if (!ov.classList.contains('show')) ov.style.display = 'none'; }, 250);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  ov.querySelector('.close').addEventListener('click', closeInspect);
  ov.addEventListener('click', e => { if (e.target === ov || e.target.classList.contains('cards')) closeInspect(); });
  addEventListener('keydown', e => {
    if (ov.style.display !== 'block') return;
    if (e.key === 'Escape') { e.preventDefault(); closeInspect(); }
    if (e.key === 'Tab') { // keep focus inside the dialog
      const f = [...ov.querySelectorAll('button')].filter(b => b.offsetParent !== null);
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
    e.stopImmediatePropagation(); // don't let H / space reach the box controls underneath
  }, true);

  // picking in the box: a click (not a drag) on something visible inside
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const occMeshes = occluders.map(o => o.m);
  function itemAt(x, y) {
    if (open < .95) return null;
    ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects([...occMeshes, ...pickables], true)[0];
    if (!hit) return null;
    let o = hit.object; while (o && !o.userData.item) o = o.parent;
    return o ? o.userData.item : null; // a box panel in front → null
  }
  let down = null;
  stage.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  stage.addEventListener('pointerup', e => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), quick = performance.now() - down.t < 500;
    down = null;
    if (moved < 6 && quick) { const k = itemAt(e.clientX, e.clientY); if (k) openInspect(k); }
  });
  let hoverQueued = false;
  stage.addEventListener('pointermove', e => {
    if (drag || hoverQueued) return; hoverQueued = true;
    requestAnimationFrame(() => { hoverQueued = false; stage.style.cursor = itemAt(e.clientX, e.clientY) ? 'pointer' : ''; });
  });
  // tell people they can click once the box is open
  const hint = document.getElementById('hint'), baseHint = hint.textContent;
  const prev = window.renderContents;
  window.renderContents = () => { prev(); hint.textContent = open > .95 ? 'Click anything inside for a closer look · Drag to rotate' : baseHint; };
})();
