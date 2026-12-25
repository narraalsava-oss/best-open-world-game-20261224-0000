// world.js — the ring isle itself: terrain heightfield, five district palettes,
// sea, sky, sun, weather particles, aurora and clouds. One deterministic height
// function is shared by the mesh, physics, props and the atlas map.
import * as THREE from 'three';
import { Sky } from 'three';

export const DISTRICTS = [
  { id: 'emberwheat', name: 'Emberwheat Terraces', banner: 'EMBERWHEAT TERRACES', x: -30, z: 215, color: 0xe8a83e, ground: [0.98, 0.55, 0.10], complete: 63 },
  { id: 'mistwood', name: 'Mistwood Canopy', banner: 'MISTWOOD CANOPY', x: -205, z: 80, color: 0x1f9e8a, ground: [0.04, 0.52, 0.34], complete: 46 },
  { id: 'saltglass', name: 'Saltglass Harbor', banner: 'SALTGLASS HARBOR', x: 205, z: 145, color: 0x2ec4b6, ground: [0.12, 0.62, 0.40], complete: 73 },
  { id: 'rustspire', name: 'Rustspire Canyon', banner: 'RUSTSPIRE CANYON', x: -215, z: -105, color: 0xc65a35, ground: [0.78, 0.30, 0.13], complete: 32 },
  { id: 'frostbell', name: 'Frostbell Summit', banner: 'FROSTBELL SUMMIT', x: 15, z: -235, color: 0xdff2ff, ground: [0.78, 0.88, 1.0], complete: 13 },
];
export const LOOM = { x: 0, z: -15, name: 'The Meridian Loom' };

function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function valueNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, z, oct = 4) {
  let sum = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { sum += amp * valueNoise(x * f, z * f); amp *= 0.5; f *= 2.03; }
  return sum;
}
const gauss = (x, z, cx, cz, r) => Math.exp(-(((x - cx) ** 2 + (z - cz) ** 2) / (r * r)));
const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

// The one true height of the isle, in metres. Sea level is y = 0.
export function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = 14 * smooth(360, 150, r);                                   // island shelf
  h += 58 * gauss(x, z, 15, -245, 120);                               // Frostbell massif
  h += 30 * gauss(x, z, -225, -115, 105);                             // Rustspire walls
  h += 20 * gauss(x, z, -215, 75, 110);                               // Mistwood rise
  h += 13 * gauss(x, z, -35, 225, 125);                               // Emberwheat terraces
  h += 17 * gauss(x, z, LOOM.x, LOOM.z, 85);                          // Loom hill
  h += 7 * gauss(x, z, 215, 150, 95);                                 // harbor shoulder
  h += (fbm(x * 0.012 + 7, z * 0.012 + 3) - 0.5) * 13 * smooth(350, 120, r);
  h += (fbm(x * 0.05, z * 0.05) - 0.5) * 2.4;
  // Canyon carve through Rustspire, running north-east.
  const canyonLine = Math.abs((z + 105) - 0.55 * (x + 215));
  h -= 17 * Math.exp(-(canyonLine * canyonLine) / 900) * gauss(x, z, -215, -105, 150);
  // Terrace steps on the Emberwheat slopes.
  const tw = gauss(x, z, -35, 225, 130);
  if (tw > 0.25) h = h * (1 - tw * 0.55) + Math.round(h / 2.6) * 2.6 * tw * 0.55;
  // Flatten the harbor town and its dock apron.
  const hw = gauss(x, z, 212, 152, 62);
  h = h * (1 - hw * 0.82) + 3.4 * hw * 0.82;
  // Loom plaza.
  const lw = gauss(x, z, LOOM.x, LOOM.z, 34);
  h = h * (1 - lw * 0.7) + 19 * lw * 0.7;
  // Beach falloff into the sea.
  h -= 16 * smooth(300, 385, r);
  return h;
}
export function districtAt(x, z) {
  let best = DISTRICTS[0], bd = 1e9;
  for (const d of DISTRICTS) { const dd = (x - d.x) ** 2 + (z - d.z) ** 2; if (dd < bd) { bd = dd; best = d; } }
  return best;
}

