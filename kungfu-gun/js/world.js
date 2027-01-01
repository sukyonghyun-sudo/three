// 무대: 비 내리는 밤 골목. 구운 라이트맵 + 달빛 그림자 + 젖은 바닥 반사 + 후처리
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const TL=new THREE.TextureLoader(),GL=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const load={n:0,t:0,cb:null};const tick=()=>{load.n++;load.cb&&load.cb(load.n/load.t)};
export const tex=(n,{srgb=1,rep=0,aniso=4,ch=0}={})=>{load.t++;return new Promise((ok,no)=>TL.load(`a/${n}.webp`,t=>{t.flipY=false;if(srgb)t.colorSpace=THREE.SRGBColorSpace;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.setScalar(rep)}t.anisotropy=aniso;t.channel=ch;tick();ok(t)},undefined,()=>no(new Error('texture '+n))))};
export const glb=n=>{load.t++;return fetch(`a/${n}.json`).then(r=>{if(!r.ok)throw new Error('model '+n);return r.json()}).then(([b])=>{const t=atob(b),u=new Uint8Array(t.length);for(let i=0;i<u.length;i++)u[i]=t.charCodeAt(i);return GL.parseAsync(u.buffer,'')}).then(g=>{tick();return g.scene})};
const LM=6;
export const U={hv:{value:new THREE.Vector3(0,0,-4)},time:{value:0},warm:{value:1},rim:{value:1},np:{value:[0,1,2].map(()=>new THREE.Vector4(0,-50,0,0))},nc:{value:[0,1,2].map(()=>new THREE.Vector3())}};
// 네온: 가까운 간판 네 개가 벽·바닥·사람을 물들인다
export const neon=(m,am=1)=>{const o=m.onBeforeCompile,k=m.customProgramCacheKey;m.onBeforeCompile=(s,g)=>{o&&o.call(m,s,g);s.uniforms.uNp=U.np;s.uniforms.uNc=U.nc;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;uniform vec4 uNp[3];uniform vec3 uNc[3];').replace('#include <opaque_fragment>',`{vec3 wn=inverseTransformDirection(normalize(normal),viewMatrix),vd=normalize(cameraPosition-vWp);for(int i=0;i<3;i++){vec3 d=uNp[i].xyz-vWp;float q=dot(d,d);d*=inversesqrt(q);float w=uNp[i].w/(.8+q);float sp=max(0.,dot(wn,normalize(d+vd)));sp*=sp;sp*=sp;sp*=sp;sp*=sp;outgoingLight+=uNc[i]*w*${am.toFixed(2)}*(diffuseColor.rgb*max(0.,(dot(wn,d)+.3)/1.3)+.06*sp*(1.1-roughnessFactor));}}\n#include <opaque_fragment>`)};m.customProgramCacheKey=()=>'ne'+am+(k?k.call(m):'');return m};
// 카메라와 주인공 사이를 가리는 것은 점점이 비쳐 보이게
const FADE=(r,a)=>`{vec3 P=-vViewPosition;float q=dot(uHv,uHv),tt=dot(P,uHv)/q,rr=length(P-uHv*tt);if(tt>0.&&tt<${a}){float k=smoothstep(${r}*.55,${r},rr)+smoothstep(${a}-.12,${a},tt);if(k<.98&&fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>k+.10)discard;}}`;
const fadePatch=(m,r='.85',a='.9')=>{const o=m.onBeforeCompile;m.onBeforeCompile=(s,g)=>{o&&o.call(m,s,g);s.uniforms.uHv=U.hv;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uHv;').replace('#include <map_fragment>',FADE(r,a)+'\n#include <map_fragment>')};m.customProgramCacheKey=()=>'fd'+r+m.type+(m.__k||'');return m};
// 인물 전용 조명: 왼쪽 등불(따뜻함)·뒤쪽 달빛 테두리
const SILK=`{vec2 q=SUV*SK;vec2 g=fract(q)-.5,c=floor(q);float o=mod(c.x+c.y,2.);float r=length(g),a=atan(g.y,g.x);float fl=smoothstep(.02,-.02,abs(r-.30-.055*cos(a*(o>.5?4.:6.)))-.022)+smoothstep(.02,-.02,r-.085)+smoothstep(.02,-.02,abs(abs(g.x)+abs(g.y)-.5)-.016);float fw=max(fwidth(q.x),fwidth(q.y));fl*=smoothstep(.34,.10,fw);float lu=dot(diffuseColor.rgb,vec3(.33));float dk=smoothstep(.16,.07,lu);roughnessFactor=mix(roughnessFactor,clamp(.62-.27*fl,.3,.8),dk);diffuseColor.rgb*=1.+.55*fl*dk;}`;
export function charPatch(m,skin=0,fade=0,silk=0,na=null){m.onBeforeCompile=s=>{if(!skin&&m.metalness<.5)s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>','roughnessFactor=max(roughnessFactor,.70);\n#include <metalnessmap_fragment>');if(silk)s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',SILK.replace('SUV',m.map?'vMapUv':'vNormalMapUv').replace('SK',silk.toFixed(1))+'\n#include <metalnessmap_fragment>');
  if(skin)s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>','{float lu=dot(diffuseColor.rgb,vec3(.33));roughnessFactor=mix(.9,max(.62,roughnessFactor),smoothstep(.02,.10,lu));}\n#include <metalnessmap_fragment>');s.uniforms.uRim=U.rim;s.uniforms.uWarm=U.warm;
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uRim,uWarm;').replace('#include <opaque_fragment>',`
  {vec3 Nn=normalize(normal),Vv=normalize(vViewPosition);
   vec3 W=normalize(vec3(-.80,.50,.26)),K=normalize(vec3(.70,.42,-.62));
   float wr=${skin?'.28':'0.'};float d=max(0.,(dot(Nn,W)+wr)/(1.+wr));
   outgoingLight+=diffuseColor.rgb*vec3(1.,.88,.76)*d*${skin?'.86':'1.45'}*uWarm;float fl=max(0.,dot(Nn,Vv)*.75+.25);outgoingLight+=diffuseColor.rgb*vec3(.50,.66,.95)*fl*${skin?'.26':'.24'}*uWarm;
   ${skin?'vec3 Hh=normalize(W+Vv);outgoingLight+=vec3(1.,.86,.78)*pow(max(dot(Nn,Hh),0.),16.)*.035*uWarm;':''}
   float f=pow(1.-max(dot(Nn,Vv),0.),2.6);outgoingLight+=(diffuseColor.rgb*.9+.05)*vec3(.62,.84,1.15)*f*max(0.,dot(Nn,K)*1.1+.04)*${skin?'1.5':'2.1'}*uRim;
   ${skin?'outgoingLight+=diffuseColor.rgb*vec3(.5,.12,.06)*pow(1.-max(dot(Nn,Vv),0.),1.6)*.16;':''}
  }
  #include <opaque_fragment>`)};m.customProgramCacheKey=()=>'ch'+skin+'s'+silk;if(fade){m.__k='c'+skin;0}return neon(m,na??(skin?.25:.7))}
// ───── 네온 간판 ─────
const SG=[['여관','#ff2a1c',-4.55,3.1,17.6],['龍','#ff3a22',4.6,3.3,14.2],['다방','#35d6e6',-4.6,2.9,10.6],['전당포','#ff2a1c',4.55,3.0,5.6],['酒','#ff3a22',-4.55,3.2,2.6],['拳','#ff2a1c',4.6,3.2,-1.6],['당구장','#35d6e6',-4.6,3.0,-4.6],['夜','#ff3a22',4.55,3.2,-10.6],['대포','#ff2a1c',-4.55,3.0,-13.2]];
async function neonSigns(scene){try{await Promise.race([Promise.all([document.fonts.load("120px 'Yuji Boku'",'龍酒拳夜'),document.fonts.load("120px 'Black Han Sans'",'여관다방전당포당구장대포')]),new Promise(r=>setTimeout(r,2500))])}catch{}
  const L=SG.map(([t,c,x,y,z],i)=>{const n=t.length,h=n===1?.98:n*.66+.2,w=n===1?.98:.78,cv=document.createElement('canvas');cv.width=160*w/.78|0;cv.height=160*h/.78|0;const g=cv.getContext('2d'),W=cv.width,H=cv.height;g.fillStyle='#050507';g.fillRect(0,0,W,H);g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';const dr=(lw,col,bl)=>{g.lineWidth=lw;g.strokeStyle=col;g.shadowColor=c;g.shadowBlur=bl;g.strokeRect(11,11,W-22,H-22);for(let k=0;k<n;k++){g.font=(n===1?"150px 'Yuji Boku','Noto Serif CJK KR',serif":"112px 'Black Han Sans',sans-serif");g.strokeText(t[k],W/2,n===1?H/2+4:H*(k+.5)/n+6)}};dr(9,c,26);dr(6,c,12);dr(2.6,'#fff',4);
    const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=4;const m=new THREE.MeshBasicMaterial({map:tx,color:new THREE.Color(3.4,3.4,3.4)}),b=new THREE.Mesh(new THREE.BoxGeometry(w,h,.1),[0,0,0,0,1,1].map(k=>k?m:new THREE.MeshStandardMaterial({color:'#08080a',roughness:.5})));b.position.set(x,y,z);const a=new THREE.Mesh(new THREE.BoxGeometry(1.1,.035,.035),new THREE.MeshStandardMaterial({color:'#101114',roughness:.5,metalness:.6}));a.position.set(x+Math.sign(x)*.7,y+h*.36,z);scene.add(b,a);return{m,c:new THREE.Color(c),p:b.position,bad:i===2||i===7}});
  return p=>{const s=L.map(q=>[q,Math.hypot(q.p.x-p.x,q.p.z-p.z)]).sort((a,b)=>a[1]-b[1]),t=U.time.value;for(const q of L){q.k=q.bad?(Math.sin(t*31)*Math.sin(t*7.3)*Math.sin(t*2.1)>.28?.25:1):1;q.m.color.setScalar(3.4*q.k)}const far=s[3]?s[3][1]:99;for(let i=0;i<3;i++){const[q,d]=s[i],f=Math.min(1,Math.max(0,(far-d)/2.2));U.np.value[i].set(q.p.x*.82,q.p.y-.2,q.p.z,5.2*f*q.k);U.nc.value[i].set(q.c.r,q.c.g,q.c.b)}}}
// 머리카락: 가닥 방향을 따라 흐르는 이방성 광택
export function hairM(map){const m=charPatch(new THREE.MeshStandardMaterial({map,alphaTest:.30,side:THREE.DoubleSide,roughness:.85,envMapIntensity:.08,alphaToCoverage:true}),0,0,0,.06),o=m.onBeforeCompile,k=m.customProgramCacheKey;m.onBeforeCompile=(s,g)=>{o.call(m,s,g);s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`{vec3 dp=dFdx(-vViewPosition),dq=dFdy(-vViewPosition);float du=dFdx(vMapUv.y),dv=dFdy(vMapUv.y);vec3 T=normalize(dp*dv-dq*du+1e-6),V=normalize(vViewPosition);float sh=(diffuseColor.r-.02)*1.5;vec3 TT=normalize(T+normalize(normal)*(sh-.06));
   vec3 Ls[2];Ls[0]=normalize((viewMatrix*vec4(-.55,.75,.3,0.)).xyz);Ls[1]=normalize((viewMatrix*vec4(.5,.6,-.7,0.)).xyz);for(int i=0;i<2;i++){vec3 H=normalize(Ls[i]+V);float th=dot(TT,H),sn=sqrt(max(0.,1.-th*th));float at=smoothstep(-1.,0.,th);outgoingLight+=(vec3(.30,.33,.38)*pow(sn,160.)*.13+diffuseColor.rgb*1.5*pow(sn,26.))*at*(.25+.75*max(0.,dot(normalize(normal),Ls[i])))*(i==0?.55:.9);}}\n#include <opaque_fragment>`)};m.customProgramCacheKey=()=>'hair'+k.call(m);return m}
export async function buildWorld(R,scene,Q){
  const [env,lm,gc,gn,gr,wc,wn,pc,pn,pl,la,tc,tn,sg]=await Promise.all([glb('env'),tex('lightmap',{ch:1,aniso:2}),tex('stone_c',{rep:.333,aniso:8}),tex('stone_n',{srgb:0,rep:.333,aniso:8}),tex('stone_r',{srgb:0,rep:.333}),tex('wood_c',{rep:1}),tex('wood_n',{srgb:0,rep:1}),tex('plaster_c',{rep:.4}),tex('plaster_n',{srgb:0,rep:.4}),tex('plaque'),tex('lattice',{rep:1}),tex('tile_c',{rep:1}),tex('tile_n',{srgb:0,rep:1}),tex('signs')]);
  const S=(o)=>new THREE.MeshStandardMaterial({lightMap:lm,lightMapIntensity:LM*Math.PI*1.75,envMapIntensity:.35,...o}),C=c=>new THREE.Color(c);
  const mats={
    ground:S({map:gc,normalMap:gn,roughnessMap:gr,roughness:1,color:C('#6a707c'),normalScale:new THREE.Vector2(.9,.9),envMapIntensity:.15}),
    wood:S({map:wc,normalMap:wn,color:C('#332a28'),roughness:.74}),lacquer:S({color:C('#3a0c0a'),roughness:.52,normalMap:wn,normalScale:new THREE.Vector2(.12,.12),envMapIntensity:.8}),
    plaster:S({map:pc,normalMap:pn,color:C('#5f6268'),roughness:.9}),metal:S({color:C('#8a6530'),metalness:.85,roughness:.42}),gold:S({color:C('#c8913c'),metalness:.9,roughness:.32,envMapIntensity:1.1}),
    warm:new THREE.MeshBasicMaterial({map:la,color:new THREE.Color(.95,.62,.36)}),lattice:new THREE.MeshBasicMaterial({map:la,color:new THREE.Color(.05,.07,.11)}),paper:new THREE.MeshBasicMaterial({color:new THREE.Color(2.6,.16,.07)}),
    plaque:S({map:pl,roughness:.35,emissiveMap:pl,emissive:C('#ffb35c'),emissiveIntensity:.25}),signs:S({map:sg,roughness:.6,emissiveMap:sg,emissive:C('#ffffff'),emissiveIntensity:.16}),tile:S({map:tc,normalMap:tn,color:C('#7d8697'),roughness:.66,envMapIntensity:.25}),
    stone:S({color:C('#6a6c72'),roughness:.55}),red:S({color:C('#a3140e'),roughness:.9}),cloth:S({color:C('#4a1512'),roughness:.8,side:2})};
  let floor;env.traverse(o=>{if(o.isMesh){const n=o.material.name;if(!mats[n]){console.warn('mat',n);return}o.material=mats[n];o.receiveShadow=!['warm','lattice','paper'].includes(n);if(n==='ground')floor=o}});
  for(const k of['lacquer','gold','stone','wood','tile','signs','metal'])fadePatch(mats[k]);
  // 카메라 코앞의 등불은 화면을 가리지 않게 사라진다
  for(const k of['paper','red']){const m=mats[k];m.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <map_fragment>','{float z=1./gl_FragCoord.w,k=smoothstep(2.6,4.6,z);if(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>k)discard;diffuseColor.rgb*=mix(.3,1.,k);}\n#include <map_fragment>')};m.customProgramCacheKey=()=>'near'+m.type}
  for(const k of['ground','wood','lacquer','plaster','stone','tile','cloth','gold','metal','plaque'])neon(mats[k]);
  env.updateMatrixWorld(true);scene.add(env);const signs=await neonSigns(scene);
  // 밤하늘: 달무리, 먼 산
  const sky=new THREE.Mesh(new THREE.SphereGeometry(70,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 d;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   void main(){vec3 v=normalize(d);float a=atan(v.x,v.z);vec3 c=mix(vec3(.030,.055,.105),vec3(.006,.012,.032),smoothstep(0.,.7,v.y));vec3 m=normalize(vec3(.42,.52,-.75));float k=max(dot(v,m),0.);float cl=n(v.xz/(abs(v.y)+.25)*2.2)*.6+n(v.xz/(abs(v.y)+.25)*5.)*.4;c+=vec3(.30,.42,.62)*pow(k,26.)*(.3+.9*cl)*.55+vec3(.5,.62,.85)*pow(k,5.)*.05*cl;c+=vec3(1.9,2.1,2.4)*smoothstep(.9975,.9982,k)*(.75+.25*n(v.xy*40.));
   float mt=.10+.09*n(vec2(a*3.,1.))+.05*n(vec2(a*9.,4.));c=mix(c,vec3(.012,.020,.038),smoothstep(mt+.012,mt,v.y));gl_FragColor=vec4(c,1.);}`}));sky.frustumCulled=false;sky.renderOrder=6;scene.add(sky);
  const cr=new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType}),cc=new THREE.CubeCamera(.1,90,cr);cc.position.set(0,1.7,2);scene.add(cc);cc.update(R,scene);const pm=new THREE.PMREMGenerator(R);scene.environment=pm.fromCubemap(cr.texture).texture;cr.dispose();scene.remove(cc);
  const studio=(()=>{const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');let q=g.createLinearGradient(0,0,0,512);q.addColorStop(0,'#20262e');q.addColorStop(.46,'#0b0d11');q.addColorStop(.54,'#050507');q.addColorStop(1,'#17181b');g.fillStyle=q;g.fillRect(0,0,1024,512);const bar=(x,y,w,h,col,b=10)=>{g.shadowColor=col;g.shadowBlur=b;g.fillStyle=col;g.fillRect(x,y,w,h)};bar(90,60,230,46,'#ffffff',26);bar(520,40,300,30,'#eef6ff',22);bar(420,190,16,120,'#dff4ff');bar(700,170,12,160,'#ffffff');bar(930,170,14,90,'#c8402c',14);bar(20,220,10,70,'#b8402c',14);bar(250,210,60,60,'#ffd9a8',16);bar(560,330,260,14,'#9fb4c8',20);bar(120,350,180,10,'#ffb0a0',20);const t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;const s2=new THREE.Scene();s2.background=t;s2.backgroundIntensity=3.2;const p2=new THREE.PMREMGenerator(R);return p2.fromScene(s2).texture})();
  const K=new THREE.DirectionalLight('#9dbcff',1.5);K.castShadow=true;K.shadow.mapSize.setScalar(Q.shadow);const sc=K.shadow.camera;sc.left=-9;sc.right=9;sc.top=9;sc.bottom=-9;sc.near=1;sc.far=40;K.shadow.bias=-.0005;K.shadow.normalBias=.03;K.shadow.radius=2.5;scene.add(K,K.target);
  const F=new THREE.PointLight('#ff9a48',0,16,1.6);F.position.y=1.5;scene.add(F);
  const follow=p=>{const q=18/Q.shadow,x=Math.round(p.x/q)*q,z=Math.round(p.z/q)*q;K.target.position.set(x,0,z);K.position.set(x+7.5,14,z-9);sky.position.set(p.x,0,p.z)};follow({x:0,z:20});
  // 비
  const n=Q.rain||1400,ra=new Float32Array(n*6),rb=new Float32Array(n*2);for(let i=0;i<n;i++){const x=Math.random()*14-7,y=Math.random()*9,z=Math.random()*14-7;for(let k=0;k<2;k++){ra.set([x,y,z],i*6+k*3);rb[i*2+k]=k}}const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.BufferAttribute(ra,3));rg.setAttribute('e',new THREE.BufferAttribute(rb,1));
  const rain=new THREE.LineSegments(rg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:U.time,c:{value:new THREE.Vector3()}},vertexShader:'attribute float e;uniform float t;uniform vec3 c;varying float a;void main(){vec3 p=position;p.y=mod(p.y-t*13.,9.);p.x=mod(p.x-c.x+7.,14.)-7.+c.x;p.z=mod(p.z-c.z+7.,14.)-7.+c.z;p+=vec3(-.02,-1.,.015)*e*.42;a=(1.-e*.9);vec4 m=viewMatrix*vec4(p,1.);a*=smoothstep(.4,2.,-m.z);gl_Position=projectionMatrix*m;}',fragmentShader:'varying float a;void main(){gl_FragColor=vec4(vec3(.5,.62,.85)*a*.17,1.);}'}));rain.frustumCulled=false;rain.userData.noref=1;scene.add(rain);
  // 바닥에 튀는 빗방울
  const m2=Q.rain?260:420,sa=new Float32Array(m2*3);for(let i=0;i<m2;i++){sa[i*3]=Math.random()*12-6;sa[i*3+1]=Math.random();sa[i*3+2]=Math.random()*12-6}const sg2=new THREE.BufferGeometry();sg2.setAttribute('position',new THREE.BufferAttribute(sa,3));
  const spl=new THREE.Points(sg2,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:U.time,c:rain.material.uniforms.c,h:{value:900}},vertexShader:'uniform float t,h;uniform vec3 c;varying float k;float r(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}void main(){float q=t*2.6+position.y*9.;k=fract(q);float s=floor(q);vec3 p=vec3(r(vec2(s,position.x))*12.-6.,.012,r(vec2(position.z,s))*12.-6.)+vec3(c.x,0.,c.z);p.x=clamp(p.x,-6.,6.);vec4 m=viewMatrix*vec4(p,1.);gl_PointSize=(.02+.13*k)*h/-m.z;gl_Position=projectionMatrix*m;}',fragmentShader:'varying float k;void main(){vec2 p=(gl_PointCoord-.5)*vec2(1.,2.6);float r=length(p);float a=smoothstep(.5,.44,r)*smoothstep(.30,.42,r)*(1.-k);gl_FragColor=vec4(vec3(.55,.68,.95)*a*.38,1.);}'}));spl.frustumCulled=false;spl.userData.noref=1;spl.renderOrder=3;scene.add(spl);
  const upd=(p,cam)=>{follow(p);signs(p);rain.material.uniforms.c.value.copy(cam)};
  // 마루 반사
  const refl={on:Q.refl,rt:null};
  const tm=new THREE.Matrix4(),vc=new THREE.PerspectiveCamera(),un={tR:{value:null},uTM:{value:tm},uRe:{value:Q.refl?1:0}};
  refl.rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType});un.tR.value=refl.rt.texture;
  mats.ground.onBeforeCompile=s=>{Object.assign(s.uniforms,un);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uTM;varying vec4 vR;').replace('#include <project_vertex>','#include <project_vertex>\nvR=uTM*modelMatrix*vec4(transformed,1.);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tR;uniform float uRe;varying vec4 vR;').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular*.2,vec3(1.1));').replace('#include <opaque_fragment>',`
    if(uRe>.5){vec2 q=vR.xy/vR.w;vec3 Vv=normalize(vViewPosition);float fr=.028+.50*pow(1.-max(dot(normalize(vNormal),Vv),0.),4.);vec2 o=(normal.xy-normalize(vNormal).xy)*.035;float ro=roughnessFactor;
     vec3 c=vec3(0.);float w=0.;for(int i=-3;i<=3;i++){float k=exp(-float(i*i)*.18);float y=float(i)*ro*.011;c+=texture2D(tR,q+o+vec2(y*.25,y)).rgb*k;w+=k;}c=min(c/w,vec3(4.));
     outgoingLight+=c*fr*clamp(1.25-ro*1.5,0.,1.)*1.5;}
    #include <opaque_fragment>`)};
  const sz=new THREE.Vector2();
  refl.render=(cam)=>{if(!un.uRe.value)return;R.getDrawingBufferSize(sz);const k=Q.reflK,w=Math.max(64,sz.x*k|0),h=Math.max(64,sz.y*k|0);if(refl.rt.width!==w||refl.rt.height!==h)refl.rt.setSize(w,h);
    vc.matrixAutoUpdate=false;vc.matrixWorldAutoUpdate=false;const e=cam.matrixWorld.elements,f=vc.matrixWorld;f.copy(cam.matrixWorld);const g=f.elements;
    g[1]=-e[1];g[5]=-e[5];g[9]=-e[9];g[13]=-e[13]; // y반전
    g[4]*=-1;g[5]*=-1;g[6]*=-1; // 오른손 좌표계 유지 → 화면 상하 반전
    vc.matrixWorldInverse.copy(f).invert();vc.projectionMatrix.copy(cam.projectionMatrix);vc.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    // y<0 잘라내기 (사선 근평면)
    const pl=new THREE.Plane(new THREE.Vector3(0,1,0),.01).applyMatrix4(vc.matrixWorldInverse),c4=new THREE.Vector4(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant),pm=vc.projectionMatrix.elements,q=new THREE.Vector4((Math.sign(c4.x)+pm[8])/pm[0],(Math.sign(c4.y)+pm[9])/pm[5],-1,(1+pm[10])/pm[14]);c4.multiplyScalar(2/c4.dot(q));
    tm.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(cam.projectionMatrix).multiply(vc.matrixWorldInverse);
    pm[2]=c4.x;pm[6]=c4.y;pm[10]=c4.z+1;pm[14]=c4.w;
    floor.visible=false;const pr=R.getRenderTarget();R.setRenderTarget(refl.rt);R.clear();R.render(scene,vc);R.setRenderTarget(pr);floor.visible=true};
  return{studio,env,K,F,refl,mats,upd,rainC:rain.material.uniforms.c,setRefl:v=>un.uRe.value=v?1:0}
}
// ───── 후처리 ─────
export class Post{
  constructor(R,Q){this.R=R;this.Q=Q;const H={type:THREE.HalfFloatType};this.a=new THREE.WebGLRenderTarget(4,4,{...H,samples:Q.msaa,depthTexture:new THREE.DepthTexture(4,4,THREE.UnsignedIntType)});this.d=[0,1].map(()=>new THREE.WebGLRenderTarget(4,4,{...H,depthBuffer:false}));this.b=[0,1,2,3].map(()=>new THREE.WebGLRenderTarget(4,4,{...H,depthBuffer:false}));
    this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.q.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.q);
    const vs='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';const M=(f,un)=>new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:f,uniforms:un,depthTest:false,depthWrite:false});
    this.dn=M(`varying vec2 u;uniform sampler2D t;uniform vec2 p;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 s=min(texture2D(t,u+o*p).rgb,vec3(12.));if(th>0.){float l=max(s.r,max(s.g,s.b));s*=smoothstep(th,th*2.2,l);}c+=s;}gl_FragColor=vec4(c*.25,1.);}`,{t:{value:null},p:{value:new THREE.Vector2()},th:{value:0}});
    this.bl=M(`varying vec2 u;uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+p*1.385).rgb+texture2D(t,u-p*1.385).rgb)*.316;c+=(texture2D(t,u+p*3.23).rgb+texture2D(t,u-p*3.23).rgb)*.0702;gl_FragColor=vec4(c,1.);}`,{t:{value:null},p:{value:new THREE.Vector2()}});
    this.un={t:{value:null},b0:{value:null},b1:{value:null},res:{value:new THREE.Vector2()},time:U.time,focus:{value:0},desat:{value:0},hurt:{value:0},flash:{value:0},fade:{value:0},bars:{value:0},dt:{value:null},db:{value:null},nf:{value:new THREE.Vector2(.08,120)},df:{value:new THREE.Vector3(4,0,0)},ctr:{value:new THREE.Vector2(.5,.5)}};
    this.fin=M(`varying vec2 u;uniform sampler2D t,b0,b1,db;uniform highp sampler2D dt;uniform vec2 res,ctr,nf;uniform vec3 df;uniform float time,focus,desat,hurt,flash,fade,bars;
      vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(b*x,0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 d=u-ctr;float r=length(d*vec2(res.x/res.y,1.)*(res.y>res.x?1.:.8));vec3 c;
       float ca=.0011+.004*hurt+.0035*focus;c=vec3(texture2D(t,u+d*ca).r,texture2D(t,u).g,texture2D(t,u-d*ca).b);
       if(df.y>0.){float zb=texture2D(dt,u).r*2.-1.,z=2.*nf.x*nf.y/(nf.y+nf.x-zb*(nf.y-nf.x));float dd=1./df.x-1./max(z,.1);float co=clamp(((dd>0.?dd:-dd*.30)-df.z)*df.y,0.,1.);c=mix(c,texture2D(db,u).rgb,smoothstep(0.,1.,co));}
       if(focus>.01){vec3 s=c;for(int i=1;i<7;i++){s+=texture2D(t,u-d*focus*.022*float(i)*smoothstep(.12,.55,r)).rgb;}c=s/7.;}
       vec3 g0=texture2D(b0,u).rgb,g1=texture2D(b1,u).rgb;c+=g0*.34+g1*.40;
       {float h1=max(g1.r,max(g1.g,g1.b));c+=vec3(.16,.035,.010)*smoothstep(.25,2.2,h1);}              // 필름 헐레이션
       c*=1.62;
       // 필름 현상: 밝은 곳은 바래고(불꽃 심지는 희게), 그늘은 청록, 피부·불빛은 따뜻하게
       {float pk=max(c.r,max(c.g,c.b));c=mix(c,vec3(pk),.34*smoothstep(3.,14.,pk));}
       float l0=dot(c,vec3(.25,.62,.13));float hs=(max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)))/(max(c.r,max(c.g,c.b))+.02);
       c=max(vec3(0.),mix(vec3(l0),c,mix(.60,1.06,smoothstep(.45,.95,hs))*(1.-desat)));
       c=aces(c*1.18);c=pow(c,vec3(1./2.2));
       float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*c*(3.-2.*c),.55);
       c+=vec3(-.012,.004,.018)*(1.-smoothstep(0.,.45,l))+vec3(.020,.006,-.020)*smoothstep(.35,.9,l);c=max(c,0.);
       c*=1.-.40*smoothstep(.40,1.05,r);c=mix(c,vec3(.42,.02,.01)*(.4+l),hurt*smoothstep(.15,.9,r));
       c+=flash*vec3(1.,.94,.85);c+=(h(u*res+fract(time)*61.)-.5)*.036;c*=(1.-fade)*step(bars,min(u.y,1.-u.y));gl_FragColor=vec4(c,1.);}`,this.un);}
  size(w,h){this.a.setSize(w,h);const k=[4,4,12,12];this.d.forEach(r=>r.setSize(Math.max(2,w/3|0),Math.max(2,h/3|0)));this.b.forEach((r,i)=>r.setSize(Math.max(2,w/k[i]|0),Math.max(2,h/k[i]|0)));this.un.res.value.set(w,h)}
  pass(m,rt){this.q.material=m;this.R.setRenderTarget(rt);this.R.render(this.sc,this.cam)}
  render(scene,cam){const R=this.R,[b0,b1,b2,b3]=this.b;R.setRenderTarget(this.a);R.clear();R.render(scene,cam);
    const D=(s,d,th)=>{this.dn.uniforms.t.value=s.texture;this.dn.uniforms.p.value.set(1/s.width,1/s.height);this.dn.uniforms.th.value=th;this.pass(this.dn,d)},B=(s,d,x,y)=>{this.bl.uniforms.t.value=s.texture;this.bl.uniforms.p.value.set(x/s.width,y/s.height);this.pass(this.bl,d)};
    D(this.a,b0,.85);B(b0,b1,1,0);B(b1,b0,0,1);D(b0,b2,0);B(b2,b3,1,0);B(b3,b2,0,1);B(b2,b3,2,0);B(b3,b2,0,2);
    const un=this.un;if(this.nodof)un.df.value.y=0;if(un.df.value.y>0){const[q,p]=this.d;D(this.a,q,0);B(q,p,1.5,0);B(p,q,0,1.5);un.db.value=q.texture;un.dt.value=this.a.depthTexture}
    this.un.t.value=this.a.texture;this.un.b0.value=b0.texture;this.un.b1.value=b2.texture;this.pass(this.fin,null)}
}
