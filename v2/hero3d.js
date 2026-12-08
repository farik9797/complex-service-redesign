// Scene 1: the mould runs one moulding cycle on the first screen.
import * as THREE from 'three';
import { buildMould, colors, makeStage, pointer, reduced, ease, seg } from './mould.js';

const stage = document.getElementById('stage');
const host = document.getElementById('mould');
const phaseEls = [...document.querySelectorAll('#phases span')];
const pauseBtn = document.getElementById('pause');

const s3 = makeStage(host);
if (s3) {
  const { renderer, scene, camera, resize } = s3;
  stage.classList.add('is-live');
  // pull back on narrow frames so the whole mould stays in view
  const place = () => { camera.position.set(0, 2.0, 11 * Math.max(1, 1.5 / camera.aspect)); camera.lookAt(0.6, -0.2, 0); };
  place();

  const C = colors();
  const M = buildMould(C);
  const { root: mould, bSide, ejector, shot, mats } = M;
  scene.add(mould);
  mould.position.x = -1.0;

  const T = 8; // seconds per cycle
  let phase = -1;
  function pose(t) {
    const fill = seg(t, 0, 1.6);
    const cool = seg(t, 1.6, 3.2);
    const open = ease(seg(t, 3.2, 4.2)) - ease(seg(t, 6.2, 7.2));
    const eject = ease(seg(t, 4.2, 5.0)) - ease(seg(t, 6.2, 6.6));
    const drop = seg(t, 5.0, 6.2);

    bSide.position.x = open * 2.0;
    ejector.position.x = -0.55 * eject;
    shot.visible = t < 6.2;
    shot.position.set(-0.55 * Math.min(1, ease(seg(t, 4.2, 5.0))), -3.6 * drop * drop, 0);
    shot.rotation.z = -0.5 * drop;
    mats.partMat.opacity = 1 - seg(t, 5.6, 6.2);

    M.setFill(t < 1.6 ? fill : 1);
    mats.partMat.emissiveIntensity = t < 1.6 ? 0.9 : 0.9 * (1 - cool);
    mats.partMat.color.copy(C.melt).lerp(C.plastic, cool);
    mats.coolMat.emissiveIntensity = t >= 1.6 && t < 3.2 ? 0.25 + 0.75 * Math.sin(Math.PI * cool) : 0.1;

    const p = t < 1.6 ? 0 : t < 3.2 ? 1 : t < 4.2 ? 2 : t < 6.2 ? 3 : 4;
    if (p !== phase) {
      phase = p;
      phaseEls.forEach((el, i) => el.classList.toggle('is-on', i === p));
    }
  }

  const ptr = pointer(renderer.domElement);
  let clock = 0, last = performance.now(), running = !reduced, visible = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (running && visible) clock = (clock + dt) % T;
    const sway = reduced ? 0 : Math.sin(now / 4000) * 0.07;
    const k = reduced ? 1 : 0.08;
    mould.rotation.y = THREE.MathUtils.lerp(mould.rotation.y, -0.62 + sway + ptr.x * 0.12 + ptr.drag, k);
    mould.rotation.x = THREE.MathUtils.lerp(mould.rotation.x, 0.16 + ptr.y * 0.06, k);
    pose(clock);
    scene.updateMatrixWorld();
    M.syncClip();
    renderer.render(scene, camera);
    if (!reduced) requestAnimationFrame(frame);
  }
  new ResizeObserver(() => { resize(); place(); if (reduced) requestAnimationFrame(frame); }).observe(host);

  if (reduced) {
    clock = 4.6; // still frame: mould open, part being ejected
    requestAnimationFrame(frame);
  } else {
    pauseBtn.hidden = false;
    pauseBtn.addEventListener('click', () => {
      running = !running;
      pauseBtn.setAttribute('aria-label', running ? 'Пауза' : 'Продолжить');
      const i = document.createElement('i');
      i.setAttribute('data-lucide', running ? 'pause' : 'play');
      pauseBtn.replaceChildren(i);
      window.lucide?.createIcons();
    });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);
    requestAnimationFrame(frame);
  }
}
