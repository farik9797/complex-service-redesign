// Shared cutaway two-plate injection mould. Both scenes build from here.
// shortcut: procedural stand-in geometry, swap for the client's simplified STEP → glTF when it arrives.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

export function colors() {
  return {
    steel: new THREE.Color(css('--color-steel')),
    cut: new THREE.Color(css('--color-steel-cut')),
    plastic: new THREE.Color(css('--color-plastic')),
    melt: new THREE.Color(css('--color-accent')),
    coolant: new THREE.Color(css('--color-coolant')),
    ink: new THREE.Color(css('--color-ink')),
  };
}

// renderer + scene + lights inside a host element; returns null when WebGL is unavailable
export function makeStage(host, fov = 28) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.9;
  // key (casts the shadows between plates), cool rim from behind, soft warm fill from the left
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 7, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -5;
  key.shadow.camera.right = key.shadow.camera.top = 5;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  const rim = new THREE.DirectionalLight(0xbfd8ff, 1.6);
  rim.position.set(-6, 4, -7);
  const fill = new THREE.DirectionalLight(0xfff1e0, 0.5);
  fill.position.set(-8, -2, 5);
  scene.add(key, rim, fill);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  return { renderer, scene, camera, resize };
}

// pointer tilt (-1..1) and horizontal mouse drag (yaw offset)
export function pointer(canvas) {
  const s = { x: 0, y: 0, drag: 0 };
  let dragging = false, lastX = 0;
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    s.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    s.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (dragging) { s.drag = THREE.MathUtils.clamp(s.drag + (e.clientX - lastX) * 0.006, -0.7, 0.7); lastX = e.clientX; }
  });
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); } });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointerleave', () => { s.x = 0; s.y = 0; });
  return s;
}

