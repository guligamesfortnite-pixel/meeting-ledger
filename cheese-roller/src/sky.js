// Sky, light and weather: one set of smoothly moving numbers drives everything here.
import * as THREE from 'three';
import * as tex from './textures.js';
import { clamp, lerp } from './logic.js';
import { LANDS } from './lands.js';

const C = (h) => new THREE.Color(h), smooth = THREE.MathUtils.smoothstep;
// Palettes at a few sun heights (degrees); everything in between is blended.
const KEYS = [
  { alt: -11, top: C('#070d2e'), mid: C('#18265f'), low: C('#4c5fa8'), haze: C('#34457f'), near: C('#141d46'), far: C('#31427f'), sun: C('#a8c0ff'), sunI: 1.5, hs: C('#7f97ea'), hg: C('#3b3a6c'), hI: 1.05, cl: C('#7c8ccb'), cs: C('#26336d') },
  { alt: -3, top: C('#23296e'), mid: C('#8a5a9e'), low: C('#ff9c7d'), haze: C('#b9789a'), near: C('#3f3869'), far: C('#94699d'), sun: C('#ff9a8a'), sunI: 1.2, hs: C('#b7a2ec'), hg: C('#7a5570'), hI: 1.05, cl: C('#ffb4a4'), cs: C('#7a5a9c') },
  { alt: 4, top: C('#5a6fc0'), mid: C('#f7a27c'), low: C('#ffd88f'), haze: C('#f9bd8c'), near: C('#77703f'), far: C('#d78a86'), sun: C('#ffcb8e'), sunI: 2.9, hs: C('#cbbcf2'), hg: C('#b08a86'), hI: 1.05, cl: C('#ffeacb'), cs: C('#dc7f92') },
  { alt: 17, top: C('#1f7fe6'), mid: C('#69bdf7'), low: C('#d9f1f4'), haze: C('#b4dcf2'), near: C('#3f9a4c'), far: C('#86c6b4'), sun: C('#fff0d2'), sunI: 2.9, hs: C('#cfe6ff'), hg: C('#cfa878'), hI: 1.0, cl: C('#ffffff'), cs: C('#8fb6e2') },
];
const COLORS = ['top', 'mid', 'low', 'haze', 'near', 'far', 'sun', 'hs', 'hg', 'cl', 'cs'];

const COMMON = `
  uniform vec2 uSun, uMoon; uniform float uFx, uCamX, uAspect, uTime, uSunVis, uMoonVis, uStars, uFlash, uPhase, uGold; uniform vec3 uTop, uMid, uLow, uSunCol, uHaze;
  varying vec2 vUv;
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  // repeats every n steps, so the beams close up into a full circle
  float noise1(float x, float n){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(hash(vec2(mod(i, n), 7.)), hash(vec2(mod(i + 1., n), 7.)), f); }
  float rays(vec2 d){
    float a = atan(d.y, d.x) / 6.28318 + .5, r = length(d);
    float s = noise1(a * 38. + uTime * .05, 38.) * .6 + noise1(a * 94. - uTime * .08, 94.) * .4;
    return smoothstep(.42, .95, s) * exp(-r * 1.5) * smoothstep(.03, .16, r);
  }`;
const FULL = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }';

