// Little pictures for the shop shelves, rendered from the real models.
import * as THREE from 'three';
import { Character } from './character.js';

const SIZE = 208;
let set;

function stage(mats) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50), model = new Character(mats);
  const key = new THREE.DirectionalLight('#fff4e2', 2.6); key.position.set(2.5, 4, 5); scene.add(key, new THREE.HemisphereLight('#ffffff', '#e8c9a8', 1.5), model.root);
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4, type: THREE.HalfFloatType });
  return { scene, camera, model, target };
}

export function thumbnail(renderer, environment, mats, kind, item) {
  const { scene, camera, model, target } = set ??= stage(mats), cheese = kind === 'cheese';
  scene.environment = environment; scene.environmentIntensity = 0.5;
  model.wheel.visible = cheese; model.mouse.visible = !cheese; model.lookY = -1.1; model.reset(); model.root.rotation.y = cheese ? 0.5 : 0;
  if (cheese) model.setCheese(item); else model.setSweater(item);
  model.blinkT = 2; for (let i = 0; i < 40; i++) model.update(0.05, 1.2, { speed: 0, vy: 0, grounded: true, charge: 0, idle: true, dead: false }), model.blinkT = 2;
  if (cheese) { camera.position.set(0, 0.7, 6.1); camera.lookAt(0, 0, 0); } else { camera.position.set(0.05, 2.05, 5.0); camera.lookAt(0, 1.83, 0); }
  const oldAlpha = renderer.getClearAlpha(), old = renderer.getRenderTarget(), px = new Uint16Array(SIZE * SIZE * 4);
  renderer.setClearAlpha(0); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
  renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, px); renderer.setRenderTarget(old); renderer.setClearAlpha(oldAlpha);
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'), out = g.createImageData(SIZE, SIZE), half = THREE.DataUtils.fromHalfFloat;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = ((SIZE - 1 - y) * SIZE + x) * 4, o = (y * SIZE + x) * 4, a = Math.min(1, half(px[i + 3]));
    for (let k = 0; k < 3; k++) { const v = Math.min(1, half(px[i + k]) / Math.max(a, 0.02) * 0.9); out.data[o + k] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); }
    out.data[o + 3] = a * 255;
  }
  g.putImageData(out, 0, 0); return c.toDataURL('image/png');
}
