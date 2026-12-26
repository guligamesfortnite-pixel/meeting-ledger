// What the troublemaker powers do to your eyes: dizzy waves, darkness, and seeing three of everything.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const COPIES = [[1.7, 3.3, -4.4], [-1.9, -2.9, 3.6]];   // where the two extra boardwalks float
export const SKY = 2;   // the sky is drawn once; everything on the course can be drawn three times

export class Vision {
  constructor() {
    this.dizzy = this.blind = this.triple = this.burst = this.veil = 0; this.t = 0;
    this.pass = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, t: { value: 0 }, dizzy: { value: 0 }, blind: { value: 0 }, burst: { value: 0 }, veil: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) }, spot: { value: new THREE.Vector2(0.5, 0.5) }, size: { value: 0.4 }, aspect: { value: 1.7 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float t, dizzy, blind, size, aspect, burst, veil; uniform vec2 spot; uniform vec3 tint; varying vec2 vUv;
        void main(){
          vec2 p = (vUv - .5) * (1. - .05 * dizzy) + .5; p += dizzy * .016 * vec2(sin(p.y * 8. + t * 2.5), cos(p.x * 7. + t * 2.1));
          vec3 c = texture2D(tDiffuse, p).rgb;
          if (dizzy > .01) { vec2 o = dizzy * .013 * vec2(cos(t * 1.9), sin(t * 1.5)); c = mix(c, .5 * (texture2D(tDiffuse, p + o).rgb + texture2D(tDiffuse, p - o).rgb), .6 * dizzy); c = mix(c, c * vec3(.9, 1.07, .84), dizzy); }
          float d = length((vUv - spot) * vec2(aspect, 1.)) / size; c *= mix(1., 1. - smoothstep(.45, 1., d), blind);
          // Flying through a portal: light bursts out from the middle, then clears to show the new world.
          if (burst + veil > .001) {
            vec2 q = (vUv - spot) * vec2(aspect, 1.); float r = length(q), a = atan(q.y, q.x), streak = .5 + .5 * sin(a * 23. + sin(a * 7.) * 3.) * sin(a * 41. - t * 6.);
            float edge = burst * 2.9 - .3, k = max((1. - smoothstep(edge - .05, edge + .35, r - streak * .22 * burst)) * step(.001, burst), veil); vec3 g = mix(tint, vec3(1.), clamp(1. - r * 1.1, 0., 1.) * .8 + streak * .18); c = mix(c, g, k);
          }
          gl_FragColor = vec4(c, 1.);
        }` });
    this.pass.enabled = false;
    this.camera = new THREE.ArrayCamera([0, 1, 2].map(() => new THREE.PerspectiveCamera())); for (const c of this.camera.cameras) c.viewport = new THREE.Vector4();
  }
  // Eases each effect in and out. fx holds the seconds left of every power.
  update(dt, fx) {
    this.t += dt; for (const k of ['dizzy', 'blind', 'triple']) { this[k] += ((fx[k] > 0 ? 1 : 0) - this[k]) * (1 - Math.exp(-dt * 4)); if (this[k] < 0.004 && !(fx[k] > 0)) this[k] = 0; }
    this.sway = this.dizzy * (calm.matches ? 0.3 : 1);
  }
  color(hex) { this.pass.uniforms.tint.value.set(hex).convertLinearToSRGB(); }
  tilt(camera) {
    if (!this.sway) return; const t = this.t, k = this.sway;
    camera.position.x += Math.sin(t * 1.3) * 0.55 * k; camera.position.y += Math.sin(t * 1.9 + 1) * 0.4 * k; camera.rotateZ(Math.sin(t * 1.55) * 0.12 * k);
  }
  // focus: the point on the course that stays lit in the dark.
  apply(camera, focus, reach, width, height, away = camera.position.z) {
    const u = this.pass.uniforms; this.pass.enabled = this.dizzy > 0 || this.blind > 0 || this.burst + this.veil > 0; u.burst.value = this.burst; u.veil.value = this.veil; u.t.value = this.t; u.dizzy.value = this.sway; u.blind.value = this.blind;
    camera.updateMatrixWorld(); const v = focus.project(camera); u.spot.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); u.aspect.value = camera.aspect; u.size.value = reach / (2 * Math.tan(camera.fov * Math.PI / 360) * away);
    if (!this.triple) return camera;
    const all = this.camera; all.position.copy(camera.position); all.quaternion.copy(camera.quaternion); all.projectionMatrix.copy(camera.projectionMatrix); all.projectionMatrixInverse.copy(camera.projectionMatrixInverse); all.near = camera.near; all.far = camera.far; all.layers.mask = camera.layers.mask; all.updateMatrixWorld();
    all.cameras.forEach((c, i) => {
      c.position.copy(camera.position); c.quaternion.copy(camera.quaternion); c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse); c.near = camera.near; c.far = camera.far; c.layers.mask = camera.layers.mask; c.viewport.set(0, 0, width, height);
      if (i) { const o = COPIES[i - 1], k = this.triple; c.position.x -= (o[0] + Math.sin(this.t * 1.4 + i * 2) * 0.4) * k; c.position.y -= (o[1] + Math.sin(this.t * 1.8 + i) * 0.18) * k; c.position.z -= o[2] * k; c.layers.disable(SKY); }
      c.updateMatrixWorld();
    });
    return all;
  }
}