export class Sky {
  constructor(scene, renderer, getTarget) {
    this.scene = scene; this.renderer = renderer; this.land = 0; this.look = {}; this.hillMaps = [];
    this.getTarget = () => ({ ...getTarget(), ...this.look.force });
    this.s = { ...getTarget() };         // the current, smoothed state
    this.pal = { ...KEYS[3] }; for (const k of COLORS) this.pal[k] = new THREE.Color();
    this.flash = 0; this.nextBolt = 2; this.shoot = 4; this.envT = 0; this.onThunder = null; this.wet = this.s.rain; this.drift = 0;
    this.group = new THREE.Group(); scene.add(this.group);

    this.u = {
      uSun: { value: new THREE.Vector2(0.4, 0.8) }, uMoon: { value: new THREE.Vector2(0.68, 0.76) }, uAspect: { value: 1.7 }, uTime: { value: 0 }, uSunVis: { value: 1 }, uMoonVis: { value: 0 },
      uStars: { value: 0 }, uFlash: { value: 0 }, uGold: { value: 0 }, uFx: { value: 0 }, uCamX: { value: 0 }, uBeamZ: { value: 1 }, uPhase: { value: ((Date.now() / 86400000 - 10962.76) / 29.530589) % 1 },
      uTop: { value: this.pal.top }, uMid: { value: this.pal.mid }, uLow: { value: this.pal.low }, uSunCol: { value: this.pal.sun }, uHaze: { value: this.pal.haze },
    };
    this.background(); this.overlay(); this.hills(); this.clouds(); this.mist(); this.rain(); this.fireflies(); this.bolt(); this.streak(); this.flakes(); this.planet(); this.floor();

    this.hemi = new THREE.HemisphereLight(); scene.add(this.hemi);
    this.light = new THREE.DirectionalLight('#fff', 3); this.light.castShadow = true;
    this.light.shadow.mapSize.set(2048, 2048); this.light.shadow.radius = 5; this.light.shadow.bias = -0.0004; this.light.shadow.normalBias = 0.03;
    Object.assign(this.light.shadow.camera, { left: -20, right: 24, top: 16, bottom: -16, near: 1, far: 70 });
    scene.add(this.light, this.light.target);
    scene.fog = new THREE.Fog('#fff', 30, 140);

    // A tiny copy of the sky lights glossy cheese, metal and wet wood.
    this.pmrem = new THREE.PMREMGenerator(renderer); this.envScene = new THREE.Scene();
    this.envMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uTop: this.u.uTop, uMid: this.u.uMid, uLow: this.u.uLow, uHaze: this.u.uHaze, uSunCol: this.u.uSunCol, uDir: { value: new THREE.Vector3() }, uPow: { value: 1 } },
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform vec3 uTop, uMid, uLow, uHaze, uSunCol, uDir; uniform float uPow;
        void main(){ vec3 d = normalize(p); vec3 c = d.y > 0. ? mix(uLow, mix(uMid, uTop, smoothstep(.2, .9, d.y)), smoothstep(0., .35, d.y)) : mix(uHaze, uHaze * .45, smoothstep(0., -.7, d.y));
        c += uSunCol * uPow * (smoothstep(.93, .98, dot(d, uDir)) * 7. + smoothstep(.6, 1., dot(d, uDir)) * .5); gl_FragColor = vec4(c, 1.); }` });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), this.envMat));
  }

  screenQuad(fragment, extra) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: FULL, fragmentShader: COMMON + fragment, depthTest: false, depthWrite: false, ...extra }));
    m.frustumCulled = false; this.scene.add(m); return m;
  }

  background() {
    this.screenQuad(`
      float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
      float cloudy(vec2 p){ return soft(p) * .55 + soft(p * 2.1 + 7.) * .3 + soft(p * 4.3 + 3.) * .15; }
      float cogwheel(vec2 p, float r, float n, float turn){ float d = length(p), a = atan(p.y, p.x) + turn, rim = r * (1. + .07 * smoothstep(-.35, .35, cos(a * n))); float body = smoothstep(rim, rim - .006, d) * smoothstep(r * .66, r * .66 + .006, d); float arms = smoothstep(.06, .04, abs(sin(a * 3.)) * d) * step(d, r * .7); float hub = smoothstep(r * .24, r * .24 - .006, d) * smoothstep(r * .1, r * .1 + .006, d); return max(max(body, arms * smoothstep(r * .1, r * .12, d)), hub); }
      vec3 wonders(vec3 c, vec2 p, float y){
        float x = p.x + uCamX;
        if (uFx < 1.5) {
          // Sunbeams and ripples through deep water.
          float a = (p.x - uAspect * .55) / (1.75 - y), s = pow(.5 + .5 * sin(a * 21. + uTime * .35 + sin(a * 8. - uTime * .27) * 2.), 3.) + .6 * pow(.5 + .5 * sin(a * 37. - uTime * .5), 4.);
          c += vec3(.5, 1.05, .9) * s * smoothstep(.15, 1.05, y) * .5; vec2 q = vec2(x * 5., y * 13.); q += vec2(sin(q.y + uTime * .8), cos(q.x * 1.3 + uTime * .7)) * .7;
          c += vec3(.7, 1.1, 1.) * pow(max(0., 1. - abs(sin(q.x) + sin(q.y))), 4.) * smoothstep(.72, 1.1, y) * .9;
        } else if (uFx < 2.5) {
          // The striped sun of Neon Nights, with rings of light rolling out of it.
          vec2 d = p - vec2(uAspect * .5, .69); float r = length(d), R = .25, cut = smoothstep(.0, .012, abs(fract((d.y - uTime * .012) * 19.) - .5) - clamp((.12 - d.y) * 1.05, 0., .42));
          vec3 sun = mix(vec3(1.5, .1, .62), vec3(1.6, .9, .16), smoothstep(-.2, .22, d.y)); c = mix(c, sun, smoothstep(R, R - .004, r) * cut); c += vec3(1., .2, .8) * exp(-max(0., r - R) * 7.) * .28 * step(R, r);
          float w = fract(r * 2.2 - uTime * .22); c += mix(vec3(.2, 1., 1.3), vec3(1.2, .25, 1.), .5 + .5 * sin(uTime + r * 8.)) * smoothstep(.985, 1., w) * step(R, r) * exp(-r * 2.) * .8;
        } else if (uFx < 3.5) {
          // A huge desert sun with turning rays, and heat that wobbles.
          vec2 d = p - vec2(uAspect * .6, .69 + .004 * sin(p.x * 60. + uTime * 4.)); float r = length(d), a = atan(d.y, d.x); c = mix(c, vec3(1.12, .74, .3), smoothstep(.2, .193, r)); c += vec3(1.1, .5, .22) * (exp(-r * 4.5) * .3 + .2 * pow(.5 + .5 * sin(a * 14. + uTime * .25), 5.) * exp(-r * 1.6));
          c += vec3(1., .55, .5) * smoothstep(.56, .8, cloudy(vec2(x * 1.4 - uTime * .02, y * 9.))) * smoothstep(.5, .75, y) * .35;
        } else if (uFx < 4.5) {
          // Smoke lit from below by the fire.
          float n = cloudy(vec2(x * 2.4 + uTime * .05, y * 3.2 - uTime * .09) + cloudy(vec2(x * 1.7, y * 2. + uTime * .06)) * 1.4); c = mix(c, vec3(.06, .02, .05), smoothstep(.42, .75, n) * smoothstep(.5, .95, y) * .85);
          c += vec3(1.7, .42, .08) * pow(n, 3.) * smoothstep(1., .35, y) * (1.1 + .35 * sin(uTime * 1.7) + .2 * sin(uTime * 4.3));
        } else if (uFx > 10.5) {
          // A mountain morning: a low sun with turning rays and slow white clouds.
          vec2 d = p - vec2(uAspect * .72, .74); float r = length(d), a = atan(d.y, d.x); c += vec3(1., .8, .42) * (exp(-r * 4.5) * .5 + .13 * pow(.5 + .5 * sin(a * 14. + uTime * .15), 4.) * exp(-r * 1.3)); c = mix(c, vec3(1.7, 1.5, 1.05), smoothstep(.075, .069, r));
          vec2 q = vec2(x * 2.6 + uTime * .02, y * 6.5); float n = cloudy(q + cloudy(q * 1.7 + 3.) * .6), m = cloudy(q + vec2(.12, -.22) + cloudy(q * 1.7 + 3.) * .6); c = mix(c, mix(vec3(.72, .8, .93), vec3(1.08, 1.04, .98), smoothstep(-.05, .16, n - m + .06)), smoothstep(.5, .66, n) * smoothstep(.4, .62, y) * .92);
        } else if (uFx > 9.5) {
          // Bedroom wallpaper: soft stripes and slowly turning stars.
          float u = x * .8, st = smoothstep(.0, .015, abs(fract(u * 5.) - .5) - .25); c *= mix(.965, 1.04, st); vec2 q = vec2(u * 5. , y * 5.), id = floor(q), f = fract(q) - .5;
          if (mod(id.x + id.y, 2.) < .5) { float a = atan(f.y, f.x) + uTime * .3 * (hash(id) > .5 ? 1. : -1.), r = length(f), k = abs(fract(a / 6.2832 * 5.) - .5) * 2.; float s = smoothstep(.02, -.02, r - mix(.11, .25, k * k)); c = mix(c, mix(vec3(1.2, 1.02, .5), vec3(1.25, .8, .9), step(.5, hash(id + 7.))), s * .75 * smoothstep(.3, .5, y)); }
        } else if (uFx > 8.5) {
          // A haunted moon behind torn clouds, and a green breath from the ground.
          vec2 d = p - vec2(uAspect * .68, .7); float r = length(d), R = .2; vec3 moon = vec3(1.15, 1.22, .72) * (.8 + .35 * cloudy(d * 9. + 4.)); c += vec3(.4, .5, .25) * exp(-r * 4.2); c = mix(c, moon, smoothstep(R, R - .006, r));
          float n = cloudy(vec2(x * 1.6 + uTime * .035, y * 8.)); c = mix(c, vec3(.1, .06, .2), smoothstep(.5, .78, n) * smoothstep(.4, .7, y) * .8); c += vec3(.12, .5, .16) * pow(cloudy(vec2(x * 3. - uTime * .05, y * 4. - uTime * .12)), 2.) * smoothstep(.62, .2, y) * 1.3;
        } else if (uFx > 7.5) {
          // A warm sun, turning rays and a rainbow.
          vec2 d = p - vec2(uAspect * .8, .8); float r = length(d), a = atan(d.y, d.x); c = mix(c, vec3(1.7, 1.55, 1.05), smoothstep(.1, .094, r)); c += vec3(1., .85, .45) * (exp(-r * 6.) * .5 + .14 * pow(.5 + .5 * sin(a * 16. + uTime * .22), 4.) * exp(-r * 1.5));
          vec2 e = p - vec2(uAspect * .36, .22); float b = (length(e) - .5) / .13; if (b > 0. && b < 1.) c += (.5 + .5 * cos(6.2832 * (vec3(.0, .33, .67) + .95 - b * .8))) * .26 * sin(b * 3.1416) * smoothstep(.3, .55, y);
        } else if (uFx > 6.5) {
          // The eye of the storm: clouds winding round a bright hole, lit from inside.
          vec2 d = (p - vec2(uAspect * .5, .9)) * vec2(1., 2.1); float r = length(d), w = 1.5 / (r + .22) + uTime * .12; vec2 q = mat2(cos(w), -sin(w), sin(w), cos(w)) * d; float n = cloudy(q * 4.6 + 9.); float up = smoothstep(.42, .72, y);
          c = mix(c, mix(vec3(.05, .08, .17), vec3(.5, .66, .86), smoothstep(.3, .75, n)), up * .8); c += vec3(.5, .8, 1.1) * exp(-r * 7.) * .9; float k = floor(uTime * 9.), z = pow(hash(vec2(k, 3.)), 9.); c += vec3(.55, .75, 1.3) * z * exp(-length(d - (vec2(hash(vec2(k, 1.)), hash(vec2(k, 2.))) - .5) * vec2(1.6, .7)) * 4.) * up;
        } else if (uFx > 5.5) {
          // Northern lights over the treetops, and slanting beams.
          for (int i = 0; i < 3; i++) { float f = float(i), h = .66 + f * .1 + .055 * sin(x * (2.4 + f) + uTime * (.25 + f * .07) + f * 2.) + .02 * sin(x * 9. - uTime * .5), v = (y - h); float curtain = smoothstep(-.012, .012, v) * exp(-max(0., v) * 9.) * (.45 + .55 * pow(.5 + .5 * sin(x * 46. + sin(x * 13. + uTime) * 3. + f), 2.)); c += mix(vec3(.15, 1., .6), vec3(.75, .3, 1.1), clamp(v * 5. + f * .2, 0., 1.)) * curtain * .55; }
          float a = (p.x - uAspect * .9) / (1.6 - y); c += vec3(.45, .9, .45) * pow(.5 + .5 * sin(a * 17. + uTime * .2), 5.) * smoothstep(.1, .95, y) * .22;
        } else {
          // Enormous clockwork, faint behind the clouds.
          float g = cogwheel(p - vec2(uAspect * .74, .82), .36, 26., uTime * .07) + cogwheel(p - vec2(uAspect * .74 - .5, 1.02), .19, 14., -uTime * .13 + .1) + cogwheel(p - vec2(uAspect * .16, .74), .24, 18., -uTime * .1);
          c = mix(c, c * 1.22 + vec3(.2, .13, .05), min(1., g) * .75 * smoothstep(.35, .6, y));
        }
        return c;
      }
      float star(vec2 p, float scale, float keep){
        vec2 g = p * scale, id = floor(g), f = fract(g) - .5; float h = hash(id);
        if (h < keep) return 0.;
        vec2 o = (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .7; float d = length(f - o);
        float tw = .55 + .45 * sin(uTime * (1.2 + h * 3.) + h * 90.); float size = mix(.035, .085, hash(id + 1.7));
        return smoothstep(size, 0., d) * tw * mix(.6, 2.4, hash(id + 5.));
      }
      void main(){
        float y = vUv.y; vec2 p = vec2(vUv.x * uAspect, y);
        vec3 c = mix(uLow, uMid, smoothstep(.3, .62, y)); c = mix(c, uTop, smoothstep(.52, 1.08, y));
        c = mix(uHaze, c, smoothstep(.12, .42, y));
        vec2 d = (vUv - uSun) * vec2(uAspect, 1.); float r = length(d);
        c += uSunCol * uSunVis * (exp(-r * 5.5) * .55 + exp(-r * 2.1) * mix(.1, .3, uGold));
        c += uSunCol * uSunVis * rays(d) * .6;
        c = mix(c, mix(vec3(1.9, 1.75, 1.35), vec3(2.6, 1.55, .72), uGold), uSunVis * smoothstep(.062, .054, r));
        if (uStars > .01) {
          float band = exp(-pow((p.y - .62 - (p.x - .9) * .32) * 3.4, 2.));
          float s = star(p, 26., .72) + star(p + 4.3, 48., .7) * .75 + star(p + 9.1, 85., .74 - band * .3) * .55;
          c += vec3(.86, .92, 1.15) * s * uStars * smoothstep(.3, .55, y);
          c += vec3(.16, .17, .34) * band * uStars * .4 * smoothstep(.3, .7, y);
        }
        if (uFx > .5) c = wonders(c, p, y);
        if (uMoonVis > .01) {
          vec2 m = (vUv - uMoon) * vec2(uAspect, 1.); float q = length(m), R = .06;
          c += vec3(.55, .68, 1.) * uMoonVis * (exp(-q * 8.) * .26 + exp(-q * 2.4) * .1);
          if (q < R * 1.04) {
            vec2 n = m / R; float z = sqrt(max(0., 1. - dot(n, n)));
            float a = uPhase * 6.28318; vec3 L = vec3(sin(a), .12, -cos(a)); float lit = smoothstep(-.08, .22, dot(normalize(vec3(n, z)), normalize(L)));
            float cr = 0.; for (int i = 0; i < 6; i++) { float k = float(i); vec2 o = vec2(hash(vec2(k, 2.)) - .5, hash(vec2(k, 9.)) - .5) * 1.25; cr += smoothstep(.27, .1, length(n - o) / (.6 + hash(vec2(k, 4.)))); }
            vec3 moon = mix(vec3(.98, .95, .82), vec3(.6, .63, .74), min(cr, 1.) * .8) * mix(.72, 1., z);
            c = mix(c, mix(vec3(.17, .22, .42), moon, lit), uMoonVis * smoothstep(R * 1.03, R * .97, q));
          }
        }
        c += vec3(.75, .8, 1.) * uFlash * (.35 + .5 * smoothstep(.2, .9, y));
        gl_FragColor = vec4(c, 1.);
      }`).renderOrder = -100;
  }

  // Soft sunbeams behind the boardwalk, so the mouse stays crisp in front of them.
  overlay() {
    this.beams = this.screenQuad(`void main(){ vec2 d = (vUv - uSun) * vec2(uAspect, 1.); float g = rays(d) * .15 + exp(-length(d) * 3.) * .06; gl_FragColor = vec4(uSunCol * g * uSunVis, 1.); }`, { blending: THREE.AdditiveBlending, transparent: true, depthTest: true,
      vertexShader: 'uniform float uBeamZ; varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, uBeamZ, 1.); }' });
    this.beams.renderOrder = 100;
  }

  hills() {
    this.layers = [
      { z: -120, w: 230, h: 50, y: -36, par: 0.05, mix: 0.15 }, { z: -95, w: 190, h: 40, y: -32, par: 0.1, mix: 0.55 }, { z: -70, w: 150, h: 30, y: -27, par: 0.2, mix: 1 },
    ].map((l, i) => {
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: tex.hills(i) }, off: { value: 0 }, dir: { value: 1 }, col: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, win: { value: 0 }, glow: { value: new THREE.Vector3(2.4, 1.35, 0.45) }, fogA: { value: 0 }, flash: this.u.uFlash },
        vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform sampler2D map; uniform float off, dir, win, fogA, flash; uniform vec3 col, haze, glow; varying vec2 v;
          void main(){ vec4 t = texture2D(map, vec2((v.x * 2. + off) * dir, v.y)); if (t.a < .01) discard; float shade = t.r / max(t.a, .01);
          vec3 c = col * (.42 + shade * 1.25) * (1. + flash * .8); c = mix(haze, c, smoothstep(.02, .5, v.y)); c = mix(c, haze, fogA); c = mix(c, glow, t.g * win * (1. - fogA)); gl_FragColor = vec4(c, t.a); }` });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(l.w, l.h), mat); m.position.set(0, l.y + l.h / 2, l.z); m.renderOrder = -80 + i * 10; m.frustumCulled = false; this.group.add(m);
      return { ...l, m, u: mat.uniforms };
    });
  }

  // What lies far below some worlds: a sea bed, lava, a grid of light or endless sand.
  floor() {
    this.floorU = { kind: { value: 0 }, t: this.u.uTime, cam: { value: 0 }, haze: { value: this.pal.haze }, near: { value: this.pal.near } };
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 114).rotateX(-Math.PI / 2).translate(0, 0, -15), new THREE.ShaderMaterial({ transparent: true, uniforms: this.floorU, extensions: { derivatives: true },
      vertexShader: 'uniform float cam; varying vec2 v; varying float d; void main(){ vec4 p = modelMatrix * vec4(position, 1.); v = p.xz; vec4 m = viewMatrix * p; d = -m.z; gl_Position = projectionMatrix * m; }',
      fragmentShader: `uniform float kind, t; uniform vec3 haze, near; varying vec2 v; varying float d;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
        float f2(vec2 p){ return n(p) * .6 + n(p * 2.3 + 5.) * .28 + n(p * 5.1 + 9.) * .12; }
        vec2 cell(vec2 p){ vec2 g = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)); vec2 q = vec2(h(g + o), h(g + o + 17.3)); q = .5 + .42 * sin(t * .35 + 6.283 * q); float e = length(o + q - f); if (e < a) { b = a; a = e; } else if (e < b) b = e; } return vec2(a, b - a); }
        void main(){ vec3 c; vec2 p = v;
          if (kind < 1.5) { float r = f2(p * .22); c = mix(vec3(.1, .42, .5), vec3(.62, .66, .46), smoothstep(.2, .75, r + sin(p.y * 1.7 + n(p * .4) * 5.) * .07)); vec2 k = cell(p * .42 + vec2(t * .12, 0.)); c += vec3(.55, 1., .85) * pow(1. - min(1., k.y * 1.6), 5.) * .38; }
          else if (kind < 2.5) { vec2 q = p * .2 + vec2(t * .07, 0.) + f2(p * .3 + t * .05) * .9; vec2 k = cell(q); float crust = smoothstep(.0, .2, k.y), hot = f2(p * .35 - t * .16); c = mix(vec3(1.7, .5, .05), vec3(.1, .025, .045) + vec3(.6, .1, .015) * hot * hot * 1.4, crust); c += vec3(.6, .13, .02) * smoothstep(.62, .8, hot) * (1. + .4 * sin(t * 2.)); }
          else if (kind < 3.5) { vec2 q = p / 3.2; q.y -= t * .55; vec2 w = fwidth(q) * 1.4, g = smoothstep(w + .035, vec2(.02), abs(fract(q) - .5) * -1. + .5); float line = max(g.x, g.y), pulse = pow(.5 + .5 * sin(p.x * .11 - t * 2.4), 12.) ; c = vec3(.035, .012, .12) + mix(vec3(.62, .09, .62), vec3(.12, .8, 1.15), pulse) * line * (.75 + pulse * .8) * smoothstep(8., 26., d + 6.); float b = step(.83, h(floor(q + .5))) * (.5 + .5 * sin(t * 3. + h(floor(q + .5) + 3.) * 30.)); c += vec3(.12, .04, .3) * b; }
          else if (kind > 8.5) { vec2 q = p / 5.5, id = floor(q), f = abs(fract(q) - .5); float z = h(id), e = smoothstep(.5, .44, max(f.x, f.y)); vec3 k = z < .2 ? vec3(.86, .33, .33) : z < .4 ? vec3(.95, .74, .28) : z < .6 ? vec3(.3, .58, .85) : z < .8 ? vec3(.42, .72, .42) : vec3(.66, .5, .86); c = mix(k * .72, mix(k, vec3(1., .95, .88), .34), e); vec2 g = fract(q) - .5; if (h(id + 5.) > .5) c = mix(c, vec3(1., .95, .88), smoothstep(.02, -.02, abs(length(g) - .22) - .05) * .7); }
          else if (kind > 7.5) { float a = f2(p * .13 + vec2(t * .13, 0.) + f2(p * .2 - t * .07) * 1.3), b = f2(p * .3 - vec2(t * .2, 0.)); c = mix(vec3(.045, .03, .1), vec3(.2, .42, .3), smoothstep(.38, .78, a)); c += vec3(.12, .42, .12) * smoothstep(.55, .85, b) * a; }
          else if (kind > 6.5) { float bank = f2(p * .085 + 3.); vec2 q = p * vec2(.35, .8) - vec2(t * .8, 0.) + n(p * .5) * 1.4; vec3 water = mix(vec3(.06, .42, .5), vec3(.24, .72, .7), f2(q)); water += vec3(.8, .9, .8) * smoothstep(.74, .84, n(q * 2.2)) * .55; vec3 grass = mix(vec3(.16, .4, .12), vec3(.48, .7, .22), f2(p * .7)); c = mix(water, grass, smoothstep(.53, .56, bank)); c += vec3(.75, .85, .7) * smoothstep(.03, .0, abs(bank - .53)) * (.45 + .3 * sin(t * 2. + p.x)); }
          else if (kind > 5.5) { float s = f2(p * vec2(.16, .34) + vec2(t * .35, t * .22)) + .17 * sin(p.x * .32 + p.y * .7 + t * 1.5 + n(p * .3) * 4.); c = mix(vec3(.025, .07, .15), vec3(.2, .4, .56), smoothstep(.3, .85, s)); c += vec3(.62, .76, .9) * smoothstep(.72, .9, s + n(p * 2.4 - t * .6) * .16) * .8; }
          else if (kind > 4.5) { vec2 k = cell(p * .26); float r = f2(p * .24 + t * .05); c = mix(vec3(.015, .1, .12), vec3(.05, .34, .27), r); c += vec3(.1, .75, .5) * pow(.5 + .5 * sin(k.x * 26. - t * 2.2), 10.) * smoothstep(.75, .3, k.x) * smoothstep(.2, .34, k.x) * .55; float pad = smoothstep(.215, .2, k.x); c = mix(c, vec3(.13, .5, .2) + vec3(.1, .2, .05) * n(p * 3.), pad); c += vec3(.35, 1.2, .6) * smoothstep(.02, .0, abs(k.x - .208)) * .7; }
          else { float r = p.y * 1.5 + p.x * .25 + f2(p * .16) * 7.; float s = sin(r), big = f2(p * .07 + 3.); c = mix(vec3(.5, .2, .19), vec3(.86, .5, .27), .5 + .35 * s + (big - .5) * .9); c += vec3(1.2, .9, .45) * step(.988, h(floor(p * 7.))) * pow(.5 + .5 * sin(t * 2.5 + h(floor(p * 7.) + 2.) * 40.), 6.); }
          float a = smoothstep(82., 46., d); c = mix(haze, c, .3 + .7 * a); gl_FragColor = vec4(c, a); }` }));
    this.ground.renderOrder = -55; this.ground.visible = false; this.ground.frustumCulled = false; this.scene.add(this.ground);
  }

  // Hill pictures for the other worlds are painted ahead of time, one per call. False when all are done.
  prepare(land) {
    if (LANDS[land].look.hill) return false; const style = LANDS[land].hills, maps = this.hillMaps[land] ??= []; if (land === 0 && !maps.length) this.layers.forEach((l) => maps.push(l.u.map.value));
    if (maps.length > 2) return false; const t = tex.hills(maps.length, style); this.renderer.initTexture(t); t.image.width = t.image.height = 1; maps.push(t); return true;   // the painting now lives on the graphics card, so its canvas can go
  }
  // Rolls new hills: each row slides, flips and grows by chance.
  scatter() { for (const l of this.layers) { l.roll = Math.random(); l.tall = lerp(0.78, 1.3, Math.random()); l.m.scale.y = l.tall; l.u.dir.value = Math.random() < 0.5 ? -1 : 1; } }
  setLand(land) {
    if (land === this.land) return; this.scatter(); this.prepare(0); while (this.prepare(land));
    this.land = land; this.look = LANDS[land].look; const hill = !!this.look.hill; this.group.visible = this.beams.visible = !hill; if (!hill) this.layers.forEach((l, i) => { l.u.map.value = this.hillMaps[land][i]; l.u.glow.value.set(...(LANDS[land].hillGlow ?? [2.4, 1.35, 0.45])); });
    const f = this.look.flakes; this.snow.visible = !!f; if (f) { this.snow.geometry.setDrawRange(0, f[0]); this.snowU.mixed.value = f[1] ? 0 : 1; this.snowU.mode.value = { bubbles: 1, embers: 2, sand: 3, fireflies: 4, leaves: 5 }[f[2]] ?? 0; this.snowU.light.value = f[2] ? C(f[1]) : this.pal.cl; }
    this.u.uFx.value = this.look.fx ?? 0; this.ground.visible = !!this.look.floor; this.floorU.kind.value = this.look.floor ?? 0;
    this.globe.visible = !!this.look.planet; Object.assign(this.s, this.getTarget()); this.wet *= this.look.force?.rain === 0 ? 0 : 1; this.envT = 0;
  }
  // Snow in the mountains, and slow sugar sprinkles in Candy Land.
  flakes() {
    const N = 260, g = new THREE.BufferGeometry(), s = new Float32Array(N * 3); for (let i = 0; i < s.length; i++) s[i] = Math.random();
    g.setAttribute('position', new THREE.BufferAttribute(s, 3)); this.snowU = { t: this.u.uTime, cam: { value: new THREE.Vector3() }, px: { value: 1 }, light: { value: this.pal.cl }, mixed: { value: 0 }, mode: { value: 0 }, map: { value: tex.dot() } };
    this.snow = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.snowU, transparent: true, depthWrite: false,
      vertexShader: `uniform float t, px, mixed, mode; uniform vec3 cam, light; varying vec4 c; void main(){ vec3 s = position; float k = s.x * 40. + s.y * 17., fall = mix(1.7, .8, mixed) * (.6 + s.z);
        vec3 p = vec3(s.x * 40. + sin(t * .9 + k) * .8 - t * mix(1.6, .3, mixed), s.y * 22. - t * fall, s.z * 13. - 9.);
        if (mode > .5) p = mode < 1.5 ? vec3(s.x * 40. + sin(t * 1.6 + k) * .4, s.y * 22. + t * (.8 + s.z * 1.6), p.z) : mode < 2.5 ? vec3(s.x * 40. + sin(t * 1.3 + k) * 1.4 + t * .5, s.y * 22. + t * (1.2 + s.z * 2.6), p.z) : mode < 3.5 ? vec3(s.x * 40. - t * (4. + s.z * 5.), s.y * 22. + sin(t * 1.1 + k) * 1.2, p.z) : mode < 4.5 ? vec3(s.x * 40. + sin(t * .7 + k) * 1.6, s.y * 22. + sin(t * .9 + k * 1.7) * 1.3, p.z) : vec3(s.x * 40. - t * 1.3 + sin(t * 1.4 + k) * 1.3, s.y * 22. - t * (.9 + s.z), p.z);
        p.x = mod(p.x - cam.x, 40.) - 20. + cam.x; p.y = mod(p.y - cam.y, 22.) - 12. + cam.y;
        c = vec4(mix(light * 1.1, .55 + .45 * cos(6.283 * (s.y * 5. + vec3(0., .33, .67))), mixed), .9); vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = px * (.12 + .16 * s.y) * (mode > .5 && mode < 1.5 ? 1.5 : mode > 1.5 ? .8 : 1.) / -mv.z; if (mode > 1.5 && mode < 2.5) c.rgb *= 1.4 + 1.4 * sin(t * 6. + k); if (mode > 3.5 && mode < 4.5) { c.rgb *= 2.2; c.a *= smoothstep(-.2, .8, sin(t * 1.9 + k * 3.)); } if (mode > 4.5) { c.rgb *= .6 + .5 * s.x; gl_PointSize *= 1.3; } }`,
      fragmentShader: 'uniform sampler2D map; uniform float mode; varying vec4 c; void main(){ float a = smoothstep(.1, .7, texture2D(map, gl_PointCoord).a); if (mode > .5 && mode < 1.5) { vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); a = smoothstep(.95, .82, r) * (.16 + .7 * smoothstep(.55, .85, r)) + smoothstep(.24, .12, length(q + vec2(.32, .36))) * .9; } gl_FragColor = vec4(c.rgb, c.a * a); }' }));
    this.snow.visible = false; this.snow.frustumCulled = false; this.snow.renderOrder = 55; this.scene.add(this.snow);
  }
  planet() {
    this.globe = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshBasicMaterial({ map: tex.planet(), transparent: true, depthWrite: false, fog: false })); this.globe.renderOrder = -86; this.globe.visible = false; this.globe.frustumCulled = false; this.group.add(this.globe);
  }

  clouds() {
    const texs = Array.from({ length: 5 }, () => tex.cloud());
    const mat = (t) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: t }, light: { value: this.pal.cl }, dark: { value: this.pal.cs }, haze: this.u.uHaze, a: { value: 1 }, mixh: { value: 0 }, flash: this.u.uFlash },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform vec3 light, dark, haze; uniform float a, mixh, flash; varying vec2 v;
        void main(){ vec4 t = texture2D(map, v); float s = clamp((t.r / max(t.a, .05) - .42) / .55, 0., 1.); vec3 c = mix(mix(dark, light, s), haze, mixh) + vec3(.5, .55, .75) * flash * (.4 + s); gl_FragColor = vec4(c, t.a * a); }` });
    const geo = new THREE.PlaneGeometry(1, 0.5); this.cl = [];
    const put = (o) => { const m = new THREE.Mesh(geo, mat(texs[Math.floor(Math.random() * 5)])); m.scale.set(o.s * (Math.random() < 0.5 ? -1 : 1), o.s, 1); m.material.side = THREE.DoubleSide; m.renderOrder = o.order; m.frustumCulled = false; this.group.add(m); this.cl.push({ ...o, m, u: m.material.uniforms, x: Math.random() * o.span }); };
    // Sky clouds appear as cloud cover grows.
    for (let i = 0; i < 34; i++) { const near = i % 3; put({ kind: 'sky', need: i / 34, z: [-112, -88, -62][near], s: lerp([44, 34, 24][near], [70, 52, 34][near], Math.random()), y: [13, 10.5, 9][near] + Math.random() * [18, 14, 9][near], par: [0.06, 0.13, 0.26][near], span: [230, 190, 150][near], order: -90 + near * 10 + 1, vel: [0.25, 0.4, 0.65][near], mix: [0.35, 0.18, 0.05][near] }); }
    // The sea of clouds under the course.
    for (let i = 0; i < 30; i++) { const near = i % 3; put({ kind: 'sea', need: -1, z: [-46, -26, -9][near], s: [30, 21, 15][near] * (0.8 + Math.random() * 0.5), y: [-15.5, -12, -9.2][near] + Math.random() * 1.8, par: [0.42, 0.62, 0.86][near], span: [120, 84, 58][near], order: -50 + near * 5, vel: [0.3, 0.4, 0.5][near], mix: [0.55, 0.38, 0.2][near] }); }
  }

  mist() {
    const t = tex.mist(); this.mists = [];
    for (let i = 0; i < 12; i++) {
      const front = i % 2, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
      const s = 22 + Math.random() * 14; m.scale.set(s, s, 1); m.renderOrder = front ? 60 + i : -20; m.frustumCulled = false; this.group.add(m);
      this.mists.push({ m, x: i / 12 * 70, y: front ? -5.5 + Math.random() * 7 : -3 + Math.random() * 8, z: front ? 3.5 : -6 - Math.random() * 8, vel: 0.6 + Math.random() });
    }
  }

  rain() {
    const N = 1500, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), seeds = new Float32Array(N * 4);
    g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; for (let i = 0; i < N * 4; i++) seeds[i] = Math.random();
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4)); g.instanceCount = N;
    this.rainU = { t: { value: 0 }, amt: { value: 0 }, slant: { value: 0.2 }, cam: { value: new THREE.Vector3() }, col: { value: new THREE.Color() } };
    this.rainM = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.rainU,
      vertexShader: `attribute vec4 seed; uniform float t, amt, slant; uniform vec3 cam; varying float a; varying vec2 v;
        void main(){ v = uv; float sp = 24. + seed.w * 9., len = .75 + seed.w * .7; vec3 box = vec3(52., 26., 24.);
        vec3 p = vec3(seed.x * box.x, seed.y * box.y - t * sp, seed.z * box.z - 17.); p.x += -t * sp * slant - cam.x; p.y -= cam.y;
        p.x = mod(p.x, box.x) - box.x * .5 + cam.x; p.y = mod(p.y, box.y) - box.y * .5 + cam.y;
        vec2 dir = normalize(vec2(-slant, -1.)), side = vec2(-dir.y, dir.x); p.xy += dir * position.y * len + side * position.x * .026;
        a = step(seed.x * .37 + seed.y * .63, amt) * (.3 + seed.w * .4); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'uniform vec3 col; varying float a; varying vec2 v; void main(){ gl_FragColor = vec4(col, a * smoothstep(0., .5, v.y) * smoothstep(1., .8, v.y) * smoothstep(.5, .1, abs(v.x - .5))); }' }));
    this.rainM.frustumCulled = false; this.rainM.renderOrder = 70; this.scene.add(this.rainM);
  }

  fireflies() {
    const N = 46, g = new THREE.BufferGeometry(), s = new Float32Array(N * 3); for (let i = 0; i < s.length; i++) s[i] = Math.random();
    g.setAttribute('position', new THREE.BufferAttribute(s, 3)); this.fly = { t: { value: 0 }, a: { value: 0 }, cam: { value: new THREE.Vector3() }, px: { value: 1 }, map: { value: tex.dot() } };
    this.flies = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.fly, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float t, px; uniform vec3 cam; varying float b; void main(){ vec3 s = position; float k = s.x * 40. + s.y * 17.;
        vec3 p = vec3(s.x * 34. + sin(t * .5 + k) * 1.2, s.y * 9. - 4. + sin(t * .8 + k * 1.7) * .8, s.z * 7. - 4.5); p.x = mod(p.x - cam.x, 34.) - 17. + cam.x; p.y += cam.y - 1.8;
        b = pow(max(0., .5 + .5 * sin(t * (1. + s.z * 1.4) + k * 3.)), 2.2); vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = px * (.22 + .22 * s.y) / -mv.z; }`,
      fragmentShader: 'uniform sampler2D map; uniform float a; varying float b; void main(){ float m = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(vec3(1.25, 1.35, .42) * (m * .45 + smoothstep(.55, 1., m) * 2.4), 1.) * b * a; }' }));
    this.flies.frustumCulled = false; this.flies.renderOrder = 50; this.scene.add(this.flies);
  }

  bolt() {
    this.boltM = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 3.6, 4.6), transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.boltM.renderOrder = -62; this.boltM.visible = false; this.boltM.frustumCulled = false; this.group.add(this.boltM);
  }
  strike() {
    const v = [], idx = [];
    const path = (x, y, len, w, depth) => {
      let a = -Math.PI / 2 + (depth ? (Math.random() - 0.5) * 1.5 : 0);
      const n = Math.round(len / 1.7);
      for (let i = 0; i < n; i++) {
        const b = a + (Math.random() - 0.5) * 1.5, nx = x + Math.cos(b) * 1.8, ny = y + Math.sin(b) * 1.8, k = w * (1 - i / n * 0.75), o = v.length / 3;
        v.push(x - k, y, 0, x + k, y, 0, nx - k * 0.95, ny, 0, nx + k * 0.95, ny, 0); idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
        x = nx; y = ny;
        if (depth < 2 && Math.random() < 0.2) path(x, y, len * 0.32, k * 0.5, depth + 1);
      }
    };
    path(0, 24, 38, 0.2, 0);
    this.boltM.geometry.dispose(); const g = this.boltM.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx);
    this.boltM.position.set((Math.random() - 0.35) * 46, 2, -80); this.flash = 1; this.onThunder?.();
  }

  streak() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 8; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 256, 0);
    k.addColorStop(0, 'rgba(255,255,255,0)'); k.addColorStop(1, '#fff'); g.fillStyle = k; g.beginPath(); g.moveTo(0, 4); g.lineTo(252, 1); g.arc(252, 4, 3, -1.57, 1.57); g.fill();
    this.star = new THREE.Mesh(new THREE.PlaneGeometry(15, 0.36), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(2.2, 2.4, 3), transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false }));
    this.star.visible = false; this.star.renderOrder = -85; this.group.add(this.star);
  }

  setPalette() {
    const s = this.s; let i = 0; while (i < KEYS.length - 2 && s.alt > KEYS[i + 1].alt) i++;
    const a = KEYS[i], b = KEYS[i + 1], f = clamp((s.alt - a.alt) / (b.alt - a.alt), 0, 1), p = this.pal;
    for (const k of COLORS) p[k].copy(a[k]).lerp(b[k], f);
    const grey = clamp(s.overcast * 0.85 + s.fog * 0.6, 0, 0.92), dim = 1 - s.storm * 0.5 - s.rain * 0.2 - s.overcast * 0.12, t = new THREE.Color();
    for (const k of COLORS) {
      const c = p[k], L = c.r * 0.25 + c.g * 0.6 + c.b * 0.15;
      if (k === 'near' || k === 'far') c.lerp(t.setRGB(L * 0.8, L * 0.95, L * 1.05), grey * 0.6).multiplyScalar(lerp(1, dim, 0.9));
      else c.lerp(t.setRGB(L * 0.9, L * 1.0, L * 1.14), grey).multiplyScalar(dim);
    }
    p.top.lerp(p.haze, s.fog * 0.8); p.mid.lerp(p.haze, s.fog * 0.8); p.low.lerp(p.haze, s.fog * 0.8);
    // Another world lays its own colours over the live sky, as bright or as dark as the hour outside.
    if (this.look.tint) { const lit = this.look.fixed ? 1 : clamp(p.cl.r * 0.25 + p.cl.g * 0.6 + p.cl.b * 0.15, 0.2, 1); for (const [k2, [hex, amount = 1]] of Object.entries(this.look.tint)) p[k2].lerp(t.set(hex).multiplyScalar(lit), amount); }
    p.sunI = lerp(a.sunI, b.sunI, f) * (1 - s.overcast * 0.74) * (1 - s.fog * 0.6);
    p.hI = lerp(a.hI, b.hI, f) * (1 + s.overcast * 0.25) * (1 - s.storm * 0.12);
    if (this.look.fixed) { p.sunI = this.look.sunI; p.hI = this.look.hI; }
  }

  update(dt, t, cam, focus, px) {
    const s = this.s, g = this.getTarget(), k = 1 - Math.exp(-dt * 1.7);
    for (const n of ['alt', 'day', 'cloud', 'overcast', 'rain', 'storm', 'fog', 'wind']) s[n] += (g[n] - s[n]) * k;
    this.wet += (Math.min(1, s.rain * 1.6) - this.wet) * (1 - Math.exp(-dt * (g.rain ? 1.6 : 0.5)));
    this.setPalette();
    const p = this.pal, u = this.u, clear = 1 - clamp(s.overcast * 1.35, 0, 1), night = this.night = 1 - smooth(s.alt, -9, 1);
    this.drift += dt * (0.6 + s.wind * 0.07);

    u.uTime.value = t; u.uAspect.value = cam.aspect; u.uCamX.value = this.look.hill ? (focus.yaw ?? 0) * 0.9 : cam.position.x * 0.006;
    if (this.ground.visible) this.ground.position.set(cam.position.x, -7.6 + (cam.position.y - 3.4) * 0.5, 0);
    u.uSun.value.set(lerp(0.13, 0.87, s.day), 0.38 + 0.48 * clamp((s.alt + 6) / 46, 0, 1) ** 0.33);
    u.uMoon.value.set(cam.aspect < 1 ? 0.7 : 0.62, 0.77);
    u.uSunVis.value = clear * smooth(s.alt, -7, 1) * (1 - s.fog); u.uGold.value = 1 - smooth(s.alt, 6, 20);
    u.uMoonVis.value = clear * night * (1 - s.fog) * (this.look.moon ?? 1); u.uStars.value = clear * night * (1 - s.fog) * (1 - s.cloud * 0.5) * (this.look.stars ?? 1);

    // Lightning: a quick double flash and a drawn bolt.
    this.nextBolt -= dt;
    if (s.storm > 0.6 && this.nextBolt < 0) { this.strike(); this.nextBolt = 2.6 + Math.random() * 5; }
    this.flash = Math.max(0, this.flash - dt * 2.3);
    const fl = u.uFlash.value = this.flash > 0 ? this.flash * (0.55 + 0.45 * Math.sin(this.flash * 34)) * 0.75 : 0;
    this.boltM.visible = this.flash > 0.45; this.boltM.material.opacity = clamp((this.flash - 0.4) * 2.4, 0, 1);

    this.group.position.set(cam.position.x, 0, 0);
    const cy = cam.position.y - 3.4;
    for (const l of this.layers) { l.m.position.y = l.y + l.h * (l.tall ?? 1) / 2 + cy * (0.96 - l.par * 0.4) + 3; l.u.off.value = cam.position.x * l.par / l.w * 2 + (l.roll ?? 0); l.u.col.value.copy(p.far).lerp(p.near, l.mix); l.u.haze.value.copy(p.haze); l.u.win.value = smooth(night, 0.3, 1); l.u.fogA.value = clamp(s.fog * 0.9 + s.rain * 0.22 * (1 - l.mix), 0, 1) * (1 - l.mix * 0.18); }
    for (const c of this.cl) {
      const sea = c.kind === 'sea', a = sea ? this.look.sea ?? 0.96 : smooth(s.cloud * 1.08, c.need, c.need + 0.12) * (1 - s.fog * 0.7);
      c.u.a.value = a; c.m.visible = a > 0.01; if (!c.m.visible) continue;
      const span = c.span, x = c.x - cam.position.x * c.par - this.drift * c.vel;
      c.m.position.set((((x % span) + span) % span) - span / 2, c.y + cy * (sea ? 0.35 : 0.9), c.z); c.u.mixh.value = clamp(c.mix + s.fog * 0.5, 0, 1);
    }
    for (const m of this.mists) {
      m.m.visible = s.fog > 0.02 || s.rain > 0.4; if (!m.m.visible) continue;
      const x = m.x - cam.position.x * 0.8 - this.drift * m.vel; m.m.position.set((((x % 70) + 70) % 70) - 35, m.y + cam.position.y - 2.5, m.z);
      m.m.material.opacity = s.fog * (m.z > 0 ? 0.34 : 0.7) + s.rain * 0.08; m.m.material.color.copy(p.haze).lerp(p.cl, 0.4);
    }

    this.rainM.visible = s.rain > 0.02; this.rainU.amt.value = s.rain; this.rainU.t.value = t % 600; this.rainU.slant.value = clamp(s.wind * 0.0125, 0.05, 0.5);
    this.rainU.cam.value.set(cam.position.x, cam.position.y - 2, 0); this.rainU.col.value.copy(p.cl).lerp(new THREE.Color(0.85, 0.93, 1.1), 0.6);
    this.fly.a.value = clear * night * (1 - s.rain); this.flies.visible = this.fly.a.value > 0.02 && !this.look.hill; this.fly.t.value = t; this.fly.px.value = px; this.fly.cam.value.copy(cam.position);

    this.snowU.cam.value.copy(cam.position); this.snowU.px.value = px; if (this.globe.visible) this.globe.position.set(cam.aspect < 1 ? 7 : 26, 15 + cy * 0.95, -116);

    this.shoot -= dt;
    if (this.shoot < 0) { this.shoot = 3.5 + Math.random() * 6; if (u.uStars.value > 0.5) { this.star.visible = true; this.star.position.set(-30 + Math.random() * 62, 25 + Math.random() * 10 + cy, -110); this.star.rotation.z = -0.3 - Math.random() * 0.35; this.starT = 0; } }
    if (this.star.visible) { this.starT += dt * 1.25; const a = this.star.rotation.z; this.star.position.x += Math.cos(a) * 46 * dt; this.star.position.y += Math.sin(a) * 46 * dt; this.star.material.opacity = Math.sin(Math.min(1, this.starT) * Math.PI) * u.uStars.value; if (this.starT > 1) this.star.visible = false; }

    this.hemi.color.copy(p.hs); this.hemi.groundColor.copy(p.hg); this.hemi.intensity = p.hI + fl * 2.2;
    this.light.color.copy(p.sun); this.light.intensity = p.sunI + fl * 1.5;
    const sx = lerp(-13, 13, lerp(s.day, 0.62, night)), sy = lerp(9, 25, smooth(Math.abs(s.alt), 0, 40));
    this.light.position.set(focus.x + sx * (1 - 0.4 * night) + 0.01, focus.y + sy, 15 + (focus.z ?? 0)); this.light.target.position.set(focus.x + 2, focus.y, focus.z ?? 0);
    const f = this.scene.fog; f.color.copy(p.haze); f.near = lerp(32, 13, s.fog) - s.rain * 5; f.far = lerp(150, 46, Math.sqrt(s.fog)) - s.rain * 40; if (this.look.hill) { f.near = 55; f.far = 330; }

    this.envT -= dt;
    if (this.envT < 0) {
      this.envT = Math.abs(g.alt - s.alt) + (Math.abs(g.overcast - s.overcast) + Math.abs(g.storm - s.storm) + Math.abs(g.rain - s.rain) + Math.abs(g.fog - s.fog)) * 20 > 0.5 ? 0.3 : 20;
      this.envMat.uniforms.uDir.value.set(sx, sy, 15).normalize(); this.envMat.uniforms.uPow.value = p.sunI / 3;
      const next = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 50); this.scene.environment = next.texture; this.scene.environmentIntensity = 0.55; this.envRT?.dispose(); this.envRT = next;
    }
  }
}
