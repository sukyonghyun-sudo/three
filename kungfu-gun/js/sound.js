// 모든 소리는 WebAudio로 즉석 합성
let C,M,rev,wet,mus,nb;export let muted=false;
const R=Math.random;
function noise(len){const b=C.createBuffer(1,C.sampleRate*len,C.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=R()*2-1;return b}
export function init(){if(C){C.resume();return}const A=window.AudioContext||window.webkitAudioContext;if(!A)return;C=new A();
  const cp=C.createDynamicsCompressor();cp.threshold.value=-14;cp.ratio.value=5;cp.attack.value=.002;cp.release.value=.16;M=C.createGain();M.gain.value=muted?0:.85;M.connect(cp);cp.connect(C.destination);
  nb=noise(2);rev=C.createConvolver();const L=1.9,ir=C.createBuffer(2,C.sampleRate*L,C.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);let lp=0;for(let i=0;i<d.length;i++){const t=i/d.length,k=.55-.45*t;lp+=(R()*2-1-lp)*k;d[i]=lp*Math.pow(1-t,3.2)*(i<400?i/400:1)}}rev.buffer=ir;wet=C.createGain();wet.gain.value=.5;rev.connect(wet);wet.connect(M);
  mus=C.createGain();mus.gain.value=.5;mus.connect(M);const ms=C.createGain();ms.gain.value=.35;mus.connect(ms);ms.connect(rev);startMusic()}
