import * as THREE from 'three';
import {buildWorld,Post,tex,glb,charPatch,hairM,load,U} from './world.js';
import {FX,Props} from './fx.js';
import {Robe,Pony} from './robe.js';
import {Actor,Moves,wrap,io} from './actor.js';
import {V,clamp,D} from './rig.js';
import {makeStyle} from './style.js';
import {S as snd,init as audio,mute,music} from './sound.js';
const $=i=>document.getElementById(i),R=Math.random,rr=(a,b)=>a+(b-a)*R(),d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),yawTo=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z),dirOf=y=>V(Math.sin(y),0,Math.cos(y));
const mob=matchMedia('(pointer:coarse)').matches,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const Q={shadow:mob?1024:2048,refl:true,reflK:mob?.34:.45,msaa:4,dpr:Math.min(devicePixelRatio||1,mob?1.75:1.5),k:1,rain:mob?900:1500};
// 공격: 모션, 시작점, 재생 속도
// 공격을 누르고 있으면 이어지는 초식 (주먹마다 총이 나가고, 사이사이 발이 나간다)
const STR=[['p2',.2,1.6],['p4',.22,1.6],['k3',.08,1.5],['p3',.06,1.65],['k2',.08,1.5],['p6',.04,1.6],['p7',.05,1.75],['fly',.06,1.2]];
const KICK=[['k3m',.08,1.5],['k2',.08,1.5],['k5',.10,1.35],['k3',.08,1.5],['k1',.06,1.5],['fly',.06,1.2]];
const ZONE=[{z:8.9,n:14,max:4,gun:0,atk:1,m:1,t:'비 오는 골목',q:'18대째 이어온 권법이다. 총은, 18대인 내가 넣었다.'},{z:-6.6,n:24,max:5,gun:.3,atk:2,m:2,t:'붉은 등불',q:'주먹은 거짓말을 하지 않는다. 총은 더 솔직하다.'},{z:-18.4,n:28,max:5,gun:.3,atk:2,m:2,t:'본거지',q:'사부님의 원수를 갚으러 왔다. 사부님은 아직 정정하시다.',boss:1}];
let R3,scene,cam,W,post,fx,A,H,boss,PR;const POOL=[],SHOT=[];
const G={st:'load',t:0,zone:0,left:0,en:[],shake:0,foc:0,cin:null,slow:0,ts:1,slowTo:1,stat:{},seen:{},kp:V(),atk:0};
const C={yaw:Math.PI,yv:0,pitch:.16,dist:4.2,p:V(0,1.6,26),l:V(0,1.2,20),f:V(),free:0,pv:V(),lv:V()};
const IN={atk:0,tap:0,kick:0,roll:0,ult:0};
async function boot(){
  const cv=$('c');R3=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',stencil:false});R3.shadowMap.enabled=true;R3.shadowMap.type=THREE.PCFSoftShadowMap;R3.shadowMap.autoUpdate=false;R3.toneMapping=THREE.NoToneMapping;
  scene=new THREE.Scene();scene.fog=new THREE.FogExp2('#0a0d14',.034);cam=new THREE.PerspectiveCamera(50,1,.08,120);load.cb=k=>$('bar').style.transform=`scaleX(${k})`;
  const pW=buildWorld(R3,scene,Q),kinds=['hero','suit','pony','boss'],T={},jobs=[];let pr,mv;
  for(const k of kinds){jobs.push(glb(k).then(s=>T[k]=s));for(const p of['body','head'])jobs.push(tex(`${k}_${p}_c`,{aniso:8}).then(t=>T[`${k}_${p}_c`]=t),tex(`${k}_${p}_n`,{srgb:0}).then(t=>T[`${k}_${p}_n`]=t));jobs.push(tex(`${k}_body_o`,{srgb:0}).then(t=>T[k+'_o']=t));if(k!=='boss'&&k!=='hero')jobs.push(tex(k+'_op').then(t=>T[k+'_op']=t))}
  for(const[n,o]of[['engr_n',{srgb:0,rep:1}],['wgrip_c',{rep:1}],['wgrip_n',{srgb:0,rep:1}]])jobs.push(tex(n,{aniso:8,...o}).then(t=>T[n]=t));jobs.push(tex('flash',{srgb:0}).then(t=>T.flash=t),tex('smoke',{srgb:0}).then(t=>T.smoke=t));jobs.push(tex('hair',{aniso:8}).then(t=>T.hair=t));jobs.push(glb('props').then(s=>pr=s),fetch('a/moves.json').then(r=>r.json()).then(j=>mv=new Moves(j)),fetch('a/lod.json').then(r=>r.json()).then(j=>LOJ=j));await Promise.all(jobs);W=await pW;post=new Post(R3,Q);
  const M=(o,sk,fd,si)=>charPatch(new THREE.MeshStandardMaterial({envMapIntensity:1.1,...o}),sk,fd,si),tint={suit:[.60,.60,.62],boss:[.66,.64,.62],pony:[.8,.8,.82]};
  for(const k of kinds)T[k].traverse(o=>{if(!o.isMesh)return;const n=o.material.name,f=k==='suit'||k==='pony';o.material=n.startsWith('body')?M({map:T[k+'_body_c'],normalMap:T[k+'_body_n'],roughnessMap:T[k+'_o'],roughness:1,metalness:0,envMapIntensity:.45,color:tint[k]?new THREE.Color(...tint[k]):k==='hero'?new THREE.Color(1.22,1.2,1.25):'#fff'},0,f):n.startsWith('head')?M({map:T[k+'_head_c'],normalMap:T[k+'_head_n'],roughness:.62,envMapIntensity:.4},1,f):n.startsWith('hair')?hairM(T.hair):M({map:T[k+'_op'],alphaTest:.35,side:2,roughness:.6,alphaToCoverage:true})});
  const pm={steel:M({color:'#8d939b',metalness:1,roughness:.24,normalMap:T.engr_n,normalScale:new THREE.Vector2(.55,.55),envMap:W.studio,envMapIntensity:1.5}),gripw:M({map:T.wgrip_c,normalMap:T.wgrip_n,normalScale:new THREE.Vector2(.6,.6),roughness:.38}),brass:M({color:'#c98f3a',metalness:1,roughness:.24,envMap:W.studio,envMapIntensity:1.3}),bore:M({color:'#050505',roughness:.8}),blade:M({color:'#c9ced6',metalness:1,roughness:.17,envMap:W.studio,envMapIntensity:1.3}),wrap:M({color:'#1c1010',roughness:.9}),tassel:M({color:'#a8120c',roughness:.85}),shaft:M({color:'#3a140b',roughness:.4})};
  const bm={...pm,steel:M({color:'#3a3d45',metalness:1,roughness:.26,normalMap:T.engr_n,normalScale:new THREE.Vector2(.5,.5),envMap:W.studio,envMapIntensity:1.6}),gripw:M({color:'#d9ceb4',roughness:.35})},P={};pr.traverse(o=>{if(o.isMesh||o.isGroup)P[o.name]=o});
  A={moves:mv,models:T,prop:(n,m=pm)=>{const o=P[n].clone();o.traverse(x=>{if(x.isMesh){x.material=m[x.material.name]||pm[x.material.name];x.castShadow=true;x.frustumCulled=false}});return o}};
  A.case=A.prop('case');A.case.scale.multiplyScalar(1.35);fx=new FX(scene,T);PR=new Props(scene,fx,M);PR.snd=snd;jars();
  H=new Actor(scene,A,'hero',fx,{limbs:[.085,.09,.10]});H.aimLim=26;resetH();
  const wm=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);wm.needsUpdate=true;const silk=(c,o)=>M({color:c,map:wm,roughness:.86,envMapIntensity:.3,side:THREE.FrontSide,...o});const cvT=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t};
  // 장삼 자락: 먹빛 비단에 구름무늬, 가장자리에 붉은 선과 흰 선
  const hem=cvT(512,512,(g,w,h)=>{g.fillStyle='#232227';g.fillRect(0,0,w,h);g.strokeStyle='#2c2a31';g.lineWidth=3;for(let y=0;y<7;y++)for(let x=0;x<6;x++){const X=x*92+(y%2?46:0)+20,Y=y*70+30;for(const q of[0,1,2]){g.beginPath();for(let t=0;t<26;t++){const a=t/26*7.5+q*2,r=20-t*.68;g.lineTo(X+(q-1)*17+Math.cos(a)*r*.8,Y+(q===1?-8:5)+Math.sin(a)*r*.8)}g.stroke()}}g.strokeStyle='#8d0d0a';g.lineWidth=17;g.strokeRect(9,-40,w-18,h+30);g.strokeStyle='#b9b4aa';g.lineWidth=3.5;g.strokeRect(25,-40,w-50,h+14)}),fold=cvT(256,64,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);for(let i=0;i<46;i++){g.strokeStyle=`rgba(40,0,0,${.12+R()*.4})`;g.lineWidth=1+R()*2.4;const y=R()*h,a=rr(-5,5);g.beginPath();g.moveTo(0,y);g.bezierCurveTo(w*.3,y+a,w*.7,y-a,w,y);g.stroke()}});
  H.pony=new Pony(scene,H,hairM(T.hair));H.robe=new Robe(scene,H,{outer:silk('#ffffff',{map:hem}),inner:silk('#a50c0a',{side:THREE.BackSide,roughness:.9,emissive:'#3a0302',emissiveIntensity:.5}),sash:(()=>{const m=M({color:'#a8100c',roughness:.88,emissive:'#300202',emissiveIntensity:.6}),o=m.onBeforeCompile,k=m.customProgramCacheKey;m.onBeforeCompile=(q,g)=>{o.call(m,q,g);q.vertexShader=q.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 b=mvPosition;b.z+=.075;b=projectionMatrix*b;gl_Position.z=b.z/b.w*gl_Position.w;}')};m.customProgramCacheKey=()=>'sash'+k.call(m);return m})()});
  makeStyle(H);loaders(pm);
  boss=new Actor(scene,A,'boss',fx,{mats:bm,tassel:'#1a1718'});boss.boss=1;boss.robe=new Robe(scene,boss,{outer:silk('#1d1c20'),inner:silk('#9a948a',{side:THREE.BackSide}),sash:M({color:'#17161a',roughness:.9})});boss.aimLim=30;boss.show(false);
  {const sh=boss.show.bind(boss);boss.show=v=>{sh(v);boss.robe.show(v);if(v)boss.robe.reset()};boss.show(false)}
  for(let i=0;i<8;i++)mkE('suit');for(let i=0;i<5;i++)mkE('pony');
  const lm=new THREE.MeshBasicMaterial({color:new THREE.Color(4,.25,.15),transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false});for(const e of POOL)if(e.kind==='pony'){e.las=new THREE.Mesh(new THREE.BoxGeometry(.012,.012,1).translate(0,0,.5),lm);e.las.visible=false;e.las.userData.noref=1;scene.add(e.las)}
  G.bm=new THREE.Mesh(new THREE.LatheGeometry([[0,-.03],[.0105,-.03],[.011,-.005],[.0095,.012],[.005,.026],[0,.032]].map(a=>new THREE.Vector2(...a)),20).rotateX(Math.PI/2),pm.brass);G.bm.visible=false;scene.add(G.bm);
  for(let i=0;i<14;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.0085,8,6).scale(1,1,22),new THREE.MeshBasicMaterial({color:new THREE.Color(4,2,.75)}));m.visible=false;scene.add(m);SHOT.push({m,on:0,v:V(),t:0})}
  lodInit();scene.matrixWorldAutoUpdate=false;scene.updateMatrixWorld(true);await R3.compileAsync?.(scene,cam);size();addEventListener('resize',size);cv.addEventListener('webglcontextlost',e=>{e.preventDefault();location.reload()});ui();hud();
  G.st='title';H.reset(0,18.6,0,'guard');kata();document.body.className='title';
  let last=performance.now();const loop=n=>{requestAnimationFrame(loop);if(window.__hold)return;const raw=n-last;last=n;if(document.hidden)return;perf(raw);let d=Math.min(.2,raw/1000);const k=Math.max(1,Math.ceil(d/.034));for(let i=0;i<k;i++)step(d/k);draw()};requestAnimationFrame(loop)}
function size(){const w=innerWidth,h=innerHeight;R3.setPixelRatio(Q.dpr*Q.k);R3.setSize(w,h,false);post.size(R3.domElement.width,R3.domElement.height);cam.aspect=w/h;G.port=h>w;cam.updateProjectionMatrix()}
let pa=[],pc=0,lv=0,pt=0,fr=0;const LV=[()=>{Q.rf=2;Q.reflK*=.7},()=>{Q.k=.87},()=>{Q.refl=false;W.setRefl(0)},()=>{Q.sh=2;Q.k=.78},()=>{post.nodof=1},()=>{Q.k=.66}];
function perf(ms){if(ms>700)return;pa.push(ms);pt+=ms;if(pt<800)return;const s=pa.sort((a,b)=>a-b)[pa.length*.6|0];pa=[];pt=0;if(pc>0){pc--;return}if(s>27&&lv<LV.length){LV[lv++]();for(let i=0;i<(s>70?3:s>45?1:0)&&lv<LV.length;i++)LV[lv++]();size();pc=1}}
function draw(){fr++;if(G.cam2)G.cam2(cam);cam.updateMatrixWorld();FR.setFromProjectionMatrix(FM.multiplyMatrices(cam.projectionMatrix,FM.copy(cam.matrixWorld).invert()));{const c=cam.position,hx=H.pos.x-c.x,hz=H.pos.z-c.z,L=hx*hx+hz*hz;for(const o of PR.L)if(o.ok)o.m.visible=Math.hypot(o.x-c.x,o.z-c.z)>(G.cut?2.1:1.1);for(const e of G.en){if(!e.g)continue;let v=Math.hypot(e.pos.x-c.x,e.pos.z-c.z)>1.25;if(G.cut&&!(e===G.cut.e&&/ots|kill|bul/.test(G.cut.k))||G.ult&&G.ult.hide){const x=e.pos.x-c.x,z=e.pos.z-c.z,t=(x*hx+z*hz)/L,o=Math.abs(x*hz-z*hx)/Math.sqrt(L);if(Math.hypot(x,z)<1.5||(t>0&&t<.92&&o<(G.cut&&G.cut.k==='u4'?.5:.85)))v=false}if(v&&!Q.nocull)v=FR.intersectsSphere((FS.center.set(e.pos.x,1+e.air,e.pos.z),FS));e.g.visible=v;for(const k in e.w)if(e.w[k].tas)e.w[k].tas.m.visible=v}}R3.shadowMap.needsUpdate=!Q.sh||fr%Q.sh===0;cam.updateMatrixWorld();W.upd(H.pos,cam.position);U.hv.value.copy(H.pos);U.hv.value.y=1.05;U.hv.value.applyMatrix4(cam.matrixWorldInverse.copy(cam.matrixWorld).invert());scene.updateMatrixWorld();if(Q.refl&&fr%(Q.rf||1)===0){for(const o of NR())o.visible=false;if(!Q.nolod)swap(2);W.refl.render(cam);if(!Q.nolod)swap(1);for(const o of NR())o.visible=o.__v!==0}post.render(scene,cam)}
let nr=null;const NR=()=>nr||(nr=(()=>{const l=[];scene.traverse(o=>{if(o.userData.noref&&!POOL.some(e=>e.las===o))l.push(o)});return l})());
function jars(){const L=[];for(const[x,z,k]of[[-5,17.8,1.1],[-4.6,17.1,.8],[4.9,13.6,1],[5.1,12.9,.75],[-5,8.6,1.1],[4.7,5.4,1.05],[5,4.7,.8],[-4.9,.6,1],[-5.1,-.2,.75],[4.9,-3.2,1.1],[-4.8,-10.4,1],[-5.1,-11.1,.8],[4.8,-12.4,1.1],[5,-16.9,.9]])L.push(['j',x,z,k]);for(const[x,z,a]of[[4.4,18.6,.3],[-4.2,12.2,1.3],[4.1,9.6,-.4],[-4.3,4.9,.2],[3.9,-.6,1.4],[-4.1,-5.2,.5],[4.2,-9.8,0],[-4.2,-15.2,.8]])L.push(['s',x,z,1,a]);PR.fill(L)}
// 상의가 불룩해 보이지 않게 허리를 조인다 (뼈 기준 좌표에서 몸통만)
function waist(root){root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isSkinnedMesh)return;const g=o.geometry,p=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,B=o.skeleton.bones,inv=o.skeleton.boneInverses,v=V(),M=new THREE.Matrix4(),bone=n=>B.findIndex(b=>b.name.replace(/Bip01_?/,'')===n),pv=bone('Pelvis'),s2=bone('Spine2');if(pv<0||s2<0)return;
  const P=V().setFromMatrixPosition(M.copy(inv[pv]).invert()),C=V().setFromMatrixPosition(M.copy(inv[s2]).invert()),bm=o.bindMatrix,bi=bm.clone().invert(),up=C.clone().sub(P),L=up.length();up.normalize();const tor=new Set(['Pelvis','Spine','Spine1','Spine2'].map(bone));
  for(let i=0;i<p.count;i++){let w=0;for(let k=0;k<4;k++)if(tor.has(si.getComponent(i,k)))w+=sw.getComponent(i,k);if(w<.6)continue;v.fromBufferAttribute(p,i).applyMatrix4(bm);const h=v.clone().sub(P).dot(up)/L,f=Math.exp(-(((h-.42)/.62)**2))*.15*w;const ax=P.clone().addScaledVector(up,h*L);v.lerp(ax,f).applyMatrix4(bi);p.setXYZ(i,v.x,v.y,v.z)}p.needsUpdate=true})}
