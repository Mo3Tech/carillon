// Ciel, planète annelée, mesas stratifiées, monuments de la colonie et cloche géante fendue.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, SUN, distant, strata, time } from './shading.js';
import { glaze } from './porcelain.js';

export function sky() {
  return new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { time, sun: { value: SUN } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`varying vec3 d; uniform float time; uniform vec3 sun; ${NOISE}
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float a=dot(v,sun); float toward=.5+.5*dot(normalize(v.xz+1e-5),normalize(sun.xz));
        // Dégradé : horizon doré côté soleil, mauve à l'opposé, zénith bleu nuit.
        vec3 low=mix(vec3(.42,.24,.36),vec3(1.02,.52,.3),toward*toward); vec3 c=mix(low,vec3(.36,.19,.36),smoothstep(0.,.26,y)); c=mix(c,vec3(.028,.055,.13),smoothstep(.16,.72,y));
        c+=vec3(1.,.5,.24)*(pow(max(a,0.),9.)*.38+pow(max(a,0.),90.)*.7);
        // Étoiles et bande galactique
        vec2 g=v.xz/(y+.3); float night=smoothstep(.3,.75,y); vec2 cell=floor(g*210.); float star=cHash(cell); float spot=1.-smoothstep(.1,.5,length(fract(g*210.)-.5)); c+=step(.9972,star)*spot*night*(.7+.3*sin(time*2.+star*900.))*vec3(1.3,1.35,1.5);
        float band=exp(-pow(dot(v,normalize(vec3(.55,.35,.75)))*3.4,2.)); c+=band*night*(vec3(.16,.12,.26)+vec3(.35,.24,.3)*pow(cFbm(g*3.2),2.2)*1.6);
        // Planète et anneaux, éclairés par le soleil
        vec3 m=normalize(vec3(.6,.42,-.6)); vec3 u=normalize(cross(vec3(.35,1.,.1),m)); vec3 w=cross(m,u); float R=.125; vec2 p=vec2(dot(v,u),dot(v,w))/R; float front=step(0.,dot(v,m)); float r=length(p);
        vec2 e=vec2(p.x,p.y*3.6); float er=length(e); float ring=smoothstep(1.35,1.42,er)*(1.-smoothstep(2.2,2.32,er))*(.45+.55*cNoise(vec2(er*17.,2.)))*front; float disc=(1.-smoothstep(.985,1.,r))*front;
        vec3 n=vec3(p,sqrt(max(0.,1.-r*r))); vec3 sunLocal=normalize(vec3(dot(sun,u),dot(sun,w),.32)); float lit=smoothstep(-.12,.75,dot(n,sunLocal));
        vec3 body=mix(vec3(.5,.36,.4),vec3(.95,.78,.68),cFbm(vec2(p.x*1.4+p.y*.6,p.y*7.+cNoise(p*3.)*1.2)))*(lit*1.05+.05);
        c=mix(c,vec3(.95,.72,.6)*.8,ring*.6*step(p.y,0.)*(1.-disc)+ring*.6*step(0.,p.y)*(1.-disc)); c=mix(c,body+c*.22,disc); c=mix(c,vec3(.98,.78,.66)*.85,ring*.75*step(p.y,0.)*disc);
        // Nuages : deux couches étirées, ourlées de lumière
        vec2 q=v.xz/(y+.13); float k=cFbm(q*vec2(.8,2.3)+time*.004); float edge=cFbm(q*vec2(.8,2.3)+time*.004+sun.xz*.16); float cloud=smoothstep(.46,.74,k)*smoothstep(.015,.14,y)*(1.-smoothstep(.45,.85,y));
        vec3 shade=mix(vec3(.34,.19,.33),vec3(1.25,.68,.42),clamp((k-edge)*5.+.35+pow(max(a,0.),4.)*.6,0.,1.)); c=mix(c,shade,cloud*.78);
        c=mix(c,vec3(3.4,2.5,1.7),smoothstep(.9966,.9972,a)*(1.-cloud*.55));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

// Tirage reproductible : la composition du paysage est la même à chaque partie.
let seed = 4242; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const span = (a, b) => a + rnd() * (b - a);
const CENTER = -180; // z du milieu du parcours

// Les mesas restent basses devant le soleil et la cloche géante, pour ne masquer ni l'un ni l'autre.
function mesa(i, count) {
  const far = i % 3 === 0; const a = (i + rnd() * 0.7) / count * Math.PI * 2; const r = (far ? 450 : 290) + rnd() * 110; const low = Math.abs(a - 4.2) < 0.8; const h = low ? span(22, 40) : (far ? 80 : 40) + rnd() * (far ? 100 : 60); const w = span(26, 62);
  // Profil : talus d'éboulis, parois à gradins, sommet plat.
  const pts = [[1.75, 0], [1.45, 0.1], [1.22, 0.22]]; let k = 1.1; for (let y = 0.26; y < 0.98; y += 0.12) { pts.push([k, y], [k - 0.02, y + 0.09]); k -= span(0.03, 0.12); } pts.push([k, 0.985], [k * 0.6, 1], [0.01, 1.01]);
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x * w, y * h)), 30); const p = g.attributes.position;
  for (let v = 0; v < p.count; v++) { const t = Math.atan2(p.getZ(v), p.getX(v)); const q = 1 + Math.sin(t * 2 + i) * 0.2 + Math.sin(t * 5 + i * 2) * 0.09 + Math.sin(t * 11 + i * 3) * 0.045 + Math.abs(Math.sin(t * 7 + i)) * 0.07; p.setX(v, p.getX(v) * q * 1.35); p.setZ(v, p.getZ(v) * q); }
  g.computeVertexNormals(); return g.rotateY(i * 1.7).translate(Math.cos(a) * r, -6, CENTER + Math.sin(a) * r);
}

const LIP = [[0.01, 60], [9, 59], [15, 54], [18, 40], [21, 22], [27, 8], [34, 0], [31, 0], [24, 9], [18, 24], [14, 42]].map(([x, y]) => new THREE.Vector2(x, y));
const profile = new THREE.SplineCurve(LIP).getPoints(60);
const jag = (y) => Math.sin(y * 0.45) * 0.07 + Math.sin(y * 1.1 + 2) * 0.04 + Math.sin(y * 2.7) * 0.02;

// Coque fendue : les deux bords de la fente suivent la même ligne brisée.
function crackedShell(gap) {
  const g = new THREE.LatheGeometry(profile, 96, gap / 2, Math.PI * 2 - gap); const p = g.attributes.position; const row = profile.length;
  for (let v = 0; v < p.count; v++) { const column = Math.floor(v / row); const near = Math.max(0, 1 - Math.min(column, 96 - column) / 5); if (!near) continue; const y = p.getY(v); const a = jag(y) * near + (column < 48 ? -1 : 1) * near * gap * 0.38 * THREE.MathUtils.smoothstep(y, 26, 56); const [x, z] = [p.getX(v), p.getZ(v)]; p.setXYZ(v, x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)); }
  g.computeVertexNormals(); return g;
}

// Fumées d'usine : panneaux verticaux tournés vers la caméra.
const smoke = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: time },
  vertexShader: 'varying vec2 vUv; varying float k; void main(){ vUv=uv; vec3 base=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz; k=base.x; vec2 dir=normalize(base.xz-cameraPosition.xz); vec3 p=base+vec3(-dir.y,0.,dir.x)*(position.x*(.18+uv.y*1.1)+uv.y*uv.y*46.)+vec3(0.,position.y,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
  fragmentShader: `uniform float uTime; varying vec2 vUv; varying float k; ${NOISE} void main(){ float x=(vUv.x-.5)*2.; float n=cFbm(vec2(x*1.6+k,vUv.y*5.-uTime*.05+k)); float a=(1.-smoothstep(.25,.95,abs(x)+(n-.5)*.9))*smoothstep(0.,.03,vUv.y)*pow(clamp(1.-vUv.y,0.,1.),1.3); gl_FragColor=vec4(mix(vec3(.24,.15,.24),vec3(.95,.58,.42),n*.6+vUv.y*.35),a*.6);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });

// Tempête de sel à l'horizon : rideau mouvant, parcouru d'éclairs lointains.
const storm = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: time },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform float uTime; varying vec2 vUv; ${NOISE} void main(){ vec2 p=vec2(vUv.x*9.,vUv.y*2.2); float n=cFbm(p+vec2(uTime*.018,-uTime*.01)); float m=cFbm(p*2.6+n*2.-uTime*.02); float top=.5+.42*cFbm(vec2(vUv.x*5.+uTime*.008,2.)); float a=smoothstep(top,top-.42,vUv.y+(m-.5)*.3)*smoothstep(0.,.16,vUv.x)*smoothstep(1.,.84,vUv.x);
    float beat=floor(uTime*.45); float where=cHash(vec2(beat,3.)); float f=fract(uTime*.45); float flash=step(.62,cHash(vec2(beat,8.)))*exp(-f*9.)*(.6+.4*sin(f*70.))*exp(-49.*(vUv.x-where)*(vUv.x-where));
    gl_FragColor=vec4(mix(vec3(.21,.13,.24),vec3(.62,.38,.38),n*.75+vUv.y*.2)+vec3(1.1,.9,1.2)*flash*(.3+m),a*.82);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });

