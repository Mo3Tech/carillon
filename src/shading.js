// Briques d'éclairage communes : brume directionnelle, usure des surfaces, voiles, rayons solaires.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const SUN = new THREE.Vector3(-0.62, 0.27, -0.6).normalize();
export const time = { value: 0 }; // horloge partagée par tous les matériaux animés
const sunGlsl = `vec3(${SUN.toArray().map((v) => v.toFixed(5)).join(',')})`;

export const NOISE = /* glsl */`
  float cHash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float cNoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(cHash(i),cHash(i+vec2(1,0)),f.x),mix(cHash(i+vec2(0,1)),cHash(i+vec2(1,1)),f.x),f.y); }
  float cFbm(vec2 p){ return cNoise(p)*.5+cNoise(p*2.03+7.)*.3+cNoise(p*4.1+3.)*.2; }`;

// Brume : dorée vers le soleil, mauve à l'opposé, plus dense au ras du sol. Le lointain garde sa silhouette.
export const HAZE = /* glsl */`
  vec3 applyHaze(vec3 c, vec3 ray){
    float dist=length(ray); vec3 v=ray/max(dist,.001);
    float y=cameraPosition.y+ray.y; float z=cameraPosition.z+ray.z;
    float outside=1.-step(-203.5,z)*step(z,-140.5);
    float sunward=pow(max(dot(v,${sunGlsl}),0.),5.);
    vec3 tint=mix(mix(vec3(.30,.19,.32),vec3(.56,.30,.27),.5+.5*dot(v.xz,normalize(${sunGlsl}.xz))),vec3(1.25,.72,.4),sunward*.5);
    float far=1.-exp(-dist*dist*.000016); float low=(1.-exp(-dist*.02))*exp(-max(y,0.)*.32)*.26*outside;
    return mix(c,tint,min(.76,far+low));
  }`;

// Remplace la brume standard de Three.js : toute matière qui la reçoit suit la même atmosphère.
Object.assign(THREE.ShaderChunk, {
  fog_pars_vertex: '#ifdef USE_FOG\n varying vec3 vFogRay;\n#endif',
  fog_vertex: '#ifdef USE_FOG\n vFogRay = mvPosition.xyz * mat3( viewMatrix );\n#endif',
  fog_pars_fragment: `#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogRay;\n${HAZE}\n#endif`,
  fog_fragment: '#ifdef USE_FOG\n gl_FragColor.rgb = applyHaze( gl_FragColor.rgb, vFogRay );\n#endif',
});

const WORLD_VERTEX = /* glsl */`
  vUse=position; vec4 surfacePos=vec4(transformed,1.); vec3 surfaceNormal=objectNormal;
  #ifdef USE_INSTANCING
    surfacePos=instanceMatrix*surfacePos; surfaceNormal=mat3(instanceMatrix)*surfaceNormal;
  #endif
  vW=(modelMatrix*surfacePos).xyz; vWN=normalize(mat3(modelMatrix)*surfaceNormal);`;

function patch(mat, key, edits) {
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; varying vec3 vUse; uniform float uTime;').replace('#include <fog_vertex>', `#include <fog_vertex>\n${WORLD_VERTEX}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN; varying vec3 vUse; uniform float uTime;\n${NOISE}`);
    for (const [chunk, code] of Object.entries(edits)) {
      const stage = chunk.endsWith('_vertex') ? 'vertexShader' : 'fragmentShader';
      s[stage] = s[stage].replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
    }
  };
  return mat;
}

// Décor : occlusion au pied des volumes, sel qui grimpe et se dépose, teinte irrégulière.
export const weathered = (mat, salt = 1) => patch(mat, `weathered${salt}`, {
  color_fragment: /* glsl */`
    float side=1.-smoothstep(.45,.8,abs(vWN.y)); float along=dot(vW.xz,vec2(.8,1.));
    float blotch=cFbm(vec2(along,vW.y)*.45+vW.xz*.2); float outdoor=1.-step(-203.4,vW.z)*step(vW.z,-140.6);
    float creep=side*(1.-smoothstep(.05,.75,vW.y+.55-blotch*1.1)); float settle=smoothstep(.75,.95,vWN.y)*smoothstep(.42,.62,cFbm(vW.xz*1.3))*step(.3,vW.y);
    float saltAmount=clamp((creep*.75+settle*.7)*outdoor*${salt.toFixed(2)},0.,1.);
    diffuseColor.rgb*=mix(.74,1.14,blotch)*mix(1.,mix(.42,1.,smoothstep(0.,1.5,vW.y)),side);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.66,.6)*(.8+.3*cNoise(vW.xz*9.+vW.y*9.)),saltAmount);`,
  metalnessmap_fragment: 'roughnessFactor=mix(roughnessFactor,.95,saltAmount); metalnessFactor*=1.-saltAmount;',
});

// Sol de sel : grandes variations, zones humides sombres et cristaux qui scintillent en marchant.
export const saltFlat = (mat) => patch(mat, 'saltFlat', {
  map_fragment: /* glsl */`
    float broad=cFbm(vW.xz*.045+3.); float damp=smoothstep(.52,.72,cFbm(vW.xz*.09+20.));
    vec3 large=texture2D(map,vMapUv*.21+vec2(.3,.7)).rgb;
    diffuseColor.rgb*=mix(vec3(.80,.74,.76),vec3(1.12,1.08,1.02),broad)*(.62+large*.5); diffuseColor.rgb*=mix(1.,.68,damp);`,
  metalnessmap_fragment: 'roughnessFactor=mix(roughnessFactor,.28,damp*.75);',
  emissivemap_fragment: /* glsl */`
    vec2 grain=floor(vW.xz*70.); float seed=cHash(grain); vec3 toEye=normalize(cameraPosition-vW);
    float glint=step(.985,seed)*pow(fract(seed*91.+dot(toEye,vec3(3.,5.,4.))),18.);
    totalEmissiveRadiance+=vec3(1.6,1.25,.95)*glint*(1.-smoothstep(4.,16.,distance(cameraPosition,vW)));`,
});

