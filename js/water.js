/**
 * water.js — 動態水面、瀑布、噴泉水花與降雨（自訂 GLSL 著色器）
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three';
import { riverX, riverLevel, ground, height, damWeight, DAM_Z, PONDS, CHANNELS, pondDist, clamp, lerp, smooth, rng, inCity } from './terrain.js';

/** 製作可無縫拼接的水波法線貼圖 */
function waveTexture(n = 256) {
  const r = rng(11), waves = [], H = new Float32Array(n * n);
  for (let i = 0; i < 46; i++) { const f = 2 + Math.floor(r() * 15), a = r() * Math.PI * 2, kx = Math.round(Math.cos(a) * f), ky = Math.round(Math.sin(a) * f); waves.push([kx, ky, r() * 6.28, 1 / Math.pow(Math.hypot(kx, ky) + 1, 1.15)]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let h = 0; for (const [kx, ky, p, a] of waves) h += a * Math.sin((kx * x + ky * y) / n * 6.28318 + p); H[y * n + x] = h; }
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const h = H[y * n + x], dx = H[y * n + (x + 1) % n] - h, dy = H[((y + 1) % n) * n + x] - h, i = (y * n + x) * 4;
    d[i] = clamp(0.5 + dx * 2.2) * 255; d[i + 1] = clamp(0.5 + dy * 2.2) * 255; d[i + 2] = clamp(0.5 + h * 0.22) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

const FOG = `float fogF(float d){ return smoothstep(uFog.x,uFog.y,d); }`;

/** 收集頂點的小工具 */
class Builder {
  constructor() { this.p = []; this.d = []; this.data = []; this.f = []; this.i = []; }
  v(x, y, z, depth, foam, clean, dam, storm, fx, fz) { this.p.push(x, y, z); this.d.push(depth); this.data.push(foam, clean, dam, storm); this.f.push(fx, fz); return this.p.length / 3 - 1; }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(this.d, 1));
    g.setAttribute('aData', new THREE.Float32BufferAttribute(this.data, 4)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(this.f, 2)); g.setIndex(this.i); return g;
  }
}

function waterGeometry() {
  const b = new Builder();
  // 1. 溪流主河道
  const rows = []; for (let z = -470; z < 600; z += 2.5) rows.push(z); rows.push(DAM_Z - 0.05, DAM_Z + 0.05); for (let z = 600; z < 1400; z += 40) rows.push(z); for (let z = -1400; z < -470; z += 40) rows.push(z); rows.sort((a, c) => a - c);
  const cross = [-11.5, -9.5, -8, -6, -3, 0, 3, 6, 8, 9.5, 11.5]; let prev = null;
  for (const z of rows) {
    const tx = (riverX(z + 1) - riverX(z - 1)) / 2, tl = Math.hypot(tx, 1), after = z > DAM_Z ? Math.exp(-(z - DAM_Z) / 9) : 0;
    const clean = z < -168 ? 0.6 : z < 78 ? 0.8 : z < 378 ? 0.76 : 0.92;
    const row = cross.map(s => { const y = riverLevel(z), dep = y - height(s, z), sp = 1.5 * (1 - Math.pow(Math.abs(s) / 13, 2)) * (1 - 0.55 * damWeight(z)); return b.v(riverX(z) + s, y, z, dep, 0.06, clean, after > 0.01 ? -after : damWeight(z), 0.7, tx / tl * sp, sp / tl); });
    if (prev) for (let k = 0; k < cross.length - 1; k++) b.i.push(prev[k], row[k], prev[k + 1], prev[k + 1], row[k], row[k + 1]);
    prev = row;
  }
  // 2. 濕地與滯洪池
  for (const p of PONDS) {
    const st = 2.4, na = Math.ceil(p.a * 1.2 / st), nb = Math.ceil(p.b * 1.2 / st), id = {}, dd = {};
    for (let j = -nb; j <= nb; j++) for (let i = -na; i <= na; i++) {
      const s = p.s + i * st, z = p.z + j * st, d = pondDist(p, s, z), key = i + '_' + j; dd[key] = d;
      id[key] = b.v(riverX(z) + s, p.level, z, p.level - height(s, z), 0, p.clean, 0, p.storm, 0.05, 0.16);
    }
    for (let j = -nb; j < nb; j++) for (let i = -na; i < na; i++) {
      const A = i + '_' + j, B = (i + 1) + '_' + j, D = i + '_' + (j + 1), E = (i + 1) + '_' + (j + 1);
      if (Math.min(dd[A], dd[B], dd[D], dd[E]) > 2.6) continue; b.i.push(id[A], id[D], id[B], id[B], id[D], id[E]);
    }
  }
  // 3. 渠道、礫間水道、疊水
  for (const c of CHANNELS) {
    let pr = null;
    for (let k = 0; k < c.pts.length - 1; k++) {
      const P = c.pts[k], Q = c.pts[k + 1], len = Math.hypot(Q[0] - P[0], Q[1] - P[1]), n = Math.max(1, Math.ceil(len / 2.2)), slope = (P[2] - Q[2]) / len;
      for (let i = pr ? 1 : 0; i <= n; i++) {
        const t = i / n, s = lerp(P[0], Q[0], t), z = lerp(P[1], Q[1], t), y = lerp(P[2], Q[2], t);
        const dx = (Q[0] - P[0]) / len, dz = (Q[1] - P[1]) / len, fall = clamp(slope * 2.2), sp = c.id === 'canal' ? 1.2 : 1.1 + fall * 2.5;
        const row = [-0.62, -0.3, 0, 0.3, 0.62].map(u => { const S = s - dz * u * c.w, Z = z + dx * u * c.w; let dep = y - height(S, Z); if ((Math.abs(s) < 8.2 && z > -400) || PONDS.some(p => pondDist(p, s, z) < -1.2)) dep = -1; /* 匯入處淡出，避免接縫 */ return b.v(riverX(Z) + S, y, Z, dep, Math.max(fall, c.stone ? 0.35 : c.gravel ? 0.16 : 0.04), c.clean, c.id === 'inlet' ? smooth(40, 12, s) : 0, c.storm ?? (c.id === 'inlet' || c.id === 'gravel' ? 0.3 : 0.05), dx * sp, dz * sp); });
        if (pr) for (let q = 0; q < 4; q++) b.i.push(pr[q], pr[q + 1], row[q], row[q], pr[q + 1], row[q + 1]);
        pr = row;
      }
    }
  }
  return b.geo();
}

