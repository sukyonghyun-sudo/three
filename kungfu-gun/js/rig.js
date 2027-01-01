// 전신 리그
import * as THREE from 'three';
import {OFF} from './poses.js';
export const TILT={gun:0,sword:35*Math.PI/180,spear:28*Math.PI/180};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),D=Math.PI/180;
const _m=new THREE.Matrix4(),_a=V(),_b=V(),_c=V(),_e=new THREE.Euler();
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
function basis(dir,pole,out){ // x=dir, y=pole 직교화
  _a.copy(dir).normalize();_b.copy(pole).addScaledVector(_a,-pole.dot(_a));if(_b.lengthSq()<1e-8)_b.set(0,1,0).addScaledVector(_a,-_a.y);_b.normalize();_c.crossVectors(_a,_b);
  _m.makeBasis(_a,_b,_c);return out.setFromRotationMatrix(_m)}
const eq=(y,p,r,o)=>o.setFromEuler(_e.set(p*D,y*D,r*D,'YXZ'));
const B=n=>'Bip01_'+n;
const CHAIN=['Pelvis','Spine','Spine1','Spine2','Neck','Head'];
export class Rig{
  constructor(scene){
    this.root=scene;scene.updateMatrixWorld(true);this.b={};this.bq={};this.bp={};
    scene.traverse(o=>{if(o.isBone){const n=o.name.replace('Bip01_','').replace('Bip01','');this.b[n]=o}});
    const inv=new THREE.Matrix4().copy(scene.matrixWorld).invert();
    for(const n in this.b){const m=new THREE.Matrix4().multiplyMatrices(inv,this.b[n].matrixWorld);this.bp[n]=V();this.bq[n]=Q();m.decompose(this.bp[n],this.bq[n],_a)}
    // 펠비스 부모의 모델공간 변환
    const par=this.b.Pelvis.parent;const pm=new THREE.Matrix4().multiplyMatrices(inv,par.matrixWorld);this.parInv=pm.clone().invert();this.parQ=Q();pm.decompose(_a,this.parQ,_b);this.parQ.invert();
    this.lp={};this.lq={};for(const n in this.b){this.lp[n]=this.b[n].position.clone();this.lq[n]=this.b[n].quaternion.clone()}
    this.wq={};this.wp={};for(const n in this.b){this.wq[n]=Q();this.wp[n]=V()}
    const p=this.bp;
    this.limb={};
    for(const s of['L','R']){
      const arm=[`${s}_UpperArm`,`${s}_Forearm`,`${s}_Hand`],leg=[`${s}_Thigh`,`${s}_Calf`,`${s}_Foot`];
      for(const [k,l,pole] of[['A',arm,null],['G',leg,V(0,0,1)]]){
        const [a,b,c]=l,d1=p[b].clone().sub(p[a]),d2=p[c].clone().sub(p[b]),pl=pole||p[b].clone().sub(p[a].clone().add(p[c]).multiplyScalar(.5));
        this.limb[k+s]={n:l,l1:d1.length(),l2:d2.length(),q1:basis(d1,pl,Q()).invert().multiply(this.bq[a]),q2:basis(d2,pl,Q()).invert().multiply(this.bq[b]),d2}
      }
      // 손: f=손가락 방향, u=새끼→검지
      const f=p[`${s}_Finger2`].clone().sub(p[`${s}_Hand`]),u=p[`${s}_Finger1`].clone().sub(p[`${s}_Finger4`]);
      this['hq'+s]=basis(f,u,Q()).invert().multiply(this.bq[`${s}_Hand`]);this['hu'+s]=u.clone().addScaledVector(f.clone().normalize(),-u.dot(f.clone().normalize())).normalize();
      // 손바닥 중심 (손 뼈 로컬)
      const palmN=V().crossVectors(f.clone().normalize(),this['hu'+s]).multiplyScalar(s==='L'?1:-1); // 손바닥 쪽
      this['pn'+s]=palmN;
      const g=p[`${s}_Hand`].clone().addScaledVector(f,.86).addScaledVector(palmN,.028);
      this['grip'+s]=g.clone().sub(p[`${s}_Hand`]).applyQuaternion(this.bq[`${s}_Hand`].clone().invert());
      this['gripBase'+s]=basis(f,u,Q());
    }
    this.v=new Float32Array(OFF.N);this.fq={L:Q(),R:Q()};this.extraHead=Q();
    this.twist=1;this.ikL=null;this.weaponMode='gun';this.hipH=p.Pelvis.y;this.ank=p.L_Foot.y;this.legMax=(this.limb.GL.l1+this.limb.GL.l2)*.995;
    this.fist(.0);
  }
  // 손가락: 총 파지
  fist(t,idx=.35){
    for(const s of['L','R']){const ax=this['hu'+s],pn=this['pn'+s];
      for(const k of[1,2,3,4])for(const j of['','1','2']){const n=`${s}_Finger${k}${j}`;if(!this.b[n])continue;
        let a=[62,78,46][j===''?0:+j]*D;if(k===1)a*=idx+(j===''?0:.15);a*=t;
        const sg=s==='L'?1:-1,axl=ax.clone().applyQuaternion(this.bq[n].clone().invert());
        // 손바닥 쪽으로 접히는 부호 계산
        const f=this.bp[`${s}_Finger2`].clone().sub(this.bp[`${s}_Hand`]).normalize(),test=f.clone().applyAxisAngle(ax,.3).dot(pn)>0?1:-1;
        this.b[n].quaternion.copy(this.lq[n]).multiply(Q().setFromAxisAngle(axl,a*test))}
      const f=this.bp[`${s}_Finger2`].clone().sub(this.bp[`${s}_Hand`]).normalize();
      for(const [j,a]of[['',.35],['1',.45],['2',.5]]){const n=`${s}_Finger0${j}`;if(!this.b[n])continue;
        const ax2=f.clone(),d=ax.clone().applyAxisAngle(ax2,.3).dot(pn)>0?1:-1,axl=ax2.applyQuaternion(this.bq[n].clone().invert());
        this.b[n].quaternion.copy(this.lq[n]).multiply(Q().setFromAxisAngle(axl,a*d*t))}
    }}
  // 진지한 얼굴: 눈썹을 모으고 눈을 가늘게
  face(k=1){const mv=(n,x,y,z)=>{const b=this.b[n];if(!b)return;const pq=this.bq.Head.clone().invert();b.position.copy(this.lp[n]).add(V(x,y,z).multiplyScalar(k).applyQuaternion(pq))};
    mv('RInnerEyebrow',.003,-.0062,.001);mv('LInnerEyebrow',-.003,-.0062,.001);mv('MMiddleEyebrow',0,-.005,.001);mv('ROuterEyebrow',0,.001,0);mv('LOuterEyebrow',0,.001,0);
    mv('REyeBlinkTop',0,-.0026,0);mv('LEyeBlinkTop',0,-.0026,0);mv('REyeBlinkBottom',0,.001,0);mv('LEyeBlinkBottom',0,.001,0);mv('RMouthCorner',0,-.0028,0);mv('LMouthCorner',0,-.0028,0)}
  _set(n,q){const b=this.b[n],pn=b.parent.name.replace('Bip01_','').replace('Bip01','');this.wq[n].copy(q);
    if(n==='Pelvis'){b.quaternion.copy(this.parQ).multiply(q);return}
    b.quaternion.copy(this.wq[pn]).invert().multiply(q);this.wp[n].copy(this.lp[n]).applyQuaternion(this.wq[pn]).add(this.wp[pn])}
  _limb(key,mid,end){const L=this.limb[key],[a,b]=L.n,pa=this.wp[a],d1=V().subVectors(mid,pa),d2=V().subVectors(end,mid),ax=V().subVectors(end,pa).normalize(),pole=V().subVectors(mid,pa);pole.addScaledVector(ax,-pole.dot(ax));
    if(pole.lengthSq()<1e-7)pole.copy(this._pole);
    this._set(a,basis(d1,pole,Q()).multiply(L.q1));this._set(b,basis(d2,pole,Q()).multiply(L.q2));return{d2,pole}}
  _ik(key,target,pole){const L=this.limb[key],pa=this.wp[L.n[0]];this._pole=pole;
    const d=V().subVectors(target,pa),len=clamp(d.length(),.12,(L.l1+L.l2)*.998);d.normalize();const end=pa.clone().addScaledVector(d,len);
    const c=(L.l1*L.l1+len*len-L.l2*L.l2)/(2*L.l1*len),h=Math.sqrt(Math.max(0,1-c*c))*L.l1,pp=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();
    const mid=pa.clone().addScaledVector(d,c*L.l1).addScaledVector(pp,h);return{end,mid}}
  // v: 자세, feet: {L:{p:V(바닥,모델공간),yaw,pitch},R:..}
  // ── 팔: 자세마다 한 번만 풀고(관절 한계 적용) 이후엔 관절 회전끼리 섞는다 ──
  poseArms(v){if(!this._pc)this._pc=new Map();let r=this._pc.get(v);if(r)return r;
    const o=OFF,qp=eq(v[3],v[4],v[5],Q()),qc=eq(v[6],v[7],v[8],Q());this._spine(v,qp,qc,V(v[0],this.hipH+v[1],v[2]));r={};
    for(const s of['R','L']){const i=s==='R'?o.R:o.L,tgt=V(v[i],v[i+1],v[i+2]),aim=eq(v[i+3],-v[i+4],0,Q()),wd=V(0,0,1).applyQuaternion(aim),wu=V(0,1,0).applyQuaternion(aim).applyQuaternion(Q().setFromAxisAngle(wd,v[i+5]*D));
      const f=wd.clone(),u=wu.clone(),fr=this.weaponMode!=='gun'&&s==='R'?{b:wd.clone(),t:TILT[this.weaponMode],h:wu.clone().negate()}:null;
      r[s]=this._arm(s,tgt,f,u,V(v[i+6],v[i+7],v[i+8]).applyQuaternion(Q().slerp(qc,.55)),qc,fr)}
    this._pc.set(v,r);return r}
  _delta(n){return this.wq[n].clone().multiply(this.bq[n].clone().invert())}
  _arm(s,tgt,f,u,pole,qc,fr,ext){const clav=`${s}_Clavicle`,ua=`${s}_UpperArm`,fa=`${s}_Forearm`,L=this.limb['A'+s],sg=s==='L'?1:-1;
    const cp=V().copy(this.lp[clav]).applyQuaternion(this.wq.Neck).add(this.wp.Neck),ref=V().subVectors(this.bp[ua],this.bp[clav]).applyQuaternion(qc).normalize(),to=V().subVectors(tgt,cp),reach=clamp((to.length()-.42)/.3,0,1),up=clamp((tgt.y-1.35)/.45,0,1);
    const dC=Q().setFromUnitVectors(ref,ref.clone().lerp(to.clone().normalize(),.12+.2*reach+.16*up).normalize()).multiply(qc);
    const S=V().copy(this.lp[ua]).applyQuaternion(dC.clone().multiply(this.bq[clav])).add(cp);
    // 팔꿈치가 너무 접히지 않게 최소 거리, 완전히 펴지지도 않게 최대 거리
    if(ext)tgt=ext.p?ext.p:S.clone().addScaledVector(ext.d,3);const d=V().subVectors(tgt,S),mn=Math.sqrt(L.l1**2+L.l2**2+2*L.l1*L.l2*Math.cos(122*D)),len=ext?(L.l1+L.l2)*.9985:clamp(d.length(),mn,(L.l1+L.l2)*.985);d.normalize();if(ext){if(ext.lim)ext.lim(d);f=d.clone();u=u.clone().addScaledVector(d,-u.dot(d)).normalize()}const end=S.clone().addScaledVector(d,len),c=(L.l1**2+len*len-L.l2**2)/(2*L.l1*len),h=Math.sqrt(Math.max(0,1-c*c))*L.l1,p0=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(),iq=qc.clone().invert();
    let best=null;for(let a=ext?0:-70;a<=(ext?0:70);a+=fr&&!fr.t?17.5:5){const pp=p0.clone().applyAxisAngle(d,a*D),mid=S.clone().addScaledVector(d,c*L.l1).addScaledVector(pp,h),d1=V().subVectors(mid,S),d2=V().subVectors(end,mid),dn=d2.clone().normalize();
      if(fr){ // 칼·창: 쥔 손은 무기 축 둘레로 자유롭다
        const pr=dn.clone().addScaledVector(fr.h,.22);pr.addScaledVector(fr.b,-pr.dot(fr.b)).normalize();f=fr.b.clone().multiplyScalar(Math.sin(fr.t)).addScaledVector(pr,Math.cos(fr.t));u=fr.b.clone().addScaledVector(f,-Math.sin(fr.t)).divideScalar(Math.cos(fr.t)).normalize()}
      const bend=f.angleTo(dn)/D,dF=basis(d2,pp,Q()).multiply(L.q2).multiply(this.bq[fa].clone().invert()),sw=Q().setFromUnitVectors(f.clone().normalize(),dn),u1=u.clone().applyQuaternion(sw),u0=this['hu'+s].clone().applyQuaternion(dF);u0.addScaledVector(dn,-u0.dot(dn)).normalize();u1.addScaledVector(dn,-u1.dot(dn)).normalize();
      const tw=Math.atan2(V().crossVectors(u0,u1).dot(dn),clamp(u0.dot(u1),-1,1))/D,ml=mid.clone().sub(this.wp.Spine2).applyQuaternion(iq),inn=Math.max(0,.10-ml.x*sg)*(ml.z<.12?1:.25),bk=Math.max(0,-ml.z-.16);
      const cost=(bend/32)**2+Math.max(0,bend-48)*.25+(tw/60)**2+Math.max(0,Math.abs(tw)-80)*.2+(a/55)**2*.6+inn*40+bk*14;if(!best||cost<best.cost)best={cost,a,f:f.clone(),pp,d1,d2,dn,bend,tw,dF,sw}}
    const B=best,dU=basis(B.d1,B.pp,Q()).multiply(L.q1).multiply(this.bq[ua].clone().invert()),LIM=46,TW=88,tw=clamp(B.tw,-TW,TW),k=Math.min(1,LIM/Math.max(1,B.bend));
    // 손 = 전완 정렬 상태에서 비틀림(한계 내) + 손목 꺾임(한계 내)
    const al=Q().setFromAxisAngle(B.dn,tw*D).multiply(B.dF),f0=V().subVectors(this.bp[`${s}_Finger2`],this.bp[`${s}_Hand`]).normalize().applyQuaternion(al),toF=Q().setFromUnitVectors(f0,B.dn),hand0=toF.multiply(al),bendQ=Q().slerp(B.sw.clone().invert(),k),dH=bendQ.multiply(hand0);
    const dF2=Q().setFromAxisAngle(B.dn,tw*.62*D).multiply(B.dF),inv=q=>q.clone().invert();
    const fEnd=V().subVectors(this.bp[`${s}_Finger2`],this.bp[`${s}_Hand`]).normalize().applyQuaternion(dH);
    return Object.assign([inv(qc).multiply(dC),inv(dC).multiply(dU),inv(dU).multiply(dF2),inv(dF2).multiply(dH)],{info:{bend:Math.min(LIM,B.bend),raw:B.bend,tw:B.tw,a:B.a,aim:fEnd.angleTo(B.f)/D,cost:B.cost,elbow:B.d1.angleTo(B.d2)/D}})}
  _fk(s,A,qc,add,R,H){const n=[`${s}_Clavicle`,`${s}_UpperArm`,`${s}_Forearm`,`${s}_Hand`],ad=add&&add[s];let q=qc.clone();for(let i=0;i<4;i++){q.multiply(A[i]);if(ad&&ad[i])q.premultiply(ad[i]);if(R&&i===1)q.premultiply(R);if(H&&i===3)q.premultiply(H);this._set(n[i],q.clone().multiply(this.bq[n[i]]))}}
  // 총구 → 표적. 어깨에서 돌리고(최대 70도) 남는 만큼 손목이 보탠다
  _aim(s,A,qc,add,m){const fb=this['_f'+s]||(this['_f'+s]=V().subVectors(this.bp[`${s}_Finger2`],this.bp[`${s}_Hand`]).normalize());let R=Q(),H=Q();
    if(m.w>0)for(let i=0;i<3;i++){const dh=this._delta(`${s}_Hand`),f=fb.clone().applyQuaternion(dh),u=this['hu'+s].clone().applyQuaternion(dh),mz=this.wp[`${s}_Hand`].clone().addScaledVector(f,.1).addScaledVector(u,.07),d=V().subVectors(m.p,mz).normalize(),an=f.angleTo(d)/D;
      if(i===0&&an>95){R.identity();break} // 몸 뒤쪽은 팔로 돌리지 않는다 (몸이 돌거나 다른 초식을 쓴다)
      if(an<.4)break;const dq=Q().setFromUnitVectors(f,d);
      if(i<2){R=Q().slerp(dq,Math.min(1,(m.lim||72)/an)).multiply(R)}else H=Q().slerp(dq,Math.min(1,28/an));
      this._fk(s,A,qc,add,R,i===2?H:null)}
    if(m.w<1){R=Q().slerp(R,m.w);H=Q().slerp(H,m.w)}m.step(R,H);this._fk(s,A,qc,add,m.R,m.H)}
  _spearL(qc){const dq=this._delta('R_Hand'),u=this.huR.clone().applyQuaternion(dq),f0=V().subVectors(this.bp.R_Finger2,this.bp.R_Hand).normalize().applyQuaternion(dq),b=u.multiplyScalar(Math.cos(TILT.spear)).addScaledVector(f0,Math.sin(TILT.spear)).normalize(),g=this.gripR.clone().applyQuaternion(this.wq.R_Hand).add(this.wp.R_Hand),S=this.wp.Spine2.clone().add(V(.2,.1,0).applyQuaternion(qc));
    let t=.34,bd=9;for(let c=.30;c<.72;c+=.04){const d=Math.abs(g.clone().addScaledVector(b,c).distanceTo(S)-.46);if(d<bd){bd=d;t=c}}
    const P=g.clone().addScaledVector(b,t);let tg=P.clone(),A;for(let i=0;i<2;i++){A=this._arm('L',tg,V(0,0,1),b.clone(),V(.8,-1,0),qc,{b,t:0,h:V(0,-1,0)});this._fk('L',A,qc);tg.add(P).sub(this.gripL.clone().applyQuaternion(this.wq.L_Hand).add(this.wp.L_Hand))}}
  _spine(v,qp,qc,pel){this.wp.Pelvis.copy(pel);this.b.Pelvis.position.copy(pel).applyMatrix4(this.parInv);const X=(n,q)=>this._set(n,q.clone().multiply(this.bq[n]));
    X('Pelvis',qp);X('Spine',qp);X('Spine1',qp.clone().slerp(qc,.5));X('Spine2',qc);const qh=eq(v[9],v[10],0,Q()).premultiply(this.extraHead);
    // 목은 가슴에서 70도까지만
    const rel=qc.clone().invert().multiply(qh),an=2*Math.acos(Math.min(1,Math.abs(rel.w)))/D;if(an>72)qh.copy(qc).slerp(eq(v[9],v[10],0,Q()),72/an);X('Neck',qc.clone().slerp(qh,.38));X('Head',qh)}
  solve(v,feet,arms,add,aim){
    const o=OFF,qp=eq(v[3],v[4],v[5],Q()),qc=eq(v[6],v[7],v[8],Q());
    // 골반 높이: 두 발이 닿도록
    const pel=V(v[0],this.hipH+v[1],v[2]);
    for(const s of['L','R']){const f=feet[s],hip=V(s==='L'?.095:-.095,0,0).applyQuaternion(qp);const dx=f.p.x-(pel.x+hip.x),dz=f.p.z-(pel.z+hip.z),h2=this.legMax**2-dx*dx-dz*dz,mx=f.p.y+this.ank+Math.sqrt(Math.max(.05,h2))-.0+ (this.hipH-this.bp.L_Thigh.y);if(pel.y>mx)pel.y=mx}
    // 발이 골반에 너무 가까우면(무릎 과접힘) 골반을 띄운다
    for(const s of['L','R']){const f=feet[s];if(f.p.y<.09){const dx=f.p.x-pel.x,dz=f.p.z-pel.z,mn=Math.sqrt(Math.max(.02,.47**2-dx*dx-dz*dz))+this.ank+(this.hipH-this.bp.L_Thigh.y);if(pel.y<mn)pel.y=mn}}
    this._spine(v,qp,qc,pel);
    this._qc=qc;const AR=arms||this.poseArms(v);
    for(const s of['R','L']){if(this.weaponMode==='spear'&&s==='L'){this._spearL(qc);continue}this._fk(s,AR[s],qc,add);if(aim&&aim[s])this._aim(s,AR[s],qc,add,aim[s])}
    for(const s of['L','R']){const f=feet[s],th=`${s}_Thigh`;this.wp[th].copy(this.lp[th]).applyQuaternion(this.wq.Spine).add(this.wp.Spine);
      const yq=eq(f.yaw,0,0,Q()),fq=eq(f.yaw,f.pitch,0,Q());
      // 뒤꿈치 들기: 발끝을 축으로
      const toe=V(this.bp[`${s}_Toe0`].x-this.bp[`${s}_Foot`].x,-this.ank,this.bp[`${s}_Toe0`].z-this.bp[`${s}_Foot`].z);
      const ankle=V(f.p.x,f.p.y+this.ank,f.p.z);if(f.pitch>0)ankle.add(toe.clone().applyQuaternion(yq)).sub(toe.clone().applyQuaternion(fq));
      let ry=f.yaw-v[3];ry=((ry+540)%360)-180;const ax=V(1,0,0).applyQuaternion(qp).applyAxisAngle(V(0,1,0),clamp(ry,s==='L'?-18:-62,s==='L'?62:18)*.62*D),dl=V().subVectors(ankle,this.wp[th]),L0=this.limb['G'+s],ml=Math.sqrt(L0.l1**2+L0.l2**2+2*L0.l1*L0.l2*Math.cos(118*D));if(dl.length()<ml)ankle.copy(this.wp[th]).addScaledVector(dl.lengthSq()>1e-5?dl.normalize():V(0,-1,0),ml);
      const kn=V().crossVectors(V().subVectors(ankle,this.wp[th]).normalize(),ax);if(kn.lengthSq()<.02)kn.set(0,0,1).applyQuaternion(qp);kn.normalize();
      const {end,mid}=this._ik('G'+s,ankle,kn);this._limb('G'+s,mid,end);
      this._set(`${s}_Foot`,fq.clone().multiply(this.bq[`${s}_Foot`]));if(f.pitch>0&&f.p.y<.1)this._set(`${s}_Toe0`,yq.multiply(this.bq[`${s}_Toe0`]));else this.b[`${s}_Toe0`].quaternion.copy(this.lq[`${s}_Toe0`]);
    }
  }
}
export {V,Q,eq,basis,clamp,D};