export function mute(v){muted=v;if(M)M.gain.setTargetAtTime(v?0:.85,C.currentTime,.05)}
function N({t=0,d=.2,g=.5,f0=3000,f1=400,type='lowpass',q=.7,a=.001,send=.3,out}){const s=C.createBufferSource();s.buffer=nb;s.loop=true;const f=C.createBiquadFilter(),G=C.createGain(),T=C.currentTime+t;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,T);f.frequency.exponentialRampToValueAtTime(Math.max(20,f1),T+d);G.gain.setValueAtTime(0,T);G.gain.linearRampToValueAtTime(g,T+a);G.gain.exponentialRampToValueAtTime(.0006,T+d);s.connect(f);f.connect(G);G.connect(out||M);if(send){const S=C.createGain();S.gain.value=send;G.connect(S);S.connect(rev)}s.start(T,R()*1.5);s.stop(T+d+.05)}
function O({t=0,d=.2,g=.4,f0=200,f1=60,type='sine',a=.001,send=.2,out}){const o=C.createOscillator(),G=C.createGain(),T=C.currentTime+t;o.type=type;o.frequency.setValueAtTime(f0,T);o.frequency.exponentialRampToValueAtTime(Math.max(10,f1),T+d);G.gain.setValueAtTime(0,T);G.gain.linearRampToValueAtTime(g,T+a);G.gain.exponentialRampToValueAtTime(.0006,T+d);o.connect(G);G.connect(out||M);if(send){const S=C.createGain();S.gain.value=send;G.connect(S);S.connect(rev)}o.start(T);o.stop(T+d+.05)}
const on=f=>(...a)=>{if(C&&C.state==='running')f(...a)};
export const S={
  shot:on((big=0,far=0)=>{const g=far?.5:1;N({d:.03,g:1.1*g,f0:9000,f1:3000,type:'highpass',send:.5});N({d:.22+.15*big,g:1.2*g,f0:5200,f1:260,send:.9});O({d:.2+.15*big,g:(1+.3*big)*g,f0:150,f1:34,send:.4});N({t:.012,d:.5+big*.4,g:.34*g,f0:1400,f1:120,send:1});O({d:.05,g:.3*g,f0:900,f1:180,type:'square',send:.3})}),
  open:on(()=>{N({d:.04,g:.55,f0:3600,f1:1500,type:'bandpass',q:2.5,send:.3});N({t:.05,d:.06,g:.3,f0:2400,f1:1200,type:'bandpass',q:2,send:.3});for(let i=0;i<9;i++){const f=3200+R()*3000;O({t:.28+R()*.28,d:.1+R()*.12,g:.05,f0:f,f1:f*.985,send:.5})}}),
  close:on(()=>{N({d:.03,g:.9,f0:3800,f1:1700,type:'bandpass',q:1.6,send:.45});O({d:.07,g:.35,f0:520,f1:180,type:'square',send:.3})}),
  dry:on(()=>{N({d:.03,g:.25,f0:5000,f1:2400,type:'bandpass',q:3});O({d:.02,g:.12,f0:2200,f1:1400,type:'square'})}),
  snap:on((k=1)=>{N({d:.07,g:.42*k,f0:2600,f1:900,type:'bandpass',q:1.1,send:.25});N({d:.13,g:.18*k,f0:900,f1:220,send:.1})}), // 옷깃 터지는 소리
  whoosh:on((g=.3,f=900)=>N({d:.26,g,f0:f*.5,f1:f*2.4,type:'bandpass',q:1.3,a:.09,send:.15})),
  stomp:on((g=.7)=>{O({d:.17,g,f0:105,f1:42,send:.25});N({d:.06,g:g*.45,f0:900,f1:200,send:.2})}),
  step:on(()=>{O({d:.06,g:.10,f0:130,f1:70,send:.1});N({d:.04,g:.05,f0:1100,f1:400,send:.1})}),
  clang:on((k=1)=>{for(const[f,g]of[[2130,.20],[3270,.15],[4810,.11],[6730,.07],[1180,.12]])O({d:.55+R()*.4,g:g*k,f0:f*(1+R()*.02),f1:f*.992,send:.6});N({d:.05,g:.6*k,f0:7000,f1:3000,type:'highpass',send:.4})}),
  glint:on((p=1)=>{O({d:.45,g:.11,f0:2640*p,f1:2660*p,send:.9});O({d:.3,g:.06,f0:5280*p,f1:5300*p,send:.9})}),
  flesh:on(()=>{N({d:.1,g:.5,f0:1300,f1:160,send:.1});O({d:.12,g:.5,f0:170,f1:50,send:.1})}),
  fall:on(()=>{O({d:.22,g:.6,f0:90,f1:38,send:.35});N({d:.16,g:.25,f0:700,f1:120,send:.3})}),
  eject:on(()=>{N({d:.05,g:.3,f0:3500,f1:1500,type:'bandpass',q:2})}),
  brass:on(()=>{const f=3400+R()*2600;O({d:.12+R()*.1,g:.035,f0:f,f1:f*.99,send:.4})}),
  spin:on(()=>{for(let i=0;i<9;i++)N({t:i*.022,d:.014,g:.14,f0:4200+i*90,f1:3800,type:'bandpass',q:5,send:.1})}),
  lock:on(()=>{N({d:.035,g:.6,f0:3000,f1:1300,type:'bandpass',q:2,send:.3});O({d:.06,g:.25,f0:620,f1:260,type:'square',send:.2})}),
  hurt:on(()=>{O({d:.3,g:.6,f0:130,f1:40,send:.2});N({d:.2,g:.5,f0:1600,f1:150,send:.2})}),
  perfect:on((n=0)=>{const f=392*Math.pow(2,[0,3,5,7,10,12][Math.min(n,5)]/12);pluck(f,0,.5,M);pluck(f*2,.02,.25,M)}),
  gong:on((g=.7)=>{for(const[f,a,d]of[[82,1,4.5],[131,.6,3.6],[196,.42,3],[287,.3,2.4],[411,.22,1.9],[637,.14,1.3],[911,.09,.9]])O({d,g:g*a*.42,f0:f*1.012,f1:f,a:.006,send:.6});N({d:.5,g:g*.16,f0:2400,f1:300,send:.6})}),
  drum:on((g=.8,t=0)=>drum(t,g,M)),
  smash:on(()=>{N({d:.28,g:.55,f0:7000,f1:1800,type:'highpass',send:.5});for(let i=0;i<7;i++){const f=1800+R()*4200;O({t:R()*.16,d:.1+R()*.15,g:.05,f0:f,f1:f*.97,send:.5})}}),
  kick:on(()=>{O({d:.2,g:1,f0:150,f1:38,send:.3});N({d:.12,g:.7,f0:1800,f1:200,send:.3})}),
  wood:on(()=>{O({d:.07,g:.4,f0:980,f1:820,send:.5});O({d:.05,g:.2,f0:1560,f1:1400,send:.5})}),
};
function drum(t,g,out){O({t,d:.5,g,f0:96,f1:44,send:.4,out});N({t,d:.09,g:g*.35,f0:600,f1:120,send:.3,out})}
function rim(t,g,out){O({t,d:.05,g,f0:740,f1:560,send:.3,out});N({t,d:.03,g:g*.6,f0:2600,f1:1400,type:'bandpass',q:2,send:.2,out})}
const pc={};function pluck(f,t,g,out){const k=Math.round(f);if(!pc[k]){const sr=C.sampleRate,n=sr*2.2|0,b=C.createBuffer(1,n,sr),d=b.getChannelData(0),p=sr/f|0,l=new Float32Array(p);for(let i=0;i<p;i++)l[i]=(R()*2-1);let pr=0;for(let i=0;i<n;i++){const j=i%p,v=l[j];l[j]=(v+pr)*.4985;pr=v;d[i]=v*Math.min(1,i/60)*Math.pow(1-i/n,1.4)}pc[k]=b}
  const s=C.createBufferSource(),G=C.createGain(),F=C.createBiquadFilter();F.type='lowpass';F.frequency.value=2600;s.buffer=pc[k];G.gain.value=g;s.connect(F);F.connect(G);G.connect(out);const S2=C.createGain();S2.gain.value=.5;G.connect(S2);S2.connect(rev);s.start(C.currentTime+t)}
