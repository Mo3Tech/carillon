// Murs de la Galerie 9 : modules muraux sans collision, plaqués contre les parois existantes (saillie de 35 cm au plus).
import * as THREE from 'three';
import { boxGeometry } from './geometry.js';
import { NOISE, time } from './shading.js';
import { painted } from './porcelain.js';

const rand = (a, b) => a + Math.random() * (b - a);
const FONT = 'Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif';
const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const bellPath = (g, x, y, r) => { g.beginPath(); g.moveTo(x - r, y + r * 0.8); g.quadraticCurveTo(x - r * 0.55, y + r * 0.35, x - r * 0.52, y - r * 0.2); g.quadraticCurveTo(x - r * 0.45, y - r, x, y - r); g.quadraticCurveTo(x + r * 0.45, y - r, x + r * 0.52, y - r * 0.2); g.quadraticCurveTo(x + r * 0.55, y + r * 0.35, x + r, y + r * 0.8); g.closePath(); };

// Planche de marquages : une grille 4 × 4, une case par motif.
const CELLS = ['nine', 'a', 'b', 'c', 'arrow', 'hush', 'danger', 'dial', 'posterA', 'posterB', 'posterC', 'chart', 'stainA', 'stainB', 'list', 'bell'];
function drawCell(g, name, s) {
  const text = (t, x, y, px, max = s - 30) => { g.font = `700 ${px}px ${FONT}`; g.fillText(t, x, y, max); };
  const chalk = '#d8cfc0'; g.fillStyle = g.strokeStyle = chalk; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = s / 2;
  const poster = (back, ink, top, lines) => { g.fillStyle = back; g.fillRect(26, 6, s - 52, s - 12); g.strokeStyle = g.fillStyle = ink; g.lineWidth = 3; g.strokeRect(38, 18, s - 76, s - 36); text(top, m, 42, 25, s - 92); lines.forEach((t, i) => text(t, m, s - 62 + i * 24, 19, s - 92)); };
  if (name === 'nine') text('9', m, m + 8, 270);
  if ('abc'.includes(name)) { text({ a: 'G9 – A', b: 'G9 – B', c: 'G9 – C' }[name], m, 90, 72); g.fillRect(24, 140, s - 48, 6); text('COLONIE DE SEL', m, 172, 28); }
  if (name === 'arrow') { g.beginPath(); g.moveTo(20, m - 26); g.lineTo(150, m - 26); g.lineTo(150, m - 70); g.lineTo(236, m); g.lineTo(150, m + 70); g.lineTo(150, m + 26); g.lineTo(20, m + 26); g.fill(); }
  if (name === 'hush') { text('SILENCE', m, 90, 62); text('ÉPREUVE EN COURS', m, 146, 27); g.lineWidth = 5; g.strokeRect(14, 42, s - 28, 134); }
  if (name === 'danger') { g.fillStyle = '#d8842c'; g.beginPath(); g.moveTo(m, 24); g.lineTo(s - 24, 200); g.lineTo(24, 200); g.fill(); g.fillStyle = '#1b1517'; bellPath(g, m, 142, 38); g.fill(); g.fillStyle = '#d8842c'; text('NE PAS FRAPPER', m, 228, 30); }
  if (name === 'dial') { g.fillStyle = '#e9e1d2'; g.beginPath(); g.arc(m, m, 124, 0, 7); g.fill(); g.strokeStyle = '#241b1e'; for (let i = 0; i <= 24; i++) { const a = 2.36 + i * 0.196; g.lineWidth = i % 4 ? 3 : 8; g.beginPath(); g.moveTo(m + Math.cos(a) * 110, m + Math.sin(a) * 110); g.lineTo(m + Math.cos(a) * (i % 4 ? 94 : 82), m + Math.sin(a) * (i % 4 ? 94 : 82)); g.stroke(); } g.strokeStyle = '#b8431f'; g.lineWidth = 10; g.beginPath(); g.arc(m, m, 72, 6.1, 7.05); g.stroke(); g.beginPath(); g.moveTo(m, m); g.lineTo(m + 62, m - 58); g.stroke(); g.fillStyle = '#241b1e'; g.beginPath(); g.arc(m, m, 13, 0, 7); g.fill(); text('Hz', m, m + 72, 30); }
  if (name === 'posterA') { poster('#a8482a', '#efe3cf', 'ÉCOUTEZ LE SEL', ['Chaque fêlure', 'a sa note']); bellPath(g, m, 116, 50); g.fill(); for (let i = 1; i < 4; i++) { g.lineWidth = 4; g.beginPath(); g.arc(m, 122, 50 + i * 13, -0.5, 0.5); g.stroke(); g.beginPath(); g.arc(m, 122, 50 + i * 13, 2.64, 3.64); g.stroke(); } }
  if (name === 'posterB') { poster('#e6dcc8', '#1f4676', 'PLONGÉE Nº 9', ['Vérifiez', 'votre casque']); g.beginPath(); g.arc(m, 116, 46, 0, 7); g.fill(); g.fillStyle = '#e6dcc8'; g.beginPath(); g.ellipse(m, 112, 30, 21, 0, 0, 7); g.fill(); g.fillStyle = '#1f4676'; g.fillRect(m - 58, 152, 116, 14); }
  if (name === 'posterC') { poster('#23555e', '#f0dfc0', 'LE BEFFROI VEILLE', ['Fête des cloches', 'au solstice']); g.beginPath(); g.arc(m, 112, 34, 0, 7); g.fill(); g.lineWidth = 6; g.beginPath(); g.ellipse(m, 112, 66, 15, -0.3, 0, 7); g.stroke(); }
  if (name === 'chart') { g.fillStyle = '#ddd3c0'; g.fillRect(8, 30, s - 16, 196); g.strokeStyle = 'rgba(40,60,90,.35)'; g.lineWidth = 1; for (let i = 0; i < 12; i++) { g.strokeRect(20 + i * 18, 44, 18, 166); g.strokeRect(20, 44 + i * 14, 216, 14); } g.strokeStyle = '#a8401f'; g.lineWidth = 4; g.beginPath(); for (let x = 0; x < 212; x += 3) g.lineTo(22 + x, 128 + Math.sin(x * 0.16) * 62 * Math.exp(-x * 0.012)); g.stroke(); }
  if (name.startsWith('stain')) { for (let i = 0; i < 34; i++) { const x = 16 + Math.random() * (s - 32); const h = 60 + Math.random() * 190; const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, `rgba(${name === 'stainA' ? '92,44,24' : '20,18,22'},${0.12 + Math.random() * 0.3})`); l.addColorStop(1, 'rgba(60,30,20,0)'); g.fillStyle = l; g.fillRect(x, 0, 2 + Math.random() * 13, h); } }
  if (name === 'list') { g.fillStyle = '#e2d8c6'; g.fillRect(50, 14, 156, 226); g.fillStyle = '#4a3d3b'; g.fillRect(66, 30, 90, 10); for (let i = 0; i < 13; i++) g.fillRect(66, 56 + i * 13, 60 + Math.random() * 62, 4); }
  if (name === 'bell') { g.lineWidth = 11; g.beginPath(); g.arc(m, m, 112, 0, 7); g.stroke(); bellPath(g, m, m, 58); g.fill(); g.beginPath(); g.arc(m, m + 64, 11, 0, 7); g.fill(); }
}
const atlas = () => paint(1024, 1024, (g) => {
  CELLS.forEach((name, i) => { g.save(); g.translate((i % 4) * 256, Math.floor(i / 4) * 256); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); drawCell(g, name, 256); g.restore(); });
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5200; i++) { g.globalAlpha = Math.random() * 0.6; g.fillRect(Math.random() * 1024, Math.random() * 1024, 1 + Math.random() * 5, 1 + Math.random() * 3); }
});