function canvasTexture(size, painter, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  painter(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export const textures = {
  groundDetail: () => canvasTexture(256, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 5200; i++) {
      const v = 205 + Math.floor(hash2(i, 3) * 50);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(hash2(i, 1) * s, hash2(i, 2) * s, 2.4, 2.4);
    }
    for (let i = 0; i < 260; i++) { // grass flecks
      g.strokeStyle = 'rgba(120,120,120,.55)'; g.beginPath();
      const x = hash2(i, 9) * s, y = hash2(i, 8) * s;
      g.moveTo(x, y); g.lineTo(x + 2, y - 6); g.stroke();
    }
  }, 90),
  gliderCloth: () => canvasTexture(256, (g, s) => {
    const grad = g.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#c93b2e'); grad.addColorStop(0.55, '#e8642c'); grad.addColorStop(1, '#f2a33c');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(90,20,10,.5)'; g.lineWidth = 3;
    for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo((s / 6) * i, 0); g.lineTo((s / 6) * i, s); g.stroke(); }
    g.strokeStyle = '#ffe3a3'; g.lineWidth = 6;
    g.beginPath(); g.arc(s / 2, s / 2, 44, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffe3a3';
    g.beginPath(); g.moveTo(s / 2, s / 2 - 34); g.lineTo(s / 2 + 12, s / 2); g.lineTo(s / 2, s / 2 + 34); g.lineTo(s / 2 - 12, s / 2); g.closePath(); g.fill();
  }),
  roofTiles: () => canvasTexture(128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const v = 190 + Math.floor(hash2(x * 9, y * 7) * 60);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath(); g.arc(x * 16 + 8, y * 16 + 14, 8, Math.PI, 0); g.fill();
    }
  }, 2),
  woodPlanks: () => canvasTexture(128, (g, s) => {
    g.fillStyle = '#b98a5a'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = `rgba(90,55,25,${0.25 + hash2(i, 4) * 0.3})`;
      g.fillRect(0, (s / 6) * i, s, 3);
      for (let j = 0; j < 22; j++) g.fillRect(hash2(i * 31 + j, 5) * s, (s / 6) * i + hash2(j, i) * 18, 14, 1.6);
    }
  }, 2),
  stoneBlocks: () => canvasTexture(128, (g, s) => {
    g.fillStyle = '#9aa0a4'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) {
      const v = 140 + Math.floor(hash2(x * 13, y * 17) * 55);
      g.fillStyle = `rgb(${v},${v + 4},${v + 8})`;
      g.fillRect(x * 44 + (y % 2) * 20 - 10, y * 32 + 2, 40, 28);
    }
  }, 2),
  cloudPuff: () => canvasTexture(128, (g, s) => {
    g.clearRect(0, 0, s, s);
    for (let i = 0; i < 26; i++) {
      const x = s / 2 + (hash2(i, 21) - 0.5) * s * 0.62, y = s / 2 + (hash2(i, 22) - 0.5) * s * 0.3;
      const r = 13 + hash2(i, 23) * 24;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  }),
};

export function buildTerrain() {
  const SIZE = 860, SEG = 180;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = groundHeight(x, z);
    pos.setY(i, h);
    // Blend district ground colours by distance weight.
    let wr = 0, wg = 0, wb = 0, ws = 0;
    for (const d of DISTRICTS) {
      const w = Math.exp(-(((x - d.x) ** 2 + (z - d.z) ** 2) / (138 * 138)));
      wr += d.ground[0] * w; wg += d.ground[1] * w; wb += d.ground[2] * w; ws += w;
    }
    c.setRGB(wr / ws, wg / ws, wb / ws, THREE.SRGBColorSpace);
    const n = fbm(x * 0.03 + 40, z * 0.03);
    c.offsetHSL(0, 0, (n - 0.5) * 0.09);
    if (h < 1.6) c.lerp(tmp.setRGB(0.94, 0.86, 0.64, THREE.SRGBColorSpace), smooth(1.6, -1, h)); // sand
    if (h < -2) c.lerp(tmp.setRGB(0.35, 0.62, 0.58, THREE.SRGBColorSpace), smooth(-2, -9, h));    // seabed
    const slope = Math.abs(groundHeight(x + 3, z) - h) + Math.abs(groundHeight(x, z + 3) - h);
    if (slope > 2.6) c.lerp(tmp.setRGB(0.52, 0.44, 0.42, THREE.SRGBColorSpace), Math.min(0.75, (slope - 2.6) * 0.22)); // rock
    if (h > 34) c.lerp(tmp.setRGB(0.96, 0.98, 1.0, THREE.SRGBColorSpace), smooth(34, 48, h));     // snowline
    // Worn path ring linking the districts.
    const ring = Math.abs(Math.hypot(x, z - 10) - 215);
    if (ring < 5 && h > 1.6) c.lerp(tmp.setRGB(0.82, 0.70, 0.50, THREE.SRGBColorSpace), 0.55 * (1 - ring / 5));
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: textures.groundDetail(), roughness: 0.94, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'ring-isle-terrain';
  return mesh;
}

