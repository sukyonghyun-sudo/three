// 한 사람: 실제 무술가의 모션 캡처를 재생한다.
// 전환은 '관성 블렌딩' — 직전 자세와 속도의 차이만 부드럽게 사라지게 해서, 원래 동작의 날카로움이 뭉개지지 않는다.
import * as THREE from 'three';
import * as SK from 'three/addons/utils/SkeletonUtils.js';
import {Rig,V,Q,clamp,D,TILT} from './rig.js';
import {Trail,Tassel} from './fx.js';
export const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
export const io=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const NB=17,SD=['L','R'],AX=V(1,0,0),UP=V(0,1,0);
// 0 골반 1 가슴 2 머리 | 3-6 왼팔 7-10 오른팔 | 11-13 왼다리 14-16 오른다리
export class Moves{constructor(j){for(const k in j){const c=j[k],b=atob(c.q),u=new Uint8Array(b.length);for(let i=0;i<u.length;i++)u[i]=b.charCodeAt(i);const s=new Int16Array(u.buffer),q=new Float32Array(s.length);for(let i=0;i<s.length;i++)q[i]=s[i]/32767;this[k]={...c,q,len:(c.n-1)/c.f,still:k==='guard'||k==='box'};if(/^(k|d\d|p|guard|fly)/.test(k))this[k+'m']=flip(this[k])}}}
// 좌우를 뒤집은 동작
const MI=[0,1,2,7,8,9,10,3,4,5,6,14,15,16,11,12,13],SW={L:'R',R:'L',LF:'RF',RF:'LF'};
function flip(c){const q=new Float32Array(c.q.length),h=c.h.slice();for(let i=0;i<c.n;i++){for(let b=0;b<NB;b++){const a=(i*NB+b)*4,o=(i*NB+MI[b])*4;q[a]=c.q[o];q[a+1]=-c.q[o+1];q[a+2]=-c.q[o+2];q[a+3]=c.q[o+3]}h[i*3]=-h[i*3]}return{...c,q,h,c:[c.c[1],c.c[0]],ev:(c.ev||[]).map(e=>[e[0],SW[e[1]]||e[1],...(e.length>2?[-e[2]]:[])])}}
function sample(c,t,out){let x=t*c.f;if(c.loop)x=((x%(c.n-1))+(c.n-1))%(c.n-1);x=clamp(x,0,c.n-1.001);const i=x|0,f=x-i,q=c.q;for(let b=0;b<NB;b++){const o=(i*NB+b)*4,p=o+NB*4;let ax=q[o],ay=q[o+1],az=q[o+2],aw=q[o+3],s=(ax*q[p]+ay*q[p+1]+az*q[p+2]+aw*q[p+3])<0?-1:1;out.q[b].set(ax+(q[p]*s-ax)*f,ay+(q[p+1]*s-ay)*f,az+(q[p+2]*s-az)*f,aw+(q[p+3]*s-aw)*f).normalize()}
  for(let k=0;k<3;k++)out.h[k]=c.h[i*3+k]+(c.h[i*3+3+k]-c.h[i*3+k])*f;out.c[0]=c.c[0][i];out.c[1]=c.c[1][i]}