// ───── 연출 ─────
const LT=[];const later=(t,f)=>LT.push({t,f}),shake=k=>G.shake=Math.max(G.shake,calm?k*.2:k),kickCam=(d,k)=>G.kp.addScaledVector(d,calm?0:k),slow=(k,t)=>{G.slowTo=k;G.slow=t};
function flash(p,k=1){W.F.position.copy(p);W.F.intensity=7*k;fx.fp.value.set(p.x,p.y,p.z,.16*k)}
let st;function say(t,s='',ms=1800){const e=$('say');e.innerHTML='';const b=document.createElement('b');b.textContent=t;e.append(b);if(s){const p=document.createElement('p');p.textContent=s;e.append(p)}e.className='on';clearTimeout(st);st=setTimeout(()=>e.className='',ms)}
function kata(){const L=['p2','p4','k2','p3','k3','p7','fly','p6'];let i=0;const go=()=>{if(G.st!=='title')return;const n=L[i++%L.length];H.face(0);const back=Math.hypot(H.pos.x,H.pos.z-18.6)>1.2;if(back){H.face(yawTo(H.pos,{x:0,z:18.6}))}H.play(n,{rate:1,scale:.55,bl:.09,ev:()=>{H.holdT=.16;fx.ring(H.pos.x,H.pos.z,.7)},done:()=>{H.play('guard',{loop:1,bl:.12});later(.5,go)}})};later(.4,go)}
// ───── 주인공 ─────
function resetH(){ammo('L',6);ammo('R',6);Object.assign(H,{st:'move',hp:100,ga:0,pi:0,ki:0,inv:0,dead:0,ct:0,hits:0,hT:0,kills:0,tg:null,rn:0,glide:null,cancel:0,mc:0})}
const alive=()=>G.en.filter(e=>!e.dead&&!e.fall);
// 코앞의 적은 팔이 지나쳐 버리므로, 같은 방향의 조금 먼 점을 겨눈다
const aimPt=(a,e)=>{const p=at(e),d=d2(a.pos,e.pos);if(d<2.3){const o=dirOf(yawTo(a.pos,e.pos));p.x=a.pos.x+o.x*2.3;p.z=a.pos.z+o.z*2.3}return p};
const at=(e,hd)=>{const v=e.part(hd?'Head':'Spine2');if(hd)v.y+=.07;return v};
function inp(){let x=J.x,y=J.y;if(K.KeyA||K.ArrowLeft)x-=1;if(K.KeyD||K.ArrowRight)x+=1;if(K.KeyW||K.ArrowUp)y-=1;if(K.KeyS||K.ArrowDown)y+=1;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}if(l<.15)C.cy=C.yaw;const q=C.cy??C.yaw,s=Math.sin(q),c=Math.cos(q);return{x:-y*s-x*c,z:-y*c+x*s,l:Math.min(1,l)}}
function pick(max,w=1.6){let b=null,bs=1e9;const i=inp(),y0=i.l>.3?Math.atan2(i.x,i.z):H.yaw;for(const e of alive()){const d=d2(H.pos,e.pos);if(d>max)continue;const a=Math.abs(wrap(yawTo(H.pos,e.pos)-y0));if(i.l>.3&&a>1.35)continue;const vo=Math.abs(wrap(yawTo(C.p,e.pos)-yawTo(C.p,C.l))),s=d+a*w*(i.l>.3?1.7:1)+(i.l>.3||d<1.6?0:Math.min(7,Math.max(0,vo-(G.port?.16:.45))*(G.port?9:4)))-(e.tok?.8:0);if(s<bs){bs=s;b=e}}return b}
const isK=n=>n[0]==='k'||n==='fly',gy=e=>e&&e.length>2?e[2]:0;
function attack(kick){
  const near=pick(13),nd=near?d2(H.pos,near.pos):99;let m;
  if(kick){m=KICK[H.ki++%KICK.length];if(nd>2.6&&nd<5)m=KICK[2]}
  else{if(AM.L<=0||AM.R<=0)return reload();m=STR[H.pi++%STR.length];if(isK(m[0])&&nd>3)m=STR[H.pi++%STR.length];if(isK(m[0])&&nd>3)m=STR[H.pi++%STR.length]}
  const[n,from,rate]=m,foot=isK(n),c=A.moves[n],e0=c.ev[0][0],eL=c.ev[c.ev.length-1][0],ip=inp(),y=near&&nd<(foot?5:13)?yawTo(H.pos,near.pos):ip.l>.3?Math.atan2(ip.x,ip.z):H.yaw;
  if(near&&!foot)insert(near,nd);H.tg=near;H.st='atk';H.kick=foot;H.vel.multiplyScalar(.35);H.face(y-gy(c.ev[0]),.032);H.ct=1.1;H.fy=y;
  // 발은 파고들고, 총은 제자리 걸음 그대로. 너무 붙은 적은 밀어낸다
  const fw=Math.max(0,c.h[Math.round(eL*c.f)*3+2]),best=foot?1.15:1.75;let sc=1,gl=0;if(near){const w=nd-best;if(w<fw)sc=clamp(w/Math.max(.05,fw),0,1);else if(foot)gl=Math.min(w-fw,2.8);if(w<-.15)near.vel.addScaledVector(dirOf(y),Math.min(5,-w*9))}
  H.glide=gl>.05?{v:gl/((e0-from)/rate),t:(e0-from)/rate}:null;H.cancel=eL+(n==='fly'?.22:.10)*rate;H.mc=eL+(n==='fly'?.24:.17)*rate;snd.whoosh(.22,foot?700:1000);
  H.play(n,{from,rate,scale:sc,bl:clamp((e0-from)/rate/6,.022,.045),ev:l=>impact(l,n),done:()=>{H.st='move';H.hold=.35}})}
function impact(l,n){
  H.glide=null;H.holdT=.05;snd.stomp(.6);snd.snap(1);fx.ring(H.pos.x,H.pos.z,.9);
  if(l.length>1||l==='F')return sweep(n==='fly');
  shoot(l)}
// 발차기: 닿은 적을 통째로 날려 보낸다
function sweep(fly,dmg=3.4){const dir=dirOf(H.fy??H.yaw);snd.whoosh(.4,500);let h=0;for(const e of alive()){const d=d2(e.pos,H.pos),y=yawTo(H.pos,e.pos);if(d<(fly?2.7:2.05)&&(fly||Math.abs(wrap(y-(H.fy??H.yaw)))<1)){h++;const k=dirOf(y),p=at(e).addScaledVector(k,-.18);fx.spray(p,k,1.5);hurtE(e,dmg,k,'kick',1.3)}}
  if(h){snd.kick();shake(.9);kickCam(dir,.2);H.holdT=.085;G.foc=Math.max(G.foc,.22)}
  PR.hitBody(H.pos.x+(fly?0:dir.x*.8),H.pos.z+(fly?0:dir.z*.8),fly?1.3:.45,dir.clone().multiplyScalar(7));
  if(fly)for(const s of['L','R']){const m=H.muzzle(s),b=H.barrel(s);H.rc[s]=1;if(AM[s]<=0)continue;ammo(s,AM[s]-1);fx.muzzle(m,b,1);fx.flare(m,1);fx.trace(m,m.clone().addScaledVector(b,7));flash(m,1.2);snd.shot(.6);G.stat.sh++}}