const beacons = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time },
  vertexShader: 'uniform float uTime; varying float a; void main(){ a=pow(.5+.5*sin(uTime*1.7+position.x*.3+position.z*.17),5.)+.12; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=9.; }',
  fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.7,.5,.16)*a*pow(max(0.,1.-d),2.),1.); }' });

export function horizon() {
  const group = new THREE.Group(); const lots = { iron: [], ivory: [], brass: [] }; const lights = []; const stacks = [];
  const put = (m, g, at) => lots[m].push((g.index ? g.toNonIndexed() : g).applyMatrix4(at)); const site = (x, z, turn, lean = 0, k = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, -4, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, turn, lean * 0.7)), new THREE.Vector3(k, k, k));
  const rod = (a, b, r0, r1 = r0, n = 8) => { const A = new THREE.Vector3(...a); const v = new THREE.Vector3(...b).sub(A); return new THREE.CylinderGeometry(r1, r0, v.length(), n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())).translate(A.x + v.x / 2, A.y + v.y / 2, A.z + v.z / 2); };
  const beacon = (at, x, y, z) => lights.push(...new THREE.Vector3(x, y, z).applyMatrix4(at).toArray());

  const count = 46; const rock = strata(new THREE.MeshStandardMaterial({ color: 0x86625f, roughness: 1, flatShading: true })); group.add(new THREE.Mesh(mergeGeometries(Array.from({ length: count }, (_, i) => mesa(i, count))), rock));

  // Diapasons monumentaux : deux branches de porcelaine sur un pied de fer.
  for (const [x, z, h, turn, lean] of [[185, -500, 165, 0.5, 0.05], [-320, -330, 185, 1.2, -0.06], [345, -90, 170, -1.3, 0.04], [-170, 190, 150, 0.4, 0.1]]) {
    const at = site(x, z, turn, lean); const w = h * 0.1; for (const e of [-1, 1]) { put('ivory', rod([e * w, h * 0.34, 0], [e * w, h, 0], h * 0.03, h * 0.022, 14), at); put('brass', new THREE.SphereGeometry(h * 0.032, 14, 10).translate(e * w, h, 0), at); for (const y of [0.5, 0.72, 0.9]) put('brass', new THREE.TorusGeometry(h * 0.031, h * 0.005, 6, 18).rotateX(Math.PI / 2).translate(e * w, h * y, 0), at); beacon(at, e * w, h * 1.04, 0); }
    put('ivory', new THREE.TorusGeometry(w, h * 0.03, 12, 22, Math.PI).rotateZ(Math.PI).translate(0, h * 0.34, 0), at); put('iron', rod([0, 0, 0], [0, h * 0.24, 0], h * 0.07, h * 0.03, 10), at); for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.78; put('iron', rod([Math.cos(a) * h * 0.2, 0, Math.sin(a) * h * 0.2], [0, h * 0.2, 0], h * 0.012), at); }
  }
  // Carillons : portiques à cloches étagées.
  const chime = new THREE.LatheGeometry(profile, 24).scale(1 / 60, 1 / 60, 1 / 60);
  for (const [x, z, h, turn] of [[-345, -110, 150, 1.45], [95, -640, 170, 0.15], [330, -300, 150, -1.1]]) {
    const at = site(x, z, turn); const w = h * 0.34; for (const e of [-1, 1]) for (const d of [-1, 1]) put('iron', rod([e * w * 1.15, 0, d * h * 0.09], [e * w, h, d * h * 0.03], h * 0.018, h * 0.011), at); put('brass', new THREE.ConeGeometry(h * 0.05, h * 0.13, 6).translate(0, h * 1.06, 0), at); beacon(at, 0, h * 1.14, 0);
    [[1, 3], [0.72, 4], [0.46, 5]].forEach(([y, n]) => { put('iron', rod([-w * 1.12, h * y, 0], [w * 1.12, h * y, 0], h * 0.014), at); for (let i = 0; i < n; i++) { const k = h * (0.2 - n * 0.018) * (0.85 + (i % 2) * 0.2); put('ivory', chime.clone().scale(k, k, k).translate(((i + 0.5) / n * 2 - 1) * w * 0.88, h * y - k * 1.08, 0), at); } });
  }
  // Ligne de pylônes et câbles vers le Beffroi.
  const line = [[250, -470], [285, -390], [262, -215], [290, -20], [250, 110]].map(([x, z], i) => { const h = 118 + (i % 2) * 22; const at = site(x, z, i * 0.4); for (let k = 0; k < 4; k++) { const a = k * 1.571; const [c, s] = [Math.cos(a), Math.sin(a)]; put('iron', rod([c * 10, 0, s * 10], [c * 1.2, h, s * 1.2], 0.9, 0.5, 5), at); for (let y = 0; y < 7; y++) { const r = (q) => 10 - 8.8 * q; const [q, p] = [y / 7, (y + 1) / 7]; put('iron', rod([c * r(q), h * q, s * r(q)], [-s * r(p), h * p, c * r(p)], 0.4, 0.4, 4), at); } } for (const y of [0.8, 0.94]) put('iron', rod([-16, h * y, 0], [16, h * y, 0], 0.7, 0.7, 5), at); beacon(at, 0, h + 3, 0); return new THREE.Vector3(x, h * 0.8 - 4, z); });
  for (let i = 0; i < line.length - 1; i++) for (const off of [-12, 12]) { const [a, b] = [line[i], line[i + 1]]; const mid = a.clone().lerp(b, 0.5); mid.y -= 16; put('iron', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b]), 18, 0.35, 4).translate(off, 0, 0), new THREE.Matrix4()); }
  // Fonderies : cheminées cerclées et fumées.
  for (const [x, z] of [[-270, -235], [60, 210], [310, -170]]) for (let i = 0; i < 4; i++) { const h = span(95, 160); const at = site(x + i * 19 - 28, z + (i % 2) * 22, 0); put('iron', rod([0, 0, 0], [0, h, 0], 6.5, 3.6, 14), at); for (const y of [0.55, 0.8, 0.97]) put('brass', new THREE.TorusGeometry(6.6 - 2.9 * y, 0.8, 6, 18).rotateX(Math.PI / 2).translate(0, h * y, 0), at); beacon(at, 0, h * 0.86, 5); if (i % 2 === 0) stacks.push([x + i * 19 - 28, h - 6, z]); }
  // Cloches brisées, à demi enfouies.
  for (const [x, z, k, turn, lean] of [[-235, -520, 1.7, 0.6, 0.5], [270, -590, 2, 2.2, -0.55], [-300, 60, 1.9, 1, 0.45]]) put('ivory', new THREE.LatheGeometry(profile, 40, 0.5, 5.2), site(x, z, turn, lean, k));

  const mats = { iron: new THREE.MeshStandardMaterial({ color: 0x43333b, roughness: 0.85, metalness: 0.3 }), ivory: new THREE.MeshStandardMaterial({ color: 0xcbb9aa, roughness: 0.45, side: THREE.DoubleSide }), brass: new THREE.MeshStandardMaterial({ color: 0xa9793a, roughness: 0.4, metalness: 0.7 }) };
  for (const [name, list] of Object.entries(lots)) group.add(new THREE.Mesh(mergeGeometries(list), distant(mats[name])));

  // Cloche géante, repère de l'objectif final : faïence peinte, cerclages de laiton, cœur qui rougeoie par la fente.
  const map = glaze(22, 7, 31); const giant = new THREE.Group(); const shell = distant(new THREE.MeshStandardMaterial({ map, color: 0xd6c4b6, roughness: 0.4, side: THREE.DoubleSide })); const trim = distant(mats.brass.clone()); giant.add(new THREE.Mesh(crackedShell(0.3), shell));
  const inner = new THREE.LatheGeometry(profile.slice(3, 37).map((p) => new THREE.Vector2(p.x * 0.93, p.y)), 12, -0.45, 0.9); const ember = new THREE.ShaderMaterial({ uniforms: { uTime: time }, side: THREE.DoubleSide, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float uTime; varying vec3 p; ${NOISE} void main(){ float n=cFbm(vec2(p.x*.3,p.y*.16-uTime*.25)); gl_FragColor=vec4(mix(vec3(.7,.16,.05),vec3(2.6,1.05,.32),n)*(.75+.25*sin(uTime*.8)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }); giant.add(new THREE.Mesh(inner, ember));
  const hoops = []; for (const [y, r] of [[3, 31.6], [12, 25.4], [31, 19.6], [46, 17.6]]) { const turn = jag(y); hoops.push(new THREE.TorusGeometry(r, 0.8, 8, 80, Math.PI * 2 - 0.34).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + 0.17 + turn)); } hoops.push(new THREE.TorusGeometry(7, 1.6, 8, 30).translate(0, 66, 0), new THREE.CylinderGeometry(3, 5, 5, 16).translate(0, 60, 0)); giant.add(new THREE.Mesh(mergeGeometries(hoops), trim));
  // Échafaudages des sonneurs contre la coque.
  const frame = []; for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const a = e * (0.5 + i * 0.16); const at = (y, r) => [Math.sin(a) * r, y, Math.cos(a) * r]; frame.push(rod(at(0, 37), at(46, 23), 0.28, 0.28, 4)); for (let y = 8; y < 46; y += 7.5) { const r = 37 - y * 0.3; const b = a + e * 0.16; if (i < 3) frame.push(rod(at(y, r), [Math.sin(b) * r, y, Math.cos(b) * r], 0.35, 0.35, 4)); } } giant.add(new THREE.Mesh(mergeGeometries(frame), distant(mats.iron.clone())));
  giant.scale.setScalar(2.4); giant.position.set(-60, -24, -540); giant.rotation.set(0.08, 0.14, 0.2); group.add(giant);

  const plume = new THREE.InstancedMesh(new THREE.PlaneGeometry(70, 190, 1, 12).translate(0, 95, 0), smoke(), stacks.length); stacks.forEach(([x, y, z], i) => plume.setMatrixAt(i, new THREE.Matrix4().setPosition(x, y, z))); plume.frustumCulled = false; plume.renderOrder = -1; group.add(plume);
  const curtain = new THREE.Mesh(new THREE.CylinderGeometry(660, 660, 430, 40, 1, true, 0.75, 1.9).translate(0, 190, CENTER), storm()); curtain.renderOrder = -2; group.add(curtain);
  const points = new THREE.BufferGeometry(); points.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3)); group.add(new THREE.Points(points, beacons()));

  // Barges volantes : elles croisent lentement au-dessus des mesas.
  const hull = mergeGeometries([new THREE.SphereGeometry(1, 20, 12).scale(17, 4.6, 4.6), new THREE.BoxGeometry(12, 1.6, 2.6).translate(0, -5.6, 0), new THREE.BoxGeometry(5, 7, 0.4).translate(-15, 1.5, 0), new THREE.BoxGeometry(5, 0.4, 8).translate(-15, 0, 0), ...[-9, 0, 9].map((x) => new THREE.TorusGeometry(x ? 4 : 4.7, 0.28, 6, 24).rotateY(Math.PI / 2).translate(x, 0, 0))].map((g) => g.toNonIndexed())); const cloth = distant(new THREE.MeshStandardMaterial({ color: 0xb8674a, roughness: 0.7 })); const barges = [0, 2.3, 4.4].map((phase, i) => { const m = new THREE.Mesh(hull, cloth); m.scale.setScalar(1.1 + i * 0.2); group.add(m); return { m, phase, r: 235 + i * 40, y: 105 + i * 22, speed: 0.007 + i * 0.002 }; });
  return { group, update(t) { for (const b of barges) { const a = b.phase + t * b.speed; b.m.position.set(Math.cos(a) * b.r, b.y + Math.sin(t * 0.3 + b.phase) * 2, CENTER + Math.sin(a) * b.r); b.m.rotation.y = -a - Math.PI / 2; } } };
}