// Lointains : la brume les voile à demi, pour que le relief et les ornements restent lisibles.
const CLEARER = '#ifdef USE_FOG\n vFogRay*=.6;\n#endif';
export const distant = (mat) => patch(mat, 'distant', { fog_vertex: CLEARER });

// Relief lointain : bancs épais, filets fins, ravines verticales et sel déposé sur les replats.
export const strata = (mat) => patch(mat, 'strata', {
  fog_vertex: CLEARER,
  color_fragment: /* glsl */`
    float bend=cNoise(vW.xz*.02); float layer=cNoise(vec2(vW.y*.16+bend*2.,3.)); float fine=cNoise(vec2(vW.y*.85+bend*5.,9.)); float gully=cFbm(vW.xz*.16+vW.y*.012);
    diffuseColor.rgb*=mix(.5,1.35,layer)*mix(.78,1.16,fine)*mix(.55,1.3,gully); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.66,.6),smoothstep(.5,.85,vWN.y)*.7);`,
});

// Tissu suspendu : le bas bat au vent. L'attribut uv.y vaut 1 à l'attache.
export const cloth = (mat) => patch(mat, 'cloth', {
  begin_vertex: 'float loose=pow(1.-uv.y,1.4); float gust=sin(uTime*1.7+position.x*.7+uv.y*4.)+.5*sin(uTime*3.9+position.x+uv.y*9.); transformed.z+=loose*(.12+gust*.13); transformed.x+=loose*gust*.05;',
});

// Métal porté à la main : rayures et patine en repère objet.
export const handled = (mat) => patch(mat, 'handled', {
  color_fragment: 'float wear=cFbm(vUse.zy*38.+vUse.x*20.); diffuseColor.rgb*=mix(.72,1.18,wear);',
  metalnessmap_fragment: 'roughnessFactor*=mix(.7,1.35,wear);',
});

// Voile d'énergie : visible surtout sur le contour, avec une trame qui défile.
export function veil(color, strength = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color(...color) }, power: { value: strength }, uTime: time },
    vertexShader: 'varying vec3 vN,vV,vP; void main(){ vP=position; vec4 p=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: `varying vec3 vN,vV,vP; uniform vec3 color; uniform float power,uTime; ${NOISE}
      void main(){ float rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.6); float a=atan(vP.z,vP.x);
        float bands=.5+.5*sin(vP.y*26.-uTime*4.); float flow=cNoise(vec2(a*3.,vP.y*4.-uTime*.8));
        gl_FragColor=vec4(color*(rim*1.3+rim*bands*.5+flow*flow*.16)*power,1.); }`,
  });
}

// Faisceau de lumière dans la poussière : cône ouvert, dense à la source.
export const shaft = (color, power) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { color: { value: new THREE.Color(...color) }, power: { value: power }, uTime: time },
  vertexShader: 'varying vec3 vN,vV,vP; varying float vH; void main(){ vH=uv.y; vP=(modelMatrix*vec4(position,1.)).xyz; vec4 p=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=-p.xyz; gl_Position=projectionMatrix*p; }',
  fragmentShader: `varying vec3 vN,vV,vP; varying float vH; uniform vec3 color; uniform float power,uTime; ${NOISE}
    void main(){ float soft=pow(abs(dot(normalize(vN),normalize(vV))),2.2); float dust=.65+.7*cNoise(vP.xz*1.2+vec2(vP.y-uTime*.12,uTime*.07));
      float near=smoothstep(.6,3.5,length(vV)); gl_FragColor=vec4(color*power*soft*dust*near*pow(clamp(vH,0.,1.),1.6),1.); }`,
});

// Dernière touche : rayons du soleil, vignettage, ombres froides et lumières chaudes.
export class LensPass extends ShaderPass {
  constructor(camera) {
    super({
      uniforms: { tDiffuse: { value: null }, sun: { value: new THREE.Vector3() }, seed: time },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 sun; uniform float seed; varying vec2 vUv; ${NOISE}
        void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb;
          if(sun.z>0.){ vec2 stride=(sun.xy-vUv)/30.; vec2 p=vUv+stride*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 rays=vec3(0.); float w=1.;
            for(int i=0;i<28;i++){ vec3 s=texture2D(tDiffuse,clamp(p,.001,.999)).rgb; rays+=min(max(s-1.05,0.),1.4)*w*(1.-smoothstep(.12,.34,distance(p*vec2(1.6,1.),sun.xy*vec2(1.6,1.)))); w*=.965; p+=stride; }
            c+=rays*vec3(1.,.72,.46)*.026*sun.z; }
          float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.1); c*=mix(vec3(.9,.95,1.1),vec3(1.05,1.,.95),smoothstep(.02,.7,l));
          c*=mix(.91,1.05,smoothstep(0.,.42,l)); vec2 q=vUv-.5; c*=1.-dot(q,q)*.8; gl_FragColor=vec4(c,1.); }`,
    });
    this.camera = camera;
  }

  render(...args) {
    const p = SUN.clone().multiplyScalar(500).add(this.camera.position).project(this.camera); const facing = SUN.dot(this.camera.getWorldDirection(new THREE.Vector3()));
    const edge = Math.max(Math.abs(p.x), Math.abs(p.y)); const z = this.camera.position.z; const inside = z < -141 && z > -203; this.uniforms.sun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, facing > 0 && !inside ? THREE.MathUtils.smoothstep(1.7 - edge, 0, 0.7) : 0);
    super.render(...args);
  }
}
