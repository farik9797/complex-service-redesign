// Cutaway two-plate injection mould running one moulding cycle.
// shortcut: procedural stand-in geometry, swap for the client's simplified STEP → glTF when it arrives.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const stage = document.getElementById('stage');
const host = document.getElementById('mould');
const phaseEls = [...document.querySelectorAll('#phases li')];
const pauseBtn = document.getElementById('pause');
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch (e) {
  renderer = null; // fallback text stays visible
}

if (renderer) init();

function init() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.localClippingEnabled = true;
  host.appendChild(renderer.domElement);
  stage.classList.add('is-live');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(4, 6, 8);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 2.0, 12);
  camera.lookAt(0.6, -0.2, 0);

  const C = {
    steel: new THREE.Color(css('--color-steel')),
    cut: new THREE.Color(css('--color-steel-cut')),
    plastic: new THREE.Color(css('--color-plastic')),
    melt: new THREE.Color(css('--color-accent')),
    coolant: new THREE.Color(css('--color-coolant')),
    rule: new THREE.Color(css('--color-ink')),
  };

  const steel = new THREE.MeshStandardMaterial({ color: C.steel, metalness: 0.9, roughness: 0.42 });
  const cut = new THREE.MeshStandardMaterial({ color: C.cut, metalness: 0.55, roughness: 0.6 });
  const edgeMat = new THREE.LineBasicMaterial({ color: C.rule, transparent: true, opacity: 0.18 });
  const D = 1.6; // depth of the cut-away half (z from -D to 0)

  // box between x0..x1, y0..y1, rear half only; +z face is the section
  function box(parent, x0, x1, y0, y1) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, D);
    const m = new THREE.Mesh(g, [steel, steel, steel, steel, cut, steel]);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -D / 2);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), edgeMat));
    parent.add(m);
    return m;
  }
  // cylinder along x, cut in half at z = 0 with a flat section face
  function halfCyl(parent, r, x0, x1, y = 0, mat = steel) {
    const len = x1 - x0;
    const g = new THREE.CylinderGeometry(r, r, len, 32, 1, false, Math.PI / 2, Math.PI);
    g.rotateZ(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.set((x0 + x1) / 2, y, 0);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(len, 2 * r), cut);
    m.add(face);
    parent.add(m);
    return m;
  }

  const mould = new THREE.Group();
  scene.add(mould);

  // fixed half (A side)
  const aSide = new THREE.Group();
  mould.add(aSide);
  box(aSide, -2.3, -2.0, -2.0, 2.0); // clamping plate
  box(aSide, -2.0, 0, -1.6, 1.6); // cavity plate
  halfCyl(aSide, 0.38, -2.45, -2.3); // locating ring

  // moving half (B side)
  const bSide = new THREE.Group();
  mould.add(bSide);
  box(bSide, 0, 1.3, -1.6, 1.6); // core plate
  box(bSide, 1.3, 1.6, -1.6, 1.6); // support plate
  box(bSide, 1.6, 2.6, 1.1, 1.6); // spacer rails
  box(bSide, 1.6, 2.6, -1.6, -1.1);
  box(bSide, 2.6, 2.9, -2.0, 2.0); // clamping plate
  halfCyl(bSide, 0.64, -0.7, 0); // core

  const ejector = new THREE.Group();
  bSide.add(ejector);
  box(ejector, 2.2, 2.5, -1.0, 1.0);
  for (const y of [-0.38, 0.38]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.9, 16).rotateZ(-Math.PI / 2), steel);
    pin.position.set(2.2 - 1.45, y, 0);
    ejector.add(pin);
  }

  // cooling channels: circles on the section faces
  const coolMat = new THREE.MeshStandardMaterial({ color: C.coolant, emissive: C.coolant, emissiveIntensity: 0.1, roughness: 0.4 });
  const ring = new THREE.CircleGeometry(0.085, 24);
  const addCool = (parent, x, y) => { const c = new THREE.Mesh(ring, coolMat); c.position.set(x, y, 0.004); parent.add(c); };
  [[-1.25, 1.05], [-1.25, -1.05], [-0.4, 1.2], [-0.4, -1.2]].forEach(([x, y]) => addCool(aSide, x, y));
  [[0.55, 1.15], [0.55, -1.15], [0.95, 0]].forEach(([x, y]) => addCool(bSide, x, y));

  // the shot: sprue + cup-shaped part, rides on the moving half
  const fillPlaneLocal = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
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
  sprue.position.x = -0.8 - 0.825;
  shot.add(sprue);

  mould.position.x = -1.0;

  // timeline (seconds of an 8 s cycle)
  const T = 8;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  let phase = -1;

  function pose(t) {
    const fill = seg(t, 0, 1.6);
    const cool = seg(t, 1.6, 3.2);
    const open = ease(seg(t, 3.2, 4.2)) - ease(seg(t, 6.2, 7.2));
    const eject = ease(seg(t, 4.2, 5.0)) - ease(seg(t, 6.2, 6.6));
    const drop = seg(t, 5.0, 6.2);

    bSide.position.x = open * 2.0;
    ejector.position.x = -0.55 * eject;
    const gone = t >= 6.2;
    shot.visible = !gone;
    shot.position.set(-0.55 * Math.min(1, ease(seg(t, 4.2, 5.0))), -3.6 * drop * drop, 0);
    shot.rotation.z = -0.5 * drop;
    partMat.opacity = 1 - seg(t, 5.6, 6.2);

    fillPlaneLocal.constant = t < 1.6 ? THREE.MathUtils.lerp(-2.45, 0.02, fill) : 50;
    partMat.emissiveIntensity = t < 1.6 ? 0.9 : 0.9 * (1 - cool);
    partMat.color.copy(C.melt).lerp(C.plastic, cool);
    coolMat.emissiveIntensity = t >= 1.6 && t < 3.2 ? 0.25 + 0.75 * Math.sin(Math.PI * cool) : 0.1;

    const p = t < 1.6 ? 0 : t < 3.2 ? 1 : t < 4.2 ? 2 : t < 6.2 ? 3 : 4;
    if (p !== phase) {
      phase = p;
      phaseEls.forEach((el, i) => el.classList.toggle('is-on', i === p));
    }
  }

  // pointer tilt and drag
  let px = 0, py = 0, drag = 0, dragging = false, lastX = 0;
  const cv = renderer.domElement;
  cv.addEventListener('pointermove', (e) => {
    const r = cv.getBoundingClientRect();
    px = ((e.clientX - r.left) / r.width) * 2 - 1;
    py = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (dragging) { drag = THREE.MathUtils.clamp(drag + (e.clientX - lastX) * 0.006, -0.7, 0.7); lastX = e.clientX; }
  });
  cv.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { dragging = true; lastX = e.clientX; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointerup', () => { dragging = false; });
  cv.addEventListener('pointerleave', () => { px = 0; py = 0; });

  function resize() {
    const { clientWidth: w, clientHeight: h } = host;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(() => { resize(); if (reduced) requestAnimationFrame(frame); }).observe(host);
  resize();

  let clock = 0, last = performance.now(), running = !reduced, visible = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (running && visible) clock = (clock + dt) % T;
    const sway = reduced ? 0 : Math.sin(now / 4000) * 0.07;
    const k = reduced ? 1 : 0.08;
    mould.rotation.y = THREE.MathUtils.lerp(mould.rotation.y, -0.62 + sway + px * 0.12 + drag, k);
    mould.rotation.x = THREE.MathUtils.lerp(mould.rotation.x, 0.16 + py * 0.06, k);
    pose(clock);
    scene.updateMatrixWorld();
    fillPlane.copy(fillPlaneLocal).applyMatrix4(shot.matrixWorld);
    renderer.render(scene, camera);
    if (!reduced) requestAnimationFrame(frame);
  }

  if (reduced) {
    clock = 4.6; // still frame: mould open, part being ejected
    requestAnimationFrame(frame);
  } else {
    pauseBtn.hidden = false;
    pauseBtn.addEventListener('click', () => {
      running = !running;
      pauseBtn.textContent = running ? 'Пауза' : 'Продолжить';
    });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);
    requestAnimationFrame(frame);
  }
}
