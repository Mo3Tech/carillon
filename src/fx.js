// Particules, éclats de porcelaine, traînées, impacts : tout est recyclé dans des réserves fixes.
import * as THREE from 'three';
import { NOISE } from './shading.js';

const PN = 1400; const SN = 220; const TN = 40; const DN = 90; const RN = 16; const BN = 140; const FN = 220; const CN = 48;
const rnd = (a) => (Math.random() - 0.5) * 2 * a;
const M = new THREE.Matrix4(); const Q = new THREE.Quaternion(); const V = new THREE.Vector3(); const S = new THREE.Vector3(); const UP = new THREE.Vector3(0, 1, 0); const FWD = new THREE.Vector3(0, 0, 1);

export class FX {
  constructor(scene) {
    this.scene = scene;
    // Particules lumineuses
    this.p = Array.from({ length: PN }, () => ({ life: 0 })); this.pi = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(PN * 3), 3); this.col = new THREE.BufferAttribute(new Float32Array(PN * 4), 4); this.size = new THREE.BufferAttribute(new Float32Array(PN), 1);
    g.setAttribute('position', this.pos); g.setAttribute('color', this.col); g.setAttribute('size', this.size);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { scale: { value: 600 } },
      vertexShader: 'uniform float scale; attribute vec4 color; attribute float size; varying vec4 c; void main(){ c=color; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=size*scale/max(.1,-p.z); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,.05,d)); }',
    }));
    this.points.frustumCulled = false; scene.add(this.points);
    // Fumée et poussière : volumes doux, non lumineux
    this.f = Array.from({ length: FN }, () => ({ life: 0 })); this.fi = 0; const sg = new THREE.BufferGeometry(); this.smokeAttr = { position: new THREE.BufferAttribute(new Float32Array(FN * 3), 3), color: new THREE.BufferAttribute(new Float32Array(FN * 4), 4), shape: new THREE.BufferAttribute(new Float32Array(FN * 2), 2) }; for (const [k, a] of Object.entries(this.smokeAttr)) sg.setAttribute(k, a);
    this.smokePoints = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { scale: { value: 600 } },
      vertexShader: 'uniform float scale; attribute vec4 color; attribute vec2 shape; varying vec4 c; varying float k; void main(){ c=color; k=shape.y; vec4 p=modelViewMatrix*vec4(position,1.); c.a*=smoothstep(.6,2.5,-p.z); gl_PointSize=shape.x*scale/max(.3,-p.z); gl_Position=projectionMatrix*p; }',
      fragmentShader: `varying vec4 c; varying float k; ${NOISE} void main(){ vec2 q=gl_PointCoord-.5; float s=sin(k),o=cos(k); q=mat2(o,-s,s,o)*q; float n=cFbm(q*5.+k*7.); float d=length(q); float a=smoothstep(.5,.12,d+(n-.5)*.34); gl_FragColor=vec4(c.rgb*(.72+n*.5-q.y*.0),c.a*a); }` })); this.smokePoints.frustumCulled = false; this.smokePoints.renderOrder = 2; scene.add(this.smokePoints);
    // Douilles éjectées
    this.casings = Array.from({ length: CN }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), s: 1, floor: 0 })); this.ci = 0; this.casingMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.009, 0.011, 0.05, 8), new THREE.MeshStandardMaterial({ color: 0xd09a45, roughness: 0.25, metalness: 0.9 }), CN); this.casingMesh.frustumCulled = false; scene.add(this.casingMesh);
    // Éclats
    this.shards = Array.from({ length: SN }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), s: 1 })); this.si = 0;
    this.shardMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.16).scale(1, 0.45, 1.15), new THREE.MeshPhysicalMaterial({ color: 0xf1e8dc, roughness: 0.2, clearcoat: 0.8, side: THREE.DoubleSide, flatShading: true }), SN);
    this.shardMesh.castShadow = true; this.shardMesh.frustumCulled = false; scene.add(this.shardMesh);
    // Traînées de tir
    const tg = new THREE.BoxGeometry(0.025, 0.025, 1).translate(0, 0, 0.5);
    this.tracers = Array.from({ length: TN }, () => { const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.life = 0; scene.add(m); return m; }); this.ti = 0;
    // Impacts
    this.decals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.07, 8), new THREE.MeshBasicMaterial({ color: 0x120d10, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), DN);
    this.decals.frustumCulled = false; this.di = 0; scene.add(this.decals);
    // Ondes
    this.rings = Array.from({ length: RN }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.life = 0; scene.add(m); return m; }); this.ri = 0;
    // Projectiles
    this.bolts = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), BN); this.bolts.frustumCulled = false; scene.add(this.bolts);
    for (const m of [this.shardMesh, this.decals, this.bolts, this.casingMesh]) { M.makeScale(0, 0, 0); for (let i = 0; i < m.count; i++) m.setMatrixAt(i, M); }
    // Couleurs créées d'emblée : les ajouter plus tard recompilerait le shader en plein combat.
    const tint = new THREE.Color(); for (let i = 0; i < SN; i++) this.shardMesh.setColorAt(i, tint.set(i % 5 === 0 ? 0x3a63a0 : i % 5 === 1 ? 0xd2a04a : 0xffffff)); for (let i = 0; i < BN; i++) this.bolts.setColorAt(i, tint.set(0xffffff));
    // Lumières brèves (nombre constant pour éviter la recompilation des shaders)
    this.lights = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xffffff, 0, 16, 1.8); scene.add(l); return l; }); this.li = 0;
  }

  spark(x, y, z, vx, vy, vz, c, size, life, grav = 0, drag = 1) {
    Object.assign(this.p[this.pi], { x, y, z, vx, vy, vz, r: c[0], g: c[1], b: c[2], size, life, max: life, grav, drag });
    this.pi = (this.pi + 1) % PN;
  }

  setScale(px) { this.points.material.uniforms.scale.value = this.smokePoints.material.uniforms.scale.value = px * 0.83; }

  smoke(x, y, z, vx, vy, vz, c, size, life, alpha = 0.4) { Object.assign(this.f[this.fi], { x, y, z, vx, vy, vz, r: c[0], g: c[1], b: c[2], size, life, max: life, alpha, spin: Math.random() * 6 }); this.fi = (this.fi + 1) % FN; }

  // Poussière de sel soulevée au sol.
  dust(p, n, speed = 1.2, size = 0.7) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; const k = speed * (0.4 + Math.random()); this.smoke(p.x + Math.cos(a) * 0.2, p.y + 0.1, p.z + Math.sin(a) * 0.2, Math.cos(a) * k, 0.25 + Math.random() * 0.4, Math.sin(a) * k, [0.8, 0.6, 0.5], size * (0.6 + Math.random() * 0.7), 0.7 + Math.random() * 0.6, 0.26); } }

  casing(p, v, big = 1) { const s = this.casings[this.ci]; this.ci = (this.ci + 1) % CN; s.p.copy(p); s.v.copy(v); s.life = 4; s.s = big; s.floor = p.y - 1.5; s.r.set(Math.random() * 6, Math.random() * 6, 0); }

  burst(p, n, c, { speed = 5, size = 0.12, life = 0.5, grav = 8, dir = null } = {}) {
    for (let i = 0; i < n; i++) {
      const k = speed * (0.3 + Math.random());
      this.spark(p.x, p.y, p.z, rnd(k) + (dir ? dir.x * k : 0), rnd(k) + (dir ? dir.y * k : 0), rnd(k) + (dir ? dir.z * k : 0), c, size * (0.5 + Math.random()), life * (0.5 + Math.random() * 0.7), grav, 2);
    }
  }

  shatter(p, n, spread = 0.5, speed = 6) {
    for (let i = 0; i < n; i++) {
      const s = this.shards[this.si]; this.si = (this.si + 1) % SN;
      s.p.set(p.x + rnd(spread), p.y + rnd(spread), p.z + rnd(spread)); s.v.set(rnd(speed), Math.random() * speed, rnd(speed)); s.life = 3 + Math.random() * 3; s.s = 0.4 + Math.random() * 1.5;
    }
  }

  tracer(a, b, color, w = 1, life = 0.07) {
    const m = this.tracers[this.ti]; this.ti = (this.ti + 1) % TN;
    m.position.copy(a); m.lookAt(b); m.scale.set(w, w, a.distanceTo(b)); m.material.color.setRGB(...color); m.life = m.max = life; m.visible = true;
  }

  decal(p, n) {
    V.set(n.nx, n.ny, n.nz); Q.setFromUnitVectors(FWD, V); S.setScalar(0.7 + Math.random() * 0.7);
    this.decals.setMatrixAt(this.di, M.compose(V.multiplyScalar(0.012).add(p), Q, S)); this.di = (this.di + 1) % DN; this.decals.instanceMatrix.needsUpdate = true;
  }

  ring(p, radius, color, life = 0.5) {
    const m = this.rings[this.ri]; this.ri = (this.ri + 1) % RN;
    m.position.copy(p); m.material.color.setRGB(...color); m.radius = radius; m.life = m.max = life; m.visible = true; m.scale.setScalar(0.01);
  }

  flash(p, color, power = 40) { const l = this.lights[this.li]; this.li = (this.li + 1) % 3; l.position.copy(p); l.color.setRGB(...color); l.intensity = power; }

  explosion(p, color) {
    this.burst(p, 70, color, { speed: 9, size: 0.22, life: 0.6, grav: 5 }); this.burst(p, 26, [2.6, 2.1, 1.5], { speed: 15, size: 0.09, life: 0.35, grav: 14 });
    for (let i = 0; i < 13; i++) this.smoke(p.x + rnd(0.5), p.y + rnd(0.3), p.z + rnd(0.5), rnd(2.6), 0.6 + Math.random() * 1.6, rnd(2.6), i % 3 ? [0.34, 0.25, 0.27] : [0.62, 0.42, 0.34], 1.5 + Math.random() * 1.6, 1.1 + Math.random() * 0.9, 0.5);
    this.ring(p, 6, color, 0.4); this.flash(p, color, 160);
  }

  setBolts(list) {
    for (let i = 0; i < BN; i++) {
      const b = list[i];
      if (b) { V.copy(b.vel).normalize(); Q.setFromUnitVectors(FWD, V); this.bolts.setMatrixAt(i, M.compose(b.pos, Q, S.set(b.r, b.r, b.r * b.long))); this.bolts.setColorAt(i, b.color); } else { M.makeScale(0, 0, 0); this.bolts.setMatrixAt(i, M); }
    }
    this.bolts.instanceMatrix.needsUpdate = true; if (this.bolts.instanceColor) this.bolts.instanceColor.needsUpdate = true;
  }

  update(dt) {
    for (let i = 0; i < PN; i++) {
      const p = this.p[i];
      if (p.life <= 0) { this.size.array[i] = 0; continue; }
      p.life -= dt; const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03 && p.vy < 0) { p.y = 0.03; p.vy *= -0.4; }
      this.pos.setXYZ(i, p.x, p.y, p.z); this.col.setXYZW(i, p.r, p.g, p.b, Math.max(0, p.life / p.max)); this.size.array[i] = Math.max(0, p.life) > 0 ? p.size : 0;
    }
    this.pos.needsUpdate = this.col.needsUpdate = this.size.needsUpdate = true;
    const A = this.smokeAttr; this.f.forEach((p, i) => {
      if (p.life <= 0) { A.shape.array[i * 2] = 0; return; } p.life -= dt; const k = Math.max(0, 1 - 2.2 * dt); p.vx *= k; p.vz *= k; p.vy *= Math.max(0, 1 - dt); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const t = Math.max(0, p.life / p.max);
      A.position.setXYZ(i, p.x, p.y, p.z); A.color.setXYZW(i, p.r, p.g, p.b, p.alpha * t * Math.min(1, (1 - t) * 8)); A.shape.setXY(i, p.size * (1.6 - t), p.spin + (1 - t) * 0.6);
    }); for (const a of Object.values(A)) a.needsUpdate = true;
    this.casings.forEach((s, i) => { if (s.life <= 0) return; s.life -= dt; s.v.y -= 14 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < s.floor) { s.p.y = s.floor; s.v.y *= -0.4; s.v.x *= 0.5; s.v.z *= 0.5; } else { s.r.x += dt * 22; s.r.z += dt * 13; } this.casingMesh.setMatrixAt(i, M.compose(s.p, Q.setFromEuler(s.r), S.setScalar(s.life > 0 ? s.s * Math.min(1, s.life * 2) : 0))); this.casingMesh.instanceMatrix.needsUpdate = true; });
    this.shards.forEach((s, i) => {
      if (s.life <= 0) return;
      s.life -= dt; s.v.y -= 16 * dt; s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.06) { s.p.y = 0.06; s.v.y *= -0.35; s.v.x *= 0.6; s.v.z *= 0.6; } else { s.r.x += dt * 7; s.r.y += dt * 5; }
      this.shardMesh.setMatrixAt(i, M.compose(s.p, Q.setFromEuler(s.r), S.setScalar(s.life > 0 ? s.s * Math.min(1, s.life) : 0))); this.shardMesh.instanceMatrix.needsUpdate = true;
    });
    for (const m of this.tracers) if (m.life > 0) { m.life -= dt; m.material.opacity = Math.max(0, m.life / m.max); m.visible = m.life > 0; }
    for (const m of this.rings) if (m.life > 0) { m.life -= dt; const k = 1 - Math.max(0, m.life / m.max); m.scale.setScalar(m.radius * k + 0.01); m.material.opacity = 1 - k; m.visible = m.life > 0; }
    for (const l of this.lights) l.intensity *= Math.exp(-dt * 14);
  }
}