export function buildSea() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uDeep: { value: new THREE.Color(0x0a5e73) }, uShallow: { value: new THREE.Color(0x2ec4b6) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vW; uniform float uTime; uniform vec3 uSun; uniform vec3 uDeep; uniform vec3 uShallow;
      float wave(vec2 p){ return sin(p.x*0.21+p.y*0.13+uTime*1.2)*0.45 + sin(p.y*0.34-p.x*0.09-uTime*0.9)*0.3 + sin((p.x-p.y)*0.07+uTime*0.55)*0.55; }
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(V.y, 0.0), 2.0);
        float w = wave(vW.xz);
        vec3 col = mix(uDeep, uShallow, 0.3 + 0.15*w + fres*0.4);
        vec3 N = normalize(vec3(w*0.14, 1.0, wave(vW.zx+31.0)*0.14));
        float spec = pow(max(dot(reflect(-normalize(uSun), N), V), 0.0), 90.0);
        col += spec * vec3(1.0, 0.82, 0.55) * 0.9;
        float foam = smoothstep(0.96, 1.0, sin(length(vW.xz)*1.7 - uTime*1.6 + w*3.0)) * smoothstep(390.0, 300.0, length(vW.xz));
        col = mix(col, vec3(0.95,0.99,0.98), foam*0.16);
        gl_FragColor = vec4(col, 0.9);
      }`,
  });
  const sea = new THREE.Mesh(new THREE.CircleGeometry(900, 64), mat);
  sea.rotation.x = -Math.PI / 2; sea.position.y = 0.05;
  sea.name = 'sunken-sea';
  return sea;
}

// Sky, sun, hemisphere fill, fog, stars, aurora, clouds, birds, weather points.
export class Atmosphere {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.sky = new Sky(); this.sky.scale.setScalar(4000);
    this.sky.material.uniforms.turbidity.value = 6;
    this.sky.material.uniforms.rayleigh.value = 1.6;
    scene.add(this.sky);
    this.sun = new THREE.DirectionalLight(0xffe3b3, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 420 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.6;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfe3ff, 0x8a6b45, 0.55);
    scene.add(this.hemi);
    scene.fog = new THREE.Fog(0xcfe4ee, 260, 980);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    // Stars
    const starGeo = new THREE.BufferGeometry();
    const sp = [];
    for (let i = 0; i < 900; i++) {
      const a = hash2(i, 31) * Math.PI * 2, e = Math.asin(hash2(i, 32) * 0.96 + 0.03), R = 1500;
      sp.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdff2ff, size: 2.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
    scene.add(this.stars);
    // Aurora ribbons over Frostbell (custom shader, additive).
    this.aurora = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, 420, 96, 1),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
        vertexShader: `varying vec2 vUv; uniform float uTime;
          void main(){ vUv = uv; vec3 p = position; p.z += sin(uv.x*14.0 + uTime*0.35)*60.0; p.y += sin(uv.x*7.0 - uTime*0.22)*36.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uOn;
          void main(){ float band = sin(vUv.x*46.0 + sin(vUv.x*9.0+uTime*0.4)*2.4)*0.5+0.5;
            float a = pow(1.0-vUv.y, 1.35) * smoothstep(0.0,0.22,vUv.y) * (0.5+0.85*band) * uOn * 1.9;
            vec3 col = mix(vec3(0.15,1.0,0.55), vec3(0.55,0.3,1.0), vUv.y + band*0.25);
            gl_FragColor = vec4(col*a, a); }`,
      }));
    this.aurora.position.set(0, 330, -920); this.aurora.rotation.x = 0.18;
    scene.add(this.aurora);
    // Clouds: soft billboards drifting.
    this.clouds = new THREE.Group();
    const cloudMat = new THREE.SpriteMaterial({ map: textures.cloudPuff(), transparent: true, opacity: 0.85, depthWrite: false, fog: false });
    for (let i = 0; i < 42; i++) {
      const s = new THREE.Sprite(cloudMat);
      const a = hash2(i, 41) * Math.PI * 2, r = 260 + hash2(i, 42) * 620;
      s.position.set(Math.cos(a) * r, 150 + hash2(i, 43) * 110, Math.sin(a) * r);
      const w = 190 + hash2(i, 44) * 260; s.scale.set(w, w * 0.34, 1);
      this.clouds.add(s);
    }
    scene.add(this.clouds);
    // Birds: two-triangle flappers circling the Loom.
    this.birds = new THREE.Group();
    const birdMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.8, side: THREE.DoubleSide });
    for (let i = 0; i < 14; i++) {
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.7, 4), birdMat);
      b.rotation.x = Math.PI / 2; b.userData.phase = i * 0.7;
      this.birds.add(b);
    }
    scene.add(this.birds);
    // Weather particles around the hero (snow / dust / mist / rain by district).
    const N = 1400, pp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pp[i * 3] = (hash2(i, 51) - 0.5) * 90; pp[i * 3 + 1] = hash2(i, 52) * 46; pp[i * 3 + 2] = (hash2(i, 53) - 0.5) * 90; }
    const pgeo = new THREE.BufferGeometry();
    pgeo.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    this.weather = new THREE.Points(pgeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.32, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(this.weather);
    this.hour = 17.7;
  }
  // hour 0..24. Returns {label, sunDir} and relights the whole scene.
  setTime(hour, focus, refreshEnv = false) {
    this.hour = hour;
    const t = (hour - 6) / 12;                       // 6h sunrise, 18h sunset
    const elev = Math.sin(t * Math.PI) * 62 - 4;     // degrees
    const azim = 90 + t * 180;
    const phi = THREE.MathUtils.degToRad(90 - elev);
    const theta = THREE.MathUtils.degToRad(azim);
    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    this.sky.material.uniforms.sunPosition.value.copy(sunDir);
    const day = THREE.MathUtils.clamp(Math.sin(t * Math.PI) * 1.6, 0, 1);
    const dusk = Math.exp(-Math.pow((elev - 4) / 9, 2));
    this.sun.position.copy(focus).addScaledVector(sunDir, 240);
    this.sun.target.position.copy(focus);
    this.sun.intensity = 0.75 + day * 2.6;
    this.sun.color.setHSL(0.1 - dusk * 0.045, 0.6 + dusk * 0.35, 0.72 - dusk * 0.08);
    // Twilight floor: dusk and aurora night stay readable, never a black
    // silhouette stage (the v2 summit lesson).
    this.hemi.intensity = 0.62 + day * 0.3;
    this.hemi.color.setHSL(0.58, 0.5, 0.25 + day * 0.5);
    const fogDay = new THREE.Color(0xcfe4ee), fogDusk = new THREE.Color(0xf2b98a), fogNight = new THREE.Color(0x14263e);
    this.scene.fog.color.copy(fogNight).lerp(fogDay, day).lerp(fogDusk, dusk * 0.65);
    this.scene.fog.near = 320 + day * 120; this.scene.fog.far = 1050 + day * 350;
    this.stars.material.opacity = THREE.MathUtils.clamp(1 - day * 2.4, 0, 0.95);
    this.aurora.material.uniforms.uOn.value = THREE.MathUtils.clamp(1 - day * 2.6, 0, 1) * 0.95;
    this.sky.material.uniforms.rayleigh.value = 0.7 + dusk * 2.4;
    if (refreshEnv) {
      const envScene = new THREE.Scene();
      const skyClone = new Sky(); skyClone.scale.setScalar(900);
      skyClone.material.uniforms.sunPosition.value.copy(sunDir);
      skyClone.material.uniforms.turbidity.value = 6;
      skyClone.material.uniforms.rayleigh.value = this.sky.material.uniforms.rayleigh.value;
      envScene.add(skyClone);
      const rt = this.pmrem.fromScene(envScene, 0.04);
      if (this.scene.environment) this.scene.environment.dispose?.();
      this.scene.environment = rt.texture;
      this.scene.environmentIntensity = 0.3 + day * 0.4;
    }
    return { sunDir, day, dusk };
  }
  update(dt, t, focus, weatherKind) {
    this.clouds.rotation.y += dt * 0.0022;
    this.aurora.material.uniforms.uTime.value = t;
    this.birds.children.forEach((b, i) => {
      const a = t * 0.05 + b.userData.phase, r = 95 + (i % 5) * 16;
      b.position.set(LOOM.x + Math.cos(a) * r, 78 + Math.sin(t * 0.7 + i) * 5, LOOM.z + Math.sin(a) * r);
      b.rotation.z = Math.sin(t * 9 + i * 2) * 0.55; b.rotation.y = -a;
    });
    const kinds = { snow: [0xffffff, 0.85, 0.4], dust: [0xe89a55, 0.75, 0.3], mist: [0xd8f2ea, 0.4, 0.9], rain: [0x9fd4e8, 0.7, 0.22], clear: [0xffffff, 0, 0.3] };
    const [col, op, size] = kinds[weatherKind] || kinds.clear;
    const m = this.weather.material;
    m.color.setHex(col); m.opacity += (op - m.opacity) * Math.min(1, dt * 2); m.size = size;
    this.weather.position.set(focus.x, focus.y - 4, focus.z);
    const p = this.weather.geometry.attributes.position;
    const fall = weatherKind === 'rain' ? 26 : weatherKind === 'dust' ? 1.5 : 4.5;
    const drift = weatherKind === 'dust' ? 13 : 1.6;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) - fall * dt, x = p.getX(i) + drift * dt;
      if (y < 0) y += 46; if (x > 45) x -= 90;
      p.setY(i, y); p.setX(i, x);
    }
    p.needsUpdate = true;
  }
}
