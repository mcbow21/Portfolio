// ---- ?rockscene : the box resting on a limestone slab on rumpled linen, soft olive-leaf shadows ----
// Everything is drawn in three.js so the box, rock, cloth and leaves share one light and real shadows.
// The box is built from the same dieline panels and fold matrices as the CSS mockup (so its sides are exact),
// textured straight from box.svg. Units: CSS px for the box (from the mockup), inches for the set ("kit space").
(() => {
  if (!params.has('rockscene') || typeof THREE === 'undefined') return;
  const PERSP = 2600, PX_PER_IN = 72 * S, Tin = T / 72;
  const num = (k, d) => params.has(k) ? parseFloat(params.get(k)) : d;

  const canvas = document.createElement('canvas'); canvas.id = 'rock';
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%' });
  document.body.prepend(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 3));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = num('exp', .82);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.setClearColor(0xd9d0c5, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 50, 40000);
  camera.position.set(0, 0, PERSP); camera.lookAt(0, 0, 0);
  if (THREE.RoomEnvironment) {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new THREE.RoomEnvironment(), .04).texture; // soft neutral fill
  }

  // ---------- noise ----------
  function hash(x, y) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
  function vn(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  function fbm(x, y, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * vn(x * f, y * f); f *= 2.03; a *= .5; } return s; }
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();
  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---------- the box, from the dieline ----------
  const boxCanvas = document.createElement('canvas');
  const RES = num('res', 2.2);
  boxCanvas.width = Math.round(SVG_W * RES); boxCanvas.height = Math.round(SVG_H * RES);
  const boxTex = new THREE.CanvasTexture(boxCanvas);
  boxTex.flipY = false; boxTex.encoding = THREE.sRGBEncoding; boxTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  let ready = false;
  const img = new Image();
  img.onload = () => { boxCanvas.getContext('2d').drawImage(img, 0, 0, boxCanvas.width, boxCanvas.height); boxTex.needsUpdate = true; ready = true; render(); };
  img.src = 'box.svg?v=2';

  const printMat = new THREE.MeshStandardMaterial({ map: boxTex, roughness: .82, metalness: 0, envMapIntensity: .1 });
  const insideMat = new THREE.MeshStandardMaterial({ color: lin('#c0d2cb'), roughness: .85 });
  const edgeCanvas = document.createElement('canvas'); edgeCanvas.width = 8; edgeCanvas.height = 64;
  { const g = edgeCanvas.getContext('2d'); g.fillStyle = '#8c6f4c'; g.fillRect(0, 0, 8, 64);
    g.fillStyle = '#0c2332'; g.fillRect(0, 0, 8, 10); g.fillStyle = '#c0d2cb'; g.fillRect(0, 54, 8, 10); }
  const edgeTex = new THREE.CanvasTexture(edgeCanvas); edgeTex.flipY = false; edgeTex.encoding = THREE.sRGBEncoding;
  const edgeMat = new THREE.MeshStandardMaterial({ map: edgeTex, roughness: .9, side: THREE.DoubleSide });

  function polyGeo(pts, uvFn) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { const [u, v] = uvFn(pos.getX(i), pos.getY(i)); uv.setXY(i, u, v); }
    return g;
  }
  function flipFaces(g) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setZ(i, -n.getZ(i)); return g; }
  const boxParts = []; // { mesh, p, extra: DOMMatrix | null }
  for (const p of P) {
    const [x0, y0, x1, y1] = p.r;
    const toUV = (x, y) => [(x / S + x0) / SVG_W, (y / S + y0) / SVG_H];
    const rect = r => [[(r[0] - x0) * S, (r[1] - y0) * S], [(r[2] - x0) * S, (r[1] - y0) * S], [(r[2] - x0) * S, (r[3] - y0) * S], [(r[0] - x0) * S, (r[3] - y0) * S]];
    const clipLocal = p.clip ? p.clip.map(([x, y]) => [(x - x0) * S, (y - y0) * S]) : rect(p.r);
    const front = new THREE.Mesh(polyGeo(p.vis ? rect(p.vis) : clipLocal, toUV), printMat);
    const backG = flipFaces(polyGeo(clipLocal, () => [0, 0])); backG.translate(0, 0, -T * S);
    const back = new THREE.Mesh(backG, insideMat);
    for (const m of [front, back]) { m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; scene.add(m); boxParts.push({ mesh: m, p, extra: null }); }
    for (const e of p.el.querySelectorAll(':scope > .edge')) {
      const w = parseFloat(e.style.width), h = parseFloat(e.style.height);
      const g = polyGeo([[0, 0], [w, 0], [w, h], [0, h]], (x, y) => [x / w, y / h]);
      const m = new THREE.Mesh(g, edgeMat); m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; scene.add(m);
      boxParts.push({ mesh: m, p, extra: new DOMMatrix(e.style.transform) });
    }
  }

  // ---------- kit space (inches): x front→back, y up, z left→right; y = 0 is the inside of the box floor ----------
  const kit = new THREE.Group(); kit.matrixAutoUpdate = false; scene.add(kit);
  const FLOOR_X = 509.67 / 72, FLOOR_Z = 754.4 / 72, CX = FLOOR_X / 2, CZ = FLOOR_Z / 2;
  const BOT = -Tin; // underside of the box
  const ROCK_TONE = num('rk', 1.2);

  // ---------- limestone slab ----------
  // Outline: an irregular rounded slab around the box, a little larger toward the back-left.
  const RC = [CX + .5, CZ - .4], RA = num('rockA', 7.6), RB = num('rockB', 9.4);
  const outline = th => { const c = Math.cos(th), s = Math.sin(th);
    const base = 1 / Math.sqrt((c / RA) ** 2 + (s / RB) ** 2);
    return base * (1 + .2 * (fbm(c * 1.3 + 4, s * 1.3 + 7, 3) - .5) + .07 * (fbm(c * 5 + 1, s * 5 + 3, 2) - .5) + .025 * (fbm(c * 16, s * 16, 2) - .5)); };
  const insideDist = (x, z) => { const dx = x - RC[0], dz = z - RC[1], r = Math.hypot(dx, dz), R = outline(Math.atan2(dz, dx)); return R - r; };
  const footMask = (x, z) => { // 1 under the box (keeps the resting surface flat), 0 away from it
    const ex = Math.max(0, -.4 - x, x - FLOOR_X - .4), ez = Math.max(0, -.4 - z, z - FLOOR_Z - .4);
    return 1 - ss(0, 1.4, Math.hypot(ex, ez)); };
  function rockHeight(x, z) {
    const d = insideDist(x, z);
    if (d < 0) return -6;
    const ridged = .6 + .4 * (1 - Math.abs(2 * fbm(x * .35 + 3, z * .35 + 1, 4) - 1));
    const away = 1 - footMask(x, z);
    const pits = ss(.62, .78, fbm(x * 2.6 + 5, z * 2.6 + 1, 3)) * .07 + ss(.7, .85, fbm(x * 6 + 2, z * 6 + 9, 2)) * .03;
    const rim = 1 - ss(0, 3.5, d); // the slab falls away toward its edge
    let top = BOT - .015 + away * (.55 * (fbm(x * .22, z * .22, 4) - .5) + .2 * (ridged - .6) + .07 * (fbm(x * 1.6, z * 1.6, 3) - .5) - .45 * rim * (.6 + .8 * fbm(x * .5 + 2, z * .5, 2))) - pits * (.35 + away);
    // broken edge: a narrow rounded lip, then a steep, uneven face down to the cloth
    const lip = .7 + 1.1 * fbm(x * .9 + 9, z * .9 + 2, 3);
    const f = ss(0, lip, d);
    const face = .25 * (fbm(x * 1.4, z * 1.4, 3) - .5); // broken ledges down the side
    return -3.2 + (top + 3.2 + face * (1 - f)) * Math.pow(f, .55);
  }
  {
    const x0 = RC[0] - RA * 1.35, x1 = RC[0] + RA * 1.35, z0 = RC[1] - RB * 1.35, z1 = RC[1] + RB * 1.35;
    const NX = 300, NZ = 360;
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, NX, NZ); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3), tmp = new THREE.Color();
    const cBase = lin('#c2b49c'), cLight = lin('#d8cdb9'), cWarm = lin('#ad9878'), cDark = lin('#857560'), cCrack = lin('#6a5b49');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = rockHeight(x, z); pos.setY(i, y);
      const m = fbm(x * .45 + 2, z * .45 + 8, 4), st = fbm(x * .18 + 11, z * .18 + 5, 3);
      tmp.copy(cBase).lerp(cLight, ss(.42, .7, m) * .85).lerp(cWarm, ss(.55, .8, st) * .55);
      const crack = 1 - Math.abs(2 * fbm(x * .5 + 17, z * .5 + 3, 4) - 1);
      tmp.lerp(cCrack, ss(.985, .998, crack) * .2);
      tmp.lerp(cDark, ss(.6, .8, fbm(x * 2.6 + 5, z * 2.6 + 1, 3)) * .32); // shadowy pits
      const side = ss(-.05, -.9, y - BOT); // darker, rougher down the sides
      tmp.lerp(cDark, side * .35 + ss(.66, .8, fbm(x * 2.4, z * 2.4, 2)) * .18);
      tmp.multiplyScalar(ROCK_TONE);
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const st = document.createElement('canvas'); st.width = st.height = 1024; const sg = st.getContext('2d');
    const id = sg.createImageData(1024, 1024);
    for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) {
      const u = i / 1024 * 24, v = j / 1024 * 24; // tiles seamlessly enough at this scale
      let n = .55 * fbm(u * .6, v * .6, 4) + .3 * fbm(u * 2.2 + 7, v * 2.2, 3) + .15 * vn(u * 9, v * 9);
      const pit = ss(.64, .72, fbm(u * 1.7 + 3, v * 1.7 + 11, 3));
      n = n * (1 - .45 * pit);
      const k = (j * 1024 + i) * 4, val = Math.max(0, Math.min(255, 150 + (n - .5) * 210));
      id.data[k] = id.data[k + 1] = id.data[k + 2] = val; id.data[k + 3] = 255;
    }
    sg.putImageData(id, 0, 0);
    seed = 5; // a scatter of small dark holes
    for (let q = 0; q < 900; q++) { const r = .6 + rnd() * rnd() * 4.5; sg.fillStyle = `rgba(40,32,24,${.25 + rnd() * .45})`;
      sg.beginPath(); sg.ellipse(rnd() * 1024, rnd() * 1024, r, r * (.6 + rnd() * .5), rnd() * 3, 0, 7); sg.fill(); }
    const stoneTex = new THREE.CanvasTexture(st); stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(2.2, 2.2);
    stoneTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const stoneCol = new THREE.CanvasTexture(st); stoneCol.wrapS = stoneCol.wrapT = THREE.RepeatWrapping; stoneCol.repeat.set(2.2, 2.2); stoneCol.encoding = THREE.LinearEncoding;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .2, bumpMap: stoneTex, bumpScale: num('rbump', .035), map: stoneCol });
    mat.onBeforeCompile = sh => { // fine grit and sparkle speckles, drawn per pixel so they stay round
      sh.vertexShader = 'varying vec3 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
      sh.fragmentShader = `varying vec3 vP;
float gh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
vec3 gh3(vec3 p){return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);}
vec2 grit(vec3 p,float k){vec3 c=floor(p*k);float best=1e9,id=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int l=-1;l<=1;l++){vec3 n=c+vec3(i,j,l);vec3 q=(n+gh3(n))/k;float d=length(p-q);if(d<best){best=d;id=gh(n);}}
  return vec2(best*k,id);}
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{vec2 a=grit(vP,9.);float ra=.12+.14*fract(a.y*13.);
 if(a.y>.82)diffuseColor.rgb*=mix(.62,1.,smoothstep(ra*.7,ra,a.x));
 else if(a.y<.08)diffuseColor.rgb=mix(diffuseColor.rgb*1.12,diffuseColor.rgb,smoothstep(ra*.7,ra,a.x));
 vec2 b=grit(vP+3.1,26.);float rb=.14;
 if(b.y>.7)diffuseColor.rgb*=mix(.82,1.,smoothstep(rb*.6,rb,b.x));}`);
    };
    const rock = new THREE.Mesh(g, mat); rock.castShadow = rock.receiveShadow = true; kit.add(rock);
  }

  // soft contact shadow where the box meets the slab
  {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.filter = 'blur(10px)'; g.fillStyle = 'rgba(40,28,18,.85)'; g.fillRect(22, 22, 212, 212);
    const t = new THREE.CanvasTexture(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_X + .55, FLOOR_Z + .55), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: num('ao', .55) }));
    m.rotation.x = -Math.PI / 2; m.position.set(CX, BOT + .004, CZ); m.renderOrder = 1; kit.add(m);
  }

  // ---------- linen cloth ----------
  // The cloth lies in its own tilted frame, so the slab (thicker on one side) holds the box at an angle.
  const clothFrame = new THREE.Group(); kit.add(clothFrame);
  clothFrame.position.set(CX, BOT - num('lift', 1.25), CZ);
  clothFrame.rotation.set(THREE.MathUtils.degToRad(num('tiltX', -7)), 0, THREE.MathUtils.degToRad(num('tiltZ', 9)));
  clothFrame.updateMatrix();
  {
    const SIZE = 110, N = 420;
    const g = new THREE.PlaneGeometry(SIZE, SIZE, N, N); g.rotateX(-Math.PI / 2);
    seed = 7;
    const folds = Array.from({ length: 34 }, () => {
      const a = rnd() * Math.PI, far = rnd() < .5;
      return { px: (rnd() - .5) * 60, pz: (rnd() - .5) * 60, dx: Math.cos(a), dz: Math.sin(a), amp: (far ? 1.6 : 1.0) * (.5 + rnd()), w: 1.0 + rnd() * 2.2, len: 7 + rnd() * 16 };
    });
    const pos = g.attributes.position, v = new THREE.Vector3(), m = clothFrame.matrix;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      let h = 0;
      for (const f of folds) { // soft ridges that fade out along their length
        const rx = x - f.px, rz = z - f.pz, along = rx * f.dx + rz * f.dz, across = -rx * f.dz + rz * f.dx;
        h += f.amp * Math.exp(-(across * across) / (f.w * f.w)) * Math.exp(-(along * along) / (f.len * f.len));
      }
      h += 1.1 * (fbm(x * .05 + 3, z * .05 + 9, 3) - .5) + .18 * (fbm(x * .35, z * .35, 3) - .5);
      // the cloth bunches up against the slab
      v.set(x, 0, z).applyMatrix4(m);
      const d = -insideDist(v.x, v.z);
      if (d > -2) h += 1.0 * Math.exp(-Math.max(0, d) / 1.6) * (.6 + .8 * fbm(x * .3, z * .3, 2));
      pos.setY(i, h);
    }
    g.computeVertexNormals();
    // linen weave: slubby threads both ways
    const c = document.createElement('canvas'); c.width = c.height = 512; const x2 = c.getContext('2d');
    x2.fillStyle = '#d7cdc1'; x2.fillRect(0, 0, 512, 512);
    seed = 3;
    for (let i = 0; i < 512; i += 2) for (const vert of [0, 1]) {
      const l = 200 + rnd() * 50, a = .05 + rnd() * .1;
      x2.fillStyle = `rgba(${rnd() < .5 ? '255,250,240' : '120,104,88'},${a})`;
      vert ? x2.fillRect(i, 0, 1 + (rnd() < .15), 512) : x2.fillRect(0, i, 512, 1 + (rnd() < .15));
      if (rnd() < .08) { x2.fillStyle = `rgba(110,95,80,${.08 + rnd() * .08})`; vert ? x2.fillRect(i, rnd() * 512, 1.5, l) : x2.fillRect(rnd() * 512, i, l, 1.5); }
    }
    const weave = new THREE.CanvasTexture(c); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(70, 70);
    weave.encoding = THREE.sRGBEncoding; weave.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(70, 70);
    const mat = new THREE.MeshStandardMaterial({ map: weave, bumpMap: bump, bumpScale: .012, roughness: .97, envMapIntensity: .22, color: lin(params.get('cloth') ? '#' + params.get('cloth') : '#d3c8bb') });
    const cloth = new THREE.Mesh(g, mat); cloth.receiveShadow = true; cloth.castShadow = true; clothFrame.add(cloth);
  }

  // ---------- olive branch out of frame (only its shadow shows) ----------
  const LIGHT_DIR = new THREE.Vector3(num('lx', .55), num('ly', 1.25), num('lz', -.85)).normalize(); // toward the sun, in kit space
  const leafMat = new THREE.MeshStandardMaterial({ color: lin('#4f5b3a'), roughness: .7, side: THREE.DoubleSide });
  const branch = new THREE.Group(); kit.add(branch);
  {
    const leafShape = new THREE.Shape(); // narrow olive leaf, 1 unit long
    leafShape.moveTo(0, 0); leafShape.bezierCurveTo(.25, .09, .7, .085, 1, 0); leafShape.bezierCurveTo(.7, -.075, .25, -.08, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
    seed = 11;
    const twigs = [[0, 0, 0, 0], [1.5, .4, -1.2, .7], [-1.8, -.3, .9, -.6], [.6, 1.2, 2.2, .3], [-3, .6, 3.4, 1.1], [2.8, -.5, 2.8, -.9], [-.8, .9, -3, .4]];
    for (const [ox, oy, oz, ang] of twigs) {
      const tw = new THREE.Group(); tw.position.set(ox, oy, oz); tw.rotation.set(rnd() * .6, ang, rnd() * .4); branch.add(tw);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.03, .05, 9, 5), leafMat); stem.rotation.z = Math.PI / 2; stem.position.x = 4.5; stem.castShadow = true; tw.add(stem);
      for (let k = 0; k < 11; k++) {
        const t = k / 11, L = 2.4 + rnd() * 1.1;
        const lf = new THREE.Mesh(leafGeo, leafMat); lf.scale.set(L, L * (.8 + rnd() * .4), 1);
        lf.position.set(t * 8.5, 0, 0);
        lf.rotation.set(rnd() * Math.PI, (k % 2 ? 1 : -1) * (.5 + rnd() * .7), (k % 2 ? 1 : -1) * (.35 + rnd() * .5));
        lf.castShadow = true; tw.add(lf);
      }
    }
  }
  // sit the branch up along the light, offset so its shadow falls across the left of the box and the slab
  const BR_DIST = num('bd', 26);
  branch.position.copy(new THREE.Vector3(CX + num('bx', -1), 0, CZ + num('bz', -4)).addScaledVector(LIGHT_DIR, BR_DIST));
  branch.rotation.set(num('brx', .3), num('bry', .9), num('brz', .2));

  // ---------- light ----------
  scene.add(new THREE.HemisphereLight(0xf6f3ee, 0xb9ad9e, num('hemi', .3)));
  const sun = new THREE.DirectionalLight(0xfff5e8, num('sun', 1.9));
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = num('soft', 9); sun.shadow.bias = -.0004;
  scene.add(sun, sun.target);

  // ---------- sync with the mockup's camera ----------
  const FLIP = new THREE.Matrix4().makeScale(1, -1, 1), tmpM = new THREE.Matrix4();
  const toThree = dom => tmpM.clone().fromArray(dom.toFloat64Array());
  const KIT_LOCAL = new THREE.Matrix4().makeTranslation(0, 0, -T * S)
    .multiply(new THREE.Matrix4().makeScale(PX_PER_IN, PX_PER_IN, PX_PER_IN))
    .multiply(new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, FLOOR_Z, 0, -1, 0, 0, 0, 0, 0, 1));
  function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight;
    camera.fov = 2 * Math.atan(innerHeight / 2 / PERSP) * 180 / Math.PI; camera.updateProjectionMatrix(); }
  addEventListener('resize', () => { resize(); render(); }); resize();

  let frames = 0;
  window.renderRock = () => {
    const sr = stage.getBoundingClientRect(), wr = world.getBoundingClientRect();
    const pre = FLIP.clone().multiply(new THREE.Matrix4().makeTranslation(wr.left - (sr.left + sr.width / 2), wr.top - (sr.top + sr.height / 2), 0));
    for (const { mesh, p, extra } of boxParts) {
      mesh.matrix.copy(pre).multiply(toThree(extra ? p.m.multiply(extra) : p.m)); mesh.matrixWorldNeedsUpdate = true;
    }
    kit.matrix.copy(pre).multiply(toThree(byId.base.m)).multiply(KIT_LOCAL); kit.matrixWorldNeedsUpdate = true;
    scene.updateMatrixWorld(true);
    const c = new THREE.Vector3(CX, 0, CZ).applyMatrix4(kit.matrixWorld);
    const toSun = new THREE.Vector3(CX, 0, CZ).add(LIGHT_DIR).applyMatrix4(kit.matrixWorld).sub(c).normalize();
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(toSun, 6000); sun.target.updateMatrixWorld();
    const pxPerIn = new THREE.Vector3(1, 0, 0).applyMatrix4(kit.matrixWorld).sub(new THREE.Vector3().applyMatrix4(kit.matrixWorld)).length();
    const half = 30 * pxPerIn;
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 100, far: 12000 }); sun.shadow.camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (ready && ++frames > 2) window.__rockReady = true;
  };
  render();
})();