// ───── 탄약과 장전식 ─────
const LD=[];function loaders(pm){for(let i=0;i<2;i++){const g=new THREE.Group(),d=new THREE.Mesh(new THREE.CylinderGeometry(.026,.026,.012,18).rotateX(Math.PI/2),pm.steel);g.add(d);const k=new THREE.Mesh(new THREE.CylinderGeometry(.009,.011,.03,12).rotateX(Math.PI/2).translate(0,0,-.02),pm.steel);g.add(k);for(let a=0;a<6;a++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.0072,.0072,.034,10).rotateX(Math.PI/2).translate(Math.cos(a*Math.PI/3)*.0165,Math.sin(a*Math.PI/3)*.0165,.022),pm.brass),c=new THREE.Mesh(new THREE.SphereGeometry(.0072,10,6,0,7,0,1.57).rotateX(Math.PI/2).scale(1,1,1.5).translate(Math.cos(a*Math.PI/3)*.0165,Math.sin(a*Math.PI/3)*.0165,.039),pm.steel);g.add(b,c)}g.scale.setScalar(1.45);g.visible=false;g.traverse(o=>{o.castShadow=true});scene.add(g);LD.push({g,s:i?'R':'L',on:0,t:0,p:V()})}}
const AM={L:6,R:6};
// 그림자·바닥 반사에는 같은 윤곽의 가벼운 메시를 쓴다 (화면에 직접 보이는 모델은 그대로)
let LOJ={};const LO=new Map(),SW=[],FR=new THREE.Frustum(),FS=new THREE.Sphere(V(),2.1),FM=new THREE.Matrix4();
function lowOf(g){if(LO.has(g))return LO.get(g);const b=LOJ[g.attributes.position.count+':'+(g.index?g.index.count:0)];let o=null;if(b){const t=atob(b),u=new Uint8Array(t.length);for(let i=0;i<u.length;i++)u[i]=t.charCodeAt(i);o=new THREE.BufferGeometry();for(const k in g.attributes)o.setAttribute(k,g.attributes[k]);o.setIndex(new THREE.BufferAttribute(new Uint16Array(u.buffer),1));o.boundingSphere=g.boundingSphere;o.boundingBox=g.boundingBox}LO.set(g,o);return o}
function lodInit(){scene.traverse(o=>{if(!o.isMesh||!o.geometry.index)return;const l=lowOf(o.geometry);if(l)SW.push([o,o.geometry,l])});for(const e of POOL)if(e.kind==='pony')e.g.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh){const l=LO.get(o.geometry);if(l)o.geometry=l}});for(const q of SW)if(q[0].geometry===q[2])q[1]=q[2]}
const swap=i=>{for(const q of SW)q[0].geometry=q[i]};
function ammo(s,v){AM[s]=v;const e=$('cy'+s);if(!e)return;const c=e.querySelectorAll('circle.b');for(let i=0;i<6;i++)c[i].classList.toggle('x',i>=v);e.style.setProperty('--r',(6-v)*60+'deg')}
const RL=['장전도 수련이다.','단전에는 기를, 약실에는 탄을.','비워야 비로소 채워진다.','여섯 발씩, 열두 번의 깨달음.','사부님은 재장전을 가르치지 않으셨다.','서두르는 자는 탄을 흘린다.'];let rli=0;
function reload(){if(H.st==='rl')return;H.st='rl';H.kick=0;H.glide=null;H.vel.multiplyScalar(.2);H.inv=Math.max(H.inv,1.5);const bk=C.yaw+Math.PI,y=bk+(wrap(H.yaw-bk)>=0?1:-1)*.55;H.face(y,.055);snd.stomp(.9);fx.ring(H.pos.x,H.pos.z,1.8);
  for(const q of alive())if(!q.boss&&d2(q.pos,H.pos)<2.5&&q.st!=='atk'){const d=dirOf(yawTo(H.pos,q.pos));q.vel.copy(d).multiplyScalar(5);q.st='hit';q.ht=.5;q.tok=0;q.play('back',{loop:1,bl:.06});q.rate=1.7}
  cut('rl',1.22);mono(RL[rli++%RL.length]);
  H.play('reload',{rate:1,scale:.35,bl:.05,ev:k=>{
    if(k==='O'){snd.open();for(const s of['L','R']){const w=H.w[s];w.op=1;const c=w.cr.getWorldPosition(V());later(.05,()=>{fx.cases(c,6-Math.min(5,AM[s]),A.case,V(0,-.3,0));ammo(s,0)})}H.holdT=.05}
    else if(k==='P'){snd.whoosh(.35,700);snd.snap(.8);H.robe.kick(V(0,2.3,0).addScaledVector(dirOf(H.yaw),1.2));for(const l of LD){l.on=1;l.t=0;l.g.visible=true;l.p.copy(H.part(l.s+'_Thigh')).add(V(0,.1,0))}}
    else if(k==='C'){snd.lock();snd.glint(1.2);for(const l of LD){l.on=0;l.g.visible=false;const p=H.w[l.s].cr.getWorldPosition(V());fx.chips(p,9);fx.glint(p,[4,3,2.4],.16,.2);ammo(l.s,6)}H.holdT=.06;shake(.25)}
    else{for(const s of['L','R']){H.w[s].op=0;H.w[s].cy+=Math.PI*4;H.twirl(s,2,.30)}snd.spin();snd.close();snd.stomp(.5);fx.ring(H.pos.x,H.pos.z,1)}},
   done:()=>{H.st='move';H.hold=.0;for(const s of['L','R'])fx.glint(H.muzzle(s),[5,4,3.4],.2,.22);snd.glint(1)}})}
function loadStep(dt){for(const l of LD){if(!l.on)continue;l.t+=dt;const k=Math.min(1,l.t/.34),q=H.w[l.s].cr.getWorldPosition(V()),b=H.barrel(l.s);q.addScaledVector(b,-.05*(1-k)-.02);l.g.position.lerpVectors(l.p,q,k);l.g.position.y+=1.25*k*(1-k)*1.6;const z=V().copy(b);l.g.lookAt(l.g.position.clone().add(z));l.g.rotateX((1-k)*19);l.g.rotateY((1-k)*7)}}
function front(){const b=dirOf(H.yaw);return alive().filter(e=>{const d=d2(e.pos,H.pos);return d<15&&Math.abs(wrap(yawTo(H.pos,e.pos)-H.yaw))<.5}).sort((a,c)=>d2(a.pos,H.pos)-d2(c.pos,H.pos))[0]}
function shoot(s,dmg=1.75){if(AM[s]<=0){const o=s==='L'?'R':'L';snd.dry();if(AM[o]<=0)return;s=o}ammo(s,AM[s]-1);const ty=H.fy??H.yaw,t=H.tg&&!H.tg.dead&&!H.tg.fall&&Math.abs(wrap(yawTo(H.pos,H.tg.pos)-ty))<.7?H.tg:front(),mz=H.muzzle(s),b=H.barrel(s),pb=t&&(d2(t.pos,mz)<.95||d2(t.pos,H.pos)<1.7),tp=t&&!pb?at(t):mz.clone().addScaledVector(b,pb?1.2:12),dir=tp.clone().sub(mz).normalize(),w=H.w[s];
  {const q=b.angleTo(dir)*57.3;(G.ae=G.ae||[]).push(q);if(window.__dbg&&q>25)(G.al=G.al||[]).push([H.name,s,q|0,t?+d2(t.pos,H.pos).toFixed(1):-1,t===H.tg?1:0,H.st,+wrap(ty-H.yaw-gy(H.cl.ev.find(e=>e[1]===s))).toFixed(2),+(Math.atan2(b.x,b.z)-Math.atan2(dir.x,dir.z)).toFixed(2),t?+H.t.toFixed(2):0])}w.cy+=Math.PI/3;w.ham=-.7;H.rc[s]=1;fx.muzzle(mz,b,1,()=>[H.muzzle(s),H.barrel(s)]);fx.flare(mz,1);H.sm=H.sm||{};H.sm[s]=.9;const end=t?tp.clone().addScaledVector(dir,2):tp;flash(mz,1.2);snd.shot(.6);shake(.4);kickCam(dirOf(ty),.05);PR.hitRay(mz,end);G.stat.sh++;
  fx.nsp=0;if(t&&!calm&&G.left<=0&&alive().length===1&&t.hp<=dmg&&mz.distanceTo(tp)>1.6&&(!G.cut||G.cut.k!=='bul')){fx.list=fx.list.filter(p=>!p.st);cut('bul',.72,{a:mz.clone(),b:tp.clone(),e:t});slow(.05,.72);H.holdT=.04;later(.034,()=>{G.cut=null;G.bm.visible=false;const k=dirOf(yawTo(H.pos,t.pos));fx.spray(at(t).addScaledVector(k,-.14),k.clone().negate().multiplyScalar(.5),1.3);hurtE(t,dmg,k,'shot',1.6)});return}
  fx.trace(mz,tp);if(t){const k=dirOf(yawTo(H.pos,t.pos)),ip=at(t).addScaledVector(k,-.14);fx.spray(ip,k.clone().negate().multiplyScalar(.4),.5);hurtE(t,dmg,k,'shot',pb?1.35:1.1)}}
function hurtE(e,n,dir,part,k){if(e.dead)return;H.hits++;H.hT=2.2;const c=$('cmb');c.firstChild.textContent=H.hits;c.className='';void c.offsetWidth;c.className='on';H.ga=Math.min(100,H.ga+(H.st==='ult'?0:2.4));const p=at(e).addScaledVector(dir,-.1);fx.ink(p,dir,k>1.25?20:12);snd.flesh();e.hp-=n;
  if(e.boss)return hurtB(e,n,dir,k);
  if(e.hp<=0)return kill(e,dir,part,k);
  e.vel.copy(dir).setY(0).multiplyScalar(3.1*k);e.swing=0;e.tok=0;if(e.las)e.las.visible=false;e.st='hit';e.ht=.38;e.face(Math.atan2(-dir.x,-dir.z),.05);e.play('back',{loop:1,bl:.05});e.rate=1.9;e.flinch(dir,1.5*k);e.holdT=.05}
// 쓰러짐도 실제 낙법·회전낙하 모션을 쓴다
const FALL={shot:['d1','d1m'],kick:['d2','d3','d2m','d3m','d4','d4m']};
function topple(e,dir,part,k){const L=FALL[part]||FALL.shot;let n=L[R()*L.length|0];if(n===G.lf)n=L[(L.indexOf(n)+1)%L.length];G.lf=n;e.down=1;e.land=0;e.swing=0;e.cb=e.done=null;e.face(Math.atan2(-dir.x,-dir.z)+rr(-.25,.25),.03);e.play(n,{rate:part==='kick'?1.12:1.3,bl:.045,ev:()=>{e.land=1;snd.fall();fx.ring(e.pos.x,e.pos.z,1.3);if(part==='kick')shake(.25)}});e.vel.copy(dir).setY(0).normalize().multiplyScalar((part==='kick'?5.6:3)*k);e.holdT=part==='kick'?.085:.045}
function falling(e,dt){e.vel.multiplyScalar(Math.exp(-(e.land?9:1.5)*dt));e.pos.x=clamp(e.pos.x,-5.1,5.1);e.pos.z=clamp(e.pos.z,-19,23);for(const x of[-3.6,3.6])for(const z of[7.5,-8]){const dx=e.pos.x-x,dz=e.pos.z-z,q=Math.hypot(dx,dz)||.01;if(q<.7){e.pos.x=x+dx/q*.7;e.pos.z=z+dz/q*.7}}}
function kill(e,dir,part,k=1){e.dead=1;director(e,part);e.dt=0;e.tok=0;if(e.las)e.las.visible=false;H.kills++;unhat(e,dir,part==='kick'?1.3:1);topple(e,dir,part,k);H.hp=Math.min(100,H.hp+1.5);if(H.st!=='ult')H.ga=Math.min(100,H.ga+2)}
const unload=()=>{for(const l of LD){l.on=0;l.g.visible=false}for(const s of['L','R'])H.w[s].op=0};
function roll(){if(H.st==='rl'){G.cut=null;unload()}const i=inp(),y=i.l>.25?Math.atan2(i.x,i.z):H.yaw;H.st='roll';H.glide=null;H.face(y,.025);H.inv=.62;H.vel.copy(dirOf(y).multiplyScalar(1.6));snd.whoosh(.3,500);fx.ring(H.pos.x,H.pos.z,.8);H.play('roll',{from:.12,rate:2,scale:1.15,end:1.42,bl:.05,done:()=>{H.st='move'}})}
// 필살기 「쌍룡난사」: 뽑기 → 사방 난사 → 몸을 날리며 난사 → 쳐다보지 않고 마지막 한 발
function ult(){unload();ammo('L',6);ammo('R',6);H.ga=0;H.st='ult';H.inv=99;H.glide=H.dash=null;H.vel.set(0,0,0);G.ult={hit:new Set()};document.body.classList.add('cine');snd.gong(.8);snd.stomp(1);music(4);for(const e of alive())if(!e.boss){e.tok=0;e.swing=0;if(e.las)e.las.visible=false;if(e.st==='atk'){e.st='come';e.play(e.idle,{loop:1,bl:.1})}}
  const e0=pick(12);H.fy=e0?yawTo(H.pos,e0.pos):H.yaw;H.face(H.fy,.03);H.tg=null;cut('u0',1.2);later(.12,()=>title('쌍룡난사','절권총 제일식'));
  H.play('draw',{bl:.05,ev:()=>{for(const s of['L','R']){H.twirl(s,2,.34);fx.glint(H.muzzle(s),[5,4,3.4],.26,.24)}snd.spin();snd.glint(1)},done:()=>spray(0)});
  const spray=i=>{if(i>2)return dive();const n=['g1','g2','g3'][i],T=A.moves===H.M?H.M[n].len:0;if(!i){cut('u1',H.M.g1.len+H.M.g2.len+H.M.g3.len+.6);snd.drum(1)}else if(i===1){G.cut.top=.5}G.fire={t:i?0:.14,n:0,d:.042};H.fy+=1.9;H.face(H.fy,.10);H.robe.kick(V(0,1.5,0));fx.ring(H.pos.x,H.pos.z,1.6);snd.stomp(.8);H.play(n,{scale:.3,bl:.045,done:()=>spray(i+1)});later(T*.5,()=>{if(H.name===n){H.fy+=1.9;H.face(H.fy,.10)}})};
  const dive=()=>{G.fire=null;let b=null,bs=9;for(const e of alive()){const d=d2(e.pos,H.pos);if(Math.abs(d-4)<bs){bs=Math.abs(d-4);b=e}}let y=b?yawTo(H.pos,b.pos):H.yaw;const ex=H.pos.x+Math.sin(y)*4;if(Math.abs(ex)>4.6&&!b)y=H.pos.z>0?Math.PI:0;H.fy=y;H.face(y,.02);H.vel.copy(dirOf(y)).multiplyScalar(6.2);cut('u2',3);snd.whoosh(.6,500);H.air=0;
    H.play('divef',{rate:.9,bl:.06,done:()=>{G.fire=null;G.slow=0;H.vel.multiplyScalar(.5);snd.fall();fx.ring(H.pos.x,H.pos.z,2);H.play('roll',{from:.74,rate:1.5,scale:.8,end:1.5,bl:.07,done:last})}});later(.05,()=>{slow(.30,1.05);G.fire={t:0,n:0,d:.024,f:1}})};
  const last=()=>{H.vel.set(0,0,0);G.cut=null;let b=null,bd=99;for(const e of alive()){const d=d2(e.pos,H.pos);if(d<bd){bd=d;b=e}}const y=b?yawTo(H.pos,b.pos):H.yaw;H.fy=y;H.face(y+Math.PI/2,.05);cut('u3',2.1);
    H.play('nolook',{bl:.07,ev:l=>{if(l==='X'){snd.glint(1);return}if(l==='T'){for(const s of['L','R'])H.twirl(s,3,.42);snd.spin();return}
      const both=()=>{for(const s of['L','R']){const m=H.muzzle(s),d=H.barrel(s);H.rc[s]=.8;H.w[s].cy+=1.05;fx.muzzle(m,d,1,()=>[H.muzzle(s),H.barrel(s)]);fx.flare(m,2);fx.trace(m,s==='R'&&b?at(b):m.clone().addScaledVector(d,9))}flash(H.part('Spine2').add(dirOf(H.yaw)),2.2);snd.shot(1);snd.shot(.8);shake(1);H.robe.kick(V(0,1.2,0))};both();G.ts=.16;snd.gong(1);G.foc=.5;slow(.16,.55);later(.085,()=>{cut('u4',1.7);both();G.ts=.25;slow(.25,.55);let i=0;for(const e of alive())if(d2(e.pos,H.pos)<14)later(i++*.03,()=>{if(!e.dead)hurtE(e,e.boss?30:20,dirOf(yawTo(H.pos,e.pos)),i%2?'kick':'shot',1.15)});snd.smash()})},done:()=>{ammo('L',6);ammo('R',6);end()}})};
  const end=()=>{G.ult=null;G.fire=null;H.dash=null;H.inv=.6;H.st='move';H.hold=.0;document.body.classList.remove('cine');music(boss.g.visible&&!boss.dead?3:ZONE[G.zone].m)}}