// 음악: 강도 0(명상) 1 2 3(장문인)
let inten=0,nt=0,st=0;export const music=v=>inten=v;
let s16g=.13;export const beat=()=>C&&C.state==='running'&&inten>0?{left:(((nt-C.currentTime)%s16g)+s16g)%s16g,g:s16g}:null;
const SC=[0,3,5,7,10,12,15,17],mel=[0,-1,3,-1,2,-1,0,1,-1,3,-1,4,3,-1,2,-1,5,-1,4,-1,3,2,-1,0,-1,-1,1,-1,0,-1,-1,-1];
const bn=[0,null,3,2,0,-2,null,0,5,3,null,6,5,3,0,null];
// 약음기 낀 금관
function horn(f,t,d,g){const o=C.createOscillator(),v=C.createOscillator(),vg=C.createGain(),F=C.createBiquadFilter(),G=C.createGain(),T=C.currentTime+t;o.type='sawtooth';o.frequency.setValueAtTime(f*.965,T);o.frequency.exponentialRampToValueAtTime(f,T+.07);v.frequency.value=5.3;vg.gain.setValueAtTime(0,T);vg.gain.linearRampToValueAtTime(f*.011,T+d*.7);v.connect(vg);vg.connect(o.frequency);F.type='bandpass';F.Q.value=1.3;F.frequency.setValueAtTime(700,T);F.frequency.linearRampToValueAtTime(1500,T+.1);F.frequency.linearRampToValueAtTime(850,T+d);G.gain.setValueAtTime(0,T);G.gain.linearRampToValueAtTime(g,T+.05);G.gain.setTargetAtTime(0,T+d*.75,.09);o.connect(F);F.connect(G);G.connect(mus);const S2=C.createGain();S2.gain.value=1.1;G.connect(S2);S2.connect(rev);o.start(T);v.start(T);o.stop(T+d+.6);v.stop(T+d+.6)}
let ws;function gtr(f,t,d,g){if(!ws){ws=C.createWaveShaper();const c=new Float32Array(512);for(let i=0;i<512;i++){const x=i/256-1;c[i]=Math.tanh(x*7)}ws.curve=c;const F=C.createBiquadFilter();F.type='lowpass';F.frequency.value=2100;ws.connect(F);const q=C.createGain();q.gain.value=.24;F.connect(q);q.connect(mus)}const T=C.currentTime+t;for(const k of[1,1.006]){const o=C.createOscillator(),G=C.createGain();o.type='sawtooth';o.frequency.value=f*k;G.gain.setValueAtTime(0,T);G.gain.linearRampToValueAtTime(g*2.2,T+.005);G.gain.setTargetAtTime(0,T+d*.6,.05);o.connect(G);G.connect(ws);o.start(T);o.stop(T+d+.3)}}
function startMusic(){{const s=C.createBufferSource(),F=C.createBiquadFilter(),G=C.createGain();s.buffer=nb;s.loop=true;F.type='bandpass';F.frequency.value=2600;F.Q.value=.35;G.gain.value=.05;s.connect(F);F.connect(G);G.connect(M);s.start()}nt=C.currentTime+.1;setInterval(()=>{if(C.state!=='running')return;if(nt<C.currentTime-.5)nt=C.currentTime+.05;const bpm=[76,126,134,142,168][inten],s16=60/bpm/4;s16g=s16;
  while(nt<C.currentTime+.2){const t=nt-C.currentTime,b=st%16,bar=(st/16|0);
    // 느와르: 걷는 더블베이스, 브러시 심벌, 낮은 금관. 세질수록 북과 왜곡된 기타가 붙는다
    const sw=b%4===2?s16*.55:0,T=t+sw,ro=[0,0,-2,-4][(bar/2|0)%4],hz=n=>73.42*Math.pow(2,(n+ro)/12);
    if(b%4===0){const w=[[0,3,5,6],[7,5,3,-2],[0,7,10,7],[12,10,7,3]][bar%4][b/4];pluck(hz(w),T,inten?.62:.42,mus);O({t:T,d:.28,g:inten?.16:.10,f0:hz(w),f1:hz(w)*.99,type:'triangle',a:.006,send:.05,out:mus})}
    if(b%4===0||b%4===3)N({t:T,d:b%8===4?.16:.07,g:inten?.045:.022,f0:9000,f1:7000,type:'highpass',send:.25,out:mus});
    if(b===4||b===12)N({t:T,d:.12,g:inten?.16:.05,f0:3400,f1:1100,type:'bandpass',q:.7,send:.3,out:mus});
    if(inten){const K=[[1,0,0,0,0,0,.6,0,.9,0,0,0,0,0,0,0],[1,0,0,.5,0,0,.8,0,.9,0,.6,0,0,0,.5,0],[1,0,.6,0,.5,0,.9,0,1,0,.6,.5,0,.7,.6,0],[1,0,1,0,1,0,1,0,1,0,1,0,1,.7,1,.7]][inten-1];if(K[b])drum(T,K[b]*.5,mus);
      if(inten>1&&(b===0||b===6||(inten>2&&b===11)))for(const q of[0,7,12])gtr(hz(q)*(inten===4?2:1),T,b===0?s16*4.5:s16*2,inten>2?.085:.06)}
    if(bar%2===0?[0,6,10].includes(b):[0,8].includes(b)){const q=bn[(bar*3+b/2|0)%bn.length];if(q!=null&&(!inten||bar%4<2))horn(293.66*Math.pow(2,(q+ro)/12),T,s16*(b===0?6:4),inten?.045:.075)}
    nt+=s16;st++}},60)}

document.addEventListener('visibilitychange',()=>{if(C)document.hidden?C.suspend():C.resume()});
