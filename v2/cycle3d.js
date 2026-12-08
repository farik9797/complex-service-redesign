// Scene 2: exploded view; hovering a step tile plays that step inside the tile (tap on touch).
import * as THREE from 'three';
import { buildMould, colors, makeStage, pointer, reduced, ease, seg } from './mould.js?v=13';

const host = document.getElementById('cycle3d');
const steps = [...document.querySelectorAll('.step')];
const TEXT = [
  ['Проектирование', 'Конструкцию, охлаждение и литниковую систему прорабатываем в 3D до первого реза металла.'],
  ['Изготовление на ЧПУ', 'Плиты и формообразующие детали обрабатываем на станках с ЧПУ на 3, 4 и 5 осей и электроэрозией.'],
  ['Термообработка', 'Формообразующие детали закаливаем на своём участке термообработки.'],
  ['Контроль', 'Геометрию сверяем с 3D-моделью на измерительной машине EROWA CMM QI.'],
  ['Охлаждение', 'Каналы ставим так, чтобы деталь остывала быстро и равномерно: от этого зависит цикл литья.'],
  ['Испытания и передача', 'Собираем форму, отливаем пробные детали и передаём форму заказчику.'],
];

// the host is hidden until the first hover, so the renderer is created then
let ctl = null;
function start() {
  const s3 = makeStage(host, 30);
  if (!s3) return null;
  const { renderer, scene, camera, resize } = s3;
  const C = colors();
  const M = buildMould(C);
  const { root: mould, parts: P, ejector, shot, mats } = M;
  scene.add(mould);

  // how far each part travels when the mould is taken apart (x, y)
  const OUT = {
    ring: [-2.2, 0], aClamp: [-1.7, 0], aPlate: [-0.7, 0],
    core: [0.7, 0], bPlate: [0.7, 0], support: [1.4, 0],
    railT: [2.1, 0.5], railB: [2.1, -0.5], bClamp: [3.4, 0],
  };

  // measuring points on the section faces of the forming parts (step 4)
  const pts = [];
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) pts.push(-0.3 + i * 0.1, -0.54 + j * 0.18, 0.012);
  const coreGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const cavPts = [];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) cavPts.push(-0.85 + i * 0.21, -1.4 + j * 0.4, M.D / 2 + 0.012);
  const cavGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(cavPts, 3));
  const dotMat = new THREE.PointsMaterial({ color: C.melt, size: 0.24 });
  P.core.add(new THREE.Points(coreGeo, dotMat));
  P.aPlate.add(new THREE.Points(cavGeo, dotMat));
  const N = [coreGeo, pts.length / 3, cavGeo, cavPts.length / 3];

  const solidMats = [mats.steel, mats.cut, mats.hotSteel, mats.hotCut, mats.brass, mats.dark];
  solidMats.forEach((m) => { m.transparent = true; });

  function pose(i, u) {
    // 1 design: blueprint lines turn into steel
    const solid = i === 0 ? ease(u) : 1;
    solidMats.forEach((m) => { m.opacity = solid; m.depthWrite = solid > 0.95; });
    mats.edgeMat.opacity = 0.8 * (1 - solid);

    // 2 machining: plates come apart; 6 trials: they close again
    const out = i === 0 ? 0 : i === 1 ? ease(u) : i === 5 ? 1 - ease(seg(u, 0, 0.4)) : 1;
    for (const [k, [dx, dy]] of Object.entries(OUT)) {
      P[k].position.set(P[k].userData.base.x + dx * out, P[k].userData.base.y + dy * out, P[k].userData.base.z);
    }
    P.ejPlate.position.x = P.ejPlate.userData.base.x;
    ejector.position.x = 2.1 * out;

    // 3 heat treatment: forming parts glow and cool down
    const heat = i === 2 ? Math.sin(Math.PI * u) : 0;
    for (const m of [mats.hotSteel, mats.hotCut]) { m.emissive.copy(C.melt); m.emissiveIntensity = heat * 1.1; }

    // 4 inspection: points appear one by one
    const shown = i === 3 ? seg(u, 0.05, 0.85) : 0;
    N[0].setDrawRange(0, Math.floor(N[1] * shown));
    N[2].setDrawRange(0, Math.floor(N[3] * shown));

    // 5 cooling: channels light up
    const flow = i === 4 ? Math.sin(Math.PI * u) : 0;
    mats.coolMat.emissiveIntensity = 0.1 + 1.4 * flow;
    M.coolDots.forEach((d) => d.scale.setScalar(1 + 0.9 * flow));

    // 6 trials: mould closed, melt fills, part cools
    shot.visible = i === 5 && u > 0.4;
    const fill = seg(u, 0.45, 0.8);
    const cool = seg(u, 0.8, 1);
    M.setFill(fill);
    mats.partMat.opacity = 1;
    mats.partMat.color.copy(C.melt).lerp(C.plastic, cool);
    mats.partMat.emissiveIntensity = 0.9 * (1 - cool);

    // keep the exploded mould centred; camera pulls back while it is apart
    mould.position.x = -0.2 - 0.8 * out;
    camera.position.set(0, 2.2, (12.5 + 3.5 * out) * Math.max(1, 1.4 / camera.aspect));
    camera.lookAt(0.3, -0.2, 0);
  }

  const ptr = pointer(renderer.domElement);
  let cur = 0, u = 0, open = true, last = performance.now();
  const DUR = 2.2; // seconds to play one step
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // heat, inspection and cooling rise and fade, so they loop; the rest play once and hold
    const loop = cur >= 2 && cur <= 4;
    u = reduced ? (loop ? 0.5 : 1) : loop ? (u + dt / DUR) % 1 : Math.min(1, u + dt / DUR);
    pose(cur, ease(u));
    const k = reduced ? 1 : 0.08;
    mould.rotation.y = THREE.MathUtils.lerp(mould.rotation.y, -0.5 + ptr.x * 0.1 + ptr.drag, k);
    mould.rotation.x = THREE.MathUtils.lerp(mould.rotation.x, 0.18 + ptr.y * 0.05, k);
    scene.updateMatrixWorld();
    M.syncClip();
    renderer.render(scene, camera);
    if (open) requestAnimationFrame(frame);
  }
  new ResizeObserver(resize).observe(host);
  return {
    show(i) {
      cur = i; u = 0;
      resize();
      if (!open) { open = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    hide() { open = false; },
    kick() { requestAnimationFrame(frame); },
  };
}

// on: true = play, false = stop, undefined = toggle
function play(i, on) {
  const btn = steps[i];
  if (on === undefined) on = !btn.classList.contains('is-on');
  steps.forEach((x) => x.classList.remove('is-on'));
  if (!on) { host.hidden = true; ctl?.hide(); return; }
  btn.querySelector('.step__media').append(host);
  host.hidden = false;
  btn.classList.add('is-on');
  if (!ctl) { ctl = start(); if (!ctl) return; ctl.show(i); ctl.kick(); } else ctl.show(i);
}
steps.forEach((x, i) => {
  // mouse: play while hovered; touch and keyboard: click toggles
  x.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') play(i, true); });
  x.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') play(i, false); });
  x.addEventListener('click', (e) => {
    if (e.pointerType === 'mouse' || e.target.closest('canvas')) return;
    play(i);
  });
});