// 한 발 한 발이 실제 총구 방향으로 나가고, 그 줄기에 걸린 적이 맞는다
// 총알이 닿는 벽·바닥 지점
function wallHit(m,b,n){let d=11;if(b.y<-.01){const q=(.02-m.y)/b.y;if(q<d){d=q;n.set(0,1,0)}}if(Math.abs(b.x)>.01){const q=(Math.sign(b.x)*5.75-m.x)/b.x;if(q>0&&q<d){d=q;n.set(-Math.sign(b.x),0,0)}}return m.clone().addScaledVector(b,d)}
function barrage(dt){const F=G.fire;if(!F)return;F.t-=dt;let g=0;while(F.t<=0&&g++<6){F.t+=F.d;const s=F.n++%2?'L':'R',m=H.muzzle(s),b=H.barrel(s).add(V(rr(-.04,.04),rr(-.03,.03),rr(-.04,.04))).normalize(),w=H.w[s];w.cy+=Math.PI/3;w.ham=-.7;H.rc[s]=Math.max(H.rc[s],.55);let t=null,bs=F.f?.75:.55;for(const e of alive()){const a=at(e).sub(m),l=a.length();if(l>13)continue;const q=b.angleTo(a.divideScalar(l))+l*.012;if(q<bs){bs=q;t=e}}
    let wet=0;const nrm=V(0,1,0),en=t?at(t).add(V(rr(-.12,.12),rr(-.25,.3),rr(-.12,.12))):wallHit(m,b,nrm);if(!t)wet=en.y<.06;fx.muzzle(m,b,0,()=>[H.muzzle(s),H.barrel(s)]);fx.flare(m,.8);fx.trace(m,en);flash(m,1);PR.hitRay(m,en);if(F.n%2)snd.shot(.35);shake(.3);G.stat.sh++;
    if(t){const k=dirOf(yawTo(H.pos,t.pos));G.ult&&G.ult.hit.add(t);t.flinch(k,.8);t.vel.addScaledVector(k,.5);if(t.name!=='back'&&!t.boss){t.st='hit';t.ht=2;t.play('back',{loop:1,bl:.05});t.rate=.7}else t.ht=Math.max(t.ht||0,1.2);fx.ink(en,k,4);if(F.n%2)fx.spray(en,k.clone().multiplyScalar(-.3),.35);if(F.n%3===0)snd.flesh();H.hits++;H.hT=2.5;const c=$('cmb');c.firstChild.textContent=H.hits;c.className='on'}else fx.hit(en,nrm,wet)}}
function hurtH(n,dir){if(H.inv>0||H.dead||G.st!=='play')return false;H.hp-=n;G.stat.hurt++;G.hurt=1;snd.hurt();shake(.7);kickCam(dir,.14);H.hits=0;H.hT=0;$('cmb').className='';fx.ink(H.part('Spine2'),dir,12);hud();
  if(H.hp<=0){H.dead=1;topple(H,dir,'shot',1.2);slow(.4,.6);mono('사부님\u2026 방탄조끼를 입으라 하셨는데.',2400);later(1,()=>over(false));return true}
  H.flinch(dir,1.3);H.inv=.75;H.st='hurt';H.ht=.24;H.glide=null;H.vel.copy(dir).setY(0).multiplyScalar(3.6);H.play('back',{loop:1,bl:.05});H.rate=1.9;return true}
function hero(dt){
  H.inv-=dt;H.ct-=dt;IN.tap-=dt;IN.kick-=dt;IN.roll-=dt;IN.ult-=dt;if(H.ct<0)H.pi=H.ki=0;if(H.hT>0&&(H.hT-=dt)<=0){H.hits=0;$('cmb').className=''}
  if(H.dead)return falling(H,dt);H.lk=null;{const c=H.cl;if(H.st==='atk'||H.st==='ult')for(const q of c.ev||[])if(H.t>q[0]-.17&&H.t<q[0]+.04)H.lk=q[1]==='F'?['LF','RF','L','R']:[q[1]]}
  if(H.dash){const a=H.dash;a.t+=dt;const k=Math.min(1,a.t/a.d);H.pos.lerpVectors(a.a,a.b,k*k*(3-2*k));if(k>=1)H.dash=null}
  if(G.st!=='play'||G.sc){if(H.wk)H.vel.copy(dirOf(H.yaw)).multiplyScalar(H.wk);else H.vel.multiplyScalar(Math.exp(-9*dt));return}
  const won=false,i=won?{x:0,z:0,l:0}:inp(),free=H.st==='move'&&!won,can=!won&&(free||(H.st==='atk'&&H.t>=H.cancel));if(won)IN.ult=IN.roll=IN.kick=0;
  if(IN.ult>0&&H.ga>=100&&H.st!=='ult'&&H.st!=='hurt'){IN.ult=0;ult()}
  else if(IN.roll>0&&(free||H.st==='atk'||H.st==='rl')){IN.roll=0;roll()}
  else if(can&&IN.kick>0){IN.kick=0;attack(1)}
  else if(can&&(IN.atk||IN.tap>0)){IN.tap=0;attack(0)}
  else if(H.st==='atk'&&H.t>=H.mc&&i.l>.3)H.st='move';
  if(H.st==='hurt'&&(H.ht-=dt)<=0)H.st='move';
  if(free&&!alive().length&&AM.L+AM.R<8&&i.l<.1&&(H.iq=(H.iq||0)+dt)>.7){H.iq=0;reload()}
  // 팔은 모션 그대로 두고, 몸 전체를 돌려 총구를 상대에게 맞춘다
  // 첫 발에 쓰러졌으면 다음 발은 가장 가까운 다음 적에게
  if(H.st==='atk'&&!H.kick&&H.tg&&H.tg.dead&&H.cl.ev&&H.cl.ev[H.ei]&&H.cl.ev[H.ei][0]-H.t>.12){const q=pick(11);if(q)H.tg=q}
  if(H.st==='atk'){const c=H.cl,t=H.tg,e=c.ev[H.ei];if(t&&!t.dead){const y=yawTo(H.pos,t.pos);if(e&&d2(t.pos,H.pos)<13&&(!H.kick||d2(t.pos,H.pos)<5)){H.fy=y;H.face(y-gy(e),.03)}for(const q of c.ev)if(q[1].length===1&&q[1]!=='F'&&H.t>q[0]-.2&&H.t<q[0]+.16)H.aimAt(q[1],aimPt(H,t),.05)}else if(e)H.face((H.fy??H.yaw)-gy(e),.03);if(H.glide){H.glide.t-=dt;const g=H.glide.v,d=dirOf(H.yaw);H.vel.set(d.x*g,0,d.z*g);if(H.glide.t<=0)H.glide=null}else H.vel.multiplyScalar(Math.exp(-16*dt))}
  if(H.st==='move'){const sp=5.3*i.l,on=i.l>.12,k=1-Math.exp(-(on?12:15)*dt),n=on?sp/Math.hypot(i.x,i.z):0;H.vel.x+=(i.x*n-H.vel.x)*k;H.vel.z+=(i.z*n-H.vel.z)*k;const v=Math.hypot(H.vel.x,H.vel.z);if(on)H.face(Math.atan2(i.x,i.z),.05);
    if(on&&v>.8){if(H.name!=='run')H.play('run',{bl:.07});H.rate=clamp(v/A.moves.run.v,.6,1.6);H.sf=(H.sf||0)+dt*v;if(H.sf>1.15){H.sf=0;snd.step()}}else if(!on&&H.name!=='guard'&&H.name!=='guardm'&&(H.hold=(H.hold||0)-dt)<=0){const e=H.cl.ev&&H.cl.ev[H.cl.ev.length-1];H.play(e&&e[1]==='L'?'guardm':'guard',{loop:1,bl:.10})}
    if(!on&&H.name.startsWith('guard')){const e=pick(6);if(e)H.face(yawTo(H.pos,e.pos),.09)}if(v>4)PR.hitBody(H.pos.x,H.pos.z,.1,H.vel)}
  else if(H.st==='roll'||H.st==='hurt'||H.st==='rl'||(H.st==='ult'&&H.name!=='divef'))H.vel.multiplyScalar(Math.exp(-4*dt));
  if(H.st==='roll')PR.hitBody(H.pos.x,H.pos.z,.25,dirOf(H.yaw).multiplyScalar(5))}