export class Water {
  constructor(U) {
    this.U = U; this.tex = waveTexture(); this.group = new THREE.Group();
    this.uniforms = { ...U, uWave: { value: this.tex } };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `
        attribute float aDepth; attribute vec4 aData; attribute vec2 aFlow; uniform float uDam,uStorm,uTime,uFlood;
        varying vec3 vW; varying float vD; varying vec4 vData; varying vec2 vF;
        void main(){ vec3 p=position; float up=max(aData.z,0.)*uDam*1.3+aData.w*uStorm+step(.65,aData.w)*uFlood*1.55; p.y+=up+sin(p.x*.55+uTime*1.3)*cos(p.z*.42-uTime)*.025;
          vW=p; vD=aDepth+up; vData=aData; vData.x+=max(-aData.z,0.)*.95*uDam; /* 壩後白沫隨橡皮壩升降 */ vF=aFlow; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `
        uniform sampler2D uWave; uniform float uTime,uEra,uStorm,uNight; uniform vec3 uSunDir,uSunCol,uSkyTop,uSkyHor,uFogCol; uniform vec2 uFog;
        varying vec3 vW; varying float vD; varying vec4 vData; varying vec2 vF; ${FOG}
        void main(){
          vec2 p=vW.xz; vec2 fl=vF*(1.+uStorm*.9); float ph=uTime*.32; float a=fract(ph), b=fract(ph+.5); float w=abs(a-.5)*2.;
          vec3 n1=texture2D(uWave,(p-fl*a*3.1)*.085).xyz, n2=texture2D(uWave,(p-fl*b*3.1)*.085+.37).xyz; vec3 q=mix(n1,n2,w);
          vec3 m1=texture2D(uWave,(p-fl*a*3.1)*.31).xyz, m2=texture2D(uWave,(p-fl*b*3.1)*.31+.61).xyz; vec3 m=mix(m1,m2,w);
          vec3 dt=texture2D(uWave,p*.03+vec2(uTime*.006,-uTime*.004)).xyz;
          vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; float amp=(.55+uStorm*.6+vData.x*.8)/(1.+dist*.008);
          vec2 g=((q.xy-.5)*1.1+(m.xy-.5)*.75+(dt.xy-.5)*.4)*amp; vec3 N=normalize(vec3(-g.x,1.,-g.y));
          float deep=smoothstep(0.,1.9,vD);
          float clean=smoothstep(.05,.95,uEra)*vData.y; clean*=1.-uStorm*.5;
          vec3 good=mix(vec3(.17,.33,.22),vec3(.022,.15,.145),deep), mid=mix(vec3(.17,.19,.07),vec3(.06,.10,.045),deep), bad=mix(vec3(.075,.06,.03),vec3(.018,.015,.012),deep);
          vec3 stormC=vec3(.20,.14,.07);
          vec3 body=clean<.5?mix(bad,mid,clean*2.):mix(mid,good,clean*2.-1.); body=mix(body,stormC,uStorm*.55);
          float F=.03+.97*pow(1.-max(dot(N,V),0.),4.); vec3 R=reflect(-V,N); vec3 sky=mix(uSkyHor,uSkyTop,smoothstep(0.,.55,R.y));
          sky*=mix(.55,1.,smoothstep(.02,.28,R.y+dt.z*.12)); // 低角度反射到岸邊樹影
          vec3 c=mix(body,sky,F*mix(.45,.85,clean));
          float sp=pow(max(dot(R,uSunDir),0.),240.)*2.6+pow(max(dot(R,uSunDir),0.),30.)*.16; c+=uSunCol*sp*(1.-uStorm*.85)*mix(.35,1.,clean);
          float fn=q.z*.55+m.z*.55; float shore=(1.-smoothstep(.0,.26,vD))*.55; float foam=smoothstep(.72-.62*vData.x-shore*.3,.98-.45*vData.x,fn+vData.x*.18);
          foam=max(foam*clamp(vData.x*1.5+shore+uStorm*.2,0.,1.),0.); vec3 fc=mix(vec3(.34,.29,.17),vec3(.86,.93,.93),clamp(clean*1.5,0.,1.)); c=mix(c,fc,foam*.88); c*=1.-.62*uNight*(1.-F*.6);
          // 過去：油膜與泡沫浮渣
          float scum=smoothstep(.56,.70,dt.z*.62+q.z*.42)*(1.-smoothstep(.12,.5,uEra)); c=mix(c,vec3(.27,.24,.15)*(.7+m.z*.5),scum*.75);
          float film=(1.-smoothstep(.1,.45,uEra))*F; c+=film*.035*smoothstep(.5,.62,dt.z)*(.5+.5*cos(6.28*(dt.z*2.6+vec3(0.,.33,.67))));
          float al=mix(mix(.5,.95,deep),.97,1.-clean); al=max(al,foam); al*=smoothstep(-.02,.08,vD);
          c=mix(c,uFogCol,fogF(dist)); gl_FragColor=vec4(c,al);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const mesh = new THREE.Mesh(waterGeometry(), this.material); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = 'water'; this.group.add(mesh);
    this.fallMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; varying vec3 vW; attribute float aL; varying float vL; void main(){ vUv=uv; vL=aL; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform sampler2D uWave; uniform float uTime,uEra,uNight; uniform vec3 uFogCol; uniform vec2 uFog; varying vec2 vUv; varying vec3 vW; varying float vL; ${FOG}
        void main(){ float t=uTime; float a=texture2D(uWave,vec2(vUv.x*.21,vUv.y*.055-t*.17)).z, b=texture2D(uWave,vec2(vUv.x*.55+.3,vUv.y*.10-t*.27)).z;
          float n=a*.6+b*.6; float s=smoothstep(.38,.8,n); vec3 cl=mix(vec3(.22,.42,.42),vec3(.92,.97,.98),s); vec3 bd=mix(vec3(.06,.05,.03),vec3(.36,.31,.2),s);
          vec3 c=mix(bd,cl,smoothstep(.15,.7,uEra))*(1.-.78*uNight); float al=.5+.5*s; al*=smoothstep(0.,.06,vL)*mix(1.,smoothstep(1.,.9,vL),.5);
          c=mix(c,uFogCol,fogF(length(cameraPosition-vW))); gl_FragColor=vec4(c,al);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    this.sprays = [];
  }

  /** 垂直水幕：寬 w、落差 h，往 +z 方向拋出 out */
  fall(w, h, out = 0.7) {
    const nx = Math.max(4, Math.ceil(w)), ny = 10, p = [], uv = [], l = [], id = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const t = j / ny, u = i / nx - 0.5; p.push(u * w, -h * t * t, out * t + 0.06 * Math.sin(i * 2.3)); uv.push(u * w, t * h * 1.6); l.push(t); if (i < nx && j < ny) { const o = j * (nx + 1) + i; id.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aL', new THREE.Float32BufferAttribute(l, 1)); g.setIndex(id);
    const m = new THREE.Mesh(g, this.fallMat); m.renderOrder = 3; return m;
  }

  /** 噴泉 / 水霧粒子。emit(i, rand) 回傳 {o:[x,y,z], v:[vx,vy,vz], life, size} */
  spray(count, emit, { gravity = 9, opacity = 0.75 } = {}) {
    const r = rng(count + this.sprays.length * 77), o = [], v = [], a = [];
    for (let i = 0; i < count; i++) { const e = emit(i, r); o.push(...e.o); v.push(...e.v); a.push(e.life, r(), e.size); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(a, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: { ...this.U, uG: { value: gravity }, uO: { value: opacity }, uOn: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 aV,aL; uniform float uTime,uG,uOn,uPx; varying float vA; void main(){ float k=fract(uTime/aL.x+aL.y), t=k*aL.x; vec3 p=position+aV*t*uOn; p.y-=.5*uG*t*t*uOn;
        vA=(1.-k)*smoothstep(0.,.08,k)*uOn; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(aL.z*(1.+k*1.6)*uPx/-m.z,60.); }`,
      fragmentShader: `uniform float uO,uNight; uniform vec3 uSkyHor; varying float vA; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.12,d)*vA*uO; if(a<.01) discard; gl_FragColor=vec4(mix(vec3(.95),uSkyHor,.25)*(1.-.68*uNight),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 4; this.sprays.push(pts); return pts;
  }
  mist(w, n = 60, size = 0.5) { return this.spray(n, (i, r) => ({ o: [(r() - 0.5) * w, 0, r() * 0.8], v: [(r() - 0.5) * 0.9, 0.8 + r() * 1.6, r() * 1.2], life: 0.7 + r() * 0.8, size: size * (0.5 + r()) }), { gravity: 3, opacity: 0.4 }); }

  /** 雨絲：跟隨鏡頭 */
  rain(n) {
    const p = [], e = [], r = rng(3); for (let i = 0; i < n; i++) { const x = r() * 90, y = r() * 50, z = r() * 90; p.push(x, y, z, x, y, z); e.push(0, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: this.U, transparent: true, depthWrite: false,
      vertexShader: `attribute float aE; uniform float uTime; varying float vA; void main(){ vec3 b=vec3(90.,50.,90.), o=cameraPosition-b*.5; vec3 p=position; p.y-=uTime*46.; p.x+=uTime*5.; p=mod(p-o,b)+o; p.y+=aE*1.5; p.x-=aE*.16; vA=1.-aE*.8; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float uStorm; varying float vA; void main(){ gl_FragColor=vec4(.78,.84,.88,vA*.42*uStorm); }`
    });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 6; l.visible = false; return l;
  }
}

/** 天空：漸層、太陽、緩慢飄動的雲 */
export function buildSky(U) {
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uSunDir,uSunCol,uSkyTop,uSkyHor; uniform float uTime,uStorm,uEra,uNight;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.; a*=.5; } return s; }
      void main(){ vec3 d=normalize(vD); vec3 c=mix(uSkyHor,uSkyTop,smoothstep(-.02,.36,d.y)); float s=max(dot(d,uSunDir),0.); c+=uSunCol*(pow(s,900.)*5.+pow(s,14.)*.13)*(1.-uStorm*.95);
        if(d.y>.015){ vec2 p=d.xz/(d.y+.12)*1.15+uTime*.004; float k=fb(p), sh=fb(p+uSunDir.xz*.13); float cov=mix(.52,.22,uStorm); float a=smoothstep(cov,cov+.24,k)*smoothstep(.015,.16,d.y); vec3 cc=mix(vec3(1.02),vec3(.62,.69,.76),clamp((sh-.35)*1.7,0.,1.)); cc=mix(cc,vec3(.24,.27,.30),uStorm*.85); cc=mix(cc*vec3(.92,.85,.70),cc,uEra); cc=mix(cc,vec3(.05,.07,.12),uNight*.93); c=mix(c,cc,a*mix(0.,.88,smoothstep(.0,.24,d.y))); }
        if(uNight>.01&&d.y>.02){ vec2 q=d.xz/(d.y+.35)*70.; vec2 id=floor(q), f=fract(q)-.5; float r=h(id); float st=step(.93,r)*smoothstep(.16,.02,length(f-(vec2(h(id+3.),h(id+9.))-.5)*.6)); c+=st*(.6+.4*sin(uTime*2.+r*90.))*uNight*(1.-uStorm)*smoothstep(.02,.2,d.y); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); s.frustumCulled = false; s.renderOrder = 1; /* 最後才畫，只計算沒被遮住的天空 */ return s;
}
