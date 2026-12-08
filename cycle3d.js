// Scene 2: exploded view driven by scroll, one state per step of the full cycle.
import * as THREE from 'three';
import { buildMould, colors, makeStage, pointer, reduced, ease, seg } from './mould.js?v=2';

const section = document.getElementById('cycle');
const host = document.getElementById('cycle3d');
const steps = [...section.querySelectorAll('.step')];

const s3 = makeStage(host, 30);
if (s3) {
  const { renderer, scene, camera, resize } = s3;
  section.classList.add('is-live');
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

  // progress: which step is at mid-screen and how far through it we are
  function progress() {
    // the reading line sits in the middle of the space the sticky canvas leaves free
    const top = matchMedia('(max-width: 60rem)').matches ? host.getBoundingClientRect().bottom : 0;
    const mid = top + (innerHeight - top) / 2;
    for (let i = 0; i < steps.length; i++) {
      const r = steps[i].getBoundingClientRect();
      if (r.bottom > mid || i === steps.length - 1) return i + Math.min(1, Math.max(0, (mid - r.top) / r.height));
    }
    return 0;
  }

  const ptr = pointer(renderer.domElement);
  let p = progress(), active = -1, visible = false;
  function frame() {
    const target = progress();
    p = reduced ? target : THREE.MathUtils.lerp(p, target, 0.12);
    const i = Math.min(steps.length - 1, Math.floor(p));
    const u = reduced ? 1 : p - i;
    if (i !== active) { active = i; steps.forEach((el, n) => el.classList.toggle('is-on', n === i)); }
    pose(i, Math.min(1, u));
    const k = reduced ? 1 : 0.08;
    mould.rotation.y = THREE.MathUtils.lerp(mould.rotation.y, -0.5 + p * 0.06 + ptr.x * 0.1 + ptr.drag, k);
    mould.rotation.x = THREE.MathUtils.lerp(mould.rotation.x, 0.18 + ptr.y * 0.05, k);
    scene.updateMatrixWorld();
    M.syncClip();
    renderer.render(scene, camera);
    if (visible) requestAnimationFrame(frame);
  }
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([e]) => {
    const was = visible;
    visible = e.isIntersecting;
    if (visible && !was) requestAnimationFrame(frame);
  }).observe(section);
}