// ───── 적 ─────
function fedora(mt,band){const P=[[0,.118],[.03,.121],[.062,.117],[.084,.100],[.094,.060],[.099,.018],[.101,0],[.112,-.003],[.140,-.002],[.166,.006],[.170,.010],[.166,.0025],[.140,-.0065],[.110,-.0075],[.097,-.004]].map(a=>new THREE.Vector2(...a)),g=new THREE.LatheGeometry(P,44),p=g.attributes.position,v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const a=Math.atan2(v.x,v.z),r=Math.hypot(v.x,v.z),c=Math.max(0,(v.y-.03)/.09),br=r>.104;v.z*=1.16;v.x*=.96;if(!br){v.x*=1-.16*c*Math.max(0,Math.cos(a))*Math.exp(-((Math.abs(a)-.75)**2)/.25)-.10*c*Math.max(0,Math.cos(a));v.y-=.026*c*c*Math.exp(-((v.x/.022)**2))*(1-.3*Math.max(0,-Math.cos(a)));v.y+=.010*c*Math.cos(a)}else{const k=(r-.104)/.066;v.y+=k*(.020*Math.abs(Math.sin(a))**2-.020*Math.max(0,Math.cos(a))+.012*Math.max(0,-Math.cos(a)))}p.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals();const G=new THREE.Group(),h=new THREE.Mesh(g,mt),b=new THREE.Mesh(new THREE.CylinderGeometry(.0985,.1015,.026,40,1,true).translate(0,.016,0).scale(.965,1,1.165),band);h.castShadow=b.castShadow=true;G.add(h,b);return G}
function wear(e,hat){const r=e.rig,q=r.bq.Head.clone().invert(),w=new THREE.Group(),top=e.kind==='suit'?.150:.155;w.quaternion.copy(q);w.position.set(0,top,.004).applyQuaternion(q);hat.rotation.x=.10+R()*.06;hat.rotation.z=rr(-.05,.05);w.add(hat);r.b.Head.add(w);e.hat={w,m:hat,q:hat.quaternion.clone(),on:1}}
// 쓰러질 때 모자가 벗겨져 날아간다
const HT=[];function unhat(e,dir,k){const h=e.hat;if(!h||!h.on)return;h.on=0;scene.attach(h.m);const v=dir.clone().setY(0).multiplyScalar(rr(1.2,2.6)*k).add(V(rr(-.7,.7),rr(2.4,3.6),rr(-.7,.7)));HT.push({m:h.m,v,w:V(rr(-7,7),rr(-9,9),rr(-7,7)),e});h.s=h.m.scale.clone()}
function rehat(e){const h=e.hat;if(!h||h.on)return;h.w.add(h.m);h.m.position.set(0,0,0);h.m.quaternion.copy(h.q);h.m.scale.setScalar(1);h.m.visible=true;h.on=1;const i=HT.findIndex(x=>x.e===e);if(i>=0)HT.splice(i,1)}
function hats(dt){for(const h of HT){if(h.z)continue;h.v.y-=8.5*dt;h.v.multiplyScalar(Math.exp(-.7*dt));h.m.position.addScaledVector(h.v,dt);h.m.rotateX(h.w.x*dt);h.m.rotateY(h.w.y*dt);h.m.rotateZ(h.w.z*dt);if(h.m.position.y<.03){h.m.position.y=.03;if(h.v.y<-1){h.v.y*=-.3;h.v.x*=.5;h.v.z*=.5;h.w.multiplyScalar(.35)}else{h.z=1;const u=V(0,1,0).applyQuaternion(h.m.quaternion),t=u.y>=0?1:-1;h.m.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(u,V(0,t,0)));h.m.position.y=t>0?.012:.125}}}}
function mkE(k){const gun=k==='pony',e=new Actor(scene,A,k,fx,gun?{weapon:'gun',hands:['R'],tassel:null,idle:'guard'}:{weapon:'sword',idle:'box'});e.idle=gun?'guard':'box';e.aimLim=32;{A.felt=A.felt||[charPatch(new THREE.MeshStandardMaterial({color:'#5d5a56',roughness:.95,side:2}),0),charPatch(new THREE.MeshStandardMaterial({color:'#141417',roughness:.9,side:2}),0),charPatch(new THREE.MeshStandardMaterial({color:'#7d100c',roughness:.8}),0)];wear(e,fedora(gun?A.felt[1]:A.felt[0],gun?A.felt[2]:A.felt[1]))}e.show(false);POOL.push(e);return e}
function spawn(){const z=ZONE[G.zone],k=R()<z.gun&&G.en.filter(e=>e.kind==='pony'&&!e.dead).length<3?'pony':'suit';let e=POOL.find(q=>q.kind===k&&!G.en.includes(q));if(!e){e=G.en.filter(q=>q.kind===k&&q.dead&&q.dt>1.5).sort((a,b)=>b.dt-a.dt)[0];if(!e)return 0;G.en.splice(G.en.indexOf(e),1)}
  const drop=G.zone>0&&R()<.45;let x=rr(-3.5,3.5),zz=Math.max(-18.6,H.pos.z-rr(10,13));if(R()<.12&&H.pos.z<16)zz=Math.min(22,H.pos.z+rr(8,10));if(drop){x=(R()<.5?-1:1)*rr(3.4,4.3);zz=clamp(H.pos.z+rr(-6.5,-1.5),-18,21)}
  rehat(e);e.reset(x,zz,yawTo({x,z:zz},H.pos),drop?e.idle:'jog');Object.assign(e,{dead:0,st:'come',hp:k==='suit'?3.2:2.4,cd:rr(.3,1.2),tok:0,ht:0,fall:0,bw:null,sl:rr(-1,1)});if(drop){e.fall=1;e.air=3.4;e.fv=-2.2;e.vel.set(-Math.sign(x)*1.2,0,0)}G.en.push(e);return 1}
const go=(e,n,rate)=>{if(e.name!==n)e.play(n,{loop:A.moves[n].loop?0:1,bl:.09});e.rate=rate||1};
function enemy(e,dt){
  if(e.dead){e.dt+=dt;falling(e,dt);if(!e.land){const v=Math.hypot(e.vel.x,e.vel.z);if(v>2.6){PR.hitBody(e.pos.x,e.pos.z,.35,e.vel);for(const q of alive())if(!q.boss&&q.bw!==e&&d2(q.pos,e.pos)<.75){q.bw=e;hurtE(q,1.2,e.vel.clone().normalize(),'shot',1)}}}else if(e.dt>7){rehat(e);e.show(false);G.en.splice(G.en.indexOf(e),1)}return}
  if(e.fall){e.fv+=13*dt;e.air-=e.fv*dt;if(e.air<=0){e.air=0;e.fall=0;e.vel.set(0,0,0);snd.stomp(.8);fx.ring(e.pos.x,e.pos.z,1.2);e.hy.x-=.3}return}
  const d=d2(e.pos,H.pos),y=yawTo(e.pos,H.pos),gun=e.kind==='pony';
  if(e.st==='hit'){e.vel.multiplyScalar(Math.exp(-7*dt));if((e.ht-=dt)<=0){e.st='come';e.cd=rr(.2,.6)}return}
  if(e.st==='atk'){if(e.t<e.ev0)e.face(y-(e.tw||0),.05);e.vel.multiplyScalar(Math.exp(-6*dt));if(e.las&&e.las.visible){const m=e.muzzle('R'),h=at(H);e.aimAt('R',h,.1);e.las.position.copy(m);e.las.lookAt(h);e.las.scale.z=m.distanceTo(h);e.las.material.opacity=.3+.3*Math.sin(G.t*30)}return}
  e.face(y,.09);e.cd-=dt;const o=dirOf(y),want=gun?rr(5.2,5.4):2.5,v=V();let sep=V();for(const q of G.en)if(q!==e&&!q.dead){const w=d2(q.pos,e.pos);if(w<1.5)sep.add(V(e.pos.x-q.pos.x,0,e.pos.z-q.pos.z).multiplyScalar((1.5-w)*2/(w+.01)))}
  const toks=G.en.filter(q=>q.tok&&!q.dead).length,can=e.cd<0&&G.atk<=0&&toks<ZONE[G.zone].atk&&!G.ult&&!G.cut&&!H.dead&&G.st==='play';
  if(!gun&&(e.tok||can)&&d<8){e.tok=1;if(d>2.3)v.copy(o).multiplyScalar(4.3);else return sword(e)}
  else if(gun&&can&&d<10){e.tok=1;G.atk=.7;return aimShot(e)}
  else if(d>want+.5)v.copy(o).multiplyScalar(d>6?4.4:3);
  {const cx=C.p.x-H.pos.x,cz=C.p.z-H.pos.z,L=Math.hypot(cx,cz)||1,ux=cx/L,uz=cz/L,ex=e.pos.x-H.pos.x,ez=e.pos.z-H.pos.z,al=ex*ux+ez*uz,la=ex*-uz+ez*ux;if(al>.5&&al<L+1.2&&Math.abs(la)<1.25&&!e.tok){const k=(1.25-Math.abs(la))*3.4*(la>=0?1:-1);v.x+=-uz*k-ux*1.2;v.z+=ux*k-uz*1.2}}
  v.add(sep);e.vel.lerp(v,1-Math.exp(-7*dt));const s=Math.hypot(e.vel.x,e.vel.z);if(s>1&&e.vel.dot(o)>0){go(e,'jog',clamp(s/A.moves.jog.v,.6,1.7));}else go(e,e.idle)}
function sword(e){const n=R()<.68?'p2':'k1',c=A.moves[n],hit=c.ev[0],f=.04,rt=n==='p2'?1.15:1.0,d0=d2(e.pos,H.pos),fw=Math.max(.3,c.h[Math.round(hit[0]*c.f)*3+2]);e.st='atk';G.atk=rr(.35,.7);e.ev0=hit[0]-.1;e.tw=gy(hit);e.vel.set(0,0,0);fx.glint(e.w.R.g.localToWorld(V(0,.6,0)),[3.2,3,2.8],.2,.16);snd.glint();
  later((hit[0]-f)/rt-.15,()=>{if(e.st==='atk'&&!e.dead){e.swing=n==='p2'?1:0;snd.whoosh(.45,900)}});
  e.play(n,{from:f,rate:rt,bl:.05,scale:clamp((d0-1.25)/fw,.25,1.7),end:hit[0]+.42,ev:()=>{e.holdT=.05;snd.stomp(.4);later(.05,()=>e.swing=0);const d=d2(e.pos,H.pos),a=Math.abs(wrap(yawTo(e.pos,H.pos)-e.yaw-e.tw));if(d<1.9&&a<.9)hurtH(7,dirOf(yawTo(e.pos,H.pos)))},done:()=>{e.st='come';e.tok=0;e.cd=rr(.8,1.8);e.swing=0;e.play(e.idle,{loop:1,bl:.1})}})}
function aimShot(e){e.st='atk';e.tw=0;e.ev0=9;e.vel.set(0,0,0);e.las.visible=true;snd.lock();go(e,'guard');later(.95,()=>{if(e.dead||e.st!=='atk')return;e.las.visible=false;const m=e.muzzle('R'),d=at(H).sub(m).normalize();bullet(m,d,15);e.rc.R=1;e.w.R.cy+=1.05;fx.muzzle(m,d,0);flash(m,.8);snd.shot(0,1);later(.3,()=>{if(!e.dead&&e.st==='atk'){e.st='come';e.tok=0;e.cd=rr(1.4,2.6);e.play(e.idle,{loop:1,bl:.1})}})})}
function bullet(p,d,sp){const b=SHOT.find(q=>!q.on);if(!b)return;b.on=1;b.t=0;b.m.visible=true;b.m.position.copy(p);b.v.copy(d).multiplyScalar(sp);b.m.lookAt(p.clone().add(d))}
function bullets(dt){for(const b of SHOT){if(!b.on)continue;b.t+=dt;const a=b.m.position.clone();b.m.position.addScaledVector(b.v,dt);const p=b.m.position;PR.hitRay(a,p);if(Math.hypot(p.x-H.pos.x,p.z-H.pos.z)<.42&&p.y<1.8&&p.y>(H.st==='roll'?.9:0)){if(hurtH(6,b.v.clone().setY(0).normalize())){b.on=0;b.m.visible=false;continue}}if(b.t>2.2||Math.abs(p.x)>5.9||p.y<0){b.on=0;b.m.visible=false;fx.hit(p,p.y<.1?V(0,1,0):V(-Math.sign(p.x),0,0),p.y<.1)}}}
// ───── 두목 ─────
const BS=[['p1','p2'],['p6','k2'],['p3','k5'],['p7','p1','k3'],['p2','p4','fly']];
function bossIn(){boss.reset(0,-17.8,Math.PI,'guard');Object.assign(boss,{dead:0,hp:115,mx:115,st:'in',cd:1,sg:0,tok:0,fall:0,dt:0});for(const e of G.en)if(e.dead){rehat(e);e.show(false)}G.en=[];
  G.st='intro';IN.atk=0;H.vel.set(0,0,0);H.st='move';H.pos.set(0,0,-11.6);H.yaw=H.yt=Math.PI;H.yv=0;H.play('guard',{loop:1,cut:1});unload();G.cut=null;snd.gong(.9);music(3);const pt=()=>G.port;
  const go=()=>{H.face(Math.PI);boss.face(0);boss.yaw=boss.yt=0;boss.play('guard',{loop:1,bl:.1});snd.stomp(1);shake(.4);G.en.push(boss);boss.st='come';G.st='play';document.body.classList.add('boss');hud()};
  film([
    {d:2.1,on:()=>{later(1.0,()=>{boss.face(0,.16);snd.stomp(.5)})},cam:k=>{const b=boss.pos;cp.set(b.x+.9-.5*k,.42+.5*io(k),b.z+(pt()?4.6:4)-1.5*io(k));cl.set(b.x,1.05+.25*io(k),b.z);return{fov:pt()?46:36}}},
    {d:1.3,on:()=>{mono('\u201c그게 권법이냐, 권총이냐.\u201d',1700);boss.yaw=boss.yt=0},cam:k=>face1(boss,.22,k)},
    {d:1.2,on:()=>{mono('\u201c권법이다.\u201d',1500);snd.drum(1)},cam:k=>face1(H,-.24,k)},
    {d:2.0,on:()=>{title('두목','어느 쪽이 정통인가');snd.gong(.7);boss.play('salute',{rate:1.15,bl:.12})},cam:k=>{const p=H.pos;cp.set(p.x+.95-.12*k,.78,p.z+2.35-.3*k);cl.set(p.x+.05,1.12,p.z-2.5);return{fov:pt()?48:38,roll:.03}}}],go)}
function hurtB(b,n,dir,k){hud();if(b.hp<=0){b.dead=1;b.dt=-99;H.kills++;topple(b,dir,'kick',1.25);slow(.3,.8);snd.gong(1);music(0);for(const e of alive())kill(e,dirOf(yawTo(b.pos,e.pos)),'body',1);H.inv=99;ending(b);return}
  b.flinch(dir,.55*k);b.sg+=n;if(b.sg>10&&b.st!=='hit'){b.sg=0;b.st='hit';b.ht=.9;b.flinch(dir,1.6);b.vel.copy(dir).setY(0).multiplyScalar(6);b.play('back',{loop:1,bl:.07});b.rate=1.7}}