// Fresque en carreaux de faïence : la colonie, le Beffroi et la procession des sonneurs.
const fresco = () => paint(1536, 640, (g, w, h) => {
  g.fillStyle = '#e9e0d1'; g.fillRect(0, 0, w, h); const ink = (a) => `rgba(28,66,120,${a})`;
  g.strokeStyle = ink(0.35); g.lineWidth = 3; for (let i = 0; i < 26; i++) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, 40 + i * 11 + Math.sin(x * 0.008 + i * 0.5) * 14); g.stroke(); }
  g.fillStyle = '#e9e0d1'; g.beginPath(); g.arc(1180, 170, 104, 0, 7); g.fill(); g.fillStyle = ink(0.75); g.beginPath(); g.arc(1180, 170, 86, 0, 7); g.fill(); g.strokeStyle = ink(0.9); g.lineWidth = 11; g.beginPath(); g.ellipse(1180, 170, 180, 36, -0.22, 0, 7); g.stroke();
  for (const [y, a, k] of [[380, 0.28, 0.011], [430, 0.45, 0.017], [480, 0.62, 0.009]]) { g.fillStyle = ink(a); g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 12) g.lineTo(x, y - Math.max(0, Math.sin(x * k + y)) * 70 - Math.round(Math.sin(x * k * 2.7) * 2) * 9); g.lineTo(w, h); g.fill(); }
  g.fillStyle = '#e9e0d1'; bellPath(g, 520, 270, 196); g.fill(); g.strokeStyle = ink(1); g.lineWidth = 9; g.stroke(); g.fillStyle = ink(0.9); for (const y of [180, 300, 352]) { const half = y < 200 ? 96 : y < 320 ? 104 : 126; g.fillRect(520 - half, y, half * 2, 8); } for (let i = 0; i < 7; i++) for (let p = 0; p < 6; p++) { const a = p * 1.047; g.beginPath(); g.ellipse(436 + i * 28 + Math.cos(a) * 8, 240 + Math.sin(a) * 8, 7, 3, a, 0, 7); g.fill(); }
  g.strokeStyle = '#c08a35'; g.lineWidth = 6; g.beginPath(); g.moveTo(560, 90); for (const [x, y] of [[540, 150], [574, 206], [548, 262], [590, 330], [572, 420]]) g.lineTo(x, y); g.stroke();
  for (let i = 0; i < 19; i++) { const x = 60 + i * 78; const y = 556 + Math.sin(i * 1.7) * 7; g.fillStyle = '#e9e0d1'; g.beginPath(); g.arc(x, y - 46, 12, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 9, y - 32); g.lineTo(x + 9, y - 32); g.lineTo(x + 20, y + 30); g.lineTo(x - 20, y + 30); g.fill(); g.lineWidth = 4; g.strokeStyle = '#e9e0d1'; g.beginPath(); g.moveTo(x + 8, y - 22); g.lineTo(x + 32, y - 52); g.stroke(); bellPath(g, x + 34, y - 42, 9); g.fill(); }
  g.fillStyle = ink(0.9); g.fillRect(0, 0, w, 16); g.fillRect(0, h - 26, w, 26);
  // Carreaux : joints, nuances et quelques pièces manquantes
  for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,240,215' : '60,60,90'},${Math.random() * 0.13})`; g.fillRect(x, y, 64, 64); if (Math.random() < 0.035) { g.fillStyle = '#5d5552'; g.fillRect(x + 1, y + 1, 62, 62); } g.strokeStyle = '#6f6661'; g.lineWidth = 3; g.strokeRect(x, y, 64, 64); }
});