const mk=()=>({q:Array.from({length:NB},()=>Q()),h:[0,.9,0],c:[0,0]});
const _q=Q(),_v=V();
const log=(q,o)=>{const s=q.w<0?-1:1,x=q.x*s,y=q.y*s,z=q.z*s,w=q.w*s,n=Math.hypot(x,y,z),k=n>1e-6?2*Math.atan2(n,w)/n:2;return o.set(x*k,y*k,z*k)};
const expq=(v,o)=>{const m=v.length();if(m<1e-6)return o.identity();const s=Math.sin(m/2)/m;return o.set(v.x*s,v.y*s,v.z*s,Math.cos(m/2))};
export class Actor{
  constructor(scene,A,kind,fx,opt={}){this.fx=fx;this.scene=scene;this.kind=kind;this.M=A.moves;this.g=new THREE.Group();const m=SK.clone(A.models[kind]);m.traverse(o=>{if(o.isMesh){o.castShadow=!o.material.transparent;o.receiveShadow=true;o.frustumCulled=false}});this.g.add(m);scene.add(this.g);
    this.rig=new Rig(m);this.rig.face(1);this.rig.fist(1);this.mode=opt.weapon||'gun';this.pos=this.g.position;this.vel=V();this.yaw=0;this.yt=0;this.yh=.05;this.yv=0;this.air=0;
    this.cur=mk();this.smp=mk();this.off=Array.from({length:NB},()=>({x:V(),v:V()}));this.hy={x:0,v:0};this.prev=Array.from({length:NB},()=>Q());this.pv=Array.from({length:NB},()=>V());
    this.rc={L:0,R:0};this.aim={L:{t:0,w:0,p:V()},R:{t:0,w:0,p:V()}};for(const s of SD){const a=this.aim[s];a.R=Q();a.H=Q();a.step=(R,H)=>{const k=1-Math.exp(-20*a.dt);a.R.slerp(R,k);a.H.slerp(H,k)}}
    if(opt.limbs)this.lt={LF:new Trail(scene,opt.limbs),RF:new Trail(scene,opt.limbs)};
    this.lock={L:null,R:null};this.sp={L:{t:9,d:.1,h:0,x:0,z:0},R:{t:9,d:.1,h:0,x:0,z:0}};this.fo={L:V(),R:V()};this.w={};this.attach(A,opt);this.blob=new THREE.Mesh(fx.shg,fx.blobM);this.blob.position.y=.008;scene.add(this.blob);this.tt=Math.random()*9;this.play(opt.idle||'guard',{loop:1,cut:1});this.update(1/60)}
  attach(A,opt){const put=(s,o)=>{const h=this.rig.b[s+'_Hand'],w=new THREE.Group();w.position.copy(this.rig['grip'+s]);w.quaternion.copy(this.rig.bq[s+'_Hand'].clone().invert().multiply(this.rig['gripBase'+s])).multiply(Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0,0,-1),V(0,1,0),V(1,0,0))));w.add(o);h.add(w);return w};
    if(this.mode==='gun')for(const s of opt.hands||['R','L']){const G=new THREE.Group(),b=A.prop('gun_body',opt.mats),c=A.prop('gun_cyl',opt.mats),h=A.prop('gun_hammer',opt.mats);const cr=new THREE.Group();cr.position.set(0,.036,.05);c.position.sub(cr.position);cr.add(c);G.add(b,cr,h);const T=new THREE.Group(),PV=V(0,.012,.028).multiplyScalar(1.18);G.scale.setScalar(1.18);G.position.copy(PV).negate();T.position.copy(PV);T.add(G);this.w[s]={g:put(s,T),T,cr,bx:cr.position.clone(),op:0,o:0,c,h,cy:0,tas:opt.tassel===null?null:new Tassel(this.scene,opt.tassel)}}
    else{const o=A.prop('dao');o.rotation.x=.9;const gr=new THREE.Group();gr.add(o);put('R',gr);this.w.R={g:o,len:.72};this.trail=new Trail(this.scene)}}
  play(name,o={}){const c=this.M[name];this.cl=c;this.name=name;this.t=o.from||0;this.rate=o.rate||1;this.loop=o.loop||0;this.end=o.end||c.len;this.sc=o.scale==null?1:o.scale;this.cb=o.ev||null;this.ei=0;this.done=o.done||null;this.holdT=0;this.pp=1;sample(c,this.t,this.smp);this.rh=[this.smp.h[0],this.smp.h[2]];this.root=o.root!==false&&!c.loop&&!o.loop;this.hl=o.bl||.055;
    if(o.cut){for(const f of this.off){f.x.set(0,0,0);f.v.set(0,0,0)}this.hy.x=this.hy.v=0}
    else for(let b=0;b<NB;b++){const f=this.off[b];_q.copy(this.smp.q[b]).invert().premultiply(this.cur.q[b]);log(_q,f.x);const n=f.x.length();if(n>Math.PI)f.x.multiplyScalar((n-2*Math.PI)/n);f.v.copy(this.pv[b]).clampLength(0,5)}
    if(!o.cut){this.hy.x=this.cur.h[1]-this.smp.h[1];this.hy.v=0}this.down=/^d\d/.test(name);if(this.down||o.cut)this.lock.L=this.lock.R=null}
  face(y,h){this.yt=y;if(h)this.yh=h}
  // 맞았을 때: 몸통·머리·팔에 각속도를 직접 준다
  flinch(dir,k=1){const c=Math.cos(this.yaw),s=Math.sin(this.yaw),x=dir.x*c-dir.z*s,z=dir.x*s+dir.z*c,a=V(z,(Math.random()-.5)*.9,-x).multiplyScalar(9*k);this.off[1].v.add(a);this.off[2].v.addScaledVector(a,1.1);this.off[0].v.addScaledVector(a,.25);for(const b of[4,8])this.off[b].v.add(V(-3*k+Math.random()*2,Math.random()*4-2,(b===4?3:-3)*k));this.off[11].v.addScaledVector(a,-.25);this.off[14].v.addScaledVector(a,-.25)}
  aimAt(s,p,t=.16){const a=this.aim[s];a.p.copy(p);a.t=t}
  toW(x,z){const c=Math.cos(this.yaw),s=Math.sin(this.yaw);return[x*c+z*s,-x*s+z*c]}
  fwd(){return V(Math.sin(this.yaw),0,Math.cos(this.yaw))}
  update(dt){this.tt+=dt;this.blob.position.x=this.pos.x;this.blob.position.z=this.pos.z;this.blob.scale.setScalar(1.15-.5*Math.min(1,this.air));
    const c=this.cl,S=this.smp;{const y=.693/this.yh,e=-wrap(this.yt-this.yaw),j=this.yv+e*y,ex=Math.exp(-y*dt);this.yaw=wrap(this.yt+ex*(e+j*dt));this.yv=ex*(this.yv-j*y*dt)}
    this.pos.x+=this.vel.x*dt;this.pos.z+=this.vel.z*dt;
    // 시간: 타격 순간에 아주 짧게 멈춘다 (절도)
    let d=dt*this.rate;if(this.holdT>0){const q=Math.min(this.holdT,dt);this.holdT-=q;d=(dt-q)*this.rate}
    if(this.loop&&!c.loop){this.t+=d*this.pp*.55;if(this.t>c.len){this.t=c.len;this.pp=-1}if(this.t<0){this.t=0;this.pp=1}}else this.t+=d;
    sample(c,this.loop||c.loop?this.t:Math.min(this.t,this.end),S);
    if(this.root){const dx=S.h[0]-this.rh[0],dz=S.h[2]-this.rh[1],w=this.toW(dx*this.sc,dz*this.sc);this.pos.x+=w[0];this.pos.z+=w[1];this.rh[0]=S.h[0];this.rh[1]=S.h[2]}
    const y=.693/this.hl,ex=Math.exp(-y*dt);for(let b=0;b<NB;b++){const f=this.off[b];for(const k of['x','y','z']){const j=f.v[k]+f.x[k]*y;f.x[k]=ex*(f.x[k]+j*dt);f.v[k]=ex*(f.v[k]-j*y*dt)}this.prev[b].copy(this.cur.q[b]);expq(f.x,_q);this.cur.q[b].copy(_q).multiply(S.q[b]);if(dt>0){_q.copy(this.prev[b]).invert().premultiply(this.cur.q[b]);log(_q,this.pv[b]).divideScalar(dt)}}
    {const h=this.hy,j=h.v+h.x*y;h.x=ex*(h.x+j*dt);h.v=ex*(h.v-j*y*dt);this.cur.h[1]=S.h[1]+h.x}
    this.solve(dt);
    while(c.ev&&this.cb&&this.ei<c.ev.length&&this.t>=c.ev[this.ei][0]){const e=c.ev[this.ei++];this.cb(e[1],this.ei-1)}
    if(this.done&&!this.loop&&this.t>=this.end){const f=this.done;this.done=null;f()}}
  solve(dt){const r=this.rig,q=this.cur.q,g=this.g,br=Math.sin(this.tt*2)*.008;g.rotation.y=this.yaw;g.position.y=this.air;
    const P=V(0,this.cur.h[1]+br*.3,0),d0=q[0],d1=(this._c||(this._c=Q())).copy(d0).multiply(q[1]),d2=(this._h||(this._h=Q())).copy(d1).multiply(q[2]);r.wp.Pelvis.copy(P);r.b.Pelvis.position.copy(P).applyMatrix4(r.parInv);
    const X=(n,z)=>r._set(n,_q.copy(z).multiply(r.bq[n]).clone()),m=Q();X('Pelvis',d0);X('Spine',d0);X('Spine1',m.slerpQuaternions(d0,d1,.5));X('Spine2',d1);X('Neck',m.slerpQuaternions(d1,d2,.45));X('Head',d2);
    const add=this._ad||(this._ad={L:[null,Q(),Q(),Q()],R:[null,Q(),Q(),Q()]});for(const s of SD){const k=this.rc[s];add[s][1].setFromAxisAngle(AX,-7*D*k);add[s][2].setFromAxisAngle(AX,-2*D*k);add[s][3].setFromAxisAngle(AX,-15*D*k);this.rc[s]=Math.max(0,k-dt*6.5*(.35+k))}
    const c=Math.cos(this.yaw),sn=Math.sin(this.yaw);
    for(const s of SD){const A=s==='L'?[q[3],q[4],q[5],q[6]]:[q[7],q[8],q[9],q[10]],a=this.aim[s];r._fk(s,A,d1,add);a.t-=dt;if(this.mode==='gun'){a.w=clamp((a.w||0)+(a.t>0?dt/.075:-dt/.17),0,1);if(a.w>0){
        // 어깨에서 표적까지 팔을 곧게 뻗는다. 표적이 바뀌면 방향만 빠르게 따라간다
        const S0=this.part(s+'_UpperArm'),td=V().subVectors(a.p,S0).normalize();if(!a.d||a.w<.3||a.d.dot(td)<-.2)a.d=td;else a.d.lerp(td,1-Math.exp(-26*dt)).normalize();
        const x=a.d.x,z=a.d.z,dm=V(x*c-z*sn,a.d.y,x*sn+z*c),sg=s==='L'?1:-1;
        const X=r._arm(s,V(),dm,V(0,1,0),V(sg*.5,-1,-.1),d1,null,{d:dm,lim:v=>{const e=v.clone().applyQuaternion(_q.copy(d1).invert()),h=Math.atan2(e.x*sg,e.z),l=clamp(h,-.85,1.95);if(h!==l){const m=Math.hypot(e.x,e.z);e.x=Math.sin(l)*m*sg;e.z=Math.cos(l)*m;v.copy(e.applyQuaternion(d1))}}}),e=a.w*a.w*(3-2*a.w);
        for(let i=0;i<4;i++)X[i]=A[i].clone().slerp(X[i],e);r._fk(s,X,d1,add)}}}
    // 다리 + 발 고정
    for(const s of SD){const o=s==='L'?11:14,t=(m.copy(d0).multiply(q[o])).clone(),ca=t.clone().multiply(q[o+1]),ft=ca.clone().multiply(q[o+2]);X(s+'_Thigh',t);X(s+'_Calf',ca);X(s+'_Foot',ft);const an=r.wp[s+'_Foot'].clone(),W=V(this.pos.x+an.x*c+an.z*sn,an.y,this.pos.z-an.x*sn+an.z*c),F=this.fo[s];
      const ct=(this.smp.c[s==='L'?0:1]||this.cl.still)&&this.air<.02&&!this.down,S=this.sp[s];let up=0;
      if(ct){let L=this.lock[s];if(!L){L=this.lock[s]=V(W.x+F.x,0,W.z+F.z);S.t=9}
        if(S.t<S.d){S.t+=dt;const k=Math.min(1,S.t/S.d),e=k*k*(3-2*k);L.set(S.x+(W.x-S.x)*e,0,S.z+(W.z-S.z)*e);up=Math.sin(Math.PI*k)*S.h;F.set(L.x-W.x,0,L.z-W.z)}
        else{F.set(L.x-W.x,0,L.z-W.z);const d=F.length(),o=this.sp[s==='L'?'R':'L'];if(d>.34||(d>.13&&o.t>=o.d)){S.x=L.x;S.z=L.z;S.t=0;S.d=clamp(.10+d*.16,.11,.2);S.h=clamp(.03+d*.16,.03,.10)}}}
      else{this.lock[s]=null;S.t=9;F.multiplyScalar(Math.exp(-16*dt))}
      let fy=0;const toe=V().copy(r.lp[s+'_Toe0']).applyQuaternion(r.wq[s+'_Foot']).add(r.wp[s+'_Foot']);const lo=Math.min(an.y-.095,toe.y-.004)+this.air;if(lo<0&&!this.down)fy=-lo;
      fy+=up;if(F.lengthSq()>1e-5||fy>.002){const tg=V(an.x+F.x*c-F.z*sn,an.y+fy,an.z+F.x*sn+F.z*c),hp=r.wp[s+'_Thigh'],pl=V().copy(r.wp[s+'_Calf']).sub(hp.clone().add(an).multiplyScalar(.5));if(pl.length()<.05)pl.add(V(0,0,.3).applyQuaternion(t));const{end,mid}=r._ik('G'+s,tg,pl.normalize());r._limb('G'+s,mid,end);X(s+'_Foot',ft)}
      r.b[s+'_Toe0'].quaternion.copy(r.lq[s+'_Toe0'])}
    this.post(dt)}
  post(dt){this.g.updateMatrixWorld(true);for(const s in this.w){const w=this.w[s];if(w.c){w.o+=(w.op-w.o)*Math.min(1,dt*26);w.cr.position.set(w.bx.x+(s==='L'?1:-1)*.036*w.o,w.bx.y-.012*w.o,w.bx.z);if(w.tw){const q=w.tw;q.t+=dt;const k=Math.min(1,q.t/q.d),e=1-Math.pow(1-k,2.2);w.T.rotation.x=q.n*Math.PI*2*e;if(k>=1){w.T.rotation.x=0;w.tw=null}}w.c.rotation.z+=(w.cy-w.c.rotation.z)*Math.min(1,dt*20);w.h.rotation.x=w.ham||0;w.ham=(w.ham||0)*Math.exp(-dt*12);if(w.tas)w.tas.step(w.g.localToWorld(V(0,-.072,-.042)),dt)}}
    if(this.lt)for(const k in this.lt){const s=k[0],on=this.lk&&this.lk.includes(k);this.lt[k].step(this.part(s+'_Calf').lerp(this.part(s+'_Foot'),.7),this.part(s+'_Toe0'),on,dt)}
    if(this.trail){const w=this.w.R.g;this.trail.step(w.localToWorld(V(0,.1,0)),w.localToWorld(V(0,this.w.R.len,-.02)),this.swing,dt)}}
  twirl(s,n=2,d=.34){this.w[s].tw={n:-n,t:0,d}}
  // 저자가 지정한 팔 자세를 관절 한계 안에서 풀어, 실제 모션의 하체 위에 얹은 새 동작을 만든다
  synth(name,{base,t0=0,k=1,T,arms,chest=[],ev=[],f=60,head,drop}){const c=this.M[base],r=this.rig,S=mk(),n=Math.round(T*f)+1,q=new Float32Array(n*NB*4),h=[],ct=[[],[]],X=(b,z)=>r._set(b,_q.copy(z).multiply(r.bq[b]).clone()),E=new THREE.Euler(),ce=t=>{let a=chest[0]||[0,0,0,0],b=a;for(const x of chest){if(x[0]<=t)a=x;if(x[0]>=t){b=x;break}b=x}const u=b[0]>a[0]?io((t-a[0])/(b[0]-a[0])):0;return Q().setFromEuler(E.set((a[1]+(b[1]-a[1])*u)*D,(a[2]+(b[2]-a[2])*u)*D,(a[3]+(b[3]-a[3])*u)*D,'YXZ'))},at=t=>{const x=Math.min(c.len-.001,t0+t*k);sample(c,x,S);S.q[1].multiply(ce(t))};
    const solve=(t,s,[,p,d,u,pl])=>{at(t);const ex=p==='x';if(ex)p=[0,0,0];const d0=S.q[0],d1=d0.clone().multiply(S.q[1]),m=Q();r.wp.Pelvis.set(0,S.h[1],0);X('Pelvis',d0);X('Spine',d0);X('Spine1',m.slerpQuaternions(d0,d1,.5));X('Spine2',d1);X('Neck',d1);const tg=V(...p).add(r.wp.Neck);const A=r._arm(s,tg,V(...d).normalize(),V(...u).normalize(),V(...(pl||[s==='L'?.6:-.6,-1,-.25])),d1,null,ex?{d:V(...d).normalize()}:null);(this.dbg||(this.dbg=[])).push([name,s,t,A.info.aim|0,A.info.raw|0,A.info.tw|0]);return A.slice(0,4)};
    const K={};for(const s of SD)K[s]=arms[s]?arms[s].map(a=>({t:a[0],A:solve(a[0],s,a)})):null;
    for(let i=0;i<n;i++){const t=i/f;at(t);for(const s of SD)if(K[s]){const L=K[s];let j=0;while(j<L.length-1&&L[j+1].t<=t)j++;const a=L[j],b=L[Math.min(j+1,L.length-1)],g=Math.max(.001,b.t-a.t),x=clamp((t-a.t)/g,0,1),e=b===a?0:io(Math.min(1,Math.max(0,(x-.12)/.72)));for(let z=0;z<4;z++)S.q[(s==='L'?3:7)+z].slerpQuaternions(a.A[z],b.A[z],e)}if(head){const H=head(t);if(H)S.q[2].copy(Q().setFromEuler(E.set(H[0]*D,H[1]*D,0,'YXZ')))}for(let b=0;b<NB;b++)S.q[b].toArray(q,(i*NB+b)*4);if(drop)S.h[1]-=drop(t);h.push(...S.h);ct[0].push(S.c[0]);ct[1].push(S.c[1])}
    for(let b=0;b<NB;b++)for(let i=1;i<n;i++){const a=(i*NB+b)*4,p=a-NB*4;if(q[a]*q[p]+q[a+1]*q[p+1]+q[a+2]*q[p+2]+q[a+3]*q[p+3]<0)for(let z=0;z<4;z++)q[a+z]*=-1}
    this.M[name]={f,n,q,h,c:ct,ev,len:(n-1)/f}}
  muzzle(s){return this.w[s].g.localToWorld(V(0,.058*1.18,.222*1.18))}
  barrel(s){const g=this.w[s].g;return g.localToWorld(V(0,0,1)).sub(g.localToWorld(V())).normalize()}
  part(n){return this.rig.b[n].getWorldPosition(V())}
  show(v){this.g.visible=this.blob.visible=v;for(const s in this.w)if(this.w[s].tas)this.w[s].tas.m.visible=v;if(this.lt&&!v)for(const k in this.lt){this.lt[k].pts=[];this.lt[k].m.visible=false}if(this.trail&&!v){this.trail.pts=[];this.trail.m.visible=false}}
  reset(x,z,y,clip){this.vel.set(0,0,0);this.air=0;this.swing=0;this.yaw=this.yt=y;this.yv=0;this.pos.set(x,0,z);this.play(clip,{loop:1,cut:1});this.fo.L.set(0,0,0);this.fo.R.set(0,0,0);this.show(true);this.update(1/120)}
}
