// Scene 3: four mould types in one shared WebGL context; a click on a card plays its scene inside that card.
import * as THREE from 'three';
import { colors, makeStage, pointer, reduced, ease, seg } from './mould.js?v=13';

const section = document.getElementById('vozmozhnosti');
const host = document.getElementById('caps3d');
const cards = [...section.querySelectorAll('.cap')];
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

// the stage is built on the first click, once the host is visible and has a size
function init() {
  const s3 = makeStage(host, 30);
  if (!s3) return null;
  const { renderer, scene, camera, resize } = s3;
  camera.position.set(0, 2.3, 5.6);
  camera.lookAt(0, -0.25, 0);
  const C = colors();
  const brass = new THREE.Color(css('--color-brass'));
  const second = new THREE.Color(css('--color-second'));
  const steel = new THREE.MeshStandardMaterial({ color: C.steel, metalness: 0.9, roughness: 0.42 });
  const cut = new THREE.MeshStandardMaterial({ color: C.cut, metalness: 0.55, roughness: 0.6 });
  const brassMat = new THREE.MeshStandardMaterial({ color: brass, metalness: 1, roughness: 0.3 });

  // a clip plane in the object's own space that follows it around the scene
  function filler(normal) {
    const local = new THREE.Plane(normal, 50);
    const world = new THREE.Plane();
    return { local, world, set(c) { local.constant = c; }, sync(o) { world.copy(local).applyMatrix4(o.matrixWorld); } };
  }
  function plasticMat(f, tint = 0) {
    return new THREE.MeshPhysicalMaterial({
      color: C.plastic.clone().multiplyScalar(1 - tint), roughness: 0.35, clearcoat: 0.3, emissive: C.melt, emissiveIntensity: 0,
      side: THREE.DoubleSide, clippingPlanes: [f.world], transparent: true,
    });
  }
  // melt glow → solid colour; m.userData.final holds the cooled colour
  function cure(m, k) {
    m.color.copy(C.melt).lerp(m.userData.final, k);
    m.emissiveIntensity = 0.9 * (1 - k);
  }
  function box(parent, sx, sy, sz, x, y, z, mats) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mats);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  // steel plate under each part, cut at z = 0 like the other scenes
  const plate = (parent, w = 3.2) => box(parent, w, 0.4, 1.6, 0, -0.8, -0.8, [steel, steel, steel, steel, cut, steel]);

  const scenes = [];

  // 1 thin wall: a shallow tray fills from one side in a fraction of the cycle
  {
    const g = new THREE.Group();
    const f = filler(new THREE.Vector3(-1, 0, 0));
    const mat = plasticMat(f); mat.userData.final = C.plastic.clone();
    const part = new THREE.Group();
    const W = 2.6, H = 0.32, Dp = 1.5, t = 0.04;
    box(part, W, t, Dp, 0, -H / 2, 0, mat);
    box(part, W, H, t, 0, 0, Dp / 2, mat);
    box(part, W, H, t, 0, 0, -Dp / 2, mat);
    box(part, t, H, Dp, W / 2, 0, 0, mat);
    box(part, t, H, Dp, -W / 2, 0, 0, mat);
    part.position.y = -0.42;
    g.add(part);
    const core = plate(g); core.position.z = 0;
    scenes.push({ g, T: 3.6, sync: () => f.sync(part), pose(t) {
      f.set(t < 0.5 ? THREE.MathUtils.lerp(-1.35, 1.35, seg(t, 0, 0.5)) : 50);
      cure(mat, seg(t, 0.5, 1.4));
      part.position.y = -0.42 + 0.9 * ease(seg(t, 2.4, 3.0));
      mat.opacity = 1 - seg(t, 2.9, 3.4);
    } });
  }

  // 2 insert: a brass bush lands on the core pin, plastic is moulded around it (part shown in section)
  {
    const g = new THREE.Group();
    const f = filler(new THREE.Vector3(0, -1, 0));
    const mat = plasticMat(f); mat.userData.final = C.plastic.clone();
    const matCut = plasticMat(f, 0.12); matCut.userData.final = C.plastic.clone().multiplyScalar(0.88);
    plate(g, 2.6);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 20), steel);
    pin.position.y = -0.2;
    g.add(pin);
    const shot = new THREE.Group();
    g.add(shot);
    const part = box(shot, 2.0, 1.0, 1.2, 0, -0.1, -0.6, [mat, mat, mat, mat, matCut, mat]);
    const bush = new THREE.Group();
    shot.add(bush);
    bush.add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.62, 32, 1, true), brassMat));
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 32), brassMat);
      r.rotation.x = Math.PI / 2; r.position.y = -0.24 + i * 0.12;
      bush.add(r);
    }
    scenes.push({ g, T: 4.4, sync: () => f.sync(part), pose(t) {
      shot.position.y = 1.2 * ease(seg(t, 3.0, 3.6));
      bush.position.y = -0.05 + 2.2 * (1 - ease(seg(t, 0, 1.0)));
      part.visible = t > 1.1;
      f.set(t < 2.1 ? THREE.MathUtils.lerp(-0.6, 0.42, seg(t, 1.1, 2.1)) : 50);
      cure(mat, seg(t, 2.1, 2.9)); cure(matCut, seg(t, 2.1, 2.9));
      mat.opacity = matCut.opacity = 1 - seg(t, 3.5, 4.0);
    } });
  }

  // 3 unscrewing: the threaded core turns out of the cap before the cap is released (cap shown in section)
  {
    const g = new THREE.Group();
    const f = filler(new THREE.Vector3(0, 1, 0));
    const mat = plasticMat(f); mat.userData.final = C.plastic.clone();
    const matCut = plasticMat(f, 0.12); matCut.userData.final = C.plastic.clone().multiplyScalar(0.88);
    plate(g, 2.6);
    const core = new THREE.Group();
    g.add(core);
    core.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 40), steel));
    const PITCH = 0.16, TURNS = 5;
    const helix = new THREE.Curve();
    helix.getPoint = (u, v = new THREE.Vector3()) => {
      const a = u * TURNS * Math.PI * 2;
      return v.set(0.44 * Math.cos(a), -0.4 + u * TURNS * PITCH, 0.44 * Math.sin(a));
    };
    core.add(new THREE.Mesh(new THREE.TubeGeometry(helix, 200, 0.035, 8), steel));
    core.position.y = -0.05;
    // half cap: rear half of a lathe plus flat section faces at z = 0
    const prof = [[0, 0.65], [0.6, 0.65], [0.66, 0.6], [0.66, -0.3], [0.5, -0.3], [0.5, 0.5], [0, 0.5]];
    const cap = new THREE.Group();
    g.add(cap);
    cap.add(new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 48, Math.PI / 2, Math.PI), mat));
    const shape = new THREE.Shape(prof.map(([r, y]) => new THREE.Vector2(r, y)));
    const faceR = new THREE.Mesh(new THREE.ShapeGeometry(shape), matCut);
    const faceL = faceR.clone(); faceL.scale.x = -1;
    cap.add(faceR, faceL);
    scenes.push({ g, T: 4.6, sync: () => f.sync(cap), pose(t) {
      f.set(t < 1.0 ? -THREE.MathUtils.lerp(0.7, -0.35, seg(t, 0, 1.0)) : 50);
      cure(mat, seg(t, 1.0, 1.6)); cure(matCut, seg(t, 1.0, 1.6));
      const out = ease(seg(t, 1.6, 3.0)) - ease(seg(t, 3.8, 4.5)); // core unscrews down, then returns
      core.position.y = -0.05 - 0.75 * out;
      core.rotation.y = -(0.75 / PITCH) * Math.PI * 2 * out;
      cap.position.y = 0.9 * ease(seg(t, 3.0, 3.5));
      mat.opacity = matCut.opacity = 1 - seg(t, 3.4, 3.8);
    } });
  }

  // 4 two-component: first shot, the core side turns 180°, second shot over it
  {
    const g = new THREE.Group();
    const turn = new THREE.Group();
    g.add(turn);
    plate(turn, 2.6).position.z = 0;
    const f1 = filler(new THREE.Vector3(-1, 0, 0));
    const f2 = filler(new THREE.Vector3(-1, 0, 0));
    const m1 = plasticMat(f1); m1.userData.final = C.plastic.clone();
    const m2 = plasticMat(f2); m2.userData.final = second.clone();
    const shot = new THREE.Group();
    turn.add(shot);
    const base = box(shot, 2.0, 0.4, 1.2, 0, -0.4, 0, m1);
    const grip = box(shot, 1.4, 0.16, 0.9, 0, -0.12, 0, m2);
    scenes.push({ g, T: 5.0, sync: () => { f1.sync(base); f2.sync(grip); }, pose(t) {
      f1.set(t < 1.0 ? THREE.MathUtils.lerp(-1.05, 1.05, seg(t, 0, 1.0)) : 50);
      cure(m1, seg(t, 1.0, 1.5));
      turn.rotation.y = Math.PI * ease(seg(t, 1.5, 2.3));
      grip.visible = t > 2.3;
      f2.set(t < 3.1 ? THREE.MathUtils.lerp(-0.75, 0.75, seg(t, 2.3, 3.1)) : 50);
      cure(m2, seg(t, 3.1, 3.6));
      shot.position.y = 1.0 * ease(seg(t, 3.9, 4.4));
      m1.opacity = m2.opacity = 1 - seg(t, 4.3, 4.8);
    } });
  }

  scenes.forEach((s) => scene.add(s.g));

  let cur = 0, clock = 0, last = performance.now(), running = false, visible = true;
  const ptr = pointer(renderer.domElement);
  function frame(now = performance.now()) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const s = scenes[cur];
    if (!reduced) clock = (clock + dt) % s.T;
    scenes.forEach((x, n) => { x.g.visible = n === cur; });
    const k = reduced ? 1 : 0.08;
    const yaw = -0.45 + (reduced ? 0 : Math.sin(now / 4000) * 0.08) + ptr.x * 0.12 + ptr.drag;
    s.g.rotation.y = THREE.MathUtils.lerp(s.g.rotation.y, yaw, k);
    s.g.rotation.x = THREE.MathUtils.lerp(s.g.rotation.x, 0.1 + ptr.y * 0.05, k);
    s.pose(reduced ? s.T * 0.6 : clock); // reduced motion: one still frame, part formed
    scene.updateMatrixWorld();
    s.sync();
    renderer.render(scene, camera);
    if (running && visible && !reduced) requestAnimationFrame(frame);
  }
  const kick = () => { last = performance.now(); requestAnimationFrame(frame); };
  new ResizeObserver(() => { resize(); if (running && reduced) kick(); }).observe(host);
  new IntersectionObserver(([e]) => {
    const was = visible;
    visible = e.isIntersecting;
    if (running && visible && !was && !reduced) kick();
  }).observe(section);
  return {
    start(i) {
      const looping = running && visible && !reduced;
      cur = i; clock = 0; running = true;
      resize();
      if (!looping) kick();
    },
    stop() { running = false; },
  };
}

let api = null;
// on: true = play, false = stop, undefined = toggle
function play(i, on) {
  const btn = cards[i];
  if (on === undefined) on = btn.getAttribute('aria-pressed') !== 'true';
  cards.forEach((c) => c.setAttribute('aria-pressed', 'false'));
  if (!on) { host.hidden = true; api?.stop(); return; }
  btn.querySelector('.cap__media').append(host);
  host.hidden = false;
  btn.setAttribute('aria-pressed', 'true');
  api ??= init();
  api?.start(i);
}
cards.forEach((c, i) => {
  // mouse: play while hovered; touch and keyboard: click toggles
  c.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') play(i, true); });
  c.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') play(i, false); });
  c.addEventListener('click', (e) => {
    if (e.pointerType === 'mouse' || e.target.closest('canvas')) return; // hover already handles the mouse
    play(i);
  });
});