// Écrans de contrôle : oscillogrammes, spectres et niveaux, variés selon la position.
const screens = () => new THREE.ShaderMaterial({ uniforms: { uTime: time }, vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
  fragmentShader: /* glsl */`uniform float uTime; varying vec2 vUv; varying vec3 vW; ${NOISE}
    void main(){ vec2 p=vUv; float seed=floor(vUv.x*.25)+floor(vUv.y*.25)*7.; p=fract(vUv); float kind=mod(seed,3.); vec3 tint=mod(seed,5.)<1.?vec3(1.,.5,.16):vec3(.2,.95,1.); float v=0.;
      vec2 grid=abs(fract(p*vec2(10.,6.))-.5); v+=smoothstep(.46,.5,max(grid.x,grid.y))*.12;
      if(kind<1.){ float y=.5+sin(p.x*26.-uTime*3.+seed)*.24*(.4+.6*cNoise(vec2(p.x*4.+uTime*.6,seed))); v+=smoothstep(.045,.0,abs(p.y-y))*1.3; }
      else if(kind<2.){ float b=floor(p.x*18.); float level=.12+.75*cNoise(vec2(b*.7,uTime*1.4+seed)); v+=step(p.y,level)*step(.18,fract(p.x*18.))*step(.25,fract(p.y*22.))*.75; }
      else { float line=floor(p.y*11.); float len=.25+.65*cHash(vec2(line+floor(uTime*.6+seed),seed)); v+=step(p.x,len)*step(.06,p.x)*step(.45,fract(p.y*11.))*step(.3,cHash(vec2(floor(p.x*34.),line+floor(uTime*.6))))*.7; }
      vec2 e=abs(p-.5)*2.; float edge=smoothstep(1.,.86,max(e.x,e.y)); v*=.8+.2*sin(p.y*300.); gl_FragColor=vec4((tint*v+tint*.045)*edge,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });

// Baie vitrée sur la fonderie : la salle est calculée derrière la vitre, avec une vraie parallaxe.
const FOUNDRY = { uniforms: { uTime: time }, vertexShader: 'varying vec3 vP,vC; void main(){ vP=position; vC=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */`uniform float uTime; varying vec3 vP,vC; ${NOISE}
    float profile(float y){ return y<0.?0.:mix(.5,.27,smoothstep(0.,.42,y))*sqrt(clamp((1.-y)*6.,0.,1.)); }
    void main(){ vec3 rd=normalize(vP-vC); vec3 room=vec3(6.5,2.6,9.); vec3 c; vec3 side=sign(rd)*room.xyz; float tx=(side.x-vP.x)/rd.x; float ty=(side.y-vP.y)/rd.y; float tz=-room.z/rd.z; float t=min(min(tx,ty),tz); vec3 h=vP+rd*t;
      vec2 q=t==tx?h.zy:t==ty?h.xz:h.xy; vec2 tile=abs(fract(q*.8)-.5); c=mix(vec3(.045,.085,.1),vec3(.09,.14,.155),cFbm(q*1.3)); c*=1.-.6*smoothstep(.46,.49,max(tile.x,tile.y));
      // Coulée incandescente au sol, rampes froides au plafond
      if(t==ty&&rd.y<0.){ float d=abs(h.x+sin(h.z*.7)*.5); c+=vec3(2.6,.72,.12)*smoothstep(.34,.2,d)*(.6+.6*cFbm(vec2(h.x*3.,h.z*2.+uTime*.5))); c+=vec3(.5,.13,.03)*exp(-d*1.3); } else c+=vec3(.42,.12,.03)*exp(-abs(h.x)*.35)*exp(-(h.y+2.6)*.75);
      if(t==ty&&rd.y>0.) c+=vec3(.25,.95,1.05)*smoothstep(.2,.12,abs(h.x))*step(.25,fract(h.z*.4));
      c=mix(c,vec3(.05,.1,.115),1.-exp(-t*.07));
      // Trois rangs de cloches suspendues à leur chaîne
      for(int i=2;i>=0;i--){ float z=1.9+float(i)*2.5; float k=-z/rd.z; if(k>t) continue; vec3 b=vP+rd*k; float gap=1.35+float(i)*.2; float id=floor(b.x/gap+float(i)*.37); float x=(fract(b.x/gap+float(i)*.37)-.5)*gap; float r=.6+.35*cHash(vec2(id,float(i))); float base=-.45+.9*cHash(vec2(id+4.,float(i))); x-=sin(uTime*.7+id*2.+float(i))*.03*(2.6-b.y);
        float y=(b.y-base)/(r*1.25); float w=profile(y)*r*1.15; float a=smoothstep(.012,-.012,abs(x)-w)*step(0.,y)*step(y,1.); float chain=smoothstep(.03,.015,abs(x))*step(1.,y);
        float n=x/max(w,.01); vec3 body=vec3(.55,.6,.62)*(.09+.34*pow(max(0.,1.-abs(n+.45)),1.5)); body=mix(body,vec3(.05,.12,.24),.85*step(abs(y-.5),.055)+.8*step(abs(y-.16),.025)); body+=vec3(.9,.27,.05)*exp(-y*5.)*.55+vec3(.1,.5,.55)*pow(abs(n),6.)*.4;
        body=mix(body,vec3(.05,.1,.115),1.-exp(-k*.075)); c=mix(c,body,a); c=mix(c,vec3(.02,.025,.03),chain); }
      vec2 g=vP.xy; float grime=cFbm(g*2.2+3.); c=mix(c,vec3(.12,.15,.15),smoothstep(.5,.85,grime)*.3); float glare=smoothstep(.1,.0,abs(fract((g.x+g.y*.6)*.23-vC.x*.05)-.5)-.07); c+=vec3(.09,.2,.22)*glare*.35*(1.-abs(rd.z)*.6);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` };

const BELL = [[0.02, 1], [0.16, 0.98], [0.27, 0.86], [0.31, 0.6], [0.37, 0.3], [0.5, 0], [0.45, 0]].map(([x, y]) => new THREE.Vector2(x, y));

export function dressGallery({ scene, mats, batch }) {
  mats.porcelain = painted; mats.screenGlow = screens(); mats.fresco = new THREE.MeshPhysicalMaterial({ map: fresco(), roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  mats.decalGlow = new THREE.MeshStandardMaterial({ map: atlas(), roughness: 0.8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); // suffixe « Glow » : ne projette pas d'ombre
  mats.dimGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.27, 0.1) }); const glass = new THREE.ShaderMaterial(FOUNDRY); const pane = new THREE.PlaneGeometry(4.7, 2.15);
  let frame = new THREE.Matrix4();
  // Repère mural : u le long du mur, y en hauteur, d vers l'intérieur de la salle.
  const face = (x, s, angle) => { frame = new THREE.Matrix4().makeRotationY(angle).setPosition(x, 0, -s); };
  const put = (m, g) => batch.add(m, g.applyMatrix4(frame));
  const slab = (m, u, y, w, h, d, r = 0.025) => put(m, boxGeometry(u, y, d / 2, w, h, d, r));
  const bar = (m, u, y0, y1, r, d) => put(m, new THREE.CylinderGeometry(r, r, y1 - y0, 12).translate(u, (y0 + y1) / 2, d));
  const beam = (m, y, u0, u1, r, d) => put(m, new THREE.CylinderGeometry(r, r, u1 - u0, 12).rotateZ(Math.PI / 2).translate((u0 + u1) / 2, y, d));
  const decal = (name, u, y, w, h, d = 0.012) => { const i = CELLS.indexOf(name); const g = new THREE.PlaneGeometry(w, h).translate(u, y, d); const uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, ((i % 4) + 0.008 + uv.getX(k) * 0.984) / 4, 1 - (Math.floor(i / 4) + 0.992 - uv.getY(k) * 0.984) / 4); put('decalGlow', g); };
  const hoop = (m, u, y, d, R, r) => put(m, new THREE.TorusGeometry(R, r, 8, 24).translate(u, y, d));
  const gauge = (u, y, r, d) => { put('metal', new THREE.CylinderGeometry(r, r * 1.05, 0.09, 24).rotateX(Math.PI / 2).translate(u, y, d)); hoop('brass', u, y, d + 0.045, r, r * 0.11); decal('dial', u, y, r * 1.95, r * 1.95, d + 0.05); };
  const wheel = (u, y, r, d) => { hoop('orange', u, y, d, r, 0.022); for (let i = 0; i < 3; i++) put('orange', boxGeometry(0, -r, 0, 0.03, r * 2, 0.024, 0.005).rotateZ(i * Math.PI / 3).translate(u, y, d)); put('brass', new THREE.CylinderGeometry(0.04, 0.05, 0.12, 10).rotateX(Math.PI / 2).translate(u, y, d - 0.02)); };
  let screenId = 0; const screen = (u, y, w, h, d) => { slab('metal', u, y - 0.05, w + 0.1, h + 0.1, d); const g = new THREE.PlaneGeometry(w, h).translate(u, y + h / 2, d + 0.006); const uv = g.attributes.uv; const [a, b] = [(screenId % 6) * 4, Math.floor(screenId / 6) * 4]; screenId++; for (let k = 0; k < 4; k++) uv.setXY(k, a + 0.001 + uv.getX(k) * 0.998, b + 0.001 + uv.getY(k) * 0.998); put('screenGlow', g); };
  const border = (m, w, y, h, t, d) => { for (const e of [-1, 1]) slab(m, e * (w + t) / 2, y - t, t, h + t * 2, d); slab(m, 0, y - t, w, t, d); slab(m, 0, y + h, w, t, d); };

  const MODULES = {
    // Baie vitrée sur la fonderie
    window(tag) {
      const mesh = new THREE.Mesh(pane, glass); mesh.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 2.93, 0.04).premultiply(frame)); scene.add(mesh);
      border('metal', 4.7, 1.855, 2.15, 0.2, 0.2); border('brass', 4.62, 1.895, 2.07, 0.045, 0.23); for (const u of [-0.8, 0.8]) slab('metal', u, 1.85, 0.09, 2.16, 0.13); slab('metal', 0, 1.5, 5.3, 0.14, 0.32);
      for (let i = 0; i < 8; i++) for (const y of [1.755, 4.105]) put('brass', new THREE.CylinderGeometry(0.03, 0.03, 0.03, 6).rotateX(Math.PI / 2).translate(-2.3 + i * 0.657, y, 0.21)); slab('orange', 0, 4.27, 1.9, 0.36, 0.13); decal(tag, 0, 4.37, 1.1, 1.1 * 0.62, 0.14); decal('stainB', -2, 1.05, 1.4, 0.8);
    },
    // Colonnes d'eau de sel : manomètres et volants
    valves() {
      const radii = [0.07, 0.13, 0.05, 0.16, 0.09, 0.05, 0.12, 0.07]; let u = -2.5; radii.forEach((r, i) => { u += r; const m = ['metal', 'teal', 'brass', 'metal', 'orange', 'brass', 'teal', 'metal'][i]; bar(m, u, 0.3, 5.5, r, 0.05 + r); for (const y of [0.9, 2.05, 3.9, 4.7]) bar(m === 'brass' ? 'metal' : 'brass', u, y, y + 0.09, r + 0.018, 0.05 + r); u += r + 0.46; });
      for (const y of [2.05, 3.9]) { slab('metal', 0, y - 0.03, 5.6, 0.07, 0.07); } beam('brass', 1.65, -2.5, 2.4, 0.06, 0.3); beam('metal', 4.35, -1.2, 2.5, 0.045, 0.31);
      gauge(-1.92, 3.1, 0.19, 0.27); gauge(-0.62, 3.35, 0.27, 0.27); gauge(1.72, 2.75, 0.2, 0.27); wheel(0.18, 2.62, 0.26, 0.34); wheel(-1.35, 2.5, 0.17, 0.33); wheel(2.3, 3.45, 0.2, 0.33); decal('danger', 1.05, 3.2, 0.62, 0.62, 0.27); slab('metal', 1.05, 2.86, 0.68, 0.7, 0.26); decal('stainA', 0.4, 1, 3, 1.1);
    },
    // Poste d'écoute
    screens() {
      slab('metal', 0, 1.62, 5.5, 2.75, 0.07); for (const [u, y, w, h] of [[-1.55, 2.62, 2, 1.25], [0.42, 3.2, 1.5, 0.78], [0.42, 2.2, 1.5, 0.78], [2, 3.3, 1.1, 0.66], [2, 2.5, 1.1, 0.58]]) screen(u, y, w, h, rand(0.14, 0.24));
      slab('teal', -0.55, 1.5, 4.3, 0.2, 0.34); for (let i = 0; i < 30; i++) slab(['metal', 'orange', 'panel'][i % 7 ? (i % 3 ? 2 : 0) : 1], -2.45 + (i % 15) * 0.26, 1.7, 0.13, 0.035, i < 15 ? 0.3 : 0.18, 0.008); for (let i = 0; i < 7; i++) put('metal', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-2.2 + i * 0.7, 4.3, 0.06), new THREE.Vector3(-2 + i * 0.6, 4.7, 0.16), new THREE.Vector3(-1.7 + i * 0.5, 5.5, 0.08)]), 10, 0.022, 5));
      decal('chart', -2.05, 2.05, 0.95, 0.95, 0.08); decal('hush', 1.95, 1.98, 1, 1, 0.08);
    },
    // Fresque de faïence, éclairée par une rampe
    fresco() {
      put('fresco', new THREE.PlaneGeometry(5.3, 2.2).translate(0, 2.9, 0.045)); border('brass', 5.3, 1.8, 2.2, 0.08, 0.11); slab('metal', 0, 1.56, 5.6, 0.12, 0.2); for (const u of [-1.7, 0, 1.7]) { slab('metal', u, 4.3, 0.05, 0.06, 0.32); slab('brass', u, 4.26, 0.9, 0.08, 0.34); put('dimGlow', new THREE.BoxGeometry(0.8, 0.02, 0.05).translate(u, 4.25, 0.3)); } decal('stainB', 1.8, 1.05, 1.2, 0.8);
    },
    // Armoires électriques
    cabinets() {
      for (let i = 0; i < 4; i++) { const u = -2.1 + i * 1.4; const m = ['teal', 'teal', 'orange', 'panel'][(i + screenId) % 4]; slab('metal', u, 0.3, 1.36, 3.4, 0.2); slab(m, u, 0.42, 1.24, 3.16, 0.27, 0.05); slab(m, u, 2.15, 1, 1.25, 0.3, 0.04); for (let k = 0; k < 7; k++) slab('metal', u, 1.32 + k * 0.095, 0.86, 0.045, 0.31, 0.01); slab('brass', u + 0.46, 2.0, 0.06, 0.34, 0.34); for (let k = 0; k < 3; k++) slab(k === i % 3 ? 'cyanGlow' : 'metal', u - 0.4 + k * 0.13, 3.42, 0.07, 0.05, 0.285, 0.008); if (i % 2) gauge(u, 2.85, 0.2, 0.31); else decal(['danger', 'list'][i / 2], u, 2.8, 0.7, 0.7, 0.31); bar('metal', u - 0.3, 3.7, 5.5, 0.05, 0.12); bar('brass', u - 0.12, 3.7, 5.5, 0.03, 0.1); }
      decal('bell', 1.6, 4.3, 0.8, 0.8);
    },
    // Rayonnages de cloches d'étude
    shelves() {
      slab('metal', 0, 1.5, 5.5, 3.05, 0.05); for (const u of [-2.75, -0.92, 0.92, 2.75]) slab('metal', u, 1.45, 0.08, 3.15, 0.34); for (let k = 0; k < 4; k++) { const y = 1.5 + k * 0.98; slab('brass', 0, y, 5.5, 0.05, 0.34); if (k === 3) break; put('dimGlow', new THREE.BoxGeometry(5.3, 0.018, 0.03).translate(0, y + 0.94, 0.07));
        for (let i = 0; i < 12; i++) { const u = -2.5 + i * 0.455 + rand(-0.03, 0.03); if (Math.random() < 0.16) { if (Math.random() < 0.6) slab('panel', u, y + 0.05, 0.3, rand(0.1, 0.3), 0.24); continue; } const h = rand(0.34, 0.68); const r = Math.min(0.19 / 0.5, h * 0.72); put('porcelain', new THREE.LatheGeometry(BELL, 18).scale(r, h, Math.min(r, 0.27)).rotateY(rand(0, 0.4)).translate(u, y + 0.05, 0.19)); hoop('brass', u, y + 0.08 + h, 0.19, 0.035, 0.01); } }
      decal('b', 0, 4.68, 0.8, 0.5, 0.06);
    },
    // Mur d'affichage
    posters() {
      decal('nine', -1.9, 3.05, 2.6, 2.6); for (const [name, u, y, k, a] of [['posterA', -0.1, 2.9, 1.5, 1], ['posterB', 1.12, 3.05, 1.45, 1], ['posterC', 2.3, 2.85, 1.5, 1]]) { slab('metal', u, y - k * 0.5 * a, k * 0.84, k, 0.025, 0.006); decal(name, u, y, k, k, 0.032); } decal('list', 0.5, 1.75, 0.5, 0.5); decal('arrow', 1.9, 1.75, 0.8, 0.8); decal('stainA', -1, 4.2, 2.6, 1.1);
      put('orange', new THREE.CapsuleGeometry(0.11, 0.42, 4, 12).translate(-0.95, 1.75, 0.16)); slab('metal', -0.95, 1.72, 0.3, 0.06, 0.24); slab('brass', -0.95, 2.08, 0.07, 0.12, 0.2);
    },
  };
  // Trame commune à chaque travée : corniche, lisse basse, raidisseurs, coulures.
  const bay = (name, tag, w = 6.3) => { slab('metal', 0, 4.86, w, 0.12, 0.14); slab('metal', 0, 0.36, w, 0.05, 0.08); for (let u = -w / 2 + 0.55; u < w / 2; u += 0.86) slab('metal', u, 0.4, 0.07, 0.85, 0.06); MODULES[name](tag); decal('stainB', rand(-2, 2), 4.4, 2.2, 0.9); };

  ['window', 'valves', 'screens', 'fresco', 'cabinets', 'window', 'shelves', 'valves'].forEach((n, k) => { face(-13, 146 + k * 7, Math.PI / 2); bay(n, k ? 'c' : 'a'); });
  ['cabinets', 'shelves', 'posters', 'valves', 'window', 'fresco', 'window', 'screens'].forEach((n, k) => { face(13, 146 + k * 7, -Math.PI / 2); bay(n, k === 4 ? 'b' : 'c'); });
  // Cloisons du S, sur leurs deux faces.
  for (const [x, s, angle, list] of [[3.2, 160.5, 0, ['screens', 'fresco', 'posters']], [3.2, 161.5, Math.PI, ['valves', 'shelves', 'cabinets']], [-3.2, 182.5, 0, ['posters', 'cabinets', 'shelves']], [-3.2, 183.5, Math.PI, ['shelves', 'screens', 'fresco']]]) {
    list.forEach((n, k) => { const u = (k - 1) * 6.4; face(x + u * Math.cos(angle), s, angle); bay(n); }); face(x, s, angle); slab('metal', 0, 0, 19.6, 0.36, 0.1); slab('orange', 0, 1.27, 19.6, 0.1, 0.07); for (const u of [-9.62, -3.2, 3.2, 9.62]) slab('metal', u, 0, 0.32, 5.7, 0.3);
  }
  // Murs d'extrémité, de part et d'autre des portes.
  for (const [s, angle] of [[140.8, Math.PI], [203.2, 0]]) for (const side of [-1, 1]) { face(side * 8.2, s, angle); bay(side > 0 ? 'posters' : 'cabinets', '', 6); }
}
