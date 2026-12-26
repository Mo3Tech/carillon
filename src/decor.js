// Habillage sans collision : tout est hors du passage, au plafond, au ras du sol ou contre un mur.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { boxGeometry } from './geometry.js';
import { sign } from './textures.js';
import { HAZE, NOISE, SUN, shaft, time } from './shading.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pipe = (points, r = 0.05, seg = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, 6);
const sag = (a, b, drop) => [0, 0.25, 0.5, 0.75, 1].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * drop, a[2] + (b[2] - a[2]) * t]);

// Saumure : miroir réel, ridé, mêlé à une teinte profonde selon l'angle.
const BRINE = {
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, sun: { value: SUN } },
  vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv=textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform float uTime; uniform vec3 sun; varying vec4 vUv; varying vec3 vW; ${NOISE} ${HAZE}
    float wave(vec2 p){ return cNoise(p*1.3+uTime*.22)*.6+cNoise(p*3.4-uTime*.31)*.3+cNoise(p*9.+uTime*.5)*.1; }
    void main(){ vec3 ray=vW-cameraPosition; float dist=length(ray); vec3 v=ray/dist; vec2 p=vW.xz; float e=.06; float h=wave(p); vec2 slope=vec2(wave(p+vec2(e,0.))-h,wave(p+vec2(0.,e))-h)/e;
      vec3 n=normalize(vec3(-slope.x*.09,1.,-slope.y*.09)); vec2 uv=vUv.xy/vUv.w+n.xz*vec2(.5,.8)*min(1.,6./dist+.25);
      vec3 mirror=texture2D(tDiffuse,uv).rgb; float fres=.12+.8*pow(1.-max(dot(-v,n),0.),3.);
      float shore=smoothstep(33.,29.,abs(p.x))*smoothstep(33.5,30.,abs(p.y+239.5)); float crust=smoothstep(.58,.68,cFbm(p*.22+5.))*.55;
      vec3 deep=mix(vec3(.05,.17,.19),vec3(.32,.38,.36),crust); vec3 c=mix(deep,mirror,clamp(fres,0.,1.)); c+=vec3(2.4,1.5,.8)*pow(max(dot(reflect(v,n),sun),0.),420.);
      gl_FragColor=vec4(applyHaze(c,ray),shore*mix(.93,.3,crust*(1.-fres)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

// Poussière en suspension, repliée autour de la caméra : sel au vent, lueurs froides ou braises selon la zone.
function motes(count) {
  const g = new THREE.BufferGeometry(); const seed = new Float32Array(count * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time, tint: { value: new THREE.Color(1, 0.7, 0.5) }, wind: { value: new THREE.Vector3(1.4, 0.05, 0.5) }, scale: { value: 600 } },
    vertexShader: 'attribute vec4 seed; uniform float uTime,scale; uniform vec3 wind; varying float a; void main(){ vec3 box=vec3(36.,10.,36.); vec3 p=seed.xyz*box+wind*uTime*(.5+seed.w)+vec3(sin(uTime*.7+seed.w*40.),sin(uTime*.5+seed.x*50.),cos(uTime*.6+seed.y*40.))*.35; p=mod(p-cameraPosition,box)-box*.5; vec4 q=viewMatrix*vec4(p+cameraPosition,1.); float d=-q.z; a=smoothstep(.4,2.,d)*(1.-smoothstep(11.,18.,length(p)))*(.35+.65*sin(uTime*(1.+seed.w*2.)+seed.x*30.)*.5+.3); gl_PointSize=(.018+seed.w*seed.w*.035)*scale/max(d,.1); gl_Position=projectionMatrix*q; }',
    fragmentShader: 'uniform vec3 tint; varying float a; void main(){ gl_FragColor=vec4(tint,a*smoothstep(.5,.0,length(gl_PointCoord-.5))); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}

// Voiles de sable qui filent au ras du sol.
function drifts(count) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(count * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = count;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: time, power: { value: 1 } },
    vertexShader: 'attribute vec4 seed; uniform float uTime; varying vec2 vP; varying float a,k; void main(){ vP=position.xy; k=seed.w*20.; vec3 box=vec3(70.,1.,70.); vec3 p=seed.xyz*box+vec3(5.+seed.w*3.,0.,1.8)*uTime; p.xz=mod(p.xz-cameraPosition.xz,box.xz)-box.xz*.5; a=(1.-smoothstep(22.,34.,length(p.xz)))*smoothstep(4.,11.,length(p.xz)); vec4 q=viewMatrix*vec4(p.x+cameraPosition.x,.55,p.z+cameraPosition.z,1.); q.xy+=position.xy*vec2(5.,.62); gl_Position=projectionMatrix*q; }',
    fragmentShader: `uniform float uTime,power; varying vec2 vP; varying float a,k; ${NOISE} void main(){ float f=(1.-vP.x*vP.x)*(1.-vP.y*vP.y); float n=smoothstep(.35,.8,cFbm(vec2(vP.x*2.2-uTime*.7+k,vP.y*1.6+k))); gl_FragColor=vec4(1.02,.74,.56,f*n*a*.34*power); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

// Halos : une tache lumineuse douce devant chaque lampe.
function halos(list) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((l) => l.p), 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(list.flatMap((l) => l.c), 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(list.map((l) => l.s), 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time, scale: { value: 600 } },
    vertexShader: 'attribute vec3 tint; attribute float size; uniform float uTime,scale; varying vec3 c; void main(){ c=tint*(.85+.15*sin(uTime*2.3+position.x*3.+position.z)); vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=size*scale/max(.4,-p.z); gl_Position=projectionMatrix*p; }',
    fragmentShader: 'varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c*pow(max(0.,1.-d),2.6),1.); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}

export function decorate({ scene, mats, batch, box, glow, zones, masts, pillars }) {
  const ghost = (x, y, s, w, h, d, m, r = 0.04) => box(x, y, s, w, h, d, m, { ghost: true, r }); const lamps = []; const lamp = (x, y, s, size, c = [1, 0.42, 0.1]) => lamps.push({ p: [x, y, -s], s: size, c });
  const AMBER = [0.9, 0.36, 0.09]; const CYAN = [0.07, 0.5, 0.55];

  // Murs de séparation : corniche, plinthe, tuyaux, appliques, bannières et enseigne.
  const names = ['Cour des antennes', 'Galerie 9', 'Bassin de saumure', 'Le Beffroi'];
  [60, 140, 204, 274].forEach((s, i) => {
    for (const side of [-1, 1]) {
      ghost(side * 23.7, 8.7, s, 41, 0.45, 2.1, 'metal'); ghost(side * 23.7, 0, s, 40.4, 0.55, 1.9, 'metal'); ghost(side * 23.7, 5.55, s, 41, 0.18, 1.76, 'orange');
      for (const f of [-1, 1]) {
        const face = s + f * 0.98; for (const [y, r] of [[7.6, 0.13], [7.25, 0.08]]) batch.add(r > 0.1 ? 'brass' : 'metal', pipe([[side * 4.5, y, -face], [side * 24, y, -face], [side * 43, y, -face]], r, 8));
        for (let x = 12; x < 40; x += 8) {
          if (s === 140 && f > 0 || s === 204 && f < 0) continue; // côté galerie : murs intérieurs séparés
          if ((x / 4) % 4 === 3) { const g = new THREE.PlaneGeometry(1.9, 5.4, 6, 18).translate(0, -2.7, 0); if (f > 0) g.rotateY(Math.PI); batch.add((x + i * 8) % 16 === 12 ? 'bannerOrange' : 'bannerTeal', g.translate(side * x, 6.9, -(s + f * 1.12))); ghost(side * x, 6.86, s + f * 1.1, 2.2, 0.1, 0.1, 'brass'); } else { ghost(side * x, 6.1, s + f * 0.95, 0.9, 0.22, 0.4, 'metal'); glow(side * x, 6.07, s + f * 0.98, 0.7, 0.05, 0.26, 'amberGlow'); lamp(side * x, 5.95, s + f * 1.2, 2.6, AMBER); }
        }
        ghost(side * 3.4, 0, s + f * 1.15, 1.15, 0.7, 0.5, 'metal'); lamp(side * 3.4, 3, s + f * 1.35, 2.2, CYAN);
      }
    }
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 1.24), sign(names[i])); plate.position.set(0, 7, -s + 0.82); scene.add(plate);
    const back = new THREE.Mesh(plate.geometry, plate.material); back.position.set(0, 7, -s - 0.82); back.rotation.y = Math.PI; scene.add(back);
  });

  // Cristaux de sel au pied des falaises, galets et éboulis.
  const M = new THREE.Matrix4(); const Q = new THREE.Quaternion(); const E = new THREE.Euler(); const P = new THREE.Vector3(); const S = new THREE.Vector3();
  const shard = new THREE.CylinderGeometry(0.16, 0.24, 0.72, 6).translate(0, 0.36, 0); const tip = new THREE.ConeGeometry(0.16, 0.28, 6).translate(0, 0.86, 0); const crystal = new THREE.BufferGeometry(); { const [a, b] = [shard.toNonIndexed(), tip.toNonIndexed()]; for (const k of ['position', 'normal']) crystal.setAttribute(k, new THREE.Float32BufferAttribute([...a.attributes[k].array, ...b.attributes[k].array], 3)); }
  const spots = []; for (const z of zones) if (z.w > 13) for (let s = z.from + 4; s < z.to - 3; s += rand(3.5, 9)) for (const side of [-1, 1]) if (Math.random() < 0.8) spots.push([side * (z.w + 0.25), s, side]);
  const gems = spots.flatMap(([x, s, side]) => { const big = rand(0.6, 1.7); return Array.from({ length: 7 }, (_, k) => [x + side * rand(-0.15, 0.6), s + rand(-1.1, 1.1) * big, side, big * (k ? rand(0.3, 0.9) : 1.5)]); });
  const gemMesh = new THREE.InstancedMesh(crystal, new THREE.MeshPhysicalMaterial({ color: 0xf3cdbf, roughness: 0.12, clearcoat: 1, emissive: 0xb4503c, emissiveIntensity: 0.22, flatShading: true }), gems.length);
  gems.forEach(([x, s, side, h], i) => gemMesh.setMatrixAt(i, M.compose(P.set(x, -0.1, -s), Q.setFromEuler(E.set(rand(-0.45, 0.45), rand(0, 6), side * rand(-0.05, 0.5))), S.set(0.55 + h * 0.5, h * 1.6, 0.55 + h * 0.5)))); gemMesh.castShadow = gemMesh.receiveShadow = true; scene.add(gemMesh);
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xb99c92, roughness: 0.95, flatShading: true }), 1500);
  for (let i = 0; i < 1500; i++) { let z; do z = zones[Math.floor(Math.random() * 5)]; while (z.w === 13 || (z.from === 204 && Math.random() < 0.6)); const edge = Math.random() < 0.55; const x = edge ? (Math.random() < 0.5 ? -1 : 1) * (z.w - Math.random() ** 2 * 6) : rand(-z.w, z.w); const k = edge ? rand(0.05, 0.2) : rand(0.02, 0.075); stones.setMatrixAt(i, M.compose(P.set(x, k * 0.25, -rand(z.from + 1.5, z.to - 1.5)), Q.setFromEuler(E.set(rand(0, 6), rand(0, 6), 0)), S.set(k * rand(1, 1.7), k * 0.7, k))); } stones.receiveShadow = true; scene.add(stones);

  // Cour : câbles tendus entre les mâts, fanions, paraboles orientables.
  const top = (m, k = 0.92) => [m.x, m.h * k + 1.4, m.z]; for (const [a, b] of [[0, 1], [0, 2], [1, 3], [2, 3], [4, 0], [4, 1]]) { const line = sag(top(masts[a]), top(masts[b]), 3); batch.add('metal', pipe(line, 0.035, 30)); const curve = new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(...p))); for (let t = 0.08; t < 0.94; t += 0.045) { const p = curve.getPoint(t); batch.add(Math.round(t * 100) % 2 ? 'bannerOrange' : 'bannerTeal', new THREE.PlaneGeometry(0.42, 0.75, 1, 3).translate(p.x, p.y - 0.38, p.z)); } }
  const dishes = masts.map((m, i) => {
    const g = new THREE.Group(); const bowl = new THREE.LatheGeometry([[0.05, 0], [0.8, 0.12], [1.5, 0.42], [2.1, 0.92], [2.14, 0.98]].map(([x, y]) => new THREE.Vector2(x, y)), 28); const tilt = new THREE.Group(); tilt.rotation.x = 1.05; tilt.position.y = 0.5; const parts = [new THREE.Mesh(bowl, mats.dish), new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.05, 6, 40).rotateX(Math.PI / 2).translate(0, 0.96, 0), mats.brass)];
    for (let k = 0; k < 3; k++) { const a = k * 2.094; parts.push(new THREE.Mesh(pipe([[Math.cos(a) * 1.9, 0.8, Math.sin(a) * 1.9], [Math.cos(a), 1.35, Math.sin(a)], [0, 1.75, 0]], 0.025, 6), mats.metal)); } parts.push(new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8).translate(0, 1.75, 0), mats.amberGlow)); for (const p of parts) { p.castShadow = true; tilt.add(p); }
    g.add(tilt, new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.7, 8), mats.metal)); g.position.set(m.x, m.h * 0.8 + 1.5, m.z); g.rotation.y = i * 1.3; scene.add(g); lamp(m.x, m.h + 1.6, -m.z, 3.4, AMBER); return g;
  });
  for (const [x, s] of [[-6.85, 94.15], [6.85, 94.15], [-6.85, 107.85], [6.85, 107.85]]) { ghost(x, 1.6, s, 0.16, 0.9, 0.16, 'metal'); glow(x, 2.52, s, 0.1, 0.14, 0.1); lamp(x, 2.52, s, 1.3, CYAN); }
  for (const [x, s, w, d] of [[-5, 94, 3.7, 0.1], [5, 94, 3.7, 0.1], [-5, 108, 3.7, 0.1], [5, 108, 3.7, 0.1]]) { ghost(x, 1.38, s, w, 0.24, d, 'hazard', 0.02); glow(x, 1.25, s, w, 0.03, d + 0.03); }

  // Galerie : dallage, poutres, gaines, câbles, faisceaux dans la poussière.
  batch.add('slab', new THREE.PlaneGeometry(26, 62.4, 1, 1).rotateX(-Math.PI / 2).translate(0, 0.012, -172)); { const g = batch.lists.slab[0]; const p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i) / 5, p.getZ(i) / 5); }
  for (let s = 142.5; s < 203; s += 7) { ghost(0, 5.55, s, 26.4, 0.5, 0.45, 'metal'); for (const x of [-12.7, 12.7]) { ghost(x, 0, s, 0.55, 5.7, 0.6, 'metal'); ghost(x, 5, s, 0.9, 0.5, 0.4, 'orange'); } }
  for (const [x, y, r, m] of [[-11.6, 5.2, 0.2, 'brass'], [-11.05, 5.35, 0.11, 'metal'], [-10.7, 5.3, 0.07, 'orange'], [11.5, 5.2, 0.24, 'teal'], [10.9, 5.35, 0.1, 'metal'], [3.6, 5.7, 0.09, 'metal'], [-3.6, 5.7, 0.13, 'brass']]) batch.add(m, pipe([[x, y, -141], [x, y, -172], [x, y, -203]], r, 4));
  for (let i = 0; i < 16; i++) { const s = 143 + i * 3.7; const x = rand(-9, 5); batch.add('metal', pipe(sag([x, 5.7, -s], [x + rand(2, 5), 5.7, -s - rand(0, 3)], rand(0.3, 1)), 0.028, 14)); }
  for (const x of [-12.95, 12.95]) { ghost(x, 1.25, 172, 0.14, 0.12, 62, 'orange', 0.02); ghost(x, 0, 172, 0.2, 0.36, 62, 'metal'); }
  const cone = new THREE.CylinderGeometry(0.7, 3.1, 5.9, 28, 1, true); const beamMat = shaft([0.35, 0.95, 1.05], 0.2); for (let s = 146; s < 204; s += 7) { const m = new THREE.Mesh(cone, beamMat); m.scale.x = 1.7; m.position.set(0, 3, -s); m.renderOrder = 3; scene.add(m); lamp(0, 5.75, s, 4.5, CYAN); ghost(0, 5.86, s, 5.5, 0.16, 0.8, 'metal'); glow(0, 5.83, s, 5, 0.05, 0.36); }
  for (const s of [148, 155, 167, 172, 177, 190, 197]) for (const x of [-6.5, 6.5]) { for (const y of [0, 5.2]) ghost(x, y, s, 1.32, 0.45, 1.32, 'orange'); ghost(x, 3.45, s, 1.2, 0.3, 1.2, 'metal'); lamp(x, 3.64, s, 1.7, AMBER); }

  // Bassin : miroir de saumure et version simple pour la qualité basse.
  const plane = new THREE.PlaneGeometry(66, 67); const mirror = new Reflector(plane, { shader: BRINE, textureWidth: 960, textureHeight: 540, multisample: 0, clipBias: 0.002 }); mirror.material.transparent = true; mirror.material.uniforms.uTime = time; mirror.material.uniforms.sun = { value: SUN };
  const still = new THREE.Mesh(plane, new THREE.MeshStandardMaterial({ color: 0x2f6064, roughness: 0.08, metalness: 0.7, transparent: true, opacity: 0.86 })); for (const m of [mirror, still]) { m.rotation.x = -Math.PI / 2; m.position.set(0, 0.045, -239.5); scene.add(m); } still.visible = false;
  for (const [x, s] of [[-4.85, 235.15], [4.85, 235.15], [-4.85, 244.85], [4.85, 244.85]]) { ghost(x, 1.2, s, 0.14, 1, 0.14, 'metal'); glow(x, 2.22, s, 0.1, 0.14, 0.1); lamp(x, 2.22, s, 1.3, CYAN); }

  // Beffroi : cercles de laiton incrustés, chaînes entre piliers, vasques et anneau de débris en suspension.
  for (const [r, w] of [[5.4, 0.16], [6, 0.06], [12.4, 0.24], [13, 0.07], [21.5, 0.2], [22.4, 0.5]]) batch.add('brass', new THREE.RingGeometry(r, r + w, 96).rotateX(-Math.PI / 2).translate(0, 0.024, -314));
  for (let i = 0; i < 24; i++) { const long = i % 3 === 0; const g = new THREE.PlaneGeometry(long ? 0.2 : 0.09, long ? 6 : 2.4).rotateX(-Math.PI / 2).translate(0, 0.024, long ? 9.2 : 7.7).rotateY(i * Math.PI / 12).translate(0, 0, -314); batch.add('brass', g); }
  pillars.forEach((p, i) => { const q = pillars[(i + 1) % 8]; for (const [y, d] of [[0.6, 2.6], [1.3, 1.7]]) batch.add('brass', pipe(sag([p.x, p.h - y, p.z], [q.x, q.h - y, q.z], d), 0.07, 26)); batch.add('brass', new THREE.CylinderGeometry(0.95, 0.45, 0.7, 16).translate(p.x, p.h + 0.35, p.z)); batch.add('amberGlow', new THREE.CylinderGeometry(0.78, 0.78, 0.06, 16).translate(p.x, p.h + 0.7, p.z)); lamp(p.x, p.h + 1.2, -p.z, 6, [1.1, 0.42, 0.1]); lamp(p.x, 2.23, -p.z, 3.4, [0.4, 0.15, 0.04]); });
  const debris = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 1), new THREE.MeshPhysicalMaterial({ color: 0xe6d8c8, roughness: 0.3, clearcoat: 0.6, flatShading: true }), 90); for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283 + rand(-0.05, 0.05); const r = rand(21, 27); const k = rand(0.15, 0.95); debris.setMatrixAt(i, M.compose(P.set(Math.cos(a) * r, rand(-1.4, 1.4), Math.sin(a) * r), Q.setFromEuler(E.set(rand(0, 6), rand(0, 6), 0)), S.set(k, k * rand(0.3, 1), k * rand(0.6, 1.6)))); } debris.position.set(0, 17, -314); debris.castShadow = true; scene.add(debris);

  const dust = motes(700); const sand = drifts(46); const lights = halos(lamps); sand.renderOrder = 2; lights.renderOrder = 4; scene.add(dust, sand, lights);
  const MOODS = { out: [[0.55, 0.36, 0.24], [1.5, 0.04, 0.5]], hall: [[0.16, 0.4, 0.44], [0.08, -0.05, 0.05]], tower: [[1.5, 0.5, 0.12], [0.3, 0.7, 0.15]] }; const tint = new THREE.Color();

  return {
    setQuality(q) { mirror.visible = q !== 'basse'; still.visible = q === 'basse'; sand.visible = q !== 'basse'; dust.geometry.setDrawRange(0, q === 'basse' ? 200 : 700); },
    setScale(px) { for (const m of [dust, lights]) m.material.uniforms.scale.value = px * 0.83; },
    // Animation purement visuelle, appelée une fois par image.
    update(dt, t, camera) {
      const s = -camera.position.z; const mood = MOODS[s > 141 && s < 203 ? 'hall' : s > 275 ? 'tower' : 'out']; dust.material.uniforms.tint.value.lerp(tint.setRGB(...mood[0]), Math.min(1, dt * 2)); dust.material.uniforms.wind.value.set(...mood[1]); sand.material.uniforms.power.value += ((mood === MOODS.hall ? 0 : 1) - sand.material.uniforms.power.value) * Math.min(1, dt * 4);
      dishes.forEach((d, i) => { d.rotation.y = i * 1.3 + Math.sin(t * 0.11 + i * 2) * 0.9; }); debris.rotation.y = t * 0.05; debris.position.y = 17 + Math.sin(t * 0.4) * 0.5;
    },
  };
}
