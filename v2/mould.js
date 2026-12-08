// Shared cutaway two-plate injection mould. Both scenes build from here.
// shortcut: procedural stand-in geometry, swap for the client's simplified STEP → glTF when it arrives.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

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
  renderer.toneMappingExposure = 0.85;
  renderer.localClippingEnabled = true;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(4, 6, 8);
  scene.add(key);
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

export function buildMould(C) {
  const steel = new THREE.MeshStandardMaterial({ color: C.steel, metalness: 0.9, roughness: 0.42 });
  const cut = new THREE.MeshStandardMaterial({ color: C.cut, metalness: 0.55, roughness: 0.6 });
  // forming parts get their own materials so they can glow during heat treatment
  const hotSteel = steel.clone();
  const hotCut = cut.clone();
  const edgeMat = new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.18 });
  const D = 1.6; // depth of the cut-away half (z from -D to 0)

  function box(parent, x0, x1, y0, y1, s = steel, c = cut) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, D);
    const m = new THREE.Mesh(g, [s, s, s, s, c, s]);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -D / 2);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), edgeMat));
    parent.add(m);
    return m;
  }
  function halfCyl(parent, r, x0, x1, s = steel, c = cut) {
    const len = x1 - x0;
    const g = new THREE.CylinderGeometry(r, r, len, 32, 1, false, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2);
    const m = new THREE.Mesh(g, s);
    m.position.set((x0 + x1) / 2, 0, 0);
    m.add(new THREE.Mesh(new THREE.PlaneGeometry(len, 2 * r), c));
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), edgeMat));
    parent.add(m);
    return m;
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

  const ejector = new THREE.Group();
  bSide.add(ejector);
  p.ejPlate = box(ejector, 2.2, 2.5, -1.0, 1.0);
  for (const y of [-0.38, 0.38]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.9, 16).rotateZ(-Math.PI / 2), steel);
    pin.position.set(2.2 - 1.45, y, 0);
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

  return { root, aSide, bSide, ejector, shot, parts: p, D, coolDots, mats: { steel, cut, hotSteel, hotCut, edgeMat, coolMat, partMat }, setFill, syncClip };
}