function bossAI(b,dt){const d=d2(b.pos,H.pos),y=yawTo(b.pos,H.pos);if(b.st==='hit'){b.vel.multiplyScalar(Math.exp(-5*dt));if((b.ht-=dt)<=0){b.st='come';b.cd=.25}return}
  if(b.st==='atk'){const c=b.cl;if(b.ei<(c.ev||[]).length)b.face(y-gy(c.ev[b.ei]),.06);if(b.gl){b.gl.t-=dt;const q=dirOf(b.yaw);b.vel.set(q.x*b.gl.v,0,q.z*b.gl.v);if(b.gl.t<=0)b.gl=null}else b.vel.multiplyScalar(Math.exp(-14*dt));for(const[q,l]of c.ev||[])if(l.length===1&&l!=='F'&&b.t>q-.14&&b.t<q+.1)b.aimAt(l,aimPt(b,H),.05);return}
  b.face(y,.07);b.cd-=dt;const o=dirOf(y),v=V();if(d>3.4)v.copy(o).multiplyScalar(4.8);b.vel.lerp(v,1-Math.exp(-8*dt));if(d>3.4)go(b,'run',clamp(Math.hypot(b.vel.x,b.vel.z)/A.moves.run.v,.6,1.5));else go(b,'guard');if(b.cd<0&&d<5.5&&!H.dead&&!G.ult&&!G.cut)combo(b)}
function combo(b){const ph=b.hp<b.mx*.5,L=BS[R()*(ph?BS.length:4)|0];let i=0;b.st='atk';const nx=()=>{if(b.st!=='atk'||b.dead)return;if(i>=L.length||H.dead){b.st='come';b.cd=ph?rr(.4,.9):rr(.7,1.4);b.play('guard',{loop:1,bl:.1});return}const n=L[i++],c=A.moves[n],kk=n[0]==='k',rate=ph?1.2:1.05,f=.05,d=d2(b.pos,H.pos),fw=c.h[(c.n-1)*3+2],ex=clamp(d-(kk?1.1:2.2)-fw,0,2.4),e0=c.ev[0][0];b.gl={v:ex/((e0-f)/rate),t:(e0-f)/rate};if(i===1){fx.glint(at(b,1),[3,2.6,2.4],.2,.16);snd.glint(.8)}snd.whoosh(.25,700);
    b.play(n,{from:f,rate,bl:.07,scale:d<2?.4:1,end:Math.min(c.len,c.ev[c.ev.length-1][0]+.22),ev:l=>{b.holdT=.05;snd.stomp(.7);snd.snap(1);fx.ring(b.pos.x,b.pos.z,1);if(l.length>1||l==='F'){if(d2(b.pos,H.pos)<1.95&&Math.abs(wrap(yawTo(b.pos,H.pos)-b.yaw))<1)hurtH(9,dirOf(b.yaw));return}const m=b.muzzle(l),q=at(H).sub(m).normalize();b.rc[l]=1;b.w[l].cy+=1.05;fx.muzzle(m,q,1);flash(m,1.2);snd.shot(1);shake(.2);for(const a of ph?[-.16,0,.16]:[0])bullet(m,q.clone().applyAxisAngle(V(0,1,0),a),17)},done:nx})};nx()}
// ───── 진행 ─────
function start(zone=0){audio();document.body.className='play';G.st='intro';Object.assign(G,{zone,left:0,atk:0,nx:0,slow:0,stat:{sh:0,hurt:0,t:0}});for(const e of POOL){rehat(e);e.show(false);if(e.las)e.las.visible=false}boss.show(false);for(const b of SHOT){b.on=0;b.m.visible=false}G.en=[];G.ult=G.fire=G.cut=G.sc=null;G.bm.visible=false;G.li=0;document.body.classList.remove('cine','skp','boss');for(const s of['L','R'])H.w[s].op=0;for(const l of LD){l.on=0;l.g.visible=false}H.dash=null;H.hold=0;LT.length=0;Object.assign(IN,{atk:0,tap:0,kick:0,roll:0,ult:0});jars();const z0=[20.6,6.8,-8.6][zone];H.reset(0,z0,Math.PI,'guard');resetH();hud();music(0);snd.gong(.8);C.yaw=Math.PI;G.cin={k:'start',t:0,d:1.9};$('cmb').className='';
  const ready=()=>{H.wk=0;H.play('finish',{from:.5,rate:1.2,bl:.08,done:()=>{H.play('guard',{loop:1,bl:.07});snd.stomp(1);snd.snap(1.1);fx.ring(H.pos.x,H.pos.z,1.2);shake(.3);G.st='play';zoneIn()}})};
  AC.y=AC.g=C.yaw=Math.PI;AC.v=0;H.wk=0;if(zone||G.seen.intro){G.cin={k:'start',t:0,d:1.9};return ready()}
  G.seen.intro=1;G.cin=null;H.reset(0,22.4,Math.PI,'walk');H.wk=A.moves.walk.v;const P=H.pos,pt=()=>G.port;
  film([
    {d:2.0,cam:k=>{cp.copy(P).addScaledVector(dirOf(H.yaw+.28),1.55-.25*k).setY(.17);cl.copy(P).setY(.34);return{fov:pt()?44:34,roll:-.03}}},
    {d:2.1,on:()=>mono('18대째 이어온 권법이다.',2100),cam:k=>face1(H,.62-.18*k,k)},
    {d:2.3,on:()=>later(.3,()=>mono('총은, 18대인 내가 넣었다.',2300)),cam:k=>{cp.copy(P).addScaledVector(dirOf(H.yaw),-1.9-.5*k).setY(.55+1.35*io(k));cp.x+=.35;cl.copy(P).addScaledVector(dirOf(H.yaw),3).setY(1.55-.35*k);return{fov:pt()?54:44}}},
    {d:1.15,on:()=>{H.wk=0;H.play('draw',{bl:.10,ev:()=>{for(const s of['L','R']){H.twirl(s,2,.36);fx.glint(H.muzzle(s),[5,4,3.4],.26,.24)}snd.spin();snd.glint(1)}})},cam:k=>{cp.copy(P).addScaledVector(dirOf(H.yaw+.16-.3*k),(pt()?1.55:1.3)-.2*k).setY(1.30);cl.copy(P).setY(1.40);return{fov:pt()?44:34,roll:.05}}}],()=>{H.wk=0;G.cin={k:'start',t:.5,d:1.9};ready()})}
// 눈을 가까이
const face1=(a,o,k)=>{const p=a.part('Head');cp.copy(p).addScaledVector(dirOf(a.yaw+o),(G.port?.92:.80)-.10*k).setY(p.y+.02);cl.copy(p).setY(p.y+.045);return{fov:G.port?34:26}};
function ending(b){const m=H.pos.clone().lerp(b.pos,.5),y=yawTo(H.pos,b.pos),sd=side(y,1.35,4),pt=()=>G.port;
  film([
    {d:1.6,cam:k=>{const q=b.pos.clone().addScaledVector(dirOf(y),-.25);cp.copy(q).addScaledVector(dirOf(y+sd*(2.0-.25*k)),pt()?3.3:2.8).setY(.42);cl.copy(q).setY(.92-.3*k);return{fov:pt()?52:42,roll:sd*.05}}},
    {d:2.9,on:()=>{H.st='bow';H.vel.set(0,0,0);H.play('salute',{rate:1,bl:.14});mono('많이 배웠습니다.',2600)},cam:k=>{cp.copy(H.pos).addScaledVector(dirOf(H.yaw+.30-.22*io(k)),(pt()?2.3:1.9)-.45*io(k)).setY(1.22);cl.copy(H.pos).setY(1.27);return{fov:pt()?46:38}}},
    {d:4.2,on:()=>{H.pos.set(0,0,-13.5);H.yaw=H.yt=0;H.yv=0;H.play('walk',{loop:1,cut:1});H.wk=A.moves.walk.v;H.robe.reset&&H.robe.reset();H.w.L.T.rotation.x=0;later(.8,()=>title('끝','절권총'));later(1.6,()=>mono('사부님께는 말씀드리지 않을 생각이다.',2600));snd.gong(1)},cam:k=>{cp.set(.35,.6+1.9*io(k),-16.4+.5*k);cl.copy(H.pos).setY(1.35+.5*io(k));return{fov:pt()?52:42}}}],()=>{H.wk=0;over(true)})}
function zoneIn(){const z=ZONE[G.zone];G.left=z.n;G.sp=.1;G.zi=1;music(z.m);snd.drum(1);snd.drum(.7,.18);(G.zone||1)&&title(z.t,['제일장','제이장','제삼장'][G.zone]);if(G.zone)later(1.5,()=>mono(z.q,3600));hud()}
function over(w){if(G.st==='over')return;G.st='over';IN.atk=0;document.body.className='over';const s=G.stat;$('rk').textContent=w?'정통 계승':'수련 부족';$('re').textContent=w?'처음부터 다시':'이어서 다시';G.ck=w?0:G.zone;const m=Math.floor(s.t/60),q=Math.floor(s.t%60);$('rs').innerHTML='';for(const[a,b]of[['쓰러뜨림',H.kills+'명'],['깨달음',s.sh+'발'],['시간',m+':'+String(q).padStart(2,'0')]]){const d=document.createElement('div'),x=document.createElement('b'),y=document.createElement('span');x.textContent=b;y.textContent=a;d.append(x,y);$('rs').append(d)}music(0)}
// ───── 연출 감독: 장면마다 스스로 컷을 고른다 ─────
function cut(k,d,o={}){if(calm&&k[0]!=='u')return;G.cut={k,d,t:0,n:1,fov:G.port?50:40,...o}}
const side=(y,a,d)=>{const f=s=>Math.abs(H.pos.x+Math.sin(y+s*a)*d);return f(1)<=f(-1)?1:-1};
function shotCam(c,dt,p,l){const P=H.pos,k=c.t/c.d,y0=H.fy??H.yaw,pt=G.port;let hard=c.n;if(c.n){c.n=0;c.y=H.yt;c.s=c.s||side(H.yt,.7,2.4)}
  const put=(y,d,h,lh,o)=>{const q=o||P;p.copy(q).addScaledVector(dirOf(y),d).setY(h);l.copy(q).setY(lh)};
  if(c.k==='rl'){c.ry=c.ry??C.yaw+Math.PI;c.sg=c.sg??(wrap(H.yt-c.ry)>=0?1:-1);put(c.ry+c.sg*.22*io(k),(pt?2.55:2.15)-.25*io(k),1.12,1.16);c.fov=pt?52:42}
  else if(c.k==='u0'){put(c.y-.10+.2*k,(pt?1.75:1.5)-.3*io(k),1.18,1.36);c.roll=-.07;c.fov=pt?44:36}
  else if(c.k==='u1'){const top=c.top&&c.top>0;if(top){c.top-=dt;if(!c.tp){c.tp=1;hard=1}p.copy(P).add(V(.01,4.25,.5));l.copy(P).setY(.4);c.roll=.5+c.t*1.2;c.fov=pt?74:62}else{if(c.tp){c.tp=0;c.top=0;hard=1}c.a=(c.a??c.y+.9)-dt*3.1;put(c.a,pt?3.5:3.0,.62+.5*k,1.0);c.roll=.11*Math.sin(c.t*3);c.fov=pt?56:46}}
  else if(c.k==='u2'){const y=y0+c.s*1.35,q=P.clone().addScaledVector(dirOf(y0),.35);put(y,pt?3.9:3.1,.55,pt?.95:.9,q);c.roll=c.s*.08;c.fov=pt?52:42;if(H.name==='roll')l.y=.75}
  else if(c.k==='u3'){const a=c.y-Math.PI/2,y=a+.40-.10*k,q=P.clone().addScaledVector(dirOf(a),.10);put(y,(pt?2.75:2.35)-.18*k,1.36,1.33,q);c.roll=.05;c.fov=pt?50:42}
  else if(c.k==='u4'){put(c.y+.10-.14*k,(pt?5.3:3.7)-.35*k,.62,1.02);c.roll=-.02;c.fov=pt?52:46}
  else if(c.k==='bul'){const q=c.a.clone().lerp(c.b,.04+.96*k*k*(1.6-.6*k)),d=c.b.clone().sub(c.a).normalize(),r=V(-d.z,0,d.x).multiplyScalar(c.s*.17);p.copy(q).addScaledVector(d,-.34+.10*k).add(r);p.y+=.045;l.copy(q).addScaledVector(d,.22);G.bm.visible=true;G.bm.position.copy(q);G.bm.scale.set(.85,.85,1.35);G.bm.lookAt(q.clone().add(d));G.bm.rotateZ(c.t*40);c.roll=c.s*.06;c.fov=pt?46:38;c.w=(c.w||0)-dt;if(c.w<0){c.w=.03;fx.p({x:q.clone().addScaledVector(d,-.05),v:V(),s0:.008,s1:.05,c:[.6,.66,.74],a:.22,l:.5*.05,f:-1,add:0,w:0})}}
  else if(c.k==='prof'){const f=dirOf(y0),q=P.clone().addScaledVector(f,pt?.58:.60);put(y0+c.s*(1.30-.25*k),(pt?2.75:1.85),1.30,1.33,q);c.roll=-c.s*.03;c.fov=pt?50:42}
  else if(c.k==='ots'){const e=c.e,f=dirOf(yawTo(P,e.pos)),r=V(-f.z*c.s,0,f.x*c.s),D_=Math.min(3.6,Math.max(2,d2(P,e.pos)));p.copy(P).addScaledVector(f,D_+.75-.25*k).addScaledVector(r,.52).setY(1.50);l.copy(P).addScaledVector(r,.04).setY(1.24);c.roll=c.s*.04;c.fov=pt?46:38}
  else if(c.k==='lowf'){put(y0+c.s*(.52-.2*k),(pt?2.3:1.9)-.2*k,.38,1.14);c.roll=c.s*.09;c.fov=pt?54:46}
  else if(c.k==='kill'){const e=c.e;if(hard){c.q=e.pos.clone();c.f=dirOf(yawTo(P,e.pos));c.r=V(-c.f.z*c.s,0,c.f.x*c.s)}p.copy(c.q).addScaledVector(c.f,(pt?4.3:3.7)-.35*k).addScaledVector(c.r,1.0).setY(.40);l.copy(c.q).addScaledVector(c.f,.2).addScaledVector(c.r,-.10).setY(1.0-.25*k);c.roll=c.s*.06;c.fov=pt?50:42}
  else if(c.k==='gun'){const e=c.e,b=dirOf(yawTo(P,e.pos)),q=P.clone().addScaledVector(b,-.9).add(V(-b.z*.42*c.s,0,b.x*.42*c.s));p.copy(q).setY(1.52);l.copy(e.pos).setY(1.1);c.roll=-c.s*.05;c.fov=pt?46:38}
  else if(c.k==='low'){put(c.y+Math.PI-.5*c.s,pt?2.9:2.5,.28,1.05);c.roll=c.s*.10;c.fov=pt?56:48}
  return hard}