// grayscale surface-finish textures: ground steel = fine streaks; section = face-mill arcs
function finishTexture(kind) {
  const s = 512, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, s, s);
  if (kind === 'ground') {
    for (let i = 0; i < 2200; i++) {
      const v = 70 + Math.random() * 120;
      g.fillStyle = `rgba(${v},${v},${v},${0.3 + Math.random() * 0.4})`;
      g.fillRect(Math.random() * s, Math.random() * s, 30 + Math.random() * 200, 1 + (Math.random() < 0.2));
    }
  } else {
    g.lineWidth = 2;
    for (let r = 4; r < s * 2; r += 4) { // tool passes: concentric arcs from a centre off the left edge
      const v = 100 + ((r / 4) % 2) * 50 + Math.random() * 30;
      g.strokeStyle = `rgb(${v},${v},${v})`;
      g.beginPath();
      g.arc(-s * 0.6, s * 0.5, r, -Math.PI / 2, Math.PI / 2);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (kind === 'ground') t.repeat.set(1.5, 1.5);
  return t;
}

export function buildMould(C) {
  const ground = finishTexture('ground');
  const arcs = finishTexture('arcs');
  // tool steel: ground faces with a brushed highlight; the section is finer and brighter
  const steel = new THREE.MeshPhysicalMaterial({
    color: C.steel, metalness: 1, roughness: 0.34,
    roughnessMap: ground, bumpMap: ground, bumpScale: 1.4, anisotropy: 0.7,
  });
  const cut = new THREE.MeshPhysicalMaterial({
    color: C.cut.clone().multiplyScalar(0.85), metalness: 1, roughness: 0.2,
    roughnessMap: arcs, bumpMap: arcs, bumpScale: 0.8, anisotropy: 0.8, anisotropyRotation: Math.PI / 2,
  });
  const brass = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(css('--color-brass')), metalness: 1, roughness: 0.3 });
  const dark = new THREE.MeshPhysicalMaterial({ color: 0x24292e, metalness: 0.9, roughness: 0.45 }); // black-oxide screws
  // forming parts get their own materials so they can glow during heat treatment
  const hotSteel = steel.clone();
  const hotCut = cut.clone();
  // outline only shows in the blueprint step (cycle3d fades it in); the solid model reads by light alone
  const edgeMat = new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0 });
  const D = 1.6; // depth of the cut-away half (z from -D to 0)
  const R = 0.035; // edge break on every plate

  const shade = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  function box(parent, x0, x1, y0, y1, s = steel, c = cut) {
    const w = x1 - x0, h = y1 - y0;
    const g = new RoundedBoxGeometry(w, h, D, 2, R);
    const m = shade(new THREE.Mesh(g, [s, s, s, s, c, s]));
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -D / 2);
    m.userData.h = h;
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, D)), edgeMat));
    parent.add(m);
    return m;
  }
  function halfCyl(parent, r, x0, x1, s = steel, c = cut) {
    const len = x1 - x0;
    const g = new THREE.CylinderGeometry(r, r, len, 48, 1, false, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2);
    const m = shade(new THREE.Mesh(g, s));
    m.position.set((x0 + x1) / 2, 0, 0);
    m.add(new THREE.Mesh(new THREE.PlaneGeometry(len, 2 * r), c));
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), edgeMat));
    parent.add(m);
    return m;
  }
  // hardware sitting on a plate's top face; (x, z) in world units, rides with the plate
  const topOf = (plate) => plate.userData.h / 2;
  function place(plate, obj, x, z) {
    obj.position.set(x - plate.position.x, topOf(plate), z - plate.position.z);
    obj.traverse((o) => { if (o.isMesh) shade(o); });
    plate.add(obj);
  }
  function fitting() { // brass water nipple: hex + collar + barbed tube
    const f = new THREE.Group();
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 6), brass);
    hex.position.y = 0.04;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 24), brass);
    collar.position.y = 0.105;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 24), brass);
    tube.position.y = 0.23;
    f.add(hex, collar, tube);
    return f;
  }
  function eyebolt() { // lifting ring: collar + ring
    const e = new THREE.Group();
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.06, 32), steel);
    collar.position.y = 0.03;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 16, 48), steel);
    ring.position.y = 0.06 + 0.16;
    e.add(collar, ring);
    return e;
  }
  function capScrew() { // socket head cap screw, flush in a counterbore
    const sc = new THREE.Group();
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 24), dark);
    head.position.y = 0.002;
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 6), new THREE.MeshBasicMaterial({ color: 0x0b0d10 }));
    socket.position.y = 0.004;
    sc.add(head, socket);
    return sc;
  }

  const root = new THREE.Group();
  const aSide = new THREE.Group();
  const bSide = new THREE.Group();
  root.add(aSide, bSide);
  const p = {
    aClamp: box(aSide, -2.3, -2.0, -2.0, 2.0),
    aPlate: box(aSide, -2.0, 0, -1.6, 1.6, hotSteel, hotCut),
    ring: halfCyl(aSide, 0.38, -2.45, -2.3),
    bPlate: box(bSide, 0, 1.3, -1.6, 1.6),
    support: box(bSide, 1.3, 1.6, -1.6, 1.6),
    railT: box(bSide, 1.6, 2.6, 1.1, 1.6),
    railB: box(bSide, 1.6, 2.6, -1.6, -1.1),
    bClamp: box(bSide, 2.6, 2.9, -2.0, 2.0),
    core: halfCyl(bSide, 0.64, -0.7, 0, hotSteel, hotCut),
  };

  // hardware on the top faces: lifting eye on each half, cooling nipples, clamp screws
  place(p.aPlate, eyebolt(), -1.0, -1.05);
  place(p.bPlate, eyebolt(), 0.65, -1.05);
  [-1.55, -0.45].forEach((x) => place(p.aPlate, fitting(), x, -0.4));
  place(p.bPlate, fitting(), 0.3, -0.4);
  place(p.bPlate, fitting(), 1.0, -0.4);
  for (const z of [-0.35, -1.25]) {
    place(p.aClamp, capScrew(), -2.15, z);
    place(p.bClamp, capScrew(), 2.75, z);
  }

  const ejector = new THREE.Group();
  bSide.add(ejector);
  p.ejPlate = box(ejector, 2.2, 2.5, -1.0, 1.0);
  for (const y of [-0.38, 0.38]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.9, 16).rotateZ(-Math.PI / 2), steel);
    pin.position.set(2.2 - 1.45, y, 0);
    shade(pin);
    ejector.add(pin);
  }

  // cooling channels: circles on the section faces, parented to their plates
  const coolMat = new THREE.MeshStandardMaterial({ color: C.coolant, emissive: C.coolant, emissiveIntensity: 0.1, roughness: 0.4 });
  const dot = new THREE.CircleGeometry(0.085, 24);
  const coolDots = [];
  const addCool = (plate, x, y) => {
    const c = new THREE.Mesh(dot, coolMat);
    c.position.set(x - plate.position.x, y - plate.position.y, D / 2 + 0.004);
    plate.add(c);
    coolDots.push(c);
  };
  [[-1.25, 1.05], [-1.25, -1.05], [-0.4, 1.2], [-0.4, -1.2]].forEach(([x, y]) => addCool(p.aPlate, x, y));
  [[0.55, 1.15], [0.55, -1.15], [0.95, 0]].forEach(([x, y]) => addCool(p.bPlate, x, y));

  // the shot: sprue + cup-shaped part, rides on the moving half
  const fillPlaneLocal = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 50);
  const fillPlane = new THREE.Plane();
  const partMat = new THREE.MeshPhysicalMaterial({
    color: C.plastic, roughness: 0.32, metalness: 0, clearcoat: 0.4,
    emissive: C.melt, emissiveIntensity: 0, side: THREE.DoubleSide,
    clippingPlanes: [fillPlane], transparent: true,
  });
  const shot = new THREE.Group();
  bSide.add(shot);
  const profile = [
    [0, -0.8], [0.6, -0.8], [0.72, -0.72], [0.76, -0.6], [0.76, 0], [0.66, 0], [0.66, -0.6], [0.58, -0.7], [0, -0.7],
  ].map(([r, h]) => new THREE.Vector2(r, h));
  shot.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 64).rotateZ(-Math.PI / 2), partMat));
  const sprue = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 1.65, 20).rotateZ(-Math.PI / 2), partMat);
  sprue.position.x = -1.625;
  shot.add(sprue);

  // fill: 0 = empty, 1 = full; melt enters at the nozzle (x = -2.45) and reaches the rim (x = 0)
  function setFill(f) {
    fillPlaneLocal.constant = f >= 1 ? 50 : THREE.MathUtils.lerp(-2.45, 0.02, f);
  }
  // call after scene.updateMatrixWorld(), before render
  function syncClip() { fillPlane.copy(fillPlaneLocal).applyMatrix4(shot.matrixWorld); }

  for (const m of Object.values(p)) m.userData.base = m.position.clone();

  return { root, aSide, bSide, ejector, shot, parts: p, D, coolDots, mats: { steel, cut, hotSteel, hotCut, brass, dark, edgeMat, coolMat, partMat }, setFill, syncClip };
}