// 결정적인 순간에만 짧게 끼어든다
function director(e,part){if(G.ult||G.cut||calm||G.st!=='play'||e.boss)return;if(!alive().length&&G.left<=0){cut('kill',1.15,{e});slow(.26,.7);return}if(part==='kick'&&G.t-(G.lc||-9)>1.2){G.lc=G.t;slow(.45,.07);G.punch=1}}
// 몰아칠 때 이따금 다른 각도를 끼워 넣는다. 조작은 끊기지 않는다
function insert(e,d){if(calm||G.cut||G.sc||G.ult||G.st!=='play'||H.hits<5||G.t-(G.li||0)<6.5||d>6)return;G.li=G.t;const near=alive().some(q=>q!==e&&d2(q.pos,H.pos)<2.2&&Math.abs(wrap(yawTo(H.pos,q.pos)-yawTo(H.pos,e.pos)))>.6),L=near?['prof','lowf']:d>2.4?['ots','prof','lowf']:['prof','lowf'];H.fy=yawTo(H.pos,e.pos);G.lk=((G.lk||0)+1)%L.length;cut(L[G.lk],.95,{e,s:side(H.fy,1.3,2.4)})}
// 이어지는 장면 (누르면 넘어간다)
function film(L,done){G.sc={L,i:-1,t:0,done};document.body.classList.add('cine','skp');shotN()}
function shotN(){const s=G.sc;s.i++;s.t=0;s.n=1;if(s.i>=s.L.length)return sceneEnd();const q=s.L[s.i];q.on&&q.on()}
function sceneEnd(){const s=G.sc;if(!s)return;G.sc=null;document.body.classList.remove('cine','skp');$('mono').className='';G.snap=1;s.done()}
// ───── 독백과 초식 이름 ─────
let mt;function mono(t,ms=2300){const e=$('mono');e.textContent=t;e.className='';void e.offsetWidth;e.className='on';clearTimeout(mt);mt=setTimeout(()=>e.className='',ms)}
let tt2;function title(a,b){const e=$('ttl');e.innerHTML='';const s=document.createElement('span'),q=document.createElement('b');s.textContent=b;q.textContent=a;e.append(s,q);e.className='';void e.offsetWidth;e.className='on';clearTimeout(tt2);tt2=setTimeout(()=>e.className='',1500)}
// ───── 카메라 ─────
const cp=V(),cl=V();
// 자동 카메라: 사방 24방향을 점수로 비교해 주인공과 상대가 함께, 가려지지 않고 들어오는 화면을 고른다
const AC={y:Math.PI,g:Math.PI,v:0,d:3.5,dg:3.5,o:0,og:0,ov:0,h:1.2,hg:1.2,t:0,sd:1},PIL=[[-3.6,7.5],[3.6,7.5],[-3.6,-8],[3.6,-8]];
function camThink(){const pt=G.port,P=H.pos,hf=Math.atan(Math.tan((pt?57:43)*D/2)*cam.aspect),base=pt?3.3:3.15,L=alive().filter(e=>d2(e.pos,P)<9).sort((a,b)=>d2(a.pos,P)-d2(b.pos,P)).slice(0,4);
  if(!L.length){const o=wrap(AC.y-Math.PI);AC.g=Math.PI+clamp(o,-.38,.38);AC.dg=base+.25;AC.og=0;AC.hg=1.3;return}
  const W=L.map(e=>(e.tok?1.6:1)*(e===H.tg?3.6:1)*(e.boss?2:1)/(1+.3*d2(e.pos,P))),b=V();L.forEach((e,i)=>b.addScaledVector(dirOf(yawTo(P,e.pos)),W[i]));const by=Math.atan2(b.x,b.z),dl=pt?.33:.95,
  sc=y=>{let s=0,x=P.x-Math.sin(y)*base,z=P.z-Math.cos(y)*base;x=clamp(x,-5.4,5.4);z=clamp(z,-20.2,23.4);const c={x,z},R0=d2(c,P),y2=yawTo(c,P);if(R0<base*.88)s+=(base*.88-R0)*2.4;s+=Math.abs(wrap(y2-y))*.8;
    L.forEach((e,i)=>{const a=wrap(yawTo(c,e.pos)-y2),r=d2(c,e.pos),w=W[i];if(Math.abs(a)>hf*1.45)s+=w*(1.5+.8*Math.min(1.2,Math.abs(a)-hf*1.45));if(r<R0&&Math.abs(a)*r<.62)s+=w*2+.9;if(r<1.7)s+=1.6;else if(r<R0)s+=.4*w;if(r>R0&&Math.abs(a)*R0<.34)s+=.6*w});
    for(const[u,v]of PIL){const dx=P.x-c.x,dz=P.z-c.z,t=clamp(((u-c.x)*dx+(v-c.z)*dz)/(dx*dx+dz*dz),0,1),q=Math.hypot(c.x+dx*t-u,c.z+dz*t-v);if(q<.62)s+=1.6}
    const o=wrap(y-by);s+=(Math.abs(o)-dl)**2*.55;if(Math.sign(o)!==AC.sd)s+=.35;return s+Math.abs(wrap(y-AC.y))*.34};
  let bs=sc(AC.g)-.22,bg=AC.g;for(let k=-11;k<=12;k++){const y=AC.y+k*Math.PI/12,s=sc(y);if(s<bs){bs=s;bg=y}}AC.g=wrap(bg);AC.sd=Math.sign(wrap(AC.g-by))||1;AC.sc=bs;
  // 그 방향에서 누구를 어디에 둘지: 주인공은 한쪽 3분의 1, 상대는 맞은편
  const c={x:clamp(P.x-Math.sin(AC.g)*base,-5.4,5.4),z:P.z-Math.cos(AC.g)*base},y2=yawTo(c,P);let lo=0,hi=0;const tg=H.tg&&L.includes(H.tg)?H.tg:null;(tg&&pt?[tg]:L.slice(0,pt?2:3)).forEach(e=>{const a=wrap(yawTo(c,e.pos)-y2);if(Math.abs(a)<hf*2.3){lo=Math.min(lo,a);hi=Math.max(hi,a)}});const sp=hi-lo;AC.og=clamp((lo+hi)/2,-hf*.64,hf*.64);AC.dg=base*clamp(sp/(hf*1.5),1,1.28)+(boss.g.visible&&!boss.dead?.15:0);AC.hg=1.16+.07*L.length}
function camAuto(dt,mv){if((AC.t-=dt)<0){AC.t=.08;camThink()}const e=wrap(AC.g-AC.y),w=mv?3.2:5,mx=mv?1.6:3.4;{const fh=Math.atan(Math.tan(cam.fov*D/2)*cam.aspect),yl=yawTo(C.p,C.l);AC.bl=alive().some(q=>d2(q.pos,H.pos)<8)&&!alive().some(q=>d2(q.pos,H.pos)<8&&Math.abs(wrap(yawTo(C.p,q.pos)-yl))<fh*.95)?(AC.bl||0)+dt:0}
  if((AC.bl>.35||(Math.abs(e)>1.15&&!mv))&&Math.abs(e)>.35&&G.t-(AC.lc||-9)>1.9&&!G.cut){AC.bl=0;AC.lc=G.t;G.snap=1}AC.v+=(w*w*e-2*w*AC.v)*dt;AC.v=clamp(AC.v,-mx,mx);AC.y=wrap(AC.y+AC.v*dt);const k=1-Math.exp(-4.2*dt);AC.o+=(AC.og-AC.o)*k;AC.d+=(AC.dg-AC.d)*k;AC.h+=(AC.hg-AC.h)*k}
function camSnap(){camThink();AC.y=AC.g;AC.v=0;AC.o=AC.og;AC.d=AC.dg;AC.h=AC.hg;C.yaw=AC.y}
// 임계 감쇠 스프링: 출렁임 없이 따라붙는다
function sd1(x,t,v,w,dt){const e=Math.exp(-w*dt);for(const k of['x','y','z']){const d=x[k]-t[k],c=(v[k]+w*d)*dt;v[k]=(v[k]-w*c)*e;x[k]=t[k]+(d+c)*e}}
const nz1=(t,s)=>Math.sin(t*1.0+s)*.5+Math.sin(t*2.17+s*1.7)*.3+Math.sin(t*4.1+s*2.9)*.2;
function camera(dt){let fov=G.port?58:47,cut=0,roll=0,bars=0;if(G.cut&&G.cut.t>=G.cut.d){const c0=G.cut;G.cut=null;if(G.st==='play'&&!G.ult){if(c0.k==='rl')C.ret=.6;else G.snap=1}}const c=G.cin;
  if(G.st==='title'){const a=.45+Math.sin(G.t*.16)*.7;cp.set(H.pos.x+Math.sin(a)*3.5,1.05,H.pos.z+Math.cos(a)*3.5);cl.set(H.pos.x,G.port?.50:1.15,H.pos.z);if(!G.port)cl.addScaledVector(V(Math.cos(a),0,-Math.sin(a)),-.85);fov=G.port?52:44;cut=!G.tc;G.tc=1;if(!cut){C.p.lerp(cp,1-Math.exp(-5*dt));C.l.lerp(cl,1-Math.exp(-5*dt))}}
  else{G.tc=0;if(c&&(c.t+=dt)>=c.d)G.cin=null;
    if(G.sc){const s=G.sc;s.t+=dt;if(s.t>=s.L[s.i].d)shotN();if(G.sc){const q=G.sc.L[G.sc.i],o=q.cam(Math.min(1,G.sc.t/q.d))||{};fov=o.fov||fov;roll=o.roll||0}cut=1;bars=1}
    else if(G.cin&&c.k==='start'){const k=io(c.t/c.d),a=C.yaw+Math.PI*(1-k);cp.copy(H.pos).addScaledVector(dirOf(a),-(2.9+1.3*k)).setY(1.15+.8*k);cl.copy(H.pos).addScaledVector(dirOf(C.yaw),.8*k).setY(1.35-.3*k);fov=(G.port?50:40)+12*k;cut=1}
    else if(G.cin&&c.k==='boss'){const b=boss.pos,k=io(c.t/c.d);cp.set(b.x+1.2-.9*k,1.0+.4*k,b.z+4.4-1.5*k);cl.set(b.x,1.4,b.z);fov=G.port?52:38;cut=c.t<=dt*1.5;c.z=1}
    else if(G.cin&&c.k==='end'){const p=c.e.pos;if(c.t<1.15){const m=H.pos.clone().lerp(p,.5),y=yawTo(H.pos,p);c.s=c.s||side(y,1.35,4);cp.copy(m).addScaledVector(dirOf(y+c.s*1.35),G.port?4.3:3.4).setY(.7);cl.copy(m).setY(.95);cut=c.t<=dt*1.5}else{const k=io((c.t-1.15)/2.6);cut=!c.z2;c.z2=1;cp.copy(H.pos).addScaledVector(dirOf(H.yaw+.28-.2*k),(G.port?2.5:2.1)-.35*k).setY(1.18);cl.copy(H.pos).setY(1.2)}fov=G.port?50:42;bars=1}
    else if(G.cut&&(G.cut.t+=dt)<G.cut.d){cut=shotCam(G.cut,dt,cp,cl);fov=G.cut.fov;roll=G.cut.roll||0;bars=1;if(G.cut.k==='rl'){cut=0;bars=0}if(/prof|ots|lowf/.test(G.cut.k))bars=0}
    else{C.free=Math.max(0,C.free-dt);const il=Math.hypot(J.x,J.y);if(G.snap&&G.st==='play')camSnap();if(C.free>0){AC.y=AC.g=C.yaw;AC.v=0;AC.o*=Math.exp(-4*dt)}else camAuto(dt,il>.15);C.yaw=AC.y;C.yv=AC.v;if(C.cy!==undefined&&il>.15&&!G.cut){const q=wrap(C.yaw-C.cy);C.cy+=clamp(q,-.9*dt,.9*dt)}
      const dir=dirOf(AC.y),lk=dirOf(AC.y+AC.o);cp.copy(H.pos).addScaledVector(dir,-AC.d).setY(AC.h);if(C.free>0)cp.y+=C.pitch*2;cl.copy(cp).addScaledVector(lk,AC.d+.6).setY(G.port?.86:1.02);fov=G.port?57:43}
    cp.x=clamp(cp.x,-5.6,5.6);cp.z=clamp(cp.z,-20.4,23.6);if(G.snap){G.snap=0;cut=1}if(!cut){const q=G.cut?(G.cut.k==='rl'?5.5:16):(C.ret=(C.ret||0)-dt)>0?5:9.5;sd1(C.p,cp,C.pv,q,dt);sd1(C.l,cl,C.lv,q*1.15,dt)}}
  // 주인공은 어떤 경우에도 화면 안에
  if(!cut&&!G.cut&&G.st==='play'){const hf=Math.atan(Math.tan(cam.fov*D/2)*cam.aspect)*.68,yl=yawTo(C.p,C.l),q=wrap(yawTo(C.p,H.pos)-yl);if(Math.abs(q)>hf){const y=yl+q-Math.sign(q)*hf,r=d2(C.p,C.l);C.l.x=C.p.x+Math.sin(y)*r;C.l.z=C.p.z+Math.cos(y)*r}}
  if(cut){C.p.copy(cp);C.l.copy(cl);C.pv.set(0,0,0);C.lv.set(0,0,0)}G.shake*=Math.exp(-8*dt);G.kp.multiplyScalar(Math.exp(-9*dt));const tr=G.shake*G.shake,tt=G.t,hh=calm?0:.006;cam.position.copy(C.p).add(G.kp).add(V(nz1(tt*.9,1)*hh+nz1(tt*34,4)*.030*tr,nz1(tt*1.1,2)*hh+nz1(tt*37,5)*.030*tr,nz1(tt*.8,3)*hh));cam.lookAt(C.l.x,C.l.y,C.l.z);if(!calm){cam.rotateX(nz1(tt*.7,7)*.0022+nz1(tt*31,8)*.016*tr);cam.rotateZ(nz1(tt*.6,9)*.0025+nz1(tt*29,6)*.020*tr)}{const tr=roll||clamp(-C.yv*.045+(H.st==='atk'&&H.kick?.035*(H.ki%2?1:-1):0),-.07,.07);G.roll=(G.roll||0)+(tr-(G.roll||0))*(cut?1:1-Math.exp(-6*dt));if(!calm)cam.rotateZ(G.roll);const bt=bars&&!calm?(G.port?.085:.10):0;G.bars=(G.bars||0)+(bt-(G.bars||0))*Math.min(1,dt*14);post.un.bars.value=G.bars<.002?0:G.bars}G.punch=(G.punch||0)*Math.exp(-7*dt);G.fv=(G.fv||fov)+(fov+G.foc*5-G.punch*6-(G.fv||fov))*(cut?1:1-Math.exp(-7*dt));if(Math.abs(cam.fov-G.fv)>.01){cam.fov=G.fv;cam.updateProjectionMatrix()}}
// ───── 입력·화면 ─────
const K={},J={x:0,y:0,id:null};
function ui(){const dn={bA:()=>{IN.atk=1;IN.tap=.3},bK:()=>IN.kick=.3,bR:()=>IN.roll=.25,bU:()=>IN.ult=.3};
  for(const k in dn){const e=$(k);e.addEventListener('pointerdown',x=>{x.preventDefault();x.stopPropagation();try{e.setPointerCapture(x.pointerId)}catch{}e.classList.add('dn');if(G.st==='play')dn[k]()});for(const q of['pointerup','pointercancel'])e.addEventListener(q,()=>{e.classList.remove('dn');if(k==='bA')IN.atk=0})}
  const km={KeyJ:dn.bA,KeyK:dn.bK,KeyL:dn.bR,ShiftLeft:dn.bR,Space:dn.bU};addEventListener('keydown',e=>{if(e.repeat)return;K[e.code]=1;if(G.st==='play'&&km[e.code]){e.preventDefault();km[e.code]()}});addEventListener('keyup',e=>{K[e.code]=0;if(e.code==='KeyJ')IN.atk=0});addEventListener('blur',()=>{for(const k in K)K[k]=0;IN.atk=0});
  const z=$('pad'),kb=$('knob'),bs=$('base');let cx=0,cy=0;const P=new Map();
  addEventListener('pointerdown',()=>{if(G.sc&&G.sc.t+G.sc.i>.35)sceneEnd()});
  z.addEventListener('pointerdown',e=>{try{z.setPointerCapture(e.pointerId)}catch{}if(e.pointerType==='mouse'){if(G.st==='play'){if(e.button===0)dn.bA();else if(e.button===2)dn.bK()}return}if(J.id===null&&e.clientX<innerWidth*.5){J.id=e.pointerId;cx=e.clientX;cy=e.clientY;bs.style.cssText=`left:${cx}px;top:${cy}px;opacity:1`}else P.set(e.pointerId,[e.clientX,e.clientY])});
  z.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){C.yaw-=e.movementX*.0032;C.pitch=clamp(C.pitch+e.movementY*.002,-.05,.5);C.free=1.5;return}if(e.pointerId===J.id){let x=(e.clientX-cx)/48,y=(e.clientY-cy)/48;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}J.x=x;J.y=y;kb.style.transform=`translate(${x*40}px,${y*40}px)`}else if(P.has(e.pointerId)){const p=P.get(e.pointerId);C.yaw-=(e.clientX-p[0])*.0065;C.pitch=clamp(C.pitch+(e.clientY-p[1])*.003,-.05,.5);C.free=1.8;P.set(e.pointerId,[e.clientX,e.clientY])}});
  for(const q of['pointerup','pointercancel'])z.addEventListener(q,e=>{P.delete(e.pointerId);if(e.pointerType==='mouse')IN.atk=0;if(e.pointerId===J.id){J.id=null;J.x=J.y=0;kb.style.transform='';bs.style.cssText=''}});z.addEventListener('contextmenu',e=>e.preventDefault());
  $('go').onclick=()=>start(0);$('re').onclick=()=>start(G.ck||0);const m=$('mu');m.onclick=()=>{const v=m.getAttribute('aria-pressed')!=='true';m.setAttribute('aria-pressed',v);m.textContent=v?'소리 꺼짐':'소리 켜짐';mute(v)}}
let hh={};const set=(k,v,f)=>{if(hh[k]!==v){hh[k]=v;f(v)}};
function hud(){if(!H)return;set('hp',Math.round(Math.max(0,H.hp)),v=>$('hp').style.transform=`scaleX(${v/100})`);document.body.classList.toggle('low',H.hp<30);set('ga',Math.round(H.ga),v=>{$('ug').style.strokeDashoffset=207.3*(1-v/100);$('bU').classList.toggle('rdy',v>=100)});set('bp',boss?Math.round(Math.max(0,boss.hp||0)/(boss.mx||115)*100):0,v=>$('bp').style.transform=`scaleX(${v/100})`)}
// ───── 한 프레임 ─────
function step(rdt){U.time.value+=rdt;if(G.slow>0){G.slow-=rdt;G.ts+=(G.slowTo-G.ts)*Math.min(1,rdt*30)}else G.ts+=(1-G.ts)*Math.min(1,rdt*12);const dt=rdt*G.ts;G.t+=rdt;if(G.st==='play')G.stat.t+=rdt;G.atk-=dt;
  for(let i=LT.length-1;i>=0;i--){const l=LT[i];l.t-=dt;if(l.t<=0){LT.splice(i,1);l.f()}}
  hero(dt);H.update(dt);H.robe.step(dt);H.pony.step(dt);hats(dt);if(boss.robe&&boss.g.visible)boss.robe.step(dt);loadStep(dt);if(H.sm)for(const s in H.sm)if((H.sm[s]-=dt)>0&&(H.sq=(H.sq||0)+dt)>.045){H.sq=0;fx.wisp(H.muzzle(s))}document.body.classList.toggle('cutin',!!G.cut&&!/prof|ots|lowf/.test(G.cut.k)||(!!G.cin&&G.cin.k!=='start'));barrage(dt);if((G.sv=(G.sv||0)-dt)<0){G.sv=.16;const v=[[-3.4,1],[2.6,-5.5],[-1.5,6.5],[3.2,12.5],[-3.2,17],[1.8,-13]].sort((a,b)=>Math.hypot(a[0]-H.pos.x,a[1]-H.pos.z)-Math.hypot(b[0]-H.pos.x,b[1]-H.pos.z))[R()*2|0];fx.steam(v[0],v[1])}
  if(G.st==='play'&&!H.dead){const z=ZONE[G.zone],n=alive().length;G.sp-=dt;if(G.left>0&&G.sp<0&&G.en.filter(e=>!e.dead).length<z.max){if(spawn()){G.left--;G.sp=n<2?.25:rr(.4,1)}else G.sp=.3}
    if(G.zi&&G.left<=0&&!G.en.some(e=>!e.dead)){G.zi=0;H.hp=Math.min(100,H.hp+30);if(z.boss)later(.8,bossIn);else{$('go2').className='on';later(.1,()=>snd.drum(.8))}}
    if(!G.zi&&!z.boss&&H.pos.z<z.z-.8){G.zone++;$('go2').className='';zoneIn()}hud()}
  for(const e of[...G.en]){if(e.boss){if(!e.dead)bossAI(e,dt);else falling(e,dt)}else enemy(e,dt);e.update(dt)}if(!G.en.includes(boss)&&boss.g.visible)boss.update(dt);bullets(dt);
  const L=[H,...G.en.filter(e=>!e.dead&&!e.fall)],lo=G.zi?ZONE[G.zone].z:G.zone<2?ZONE[G.zone+1].z:-18.4;
  for(let i=0;i<L.length;i++){const a=L[i];for(let j=i+1;j<L.length;j++){const b=L[j],x=b.pos.x-a.pos.x,z=b.pos.z-a.pos.z,q=Math.hypot(x,z)||.01,m=.72;if(q<m){const k=(m-q)/q*(i?.5:.85)*Math.min(1,dt*18);b.pos.x+=x*k;b.pos.z+=z*k;if(i){a.pos.x-=x*k;a.pos.z-=z*k}}}a.pos.x=clamp(a.pos.x,-4.9,4.9);a.pos.z=clamp(a.pos.z,i?-18.8:lo,22.6);for(const x of[-3.6,3.6])for(const z of[7.5,-8]){const dx=a.pos.x-x,dz=a.pos.z-z,q=Math.hypot(dx,dz)||.01;if(q<.62){a.pos.x=x+dx/q*.62;a.pos.z=z+dz/q*.62}}}
  fx.update(dt,rdt,cam,snd);fx.dust.visible=false;fx.dust.__v=0;PR.update(dt);camera(rdt);W.F.intensity*=Math.exp(-26*rdt);fx.fp.value.w*=Math.exp(-24*rdt);const u=post.un;G.foc*=Math.exp(-4*rdt);u.focus.value=calm?0:G.foc;{const cl_=G.cut||G.cin||G.sc||G.st==='title',sb=G.cin&&G.cin.k==='boss'?boss.pos:G.cut&&G.cut.k==='bul'?G.bm.position:G.cut&&G.cut.k==='kill'?G.cut.e.pos:G.sc&&G.sc.sb?G.sc.sb.pos:H.pos,f=G.sc?C.p.distanceTo(C.l):Math.hypot(C.p.x-sb.x,C.p.y-1.15,C.p.z-sb.z);u.df.value.x+=(f-u.df.value.x)*Math.min(1,rdt*(G.cut?30:6));u.df.value.y=cl_?3.6:1.4;u.df.value.z=cl_?.075:.10}G.hurt=(G.hurt||0)*Math.exp(-3.5*rdt);u.hurt.value=Math.max(G.hurt,H.hp<30&&G.st==='play'?.2+.07*Math.sin(G.t*5):0);u.desat.value+=((H.dead?.7:0)-u.desat.value)*Math.min(1,rdt*6)}
window.__g={AM,AC,get W(){return W},get post(){return post},get R3(){return R3},set cam2(f){G.cam2=f},G,step,draw,IN,J,C,Q,POOL,SHOT,get H(){return H},get boss(){return boss},get cam(){return cam},start,alive,bossIn};
boot().catch(e=>{console.error(e);$('ld').textContent='불러오지 못했습니다. 새로고침해 주세요. ('+e.message+')'});
