'use strict';

APPS.game={t:'Mario Theft Auto',i:ico('#4de0c0','#0a7ab0',G.boat),w:960,h:600,close(b){b.dead=1;b.radioFr&&b.radioFr.pause();b.policeSirenAudio&&b.policeSirenAudio.pause();b.policeMegaphoneAudio&&b.policeMegaphoneAudio.pause();document.exitPointerLock&&document.exitPointerLock()},open(b){
 b.style.cssText+=';background:#9fc8ea;overflow:hidden;outline:0;position:relative';b.tabIndex=0;
 const cv=h('canvas',{style:'width:100%;height:100%;display:block'}),hud=h('div',{style:'position:absolute;left:10px;top:8px;color:#fff;font:600 14px Segoe UI;text-shadow:0 1px 3px #000;pointer-events:none;white-space:pre'}),pr=h('div',{class:'mtaPrompt',style:'position:absolute;left:50%;bottom:12%;transform:translateX(-50%);color:#fff;font:700 18px Segoe UI;text-shadow:0 1px 4px #000;pointer-events:none;white-space:nowrap'}),ov=h('div',{class:'ov'});b.append(cv,hud,pr,ov);
 const hpWrap=h('div',{class:'mtaHp',style:'position:absolute;left:22px;bottom:18px;z-index:8;display:none;align-items:center;gap:8px;width:300px;color:#fff;font:700 11px Segoe UI;pointer-events:none;box-sizing:border-box;text-shadow:0 1px 3px rgba(0,0,0,.6)'}),hpLabel=h('span',{style:'font-size:14px;line-height:1;color:#ff7096'},'\u2665'),hpBar=h('div',{style:'flex:1;height:9px;overflow:hidden;border-radius:99px;background:rgba(14,12,26,.62);border:1px solid rgba(255,255,255,.4);box-sizing:border-box'}),hpFill=h('div',{style:'width:100%;height:100%;border-radius:99px;background:linear-gradient(90deg,#47c978,#9be66b);transition:width .32s cubic-bezier(.2,.7,.2,1),background .22s'}),hpText=h('span',{style:'min-width:32px;text-align:right;opacity:.92'},'100%');hpBar.append(hpFill);hpWrap.append(hpLabel,hpBar,hpText);
/* wanted level: stars + investigation badges (GTA 6 style), and a small GPS toast */
const wantedWrap=h('div',{class:'mtaWanted',style:'position:absolute;right:26px;top:18px;z-index:8;display:none;flex-direction:column;align-items:flex-end;gap:7px;pointer-events:none;opacity:.4;transition:opacity .25s'}),starsRow=h('div',{style:'display:flex;gap:4px'}),badgeRow=h('div',{style:'display:flex;gap:6px'}),
 gpsToast=h('div',{style:'position:absolute;left:50%;top:13%;transform:translateX(-50%);z-index:9;padding:7px 16px;border-radius:99px;background:rgba(14,12,26,.78);border:1px solid rgba(255,255,255,.35);color:#fff;font:600 14px Segoe UI;pointer-events:none;opacity:0;transition:opacity .25s;white-space:nowrap'}),pursuitLabel=h('div',{style:'font:800 10px/1.2 Segoe UI,Arial;letter-spacing:.14em;color:#ffb1b1;text-shadow:0 1px 5px #000;display:none'});
starsRow.innerHTML=Array.from({length:6},()=>'<svg viewBox="0 0 24 24" width="25" height="25" style="display:block"><path d="M12 1.9l3.05 6.95 7.55.7-5.7 5.05 1.7 7.4L12 17.95 5.4 22l1.7-7.4-5.7-5.05 7.55-.7z" fill="rgba(255,255,255,.3)" stroke="rgba(24,22,34,.85)" stroke-width="1.4" stroke-linejoin="round"/></svg>').join('');
const starEls=[...starsRow.querySelectorAll('path')];
const BADGE={wit:'<circle cx="9" cy="8" r="3.3"/><path d="M3 19.5c0-3.6 2.7-5.6 6-5.6s6 2 6 5.6z"/><circle cx="17.2" cy="9" r="2.7"/><path d="M15.7 14.2c3.4-.4 5.8 1.4 5.8 4.9h-4.7c0-2-.4-3.5-1.1-4.9z"/>',
 cam:'<path d="M2.5 7.6l12.6-3.2 1.5 5.6L4 13.2z"/><path d="M16.9 9.4l4.7-1.5v6l-4.3 1.6z"/><path d="M8.3 14.2l-1.2 5.3h3.5l1-4.7z"/>',
 car:'<path d="M5.1 10.3l1.5-3.8c.3-.8 1-1.3 1.9-1.3h7c.9 0 1.6.5 1.9 1.3l1.5 3.8c1 .2 1.7 1 1.7 2v4.6c0 .5-.4.9-.9.9h-1.3c-.5 0-.9-.4-.9-.9v-.8H7.5v.8c0 .5-.4.9-.9.9H5.3c-.5 0-.9-.4-.9-.9v-4.6c0-1 .7-1.8 1.7-2zm3-3l-.9 2.7h9.6l-.9-2.7z"/>',
 per:'<circle cx="12" cy="7.8" r="4.1"/><path d="M4.4 21c0-4.7 3.3-7.3 7.6-7.3s7.6 2.6 7.6 7.3z"/>',
 hang:'<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 8.3a2.1 2.1 0 1 0-2.1-2.1M12 8.3v2.1L3.7 16.5c-.9.7-.4 2.1.7 2.1h15.2c1.1 0 1.6-1.4.7-2.1L12 10.4"/>'};
const mkBadge=k=>{const e=h('div',{style:'width:27px;height:27px;border-radius:50%;background:#6f1721;border:1.5px solid rgba(255,255,255,.55);box-sizing:border-box;display:none;align-items:center;justify-content:center'});e.innerHTML='<svg viewBox="0 0 24 24" width="15" height="15" fill="#fff">'+BADGE[k]+'</svg>';return e},
 bWit=mkBadge('wit'),bCam=mkBadge('cam'),bWho=mkBadge('per'),bHang=mkBadge('hang');
badgeRow.append(bWit,bCam,bWho,bHang);wantedWrap.append(starsRow,badgeRow,pursuitLabel);
 const damageFlash=h('div',{style:'position:absolute;inset:0;z-index:10;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,transparent 42%,rgba(157,22,22,.42) 100%)'}),deathLayer=h('div',{style:'position:absolute;inset:0;z-index:40;display:none;flex-direction:column;align-items:center;justify-content:center;gap:15px;color:#f4f4f4;text-align:center;background:radial-gradient(ellipse at center,rgba(0,0,0,.1) 0%,rgba(0,0,0,.38) 55%,rgba(0,0,0,.84) 100%);backdrop-filter:grayscale(1);font-family:Segoe UI,Arial,sans-serif'}),deathTitle=h('div',{style:'font:900 clamp(56px,12vw,112px) "Arial Black",Impact,Arial,sans-serif;letter-spacing:.13em;line-height:.9;color:#f2f2f2;text-shadow:0 4px 24px rgba(0,0,0,.95);opacity:0;transform:translateY(14px);transition:opacity .16s linear,transform .25s ease'},'ПО ДЯВОЛИТЕ'),deathHint=h('div',{style:'font:600 clamp(12px,2vw,16px) Segoe UI,sans-serif;letter-spacing:.18em;color:#d7d7d7;opacity:0;text-shadow:0 2px 8px #000'},'YOU DIED'),respawnBtn=h('button',{class:'b big',style:'margin-top:18px;min-width:190px;color:#111;background:#ededed;border:1px solid #fff;font-weight:900;letter-spacing:.08em',onclick:e=>{e.stopPropagation();respawnGame()}},'RESPAWN');respawnBtn.hidden=true;deathLayer.append(deathTitle,deathHint,respawnBtn);const weaponCrosshair=h('div',{class:'mtaCross',style:'position:absolute;left:50%;top:50%;z-index:9;display:none;align-items:center;justify-content:center;width:34px;height:34px;transform:translate(-50%,-50%);pointer-events:none;color:#fff;filter:drop-shadow(0 1px 3px rgba(0,0,0,.95));transition:width .12s,height .12s,color .08s'});
 weaponCrosshair.innerHTML='<svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><path d="M20 3v9 M20 28v9 M3 20h9 M28 20h9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" fill="none"/><circle cx="20" cy="20" r="1.8" fill="currentColor"/></svg>';
 const ammoHud=h('div',{class:'mtaAmmo',style:'position:absolute;right:22px;bottom:22px;z-index:9;display:none;min-width:132px;padding:8px 11px;border:1px solid rgba(255,255,255,.28);border-radius:11px;background:rgba(7,11,20,.62);backdrop-filter:blur(8px);color:#fff;font:700 11px/1.25 Segoe UI,Arial;letter-spacing:.08em;text-shadow:0 1px 3px #000;pointer-events:none;box-sizing:border-box'});
 const ammoTitle=h('div',{style:'display:flex;align-items:center;justify-content:space-between;gap:14px;color:#c9d4e4;font-size:9px;letter-spacing:.16em;margin-bottom:3px'},'9MM PISTOL'),ammoReadout=h('div',{style:'font:900 23px/1 Segoe UI,Arial;letter-spacing:.02em;color:#fff'},'12 / 84'),ammoStatus=h('div',{style:'margin-top:4px;color:#9eb2c7;font-size:9px;letter-spacing:.12em'},'SEMI-AUTO');ammoHud.append(ammoTitle,ammoReadout,ammoStatus);
 b.append(hpWrap,wantedWrap,gpsToast,damageFlash,deathLayer,weaponCrosshair,ammoHud); const msg=(t,p,bt,f)=>{ov.style.display='flex';ov.innerHTML=`<h2>${t}</h2><p>${p}</p>`;bt&&ov.append(h('button',{class:'b big',onclick:f},bt))};
 const go=()=>{
  const T=THREE,R=new T.WebGLRenderer({canvas:cv,antialias:!((navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4||(window.DEVICE&&window.DEVICE.touchUI&&!window.DEVICE.desktop)),powerPreference:'high-performance'}),sc=new T.Scene(),cam=new T.PerspectiveCamera(65,1,.1,1800);
  R.setPixelRatio(Math.min(devicePixelRatio,1.5));R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.15;cv.style.filter='contrast(1.06) saturate(1.15)';const vig=b.insertBefore(h('div',{style:'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.4))'}),hud);R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
  sc.background=new T.Color(0x9cc4e8);sc.fog=new T.Fog(0xcfdde8,260,1350);
  const hemi=new T.HemisphereLight(0xcfe3f5,0x6b6a52,.95);sc.add(hemi);const dl=new T.DirectionalLight(0xfff0d0,1.3);dl.castShadow=true;dl.shadow.mapSize.set(3072,3072);dl.shadow.bias=-.00008;dl.shadow.normalBias=.035;dl.position.set(70,120,50);const sh=dl.shadow.camera;sh.left=sh.bottom=-75;sh.right=sh.top=75;sh.far=420;sc.add(dl,dl.target);
  let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
  const sm=(a,c,x)=>{x=Math.min(1,Math.max(0,(x-a)/(c-a)));return x*x*(3-2*x)},rc=x=>-20+60*Math.sin(x/230)+25*Math.sin(x/90),RW=170;
  const VPX0=-244,VPX1=246,VPZ0=238,VPZ1=577,VPCX=1.0,VPHX=245.0,VPCZ=407.5,VPHZ=169.5,VCRK=[[370.2,677.7],[369.5,610.3],[372.1,567.4],[380.1,533.0],[388.8,495.1],[399.9,470.4],[412.4,447.9],[421.3,430.0],[448.2,376.4],[475.0,322.7],[501.9,269.0],[528.7,215.4],[555.5,161.7]],VcrkD=(x,z)=>{let m=1e9;for(let i=0;i<VCRK.length-1;i++){const[a,b]=VCRK[i],[c,e]=VCRK[i+1],vx=c-a,vz=e-b,t=Math.max(0,Math.min(1,((x-a)*vx+(z-b)*vz)/(vx*vx+vz*vz))),dx=x-a-t*vx,dz=z-b-t*vz;m=Math.min(m,Math.hypot(dx,dz))}return m};
  const hf=(x,z)=>{const c=rc(x),d=z-c,ad=Math.abs(d),t=Math.min(1,ad/RW);let y=-7*Math.pow(1-t*t,1.5);if(ad>=RW)y=sm(0,40,ad-RW)*(d>0?3:1.6);
   if(ad>RW+30)y+=(.7*Math.sin(x*.05)*Math.sin(z*.043)+.4*Math.sin(x*.13+z*.09))*sm(RW+30,RW+80,ad);
   if(d>0&&z>VPZ1)y+=(z-VPZ1)*.14*(1+.3*Math.sin(x*.01));
   const o=Math.max(0,Math.max(Math.abs(x-VPCX)-VPHX,Math.abs(z-VPCZ)-VPHZ)),wv=sm(0,1,1-o/40);y=y+(4-y)*wv;{const k=(1-sm(4,14,VcrkD(x,z)))*sm(RW-30,RW-20,d);if(k>0)y+=(-1.8-y)*k}return y};
  const nt=(base,sp,n)=>{const k=document.createElement('canvas');k.width=k.height=128;const x=k.getContext('2d');x.fillStyle=base;x.fillRect(0,0,128,128);for(let i=0;i<n;i++){x.fillStyle=`rgba(${Math.random()*255|0},${Math.random()*255|0},${Math.random()*255|0},${sp})`;x.fillRect(Math.random()*128,Math.random()*128,2,2)}const t=new T.CanvasTexture(k);t.wrapS=t.wrapT=T.RepeatWrapping;return t};
  /* терен */
  const WX=1800,WZ=1320,g=new T.PlaneGeometry(WX,WZ,200,157);g.rotateX(-Math.PI/2);const ps=g.attributes.position,col=new Float32Array(ps.count*3),cc=new T.Color(),dcol=new T.Color(.3,.22,.13),dcol2=new T.Color(.16,.13,.08);
  for(let i=0;i<ps.count;i++){const x=ps.getX(i),z=ps.getZ(i),y=hf(x,z);ps.setY(i,y);const d=z-rc(x),n=Math.sin(x*.07)*Math.cos(z*.05)*.5+.5;
   if(y<-.3)cc.setRGB(.36,.33,.24);else if(y<.7&&Math.abs(d)<RW+30)cc.setRGB(.74,.68,.5);else if(d<0)cc.setHSL(.16+n*.03,.3,.25+n*.06+(Math.sin(x*.03)>.3?.03:0));else if(z>VPZ1+14){const fi=Math.floor((x*.9+z*.45)/48),fh=Math.abs(Math.sin(fi*12.9898)*43758.5453)%1;if(fh<.3)cc.setHSL(.24,.38,.2+n*.05);else if(fh<.6)cc.setHSL(.12,.3,.36+n*.05);else if(fh<.8)cc.setHSL(.09,.28,.24+n*.04);else cc.setHSL(.2,.3,.27+n*.05)}else cc.setHSL(.125+n*.03,.27,.27+n*.05);
   if(y>=-.3&&!(y<.7&&Math.abs(d)<RW+30)){const dp=Math.sin(x*.21+z*.13)*Math.sin(x*.09-z*.17)+Math.sin(x*.5)*Math.sin(z*.45)*.35,dr=Math.sin(x*1.3+z*.9)*Math.sin(z*1.1-x*.7);cc.lerp(dcol,Math.max(0,Math.min(.8,dp*1.3)));cc.lerp(dcol2,Math.max(0,dr-.55)*.9)}
   col.set([cc.r,cc.g,cc.b],i*3)}
  g.setAttribute('color',new T.BufferAttribute(col,3));g.computeVertexNormals();const gt=nt('#d4d4d4',.3,1500);gt.repeat.set(410,300);
  const ter=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,map:gt}));ter.receiveShadow=true;sc.add(ter);
  const wg=new T.PlaneGeometry(WX,WZ,200,157);wg.rotateX(-Math.PI/2);const wq=wg.attributes.position,dpa=new Float32Array(wq.count);for(let i=0;i<wq.count;i++)dpa[i]=Math.max(0,-hf(wq.getX(i),wq.getZ(i)));wg.setAttribute('depth',new T.BufferAttribute(dpa,1));
  const sunD=new T.Vector3(70,120,50).normalize(),WU={t:{value:0},sun:{value:sunD},fogC:{value:new T.Color(0xcfdde8)},fn:{value:260},ff:{value:1350},nm:{value:new T.DataTexture(new Uint8Array([128,128,255,255]),1,1,T.RGBAFormat)},useN:{value:0}};
  const water=new T.Mesh(wg,new T.ShaderMaterial({uniforms:WU,transparent:true,depthWrite:false,vertexShader:`attribute float depth;varying vec3 wp;varying float vd;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;vd=depth;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`uniform sampler2D nm;uniform float useN;uniform float t;uniform vec3 sun;uniform vec3 fogC;uniform float fn;uniform float ff;varying vec3 wp;varying float vd;
float hh(vec2 p){return sin(p.x*.8+t*1.3)*.5+sin(p.y*.9-t*1.1)*.5+sin((p.x+p.y)*.5+t*.9)*.7+sin(p.x*2.3-p.y*1.7+t*2.)*.3;}
void main(){vec2 p=wp.xz*.35;float e=.15;vec3 n=normalize(vec3(hh(p-vec2(e,0.))-hh(p+vec2(e,0.)),1.6,hh(p-vec2(0.,e))-hh(p+vec2(0.,e))));
if(useN>.5){vec4 q=texture2D(nm,wp.xz*.04+vec2(t*.01,t*.007))+texture2D(nm,wp.xz*.11-vec2(t*.013,0.));n=normalize(n+vec3((q.r-1.)*.35,0.,(q.g-1.)*.35));}
vec3 v=normalize(cameraPosition-wp);float f=pow(1.-max(dot(n,v),0.),4.)*.85+.04;
vec3 base=mix(vec3(.2,.44,.4),vec3(.03,.15,.23),clamp(vd/4.,0.,1.));
vec3 sk=mix(vec3(.62,.75,.88),vec3(.3,.5,.82),clamp(reflect(-v,n).y,0.,1.));
vec3 c=mix(base,sk,f);c+=vec3(1.,.92,.75)*pow(max(dot(reflect(-sun,n),v),0.),80.)*1.4;
float foam=(1.-smoothstep(0.,.5,vd))*(.55+.45*sin(wp.x*3.+wp.z*2.+t*2.));c=mix(c,vec3(.92),foam*.75);
c=mix(c,fogC,smoothstep(fn,ff,length(cameraPosition-wp)));
gl_FragColor=vec4(c,clamp(mix(.5,.97,clamp(vd/2.5,0.,1.))+f*.3+foam,0.,1.));}`}));water.position.y=-.05;sc.add(water);
  {const tl2=new T.TextureLoader(new T.LoadingManager()),RAW='https://raw.githubusercontent.com/mrdoob/three.js/r128/examples/textures/';tl2.setCrossOrigin('anonymous');
   tl2.load(RAW+'terrain/grasslight-big.jpg',x=>{try{const k=document.createElement('canvas');k.width=k.height=512;const c2=k.getContext('2d');c2.filter='grayscale(1) brightness(1.0) contrast(1.3)';c2.drawImage(x.image,0,0,512,512);const tt=new T.CanvasTexture(k);tt.wrapS=tt.wrapT=T.RepeatWrapping;tt.repeat.set(280,210);tt.anisotropy=8;ter.material.map=tt;ter.material.needsUpdate=true}catch(e){}},undefined,()=>{});
   tl2.load(RAW+'waternormals.jpg',x=>{x.wrapS=x.wrapT=T.RepeatWrapping;WU.nm.value=x;WU.useN.value=1},undefined,()=>{})}
  const sk=new T.SphereGeometry(1600,20,12),sp=sk.attributes.position,sc2=new Float32Array(sp.count*3),ca=new T.Color(0xdde8ee),cb=new T.Color(0x4f86c6),cm=new T.Color();for(let i=0;i<sp.count;i++){cm.copy(ca).lerp(cb,Math.min(1,Math.max(0,sp.getY(i)/1100)));sc2.set([cm.r,cm.g,cm.b],i*3)}sk.setAttribute('color',new T.BufferAttribute(sc2,3));const skyM=new T.Mesh(sk,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,toneMapped:false}));sc.add(skyM);
  const gk=document.createElement('canvas');gk.width=gk.height=128;const gx=gk.getContext('2d'),gr=gx.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,250,230,1)');gr.addColorStop(.12,'rgba(255,240,200,.95)');gr.addColorStop(.3,'rgba(255,220,150,.35)');gr.addColorStop(1,'rgba(255,200,120,0)');gx.fillStyle=gr;gx.fillRect(0,0,128,128);
  const sunS=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(gk),blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false}));sunS.scale.set(500,500,1);sc.add(sunS);
  const ck=document.createElement('canvas');ck.width=ck.height=512;const cx2=ck.getContext('2d');for(let i=0;i<110;i++){const x=Math.random()*512,y=Math.random()*512,r=20+Math.random()*50;for(const ox of[-512,0,512])for(const oy of[-512,0,512]){const g2=cx2.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r);g2.addColorStop(0,'rgba(255,255,255,.35)');g2.addColorStop(1,'rgba(255,255,255,0)');cx2.fillStyle=g2;cx2.fillRect(x+ox-r,y+oy-r,r*2,r*2)}}
  const clt=new T.CanvasTexture(ck);clt.wrapS=clt.wrapT=T.RepeatWrapping;clt.repeat.set(2,2);const cl=new T.Mesh(new T.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:clt,transparent:true,opacity:.85,depthWrite:false,fog:false,toneMapped:false,side:T.DoubleSide}));cl.position.y=520;sc.add(cl);
  /* село */
  const AB=[],V=[],MZ=340,CX=[-300,-150,0,150,300],TXM={stone:[],wood:[]};
  const wt=(c,o)=>{o=o||{};const k=document.createElement('canvas');k.width=128;k.height=96;const x=k.getContext('2d'),R=Math.random;x.fillStyle=c;x.fillRect(0,0,128,96);
   for(let i=0;i<420;i++){x.fillStyle=`rgba(${70+R()*30|0},${60+R()*30|0},45,${R()*.16})`;x.fillRect(R()*128,R()*96,2+R()*4,2+R()*4)}
   for(let i=0;i<(o.brick||4);i++){const px=R()*110,py=R()*80+6,pw=8+R()*20,ph=6+R()*14;x.fillStyle='#8a5440';x.fillRect(px,py,pw,ph);x.fillStyle='rgba(60,30,20,.45)';for(let r=0;r<ph;r+=3)x.fillRect(px,py+r,pw,1)}
   const n=o.win||2,xs=n===1?[53]:n===2?[18,88]:[10,53,96];
   [].forEach((a,i)=>{const bw=o.boards&&i===0;x.fillStyle=bw?'#4a3a28':'#222e3a';x.fillRect(a,24,20,26);x.strokeStyle='#e8e2d0';x.lineWidth=2;x.strokeRect(a,24,20,26);x.beginPath();x.moveTo(a+10,24);x.lineTo(a+10,50);x.moveTo(a,37);x.lineTo(a+20,37);x.stroke();
    if(o.sh){x.fillStyle=o.sh;x.fillRect(a-7,24,6,26);x.fillRect(a+21,24,6,26)}
    if(bw){x.strokeStyle='#6b5a42';x.lineWidth=3;for(let q=0;q<3;q++){x.beginPath();x.moveTo(a-2,28+q*8);x.lineTo(a+22,34+q*8);x.stroke()}}});
   
   x.strokeStyle='rgba(40,30,25,.55)';x.lineWidth=1;for(let i=0;i<(o.cr||3);i++){let px=R()*128,py=R()*40;x.beginPath();x.moveTo(px,py);for(let j=0;j<6;j++){px+=(R()-.5)*8;py+=5+R()*5;x.lineTo(px,py)}x.stroke()}
   const gr=x.createLinearGradient(0,56,0,96);gr.addColorStop(0,'rgba(50,40,28,0)');gr.addColorStop(1,'rgba(50,40,28,.16)');x.fillStyle=gr;x.fillRect(0,56,128,40);
   for(let i=0;i<9;i++){x.fillStyle='rgba(40,35,30,.12)';x.fillRect(R()*128,24,2,20+R()*30)}
   const tx=new T.CanvasTexture(k);tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=4;return new T.MeshLambertMaterial({map:tx})};
  const wallDefs=[['#d9c9a8',{sh:'#3f6b4a'}],['#c9d3c0',{sh:'#7a3a2a',win:3}],['#d8cfc0',{win:1,cr:6,brick:8}],['#b9a98a',{sh:'#2f4a6b',brick:6,door:'#3b4a5a'}],['#e3d2c0',{boards:1,cr:7,brick:9}],['#a8b4b8',{sh:'#6b4a2a',win:3,cr:5}],['#cdb48c',{sh:'#8a2a2a',brick:5}],['#e8dfc8',{sh:'#3f6b4a',cr:4}],['#c8b9a5',{win:2,door:'#4a3428',brick:3}],['#aab5aa',{win:3,sh:'#405d73',cr:2}]],walls=wallDefs.map(([c,o])=>wt(c,o)),wallSide=wallDefs.map(([c])=>new T.MeshLambertMaterial({color:c})),roofs=[0xb5502f,0x8c3a2a,0x6e6a66,0x9a5a3a,0xc4693c,0x77736c].map(c=>new T.MeshLambertMaterial({color:c}));const windowGlass=new T.MeshStandardMaterial({color:0x526875,roughness:.28,metalness:.16,emissive:0x09141b,emissiveIntensity:.1}),windowFrame=new T.MeshLambertMaterial({color:0xd8cbb2}),doorPanel=new T.MeshLambertMaterial({color:0x493426}),foundationM=new T.MeshLambertMaterial({color:0x6f6a60}),doorHandleM=new T.MeshLambertMaterial({color:0xc6a15b});
  const hbM=new T.MeshLambertMaterial({color:0x8a4a38}),hwM=new T.MeshLambertMaterial({color:0x5e4630}),hdM=new T.MeshLambertMaterial({color:0x4a4038});TXM.wood.push(hwM);
  const gab=(w,d,rh,m)=>{const sp=new T.Shape();sp.moveTo(-w/2,0);sp.lineTo(w/2,0);sp.lineTo(0,rh);sp.closePath();const g=new T.ExtrudeGeometry(sp,{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);return new T.Mesh(g,m)};
   const mkG=c=>{const m=windowGlass.clone();m.emissive.setHex(c);m.emissiveIntensity=.05;return m};
   const GLS=[0xffc66b,0xffc66b,0xb44bff,0x2e8bff,0xff3fa4,0x000000].map(mkG),NEONC=[0xff2ea6,0x2ef2ff,0xa24bff,0x3d6bff],NEON=NEONC.map(c=>{const m=new T.MeshBasicMaterial({color:c,toneMapped:false});m.userData.c=new T.Color(c);return m});
   const GTX=(()=>{const k=document.createElement('canvas');k.width=k.height=128;const x=k.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.18,'rgba(255,255,255,.55)');g.addColorStop(.5,'rgba(255,255,255,.16)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new T.CanvasTexture(k)})();
   const LC=NEONC.map(c=>new T.Color(c)),GLOWM=NEONC.map(c=>new T.SpriteMaterial({map:GTX,color:c,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false,toneMapped:false,opacity:0})),POOLM=new T.MeshBasicMaterial({map:GTX,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:0,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}),LAMPM=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),LGL=new T.Group();
   const shc={};
   const house=(x,z,w,d,fh,ang,fs)=>{ang=ang||0;fs=fs||1;const gp=new T.Group(),R=Math.random,tower=R()<.12,old=!tower&&R()<.14,houseAng=ang+(R()-.5)*.08,bo=(a,b,c,m,px,py,pz)=>{const q=new T.Mesh(new T.BoxGeometry(a,b,c),m);q.position.set(px,py,pz);gp.add(q);return q},nf=tower?5+(R()*5|0):R()<.2?(R()<.5?3:2):(R()<.4?2:1),hh=fh*nf;
    const wi=rnd()*wallDefs.length|0,wopt=wallDefs[wi][1],wm=new T.Mesh(new T.BoxGeometry(w,hh,d),wallSide[wi]);wm.position.y=hh/2;gp.add(wm);
    for(const side of[-1,1]){const fg=new T.PlaneGeometry(w,hh),uv=fg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(w/5.5),uv.getY(i)*(hh/4.1));const face=new T.Mesh(fg,walls[wi]);face.position.set(0,hh/2,side*(d/2+.012));if(side<0)face.rotation.y=Math.PI;gp.add(face)}
    bo(w+.16,.22,d+.16,foundationM,0,.11,0);for(let fi=1;fi<nf;fi++)bo(w+.14,.16,d+.14,foundationM,0,fi*fh,0);
    const wg=GLS[R()*GLS.length|0],nk=NEON[R()*NEON.length|0],nw=Math.max(2,Math.round(w/3.3)),slot=i=>-w/2+(i+.5)*w/nw,dsl=nw>>1,doorX=slot(dsl),winW=Math.min(1.35,w/nw*.42),winH=Math.min(1.5,fh*.34),doorW=1.25,doorH=2.15,shM=wopt.sh?(shc[wopt.sh]||(shc[wopt.sh]=new T.MeshLambertMaterial({color:wopt.sh}))):null;
    for(const side of[-1,1]){
     for(let fi=0;fi<nf;fi++)for(let i=0;i<nw;i++){if(tower){if(i===0&&fi>0)bo(w*.92,fh*.5,.05,wg,0,fi*fh+fh*.55,side*(d/2+.04));continue}if(fi===0&&i===dsl)continue;const xx=slot(i),yy=fi*fh+fh*.56,bd=wopt.boards&&fi===0&&i===0;
      bo(winW+.2,winH+.2,.06,windowFrame,xx,yy,side*(d/2+.03));bo(winW,winH,.04,bd?hwM:wg,xx,yy,side*(d/2+.055));
      if(!bd){bo(.04,winH,.05,windowFrame,xx,yy,side*(d/2+.085));bo(winW,.04,.05,windowFrame,xx,yy,side*(d/2+.085))}
      bo(winW+.34,.09,.2,windowFrame,xx,yy-winH/2-.1,side*(d/2+.1));
      if(shM&&!bd)for(const sx of[-1,1])bo(.42,winH,.05,shM,xx+sx*(winW/2+.34),yy,side*(d/2+.05))}
     const dy=.2+doorH/2;bo(doorW,doorH,.06,doorPanel,doorX,dy,side*(d/2+.05));bo(.08,doorH+.1,.1,windowFrame,doorX-doorW/2-.04,dy,side*(d/2+.08));bo(.08,doorH+.1,.1,windowFrame,doorX+doorW/2+.04,dy,side*(d/2+.08));bo(doorW+.2,.1,.1,windowFrame,doorX,.2+doorH+.05,side*(d/2+.08));bo(.05,.09,.05,doorHandleM,doorX+doorW*.34,dy,side*(d/2+.1));bo(doorW+1,.2,1.1,foundationM,doorX,.1,side*(d/2+.55))}
    const rm=old?hdM:roofs[rnd()*6|0],ty=tower?.9:R(),rh=(2+R()*1.6)*1.35;let top;
    if(ty<.5){const al=R()<.5;top=al?gab(w+1.2,d+1.4,rh,rm):gab(d+1.4,w+1.2,rh,rm);if(!al)top.rotation.y=Math.PI/2;top.position.y=hh}
    else if(ty<.85){top=new T.Mesh(new T.ConeGeometry(1,1,4),rm);top.rotation.y=Math.PI/4;top.scale.set(w*.78,rh,d*.78);top.position.y=hh+rh/2}
    else{top=new T.Mesh(new T.BoxGeometry(w+.8,.35,d+.8),rm);top.rotation.x=tower?0:.09;top.position.y=hh+.2}
    if(old){top.rotation.z+=(R()<.5?-1:1)*.05;top.position.y-=.25;gp.rotation.z=(R()-.5)*.05}gp.add(top);
    if(R()<.8)bo(.9,2+R()*1.2,.9,hbM,(R()<.5?-1:1)*w*.25,hh+rh*.5+.5,(R()-.5)*d*.4);
    if(R()<.3){const f=fs*(d/2+1.2);bo(.2,2.6,.2,hwM,doorX-1.7,1.3,f);bo(.2,2.6,.2,hwM,doorX+1.7,1.3,f);const pr=bo(4.2,.15,2.4,hdM,doorX,2.75,f);pr.rotation.x=fs*.12}
    if(R()<.25){const sx=w/2+1.4,sd=d*.5;bo(2.6,2.2,sd,hwM,sx,1.1,0);const sr=bo(3.1,.15,sd+.5,hdM,sx,2.35,0);sr.rotation.z=-.15;AB.push({x:x+sx*Math.cos(houseAng),z:z-sx*Math.sin(houseAng),hx:1.3,hz:sd/2,a:houseAng})}
    if(R()<.35){const fz=fs*(d/2+3.4),fl=w+5;bo(fl,.1,.1,hwM,0,.5,fz);bo(fl,.1,.1,hwM,0,.9,fz);for(let i=0;i<=fl;i+=1.3)bo(.12,1.1,.12,hwM,-fl/2+i,.55,fz);AB.push({x:x+Math.sin(houseAng)*fz,z:z+Math.cos(houseAng)*fz,hx:fl/2,hz:.08,a:houseAng,fence:1})}
    if(tower){bo(w+.9,.2,.2,nk,0,hh+.5,d/2+.4);bo(w+.9,.2,.2,nk,0,hh+.5,-d/2-.4);bo(.2,.2,d+.9,nk,w/2+.4,hh+.5,0);bo(.2,.2,d+.9,nk,-w/2-.4,hh+.5,0);for(const sx of[-1,1])for(const sz of[-1,1])bo(.18,hh,.18,nk,sx*(w/2+.06),hh/2,sz*(d/2+.06))}else if(R()<.3)bo(2.4,.12,.08,nk,doorX,doorH+.65,fs*(d/2+.09));
    gp.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});gp.rotation.y=houseAng;gp.position.set(x,hf(x,z),z);sc.add(gp);VHG.push(gp);AB.push({x,z,hx:w/2,hz:d/2,a:houseAng})};
  
  const rd=()=>{const k=document.createElement('canvas');k.width=k.height=256;const x=k.getContext('2d');x.fillStyle='#1d1d1f';x.fillRect(0,0,256,256);
   for(let i=0;i<2500;i++){const v=20+Math.random()*40|0;x.fillStyle=`rgba(${v},${v},${v+2},.55)`;x.fillRect(Math.random()*256,Math.random()*256,1+Math.random()*2,1+Math.random()*2)}
   const bl=(c,n,r0,r1)=>{for(let i=0;i<n;i++){const px=Math.random()*256,py=Math.random()*256,r=r0+Math.random()*(r1-r0);for(const ox of[-256,0,256])for(const oy of[-256,0,256]){const g=x.createRadialGradient(px+ox,py+oy,0,px+ox,py+oy,r);g.addColorStop(0,c);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(px+ox-r,py+oy-r,2*r,2*r)}}};
   bl('rgba(88,62,36,.55)',22,14,40);bl('rgba(120,62,26,.4)',14,8,22);bl('rgba(8,8,8,.7)',8,6,14);
   for(let i=0;i<5;i++){const px=20+Math.random()*216,py=20+Math.random()*216,rx=7+Math.random()*9,ry=4+Math.random()*6;x.fillStyle='rgba(95,75,52,.9)';x.beginPath();x.ellipse(px,py,rx+2,ry+2,0,0,7);x.fill();x.fillStyle='#0b0b0c';x.beginPath();x.ellipse(px,py,rx,ry,0,0,7);x.fill()}
   for(let i=0;i<16;i++){let px=Math.random()*256,py=Math.random()*256,a=Math.random()*6.3;x.strokeStyle='#050505';x.lineWidth=1+Math.random()*1.5;x.beginPath();x.moveTo(px,py);for(let j=0;j<10;j++){a+=(Math.random()-.5)*1.2;px+=Math.cos(a)*(5+Math.random()*9);py+=Math.sin(a)*(5+Math.random()*9);x.lineTo(px,py)}x.stroke()}
   const t=new T.CanvasTexture(k);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t};
  const mu=nt('#5a4632',.3,1500),RJ=JSON.parse(document.getElementById('roadtex').textContent),RL=new T.TextureLoader(),RG=Math.min(8,R.capabilities.getMaxAnisotropy()),
   rtx=(u,srgb)=>{const q=RL.load(u);q.wrapS=q.wrapT=T.RepeatWrapping;q.anisotropy=RG;return q},
   RM=new T.MeshStandardMaterial({map:rtx(RJ.c),normalMap:rtx(RJ.n),normalScale:new T.Vector2(1,1),roughnessMap:rtx(RJ.r),roughness:1,metalness:0,color:0x5a544c}),
   MM=new T.MeshLambertMaterial({map:mu}),TILE=5,
   plane=(w,d,sx,sz,mat,x,y,z)=>{const g=new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*sx,uv.getY(i)*sz);const m=new T.Mesh(g,mat);m.position.set(x,y,z);m.receiveShadow=true;sc.add(m);return m},
   GT=(()=>{const k=document.createElement('canvas');k.width=64;k.height=256;const c=k.getContext('2d'),im=c.createImageData(64,256);
    const v=new Float32Array(256);let a=.7;for(let j=0;j<256;j++){a+=(Math.random()-.5)*.18;a=Math.max(.35,Math.min(1,a));v[j]=a}
    for(let j=0;j<256;j++)for(let i=0;i<64;i++){const u=(i+.5)/64,e=Math.pow(Math.sin(Math.PI*u),1.6),n=Math.random()*.25,f=Math.max(0,Math.min(1,e*(v[j]*(.75+n))));const o=(j*64+i)*4;im.data[o]=im.data[o+1]=im.data[o+2]=f*255;im.data[o+3]=255}
    c.putImageData(im,0,0);const t=new T.CanvasTexture(k);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t})(),
   GM=new T.MeshLambertMaterial({color:0x120e0a,transparent:true,opacity:.62,alphaMap:GT,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),
   road=(w,d,x,z,dy=0)=>{const L=w>d,w2=L?w:w+4,d2=L?d+4:d,len=L?w:d;plane(w2,d2,Math.max(1,w2/8),Math.max(1,d2/8),MM,x,4.07+dy,z);plane(w,d,w/TILE,d/TILE,RM,x,4.1+dy,z);
    const off=L?1.7:1.2;[-1,1].forEach(sd=>{const m=plane(1.1,len,1,len/7,GM,L?x:x+sd*off,4.103+dy,L?z+sd*off:z);if(L)m.rotation.y=Math.PI/2});
    [-1,1].forEach(sd=>{const e=plane(1.6,len,1,len/7,GM,L?x:x+sd*(w/2-.8),4.102+dy,L?z+sd*(d/2-.8):z);if(L)e.rotation.y=Math.PI/2})}; /* мръсотия по ръбовете и коловози */
  const Vzs=x=>340+9*Math.sin(x/90+.5),Vcxr=(c,i,z)=>c+.25*(z-310)+Math.sin(z*.05+i*2)*6,VST=[],VRP=[],VRDM=[],VGARD=[],VHS=[],VRQ=[],VHG=[];
  VST.push(...[[[[216.2,483.5],[214.6,485.7],[189.5,485.5],[184.5,483.3],[183.7,484.4]],5.5,0.1],[[[141.5,402.2],[96.7,451.8]],5.5,0.1],[[[150.4,470.7],[159.8,466.9],[165.6,467.1],[176.8,472.8],[170.9,492.7]],5.5,0.1],[[[85.4,446.8],[72.8,450.2],[63.1,450.4]],5.5,0.1],[[[208.8,376.8],[204.2,378.4],[195.8,376.3],[184.0,385.7],[178.9,395.1],[176.5,395.4]],5.5,0.1],[[[217.7,358.5],[202.4,356.2],[199.0,361.6],[196.0,376.2],[184.0,385.7],[178.9,395.1],[176.5,395.4]],5.5,0.1],[[[178.1,402.7],[176.0,403.1],[173.6,410.5]],5.5,0.1],[[[46.9,423.0],[58.8,414.7],[36.8,390.8]],5.5,0.1],[[[202.6,356.5],[199.0,361.6],[196.0,376.2],[184.0,385.7],[178.9,395.1],[176.5,395.4]],5.5,0.1],[[[202.6,356.5],[199.3,354.1]],5.5,0.1],[[[202.6,356.5],[217.7,358.5]],5.5,0.1],[[[208.8,376.8],[204.2,378.4],[195.8,376.3],[184.0,385.7],[178.9,395.1],[176.5,395.4]],5.5,0.1],[[[125.8,542.1],[140.2,546.3]],5.5,0.1],[[[141.7,403.0],[96.7,451.8]],5.5,0.1],[[[141.7,403.0],[168.7,411.2],[167.3,414.2],[164.3,413.1]],5.5,0.1],[[[168.8,411.4],[167.3,414.2],[164.3,413.1]],5.5,0.1],[[[168.8,411.4],[165.8,409.5],[141.5,403.1],[96.7,451.8]],8,0.1],[[[168.8,411.4],[173.6,410.5]],5.5,0.1],[[[183.8,414.7],[176.0,462.1]],5.5,0.1],[[[183.8,414.7],[173.7,410.8],[168.3,411.1],[141.5,403.1],[96.7,451.8]],8,0.1],[[[183.8,414.7],[205.6,417.0],[204.0,378.6]],5.5,0.1],[[[207.0,455.1],[206.5,479.3],[205.2,481.5],[200.7,479.0],[192.1,470.3],[176.1,462.3],[165.9,459.6],[155.9,453.1]],8,0.1],[[[207.0,455.1],[206.9,443.1]],5.5,0.1],[[[206.9,443.1],[205.8,417.2],[183.7,414.5],[176.0,462.1]],8,0.1],[[[206.9,443.1],[221.8,445.3]],5.5,0.1],[[[216.7,541.3],[203.5,549.5],[183.9,552.6],[179.7,549.7],[156.1,552.4],[144.4,550.2],[140.2,546.3]],8,0.1],[[[204.0,378.6],[195.8,376.3],[184.0,385.7],[178.9,395.1],[176.5,395.4]],5.5,0.1],[[[204.0,378.6],[207.0,376.7],[217.7,377.9]],5.5,0.1],[[[42.0,393.4],[40.8,394.4],[36.8,390.8]],5.5,0.1],[[[185.0,338.8],[183.2,338.8],[164.0,321.6],[156.5,317.2],[154.3,317.4]],5.5,0.1],[[[199.0,499.3],[187.0,505.6],[176.7,520.3],[164.7,527.5],[149.1,543.1],[140.4,546.2],[125.8,542.1]],8,0.1],[[[199.0,499.3],[205.1,485.5],[189.5,485.5],[184.5,483.3],[183.7,484.4]],5.5,0.1],[[[162.9,422.2],[164.4,423.3],[162.5,428.7]],5.5,0.1],[[[206.0,417.7],[206.9,443.1]],5.5,0.1],[[[221.3,486.9],[206.7,484.8],[189.5,485.5],[184.5,483.3],[183.7,484.4]],5.5,0.1],[[[216.3,517.7],[213.7,535.2],[216.5,541.5],[203.5,549.5],[183.9,552.6],[179.7,549.7],[157.6,552.6],[144.4,550.2],[140.2,546.3]],8,0.1],[[[45.8,397.2],[44.2,397.9],[36.8,390.8]],5.5,0.1],[[[176.0,462.1],[165.9,459.6],[155.9,453.1]],5.5,0.1],[[[176.0,462.1],[192.1,470.3],[206.7,483.9],[205.4,485.6],[189.5,485.5],[184.5,483.3],[183.7,484.4]],5.5,0.1],[[[221.3,486.9],[215.8,485.2],[189.5,485.5],[184.5,483.3],[183.7,484.4]],5.5,0.1],[[[173.6,410.5],[183.7,414.5],[176.0,462.1]],5.5,0.1],[[[164.0,418.9],[165.2,421.7],[162.9,422.2]],5.5,0.1],[[[140.2,546.3],[150.6,542.2],[164.7,527.5],[173.1,523.5],[173.8,526.5],[171.6,534.7],[166.7,536.3]],5.5,0.1],[[[221.0,487.0],[215.8,485.2],[189.5,485.5],[184.5,483.3],[183.7,484.4]],5.5,0.1],[[[221.0,487.0],[220.2,509.3]],5.5,0.1],[[[210.9,463.3],[206.6,463.0],[206.5,479.3],[205.2,481.5],[200.7,479.0],[192.1,470.3],[176.1,462.3],[165.9,459.6],[155.9,453.1]],8,0.1],[[[208.8,376.8],[204.2,378.4],[195.8,376.3],[184.0,385.7],[178.9,395.1],[176.5,395.4]],5.5,0.1],[[[216.0,485.1],[189.5,485.5],[184.5,483.3],[183.7,484.4]],5.5,0.1],[[[216.0,485.1],[221.0,487.0]],5.5,0.1],[[[177.2,473.4],[175.4,475.7],[170.9,492.7]],5.5,0.1],[[[177.2,473.4],[173.7,470.3],[165.6,467.1],[159.8,466.9],[150.4,470.7]],5.5,0.1],[[[177.2,473.4],[184.4,483.1],[183.7,484.4]],5.5,0.1],[[[91.3,445.4],[84.6,436.1],[59.7,415.1],[46.9,423.0]],5.5,0.1],[[[-33.5,458.7],[-36.8,427.3]],5.5,0.1],[[[-100.3,407.0],[-106.1,408.4]],5.5,0.1],[[[-100.3,407.0],[-74.5,401.1]],5.5,0.1],[[[-192.9,477.5],[-191.7,493.0],[-183.1,496.2]],5.5,0.1],[[[159.5,302.1],[160.6,299.0],[158.1,297.6],[155.6,299.3],[84.0,293.7],[70.6,301.1],[65.7,318.8],[63.6,318.5]],8,0.1],[[[-106.1,408.4],[-160.3,422.6],[-176.5,431.2]],5.5,0.1],[[[-181.4,414.7],[-180.6,423.4],[-176.5,431.2]],5.5,0.1],[[[53.8,368.1],[49.9,366.6],[42.4,351.4]],5.5,0.1],[[[42.4,351.4],[39.5,349.4],[33.6,353.4]],5.5,0.1],[[[42.4,351.4],[88.9,344.4]],5.5,0.1],[[[42.3,345.6],[33.6,353.4]],5.5,0.1],[[[-22.5,390.5],[-27.3,391.3]],5.5,0.1],[[[-22.5,390.5],[-14.8,423.1]],5.5,0.1],[[[-22.5,390.5],[-1.2,383.4],[7.7,376.1]],5.5,0.1],[[[77.9,295.9],[70.6,301.1],[65.7,318.8],[63.6,318.5]],5.5,0.93],[[[77.9,295.9],[88.7,294.2]],5.5,0.93],[[[-74.0,400.9],[-77.1,385.5],[-81.2,383.5],[-127.7,394.9]],5.5,0.1],[[[-74.0,400.9],[-68.0,429.8]],5.5,0.1],[[[-49.2,532.4],[-50.2,517.3],[-57.2,499.2],[-65.8,455.9],[-121.1,443.6],[-152.9,441.9]],8,0.1],[[[-74.3,401.7],[-106.1,408.4]],5.5,0.1],[[[-74.3,401.7],[-68.0,429.8]],5.5,0.1],[[[-74.3,401.7],[-53.3,396.7],[-51.0,398.9]],5.5,0.1],[[[45.6,342.8],[63.8,326.1],[65.6,320.1],[63.6,318.5]],5.5,0.93],[[[-137.4,379.3],[-142.4,366.7],[-152.7,359.8]],5.5,0.1],[[[-137.4,379.3],[-141.5,391.5],[-139.9,397.9]],5.5,0.1],[[[-137.4,379.3],[-130.5,370.3]],5.5,0.1],[[[33.6,353.4],[17.0,368.0]],5.5,0.1],[[[90.9,293.2],[77.6,295.3],[70.6,301.1],[65.7,318.8],[63.6,318.5]],5.5,0.93],[[[90.9,293.2],[105.3,295.0]],5.5,0.93],[[[60.1,333.6],[56.2,333.5],[45.6,342.8]],5.5,0.1],[[[-219.4,508.8],[-212.0,493.8],[-209.4,475.3],[-200.3,471.1]],5.5,0.1],[[[70.8,301.6],[65.7,318.8],[63.6,318.5]],5.5,0.93],[[[70.8,301.6],[67.3,289.7]],5.5,0.93],[[[70.8,301.6],[77.3,296.1],[76.9,293.7]],5.5,0.93],[[[-67.7,430.3],[-82.8,432.7]],5.5,0.1],[[[-67.7,430.3],[-66.6,455.7],[-121.1,443.6],[-152.9,441.9]],8,0.1],[[[-67.7,430.3],[-74.3,401.7]],5.5,0.1],[[[-67.7,430.3],[-63.3,431.6]],5.5,0.1],[[[67.8,289.4],[70.2,304.5],[65.7,318.8],[63.6,318.5]],5.5,0.93],[[[67.8,289.4],[65.9,286.5],[52.1,281.7]],5.5,0.93],[[[67.8,289.4],[76.9,293.7]],5.5,0.93],[[[-200.3,471.1],[-193.1,475.6]],5.5,0.1],[[[-200.3,471.1],[-193.4,468.0],[-185.0,455.1],[-176.5,431.2]],5.5,0.1],[[[164.8,301.0],[160.9,299.5],[159.5,302.1]],5.5,0.1],[[[-146.7,415.8],[-144.0,401.7],[-139.9,397.9]],5.5,0.1],[[[-27.3,391.3],[-74.5,401.1]],5.5,0.1],[[[-147.3,529.7],[-144.6,500.1],[-152.7,477.9],[-152.9,441.9]],8,0.1],[[[-139.9,397.9],[-127.7,394.9]],5.5,0.1],[[[-192.4,477.2],[-191.7,493.0],[-183.1,496.2]],5.5,0.1],[[[-192.4,477.2],[-180.4,480.8]],5.5,0.1],[[[-70.7,403.9],[-74.3,401.7]],5.5,0.1],[[[-66.1,455.4],[-121.1,443.6],[-152.9,441.9]],8,0.1],[[[-66.1,455.4],[-67.7,430.3]],5.5,0.1],[[[-66.1,455.4],[-57.2,499.2],[-50.2,517.3],[-49.2,532.4]],8,0.1],[[[-36.8,427.3],[-43.8,424.7],[-68.0,429.8]],5.5,0.1],[[[-36.8,427.3],[-14.8,423.1]],5.5,0.1],[[[-181.1,415.3],[-180.6,423.4],[-176.5,431.2]],5.5,0.1],[[[-74.5,401.1],[-77.1,385.5],[-81.2,383.5],[-127.7,394.9]],5.5,0.1],[[[-152.9,441.9],[-176.5,431.2]],5.5,0.1],[[[-68.0,429.8],[-82.8,432.7]],5.5,0.1],[[[105.8,294.8],[87.7,293.3],[77.6,295.3],[70.6,301.1],[65.7,318.8],[63.6,318.5]],5.5,0.93],[[[105.8,294.8],[119.2,294.5],[129.0,252.0]],5.5,0.93],[[[-193.1,475.6],[-193.1,468.5],[-200.3,471.1]],5.5,0.1],[[[-68.3,382.2],[-127.7,394.9]],5.5,0.1],[[[17.0,368.0],[7.7,376.1]],5.5,0.1],[[[158.3,298.1],[84.0,293.7],[70.6,301.1],[65.7,318.8],[63.6,318.5]],8,0.1],[[[158.3,298.1],[125.8,273.5],[119.2,294.5],[87.7,293.3],[77.6,295.3],[70.6,301.1],[65.7,318.8],[63.6,318.5]],8,0.1],[[[158.3,298.1],[160.6,299.0],[159.5,302.1]],5.5,0.1],[[[59.4,332.0],[45.6,342.8]],5.5,0.93],[[[59.4,332.0],[65.6,321.4],[63.6,318.5]],5.5,0.93],[[[-47.0,423.5],[-48.4,426.1],[-68.0,429.8]],5.5,0.1],[[[67.3,289.7],[65.9,286.5],[52.1,281.7]],5.5,0.93],[[[164.2,301.2],[160.9,299.5],[159.5,302.1]],5.5,0.1]]);
  const Vribbon=(pts,w,mat,yOff,vs,offset=0)=>{const P=new T.CatmullRomCurve3(pts.map(([x,z])=>new T.Vector3(x,0,z))).getPoints(pts.length*10),pos=[],uv=[],idx=[];let ds=0;
    P.forEach((q,i)=>{const a=P[Math.max(0,i-1)],c=P[Math.min(P.length-1,i+1)];let tx=c.x-a.x,tz=c.z-a.z;const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;const nx=-tz,nz=tx,cx=q.x+nx*offset,cz=q.z+nz*offset,lx=cx+nx*w/2,lz=cz+nz*w/2,rx=cx-nx*w/2,rz=cz-nz*w/2;if(i)ds+=q.distanceTo(P[i-1]);pos.push(lx,hf(lx,lz)+yOff,lz,rx,hf(rx,rz)+yOff,rz);uv.push(0,ds/vs,w/vs,ds/vs);if(i){const k=(i-1)*2;idx.push(k,k+2,k+1,k+1,k+2,k+3)}});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=new T.Mesh(g,mat);m.receiveShadow=true;sc.add(m);VHG.push(m);return P};
   const roadOverlay=(P,w,offset,yOff,out,period=0,onLen=0)=>{let ds=0;const normal=i=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;return[-dz/l,dx/l]};for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],len=Math.hypot(b.x-a.x,b.z-a.z);if(period&&((ds+len*.5)%period)>=onLen){ds+=len;continue}const n0=normal(i-1),n1=normal(i),base=out.p.length/3,add=(q,n)=>{const cx=q.x+n[0]*offset,cz=q.z+n[1]*offset,lx=cx+n[0]*w/2,lz=cz+n[1]*w/2,rx=cx-n[0]*w/2,rz=cz-n[1]*w/2;out.p.push(lx,hf(lx,lz)+yOff,lz,rx,hf(rx,rz)+yOff,rz)};add(a,n0);add(b,n1);out.i.push(base,base+2,base+1,base+1,base+2,base+3);ds+=len}};
   const ROAD_DETAIL={walk:{p:[],i:[]},curb:{p:[],i:[]},edge:{p:[],i:[]},center:{p:[],i:[]},yel:{p:[],i:[]}},roadWalkM=new T.MeshLambertMaterial({color:0x96948b}),roadCurbM=new T.MeshLambertMaterial({color:0xbab6a8}),roadLineM=new T.MeshBasicMaterial({color:0xe8e3d5,toneMapped:false});
  VST.forEach(([pts,w])=>{Vribbon(pts,w+4,MM,.035,8);const P=Vribbon(pts,w,RM,.06,TILE);VRDM.push({p:P.map(q=>[q.x,q.z]),w});P.forEach(q=>VRP.push([q.x,q.z,w/2]));for(const side of[-1,1]){roadOverlay(P,1.45,side*(w/2+.82),.045,ROAD_DETAIL.walk);roadOverlay(P,.16,side*(w/2+.04),.085,ROAD_DETAIL.curb);roadOverlay(P,.12,side*(w/2-.22),.085,ROAD_DETAIL.edge)}if(w>=7.5){roadOverlay(P,.12,-.17,.085,ROAD_DETAIL.yel);roadOverlay(P,.12,.17,.085,ROAD_DETAIL.yel)}else if(w>=5.5)roadOverlay(P,.12,0,.085,ROAD_DETAIL.center,13,3.5);if(w>=5.5)for(let i=3;i<P.length-3;i+=5){const a=P[i-1],c=P[i+1],l=Math.hypot(c.x-a.x,c.z-a.z)||1;VRQ.push([P[i].x,P[i].z,w/2,(c.x-a.x)/l,(c.z-a.z)/l])}});
   const roadDetailMesh=(part,material)=>{if(!part.p.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(part.p,3));g.setIndex(part.i);g.computeVertexNormals();const m=new T.Mesh(g,material);m.receiveShadow=true;sc.add(m);VHG.push(m)};roadDetailMesh(ROAD_DETAIL.walk,roadWalkM);roadDetailMesh(ROAD_DETAIL.curb,roadCurbM);roadDetailMesh(ROAD_DETAIL.edge,roadLineM);roadDetailMesh(ROAD_DETAIL.center,roadLineM);roadDetailMesh(ROAD_DETAIL.yel,new T.MeshBasicMaterial({color:0xe8b923,toneMapped:false}));
  const ROAD_CELL=24,ROAD_BINS=new Map(),roadKey=(x,z)=>Math.floor(x/ROAD_CELL)*4096+Math.floor(z/ROAD_CELL);
  VRDM.forEach(r=>{for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i],seg={x1:a[0],z1:a[1],x2:b[0],z2:b[1],w:r.w},pad=r.w/2+.75,x0=Math.floor((Math.min(a[0],b[0])-pad)/ROAD_CELL),x1=Math.floor((Math.max(a[0],b[0])+pad)/ROAD_CELL),z0=Math.floor((Math.min(a[1],b[1])-pad)/ROAD_CELL),z1=Math.floor((Math.max(a[1],b[1])+pad)/ROAD_CELL);for(let ix=x0;ix<=x1;ix++)for(let iz=z0;iz<=z1;iz++){const k=ix*4096+iz;let list=ROAD_BINS.get(k);if(!list)ROAD_BINS.set(k,list=[]);list.push(seg)}}});
  const roadAt=(x,z)=>{const list=ROAD_BINS.get(roadKey(x,z));if(!list)return 0;for(const q of list){const vx=q.x2-q.x1,vz=q.z2-q.z1,ll=vx*vx+vz*vz||1,t=Math.max(0,Math.min(1,((x-q.x1)*vx+(z-q.z1)*vz)/ll)),dx=x-(q.x1+vx*t),dz=z-(q.z1+vz*t);if(dx*dx+dz*dz<(q.w*.5-.08)*(q.w*.5-.08))return 1}return 0},roadGround=(x,z)=>hf(x,z)+(roadAt(x,z)?0.06:0);
  const Vnr=(x,z,r)=>VRP.some(([a,b,h])=>Math.abs(x-a)<h+r&&Math.abs(z-b)<h+r&&Math.hypot(x-a,z-b)<h+r);
  VST.forEach(([pts,w,sk])=>{const cu=new T.CatmullRomCurve3(pts.map(([x,z])=>new T.Vector3(x,0,z))),n=Math.max(1,Math.floor(cu.getLength()/11));
   for(let i=0;i<=n;i++){const p=cu.getPoint(i/n),tg=cu.getTangent(i/n);
    for(const sd of[-1,1]){if(rnd()<sk)continue;
     const hw=(6+rnd()*3.5)*1.55,hd=(5+rnd()*2.5)*1.4,off=w/2+6+hd/2,nx=-tg.z*sd,nz=tg.x*sd,cx=p.x+nx*off,cz=p.z+nz*off;
     if(cx<VPX0||cx>VPX1||cz<VPZ0+14||cz>VPZ1||VcrkD(cx,cz)<30||[[0,0,hd/2+1.5],[hw*.5,0,3],[-hw*.5,0,3],[hw*.5,-hd/2,2],[-hw*.5,-hd/2,2],[hw*.5,hd/2,2],[-hw*.5,hd/2,2]].some(([a,b,r])=>Vnr(cx+tg.x*a+nx*b,cz+tg.z*a+nz*b,r))||VHS.some(([a,b,r])=>Math.hypot(a-cx,b-cz)<((r||14)+hw)*.5+3.5))continue;
     VHS.push([cx,cz,hw]);house(cx,cz,hw,hd,3.1+rnd()*.6,Math.atan2(-tg.z,tg.x),-sd);
     if(Math.random()<.75){const g=[cx-tg.z*sd*(hd/2+4.5)+tg.x*(Math.random()-.5)*6,cz+tg.x*sd*(hd/2+4.5)+tg.z*(Math.random()-.5)*6];if(!Vnr(g[0],g[1],3))VGARD.push(g)}}}});
  {const bk=new Map();VHG.forEach(gp=>{gp.updateMatrixWorld(true);gp.traverse(o=>{if(!o.isMesh)return;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(!bk.has(o.material))bk.set(o.material,[]);bk.get(o.material).push(g);bk.get(o.material).cs=bk.get(o.material).cs||o.castShadow});if(gp.parent)gp.parent.remove(gp)});
   bk.forEach((gs,m)=>{let n=0;gs.forEach(g=>n+=g.attributes.position.count);const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;gs.forEach(g=>{const c=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);if(g.attributes.uv)U.set(g.attributes.uv.array,o*2);o+=c;g.dispose()});
    const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(P,3));G.setAttribute('normal',new T.BufferAttribute(N,3));G.setAttribute('uv',new T.BufferAttribute(U,2));const M=new T.Mesh(G,m);M.castShadow=!!gs.cs;M.receiveShadow=true;sc.add(M)})}
  
  const stn=new T.MeshLambertMaterial({color:0xefe9dd}),_ps=TXM.stone.push(stn),box=(w,hh,d,m,x,y,z,p)=>{const q=new T.Mesh(new T.BoxGeometry(w,hh,d),m);q.position.set(x,y,z);q.castShadow=q.receiveShadow=true;(p||sc).add(q);return q};
  const VCX=VRQ.reduce((a,q)=>a+q[0],0)/VRQ.length,VCZ=VRQ.reduce((a,q)=>a+q[1],0)/VRQ.length,VFR=(cx,cz,r0)=>{for(let r=0;r<400;r+=5)for(let i=0;i<24;i++){const x=cx+Math.cos(i*.2618)*r,z=cz+Math.sin(i*.2618)*r;if(x<VPX0+12||x>VPX1-12||z<VPZ0+20||z>VPZ1-12)continue;if(!Vnr(x,z,r0)&&!VHS.some(([a,c])=>Math.hypot(a-x,c-z)<r0))return[x,z]}return[cx,cz]},VCH=VFR(VCX,VCZ,30);VHS.push(VCH);const VPN=VFR(VPX0+45,VPZ1-60,28);VHS.push(VPN);const VHP=VFR(VPX1-45,VPZ1-60,24);VHS.push(VHP);
  {const ch=new T.Group();ch.position.set(VCH[0],4,VCH[1]);sc.add(ch);box(10,7,16,stn,0,3.5,0,ch);const rf=new T.Mesh(new T.ConeGeometry(1,1,4),roofs[2]);rf.rotation.y=Math.PI/4;rf.scale.set(7.8,3,12.5);rf.position.y=8.5;ch.add(rf);box(4,15,4,stn,0,7.5,10,ch);const tr=new T.Mesh(new T.ConeGeometry(1,1,4),roofs[0]);tr.rotation.y=Math.PI/4;tr.scale.set(3.2,5,3.2);tr.position.set(0,17.5,10);ch.add(tr);const dm=new T.Mesh(new T.SphereGeometry(2.4,12,8,0,6.283,0,1.571),roofs[1]);dm.position.y=7;ch.add(dm);box(.2,2,.2,new T.MeshLambertMaterial({color:0xd4af37}),0,21,10,ch);AB.push({x:VCH[0],z:VCH[1],hx:5,hz:8,k:'ch'},{x:VCH[0],z:VCH[1]+10,hx:2,hz:2,k:'ch'})}
   /* площад с фонтан пред църквата, пейки и улични лампи */
   {const px=VCH[0]+16,pz=VCH[1],py=hf(px,pz),pm=(g,mt,yy)=>{const q=new T.Mesh(g,mt);q.position.set(px,py+yy,pz);q.castShadow=q.receiveShadow=true;sc.add(q);return q};
    pm(new T.CircleGeometry(9,40).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0xb9b2a1,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),.07);
    pm(new T.RingGeometry(8.3,9,40).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0x8d8676,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),.08);
    pm(new T.CylinderGeometry(2.8,3,.8,24),stn,.4);pm(new T.CircleGeometry(2.5,24).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x4aa6d8}),.78);
    pm(new T.CylinderGeometry(.35,.5,2.4,12),stn,1.6);pm(new T.CylinderGeometry(1.3,.7,.35,16),stn,2.9);pm(new T.SphereGeometry(.35,10,8),stn,3.3);
    AB.push({x:px,z:pz,hx:3,hz:3,k:'fo'});
    for(let i=0;i<4;i++){const a=i*Math.PI/2+.785,bx=px+Math.cos(a)*6.2,bz=pz+Math.sin(a)*6.2,by=py;const s=box(2.2,.1,.6,hwM,bx,by+.5,bz),bk=box(2.2,.5,.1,hwM,bx+Math.cos(a)*.3,by+.8,bz+Math.sin(a)*.3);s.rotation.y=bk.rotation.y=-a+Math.PI/2;box(.12,.5,.5,stn,bx+Math.sin(a)*.9,by+.25,bz-Math.cos(a)*.9);box(.12,.5,.5,stn,bx-Math.sin(a)*.9,by+.25,bz+Math.cos(a)*.9)}
    for(let i=0;i<6;i++){const a=i*Math.PI/3+.3;VGARD.push([px+Math.cos(a)*12.5,pz+Math.sin(a)*12.5])}}
   {const LP=[];VRQ.forEach((q,i)=>{if(i%6)return;const sd=(i/6&1)?1:-1,o=q[2]+1.45,lx=q[0]-q[4]*sd*o,lz=q[1]+q[3]*sd*o;if(lx<VPX0||lx>VPX1||lz<VPZ0||lz>VPZ1||Vnr(lx,lz,.4))return;LP.push([lx,lz,sd,q[3],q[4]])});
    const pole=new T.InstancedMesh(new T.CylinderGeometry(.07,.11,5,8),new T.MeshLambertMaterial({color:0x2b2f33}),LP.length),head=new T.InstancedMesh(new T.BoxGeometry(.45,.14,1.2),LAMPM,LP.length),pool=new T.InstancedMesh(new T.CircleGeometry(7,24).rotateX(-Math.PI/2),POOLM,LP.length),dm=new T.Object3D();
    LP.forEach(([lx,lz,sd,tx,tz],i)=>{const y=hf(lx,lz);dm.rotation.set(0,0,0);dm.position.set(lx,y+2.5,lz);dm.updateMatrix();pole.setMatrixAt(i,dm.matrix);dm.rotation.set(0,Math.atan2(-tz,tx),0);dm.position.set(lx+tz*sd*.5,y+5.05,lz-tx*sd*.5);dm.updateMatrix();head.setMatrixAt(i,dm.matrix);head.setColorAt(i,LC[i%4]);pool.setColorAt(i,LC[i%4]);dm.rotation.set(0,0,0);dm.position.set(lx+tz*sd*1.2,y+.12,lz-tx*sd*1.2);dm.updateMatrix();pool.setMatrixAt(i,dm.matrix);const gs=new T.Sprite(GLOWM[i%4]);gs.scale.set(6,6,1);gs.position.set(lx+tz*sd*.5,y+4.95,lz-tx*sd*.5);LGL.add(gs);AB.push({x:lx,z:lz,hx:.18,hz:.18,k:'lp'})});
    pole.frustumCulled=head.frustumCulled=pool.frustumCulled=false;pole.castShadow=true;if(head.instanceColor)head.instanceColor.needsUpdate=true;if(pool.instanceColor)pool.instanceColor.needsUpdate=true;sc.add(pole,head,pool,LGL)}
   {const PL2=[],pc=[VCH[0]+16,VCH[1]];VRQ.forEach((q,i)=>{if(i%6!==3)return;const sd=((i-3)/6&1)?-1:1,o=q[2]+1.9,lx=q[0]-q[4]*sd*o,lz=q[1]+q[3]*sd*o;if(lx<VPX0||lx>VPX1||lz<VPZ0||lz>VPZ1||Vnr(lx,lz,.4)||Math.hypot(lx-pc[0],lz-pc[1])<11)return;PL2.push([lx,lz])});
    for(let i=0;i<6;i++){const a=i*Math.PI/3+.9;PL2.push([pc[0]+Math.cos(a)*8,pc[1]+Math.sin(a)*8])}
    const lf=new T.Shape();lf.moveTo(0,0);lf.quadraticCurveTo(.95,1.9,0,4.4);lf.quadraticCurveTo(-.95,1.9,0,0);
    const NF=9,tr=new T.InstancedMesh(new T.CylinderGeometry(.16,.27,8,6).translate(0,4,0),new T.MeshLambertMaterial({color:0x6b5a45}),PL2.length),fr=new T.InstancedMesh(new T.ShapeGeometry(lf),new T.MeshLambertMaterial({color:0x3f7a35,side:T.DoubleSide}),PL2.length*NF),o3=new T.Object3D();
    PL2.forEach(([x,z],i)=>{const y=hf(x,z),s=.85+rnd()*.45,lean=(rnd()-.5)*.16,ya=rnd()*6.28;o3.position.set(x,y,z);o3.rotation.set(lean,ya,0,'YXZ');o3.scale.set(s,s,s);o3.updateMatrix();tr.setMatrixAt(i,o3.matrix);
     const tp2=new T.Vector3(0,8*s,0).applyEuler(new T.Euler(lean,ya,0,'YXZ'));for(let k=0;k<NF;k++){o3.position.set(x+tp2.x,y+tp2.y,z+tp2.z);o3.rotation.set(.9+rnd()*.5,ya+k*6.283/NF+rnd()*.3,0,'YXZ');o3.scale.set(s,s,s);o3.updateMatrix();fr.setMatrixAt(i*NF+k,o3.matrix)}});
    tr.frustumCulled=fr.frustumCulled=false;tr.castShadow=fr.castShadow=true;sc.add(tr,fr)}
   /* римска крепост Ciabrus, до устието на р. Цибрица */
   {const X0=481,Z0=236,FY=hf(X0,Z0)-.4,W=44,HH=5,fw=(w,d,x,z,h)=>{h=h||HH;box(w,h,d,stn,x,FY+h/2,z);AB.push({x,z,hx:w/2,hz:d/2,k:'st'})};
    fw(W,2,X0,Z0-W/2);fw(2,W,X0-W/2,Z0);fw(2,W,X0+W/2,Z0);fw(18,2,X0-13,Z0+W/2);fw(18,2,X0+13,Z0+W/2);
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,c])=>fw(6,6,X0+a*W/2,Z0+c*W/2,8))}
  /* дървета */
  const tp=[];for(let x=-890;x<890;x+=14){const c=rc(x);tp.push([x+rnd()*5,c+RW+12+rnd()*8],[x+rnd()*5,c-RW-12-rnd()*8])}
  for(let i=0;i<420;i++){const x=(rnd()-.5)*1760,z=(rnd()-.5)*1280;if(hf(x,z)>.8&&!(x>VPX0-15&&x<VPX1+15&&z>245&&z<VPZ1+15))tp.push([x,z])}
  const tl=tp.filter(([x,z])=>hf(x,z)>.6&&!(x>VPX0-15&&x<VPX1+15&&z>245&&z<VPZ1+15)).concat(VGARD),barkTex=RL.load(MTA_DATA.img4),leafTex=RL.load(MTA_DATA.img5),leafAlpha=RL.load(MTA_DATA.img6);
  barkTex.wrapS=barkTex.wrapT=T.RepeatWrapping;barkTex.repeat.set(2,2);barkTex.anisotropy=4;leafTex.wrapS=leafTex.wrapT=T.ClampToEdgeWrapping;leafAlpha.wrapS=leafAlpha.wrapT=T.ClampToEdgeWrapping;leafTex.repeat.set(.5,1);leafAlpha.repeat.set(.5,1);leafTex.anisotropy=4;leafAlpha.anisotropy=4;
  const barkMat=new T.MeshLambertMaterial({map:barkTex}),leafMat=new T.MeshLambertMaterial({map:leafTex,alphaMap:leafAlpha,side:T.DoubleSide,alphaTest:.38}),trunk=new T.InstancedMesh(new T.CylinderGeometry(.16,.38,8,8),barkMat,tl.length),branch=new T.InstancedMesh(new T.CylinderGeometry(.045,.15,3.2,6),barkMat,tl.length*4),LEAF_PER_TREE=16,leaves=new T.InstancedMesh(new T.PlaneGeometry(3.4,2.7),leafMat,tl.length*LEAF_PER_TREE),dm2=new T.Object3D(),up=new T.Vector3(0,1,0),dir=new T.Vector3();
  let li=0;tl.forEach(([x,z],i)=>{const y=hf(x,z),s=.8+rnd()*.6;dm2.position.set(x,y+4*s,z);dm2.scale.set(s,s,s);dm2.rotation.y=rnd()*6;dm2.updateMatrix();trunk.setMatrixAt(i,dm2.matrix);
   for(let k=0;k<4;k++){const a=k*Math.PI*.5+rnd()*.25,lift=.35+rnd()*.25;dir.set(Math.cos(a),lift,Math.sin(a)).normalize();dm2.position.set(x+Math.cos(a)*.55*s,y+3.7*s,z+Math.sin(a)*.55*s);dm2.quaternion.setFromUnitVectors(up,dir);dm2.scale.set(s,s,s);dm2.updateMatrix();branch.setMatrixAt(i*4+k,dm2.matrix)}
   for(let l=0;l<4;l++)for(let k=0;k<4;k++){const a=k*Math.PI*.5+(l%2)*.35+(rnd()-.5)*.3,r=(1.05-l*.18)*s;dm2.position.set(x+Math.cos(a)*r,y+(4.5+l*.9)*s,z+Math.sin(a)*r);dm2.scale.set((.95+rnd()*.18)*s,(.88+rnd()*.16)*s,1);dm2.rotation.set((rnd()-.5)*.24,a,(rnd()-.5)*.18);dm2.updateMatrix();leaves.setMatrixAt(li++,dm2.matrix)}
  });trunk.instanceMatrix.needsUpdate=true;branch.instanceMatrix.needsUpdate=true;leaves.instanceMatrix.needsUpdate=true;trunk.castShadow=trunk.receiveShadow=true;branch.castShadow=true;leaves.castShadow=true;sc.add(trunk,branch,leaves);
  /* римска крепост Ciabrus */
  {const sm2=new T.MeshLambertMaterial({color:0x9a9488});TXM.stone.push(sm2);for(let i=0;i<26;i++){const a=i/26*6.283,x=560+Math.cos(a)*16,z=380+Math.sin(a)*16;if(rnd()>.25)box(5,1.5+rnd()*2.5,1.6,sm2,x,hf(x,z)+1,z).rotation.y=-a+1.571}}
  /* пристан и Радецки */
  const shoreS=x=>{let z=rc(x)+RW+60;while(hf(x,z)>=.1&&z>rc(x))z-=1;return z},ps0=shoreS(-40);
  const pier=(x,z)=>Math.abs(x+40)<2.2&&z>ps0-40&&z<ps0+5,pwm=new T.MeshLambertMaterial({color:0x6b4a2a});TXM.wood.push(pwm);
  box(4,.4,46,pwm,-40,.9,ps0-17);for(let q=-38;q<=4;q+=6)[-41.6,-38.4].forEach(px=>box(.3,3.6,.3,pwm,px,-.8,ps0+q));
  /* превозни средства */
  const rt={},rust=c=>{if(rt[c])return rt[c];const k=document.createElement('canvas');k.width=k.height=256;const x=k.getContext('2d');x.fillStyle=c;x.fillRect(0,0,256,256);
   for(let i=0;i<3500;i++){const v=Math.random()<.5?0:255;x.fillStyle=`rgba(${v},${v},${v},${Math.random()*.05})`;x.fillRect(Math.random()*256,Math.random()*256,1+Math.random()*2,1)}
   const sp=(px,py,r,col)=>{const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(px-r,py-r,2*r,2*r)};
   for(let i=0;i<14;i++)sp(Math.random()*256,Math.random()*256,30+Math.random()*60,`rgba(${Math.random()<.5?'200,190,170':'40,35,25'},${.05+Math.random()*.08})`);
   const gr=x.createLinearGradient(0,110,0,256);gr.addColorStop(0,'rgba(70,52,32,0)');gr.addColorStop(.6,'rgba(70,52,32,.45)');gr.addColorStop(1,'rgba(45,32,20,.8)');x.fillStyle=gr;x.fillRect(0,110,256,146);
   for(let i=0;i<500;i++){const py=256-Math.pow(Math.random(),1.8)*150,px=Math.random()*256,r=.6+Math.random()*2.2;x.fillStyle=`rgba(${50+Math.random()*30|0},${35+Math.random()*20|0},20,${.25+Math.random()*.4})`;x.beginPath();x.arc(px,py,r,0,7);x.fill()}
   for(let i=0;i<22;i++){const px=Math.random()*256,py=Math.random()*180,len=20+Math.random()*60,g=x.createLinearGradient(0,py,0,py+len);g.addColorStop(0,'rgba(120,60,25,0)');g.addColorStop(.3,`rgba(120,60,25,${.1+Math.random()*.2})`);g.addColorStop(1,'rgba(120,60,25,0)');x.fillStyle=g;x.fillRect(px,py,1+Math.random()*4,len)}
   x.lineWidth=.6;for(let i=0;i<30;i++){const a=Math.random()*256,c2=Math.random()*256;x.strokeStyle=Math.random()<.5?'rgba(220,215,200,.14)':'rgba(30,25,20,.2)';x.beginPath();x.moveTo(a,c2);x.lineTo(a+Math.random()*24-6,c2+Math.random()*8-4);x.stroke()}
   const t=new T.CanvasTexture(k);t.anisotropy=4;return rt[c]=t};
  /* ВАЗ-2104 (модел от sMoKi, CC-BY 4.0) */
  const VZ=window.__mtaVerifiedVazPack||JSON.parse(document.getElementById('vazpack').textContent),VL=new T.TextureLoader();
  const vbin=window.__mtaVerifiedVazBin||(()=>{const q=atob(VZ.bin),u=new Uint8Array(q.length);for(let i=0;i<q.length;i++)u[i]=q.charCodeAt(i);return u.buffer})();window.__mtaVerifiedVazPack=null;window.__mtaVerifiedVazBin=null;
  const vg=d=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(vbin,d.pos,d.n*3),3));g.setAttribute('normal',new T.BufferAttribute(new Int16Array(vbin,d.nrm,d.n*3),3,true));g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(vbin,d.uv,d.n*2),2,true));g.setIndex(new T.BufferAttribute(new Uint16Array(vbin,d.idx,d.ni),1));g.computeBoundingSphere();return g};
  const vt=u=>{const q=VL.load(u);q.anisotropy=4;return q};
  const VG={body:vg(VZ.body),glass:vg(VZ.glass),wheel:vg(VZ.wheel)},vbn=vt(VZ.tex.bn),vbm=vt(VZ.tex.bm),vwm=vt(VZ.tex.wm);
  const VM={body:VZ.tex.bc.map(u=>new T.MeshStandardMaterial({map:vt(u),color:0xc7c7c7,normalMap:vbn,metalnessMap:vbm,roughnessMap:vbm,metalness:.6,roughness:1,side:T.DoubleSide})),
   glass:new T.MeshStandardMaterial({map:vt(VZ.tex.gc),alphaMap:vt(VZ.tex.ga),transparent:true,opacity:.52,roughness:.15,metalness:.3,depthWrite:false,side:T.DoubleSide}),
   wheel:new T.MeshStandardMaterial({map:vt(VZ.tex.wc),color:0xc7c7c7,normalMap:vt(VZ.tex.wn),metalnessMap:vwm,roughnessMap:vwm,metalness:.5,roughness:1,side:T.DoubleSide})};
  /* опростена версия за далечни коли (над 70 м) */
  const lowM=VZ.low.map(c=>new T.MeshLambertMaterial({color:new T.Color(c).multiplyScalar(.78)})),lowG=new T.BoxGeometry(1,1,1),lowD=new T.MeshLambertMaterial({color:0x151a1f}),lowW=new T.CylinderGeometry(VZ.wr,VZ.wr,.22,8).rotateZ(Math.PI/2);
  const mkLow=vi=>{const g=new T.Group(),m=(geo,mat,sx,sy,sz,x,y,z)=>{const q=new T.Mesh(geo,mat);q.scale.set(sx,sy,sz);q.position.set(x,y,z);g.add(q);return q};
   m(lowG,lowM[vi],1.75,.62,4.1,0,.7,0).castShadow=true;m(lowG,lowM[vi],1.5,.5,2.6,0,1.25,-.2);m(lowG,lowD,1.52,.34,2.5,0,1.27,-.2);
   VZ.wheels.forEach(w=>{const q=new T.Mesh(lowW,lowD);q.position.set(w.x,w.y,w.z);g.add(q)});return g};
  const mkCar=(kind,c)=>{const gp=new T.Group(),hi=new T.Group(),vi=Math.max(0,COL.indexOf(c))%VZ.tex.bc.length,W=[];
   const body=new T.Mesh(VG.body,VM.body[vi]);body.castShadow=true;const gls=new T.Mesh(VG.glass,VM.glass);hi.add(body,gls);const cabinMat=new T.MeshStandardMaterial({color:0x202326,roughness:.92}),seatBase=new T.Mesh(new T.BoxGeometry(.48,.12,.48),cabinMat),seatBack=new T.Mesh(new T.BoxGeometry(.48,.58,.12),cabinMat);seatBase.position.set(.32,.48,.38);seatBack.position.set(.32,.78,.24);seatBack.rotation.x=-.08;const steeringWheel=new T.Group(),swMat=new T.MeshStandardMaterial({color:0x17191c,roughness:.82}),rim=new T.Mesh(new T.TorusGeometry(.19,.018,8,24),swMat),hub=new T.Mesh(new T.CylinderGeometry(.035,.035,.04,12).rotateX(Math.PI/2),swMat),spoke=new T.Mesh(new T.BoxGeometry(.022,.26,.025),swMat);spoke.position.y=-.045;steeringWheel.add(rim,hub,spoke);steeringWheel.position.set(.32,.98,.62);const steeringColumn=new T.Mesh(new T.CylinderGeometry(.022,.034,.3,8).rotateX(Math.PI/2),swMat);steeringColumn.position.set(.32,.86,.47);hi.add(seatBase,seatBack,steeringWheel,steeringColumn);
   VZ.wheels.forEach(w=>{const pv=new T.Group(),st=new T.Group(),sp=new T.Group(),m=new T.Mesh(VG.wheel,VM.wheel);m.castShadow=true;if(w.x<0)m.rotation.y=Math.PI;sp.add(m);st.add(sp);pv.add(st);pv.position.set(w.x,w.y,w.z);hi.add(pv);W.push({st,sp,pv,front:w.front,x:w.x,y:w.y,z:w.z,on:1,toe:0,cam:0})});
   const lo=mkLow(vi);lo.visible=false;gp.add(hi,lo);gp.userData={W,hi,lo,far:false,body,gls,vi,steeringWheel};return gp};
  const mkBoat=()=>{const gp=new T.Group(),M=c=>new T.MeshLambertMaterial({color:c}),B=(w,hh,d,c,x,y,z)=>box(w,hh,d,M(c),x,y,z,gp);
   B(5,1.8,30,0x1d2226,0,.3,0);B(5.1,.2,30.1,0xeeeeee,0,1.25,0);B(4.6,.15,28,0x8a6a44,0,1.35,0);B(3.8,2.4,9,0xf2efe6,0,2.6,1);B(4,.2,9.4,0x7a2a1a,0,3.9,1);B(.3,9,.3,0x4a2e18,0,5.6,10);B(.3,8,.3,0x4a2e18,0,5.2,-11);B(.25,6,.25,0x4a2e18,0,4.5,-13.6);B(.5,4,4.5,0x6b4a2a,-3,1,1);B(.5,4,4.5,0x6b4a2a,3,1,1);
   const f=new T.Mesh(new T.CylinderGeometry(.8,1,7,12),M(0x151515));f.position.set(0,7.2,3);f.castShadow=true;const bd=new T.Mesh(new T.CylinderGeometry(1.02,1.02,.9,12),M(0xc4161c));bd.position.set(0,9.2,3);gp.add(f,bd);
   const fk=document.createElement('canvas');fk.width=fk.height=3;const fx=fk.getContext('2d');['#fff','#00966e','#d62612'].forEach((q,i)=>{fx.fillStyle=q;fx.fillRect(0,i,3,1)});const ft=new T.CanvasTexture(fk);ft.magFilter=T.NearestFilter;const fl=new T.Mesh(new T.PlaneGeometry(2.2,1.4),new T.MeshBasicMaterial({map:ft,side:T.DoubleSide}));fl.rotation.y=Math.PI/2;fl.position.set(0,6.4,-14.7);gp.add(fl);
   const nk=document.createElement('canvas');nk.width=256;nk.height=40;const ng=nk.getContext('2d');ng.fillStyle='#1d2226';ng.fillRect(0,0,256,40);ng.fillStyle='#f2c94c';ng.font='bold 30px Arial';ng.textAlign='center';ng.textBaseline='middle';ng.fillText('РАДЕЦКИ',128,22);[1,-1].forEach(s=>{const q=new T.Mesh(new T.PlaneGeometry(9,1.4),new T.MeshBasicMaterial({map:new T.CanvasTexture(nk),side:T.DoubleSide}));q.rotation.y=s*Math.PI/2;q.position.set(s*2.52,.9,-4);gp.add(q)});return gp};
  const PC={acc:6,max:17,rev:5,turn:1.5,drag:.12,rr:2.2,r:1.6},PB={acc:2.2,max:9,rev:2.5,turn:.45,drag:.2,rr:.6,r:3,boat:1};
  const COL=['#5d7a56','#b8a98a','#5a7088','#8a3b2a','#cfc9b8','#7a5a3a','#6b6f62'],NM=[['ВАЗ-2104',0],['ВАЗ-2104',0],['ВАЗ-2104',0],['ВАЗ-2104',0],['ВАЗ-2104',0],['ВАЗ-2104',0],['ВАЗ-2104',0]];
  const addV=(m,x,z,a,P,name)=>{sc.add(m);V.push({g:m,x,z,a,v:0,P,name})};
  for(let i=0;i<18;i++){const k=i%7,side=i%2?1:-1,q=VRQ[(i*53+7)%VRQ.length],o=q[2]-2;addV(mkCar(NM[k][1],COL[(k+i)%7]),q[0]-q[4]*side*o,q[1]+q[3]*side*o,Math.atan2(side*q[3],side*q[4])+(rnd()-.5)*.1,PC,NM[k][0])}
  [2,5,8,11,14].forEach((k,i)=>{const q=VRQ[(k*61+3)%VRQ.length];addV(mkCar(0,COL[(i*3)%7]),q[0]-q[4]*(q[2]-2),q[1]+q[3]*(q[2]-2),Math.atan2(q[3],q[4])+(rnd()-.5)*.1,PC,NM[i%7][0])});
  addV(mkBoat(),-47,ps0-46,Math.PI,PB,'Параход „Радецки“');const BT=V[V.length-1];
  /* ===== police fleet: existing VAZ-2104 model, police livery + working red/blue lightbar ===== */
  const POLICE_CARS=[],policeBlack=new T.MeshStandardMaterial({color:0x101923,roughness:.72}),policeDecalCanvas=document.createElement('canvas');
  policeDecalCanvas.width=256;policeDecalCanvas.height=64;{const pc=policeDecalCanvas.getContext('2d');pc.fillStyle='#f3f5f8';pc.fillRect(0,0,256,64);pc.fillStyle='#13243c';pc.font='900 43px Arial';pc.textAlign='center';pc.textBaseline='middle';pc.fillText('POLICE',128,34)}
  const policeDecalTex=new T.CanvasTexture(policeDecalCanvas),policeDecalMat=new T.MeshBasicMaterial({map:policeDecalTex,transparent:true,side:T.DoubleSide,toneMapped:false});
  const policeGlowCanvas=document.createElement('canvas');policeGlowCanvas.width=128;policeGlowCanvas.height=128;{const gc=policeGlowCanvas.getContext('2d'),gr=gc.createRadialGradient(64,64,2,64,64,64);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.16,'rgba(255,255,255,.82)');gr.addColorStop(.38,'rgba(255,255,255,.34)');gr.addColorStop(1,'rgba(255,255,255,0)');gc.fillStyle=gr;gc.fillRect(0,0,128,128)}
  const policeGlowTex=new T.CanvasTexture(policeGlowCanvas);
  const makePoliceCruiser=i=>{const g=mkCar(0,COL[(i+2)%COL.length]),bounds=new T.Box3().setFromObject(g.userData.hi),roof=Math.max(1.35,bounds.max.y+.035),bar=new T.Group(),redMat=new T.MeshStandardMaterial({color:0xff2945,emissive:0xff1025,emissiveIntensity:0,toneMapped:false}),blueMat=new T.MeshStandardMaterial({color:0x288bff,emissive:0x087dff,emissiveIntensity:0,toneMapped:false}),base=new T.Mesh(new T.BoxGeometry(.92,.09,.28),policeBlack),red=new T.Mesh(new T.BoxGeometry(.34,.14,.24),redMat),blue=new T.Mesh(new T.BoxGeometry(.34,.14,.24),blueMat),redGlow=new T.Sprite(new T.SpriteMaterial({map:policeGlowTex,color:0xff1837,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,opacity:.04})),blueGlow=new T.Sprite(new T.SpriteMaterial({map:policeGlowTex,color:0x147dff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,opacity:.04}));
   base.position.y=roof;red.position.set(-.245,roof+.105,0);blue.position.set(.245,roof+.105,0);redGlow.position.set(-.245,roof+.19,.015);blueGlow.position.set(.245,roof+.19,.015);redGlow.scale.set(2.65,2.65,1);blueGlow.scale.set(2.65,2.65,1);bar.add(base,red,blue,redGlow,blueGlow);g.add(bar);
   [-1,1].forEach(side=>{const decal=new T.Mesh(new T.PlaneGeometry(1.18,.27),policeDecalMat);decal.position.set(side*.91,.96,.08);decal.rotation.y=side*Math.PI/2;g.add(decal)});
   g.userData.policeLights={red,blue,redMat,blueMat,redGlow,blueGlow,bar,phase:i*.31};
   const u={g,x:1450+i*22,z:1100,a:0,v:0,P:PC,name:'Полицейска ВАЗ-2104',npc:1,police:1,policeIndex:i,policeActive:0,policeVehicleHp:160,policeShotTimer:.8+i*.19,policeDisabled:0,st:0,side:0};g.userData.weaponEntity=u;g.visible=false;sc.add(g);V.push(u);POLICE_CARS.push(u);return u};
  for(let i=0;i<12;i++)makePoliceCruiser(i);
  const NS=260,sp2=new Float32Array(NS*3),sv2=new Float32Array(NS*3),sl=new Float32Array(NS),sm0=new Float32Array(NS),sb=new Float32Array(NS),ss=new Float32Array(NS),sa=new Float32Array(NS),sg=new T.BufferGeometry();let si=0,sacc=0;
  sg.setAttribute('position',new T.BufferAttribute(sp2,3));sg.setAttribute('sz',new T.BufferAttribute(ss,1));sg.setAttribute('al',new T.BufferAttribute(sa,1));
  const spt=new T.Points(sg,new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`attribute float sz;attribute float al;varying float v;void main(){v=al;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=sz*(260./-mv.z);gl_Position=projectionMatrix*mv;}`,fragmentShader:`varying float v;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(.96,.97,.98,smoothstep(.5,.0,d)*v*.55);}`}));spt.frustumCulled=false;sc.add(spt);
  const su=dt=>{sacc+=dt*(9+Math.abs(BT.v)*1.5);while(sacc>=1){sacc--;const a=BT.a,i=si++%NS,j=i*3;sp2[j]=BT.x+Math.sin(a)*3+(Math.random()-.5)*.4;sp2[j+1]=10.6;sp2[j+2]=BT.z+Math.cos(a)*3+(Math.random()-.5)*.4;sv2[j]=Math.sin(a)*BT.v*.6+.9+(Math.random()-.5)*.5;sv2[j+1]=2.2+Math.random()*1.2;sv2[j+2]=Math.cos(a)*BT.v*.6+.3+(Math.random()-.5)*.5;sl[i]=sm0[i]=3.2+Math.random()*1.8;sb[i]=2.4+Math.random()*1.2}
   for(let i=0;i<NS;i++){if(sl[i]<=0){sa[i]=0;ss[i]=0;continue}sl[i]-=dt;const k=sl[i]/sm0[i],j=i*3,dr=1-Math.min(1,.35*dt);sv2[j]*=dr;sv2[j+2]*=dr;sv2[j+1]*=1-Math.min(1,.25*dt);sp2[j]+=sv2[j]*dt;sp2[j+1]+=sv2[j+1]*dt;sp2[j+2]+=sv2[j+2]*dt;sa[i]=Math.min(1,k*1.6)*Math.min(1,(1-k)*6);ss[i]=sb[i]*(1+(1-k)*3.2)}
   sg.attributes.position.needsUpdate=sg.attributes.sz.needsUpdate=sg.attributes.al.needsUpdate=true};
  /* прах и кал */
  const NP=600,qp=new Float32Array(NP*3),qv=new Float32Array(NP*3),ql=new Float32Array(NP),qm=new Float32Array(NP),qb=new Float32Array(NP),qs=new Float32Array(NP),qa=new Float32Array(NP),qg=new T.BufferGeometry();let qi=0,qc=0;
  qg.setAttribute('position',new T.BufferAttribute(qp,3));qg.setAttribute('sz',new T.BufferAttribute(qs,1));qg.setAttribute('al',new T.BufferAttribute(qa,1));
  const qpt=new T.Points(qg,new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`attribute float sz;attribute float al;varying float v;void main(){v=al;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=sz*(260./-mv.z);gl_Position=projectionMatrix*mv;}`,fragmentShader:`varying float v;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(.42,.35,.27,smoothstep(.5,.1,d)*v*.6);}`}));qpt.frustumCulled=false;sc.add(qpt);
  const qe=(x,y,z,vx,vy,vz,sz,life)=>{qdirty=true;const i=qi++%NP;qp.set([x,y,z],i*3);qv.set([vx,vy,vz],i*3);ql[i]=qm[i]=life;qb[i]=sz};
  let qdirty=true;const qu=dt=>{if(!qdirty)return;let qany=false;for(let i=0;i<NP;i++){if(ql[i]<=0){qa[i]=0;qs[i]=0;continue}qany=true;ql[i]-=dt;const k=ql[i]/qm[i],j=i*3,dr=1-Math.min(1,2.2*dt);qv[j+1]-=1.5*dt;qv[j]*=dr;qv[j+1]*=dr;qv[j+2]*=dr;qp[j]+=qv[j]*dt;qp[j+1]+=qv[j+1]*dt;qp[j+2]+=qv[j+2]*dt;qa[i]=Math.max(0,k);qs[i]=qb[i]*(1+(1-k)*2.2)}qdirty=qany;qg.attributes.position.needsUpdate=qg.attributes.sz.needsUpdate=qg.attributes.al.needsUpdate=true};
  const qemit=dt=>{const R2=Math.random;
   for(const v of V){if(v.npc||v.P.boat)continue;const sp=Math.abs(v.v);if(sp<1.2)continue;const s=Math.sin(v.a),c=Math.cos(v.a);v.acc=(v.acc||0)+sp*dt*4;while(v.acc>=1){v.acc--;const sd=(R2()<.5?-1:1)*.88,x=v.x-s*1.7+c*sd,z=v.z-c*1.7-s*sd;qe(x,hf(x,z)+.2,z,-s*v.v*.15+(R2()-.5)*1.2,.8+R2()*1.2,-c*v.v*.15+(R2()-.5)*1.2,.9+R2()*.8,1+R2()*1.2)}}
   if(HV.v>0){HV.acc=(HV.acc||0)+dt*5;while(HV.acc>=1){HV.acc--;const x=HV.x+(R2()-.5)*.8,z=HV.z+(R2()-.5)*.8;qe(x,hf(x,z)+.1,z,(R2()-.5)*.6-HV.dir*.5,.4+R2()*.5,(R2()-.5)*.6,.5,.8+R2()*.5)}}
   const mv=K.KeyW||K.KeyA||K.KeyS||K.KeyD||K.ArrowUp||K.ArrowDown||K.ArrowLeft||K.ArrowRight;if(!drive&&mv&&hf(PL.x,PL.z)>-.2){qc+=dt*((K.ShiftLeft||K.ShiftRight)?7:2.5);while(qc>=1){qc--;qe(PL.x+(R2()-.5)*.3,PL.y+.1,PL.z+(R2()-.5)*.3,(R2()-.5)*.8,.4+R2()*.5,(R2()-.5)*.8,.45,.7+R2()*.5)}}};
  /* конярят */
  const mkHorse=(rd2=1,coat=0x6b4423)=>{const gp=new T.Group(),br=new T.MeshLambertMaterial({color:coat}),dkm=new T.MeshLambertMaterial({color:0x1d1510}),B=(w,hh,d,m,x,y,z,pp)=>box(w,hh,d,m,x,y,z,pp||gp),body=new T.Group();gp.add(body);
   B(.7,.8,1.9,br,0,1.35,0,body);B(.3,.85,.38,br,0,1.95,.95,body).rotation.x=-.5;B(.26,.32,.7,br,0,2.3,1.35,body).rotation.x=.55;B(.28,.12,.28,dkm,0,2.07,1.65,body);B(.08,.5,.5,dkm,0,2.1,.7,body);B(.12,.8,.12,dkm,0,1.3,-1.05,body).rotation.x=.25;
   const l=[[-.25,.75],[.25,.75],[-.25,-.75],[.25,-.75]].map(([x,z])=>{const q=new T.Group();q.position.set(x,1,z);B(.16,.95,.16,br,0,-.48,0,q);B(.18,.12,.2,dkm,0,-.97,.02,q);gp.add(q);return q});
   if(rd2){const sk=new T.MeshLambertMaterial({color:0xa9744f}),sh=new T.MeshLambertMaterial({color:0xe9e4d6}),vs=new T.MeshLambertMaterial({color:0x5a1f1f}),pn=new T.MeshLambertMaterial({color:0x2a2a30}),ht=new T.MeshLambertMaterial({color:0x151515});
   B(.46,.6,.32,vs,0,2.1,-.15,body);B(.48,.2,.34,sh,0,2.42,-.15,body);B(.3,.32,.3,sk,0,2.78,-.15,body);B(.46,.05,.46,ht,0,2.97,-.15,body);B(.3,.14,.3,ht,0,3.05,-.15,body);
   [-1,1].forEach(s2=>{B(.16,.7,.18,pn,s2*.4,1.7,0,body).rotation.z=s2*.25;B(.14,.55,.14,sh,s2*.3,2.2,.15,body).rotation.x=-.9})}gp.userData={l,body,am:0};return gp};
  const HQ=VRQ.reduce((b,q)=>q[2]>=4&&Math.abs(q[3])>Math.abs(b[3])?q:b,VRQ[0]),HV={g:mkHorse(),x:HQ[0],x0:HQ[0],z:HQ[1],a:Math.PI/2,v:0,P:{r:1.4},name:'Коняр',npc:1,dir:1,ph:0};sc.add(HV.g);V.push(HV);let he=0;
  const horseUp=dt=>{const v=HV,ta=v.dir>0?Math.PI/2:-Math.PI/2,da=Math.atan2(Math.sin(ta-v.a),Math.cos(ta-v.a));
   if(Math.abs(da)>.05){v.a+=Math.sign(da)*Math.min(Math.abs(da),1.2*dt);v.v=0}else{v.a=ta;const nx=v.x+v.dir*2.3*dt;if(!blk(nx,v.z,1.2,v)&&!(!drive&&Math.hypot(nx-PL.x,v.z-PL.z)<2.4)){v.x=nx;v.v=2.3}else v.v=0;if(Math.abs(v.x-v.x0)>35)v.dir*=-1}
   v.ph+=v.v*dt*2.6;const u=v.g.userData;u.am+=((v.v?.45:0)-u.am)*Math.min(1,dt*6);u.l.forEach((q,i)=>q.rotation.x=Math.sin(v.ph+(i===0||i===3?0:Math.PI))*u.am);u.body.position.y=Math.abs(Math.sin(v.ph))*.05*(u.am>.1?1:0);
   if(v.v&&(he+=dt)>.38){he=0;if(Math.hypot(v.x-PL.x,v.z-PL.z)<30)sfx('hoof')}};
  /* ферма: прасета в кал, овце, коне и селяни */
  const mkAn=k=>{const gp=new T.Group(),M=c=>new T.MeshLambertMaterial({color:c}),l=[],B=(w,hh,d,m,x,y,z,pp)=>box(w,hh,d,m,x,y,z,pp||gp),tx=(base,bl,n)=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle=base;x.fillRect(0,0,64,64);for(let i=0;i<n;i++){const px=Math.random()*64,py=Math.random()*64,r=3+Math.random()*9,g2=x.createRadialGradient(px,py,0,px,py,r);g2.addColorStop(0,bl);g2.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g2;x.fillRect(px-r,py-r,2*r,2*r)}return new T.MeshLambertMaterial({map:new T.CanvasTexture(c)})},leg=(x,z,y,w,hh,m)=>{const q=new T.Group();q.position.set(x,y,z);B(w,hh,w,m,0,-hh/2,0,q);gp.add(q);l.push(q)};
   if(k==='pig'){const pm=tx('#d99a98','rgba(70,48,30,.75)',16),pk=M(0xd99a98),sn=M(0xc47e7e),bd=new T.Mesh(new T.SphereGeometry(1,14,10),pm);bd.scale.set(.42,.4,.75);bd.position.y=.6;bd.castShadow=true;gp.add(bd);B(.34,.32,.34,pm,0,.65,.8);B(.22,.15,.12,sn,0,.58,1.01);B(.1,.14,.06,pk,-.12,.86,.72);B(.1,.14,.06,pk,.12,.86,.72);B(.05,.05,.14,pk,0,.8,-.78);leg(-.2,.4,.4,.11,.4,pk);leg(.2,.4,.4,.11,.4,pk);leg(-.2,-.4,.4,.11,.4,pk);leg(.2,-.4,.4,.11,.4,pk)}
   else{const wl=tx('#ece9dc','rgba(150,145,130,.5)',22),dk=M(0x2b2622),bd=new T.Mesh(new T.SphereGeometry(1,14,10),wl);bd.scale.set(.5,.46,.72);bd.position.y=.78;bd.castShadow=true;gp.add(bd);B(.22,.26,.3,dk,0,.85,.78);B(.08,.12,.05,dk,-.14,.98,.74);B(.08,.12,.05,dk,.14,.98,.74);leg(-.2,.38,.52,.07,.52,dk);leg(.2,.38,.52,.07,.52,dk);leg(-.2,-.38,.52,.07,.52,dk);leg(.2,-.38,.52,.07,.52,dk)}
   gp.userData={l,am:0};return gp};
  const SK=[0xf0c8a0,0xdcae82,0xbe8a62,0x946040,0x6e4429],SHC=[0x8a2b2b,0x2f4f6f,0x4a6a3a,0xcfc8b8,0x5a4a3a,0x33333a],JNC=[0x37465e,0x2a2a30,0x4a4036,0x5a5a60],HRC=[0x1a1410,0x3b2a1a,0x6b4a2a,0x8a8a8a,0xc9b27a];
  const mkPer=()=>{const pk=a=>a[rnd()*a.length|0],skc=pk(SK),M=c=>new T.MeshLambertMaterial({color:c}),sk=M(skc),shm=M(pk(SHC)),jn=M(pk(JNC)),hr=M(pk(HRC)),gp=new T.Group(),B=(w,hh,d,m,x,y,z,pp)=>box(w,hh,d,m,x,y,z,pp||gp);
   const fk=document.createElement('canvas');fk.width=fk.height=32;const fx=fk.getContext('2d');fx.fillStyle='#'+skc.toString(16).padStart(6,'0');fx.fillRect(0,0,32,32);fx.fillStyle='#1d1d1d';fx.fillRect(9,13,4,3);fx.fillRect(19,13,4,3);fx.fillStyle='#7a3b30';fx.fillRect(12,22,8,2);const fm=new T.MeshLambertMaterial({map:new T.CanvasTexture(fk)});
   const lg=x=>{const q=new T.Group();q.position.set(x,.88,0);B(.22,.88,.26,jn,0,-.44,0,q);B(.24,.1,.32,M(0x2a2018),0,-.86,.03,q);gp.add(q);return q},ar=x=>{const q=new T.Group();q.position.set(x,1.48,0);B(.14,.6,.16,shm,0,-.28,0,q);B(.13,.13,.14,sk,0,-.64,0,q);gp.add(q);return q};
   B(.54,.62,.3,shm,0,1.18,0);B(.14,.1,.14,sk,0,1.52,0);B(.3,.34,.3,[sk,sk,hr,sk,fm,hr],0,1.74,0);if(rnd()<.5)B(.34,.08,.34,M(pk(JNC)),0,1.94,0);
   gp.userData={l:[lg(-.14),lg(.14),ar(-.37),ar(.37)],am:0};gp.scale.setScalar(.92+rnd()*.12);return gp};
  const PEN=[VPN[0]-10,VPN[1]-7,VPN[0]+10,VPN[1]+7],MUD=[VPN[0],VPN[1]],AN=[];
  {const wd=new T.MeshLambertMaterial({color:0x6b4a2a}),_pw=TXM.wood.push(wd),[x0,z0,x1,z1]=PEN,cx=(x0+x1)/2,cz=(z0+z1)/2,gx0=MUD[0]-1.6,gx1=MUD[0]+1.6;
   const rail=(a,b,c2,d2)=>{const L=Math.hypot(c2-a,d2-b);for(const y of[4.45,4.85]){const m=box(Math.abs(c2-a)>.1?L:.06,.08,Math.abs(c2-a)>.1?.06:L,wd,(a+c2)/2,y,(b+d2)/2)}};
   rail(x0,z0,x1,z0);rail(x0,z0,x0,z1);rail(x1,z0,x1,z1);rail(x0,z1,gx0,z1);rail(gx1,z1,x1,z1);
   for(let x=x0;x<=x1;x+=2){box(.12,1,.12,wd,x,4.5,z0);if(x<=gx0||x>=gx1)box(.12,1,.12,wd,x,4.5,z1)}for(let z=z0;z<=z1;z+=2){box(.12,1,.12,wd,x0,4.5,z);box(.12,1,.12,wd,x1,4.5,z)}
   AB.push({x:cx,z:z0,hx:10,hz:.15},{x:x0,z:cz,hx:.15,hz:7},{x:x1,z:cz,hx:.15,hz:7},{x:(x0+gx0)/2,z:z1,hx:(gx0-x0)/2,hz:.15},{x:(gx1+x1)/2,z:z1,hx:(x1-gx1)/2,hz:.15});
   const rim=new T.Mesh(new T.CylinderGeometry(4.5,4.5,.04,24),new T.MeshStandardMaterial({color:0x5a4632,roughness:.9}));rim.scale.z=.8;rim.position.set(MUD[0],4.02,MUD[1]);rim.receiveShadow=true;
   const mdm=new T.Mesh(new T.CylinderGeometry(3.8,3.8,.06,24),new T.MeshStandardMaterial({color:0x3a2a1c,roughness:.22,metalness:0}));mdm.scale.z=.75;mdm.position.set(MUD[0],4.05,MUD[1]);mdm.receiveShadow=true;sc.add(rim,mdm)}
  const addA=(k,x,z,home,r,spd,o={})=>{const g2=o.g||(k==='horse'?mkHorse(0,o.coat):mkAn(k));sc.add(g2);const a={g:g2,k,x,z,a:rnd()*6.28,v:0,hx:home[0],hz:home[1],r,spd,tx:x,tz:z,tm:rnd()*3,ph:0,pen:o.pen,P:{r:k==='horse'?1:.6},npc:1,fl:0};AN.push(a);V.push(a)};
  for(let i=0;i<4;i++)addA('pig',PEN[0]+3+rnd()*14,PEN[1]+3+rnd()*8,MUD,7,.7,{pen:[PEN[0]+1,PEN[1]+1,PEN[2]-1,PEN[3]-1]});
  for(let i=0;i<9;i++)addA('sheep',320+(rnd()-.5)*30,455+(rnd()-.5)*30,[320,455],20,.8);
  [0x6b4423,0x1d1510,0xb89868].forEach((c,i)=>addA('horse',VHP[0]+i*8-8,VHP[1],[VHP[0],VHP[1]],14,1.1,{coat:c}));
  [4,17,29,41,53,65].map(k=>VRQ[(k*31)%VRQ.length].slice(0,2)).forEach(([x,z])=>addA('person',x+(rnd()-.5)*6,z,[x,z],14,1.2,{g:mkPer()}));
  {const mk=(x,z,ax)=>{addA('person',x,z,[x,z],14,1.15+rnd()*.5,{g:mkPer()});const a=AN[AN.length-1];a.walk=1;a.axis=ax;a.dir=rnd()<.5?1:-1;a.lz=z;a.lx=x};
   AN.filter(a=>a.k==='person').forEach(a=>{a.walk=1;a.axis=a.axis!==undefined?a.axis:0;a.dir=rnd()<.5?1:-1;a.lz=a.z;a.lx=a.x;a.spd=1.2+rnd()*.4});
   for(let i=0;i<24;i++){const q=VRQ[(i*29+5)%VRQ.length],o=i%2?11:-11;mk(q[0]-q[4]*o,q[1]+q[3]*o,Math.abs(q[4])>Math.abs(q[3])?1:0)};
   for(let i=0;i<10;i++){const q=VRQ[(i*43+9)%VRQ.length];mk(q[0]+2,q[1],Math.abs(q[4])>Math.abs(q[3])?1:0)}}
  const anUp=dt=>{for(const a of AN){if(a.police&&!a.policeActive)continue;if(a.k==='person'&&a.hit){const hit=a.hit;hit.t+=dt;if(hit.t<.65){const nx=a.x+hit.vx*dt,nz=a.z+hit.vz*dt;if(hf(nx,nz)>.3&&!blk(nx,nz,.5,a)){a.x=nx;a.z=nz}else hit.vx=hit.vz=0}const d=Math.exp(-4.5*dt);hit.vx*=d;hit.vz*=d;const rec=Math.max(0,Math.min(1,(hit.t-2.4)/.7)),da=Math.atan2(Math.sin(hit.homeA-hit.yaw),Math.cos(hit.homeA-hit.yaw));a.a=hit.yaw+da*rec;a.v=0;if(hit.t>3.1){a.hit=null;a.wantedReported=0;a.walk=1;a.a=hit.homeA;a.lx=a.x;a.lz=a.z;a.axis=0;a.dir=rnd()<.5?1:-1;a.tm=2}continue}if(a.police){
      const car=PO.cars[a.policeCarIndex||0]||PO.cars[0],returning=!!a.policeReturning;
      let tx,tz,stopD;
      if(returning){
       const side=a.policeIndex%2?1:-1;
       tx=car.x+Math.cos(car.a)*side*2.35-Math.sin(car.a)*.55;
       tz=car.z-Math.sin(car.a)*side*2.35-Math.cos(car.a)*.55;
       stopD=1.15;
      }else{
       const px=drive?drive.x:PL.x,pz=drive?drive.z:PL.z;
       tx=px;tz=pz;stopD=3.65;
      }
      const dx=tx-a.x,dz=tz-a.z,d=Math.hypot(dx,dz)||.001;
      if(d>stopD){
       const aim=Math.atan2(dx,dz),da=Math.atan2(Math.sin(aim-a.a),Math.cos(aim-a.a));
       a.a+=Math.max(-2.2*dt,Math.min(2.2*dt,da));
       const sp=Math.min(a.spd,Math.max(.75,(d-stopD)*.82)),nx=a.x+Math.sin(a.a)*sp*dt,nz=a.z+Math.cos(a.a)*sp*dt;
       if(hf(nx,nz)>.3&&!policeWorldBlocked(nx,nz,.34)){a.x=nx;a.z=nz;a.v=sp}else a.v=0;
      }else{
       a.v=0;
       if(returning){a.policeActive=0;a.policeReturning=0;a.g.visible=false;a.x=1600+a.policeIndex*3;a.z=1200}
      }
      a.ph+=a.v*dt*3.2;const u=a.g.userData;u.am+=((a.v?.9:0)-u.am)*Math.min(1,dt*7);u.l.forEach((q,i)=>q.rotation.x=Math.sin(a.ph+(i===0||i===3?0:Math.PI))*u.am);continue}let fx=0,fz=0,th=0;const src=[];if(!drive)src.push([PL.x,PL.z,1]);for(const v of V)if(!v.npc&&Math.abs(v.v)>2)src.push([v.x,v.z,2]);
    if(a.k!=='person')for(const[sx,sz,w]of src){const d=Math.hypot(a.x-sx,a.z-sz)||.01;if(d<(a.k==='pig'?5:9)*w){fx+=(a.x-sx)/d;fz+=(a.z-sz)/d;th=1}}
    if(th){a.tx=a.x+fx*10;a.tz=a.z+fz*10;a.fl=1}else if(a.walk){a.fl=0;const Lq=a.axis?a.z:a.x,lm=a.axis?[a.hz-30,a.hz+30]:[a.hx-30,a.hx+30];if(Lq<lm[0]+2)a.dir=1;else if(Lq>lm[1]-2)a.dir=-1;if(a.axis){a.tx=a.lx;a.tz=a.z+a.dir*8}else{a.tx=a.x+a.dir*8;a.tz=a.lz}}else{a.fl=0;a.tm-=dt;if(a.tm<=0){a.tm=3+rnd()*6;if(rnd()<.35){a.tx=a.x;a.tz=a.z}else{const an=rnd()*6.28,rr=rnd()*a.r;a.tx=a.hx+Math.cos(an)*rr;a.tz=a.hz+Math.sin(an)*rr}}}
    if(a.pen){a.tx=Math.max(a.pen[0],Math.min(a.pen[2],a.tx));a.tz=Math.max(a.pen[1],Math.min(a.pen[3],a.tz))}
    const dx=a.tx-a.x,dz=a.tz-a.z,d=Math.hypot(dx,dz),sp=d>.6?(a.fl?a.spd*3:a.spd):0;
    if(sp){let da=Math.atan2(dx,dz)-a.a;da=Math.atan2(Math.sin(da),Math.cos(da));a.a+=da*Math.min(1,dt*4);const nx=a.x+Math.sin(a.a)*sp*dt,nz=a.z+Math.cos(a.a)*sp*dt;
     if(hf(nx,nz)>.3&&!blk(nx,nz,.5,a)&&!(!drive&&Math.hypot(nx-PL.x,nz-PL.z)<1.2)&&(!a.pen||(nx>a.pen[0]&&nx<a.pen[2]&&nz>a.pen[1]&&nz<a.pen[3]))){a.x=nx;a.z=nz;a.v=sp}else{a.v=0;a.tm=0;if(a.walk)a.dir*=-1}}else a.v=0;
    a.ph+=a.v*dt*(a.k==='horse'?2.4:a.k==='person'?3.2:5);const u=a.g.userData;u.am+=((a.v?(a.k==='person'?.85:.5):0)-u.am)*Math.min(1,dt*6);u.l.forEach((q,i)=>q.rotation.x=Math.sin(a.ph+(i===0||i===3?0:Math.PI))*u.am);
    const sn={pig:'oink',sheep:'baa',horse:'neigh'}[a.k];if(sn&&rnd()<dt*.03&&Math.hypot(a.x-PL.x,a.z-PL.z)<28)sfx(sn)}};
  /* ===== police officers: navy uniforms, caps and badges; deployed from cruisers from 2 stars ===== */
  const POLICE_OFFICERS=[],mkPoliceOfficer=()=>{const g2=new T.Group(),uniform=new T.MeshStandardMaterial({color:0x172b49,roughness:.88}),pants=new T.MeshStandardMaterial({color:0x101d31,roughness:.95}),skin=new T.MeshStandardMaterial({color:0xc79570,roughness:.9}),black=new T.MeshStandardMaterial({color:0x101318,roughness:.85}),gold=new T.MeshStandardMaterial({color:0xd9b95b,metalness:.45,roughness:.45}),white=new T.MeshStandardMaterial({color:0xe9eef4,roughness:.8});
   const part=(geo,mat,x,y,z,pp=g2)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;pp.add(m);return m};
   part(new T.BoxGeometry(.43,.58,.25),uniform,0,1.12,0);part(new T.BoxGeometry(.45,.12,.28),black,0,.84,0);part(new T.SphereGeometry(.155,12,10),skin,0,1.56,.015);part(new T.CylinderGeometry(.17,.18,.12,12),uniform,0,1.72,0);part(new T.BoxGeometry(.25,.045,.22),black,0,1.80,0);part(new T.BoxGeometry(.085,.12,.025),gold,-.145,1.26,.14);
   const limbs=[[-.125,.73,0],[.125,.73,0],[-.29,1.29,0],[.29,1.29,0]].map(([x,y,z],i)=>{const q=new T.Group();q.position.set(x,y,z);g2.add(q);part(i<2?new T.BoxGeometry(.14,.55,.16):new T.BoxGeometry(.13,.48,.14),i<2?pants:uniform,0,i<2?-.25:-.18,0,q);if(i<2)part(new T.BoxGeometry(.16,.11,.25),black,0,-.52,.045,q);return q});
   const sidearm=new T.Group(),sm=new T.MeshStandardMaterial({color:0x171d24,metalness:.68,roughness:.38}),sgm=new T.MeshStandardMaterial({color:0x090c10,roughness:.9});
   const ss=new T.Mesh(new T.BoxGeometry(.075,.075,.22),sm),sg=new T.Mesh(new T.BoxGeometry(.07,.15,.085),sgm);ss.position.set(0,0,.10);sg.position.set(0,-.085,.015);sidearm.add(ss,sg);sidearm.position.set(0,-.46,.13);sidearm.rotation.x=-.12;limbs[3].add(sidearm);
   g2.userData={l:limbs,am:0,sidearm};return g2};
  for(let i=0;i<8;i++){const g2=mkPoliceOfficer();g2.visible=false;sc.add(g2);const a={g:g2,k:'person',x:1600+i*3,z:1200,a:0,v:0,hx:1600,hz:1200,r:1,spd:3.35,tx:1600,tz:1200,tm:0,ph:0,P:{r:.48},npc:1,police:1,policeIndex:i,policeActive:0,policeWeaponHp:100,policeShotTimer:1.1+i*.23,walk:1,hit:null};g2.userData.weaponEntity=a;AN.push(a);V.push(a);POLICE_OFFICERS.push(a)}
  /* Иво */
  const mkIvo=()=>{const model=new T.Group(),u=model.userData={baseWidth:1,baseHeight:1,viewWidth:1,bob:0,crouch:0,phase:0,state:'idle',ready:false,loading:false,error:'',mixer:null,avatar:null},fail=error=>{u.loading=false;u.error=error&&error.message?error.message:String(error);console.error('Character model load failed',error);msg('Character model failed',u.error)};const load=async()=>{if(u.loading||u.ready)return;const node=document.getElementById('playerGlbData');if(!node||!T.GLTFLoader){setTimeout(load,200);return}u.loading=true;try{let modelBuffer=window.__mtaVerifiedPlayerModel;if(modelBuffer){window.__mtaVerifiedPlayerModel=null;node.remove()}else{const encoded=node.textContent.trim(),compressed=node.dataset.encoding==='gzip';node.remove();let bytes;if(typeof Uint8Array.fromBase64==='function')bytes=Uint8Array.fromBase64(encoded);else{const binary=atob(encoded);bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i)}modelBuffer=bytes.buffer;if(compressed){if(typeof DecompressionStream==='undefined')throw new Error('This browser cannot decompress the embedded character model');modelBuffer=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}}new T.GLTFLoader().parse(modelBuffer,'',gltf=>{try{const avatar=gltf.scene;avatar.visible=true;avatar.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(avatar),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());if(!Number.isFinite(size.y)||size.y<.05){fail(new Error('The model has no measurable height'));return}const scale=2.05/size.y;avatar.scale.setScalar(scale);avatar.position.set(-center.x*scale,-bounds.min.y*scale+.05,-center.z*scale);avatar.traverse(o=>{o.visible=true;if(o.isMesh){o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(mat=>{if(mat&&mat.color)mat.color.multiplyScalar(.78)})}});model.add(avatar);u.avatar=avatar;u.driveBones={};u.driveRest={};['LeftShoulder','RightShoulder','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand'].forEach(name=>{const bone=avatar.getObjectByName(name);if(bone){u.driveBones[name]=bone;u.driveRest[name]=bone.quaternion.clone()}});if(gltf.animations&&gltf.animations.length){const mixer=new T.AnimationMixer(avatar),clip=gltf.animations[0].clone();clip.tracks.forEach(track=>{const name=String(track&&track.name||'').toLowerCase(),v=track&&track.values;if(name.includes('hips.position')&&v&&v.length>=3){const x=v[0],z=v[2];for(let i=0;i+2<v.length;i+=3){v[i]=x;v[i+2]=z}}});u.mixer=mixer;u.action=mixer.clipAction(clip)}u.ready=true;u.loading=false}catch(error){fail(error)}},fail)}catch(error){fail(error)}};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',load,{once:true});else setTimeout(load,0);return model};const ivo=mkIvo();sc.add(ivo);
  /* Procedural 9mm sidearm. The same hand-held model stays visible on foot and through the driver-side window. */
  const pistolMetal=new T.MeshStandardMaterial({color:0x20262d,metalness:.78,roughness:.3}),pistolDark=new T.MeshStandardMaterial({color:0x090d12,metalness:.22,roughness:.72}),pistolGrip=new T.MeshStandardMaterial({color:0x171b20,metalness:.08,roughness:.92});
  const playerPistol=new T.Group(),pistolSlide=new T.Mesh(new T.BoxGeometry(.145,.105,.39),pistolMetal),pistolFrame=new T.Mesh(new T.BoxGeometry(.125,.075,.32),pistolDark),pistolBarrel=new T.Mesh(new T.CylinderGeometry(.025,.025,.22,10).rotateX(Math.PI/2),pistolDark),pistolGripMesh=new T.Mesh(new T.BoxGeometry(.105,.22,.145),pistolGrip),pistolSight=new T.Mesh(new T.BoxGeometry(.045,.025,.07),pistolDark),pistolMagazine=new T.Mesh(new T.BoxGeometry(.082,.15,.105),pistolDark);
  pistolSlide.position.set(0,.055,.12);pistolFrame.position.set(0,-.018,.08);pistolBarrel.position.set(0,.025,.38);pistolGripMesh.position.set(0,-.13,-.045);pistolGripMesh.rotation.x=-.18;pistolSight.position.set(0,.118,.24);pistolMagazine.position.set(0,-.242,-.045);playerPistol.add(pistolSlide,pistolFrame,pistolBarrel,pistolGripMesh,pistolSight,pistolMagazine);playerPistol.position.set(.34,1.26,.24);playerPistol.scale.setScalar(.88);
  const pistolFlash=new T.Sprite(new T.SpriteMaterial({map:GTX,color:0xffc66b,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false,toneMapped:false,opacity:0}));pistolFlash.position.set(0,.03,.49);pistolFlash.scale.set(.34,.34,1);pistolFlash.visible=false;playerPistol.add(pistolFlash);ivo.add(playerPistol);
  const resetDriverPose=()=>{const u=ivo.userData;if(u.driveBones&&u.driveRest)Object.keys(u.driveBones).forEach(name=>u.driveBones[name].quaternion.copy(u.driveRest[name]));u.inVehicle=false};const poseDriver=car=>{const u=ivo.userData,b=u.driveBones,r=u.driveRest,sw=car&&car.g&&car.g.userData.steeringWheel;if(!b||!r||!sw)return;Object.keys(b).forEach(n=>b[n].quaternion.copy(r[n]));ivo.updateMatrixWorld(true);const aim=(bone,child,target)=>{ivo.updateMatrixWorld(true);const bp=bone.getWorldPosition(new T.Vector3()),cp=child.getWorldPosition(new T.Vector3()),from=cp.sub(bp),to=target.clone().sub(bp);if(from.lengthSq()<1e-8||to.lengthSq()<1e-8)return;from.normalize();to.normalize();const delta=new T.Quaternion().setFromUnitVectors(from,to),world=bone.getWorldQuaternion(new T.Quaternion()).premultiply(delta),parent=bone.parent.getWorldQuaternion(new T.Quaternion()).invert();bone.quaternion.copy(parent.multiply(world));ivo.updateMatrixWorld(true)};const armTo=(side,armName,foreName,handName)=>{const arm=b[armName],fore=b[foreName],hand=b[handName];if(!arm||!fore||!hand)return;const start=arm.getWorldPosition(new T.Vector3()),elbow=fore.getWorldPosition(new T.Vector3()),wrist=hand.getWorldPosition(new T.Vector3()),upper=start.distanceTo(elbow),lower=elbow.distanceTo(wrist);if(upper<.001||lower<.001)return;const target=sw.localToWorld(new T.Vector3(side*.13,.12,0)),vec=target.clone().sub(start),distance=vec.length();if(distance<.001)return;const maxReach=upper+lower-.002,minReach=Math.abs(upper-lower)+.002,d=Math.max(minReach,Math.min(maxReach,distance)),dir=vec.normalize(),reachTarget=start.clone().addScaledVector(dir,d),along=(upper*upper-lower*lower+d*d)/(2*d),h=Math.sqrt(Math.max(0,upper*upper-along*along)),origin=car.g.localToWorld(new T.Vector3(0,0,0)),hint=car.g.localToWorld(new T.Vector3(side,-.75,0)).sub(origin),bend=hint.addScaledVector(dir,-hint.dot(dir));if(bend.lengthSq()<1e-5)bend.set(0,-1,0).addScaledVector(dir,dir.y);bend.normalize();const elbowTarget=start.clone().addScaledVector(dir,along).addScaledVector(bend,h);aim(arm,fore,elbowTarget);aim(fore,hand,reachTarget);const wheelQ=sw.getWorldQuaternion(new T.Quaternion()),roll=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),side*.28),parentQ=hand.parent.getWorldQuaternion(new T.Quaternion()).invert();hand.quaternion.copy(parentQ.multiply(wheelQ.multiply(roll)));ivo.updateMatrixWorld(true)};armTo(1,'LeftArm','LeftForeArm','LeftHand');armTo(-1,'RightArm','RightForeArm','RightHand')};
  /* GitHub текстури: небе, къщи, постройки, коли */
  {const L=new T.TextureLoader(),RAW='https://raw.githubusercontent.com/mrdoob/three.js/r128/examples/textures/';L.setCrossOrigin('anonymous');
   const gray=(img,sz,f)=>{const k=document.createElement('canvas');k.width=k.height=sz;const c=k.getContext('2d');c.filter=f||'grayscale(1) brightness(1.5) contrast(1.1)';c.drawImage(img,0,0,sz,sz);return k};
   const rp=(t,a,b)=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(a,b);t.anisotropy=4;t.needsUpdate=true;return t};
   L.load(RAW+'brick_diffuse.jpg',x=>{try{const br=x.image,wc=['#e8dfc8','#d9c9a8','#c9d3c0','#d8cfc0','#e3d2c0'];
     walls.forEach((m,i)=>{const k=document.createElement('canvas');k.width=256;k.height=192;const c=k.getContext('2d');c.fillStyle=wallDefs[i][0];c.fillRect(0,0,256,192);
      c.globalCompositeOperation='multiply';c.globalAlpha=.6;c.filter='grayscale(1) brightness(1.7) contrast(1.1)';c.drawImage(br,0,0,256,192);c.filter='none';c.globalAlpha=1;c.globalCompositeOperation='source-over';
      c.fillStyle='#2a3a4a';[].forEach(a=>{c.fillRect(a,52,44,56);c.strokeStyle='#f4f4ee';c.lineWidth=4;c.strokeRect(a,52,44,56);c.beginPath();c.moveTo(a+22,52);c.lineTo(a+22,108);c.moveTo(a,80);c.lineTo(a+44,80);c.stroke()});
      
      const g=c.createLinearGradient(0,120,0,192);g.addColorStop(0,'rgba(60,45,30,0)');g.addColorStop(1,'rgba(60,45,30,.14)');c.fillStyle=g;c.fillRect(0,120,256,72);
      m.map=new T.CanvasTexture(k);m.map.wrapS=m.map.wrapT=T.RepeatWrapping;m.map.anisotropy=4;m.needsUpdate=true});
     const st=rp(new T.CanvasTexture(gray(br,256)),2,2);TXM.stone.forEach(m=>{m.map=st;m.needsUpdate=true})}catch(e){}},undefined,()=>{});
   L.load(RAW+'hardwood2_diffuse.jpg',x=>{try{const rt2=rp(new T.CanvasTexture(gray(x.image,256,'grayscale(1) brightness(2) contrast(1.25)')),3,3);
     roofs.forEach(m=>{m.map=rt2;m.needsUpdate=true});const wt2=rp(new T.CanvasTexture(x.image),1,1);TXM.wood.forEach(m=>{m.map=wt2;m.needsUpdate=true})}catch(e){}},undefined,()=>{});
   
   try{new T.CubeTextureLoader().setCrossOrigin('anonymous').setPath(RAW+'cube/skyboxsun25degtest/').load(['px.jpg','nx.jpg','py.jpg','ny.jpg','pz.jpg','nz.jpg'],cube=>{try{
     if(FX.sky)return;sc.background=cube;skyM.visible=false;sunS.material.opacity=.45;
     V.forEach(v=>{if(v.npc||v.P.boat)return;v.g.traverse(o=>{if(o.material&&o.material.isMeshStandardMaterial){o.material.envMap=cube;o.material.envMapIntensity=.8;o.material.needsUpdate=true}})})}catch(e){}},undefined,()=>{})}catch(e){}}

  
  /* реалистични шейдъри от three.js r128 (Sky, PMREM, Bloom, SMAA, ACES грейд) */
  const FX={sky:null,comp:null,gr:null,w:0,h:0};
  {const BASE='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/',LJ=(u,i,cb)=>{if(i>=u.length){cb();return}const e=document.createElement('script');e.src=BASE+u[i];e.onload=()=>LJ(u,i+1,cb);e.onerror=()=>console.warn('FX load failed',u[i]);document.head.appendChild(e)};
   const SKYP=(U)=>{U.turbidity.value=8;U.rayleigh.value=2.2;U.mieCoefficient.value=.008;U.mieDirectionalG.value=.85;U.sunPosition.value.copy(sunD).multiplyScalar(1e5)};
   LJ(['objects/Sky.js'],0,()=>{try{
     if(sc.background&&sc.background.isCubeTexture){sc.background.dispose();sc.background=new T.Color(0x9cc4e8)}sunD.set(.6,.64,.48).normalize();dl.position.copy(sunD).multiplyScalar(120);dl.color.set(0xffe9c8);dl.intensity=1.45;
     const sk=new T.Sky();sk.scale.setScalar(1000);sk.frustumCulled=false;SKYP(sk.material.uniforms);sc.add(sk);FX.sky=sk;skyM.visible=false;sunS.visible=false;
     try{const pm=new T.PMREMGenerator(R),es=new T.Scene(),s2=new T.Sky();s2.scale.setScalar(1000);SKYP(s2.material.uniforms);es.add(s2);sc.environment=pm.fromScene(es).texture;pm.dispose();
      V.forEach(v=>{if(v.npc)return;v.g.traverse(o=>{if(o.material&&o.material.isMeshStandardMaterial){o.material.envMap=null;o.material.envMapIntensity=1;o.material.needsUpdate=true}})})}catch(e){console.warn('env',e)}
    }catch(e){console.warn('sky',e)}});
   const LJA=(l,cb,i)=>{i=i||0;if(i>=l.length){console.warn('postprocessing failed to load');return}const e=document.createElement('script');e.src=l[i];e.onload=cb;e.onerror=()=>LJA(l,cb,i+1);document.head.appendChild(e)};
   const initPost=()=>{if(FX.loading||FX.comp)return;FX.loading=1;LJA(['https://cdn.jsdelivr.net/npm/postprocessing@6.29.1/build/postprocessing.min.js','https://cdn.jsdelivr.net/npm/postprocessing@6.29.1/build/postprocessing.js','https://unpkg.com/postprocessing@6.29.1/build/postprocessing.min.js'],()=>{try{
     const P=window.POSTPROCESSING;if(!P)throw new Error('POSTPROCESSING global missing');
     const comp=new P.EffectComposer(R,{frameBufferType:T.HalfFloatType,multisampling:Math.min(4,(R.capabilities&&R.capabilities.maxSamples)||0)});
     comp.addPass(new P.RenderPass(sc,cam));
     /* SSAO (ключ O) - изключено по подразбиране */
     const np=new P.NormalPass(sc,cam,{resolutionScale:.5}),ao=new P.SSAOEffect(cam,np.renderTarget.texture,{blendFunction:P.BlendFunction.MULTIPLY,samples:11,rings:5,distanceScaling:true,distanceThreshold:.0008,distanceFalloff:.0004,rangeThreshold:.0006,rangeFalloff:.0003,luminanceInfluence:.6,radius:.08,bias:.03,intensity:1.4}),ap=new P.EffectPass(cam,ao);
     np.enabled=false;ap.enabled=false;comp.addPass(np);comp.addPass(ap);FX.ssao=[np,ap];
     comp.addPass(new P.EffectPass(cam,new P.BloomEffect({intensity:.55,luminanceThreshold:1.0,luminanceSmoothing:.25,mipmapBlur:true,radius:.7})));
     const nz=new P.NoiseEffect({premultiply:true});nz.blendMode.opacity.value=.07;
     comp.addPass(new P.EffectPass(cam,new P.ToneMappingEffect({mode:P.ToneMappingMode.ACES_FILMIC}),new P.HueSaturationEffect({saturation:.12}),new P.BrightnessContrastEffect({contrast:.05}),new P.VignetteEffect({offset:.3,darkness:.55}),nz));
     const cw=cv.clientWidth,ch=cv.clientHeight;if(cw&&ch)comp.setSize(cw,ch,false);
     FX.comp=comp;FX.loading=0;if(FX.want){FX.on=true;cv.style.filter='';vig.style.display='none'}
    }catch(e){console.warn('post',e);FX.comp=null;FX.loading=0}})};
   /* HDR ефектът (HDR буфер + bloom + ACES) работи само ако екранът е в HDR режим; иначе — класическо SDR рисуване */
   const setHDR=on=>{FX.want=false;FX.on=false;cv.style.filter='contrast(1.06) saturate(1.15)';vig.style.display=''};/* HDR disabled */
   FX.setHDR=setHDR;let mq=null;try{mq=matchMedia('(dynamic-range: high)')}catch(e){}
   setHDR(!!(mq&&mq.matches===true));if(mq&&mq.addEventListener)mq.addEventListener('change',()=>setHDR(mq.matches===true))}
  /* логика */
  const VSP=VRQ.reduce((b,q)=>Math.hypot(q[0]-VCX,q[1]-VCZ)<Math.hypot(b[0]-VCX,b[1]-VCZ)?q:b,VRQ[0]);let dtG=.016;const K={},PL={x:VSP[0],z:VSP[1],y:hf(VSP[0],VSP[1]),vy:0,vx:0,vz:0,a:Math.PI,ph:0,grounded:true,jumpLatch:false},CM={yaw:0,pitch:.3,idle:9,dist:4.4};let drive=null,started=0,t=0,st2=0,ee=0,saveClock=0;
  let ABG=null,ABN=-1;const ABC=24,ABM=4;
  const abBuild=()=>{ABG=new Map();ABN=AB.length;AB.forEach(o=>{const a=o.a||0,ca=Math.abs(Math.cos(a)),sa=Math.abs(Math.sin(a)),ex=ca*o.hx+sa*o.hz,ez=sa*o.hx+ca*o.hz,x0=Math.floor((o.x-ex-ABM)/ABC),x1=Math.floor((o.x+ex+ABM)/ABC),z0=Math.floor((o.z-ez-ABM)/ABC),z1=Math.floor((o.z+ez+ABM)/ABC);for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){const k=i*4096+j;let a=ABG.get(k);if(!a)ABG.set(k,a=[]);a.push(o)}})};
  const blk=(x,z,r,self)=>{if(ABN!==AB.length)abBuild();const a=r<=ABM?ABG.get(Math.floor(x/ABC)*4096+Math.floor(z/ABC)):AB;if(a)for(const o of a){const ca=Math.cos(o.a||0),sa=Math.sin(o.a||0),ox=x-o.x,oz=z-o.z,dx=Math.max(Math.abs(ox*ca-oz*sa)-o.hx,0),dz=Math.max(Math.abs(ox*sa+oz*ca)-o.hz,0);if(dx*dx+dz*dz<r*r)return 1}for(const v of V){if(v===self)continue;const dx=x-v.x,dz=z-v.z,rr=r+v.P.r;if(dx*dx+dz*dz<rr*rr)return 1}return 0};
  /* ===== РАЗБИВАНЕ НА КОЛИ: деформируема ламарина, стъкла, колела, искри, дим, слоу-мо ===== */
  const abNear=(x,z)=>{if(ABN!==AB.length)abBuild();return ABG.get(Math.floor(x/ABC)*4096+Math.floor(z/ABC))||[]};
  const CR=(()=>{
   const cl=T.MathUtils.clamp,rn=Math.random,sm=(a,c,x)=>{x=cl((x-a)/(c-a),0,1);return x*x*(3-2*x)},V3=(x,y,z)=>new T.Vector3(x,y,z),gnd=(x,z)=>Math.max(hf(x,z),-.2),isCar=v=>!!(v.g&&v.g.userData&&v.g.userData.W&&!v.P.boat),getDrive=()=>drive;
   /* геометрия: споделена основа + копие за всяка ударена кола */
   const mkBase=d=>{const P0=new Float32Array(vbin,d.pos,d.n*3).slice(),nr=new Int16Array(vbin,d.nrm,d.n*3),N0=new Float32Array(d.n*3);for(let i=0;i<N0.length;i++)N0[i]=nr[i]/32767;
    const uv=new T.BufferAttribute(new Uint16Array(vbin,d.uv,d.n*2),2,true),ix=new T.BufferAttribute(new Uint16Array(vbin,d.idx,d.ni),1),tg=new T.BufferGeometry();tg.setAttribute('position',new T.BufferAttribute(P0.slice(),3));tg.setIndex(ix);tg.computeVertexNormals();
    const hw=new Float32Array(d.n);for(let i=0;i<d.n;i++){const x=P0[i*3],y=P0[i*3+1],z=P0[i*3+2];hw[i]=sm(.45,.95,z)*sm(.8,.96,y)*(1-sm(.74,.88,Math.abs(x)))}
    return{P0,N0,N0c:tg.attributes.normal.array.slice(),uv,ix,hw,n:d.n}};
   let BB=null,BG=null;const bb=()=>BB||(BB=mkBase(VZ.body)),bg=()=>BG||(BG=mkBase(VZ.glass));
   const mkDef=bs=>{const g=new T.BufferGeometry(),pa=new T.BufferAttribute(bs.P0.slice(),3),na=new T.BufferAttribute(bs.N0.slice(),3),da=new T.BufferAttribute(new Float32Array(bs.n),1);pa.setUsage(T.DynamicDrawUsage);na.setUsage(T.DynamicDrawUsage);da.setUsage(T.DynamicDrawUsage);g.setAttribute('position',pa);g.setAttribute('normal',na);g.setAttribute('uv',bs.uv);g.setAttribute('dmg',da);g.setIndex(bs.ix);g.boundingSphere=new T.Sphere(V3(0,.8,0),3.4);return{g,bs,P:pa.array,P0:bs.P0,pa,na,dm:da.array,da,n:bs.n}};
   const patch=m=>{m.onBeforeCompile=s=>{s.vertexShader='attribute float dmg;varying float vD;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvD=dmg;');
     s.fragmentShader='varying float vD;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.07,.06),smoothstep(.05,.75,vD)*.72);').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.92,smoothstep(.05,.5,vD));').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.-.55*smoothstep(.05,.6,vD);')};m.customProgramCacheKey=()=>'cdmg'};
   const hs=(x,y,z)=>{const n=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return n-Math.floor(n)},
    vn=(x,y,z)=>{const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),fx=x-xi,fy=y-yi,fz=z-zi,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy),uz=fz*fz*(3-2*fz);let r=0;for(let i=0;i<8;i++){const a=i&1,c=i>>1&1,d=i>>2&1;r+=hs(xi+a,yi+c,zi+d)*(a?ux:1-ux)*(c?uy:1-uy)*(d?uz:1-uz)}return r};
   const crush=(D,q)=>{const{P,P0,dm,n}=D,{lx,ly,lz,ux,uz,cr,R:RR}=q,sc0=lx*ux+lz*uz;
    for(let i=0,j=0;i<n;i++,j+=3){const x=P[j],y=P[j+1],z=P[j+2],dx=x-lx,dy=y-ly,dz=z-lz,al=dx*ux+dz*uz,px=dx-al*ux,py=dy*1.3,pz=dz-al*uz,pd=Math.sqrt(px*px+py*py+pz*pz);if(pd>=RR)continue;
     const w=1-pd/RR,ww=w*w*(3-2*w),s=x*ux+z*uz,over=s-(sc0-cr);if(over<=0){dm[i]=Math.max(dm[i],ww*.28);continue}
     const x0=P0[j],y0=P0[j+1],z0=P0[j+2],nv=vn(x0*5,y0*5,z0*5),nv2=vn(x0*9+3,y0*9,z0*9),az=Math.abs(z0),cap=(y0>.68&&az<.8)?.45:az<.8?.6:1.5,dsp=Math.hypot(x-x0,y-y0,z-z0);
     const pull=Math.max(0,Math.min(over*ww*(.82+.35*nv),cap-dsp));P[j]-=ux*pull;P[j+2]-=uz*pull;
     const t=(nv2-.5)*pull*.5;P[j]+=-uz*t;P[j+2]+=ux*t;P[j+1]+=(nv-.5)*pull*.35;dm[i]=Math.max(dm[i],ww*Math.min(1,.3+over*1.4))}
    D.pa.needsUpdate=D.da.needsUpdate=true};
   const renorm=D=>{D.g.computeVertexNormals();const a=D.na.array,{N0,N0c}=D.bs;for(let i=0;i<a.length;i+=3){let x=N0[i]+a[i]-N0c[i],y=N0[i+1]+a[i+1]-N0c[i+1],z=N0[i+2]+a[i+2]-N0c[i+2];const l=Math.hypot(x,y,z)||1;a[i]=x/l;a[i+1]=y/l;a[i+2]=z/l}D.na.needsUpdate=true};
   const buckle=(D,ang)=>{const{P,n}=D,hw=D.bs.hw;for(let i=0,j=0;i<n;i++,j+=3){const w=hw[i];if(w<.01)continue;const c=Math.cos(ang*w),s=Math.sin(ang*w),dy=P[j+1]-.9,dz=P[j+2]-.55;P[j+1]=.9+dy*c+dz*s;P[j+2]=.55-dy*s+dz*c}D.pa.needsUpdate=true};
   const scuff=(D,lx,lz,r)=>{const{P,dm,n}=D;for(let i=0,j=0;i<n;i++,j+=3){const d=Math.hypot(P[j]-lx,P[j+2]-lz);if(d<r)dm[i]=Math.max(dm[i],(1-d/r)*.5)}D.da.needsUpdate=true};
   /* частици */
   const mkPS=(N,add)=>{const p=new Float32Array(N*3),v=new Float32Array(N*3),l=new Float32Array(N),m=new Float32Array(N),s0=new Float32Array(N),s=new Float32Array(N),a=new Float32Array(N),c=new Float32Array(N*3),gr=new Float32Array(N),dr=new Float32Array(N),gv=new Float32Array(N),ba=new Float32Array(N),gy=new Float32Array(N),g=new T.BufferGeometry();let k=0,dirty=true;
    g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('sz',new T.BufferAttribute(s,1));g.setAttribute('al',new T.BufferAttribute(a,1));g.setAttribute('col',new T.BufferAttribute(c,3));
    const pt=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,uniforms:{H:{value:600}},vertexShader:'attribute float sz;attribute float al;attribute vec3 col;varying float v;varying vec3 c;uniform float H;void main(){v=al;c=col;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=max(1.,sz*H/-mv.z);gl_Position=projectionMatrix*mv;}',fragmentShader:'varying float v;varying vec3 c;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(c,smoothstep(.5,.05,d)*v);}'}));pt.frustumCulled=false;sc.add(pt);
    return{pt,emit(x,y,z,vx,vy,vz,sz,life,r,gg,bb2,al,grow,drag,grav){dirty=true;const i=k++%N;p.set([x,y,z],i*3);v.set([vx,vy,vz],i*3);l[i]=m[i]=life;s0[i]=sz;c.set([r,gg,bb2],i*3);ba[i]=al;gr[i]=grow;dr[i]=drag;gv[i]=grav;gy[i]=grav>3?gnd(x,z):-99},
     up(dt){if(!dirty)return;let any=false;for(let i=0;i<N;i++){if(l[i]<=0){a[i]=0;s[i]=0;continue}any=true;l[i]-=dt;const q=l[i]/m[i],j=i*3,d=Math.max(0,1-dr[i]*dt);v[j]*=d;v[j+1]=v[j+1]*d-gv[i]*dt;v[j+2]*=d;p[j]+=v[j]*dt;p[j+1]+=v[j+1]*dt;p[j+2]+=v[j+2]*dt;if(gy[i]>-90&&p[j+1]<gy[i]+.03){p[j+1]=gy[i]+.03;v[j+1]*=-.35}a[i]=ba[i]*Math.min(1,q*2)*Math.min(1,(1-q)*8);s[i]=s0[i]*(1+(1-q)*gr[i])}dirty=any;g.attributes.position.needsUpdate=g.attributes.sz.needsUpdate=g.attributes.al.needsUpdate=g.attributes.col.needsUpdate=true}}};
   const SP=mkPS(600,1),SK2=mkPS(800,0);
   const sparks=(x,y,z,dx,dz,n,sp)=>{for(let i=0;i<n;i++){const a=rn()*6.28,r=rn()*sp*.5;SP.emit(x,y,z,dx*sp*(.3+rn()*.8)+Math.cos(a)*r,rn()*sp*.45+1.5,dz*sp*(.3+rn()*.8)+Math.sin(a)*r,.07+rn()*.07,.3+rn()*.7,1,.55+rn()*.35,.15+rn()*.2,1,-.5,.3,9.8)}};
   const puff=(x,y,z,n,r,gg,bb2,sz,up)=>{for(let i=0;i<n;i++)SK2.emit(x+(rn()-.5)*.6,y,z+(rn()-.5)*.6,(rn()-.5)*3,up*(.6+rn()*.8),(rn()-.5)*3,sz*(.6+rn()*.8),1.2+rn()*1.8,r,gg,bb2,.4,3.5,1.2,-.2)};
   /* отломки */
   const ND=320,DMs=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.45,metalness:.5}),ND),DB=[],dmy=new T.Object3D();DMs.castShadow=true;DMs.frustumCulled=false;sc.add(DMs);let dI=0;
   for(let i=0;i<ND;i++){DB.push({i,l:0,p:V3(0,-9,0),v:V3(0,0,0),r:new T.Euler(),rv:V3(0,0,0),s:V3(0,0,0)});DMs.setColorAt(i,new T.Color(0))}
   const deb=(x,y,z,vx,vy,vz,sx,sy,sz,col)=>{dAny=true;const d=DB[dI++%ND];d.l=24;d.p.set(x,y,z);d.v.set(vx,vy,vz);d.r.set(rn()*6,rn()*6,rn()*6);d.rv.set((rn()-.5)*22,(rn()-.5)*22,(rn()-.5)*22);d.s.set(sx,sy,sz);DMs.setColorAt(d.i,new T.Color(col));DMs.instanceColor.needsUpdate=true};
   let dAny=true;const dbUp=dt=>{if(!dAny)return;let any=false;for(const d of DB){if(d.l<=0){dmy.scale.set(0,0,0)}else{any=true;d.l-=dt;if(d.v.lengthSq()>.04){d.v.y-=9.8*dt;d.p.addScaledVector(d.v,dt);d.r.x+=d.rv.x*dt;d.r.y+=d.rv.y*dt;d.r.z+=d.rv.z*dt;const gy=gnd(d.p.x,d.p.z)+Math.max(d.s.x,d.s.y,d.s.z)*.4;if(d.p.y<gy){d.p.y=gy;d.v.y*=-.35;d.v.x*=.7;d.v.z*=.7;d.rv.multiplyScalar(.6)}}
     dmy.position.copy(d.p);dmy.rotation.copy(d.r);dmy.scale.copy(d.s).multiplyScalar(Math.min(1,d.l*2))}dmy.updateMatrix();DMs.setMatrixAt(d.i,dmy.matrix)}dAny=any;DMs.instanceMatrix.needsUpdate=true};
   /* звуци (глобалните tone/noise на ivOS) */
   /* Pixabay SFX: crash and glass, Pixabay Content License */const pixAudio={crash:{url:MTA_DATA.audio0,buffer:null,loading:null,playing:false,last:-1e9},glass:{url:MTA_DATA.audio1,buffer:null,loading:null,playing:false,last:-1e9}};const pixImpactSfx=(kind,intensity=8)=>{if(SND.m||!SND.v)return;const c=au(),q=pixAudio[kind],now=c.currentTime;if(!q||q.playing||now-q.last<.25)return;q.last=now;const play=b=>{if(SND.m||!SND.v||q.playing)return;const src=c.createBufferSource(),g=c.createGain();src.buffer=b;src.playbackRate.value=kind==='crash' ? .94+rn()*.12 : .90+rn()*.16;g.gain.value=Math.min(.82,kind==='crash' ? .34+Math.min(intensity,16)*.027 : .52);src.connect(g);g.connect(MG);q.playing=true;src.onended=()=>q.playing=false;if(kind==='crash')src.start(0,4,1);else src.start()};if(q.buffer){play(q.buffer);return}if(!q.loading){q.loading=fetch(q.url).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>c.decodeAudioData(b)).then(b=>{q.buffer=b;play(b)}).catch(()=>{q.loading=null})}};/* Pixabay car engine loop; Pixabay Content License */const PIX_ENGINE_URL=MTA_DATA.audio2;let pixEngineBuffer=null,pixEngineLoading=null,pixEngineSource=null,pixEngineGain=null,pixEngineWanted=false,pixEngineSpeed=0,pixEngineFailed=false,skidSource=null,skidGain=null,skidBuffer=null,skidLoading=null,skidWanted=0,skidSpeed=0,skidFailed=false;const stopPixCarEngine=()=>{pixEngineWanted=false;if(!pixEngineSource||!AC)return;const src=pixEngineSource,g=pixEngineGain,c=AC;pixEngineSource=null;pixEngineGain=null;try{g.gain.cancelScheduledValues(c.currentTime);g.gain.setTargetAtTime(.0001,c.currentTime,.06);src.stop(c.currentTime+.24)}catch(e){}};const makeEngineLoop=b=>{const c=au(),n=b.length,k=Math.max(1,Math.min(Math.floor(b.sampleRate*.1),Math.floor(b.length*.1)));const o=c.createBuffer(b.numberOfChannels,n-k,b.sampleRate);for(let ch=0;ch<b.numberOfChannels;ch++){const src=b.getChannelData(ch),dst=o.getChannelData(ch),keep=n-2*k;dst.set(src.subarray(k,n-k));for(let i=0;i<k;i++){const p=(i+1)/k,a=Math.cos(p*Math.PI/2),z=Math.sin(p*Math.PI/2);dst[keep+i]=src[n-k+i]*a+src[i]*z}}return o};const pixCarEngine=speed=>{if(SND.m||!SND.v){stopPixCarEngine();return}pixEngineWanted=true;pixEngineSpeed=Math.max(0,speed||0);if(pixEngineFailed){sfx('engine',pixEngineSpeed);return}const c=au();const start=b=>{if(!pixEngineWanted||SND.m||!SND.v)return;if(!pixEngineSource){const src=c.createBufferSource(),g=c.createGain();src.buffer=b;src.loop=true;g.gain.setValueAtTime(.0001,c.currentTime);src.connect(g);g.connect(MG);pixEngineSource=src;pixEngineGain=g;src.start();g.gain.setTargetAtTime(.24,c.currentTime,.14)}const x=Math.min(1,pixEngineSpeed/12);pixEngineSource.playbackRate.setTargetAtTime(.85+x*.55,c.currentTime,.12);pixEngineGain.gain.setTargetAtTime(.24+x*.42,c.currentTime,.14)};if(pixEngineBuffer){start(pixEngineBuffer);return}if(!pixEngineLoading){pixEngineLoading=fetch(PIX_ENGINE_URL).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>c.decodeAudioData(b)).then(b=>{pixEngineBuffer=makeEngineLoop(b);start(pixEngineBuffer)}).catch(()=>{pixEngineLoading=null;pixEngineFailed=true;if(pixEngineWanted)sfx('engine',pixEngineSpeed)})}};const PIX_SKID_URL=MTA_DATA.audio3;
const prepareTireLoop=b=>{const o=makeEngineLoop(b);let peak=0;for(let ch=0;ch<o.numberOfChannels;ch++){const d=o.getChannelData(ch);for(let i=0;i<d.length;i++)peak=Math.max(peak,Math.abs(d[i]))}const g=peak?Math.min(2.5,.78/peak):1;for(let ch=0;ch<o.numberOfChannels;ch++){const d=o.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]*=g}return o};
const stopTireSqueal=()=>{skidWanted=0;skidSpeed=0;if(!skidSource||!AC)return;const src=skidSource,g=skidGain,c=AC;skidSource=null;skidGain=null;try{g.gain.cancelScheduledValues(c.currentTime);g.gain.setTargetAtTime(.0001,c.currentTime,.07);src.stop(c.currentTime+.25)}catch(e){}};
const startTireSqueal=()=>{if(!skidBuffer||skidSource||skidWanted<=.012||SND.m||!SND.v)return;const c=au(),src=c.createBufferSource(),g=c.createGain();src.buffer=skidBuffer;src.loop=true;g.gain.setValueAtTime(.0001,c.currentTime);src.connect(g);g.connect(MG);skidSource=src;skidGain=g;src.start()};
const pixTireSqueal=(amount,speed=0)=>{const was=skidWanted,x=(!SND.m&&SND.v)?Math.max(0,Math.min(1,amount||0)):0;skidWanted=x;skidSpeed=Math.abs(speed||0);if(x<=.012){if(skidGain&&AC&&was>.012)skidGain.gain.setTargetAtTime(.0001,AC.currentTime,.08);return}if(skidFailed)return;if(!skidBuffer){if(!skidLoading){const c=au();skidLoading=fetch(PIX_SKID_URL).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>c.decodeAudioData(b)).then(b=>{skidBuffer=prepareTireLoop(b);skidLoading=null;if(skidWanted>.012){startTireSqueal();pixTireSqueal(skidWanted,skidSpeed)}}).catch(()=>{skidLoading=null;skidFailed=true})}return}startTireSqueal();if(!skidSource||!skidGain)return;const c=au(),sp=Math.min(35,Math.abs(speed||0)),rate=.9+Math.min(.13,sp/200)+x*.08;skidSource.playbackRate.setTargetAtTime(rate,c.currentTime,.12);skidGain.gain.setTargetAtTime(.32*x,c.currentTime,.09)};const crunch=v=>{if(v>5.5)pixImpactSfx('crash',v);const k=Math.min(1,v/16);noise(.35+.7*k,{f:1400+k*1500,f2:90,v:.25+.45*k,a:.003});noise(.3,{type:'bandpass',f:2600,f2:500,q:3,v:.22*k+.05});tone(60,.7,'sine',{f2:24,v:.25+.45*k});for(let i=0;i<4+k*10;i++)tone(200+rn()*1100,.07+rn()*.12,'square',{t:rn()*.45,f2:80+rn()*300,v:.04+.06*k,lp:2400})};
   const glassSnd=()=>{pixImpactSfx('glass');noise(.5,{type:'highpass',f:4000,f2:9000,v:.22,a:.002});for(let i=0;i<18;i++)tone(2500+rn()*5000,.04+rn()*.05,'sine',{t:rn()*.7,v:.03+rn()*.03})};
   /* състояние на колата */
   const initCar=v=>{if(v.t)return;Object.assign(v,{t:'car',vx:0,vz:0,w:0,hw:.9,hl:2.08,rad:3.4,im:1/1100,ii:1/1824,E:{zp:2.05,zn:2.05,xp:.88,xn:.88},pend:[],free:0,crush:0,cf:0,dmg:0,pw:1,pull:0,psg:rn()<.5?-1:1,gb:0,scT:0,skT:0,pp:0,ppv:0,pr:0,prv:0,loose:0,t0:0})};
   let CL=null;const cars=()=>{if(!CL){CL=V.filter(isCar);CL.forEach(initCar)}return CL};
   const ensure=v=>{if(v.cd)return v.cd;const U=v.g.userData,bd=mkDef(bb()),gl=mkDef(bg()),mt=VM.body[U.vi%VM.body.length].clone();patch(mt);U.body.geometry=bd.g;U.body.material=mt;U.gls.geometry=gl.g;v.dmg=Math.max(v.dmg,.001);return v.cd={bd,gl}};
   let shake=0;
   const detach=(c,w,vx,vz)=>{if(!w.on)return;w.on=0;w.pv.visible=false;const m=new T.Mesh(VG.wheel,VM.wheel),sa=Math.sin(c.a),ca=Math.cos(c.a);m.castShadow=true;m.rotation.order='YXZ';m.position.set(c.x+w.x*ca+w.z*sa,(c.sy||0)+w.y,c.z-w.x*sa+w.z*ca);sc.add(m);FW.push({m,vx:c.vx*.9+vx,vy:3+rn()*4,vz:c.vz*.9+vz,sp:0});c.pw=Math.max(.25,c.pw*.85);c.g.userData.W.forEach(q=>{if(q.front&&q.on)q.toe+=(rn()-.5)*.3})};
   const FW=[],wUp=dt=>{for(let i=FW.length-1;i>=0;i--){const f=FW[i];f.vy-=9.8*dt;const p=f.m.position;p.x+=f.vx*dt;p.y+=f.vy*dt;p.z+=f.vz*dt;const gy=gnd(p.x,p.z)+VZ.wr;if(p.y<gy){p.y=gy;f.vy=Math.abs(f.vy)>1.5?-f.vy*.45:0;f.vx*=.985;f.vz*=.985}const sp=Math.hypot(f.vx,f.vz);if(sp>.15){f.sp+=sp/VZ.wr*dt;f.m.rotation.y=Math.atan2(f.vx,f.vz);f.m.rotation.x=f.sp;if(p.y<=gy+.01){f.vx*=1-.35*dt;f.vz*=1-.35*dt}}}};
   const breakGlass=c=>{if(c.gb)return;c.gb=1;c.g.userData.gls.visible=false;glassSnd();const sa=Math.sin(c.a),ca=Math.cos(c.a);for(let i=0;i<80;i++){const lx=(rn()-.5)*1.3,ly=.8+rn()*.55,lz=-1.2+rn()*2.9,wx=c.x+lx*ca+lz*sa,wz=c.z-lx*sa+lz*ca;deb(wx,(c.sy||0)+ly,wz,c.vx*.6+(rn()-.5)*6,rn()*4+1,c.vz*.6+(rn()-.5)*6,.04+rn()*.12,.012,.04+rn()*.1,rn()<.5?0xcfe8f2:0x9ab8c4)}};
   /* удар (ефекти + заявка за смачкване) */
   const hit=(A,B,px,pz,nx,nz,vnr,vt)=>{const dr=getDrive();for(const X of[A,B]){if(X.t!=='car')continue;const O=X===A?B:A,s=X===A?1:-1,ox=nx*s,oz=nz*s,sa=Math.sin(X.a),ca=Math.cos(X.a),ux=ox*ca-oz*sa,uz=ox*sa+oz*ca,ul=Math.hypot(ux,uz)||1,lx=(px-X.x)*ca-(pz-X.z)*sa,lz=(px-X.x)*sa+(pz-X.z)*ca,gy=gnd(px,pz),U=X.g.userData;
     if(vnr>2.2){const mf=O.im?.7:1,cr=Math.min(1.45,.016*Math.pow(vnr,1.5)*mf);
      if(cr>.03){ensure(X);X.pend.push({ux:ux/ul,uz:uz/ul,ox,oz,lx,ly:.62,lz,cr,done:0,t:0,R:Math.min(1.7,.5+Math.min(Math.max(O.hw,O.hl),1.2)*.9+vnr*.02)});X.free=1.1;
       sparks(px,gy+.5,pz,ox*-.2+(rn()-.5)*.6,oz*-.2+(rn()-.5)*.6,Math.min(60,vnr*5|0),Math.min(12,vnr*.8));puff(px,gy+.5,pz,Math.min(12,vnr*.9|0),.5,.46,.4,1.3,1.2);
       for(let i=0;i<Math.min(22,vnr*1.2|0);i++){const m=rn();deb(px,gy+.4+rn()*.5,pz,(rn()-.5)*5+X.vx*.3-ox*3,rn()*5+1,(rn()-.5)*5+X.vz*.3-oz*3,.04+rn()*.2,.03+rn()*.12,.04+rn()*.2,m<.55?(COL[U.vi]||'#888'):m<.8?0x1c1c1c:0x8a8f94)}
       crunch(vnr);X.ppv+=uz*vnr*.012;X.prv+=-ux*vnr*.01;
       for(const w of U.W)if(w.on&&vnr>10&&Math.hypot(lx-w.x,lz-w.z)<.95)detach(X,w,-ox*(2+rn()*3),-oz*(2+rn()*3));
       if(vnr>6.5||vnr>4&&rn()<.45)breakGlass(X);
       if(X===dr){shake=Math.max(shake,Math.min(1,vnr/14))}
       if(uz>.7&&vnr>6)U.W.forEach(q=>{if(q.front)q.cam=(q.cam||0)+(rn()-.5)*.25})}}
     else if(vt>3&&vnr>.2&&X.scT<=0){X.scT=.06;sparks(px,gy+.35,pz,0,0,5,5);noise(.12,{type:'bandpass',f:2600+rn()*1500,q:5,v:.07});if(X.skT<=0&&X.cd){X.skT=.12;scuff(X.cd.bd,lx,lz,.55)}}}};
   /* SAT OBB–OBB сблъсък с импулси */
   const obb=o=>{const fx=Math.sin(o.a),fz=Math.cos(o.a),rx=fz,rz=-fx;let ox=0,oz=0,hw=o.hw,hl=o.hl;if(o.E){oz=(o.E.zp-o.E.zn)/2;ox=(o.E.xp-o.E.xn)/2;hl=(o.E.zp+o.E.zn)/2;hw=(o.E.xp+o.E.xn)/2}return{cx:o.x+fx*oz+rx*ox,cz:o.z+fz*oz+rz*ox,fx,fz,rx,rz,hw,hl}},
    cor=O=>[[1,1],[1,-1],[-1,1],[-1,-1]].map(([a,c])=>[O.cx+O.rx*O.hw*a+O.fx*O.hl*c,O.cz+O.rz*O.hw*a+O.fz*O.hl*c]),
    ins=(O,p)=>{const dx=p[0]-O.cx,dz=p[1]-O.cz;return Math.abs(dx*O.rx+dz*O.rz)<=O.hw+.06&&Math.abs(dx*O.fx+dz*O.fz)<=O.hl+.06};
   const resolve=(A,B)=>{const OA=obb(A),OB=obb(B),dx=OB.cx-OA.cx,dz=OB.cz-OA.cz;let best=1e9,nx=0,nz=0;
    for(const[ax,az]of[[OA.fx,OA.fz],[OA.rx,OA.rz],[OB.fx,OB.fz],[OB.rx,OB.rz]]){const pa=OA.hw*Math.abs(OA.rx*ax+OA.rz*az)+OA.hl*Math.abs(OA.fx*ax+OA.fz*az),pb=OB.hw*Math.abs(OB.rx*ax+OB.rz*az)+OB.hl*Math.abs(OB.fx*ax+OB.fz*az),d=dx*ax+dz*az,ov=pa+pb-Math.abs(d);if(ov<=0)return null;if(ov<best){best=ov;nx=d<0?-ax:ax;nz=d<0?-az:az}}
    const pts=[...cor(OA).filter(p=>ins(OB,p)),...cor(OB).filter(p=>ins(OA,p))];let px,pz;if(pts.length){px=pts.reduce((s,p)=>s+p[0],0)/pts.length;pz=pts.reduce((s,p)=>s+p[1],0)/pts.length}else{px=(OA.cx+OB.cx)/2;pz=(OA.cz+OB.cz)/2}
    const ima=A.im,imb=B.im,iia=A.ii,iib=B.ii,tot=ima+imb;if(tot<=0)return null;const cr=Math.max(best-.005,0)*.8/tot;A.x-=nx*cr*ima;A.z-=nz*cr*ima;B.x+=nx*cr*imb;B.z+=nz*cr*imb;
    const rax=px-A.x,raz=pz-A.z,rbx=px-B.x,rbz=pz-B.z,rvx=B.vx-B.w*rbz-(A.vx-A.w*raz),rvz=B.vz+B.w*rbx-(A.vz+A.w*rax),vn2=rvx*nx+rvz*nz,tx=-nz,tz=nx,vt=rvx*tx+rvz*tz,approachA=A.vx*nx+A.vz*nz;
    if(vn2<0){const ca=rax*nz-raz*nx,cb=rbx*nz-rbz*nx,j=-(1.12)*vn2/(ima+imb+ca*ca*iia+cb*cb*iib);A.vx-=nx*j*ima;A.vz-=nz*j*ima;A.w-=ca*j*iia;B.vx+=nx*j*imb;B.vz+=nz*j*imb;B.w+=cb*j*iib;
     const ta=rax*tz-raz*tx,tb=rbx*tz-rbz*tx,jt=cl(-vt/(ima+imb+ta*ta*iia+tb*tb*iib),-.45*j,.45*j);A.vx-=tx*jt*ima;A.vz-=tz*jt*ima;A.w-=ta*jt*iia;B.vx+=tx*jt*imb;B.vz+=tz*jt*imb;B.w+=tb*jt*iib;
     const dr=getDrive();if(A.t==='car'&&A!==dr){A.loose=1;A.coast=0}if(B.t==='car'&&B!==dr){B.loose=1;B.coast=0}hit(A,B,px,pz,nx,nz,-vn2,Math.abs(vt))}
    else hit(A,B,px,pz,nx,nz,0,Math.abs(vt));
    return{other:B,closing:Math.max(0,-vn2),normalX:nx,normalZ:nz,pointX:px,pointZ:pz,aNormalSpeed:approachA};};
   /* Return only a confirmed SAT contact for the player vehicle. The previous
      implementation estimated impact from the velocity delta after every frame;
      because it omitted lateral velocity, normal cornering/drifting looked like
      a crash and continuously drained player health. */
   const isDriverImpactTarget=(M,dr,c,includeDrive)=>M===dr?true:!!(includeDrive&&M.police&&c===dr);
   const collide=(M,includeDrive=false)=>{const dr=getDrive();let relevantImpact=null;
    const recordImpact=(impact,other)=>{if(!impact||!isDriverImpactTarget(M,dr,other,includeDrive))return;if(impact.closing>(relevantImpact?relevantImpact.closing:0))relevantImpact=Object.assign({},impact,{other,driverInitiated:M===dr?impact.aNormalSpeed>1.2:!!impact.driverInitiated})};
    for(const o of abNear(M.x,M.z)){const p=o.px||(o.px={t:'s',source:o,fence:!!o.fence,x:o.x,z:o.z,a:o.a||0,hw:o.hx,hl:o.hz,im:0,ii:0,vx:0,vz:0,w:0,rad:Math.hypot(o.hx,o.hz)+.6}),dx=M.x-p.x,dz=M.z-p.z,rr=M.rad+p.rad;if(dx*dx+dz*dz<rr*rr){const impact=resolve(M,p);recordImpact(impact,p)}}
    for(const c of cars()){if(c===M||(!includeDrive&&M!==dr&&c===dr))continue;const dx=M.x-c.x,dz=M.z-c.z,rr=M.rad+c.rad;if(dx*dx+dz*dz<rr*rr){const impact=resolve(M,c);recordImpact(impact,c)}}
    return relevantImpact};
   /* кола, която се плъзга след удар */
   const slide=(v,dt)=>{const sa=Math.sin(v.a),ca=Math.cos(v.a);let vf=v.vx*sa+v.vz*ca,vl=v.vx*ca-v.vz*sa;const dec=(v.coast?3+Math.abs(vf)*.12:7)*dt;vf=Math.abs(vf)<=dec?0:vf-Math.sign(vf)*dec;vl*=Math.exp(-(v.free>0?1.5:6)*dt);v.free=Math.max(0,v.free-dt);v.vx=vf*sa+vl*ca;v.vz=vf*ca+-vl*sa;v.w*=Math.exp(-(v.free>0?.6:3)*dt);
    const nx=v.x+v.vx*dt,nz=v.z+v.vz*dt;if(hf(nx,nz)>=.15){v.x=nx;v.z=nz}else v.vx=v.vz=0;v.a-=v.w*dt;v.v=Math.hypot(v.vx,v.vz);if(v.v<.05&&Math.abs(v.w)<.02){v.vx=v.vz=v.w=0;v.v=0;v.loose=0;v.coast=0}};
   /* смачкване по кадри */
   const applyPend=(c,dt)=>{for(let k=c.pend.length-1;k>=0;k--){const p=c.pend[k];p.t+=dt;const q=Math.min(1,p.t/.11),cr=p.cr*q;if(cr-p.done>=p.cr/7||q>=1&&cr>p.done){const d=cr-p.done,Q={lx:p.lx,ly:p.ly,lz:p.lz,ux:p.ux,uz:p.uz,cr,R:p.R},cd=c.cd;crush(cd.bd,Q);crush(cd.gl,Q);renorm(cd.bd);
      if(p.uz>.6)buckle(cd.bd,d*.55);const ke=Math.abs(p.uz)>=Math.abs(p.ux)?(p.uz>0?'zp':'zn'):(p.ux>0?'xp':'xn'),fl={zp:1.15,zn:1.3,xp:.62,xn:.62}[ke],sh=Math.min(d*.92,c.E[ke]-fl);if(sh>0){c.E[ke]-=sh;c.x+=p.ox*sh;c.z+=p.oz*sh}
      c.crush+=d;if(p.uz>.5)c.cf+=d;c.dmg=Math.min(1,c.crush/2.8);c.pw=Math.max(.25,1-.75*c.dmg);c.pull=c.psg*c.dmg*.35;c.t0=0;p.done=cr}if(q>=1)c.pend.splice(k,1)}};
   const fx=(c,dt)=>{if(c.cf>.4&&c.dmg>.15){const lz=1.5-c.cf*.6,wx=c.x+Math.sin(c.a)*lz,wz=c.z+Math.cos(c.a)*lz,wy=(c.sy||gnd(c.x,c.z))+1.1;
     if(rn()<dt*30)SK2.emit(wx,wy,wz,(rn()-.5)*.8,2+rn()*1.5,(rn()-.5)*.8,.5,1.8,.9,.9,.92,.4,3,.3,-.3);
     if(c.cf>.95&&rn()<dt*22)SK2.emit(wx,wy,wz,(rn()-.5)*.8,2.5,(rn()-.5)*.8,.7,2.4,.1,.1,.1,.5,3.5,.2,-.5);
     if(c.cf>1.15&&c.t0>2&&rn()<dt*40)SP.emit(wx+(rn()-.5)*.5,wy-.2+rn()*.3,wz+(rn()-.5)*.5,(rn()-.5)*.5,1.5+rn()*1.5,(rn()-.5)*.5,.45+rn()*.3,.5+rn()*.3,1,.5+rn()*.3,.08,.8,-.6,.5,-1)}};
   /* публичен интерфейс */
   return{
    
    
    engine(speed){pixCarEngine(speed)},skid(amount,speed){pixTireSqueal(amount,speed)},stopEngine(){stopPixCarEngine();stopTireSqueal()},camFx(dt){if(shake>.001){cam.position.x+=(rn()-.5)*shake*.7;cam.position.y+=(rn()-.5)*shake*.5;cam.position.z+=(rn()-.5)*shake*.7;shake*=Math.exp(-3.5*dt)}},
    npcBlock(x,z,self){for(const v of V){if(v===self||isCar(v))continue;const dx=x-v.x,dz=z-v.z,rr=1.2+v.P.r;if(dx*dx+dz*dz<rr*rr){if(v.k==='person'){if(v.hit)continue;const speed=Math.abs(self.v||0);if(speed<1.2)return 1;const dir=Math.sign(self.v)||1,fx=Math.sin(self.a)*dir,fz=Math.cos(self.a)*dir,side=Math.sign(dx*Math.cos(self.a)-dz*Math.sin(self.a))||1,kick=Math.min(8,Math.max(1.2,speed*.55));v.hit={t:0,vx:fx*kick+Math.cos(self.a)*side*kick*.13,vz:fz*kick-Math.sin(self.a)*side*kick*.13,roll:side*1.25,pitch:.28,yaw:Math.atan2(fx,fz),homeA:v.a};v.walk=0;v.v=0;self.pedestrianCollisionThisFrame=1;if(!v.wantedReported){self.pedestrianWantedThisFrame=1;v.wantedReported=1}self.v-=dir*Math.min(speed,.45+speed*.12);continue}return 1}}return 0},
    after(v,dt,includeDrive=false){cars();initCar(v);const sa=Math.sin(v.a),ca=Math.cos(v.a),side=Number.isFinite(v.side)?v.side:0;v.vx=sa*v.v+ca*side;v.vz=ca*v.v-sa*side;const impact=collide(v,includeDrive),fs=Math.sin(v.a),fc=Math.cos(v.a);v.v=v.vx*fs+v.vz*fc;v.side=v.vx*fc-v.vz*fs;v.a-=v.w*dt;v.w*=Math.exp(-2.5*dt);if(includeDrive&&impact&&impact.closing>.1){const dr=getDrive();if(dr&&dr!==v){const ds=Math.sin(dr.a),dc=Math.cos(dr.a);dr.v=dr.vx*ds+dr.vz*dc;dr.side=dr.vx*dc-dr.vz*ds;dr.a-=dr.w*dt;dr.w*=Math.exp(-2.5*dt)}}return impact},
    upd(dt){const H=cv.height*.85;SP.pt.material.uniforms.H.value=SK2.pt.material.uniforms.H.value=H;if(dt>0){const cs=cars();
      for(const c of cs){if(c.loose&&c!==getDrive()){slide(c,dt);collide(c)}c.scT-=dt;c.skT-=dt;c.t0+=dt;if(c.cd){applyPend(c,dt);c.ppv+=(-90*c.pp-9*c.ppv)*dt;c.pp+=c.ppv*dt;c.prv+=(-90*c.pr-9*c.prv)*dt;c.pr+=c.prv*dt;const hi=c.g.userData.hi;hi.rotation.x=cl(c.pp,-.2,.2);hi.rotation.z=cl(c.pr,-.2,.2);c.g.userData.W.forEach(w=>{if(w.on)w.pv.rotation.z=w.cam||0});fx(c,dt)}}
      wUp(dt);dbUp(dt)}SP.up(dt);SK2.up(dt)},
    repair(v){if(!v.cd)return;const{bd,gl}=v.cd,U=v.g.userData;bd.P.set(bd.P0);bd.dm.fill(0);bd.na.array.set(bd.bs.N0);gl.P.set(gl.P0);gl.dm.fill(0);gl.na.array.set(gl.bs.N0);[bd,gl].forEach(d=>{d.pa.needsUpdate=d.da.needsUpdate=d.na.needsUpdate=true});
     Object.assign(v,{E:{zp:2.05,zn:2.05,xp:.88,xn:.88},pend:[],crush:0,cf:0,dmg:0,pw:1,pull:0,gb:0,pp:0,ppv:0,pr:0,prv:0,free:0});U.gls.visible=true;U.W.forEach(w=>{w.on=1;w.pv.visible=true;w.toe=0;w.cam=0;w.pv.rotation.z=0});U.hi.rotation.set(0,0,0)}}
  })();
  /* авто-регулатор на производителността: пипа качеството само ако FPS е трайно ниско */
  const GV={hs:'',ps:'',fz:0,lv:0,n:0,tt:0,bad:0,good:0,lock:0,lastUp:0,sm:dl.shadow.mapSize.x,ms0:undefined};
  const GS=(()=>{let o={};try{o=JSON.parse(localStorage.getItem('mta_gfx')||'{}')}catch(e){}return Object.assign({preset:'auto',res:1.5,sh:3072,dist:0,fx:1,half:0,fps:0},o)})();
  const GPRE={ultra:{res:1.5,sh:3072,dist:0,fx:1,half:0},high:{res:1.5,sh:2048,dist:0,fx:1,half:0},medium:{res:1,sh:1024,dist:1,fx:0,half:1},low:{res:.75,sh:0,dist:2,fx:0,half:0},potato:{res:.5,sh:0,dist:2,fx:0,half:0},intel4400:{res:.75,sh:0,dist:2,fx:0,half:1}};
  const intel4400=(()=>{try{const gl=R.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),name=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)||'';return /Intel.*HD Graphics 4400/i.test(name)}catch(err){return false}})();
  const gsSave=()=>{try{localStorage.setItem('mta_gfx',JSON.stringify(GS))}catch(e){}};
  const fpsEl=h('div',{style:'position:absolute;right:10px;top:8px;color:#9f9;font:700 13px Consolas,monospace;text-shadow:0 1px 2px #000;pointer-events:none;display:none'});b.append(fpsEl);let fpsA=.016;
  const fpsTick=raw=>{fpsEl.style.display=GS.fps?'':'none';if(!GS.fps)return;fpsA=fpsA*.92+Math.min(raw,.25)*.08;fpsEl.textContent=Math.round(1/fpsA)+' FPS'};
  const _rr=R.render.bind(R);let fcn=0;R.render=(a,c)=>{R.shadowMap.autoUpdate=(GS.half&&GS.preset!=='auto')?((fcn++&1)===0):true;_rr(a,c)};
  const gvApply=()=>{try{let pr,shd,sm,far,fog,fx,ms;const A=GS.preset==='auto';
   if(A){const L=GV.lv;pr=[1.5,1.5,1,1,.75,.6,.5][L];shd=L<5;sm=L>=3?1024:GV.sm;far=L>=4?800:1800;fog=L>=4?720:1350;fx=L<2;ms=L<1}
   else{pr=GS.res;shd=GS.sh>0;sm=GS.sh||1024;far=[1800,1100,800][GS.dist];fog=[1350,900,720][GS.dist];fx=!!GS.fx;ms=GS.res>=1.5&&!!GS.fx}
   if(FX.comp&&('multisampling' in FX.comp)){if(GV.ms0===undefined)GV.ms0=FX.comp.multisampling;FX.comp.multisampling=ms?GV.ms0:0}
   R.setPixelRatio(Math.min(devicePixelRatio,pr));if(FX.comp)FX.comp.setSize(cv.clientWidth,cv.clientHeight,false);
   if(dl.shadow.mapSize.x!==sm){dl.shadow.mapSize.set(sm,sm);if(dl.shadow.map){dl.shadow.map.dispose();dl.shadow.map=null}}
   dl.castShadow=shd;R.shadowMap.enabled=shd;cam.far=far;cam.updateProjectionMatrix();sc.fog.far=fog;
   if(!FX.on){cv.style.filter=fx?'contrast(1.06) saturate(1.15)':'';vig.style.display=fx?'':'none'}
   console.info('[perf] graphics',GS.preset,A?GV.lv:'')}catch(e){console.warn('perf',e)}};
  const gfxUI=()=>{const old=b.querySelector('.gfxp');if(old)old.remove();
   const sel=(label,key,opts,num)=>{const s=h('select',{style:'background:#1b2030;color:#fff;border:1px solid #556;border-radius:4px;padding:4px 6px;font:13px Segoe UI',onchange:e=>{GS[key]=num?+e.target.value:e.target.value;if(key==='preset'){if(GPRE[GS.preset])Object.assign(GS,GPRE[GS.preset])}else if(key!=='fps')GS.preset='custom';gsSave();gvApply();gfxUI()}},...opts.map(([v,t])=>{const o=h('option',{value:v},t);if(String(GS[key])===String(v))o.selected=true;return o}));return h('label',{style:'display:contents'},h('span',{style:'text-align:right;opacity:.85'},label),s)};
   const p=h('div',{class:'gfxp',style:'position:absolute;inset:0;z-index:60;background:rgba(4,6,12,.9);display:flex;align-items:center;justify-content:center;color:#eee;font:14px Segoe UI',onclick:e=>e.stopPropagation(),onmousedown:e=>e.stopPropagation()},
    h('div',{style:'background:#12151f;border:1px solid #3a4258;border-radius:10px;padding:18px 22px;max-width:92%'},
     h('h3',{style:'margin:0 0 12px;font:800 18px Segoe UI'},'⚙ Graphics'),
     h('div',{style:'display:grid;grid-template-columns:auto 1fr;gap:9px 12px;align-items:center'},
      sel('Preset','preset',[['auto','Auto (recommended)'],['intel4400','Intel HD 4400 (i5-4200U)'],['ultra','Ultra (original look)'],['high','High'],['medium','Medium'],['low','Low'],['potato','Very low'],['custom','Custom']]),
      sel('Resolution','res',[[1.5,'High (1.5x)'],[1,'Normal (1x)'],[.75,'Reduced (0.75x)'],[.5,'Low (0.5x)']],1),
      sel('Shadows','sh',[[3072,'High'],[2048,'Medium'],[1024,'Low'],[0,'Off']],1),
      sel('View distance','dist',[[0,'Far'],[1,'Medium'],[2,'Near']],1),
      sel('Colour effects','fx',[[1,'On'],[0,'Off']],1),
      sel('Shadow updates','half',[[0,'Every frame'],[1,'Every 2nd frame']],1),
      sel('FPS counter','fps',[[0,'Off'],[1,'On']],1)),
     h('p',{style:'margin:10px 0 0;font-size:12px;opacity:.65;max-width:360px'},'Auto adjusts quality to performance and starts lower on Intel HD Graphics 4400. The Intel HD 4400 preset uses reduced resolution, no shadows, and near view distance. Settings are saved on this device.'),
     h('div',{style:'margin-top:12px;text-align:right'},h('button',{class:'b big',onclick:()=>p.remove()},'Close'))));b.append(p)};
  const gov=raw=>{fpsTick(raw);if(GS.preset!=='auto'||document.hidden||ov.style.display==='flex'||t<6||raw>.5){GV.n=0;GV.tt=0;return}GV.n++;GV.tt+=raw;if(GV.tt<1)return;const fps=GV.n/GV.tt;GV.n=0;GV.tt=0;
   if(fps<26){GV.bad++;GV.good=0}else if(fps>56){GV.good++;GV.bad=0}else{GV.bad=0;GV.good=0}
   if(GV.bad>=2&&GV.lv<6){GV.lv++;GV.bad=0;if(GV.lastUp&&t-GV.lastUp<10)GV.lock=1;gvApply()}
   else if(GV.good>=12&&GV.lv>0&&!GV.lock){GV.lv--;GV.good=0;GV.lastUp=t;gvApply()}};
  if(GS.preset==='auto'){if(intel4400)GV.lv=5;else if((navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4)GV.lv=4;if(window.DEVICE){if(window.DEVICE.phone)GV.lv=Math.max(GV.lv,5);else if(window.DEVICE.tablet)GV.lv=Math.max(GV.lv,3)}}gvApply();
    /* ===== мини карта + цифров километраж ===== */
  const ODO={tot:0,trip:0,sv:0,add(m){this.tot+=m;this.trip+=m;this.sv+=m;if(this.sv>300){this.sv=0;this.save()}},save(){try{localStorage.setItem('ivos_odo',JSON.stringify({t:this.tot}))}catch(e){}}};
  try{const o=JSON.parse(localStorage.getItem('ivos_odo'));if(o&&o.t>0)ODO.tot=+o.t}catch(e){}
  const mpDPR=Math.min(devicePixelRatio||1,2),mpDPRm=(window.DEVICE&&window.DEVICE.touchUI)?Math.min(mpDPR,1.3):mpDPR;
  const mpC=h('canvas',{class:'mtaMap',style:'position:absolute;left:22px;bottom:44px;width:300px;height:170px;border-radius:17px;border:1.5px solid rgba(255,255,255,.5);box-shadow:0 4px 18px rgba(0,0,0,.38);pointer-events:none;display:none'}),
   dsC=h('canvas',{class:'mtaSpeed',style:'position:absolute;right:14px;bottom:14px;width:318px;height:112px;pointer-events:none;display:none'}),
   cpC=h('canvas',{class:'mtaCompass',style:'position:absolute;left:50%;top:10px;transform:translateX(-50%);width:560px;height:46px;pointer-events:none;display:none'});
  mpC.width=Math.round(300*mpDPRm);mpC.height=Math.round(170*mpDPRm);dsC.width=Math.round(318*mpDPR);dsC.height=Math.round(112*mpDPR);let todG=null;cpC.width=Math.round(560*mpDPR);cpC.height=Math.round(46*mpDPR);b.append(mpC,dsC,cpC,todG=h('div',{style:'position:absolute;inset:0;z-index:2;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 55%,rgba(10,20,40,.4) 100%),linear-gradient(rgba(255,170,90,.08),rgba(40,90,160,.07))'}));
  const mpX=mpC.getContext('2d'),dsX=dsC.getContext('2d');let mpShow=false,dsShow=false,mmT=1,dpT=1,mpBig=false,mpSz=300;
  const mpSEG={0:'abcdef',1:'bc',2:'abdeg',3:'abcdg',4:'bcfg',5:'acdfg',6:'acdefg',7:'abc',8:'abcdefg',9:'abcdfg','-':'g'};
  const seg7=(c,d,x,y,w,hh,on,off)=>{const t=Math.max(2,hh*.13),m=hh/2,S={a:[x+t,y,w-2*t,t],b:[x+w-t,y+t,t,m-t*1.4],c:[x+w-t,y+m+t*.4,t,m-t*1.4],d:[x+t,y+hh-t,w-2*t,t],e:[x,y+m+t*.4,t,m-t*1.4],f:[x,y+t,t,m-t*1.4],g:[x+t,y+m-t/2,w-2*t,t]},a=mpSEG[d]||'';for(const k in S){c.fillStyle=a.includes(k)?on:off;const r=S[k];c.fillRect(r[0],r[1],r[2],r[3])}};
  const digits=(c,str,x,y,w,hh,gap,on,off)=>{for(const ch of str){if(ch==='.'){c.fillStyle=on;c.fillRect(x-gap*.2,y+hh-hh*.13,hh*.13,hh*.13);x+=gap*.7;continue}seg7(c,ch,x,y,w,hh,on,off);x+=w+gap}return x};
  const drawDash=()=>{const c=dsX;c.setTransform(mpDPR,0,0,mpDPR,0,0);c.clearRect(0,0,318,112);
   c.fillStyle='rgba(8,12,10,.82)';c.beginPath();c.roundRect?c.roundRect(0,0,318,112,12):c.rect(0,0,318,112);c.fill();c.strokeStyle='rgba(255,255,255,.25)';c.lineWidth=1.5;c.stroke();
   c.save();c.transform(1,0,-.1,1,10,0);
   const sp=Math.min(999,Math.round(Math.abs(drive.v)*3.6)),ss=String(sp).padStart(3,'0'),on='#7dffb0',off='rgba(125,255,176,.07)';
   digits(c,ss,12,14,24,44,6,on,off);
   const kt=ODO.tot/1000,ki=Math.floor(kt),kd=Math.floor((kt-ki)*10),os=String(ki%1000000).padStart(6,'0')+'.'+kd;
   digits(c,os,150,16,12,22,4,'#ffd36a','rgba(255,211,106,.07)');
   const tr=ODO.trip/1000,ti=Math.floor(tr),td=Math.floor((tr-ti)*10),ts=String(ti%10000).padStart(4,'0')+'.'+td;
   digits(c,ts,150,62,9,16,3,'#9ad0ff','rgba(154,208,255,.07)');
   c.restore();
   c.fillStyle='rgba(255,255,255,.65)';c.font='600 11px Segoe UI,Arial';c.fillText('км/ч',16,76);c.fillText('ОДО км',166,48);c.fillText('ТРИП км (T — нулиране)',166,92);
   const g=c.createLinearGradient(12,0,300,0);c.fillStyle='rgba(255,255,255,.12)';c.fillRect(12,98,294,3);c.fillStyle=on;c.fillRect(12,98,Math.min(294,294*Math.abs(drive.v)/Math.max(1,drive.P.max)),3)};
    /* ===== GPS: pink route along the real roads. Press G (touch: the pin button) to cycle destinations. ===== */
  const GPS={i:-1,wp:null,name:'',path:null,len:0,straight:false,g:null,dist:null,prev:null,t:0},gpsMsgT={t:0};
  const gpsMsg=txt=>{gpsToast.textContent=txt;gpsToast.style.opacity='1';clearTimeout(gpsMsgT.t);gpsMsgT.t=setTimeout(()=>{gpsToast.style.opacity='0'},2300)};
  const gpsGraph=()=>{if(GPS.g)return GPS.g;
   const N=[],own=[],A=[];let n=0;
   VRDM.forEach((r,ri)=>{let pv=-1;for(const q of r.p){N.push(q[0],q[1]);own.push(ri);A.push([]);if(pv>=0){const d=Math.hypot(q[0]-N[pv*2],q[1]-N[pv*2+1]);A[pv].push(n,d);A[n].push(pv,d)}pv=n++}});
   const cell=6,H=new Map(),hk=(i,j)=>(i+4000)*10007+(j+4000);   /* spatial hash: join nodes of different roads that are within 5.5 m (junctions) */
   for(let a=0;a<n;a++){const x=N[a*2],z=N[a*2+1],ci=Math.floor(x/cell),cj=Math.floor(z/cell);
    for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){const L=H.get(hk(ci+di,cj+dj));if(!L)continue;for(const b2 of L){if(own[b2]===own[a])continue;const d=Math.hypot(x-N[b2*2],z-N[b2*2+1]);if(d<5.5){A[a].push(b2,d);A[b2].push(a,d)}}}
    const kk=hk(ci,cj);let L=H.get(kk);if(!L){L=[];H.set(kk,L)}L.push(a)}
   const ends=[];{let o=0;VRDM.forEach(r=>{ends.push(o,o+r.p.length-1);o+=r.p.length})}
   const link=(a,b2)=>{const d=Math.hypot(N[a*2]-N[b2*2],N[a*2+1]-N[b2*2+1]);A[a].push(b2,d);A[b2].push(a,d)};
   for(const e of ends){let bi=-1,bd=28;for(let b2=0;b2<n;b2++){if(own[b2]===own[e])continue;const d=Math.hypot(N[e*2]-N[b2*2],N[e*2+1]-N[b2*2+1]);if(d<bd){bd=d;bi=b2}}if(bi>=0)link(e,bi)}   /* dead ends: bridge small gaps (<28 m) */
   const comp=new Int32Array(n).fill(-1),cs=[];for(let s=0;s<n;s++){if(comp[s]>=0)continue;const st=[s],id=cs.length;comp[s]=id;let c=0;while(st.length){const u=st.pop();c++;const L=A[u];for(let k=0;k<L.length;k+=2){const v=L[k];if(comp[v]<0){comp[v]=id;st.push(v)}}}cs.push(c)}
   if(cs.length>1){const big=cs.indexOf(Math.max(...cs));   /* join leftover pieces to the main network if they are within 60 m */
    for(let c=0;c<cs.length;c++){if(c===big)continue;let ba=-1,bb=-1,bd=60;for(let a=0;a<n;a++){if(comp[a]!==c)continue;for(let b2=0;b2<n;b2++){if(comp[b2]!==big)continue;const d=Math.hypot(N[a*2]-N[b2*2],N[a*2+1]-N[b2*2+1]);if(d<bd){bd=d;ba=a;bb=b2}}}if(ba>=0){link(ba,bb);for(let a=0;a<n;a++)if(comp[a]===c)comp[a]=big}}}
   return GPS.g={N,A,n}};
  const gpsNearest=(x,z)=>{const g=gpsGraph(),N=g.N;let b=-1,bd=1e18;for(let i=0;i<g.n;i++){const dx=N[i*2]-x,dz=N[i*2+1]-z,d=dx*dx+dz*dz;if(d<bd){bd=d;b=i}}return[b,Math.sqrt(bd)]};
  const gpsSolve=dn=>{const g=GPS.g,A=g.A,dist=new Float64Array(g.n).fill(1e9),prev=new Int32Array(g.n).fill(-1),hp=[],hd=[];   /* Dijkstra from the destination: every start point can then just follow prev[] */
   const push=(i,d)=>{let k=hp.length;hp.push(i);hd.push(d);while(k>0){const p=(k-1)>>1;if(hd[p]<=hd[k])break;[hp[p],hp[k]]=[hp[k],hp[p]];[hd[p],hd[k]]=[hd[k],hd[p]];k=p}};
   const pop=()=>{const i=hp[0],d=hd[0],li=hp.pop(),ld=hd.pop();if(hp.length){hp[0]=li;hd[0]=ld;let k=0;for(;;){const l=2*k+1,r=l+1;let m=k;if(l<hp.length&&hd[l]<hd[m])m=l;if(r<hp.length&&hd[r]<hd[m])m=r;if(m===k)break;[hp[m],hp[k]]=[hp[k],hp[m]];[hd[m],hd[k]]=[hd[k],hd[m]];k=m}}return[i,d]};
   dist[dn]=0;push(dn,0);while(hp.length){const[u,d]=pop();if(d>dist[u])continue;const L=A[u];for(let e=0;e<L.length;e+=2){const v=L[e],nd=d+L[e+1];if(nd<dist[v]){dist[v]=nd;prev[v]=u;push(v,nd)}}}
   GPS.dist=dist;GPS.prev=prev};
  const gpsClear=txt=>{GPS.wp=null;GPS.path=null;GPS.len=0;GPS.i=-1;if(txt)gpsMsg(txt)};
  const gpsNext=()=>{const P=[['Църква',VCH[0],VCH[1]],['Пристан',-40,ps0-24],['Ciabrus',560,380]];GPS.i++;if(GPS.i>=P.length){gpsClear('GPS off');return}
   const p=P[GPS.i];GPS.wp=[p[1],p[2]];GPS.name=p[0];GPS.path=null;GPS.t=0;const[dn]=gpsNearest(p[1],p[2]);gpsSolve(dn);gpsMsg('GPS → '+p[0])};
  const gpsTick=(px,pz)=>{if(!GPS.wp)return;const now=performance.now();if(now-GPS.t<250)return;GPS.t=now;const wx=GPS.wp[0],wz=GPS.wp[1];
   if(Math.hypot(px-wx,pz-wz)<18){gpsClear('Arrived');return}
   const g=GPS.g,N=g.N,[s,sd]=gpsNearest(px,pz),pts=[[px,pz]];let len=0;
   if(s>=0&&sd<120&&GPS.dist[s]<9e8){pts.push([N[s*2],N[s*2+1]]);len+=sd+GPS.dist[s];let u=s;for(let k=0;k<4000&&GPS.prev[u]>=0;k++){u=GPS.prev[u];pts.push([N[u*2],N[u*2+1]])}pts.push([wx,wz]);len+=Math.hypot(N[u*2]-wx,N[u*2+1]-wz);GPS.straight=false}
   else{pts.push([wx,wz]);len=Math.hypot(wx-px,wz-pz);GPS.straight=true}
   GPS.path=pts;GPS.len=len};
  const fmtD=m=>m<1000?(Math.max(5,Math.round(m/5)*5))+' m':(m/1000).toFixed(1)+' km';
  /* map colours: a calm monochrome that follows the time of day (light lavender-grey by day, deep navy at night) */
  const mapPal=(()=>{const Lr=(a,b,t)=>a.map((v,i)=>v+((b[i]===undefined?v:b[i])-v)*t),C=a=>'rgba('+Math.round(a[0])+','+Math.round(a[1])+','+Math.round(a[2])+','+(a[3]===undefined?1:+(+a[3]).toFixed(3))+')';
   const day={bg:[201,198,208,.92],G:[[199,196,206,.92],[204,201,212,.92],[197,194,205,.92],[206,203,214,.92],[201,198,209,.92]],water:[160,178,212,.95],shore:[222,228,242,.9],vil:[213,210,220,.95],vilEdge:[184,181,196,1],
    roadOuter:[226,224,233,.8],roadLine:[178,175,191,1],road:[241,239,246,1],dash:[255,255,255,.5],tree:[158,166,178,.5],
    RF:[[188,184,196,1],[182,178,191,1],[193,190,201,1],[185,181,194,1],[196,193,204,1],[180,176,189,1]],houseEdge:[157,153,170,1],shadow:[60,55,80,.14],roofLine:[255,255,255,.35],church:[224,221,232,1],st:[164,160,176,1],
    lamp:[255,255,255,.85],lampEdge:[120,116,134,.5],fence:[148,144,162,1],pier:[170,166,181,1],pierEdge:[128,124,142,1],lab:[56,52,70,1],labO:[246,244,251,.92],veh:[92,88,108,.95],vehEdge:[246,244,251,.8],boat:[255,255,255,1],pm:[36,34,48,1]};
   const night={bg:[22,20,40,.93],G:[[24,22,44,.93],[20,18,38,.93],[26,24,48,.93],[19,17,36,.93],[23,21,42,.93]],water:[26,38,76,.95],shore:[46,58,104,.9],vil:[30,27,52,.95],vilEdge:[48,45,78,1],
    roadOuter:[40,37,66,.85],roadLine:[54,51,86,1],road:[70,66,106,1],dash:[130,126,172,.45],tree:[34,35,62,.6],
    RF:[[38,35,62,1],[34,31,58,1],[42,39,66,1],[36,33,60,1],[44,41,70,1],[32,29,55,1]],houseEdge:[60,56,94,1],shadow:[0,0,0,.28],roofLine:[170,160,230,.16],church:[62,59,98,1],st:[28,26,48,1],
    lamp:[255,222,150,.95],lampEdge:[0,0,0,.4],fence:[64,60,100,1],pier:[54,50,86,1],pierEdge:[30,28,52,1],lab:[236,233,250,1],labO:[10,8,24,.92],veh:[196,192,226,.95],vehEdge:[10,8,24,.8],boat:[230,236,255,1],pm:[26,24,40,1]};
   let key=-1,cache=null;
   return nn=>{const q=Math.round(nn*24);if(q===key)return cache;key=q;const t=q/24,o={};
    for(const k in day){o[k]=Array.isArray(day[k][0])?day[k].map((a,i)=>C(Lr(a,night[k][i],t))):C(Lr(day[k],night[k],t))}
    o.route='#ff4f9f';return cache=o}})();
  const mapUp=dt=>{wantUp(dt);const vis=started&&ov.style.display!=='flex';if(vis!==mpShow){mpShow=vis;mpC.style.display=cpC.style.display=vis?'block':'none'}const dr=vis&&!!drive;if(dr!==dsShow){dsShow=dr;dsC.style.display=dr?'block':'none'}if(!vis)return;
   if(dr){dpT+=dt;if(dpT>.05){dpT=0;drawDash()}}
   mmT+=dt;if(mmT<(window.DEVICE&&window.DEVICE.touchUI?.066:.04))return;mmT=0;
   {const sz=mpBig?560:300;if(sz!==mpSz){mpSz=sz;const mh=mpBig?330:170;mpC.style.width=sz+'px';mpC.style.height=mh+'px';mpC.width=Math.round(sz*mpDPRm);mpC.height=Math.round(mh*mpDPRm)}}
   const c=mpX,S=mpC.width,SH=mpC.height,half=S/2,py=SH*.6,D=mpDPRm,px=drive?drive.x:PL.x,pz=drive?drive.z:PL.z,sy=Math.sin(CM.yaw),cy=Math.cos(CM.yaw),rad=(drive?70+Math.min(60,Math.abs(drive.v)*4):85)*(mpBig?1.9:1),k=SH/(2*rad),lim=rad*2.05,nn=Math.max(0,Math.min(1,TOD.night||0)),MP=mapPal(nn);gpsTick(px,pz);
   const X=(x,z)=>half+((x-px)*cy-(z-pz)*sy)*k,Y=(x,z)=>py+((x-px)*sy+(z-pz)*cy)*k;
   const hs=(a,b)=>{const s=Math.sin(a*12.9898+b*78.233)*43758.5453;return s-Math.floor(s)};
   c.setTransform(1,0,0,1,0,0);c.setLineDash([]);c.clearRect(0,0,S,SH);c.fillStyle=MP.bg;c.fillRect(0,0,S,SH);
   const poly=(pts,fill,stroke,lw)=>{c.beginPath();pts.forEach(([x,z],i)=>i?c.lineTo(X(x,z),Y(x,z)):c.moveTo(X(x,z),Y(x,z)));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||D;c.stroke()}};
   {const G=MP.G,cs=40,i0=Math.floor((px-lim)/cs),i1=Math.floor((px+lim)/cs),j0=Math.floor((pz-lim)/cs),j1=Math.floor((pz+lim)/cs);for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)poly([[i*cs,j*cs],[i*cs+cs,j*cs],[i*cs+cs,j*cs+cs],[i*cs,j*cs+cs]],G[Math.floor(hs(i,j)*5)])}
   {const x0=px-lim,x1=px+lim,st=(x1-x0)/24,n=[],s=[];for(let x=x0;x<=x1+1;x+=st){n.push([x,rc(x)-RW-3]);s.push([x,rc(x)+RW+3])}poly(n.concat(s.slice().reverse()),MP.water);
    for(const l of[n,s]){c.beginPath();l.forEach(([x,z],i)=>i?c.lineTo(X(x,z),Y(x,z)):c.moveTo(X(x,z),Y(x,z)));c.strokeStyle=MP.shore;c.lineWidth=2.5*k;c.stroke()}}
   poly([[-244,238],[246,238],[246,577],[-244,577]],MP.vil,MP.vilEdge,2*D);
   {const cp=[];VCRK.forEach(([x,z])=>cp.push([x-6,z]));VCRK.slice().reverse().forEach(([x,z])=>cp.push([x+6,z]));poly(cp,MP.water)}
   c.lineCap='round';c.lineJoin='round';
   [[MP.roadOuter,3.2],[MP.roadLine,.9],[MP.road,0]].forEach(([col,ex])=>{c.strokeStyle=col;VRDM.forEach(r=>{c.lineWidth=(r.w+ex)*k;c.beginPath();r.p.forEach(([x,z],i)=>i?c.lineTo(X(x,z),Y(x,z)):c.moveTo(X(x,z),Y(x,z)));c.stroke()})});
   c.setLineDash([3.5*k,3*k]);c.strokeStyle=MP.dash;VRDM.forEach(r=>{if(r.w<7.5)return;c.lineWidth=Math.max(.8*D,.3*k);c.beginPath();r.p.forEach(([x,z],i)=>i?c.lineTo(X(x,z),Y(x,z)):c.moveTo(X(x,z),Y(x,z)));c.stroke()});c.setLineDash([]);
   if(typeof tl!=='undefined'){c.fillStyle=MP.tree;for(const q of tl){if(Math.abs(q[0]-px)>lim||Math.abs(q[1]-pz)>lim)continue;c.beginPath();c.arc(X(q[0],q[1]),Y(q[0],q[1]),Math.max(1.3*D,2.6*k),0,6.283);c.fill()}}
   const RF=MP.RF,mn=1.6*D/k;
   for(const o of AB){if(Math.abs(o.x-px)>lim+o.hx||Math.abs(o.z-pz)>lim+o.hz)continue;const a=o.a||0,ca=Math.cos(a),sa=Math.sin(a),P=(lx,lz,ox,oz)=>[o.x+lx*ca+lz*sa+(ox||0),o.z-lx*sa+lz*ca+(oz||0)];
    if(o.k==='lp'){c.fillStyle=MP.lamp;c.strokeStyle=MP.lampEdge;c.lineWidth=D;c.beginPath();c.arc(X(o.x,o.z),Y(o.x,o.z),Math.max(1.5*D,.55*k),0,6.283);c.fill();c.stroke();continue}
    if(o.k==='fo'){c.fillStyle=MP.water;c.strokeStyle=MP.vil;c.lineWidth=1.5*D;c.beginPath();c.arc(X(o.x,o.z),Y(o.x,o.z),2.8*k,0,6.283);c.fill();c.stroke();continue}
    if(Math.min(o.hx,o.hz)<.45){const L=o.hx>=o.hz?[P(-o.hx,0),P(o.hx,0)]:[P(0,-o.hz),P(0,o.hz)];c.strokeStyle=MP.fence;c.lineWidth=Math.max(1.1*D,.5*k);c.beginPath();c.moveTo(X(...L[0]),Y(...L[0]));c.lineTo(X(...L[1]),Y(...L[1]));c.stroke();continue}
    const hx=Math.max(o.hx,mn),hz=Math.max(o.hz,mn),corners=[P(-hx,-hz),P(hx,-hz),P(hx,hz),P(-hx,hz)];
    poly(corners.map(q=>[q[0]-1.8,q[1]-1.4]),MP.shadow);
    const fill=o.k==='ch'?MP.church:o.k==='st'?MP.st:RF[Math.floor(hs(Math.round(o.x),Math.round(o.z))*6)];
    poly(corners,fill,MP.houseEdge,1.1*D);
    if(!o.k){const L=hx>=hz?[P(-hx*.85,0),P(hx*.85,0)]:[P(0,-hz*.85),P(0,hz*.85)];c.strokeStyle=MP.roofLine;c.lineWidth=D;c.beginPath();c.moveTo(X(...L[0]),Y(...L[0]));c.lineTo(X(...L[1]),Y(...L[1]));c.stroke()}}
   poly([[-42,ps0-40],[-38,ps0-40],[-38,ps0+5],[-42,ps0+5]],MP.pier,MP.pierEdge,D);
   c.beginPath();c.arc(X(560,380),Y(560,380),16*k,0,6.283);c.strokeStyle=MP.fence;c.lineWidth=3*k;c.stroke();
   const lab=(t,x,z)=>{const sx=X(x,z),sY=Y(x,z);if(sx<8||sY<8||sx>S-8||sY>SH-8)return;c.font='700 '+(11*D)+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.lineWidth=3*D;c.strokeStyle=MP.labO;c.strokeText(t,sx,sY);c.fillStyle=MP.lab;c.fillText(t,sx,sY)};
   {const sx=X(VCH[0],VCH[1]),sY=Y(VCH[0],VCH[1]);if(sx>0&&sY>0&&sx<S&&sY<SH){c.fillStyle=MP.lab;c.strokeStyle=MP.labO;c.lineWidth=D;const u=Math.max(3*D,1.1*k);c.beginPath();c.rect(sx-u*.22,sY-u,u*.44,u*2);c.rect(sx-u*.7,sY-u*.45,u*1.4,u*.44);c.fill();c.stroke()}}
   if(mpBig){lab('Църква',VCH[0],VCH[1]-12);lab('Пристан',-40,ps0-46);lab('Ciabrus',560,380-20)}
   const U=D*(window.DEVICE&&window.DEVICE.touchUI?1.55:1);   /* UI sizes scale up on touch: the map is drawn big but shown small */
   if(GPS.path&&GPS.path.length>1){c.save();c.lineCap='round';c.lineJoin='round';c.setLineDash(GPS.straight?[8*U,7*U]:[]);
    c.beginPath();GPS.path.forEach(([x,z],i)=>i?c.lineTo(X(x,z),Y(x,z)):c.moveTo(X(x,z),Y(x,z)));
    if(!(window.DEVICE&&window.DEVICE.touchUI)){c.shadowColor='rgba(255,79,159,.55)';c.shadowBlur=6*U}
    c.strokeStyle=MP.route;c.lineWidth=4.6*U;c.stroke();c.restore()}
   if(GPS.wp){const dx=X(GPS.wp[0],GPS.wp[1]),dy=Y(GPS.wp[0],GPS.wp[1]),m=11*U;let ex=dx,ey=dy,inside=true;
    if(dx<m||dx>S-m||dy<m||dy>SH-m){inside=false;const vx=dx-half,vy=dy-SH/2,t2=Math.min((half-m)/Math.max(Math.abs(vx),1e-6),(SH/2-m)/Math.max(Math.abs(vy),1e-6));ex=half+vx*t2;ey=SH/2+vy*t2}
    c.fillStyle=MP.route;c.strokeStyle='rgba(255,255,255,.92)';c.lineWidth=1.6*U;c.beginPath();c.arc(ex,ey,(inside?7:5.5)*U,0,6.283);c.fill();c.stroke()}
   if(PO.state==='search'&&PO.lastSeen){const rx=X(PO.lastSeen.x,PO.lastSeen.z),ry=Y(PO.lastSeen.x,PO.lastSeen.z),rr=PO.radarRadius*k;c.save();c.fillStyle='rgba(255,82,62,.10)';c.strokeStyle='rgba(255,111,78,.95)';c.lineWidth=2*U;c.setLineDash([6*U,4*U]);c.beginPath();c.arc(rx,ry,rr,0,Math.PI*2);c.fill();c.stroke();c.setLineDash([]);c.fillStyle='#ffd2a8';c.font='900 '+(9*U)+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('SEARCH AREA',rx,ry-rr-8*U);c.restore()}
   for(const v of V){if(v.npc||v===drive||Math.abs(v.x-px)>lim||Math.abs(v.z-pz)>lim)continue;const f1=Math.sin(v.a),f2=Math.cos(v.a),an2=Math.atan2(f1*cy-f2*sy,-(f1*sy+f2*cy));c.save();c.translate(X(v.x,v.z),Y(v.x,v.z));c.rotate(an2);c.fillStyle=v.P.boat?MP.boat:MP.veh;c.strokeStyle=MP.vehEdge;c.lineWidth=U;const Ln=v.P.boat?7*U:4.4*U,Wd=v.P.boat?3*U:2.4*U;c.beginPath();c.moveTo(0,-Ln);c.lineTo(Wd,Ln*.8);c.lineTo(-Wd,Ln*.8);c.closePath();c.fill();c.stroke();c.restore()}
   const ha=drive?drive.a:PL.a,fx=Math.sin(ha),fz=Math.cos(ha),ax=fx*cy-fz*sy,ay=fx*sy+fz*cy,an=Math.atan2(ax,-ay);
   c.save();c.translate(half,py);c.fillStyle=MP.pm;c.strokeStyle='rgba(255,255,255,.96)';c.lineWidth=2*U;c.beginPath();c.arc(0,0,10.5*U,0,6.283);c.fill();c.stroke();
   c.rotate(an);c.fillStyle='#fff';c.beginPath();c.moveTo(0,-6.6*U);c.lineTo(4.8*U,4.8*U);c.lineTo(0,2.2*U);c.lineTo(-4.8*U,4.8*U);c.closePath();c.fill();c.restore();
   {const r=9*U,m=r+7*U,vx=sy,vy=-cy,t2=Math.min((half-m)/Math.max(Math.abs(vx),1e-6),(SH/2-m)/Math.max(Math.abs(vy),1e-6)),nx=half+vx*t2,ny=SH/2+vy*t2;
    c.fillStyle='rgba(18,16,28,.92)';c.strokeStyle='rgba(255,255,255,.88)';c.lineWidth=1.4*U;c.beginPath();c.arc(nx,ny,r,0,6.283);c.fill();c.stroke();
    c.fillStyle='#fff';c.font='700 '+(10.5*U)+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('N',nx,ny+.5*U)}
   {const cc=cpC.getContext('2d'),W=cpC.width,sp=1.15,al=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;cc.setTransform(1,0,0,1,0,0);cc.clearRect(0,0,W,cpC.height);
    const gr=cc.createLinearGradient(0,0,W,0);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.2,'rgba(255,255,255,.75)');gr.addColorStop(.8,'rgba(255,255,255,.75)');gr.addColorStop(1,'rgba(255,255,255,0)');cc.fillStyle=gr;cc.fillRect(0,18*D,W,1.5*D);
    cc.textAlign='center';cc.textBaseline='middle';
    for(let g=0;g<360;g+=15){const a=al(CM.yaw+g*Math.PI/180);if(Math.abs(a)>sp)continue;const x=W/2+a/sp*W/2,cardn=g%90===0;cc.globalAlpha=1-Math.abs(a)/sp;cc.fillStyle='#fff';if(cardn){cc.font='700 '+(15*D)+'px Segoe UI,Arial';cc.shadowColor='rgba(0,0,0,.6)';cc.shadowBlur=4*D;cc.fillText('NESW'[g/90],x,32*D);cc.shadowBlur=0}else cc.fillRect(x-.7*D,14*D,1.4*D,g%45===0?9*D:5*D)}
    cc.globalAlpha=1;cc.fillStyle='#fff';cc.beginPath();cc.moveTo(W/2,5*D);cc.lineTo(W/2+5*D,13*D);cc.lineTo(W/2-5*D,13*D);cc.closePath();cc.fill()}
   {c.textAlign='left';c.textBaseline='top';c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=3*U;c.fillStyle='#fff';
    if(GPS.wp&&GPS.len>0){c.font='600 '+(15*U)+'px Segoe UI,Arial';c.fillText(fmtD(GPS.len),11*U,9*U);c.font='500 '+(10*U)+'px Segoe UI,Arial';c.fillStyle='rgba(255,255,255,.85)';c.fillText(GPS.name,11*U,27*U)}
    else{const inV=px>-244&&px<246&&pz>238&&pz<577,nm=inV?'Долни Цибър':(hf(px,pz)<-.3?'р. Дунав':'');if(nm){c.font='600 '+(12*U)+'px Segoe UI,Arial';c.fillText(nm,11*U,10*U)}}
    c.shadowBlur=0;c.textAlign='right';c.textBaseline='bottom';c.font='600 '+(9.5*U)+'px Segoe UI,Arial';c.fillStyle='rgba(255,255,255,.78)';c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=2*U;c.fillText(clk(),S-10*U,SH-8*U);c.shadowBlur=0}
  };

  const wheelSet=(v,x=v.x,z=v.z,a=v.a)=>{const W=v.g&&v.g.userData&&v.g.userData.W;if(!W||W.length!==4)return null;const s=Math.sin(a),c=Math.cos(a);return W.map(w=>({w,x:x+s*w.z+c*w.x,z:z+c*w.z-s*w.x,ground:roadGround(x+s*w.z+c*w.x,z+c*w.z-s*w.x)}))};
  const roadGrip=v=>{const W=wheelSet(v);if(!W)return 1;let on=0;for(const q of W)if(roadAt(q.x,q.z))on++;return .72+.28*on/4};
  const stepV=(v,dt)=>{
   const P=v.pw<1?Object.assign({},v.P,{acc:v.P.acc*v.pw,max:v.P.max*(.45+.55*v.pw)}):v.P,th=(K.KeyW||K.ArrowUp?1:0)-(K.KeyS||K.ArrowDown?1:0),l=(K.KeyA||K.ArrowLeft?1:0)-(K.KeyD||K.ArrowRight?1:0);
   let s,c,nx,nz;
   if(P.boat){v.st=l;
    if(th>0)v.v+=P.acc*dt;else if(th<0)v.v-=(v.v>0?P.acc*1.8:P.acc*.7)*dt;if(K.Space)v.v-=Math.sign(v.v)*Math.min(Math.abs(v.v),P.acc*2.2*dt);
    v.v-=v.v*P.drag*dt;if(!th&&!K.Space)v.v-=Math.sign(v.v)*Math.min(Math.abs(v.v),P.rr*dt);v.v=Math.max(-P.rev,Math.min(P.max,v.v));
    v.a+=l*P.turn*Math.sign(v.v)*Math.min(1,Math.abs(v.v)/4)*dt+(v.pull||0)*Math.min(1,Math.abs(v.v)/6)*dt;s=Math.sin(v.a);c=Math.cos(v.a);nx=v.x+s*v.v*dt;nz=v.z+c*v.v*dt;
   }else{
    const hand=!!K.Space,brake=hand?(l?3.4:6.5):5.2;
    if(hand)v.v-=Math.sign(v.v)*Math.min(Math.abs(v.v),brake*dt);
    else if(th>0){if(v.v<0)v.v=Math.min(0,v.v+brake*dt);else{const torque=Math.max(.62,1-.28*Math.abs(v.v)/Math.max(P.max,1));v.v=Math.min(P.max,v.v+P.acc*.34*torque*dt)}}
    else if(th<0){if(v.v>0)v.v=Math.max(0,v.v-brake*dt);else v.v=Math.max(-P.rev,v.v-P.acc*.18*dt)}
    else if(v.v!==0){const speed=Math.abs(v.v),resist=(P.rr*.06+speed*speed*.00065+P.acc*.025)*dt;v.v-=Math.sign(v.v)*Math.min(speed,resist)}
    v.v=Math.max(-P.rev,Math.min(P.max,v.v));
    const speed=Math.abs(v.v),steerInput=Number.isFinite(v.st)?v.st+(l-v.st)*Math.min(1,dt*12):l;v.st=steerInput;const steerAngle=steerInput*.62/(1+speed*.045),wantedYaw=v.v/2.65*Math.tan(steerAngle)+(v.pull||0)*Math.min(1,speed/6),yawLimit=(hand?5.5:8.0)/Math.max(speed,.5),yawRate=Math.max(-yawLimit,Math.min(yawLimit,wantedYaw));
    v.a+=yawRate*dt;const grip=roadGrip(v),sideGrip=hand?.8:6.5*grip,sideDecay=Math.exp(-sideGrip*dt),side=(Number.isFinite(v.side)?v.side:0)*sideDecay-v.v*yawRate*(1-sideDecay)/sideGrip;v.side=Math.max(-speed*.36,Math.min(speed*.36,side));const slipAngle=Math.abs(Math.atan2(v.side,Math.max(speed,.5)));v.skid=Math.max(0,Math.min(1,(slipAngle-(hand?.035:.095))/(hand?.24:.20)));
    s=Math.sin(v.a);c=Math.cos(v.a);nx=v.x+(s*v.v+c*v.side)*dt;nz=v.z+(c*v.v-s*v.side)*dt;
   }
   const ok=(x,z)=>P.boat?hf(x,z)<=-.4:hf(x,z)>=.15,hl=P.boat?14:1.9,bw=P.boat?(x,z)=>Math.max(hf(x,z),hf(x+s*hl,z+c*hl),hf(x-s*hl,z-c*hl)):0,landOK=(x,z)=>{if(P.boat)return ok(x,z)&&ok(x+s*hl,z+c*hl)&&ok(x-s*hl,z-c*hl);const W=v.g&&v.g.userData&&v.g.userData.W;if(W&&W.length===4){const sn=Math.sin(v.a),cs=Math.cos(v.a);for(const w of W){const wx=x+sn*w.z+cs*w.x,wz=z+cs*w.z-sn*w.x;if(!ok(wx,wz))return false}return ok(x,z)}return ok(x,z)&&ok(x+s*hl,z+c*hl)&&ok(x-s*hl,z-c*hl)};const impactSpeed=Math.hypot(v.v,v.side||0);let blocked=0;v.pedestrianCollisionThisFrame=0;v.pedestrianWantedThisFrame=0;
   if((landOK(nx,nz)||(P.boat&&bw(nx,nz)<bw(v.x,v.z)))&&!(P.boat?blk(nx,nz,1.2,v):CR.npcBlock(nx,nz,v))){v.x=nx;v.z=nz}else{blocked=1;v.v*=P.boat?.4:-.2;if(!P.boat)v.side=(v.side||0)*.15}
   if(!P.boat){const vehicleImpact=CR.after(v,dt);if(drive===v)applyCrashDamage(impactSpeed,vehicleImpact?vehicleImpact.closing:0,{actualImpact:!!vehicleImpact,pedestrian:!!v.pedestrianCollisionThisFrame,pedestrianWanted:!!v.pedestrianWantedThisFrame,policeHit:!!(vehicleImpact&&vehicleImpact.other&&vehicleImpact.other.police&&vehicleImpact.driverInitiated&&vehicleImpact.closing>1.8)});v.pedestrianCollisionThisFrame=0;v.pedestrianWantedThisFrame=0}v.ac=(v.v-(v.pv===undefined?v.v:v.pv))/Math.max(dt,.001);v.pv=v.v
  };  const place=v=>{const s=Math.sin(v.a),c=Math.cos(v.a);if(v.P.boat){v.g.position.set(v.x,-.15+Math.sin(t*1.3+v.x)*.04,v.z);v.g.rotation.set(Math.sin(t)*.01,v.a,Math.sin(t*1.2)*.015,'YXZ')}else{const W=wheelSet(v);let L=1.4,hF,hB,hR,hL,track=1.6;
    if(W){const front=W.filter(q=>q.w.front),rear=W.filter(q=>!q.w.front),right=W.filter(q=>q.w.x>0),left=W.filter(q=>q.w.x<0),avg=a=>a.reduce((sum,q)=>sum+q.ground,0)/Math.max(1,a.length);hF=avg(front);hB=avg(rear);hR=avg(right);hL=avg(left);const zF=front.reduce((n,q)=>n+q.w.z,0)/Math.max(1,front.length),zB=rear.reduce((n,q)=>n+q.w.z,0)/Math.max(1,rear.length),xR=right.reduce((n,q)=>n+q.w.x,0)/Math.max(1,right.length),xL=left.reduce((n,q)=>n+q.w.x,0)/Math.max(1,left.length);L=Math.max(.8,(zF-zB)/2);track=Math.max(.8,xR-xL)}
    else{hF=roadGround(v.x+s*L,v.z+c*L);hB=roadGround(v.x-s*L,v.z-c*L);hL=roadGround(v.x+c*.8,v.z-s*.8);hR=roadGround(v.x-c*.8,v.z+s*.8)}
    const pitch=-Math.atan2(hF-hB,2*L),roll=Math.atan2(hR-hL,track),ty=W?W.reduce((sum,q)=>{const qY=-Math.sin(pitch)*q.w.z+Math.cos(pitch)*(Math.sin(roll)*q.w.x+Math.cos(roll)*q.w.y);return sum+q.ground+VZ.wr-qY},0)/W.length:(hF+hB)/2;
    const tp=-Math.atan2(hF-hB,2*L)-(v.ac||0)*.012,tr=Math.atan2(hR-hL,track),k=Math.min(1,dtG*8);
    if(Math.abs(v.policePITSpin||0)>.001){
     v.policePITSpin*=Math.exp(-1.75*dtG);
     v.a+=(v.policePITSpinDirection||1)*v.policePITSpin*dtG*2.2;
     if(v.policePITSpin<.012)v.policePITSpin=0;
    }
    v.sy=v.sy===undefined?ty:v.sy+(ty-v.sy)*k;v.sp=v.sp===undefined?tp:v.sp+(tp-v.sp)*k;v.sr=v.sr===undefined?tr:v.sr+(tr-v.sr)*k;v.g.position.set(v.x,v.sy,v.z);v.g.rotation.set(v.sp,v.a,v.sr,'YXZ');const U=v.g.userData;if(U&&U.W){U.W.forEach(w=>{const sn=Math.sin(v.sp),cs=Math.cos(v.sp),sr=Math.sin(v.sr),cr=Math.cos(v.sr),localY=-sn*w.z+cs*(sr*w.x+cr*w.y),ground=roadGround(v.x+s*w.z+c*w.x,v.z+c*w.z-s*w.x),want=Math.max(-.12,Math.min(.12,(ground+VZ.wr-v.sy-localY)/Math.max(.8,cs*cr)));w.suspY=(w.suspY||0)+(want-(w.suspY||0))*Math.min(1,dtG*16);w.pv.position.y=w.y+w.suspY});
    const ex=v.x-cam.position.x,ez=v.z-cam.position.z,far=ex*ex+ez*ez>4900&&!v.dmg;if(U.far!==far){U.far=far;U.hi.visible=!far;U.lo.visible=far}
    if(!far){v.wr=((v.wr||0)+v.v*dtG/VZ.wr)%6.283185307;const sT=(drive===v?(v.st||0):0)*.5;v.sS=(v.sS||0)+(sT-(v.sS||0))*Math.min(1,dtG*10);U.W.forEach(w=>{w.sp.rotation.x=v.wr;if(w.front)w.st.rotation.y=v.sS+(w.toe||0)})}}}};
  const upPl=dt=>{const f=(K.KeyW||K.ArrowUp?1:0)-(K.KeyS||K.ArrowDown?1:0),r=(K.KeyD||K.ArrowRight?1:0)-(K.KeyA||K.ArrowLeft?1:0),sy=Math.sin(CM.yaw),cy=Math.cos(CM.yaw),u=ivo.userData,crouch=!!(K.KeyC||K.ControlLeft||K.ControlRight),sprint=!!(K.ShiftLeft||K.ShiftRight);let dx=-sy*f+cy*r,dz=-cy*f-sy*r;const mag=Math.hypot(dx,dz),waterY=pier(PL.x,PL.z)?1:hf(PL.x,PL.z),sw=waterY<-1.3,wd=waterY<-.2,maxSpeed=crouch?1.15:sprint?5.6:2.55;if(mag>0){dx/=mag;dz/=mag}const targetX=dx*maxSpeed,targetZ=dz*maxSpeed,accel=PL.grounded?11:3.2,k=Math.min(1,accel*dt);PL.vx+=(targetX-PL.vx)*k;PL.vz+=(targetZ-PL.vz)*k;const speed=Math.hypot(PL.vx,PL.vz);if(speed>.015){const nx=PL.x+PL.vx*dt,nz=PL.z+PL.vz*dt;if(!blk(nx,PL.z,.4))PL.x=nx;else PL.vx*=.08;if(!blk(PL.x,nz,.4))PL.z=nz;else PL.vz*=.08;let da=Math.atan2(PL.vx,PL.vz)-PL.a;da=Math.atan2(Math.sin(da),Math.cos(da));PL.a+=da*Math.min(1,dt*10)}PL.x=Math.max(-890,Math.min(890,PL.x));PL.z=Math.max(-650,Math.min(650,PL.z));const gy=pier(PL.x,PL.z)?Math.max(hf(PL.x,PL.z),1.12):Math.max(hf(PL.x,PL.z),-.95),jumpPressed=!!K.Space&&!PL.jumpLatch;PL.jumpLatch=!!K.Space;if(sw){PL.y=gy+Math.sin(t*2)*.05;PL.vy=0;PL.grounded=false}else{if(jumpPressed&&PL.grounded&&!wd&&!crouch){PL.vy=5.5;PL.grounded=false}PL.vy-=17*dt;const ny=PL.y+PL.vy*dt;if(ny<=gy){PL.y=gy;PL.vy=0;PL.grounded=true}else{PL.y=ny;PL.grounded=false}}if(speed>.16){PL.ph+=speed*dt*1.75;if(PL.grounded&&!sw&&(st2+=speed*dt)>2.25){st2=0;sfx(wd?'swim':'step')}}else st2=0;const walk=Math.min(1,speed/5.2);u.phase=PL.ph;u.crouch+=(Number(crouch&&!sw)-u.crouch)*Math.min(1,dt*10);u.bob=PL.grounded&&!sw?Math.abs(Math.sin(PL.ph*2))*.035*walk:(sw?Math.sin(t*2)*.018:0);ivo.scale.set(u.viewWidth||u.baseWidth,u.baseHeight*(1-.075*u.crouch),1);u.state=sw?'swim':!PL.grounded?'jump':crouch?'crouch':speed>4.3?'sprint':speed>.15?'walk':'idle';const shouldAnimate=speed>.15||!PL.grounded;if(u.action){if(shouldAnimate){if(!u.action.isRunning())u.action.reset().play()}else if(u.action.isRunning())u.action.stop()}};  const near=()=>{let best=null,bd=1e9;for(const v of V){if(v.npc)continue;let d=Math.hypot(v.x-PL.x,v.z-PL.z);if(v.P.boat){const sn=Math.sin(v.a),cs=Math.cos(v.a),px=PL.x-v.x,pz=PL.z-v.z,tt=Math.max(-13,Math.min(13,px*sn+pz*cs));d=Math.hypot(px-sn*tt,pz-cs*tt)}if(d<(v.P.boat?8:5)&&d<bd){best=v;bd=d}}return best};
  const enter=()=>{if(drive){const v=drive,s=Math.sin(v.a),c=Math.cos(v.a);let ex=v.x+c*(v.P.boat?5:2.4),ez=v.z-s*(v.P.boat?5:2.4);
    if(v.P.boat&&Math.hypot(v.x+40,v.z-(ps0-28))<24){ex=-40;ez=ps0-28}else if(v.P.boat||hf(ex,ez)<.1||blk(ex,ez,.4)){let ok=0;for(let r=4;r<90&&!ok;r+=3)for(let i=0;i<16;i++){const x=v.x+Math.cos(i*.39)*r,z=v.z+Math.sin(i*.39)*r;if(hf(x,z)>.3&&!blk(x,z,.5)){ex=x;ez=z;ok=1;break}}}
    PL.x=ex;PL.z=ez;PL.y=pier(ex,ez)?1.12:hf(ex,ez);PL.vy=0;resetDriverPose();ivo.visible=true;if(!v.P.boat&&Math.abs(v.v)>.5){v.vx=Math.sin(v.a)*v.v;v.vz=Math.cos(v.a)*v.v;v.w=0;v.free=0;v.st=0;v.side=0;v.coast=1;v.loose=1}else v.v=0;drive=null;sfx('board');if(RD.on)RD.au.pause();ODO.save();return}
   const n=near();if(n){drive=n;const isCar=!n.P.boat;ivo.visible=isCar;if(isCar){if(ivo.userData.action)ivo.userData.action.stop();ivo.userData.inVehicle=true}else resetDriverPose();sfx('board');if(RD.on)RD.au.play().catch(()=>{})}};
  const camUp=dt=>{const crouch=!drive?(ivo.userData.crouch||0):0,tg=drive?new T.Vector3(drive.x,drive.P.boat?4:hf(drive.x,drive.z)+1.7,drive.z):new T.Vector3(PL.x,PL.y+1.58-.2*crouch,PL.z),dist=drive?(drive.P.boat?26:8.5):Math.max(3,Math.min(8.5,CM.dist||4.4));if(drive&&Math.abs(drive.v)>2&&CM.idle>1.2){let da=drive.a+Math.PI-CM.yaw;da=Math.atan2(Math.sin(da),Math.cos(da));CM.yaw+=da*Math.min(1,dt*1.6)}CM.idle+=dt;const cp=Math.cos(CM.pitch);let safe=dist;if(!drive){for(let d=.8;d<dist;d+=.28){const x=tg.x+Math.sin(CM.yaw)*cp*d,z=tg.z+Math.cos(CM.yaw)*cp*d;if(blk(x,z,.28)){safe=Math.max(1,d-.38);break}}}const cx=tg.x+Math.sin(CM.yaw)*cp*safe,cz=tg.z+Math.cos(CM.yaw)*cp*safe,cy=Math.max(tg.y+Math.sin(CM.pitch)*safe,hf(cx,cz)+.7,.6);cam.position.set(cx,cy,cz);CR.camFx(dt);cam.lookAt(tg)};/* ===== wanted level: rises on pedestrian/police-vehicle incidents, cools down when you evade ===== */
const WANT_MAX=6;let wanted=0,wantedT=99,wantedLv=-1,wantedKey='';
const PO={cars:POLICE_CARS,officers:POLICE_OFFICERS,active:0,state:'idle',lastSeen:null,lastSeenAt:0,lostTimer:0,searchTimer:0,radarRadius:48,scanT:0,seenNow:false,lastDispatchLevel:0,lastTargetCount:0,dispatchTimer:0,stopTimer:0,standoff:0,resumeTimer:0,reboardTimer:0};
const policeWorldBlocked=(x,z,r=1)=>{if(ABN!==AB.length)abBuild();for(const o of abNear(x,z)){const ca=Math.cos(o.a||0),sa=Math.sin(o.a||0),ox=x-o.x,oz=z-o.z,dx=Math.max(Math.abs(ox*ca-oz*sa)-o.hx,0),dz=Math.max(Math.abs(ox*sa+oz*ca)-o.hz,0);if(dx*dx+dz*dz<r*r)return 1}return 0};
const policeRayBlocked=(x0,z0,x1,z1)=>{const d=Math.hypot(x1-x0,z1-z0),n=Math.max(2,Math.ceil(d/7));for(let i=1;i<n;i++){const q=i/n;if(policeWorldBlocked(x0+(x1-x0)*q,z0+(z1-z0)*q,.24))return 1}return 0};
/* Look-ahead corridor probes: the existing AB OBB list covers building footprints,
   fences, church/structures and the small lamppost colliders. This avoids relying on
   visual meshes alone and keeps the AI's car-sized clearance consistent with physics. */
const policePathBlocked=(x,z,a,distance)=>{const fx=Math.sin(a),fz=Math.cos(a),rx=Math.cos(a),rz=-Math.sin(a),step=1.25;for(let dist=1.1;dist<=distance;dist+=step){const cx=x+fx*dist,cz=z+fz*dist;for(const lane of[-.62,0,.62])if(policeWorldBlocked(cx+rx*lane,cz+rz*lane,.62))return 1}return 0};
const policeAvoidHeading=(u,desired,distance)=>{const bias=u.policeIndex%2?1:-1,previous=Number.isFinite(u.policeAvoidOffset)?u.policeAvoidOffset:0,candidates=[previous,0,bias*.22,-bias*.22,bias*.42,-bias*.42,bias*.68,-bias*.68,bias*.98,-bias*.98,bias*1.35,-bias*1.35,bias*1.8,-bias*1.8,Math.PI];let best=desired,bestScore=1e9,found=0;for(const offset of candidates){const a=desired+offset;if(policePathBlocked(u.x,u.z,a,distance))continue;const score=Math.abs(offset)*1.25+Math.abs(offset-previous)*.38+((Math.sign(offset)!==0&&Math.sign(offset)!==bias)?0.035:0);if(score<bestScore){bestScore=score;best=a;u.policeAvoidOffset=offset;found=1}}if(found){u.policeObstacleBrake=0;return best}u.policeObstacleBrake=1;const fallback=[bias*.5,-bias*.5,bias*.9,-bias*.9,bias*1.35,-bias*1.35];for(const offset of fallback){if(!policePathBlocked(u.x,u.z,desired+offset,Math.max(3.2,distance*.48))){u.policeAvoidOffset=offset;return desired+offset}}return desired};
const policeSpawnPoint=(x,z,i)=>{let best=null,bd=1e9;for(const road of VRDM){const p=road.p||[];for(let j=0;j<p.length-1;j++){const a=p[j],b2=p[j+1],dx=b2[0]-a[0],dz=b2[1]-a[1],l2=dx*dx+dz*dz;if(l2<.01)continue;const q=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2)),px=a[0]+dx*q,pz=a[1]+dz*q,d=Math.hypot(x-px,z-pz);if(d<bd){bd=d;const ll=Math.sqrt(l2);best={x:px,z:pz,dx:dx/ll,dz:dz/ll}}}}if(!best)return{x:x+Math.cos(i*2.4)*42,z:z+Math.sin(i*2.4)*42,a:0};const sign=i%2?1:-1,offset=34+(i%4)*9,sx=best.x-best.dx*sign*offset,sz=best.z-best.dz*sign*offset;return{x:sx,z:sz,a:Math.atan2(x-sx,z-sz)}};
const policeSirenAudio=window.MTA_POLICE_AUDIO&&window.MTA_POLICE_AUDIO.siren?new Audio('data:audio/mpeg;base64,'+window.MTA_POLICE_AUDIO.siren):null,policeMegaphoneAudio=window.MTA_POLICE_AUDIO&&window.MTA_POLICE_AUDIO.megaphone?new Audio('data:audio/mpeg;base64,'+window.MTA_POLICE_AUDIO.megaphone):null;
if(policeSirenAudio){policeSirenAudio.loop=true;policeSirenAudio.preload='auto';policeSirenAudio.volume=0;b.policeSirenAudio=policeSirenAudio}
if(policeMegaphoneAudio){policeMegaphoneAudio.preload='auto';policeMegaphoneAudio.volume=.66;b.policeMegaphoneAudio=policeMegaphoneAudio}
const setWantedUI=()=>{const on=Math.max(0,Math.ceil(wanted-.001));wantedLv=on;starEls.forEach((s,i)=>s.setAttribute('fill',i<on?'#e5242f':'rgba(255,255,255,.3)'))};
const addWanted=a=>{wanted=Math.min(WANT_MAX,wanted+a);wantedT=0;setWantedUI()};
const wantUp=dt=>{if(!started||deathState.active)return;wantedT+=dt;if(Math.max(0,Math.ceil(wanted-.001))!==wantedLv)setWantedUI();
 const px=drive?drive.x:PL.x,pz=drive?drive.z:PL.z,on=wanted>0,key=(on&&wantedT<9?'w':'')+(on&&px>VPX0&&px<VPX1&&pz>VPZ0&&pz<VPZ1?'c':'')+(on?(drive?'v':'p'):'')+(wanted>=2.001?'h':'');
 if(key!==wantedKey){wantedKey=key;bWit.style.display=key.includes('w')?'flex':'none';bCam.style.display=key.includes('c')?'flex':'none';bHang.style.display=key.includes('h')?'flex':'none';bWho.style.display=on?'flex':'none';bWho.firstChild.innerHTML=BADGE[drive?'car':'per']}
 wantedWrap.style.opacity=wanted<=0?'.4':PO.state==='search'?String(.66+.34*Math.abs(Math.sin(performance.now()*.004))):'1';
 pursuitLabel.style.display=on?'block':'none';pursuitLabel.style.color=PO.state==='search'?'#ffcf80':'#ffb1b1';pursuitLabel.textContent=PO.standoff?'POLICE STOP · OFFICERS APPROACH':PO.state==='search'?'SEARCH RADAR · AVOID ZONE':'POLICE PURSUIT · '+PO.active+' UNITS'};
const policeUnitCount=level=>[0,2,2,3,4,4,5][Math.max(0,Math.min(WANT_MAX,level|0))]||0;
const policeOfficersCount=level=>!drive&&level>1?Math.min(4,2+Math.floor((level-2)/2)):0;
const activatePoliceCar=(u,i,px,pz)=>{const p=policeSpawnPoint(px,pz,i);if(u.cd)CR.repair(u);u.x=p.x;u.z=p.z;u.a=p.a;u.v=0;u.vx=u.vz=0;u.w=0;u.loose=0;u.coast=0;u.side=0;u.st=0;u.im=1/2800;u.ii=1/4800;u.policeRecover=0;u.policeRamCooldown=0;u.policeCoastTimer=0;u.policeBrakeWasDown=0;u.policeAimX=undefined;u.policeAimZ=undefined;u.policeVehicleHp=160;u.policeDisabled=0;u.policeShotTimer=.65+i*.21;u.policeActive=1;u.g.visible=true;u.g.userData.policeLights.phase=i*.31};
const deactivatePoliceCar=u=>{u.policeActive=0;u.g.visible=false;u.x=1450+u.policeIndex*22;u.z=1100;u.v=0;u.vx=u.vz=0;u.w=0;u.loose=0;u.coast=0;u.policeCoastTimer=0;u.policeAimX=u.policeAimZ=undefined};
const policeLightsUp=(u,dt)=>{u.g.userData.policeLights.phase+=dt*13;const L=u.g.userData.policeLights,flash=Math.sin(L.phase)>0;L.redMat.emissiveIntensity=flash?3.8:.08;L.blueMat.emissiveIntensity=flash?.08:3.8;L.redGlow.material.opacity=flash?.92:.035;L.blueGlow.material.opacity=flash?.035:.92;L.redGlow.scale.setScalar(flash?3.05:2.35);L.blueGlow.scale.setScalar(flash?2.35:3.05);L.red.visible=L.blue.visible=L.redGlow.visible=L.blueGlow.visible=true};
const policeUp=dt=>{
 if(!started||deathState.active||dt<=0)return;
 const level=Math.max(0,Math.min(WANT_MAX,Math.ceil(wanted-.001)));
 const px=drive?drive.x:PL.x,pz=drive?drive.z:PL.z,pa=drive?drive.a:PL.a;
 const playerSpeed=Math.abs(drive?drive.v:Math.hypot(PL.vx,PL.vz));
 const playerBraking=!!(drive&&!drive.P.boat&&playerSpeed>10.5&&(K.KeyS||K.ArrowDown||K.Space));
 const playerStopped=drive?!drive.P.boat&&playerSpeed<.9:playerSpeed<.28;
 PO.stopTimer=playerStopped?Math.min(2,PO.stopTimer+dt):0;
 if(!PO.standoff&&PO.state!=='search'&&PO.stopTimer>1.15){PO.standoff=1;PO.resumeTimer=0;PO.reboardTimer=0}
 if(PO.standoff&&drive&&playerSpeed>2.3){PO.resumeTimer+=dt;if(PO.resumeTimer>.32){PO.standoff=0;PO.resumeTimer=0;PO.reboardTimer=5.0}}else PO.resumeTimer=0;
 if(!level){
  PO.cars.forEach(u=>{if(u.policeActive)deactivatePoliceCar(u)});
  PO.officers.forEach(a=>{a.policeActive=0;a.weaponEliminated=0;a.policeWeaponHp=100;a.policeShotTimer=1.1+a.policeIndex*.23;a.g.visible=false;a.x=1600+a.policeIndex*3;a.z=1200;a.v=0;a.hit=null});
  PO.active=0;PO.state='idle';PO.lastSeen=null;PO.lastDispatchLevel=0;PO.lastTargetCount=0;PO.dispatchTimer=0;PO.stopTimer=0;PO.standoff=0;PO.resumeTimer=0;PO.reboardTimer=0;PO.lostTimer=PO.searchTimer=0;
  if(policeSirenAudio&&!policeSirenAudio.paused){policeSirenAudio.pause();policeSirenAudio.currentTime=0}
  return;
 }

 /* Two cruisers answer the first call. Further units arrive in measured waves,
    rather than every star instantly creating another pair of cars. */
 const targetCount=policeUnitCount(level);
 if(targetCount!==PO.lastTargetCount){
  PO.lastTargetCount=targetCount;
  PO.dispatchTimer=targetCount>2?9.5:0;
 }
 for(let i=targetCount;i<PO.cars.length;i++)if(PO.cars[i].policeActive)deactivatePoliceCar(PO.cars[i]);
 for(let i=0;i<Math.min(2,targetCount);i++)if(!PO.cars[i].policeActive)activatePoliceCar(PO.cars[i],i,px,pz);
 let count=PO.cars.filter((u,i)=>i<targetCount&&u.policeActive).length;
 if(count<targetCount){
  PO.dispatchTimer-=dt;
  if(PO.dispatchTimer<=0){
   const next=PO.cars.findIndex((u,i)=>i<targetCount&&!u.policeActive);
   if(next>=0){activatePoliceCar(PO.cars[next],next,px,pz);count++;PO.dispatchTimer=10.5}
  }
 }
 PO.active=count;

 if(level>PO.lastDispatchLevel){
  PO.lastDispatchLevel=level;
  if(policeMegaphoneAudio){try{policeMegaphoneAudio.pause();policeMegaphoneAudio.currentTime=0;policeMegaphoneAudio.play().catch(()=>{})}catch(e){}}
 }
 const officerCount=PO.state!=='search'&&(PO.standoff||!drive)?Math.min(4,Math.max(2,2+Math.floor((level-1)/2))):0;
 for(let i=0;i<PO.officers.length;i++){
  const a=PO.officers[i];
  if(i<officerCount){
   if(!a.policeActive){
    if(a.weaponEliminated)continue;
    const carSlot=Math.min(Math.max(0,count-1),Math.floor(i/2)),u=PO.cars[carSlot]||PO.cars[0],side=i%2?1:-1;
    a.policeCarIndex=carSlot;a.policeReturning=0;
    a.x=u.x+Math.cos(u.a)*side*2.6-Math.sin(u.a)*1.2;
    a.z=u.z-Math.sin(u.a)*side*2.6-Math.cos(u.a)*1.2;
    a.a=u.a;a.v=0;a.hit=null;a.policeWeaponHp=100;a.policeShotTimer=1.1+i*.17;a.policeActive=1;a.g.visible=true;
   }else a.policeReturning=0;
  }else if(a.policeActive){a.policeReturning=!!drive||PO.state==='search'}
 }
 if(PO.reboardTimer>0){
  const returning=PO.officers.some(a=>a.policeActive&&a.policeReturning);
  if(!returning)PO.reboardTimer=0;
  else{PO.reboardTimer=Math.max(0,PO.reboardTimer-dt);if(PO.reboardTimer===0)PO.officers.forEach(a=>{if(a.policeActive&&a.policeReturning){a.policeActive=0;a.policeReturning=0;a.g.visible=false;a.x=1600+a.policeIndex*3;a.z=1200;a.v=0}})}
 }

 PO.scanT-=dt;
 if(PO.scanT<=0){
  PO.scanT=.45;let seen=false;
  for(let i=0;i<count;i++){
   const u=PO.cars[i],d=Math.hypot(u.x-px,u.z-pz),range=76+level*6;
   if(u.policeActive&&d<range&&!policeRayBlocked(u.x,u.z,px,pz)){seen=true;break}
  }
  PO.seenNow=seen;
  if(seen){PO.lastSeen={x:px,z:pz};PO.lastSeenAt=t}
 }
 if(PO.state==='idle'){PO.state='chase';PO.lastSeen={x:px,z:pz};PO.lastSeenAt=t;PO.lostTimer=0}
 if(PO.seenNow){PO.state='chase';PO.lostTimer=0;PO.searchTimer=0;PO.radarRadius=42+level*3.5}
 else if(PO.state==='chase'){
  PO.lostTimer+=dt;
  if(PO.lostTimer>5.5){PO.state='search';PO.searchTimer=0;PO.radarRadius=42+level*3.5;if(!PO.lastSeen)PO.lastSeen={x:px,z:pz}}
 }else if(PO.state==='search'){
  PO.searchTimer+=dt;
  if(PO.lastSeen&&Math.hypot(px-PO.lastSeen.x,pz-PO.lastSeen.z)<=PO.radarRadius){
   PO.state='chase';PO.seenNow=true;PO.lostTimer=0;PO.searchTimer=0;PO.lastSeen={x:px,z:pz};
  }else if(PO.searchTimer>20+level*4){wanted=Math.max(0,wanted-dt*.24);if(wanted<.015)wanted=0}
 }

 for(let i=0;i<count;i++){
  const u=PO.cars[i];if(!u.policeActive)continue;
  /* Let the existing OBB collision solver own a police car after impact.
     Do not snap its heading back to the pursuit path on the next frame. */
  if(u.loose){policeLightsUp(u,dt);continue}
  if(u.policeDisabled){u.v=0;u.vx=0;u.vz=0;u.st=0;const L=u.g.userData.policeLights;L.redMat.emissiveIntensity=L.blueMat.emissiveIntensity=0;L.redGlow.material.opacity=L.blueGlow.material.opacity=0;L.red.visible=L.blue.visible=L.redGlow.visible=L.blueGlow.visible=false;continue}
  const pvx=drive?(Number.isFinite(drive.vx)?drive.vx:Math.sin(pa)*playerSpeed):PL.vx;
  const pvz=drive?(Number.isFinite(drive.vz)?drive.vz:Math.cos(pa)*playerSpeed):PL.vz;
  const motion=Math.hypot(pvx,pvz),fx=motion>2?pvx/motion:Math.sin(pa),fz=motion>2?pvz/motion:Math.cos(pa);
  const rightX=fz,rightZ=-fx,d0=Math.hypot(px-u.x,pz-u.z);
  const relX=px-u.x,relZ=pz-u.z,longGap=relX*fx+relZ*fz,lateralGap=relX*rightX+relZ*rightZ;
  const brakeEdge=playerBraking&&!u.policeBrakeWasDown;
  u.policeBrakeWasDown=playerBraking;
  if(brakeEdge&&longGap>0&&longGap<30&&Math.abs(lateralGap)<5&&Math.cos(u.a-pa)>.3)u.policeCoastTimer=.52;
  u.policeCoastTimer=Math.max(0,(u.policeCoastTimer||0)-dt);
  let tx=px,tz=pz;
  if(PO.standoff){
   const lane=i%2?1:-1,row=Math.floor(i/2),back=8.5+row*5.1,side=3.1+row*.65;
   tx=px-fx*back+rightX*lane*side;tz=pz-fz*back+rightZ*lane*side;
  }else if(PO.state==='search'&&PO.lastSeen){
   const sweep=t*.105+i*2.12,radius=PO.radarRadius*(.24+.52*(.5+.5*Math.sin(t*.16+i*1.73)));
   tx=PO.lastSeen.x+Math.cos(sweep)*radius;tz=PO.lastSeen.z+Math.sin(sweep)*radius;
  }else if(drive){
   const role=i%3;
   if(role===0){
    /* Lead cruiser stays in the player's wake and attacks the rear quarter.
       It never tries to win a race by steering in front of the player. */
    const rearGap=playerSpeed>14.5?3.72:4.05,quarter=playerSpeed>14.5?.78:.34;
    tx=px-fx*rearGap+rightX*quarter;
    tz=pz-fz*rearGap+rightZ*quarter;
   }else if(role===1){
    /* Second unit keeps a staggered trailing position; no leapfrog/pass target. */
    const back=playerSpeed>8?8.2:6.8,side=-2.35;
    tx=px-fx*back+rightX*side;tz=pz-fz*back+rightZ*side;
   }else{
    /* Backup units form a loose, spaced pursuit line. */
    const row=Math.floor(i/3),side=(i%2?1:-1)*(3.1+row*.35),back=15.5+row*5.5;
    tx=px-fx*back+rightX*side;tz=pz-fz*back+rightZ*side;
   }
  }
  /* Smooth target motion so steering does not snap between left/right points. */
  const aimBlend=1-Math.exp(-dt*5.5);
  if(!Number.isFinite(u.policeAimX)){u.policeAimX=tx;u.policeAimZ=tz}
  else{u.policeAimX+=(tx-u.policeAimX)*aimBlend;u.policeAimZ+=(tz-u.policeAimZ)*aimBlend}
  const dx=u.policeAimX-u.x,dz=u.policeAimZ-u.z,d=Math.hypot(dx,dz)||.001;
  /* Speed-aware pure pursuit plus a stable obstacle-avoidance corridor.
     It prefers the target line, but bends around building corners and lamp posts. */
  const lookAhead=Math.max(6.5,Math.min(14,5.2+u.v*.43)),rawAim=Math.atan2(dx,dz),aim=PO.standoff?rawAim:policeAvoidHeading(u,rawAim,lookAhead),da=Math.atan2(Math.sin(aim-u.a),Math.cos(aim-u.a));
  const reboarding=PO.reboardTimer>0,coasting=(u.policeCoastTimer||0)>0;
  const alpha=Math.max(-1.3,Math.min(1.3,da));
  const wantedYaw=u.v*(2*Math.sin(alpha)/lookAhead),turnLimit=Math.max(.78,Math.min(2.05,2.05-u.v*.052));
  if(!reboarding&&!coasting){const yaw=Math.max(-turnLimit,Math.min(turnLimit,wantedYaw));u.a+=yaw*dt}
  /* Police keep momentum for half a second when the player brakes hard, then
     smoothly brake/reacquire instead of instantly matching the player's speed. */
  const max=PO.state==='search'?7.2:19.8+Math.min(2.8,level*.4);
  let desired=reboarding?0:PO.standoff?Math.min(5.2,Math.max(0,(d-1.65)*.82)):PO.state==='search'?Math.min(max,Math.max(3.2,d*.34)):Math.min(max,Math.max(4.2,playerSpeed+(level>=3?2.8:2.4)));
  if(u.policeObstacleBrake)desired=Math.min(desired,5.2);
  if(coasting)u.v=Math.max(0,u.v-.72*dt);
  else{const delta=desired-u.v,rate=delta>0?(PO.standoff||reboarding?3.8:5.4):(PO.standoff||reboarding?7.4:5.8);u.v+=Math.max(-rate*dt,Math.min(rate*dt,delta))}
  const nx=u.x+Math.sin(u.a)*u.v*dt,nz=u.z+Math.cos(u.a)*u.v*dt;
  if(!policeWorldBlocked(nx,nz,1.2)){u.x=nx;u.z=nz}
  else{
   let moved=false;
   for(const offset of [.48,-.48,.9,-.9,1.35,-1.35]){
    const aa=u.a+offset,cx=u.x+Math.sin(aa)*u.v*dt,cz=u.z+Math.cos(aa)*u.v*dt;
    if(!policeWorldBlocked(cx,cz,1.05)){u.a=aa;u.x=cx;u.z=cz;moved=true;break}
   }
   if(!moved)u.v=Math.max(0,u.v-5.8*dt);
  }
  u.vx=Math.sin(u.a)*u.v;u.vz=Math.cos(u.a)*u.v;u.st=Math.max(-1,Math.min(1,da));
  /* Police cars use the shared SAT OBB solver. Keep its exact contact result:
     an impact with a wall, pole, traffic car or another cruiser must never be
     interpreted as damage to the player's health. */
  const policeImpact=CR.after(u,dt,true);
  const policeActuallyHitPlayer=!!(drive&&!drive.P.boat&&policeImpact&&policeImpact.other===drive);
  if(policeActuallyHitPlayer){
   const closing=Math.max(0,policeImpact.closing||0);
   const hard=playerSpeed>15.5&&closing>4.5;
   applyPoliceImpactDamage(policeImpact,level,hard);
  }
  if(u.loose){policeLightsUp(u,dt);continue}
  policeLightsUp(u,dt);
  policeShootFromCruiser(u,dt,level);
 }
 for(const a of PO.officers)policeShootFromOfficer(a,dt,level);
 if(policeSirenAudio){
  let near=1e9;for(let i=0;i<count;i++){const u=PO.cars[i];near=Math.min(near,Math.hypot(u.x-px,u.z-pz))}
  const vol=PO.state==='search'?.018:Math.max(.012,.085*(1-Math.min(1,near/170)));
  policeSirenAudio.volume=vol;
  if(near<175&&policeSirenAudio.paused)policeSirenAudio.play().catch(()=>{});
  if(near>=190&&!policeSirenAudio.paused)policeSirenAudio.pause();
 }
};
const HEALTH_MAX=100;let health=HEALTH_MAX,lastDamageAt=-9999,deathState={active:false,time:0,target:null,from:null};
const setHealthUI=()=>{const q=Math.max(0,Math.min(1,health/HEALTH_MAX));hpFill.style.width=(q*100)+'%';hpFill.style.background=q>.55?'linear-gradient(90deg,#47c978,#9be66b)':q>.25?'linear-gradient(90deg,#d7a733,#ffd56b)':'linear-gradient(90deg,#b92b2b,#ff625b)';hpText.textContent=Math.ceil(health)+'%';hpWrap.setAttribute('aria-label','Health '+Math.ceil(health)+' percent')};
const startDeath=()=>{if(deathState.active)return;if(policeSirenAudio){policeSirenAudio.pause();policeSirenAudio.currentTime=0}if(policeMegaphoneAudio)policeMegaphoneAudio.pause();deathState={active:true,time:0,target:drive?new T.Vector3(drive.x,drive.P.boat?4:hf(drive.x,drive.z)+.5,drive.z):new T.Vector3(PL.x,PL.y+.4,PL.z),from:cam.position.clone()};started=0;for(const k in K)K[k]=0;saveClock=0;hpWrap.style.display='none';wantedWrap.style.display='none';hud.style.opacity='0';pr.style.opacity='0';ov.style.display='none';deathTitle.style.opacity='0';deathHint.style.opacity='0';deathTitle.style.transform='translateY(14px)';respawnBtn.hidden=true;deathLayer.style.display='flex';cv.style.transition='filter 3.1s ease';cv.style.filter='grayscale(1) contrast(1.28) brightness(.68) blur(1.2px)';b.focus();if(document.exitPointerLock)document.exitPointerLock()};
let lastPoliceCrimeAt=-9999;const applyCrashDamage=(speed,impulse,crime={})=>{if(!started||deathState.active)return;
 if(crime.pedestrian){/* Hitting a person is a wanted event, never vehicle/player self-damage. */if(crime.pedestrianWanted)addWanted(Math.min(1.35,.9+Math.max(0,speed-8)*.025));return}
 /* Health changes only after the SAT solver reports a real contact with a
    static obstacle or another vehicle AND meaningful closing speed. Vehicle
    speed, steering, drift, ordinary braking and blocked movement are not hits. */
 if(!crime.actualImpact||!Number.isFinite(impulse)||impulse<4.25)return;
 if(crime.policeHit){const crimeNow=performance.now();if(crimeNow-lastPoliceCrimeAt>1350){lastPoliceCrimeAt=crimeNow;addWanted(.95+Math.min(.5,Math.max(0,impulse-3)*.035))}}
 const now=performance.now();if(now-lastDamageAt<460)return;lastDamageAt=now;
 const damage=Math.min(28,Math.max(1,Math.pow(Math.max(0,impulse-3.35),1.22)*1.65));health=Math.max(0,health-damage);setHealthUI();try{damageFlash.animate([{opacity:.48},{opacity:0}],{duration:260,easing:'ease-out'});hpWrap.animate([{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'translateX(0)'}],{duration:230})}catch(e){}if(health<=0)startDeath()};
let lastPoliceImpactAt=-9999;const applyPoliceImpactDamage=(impact,level,hard=false)=>{if(!drive||drive.P.boat||!impact||impact.other!==drive||!Number.isFinite(impact.closing)||impact.closing<(hard?2.0:5.4))return;const closing=impact.closing,now=performance.now();if(now-lastPoliceImpactAt<(hard?1700:1300)||now-lastDamageAt<460)return;lastPoliceImpactAt=now;lastDamageAt=now;const damage=Math.min(hard?13:8,Math.max(2.5,(closing-4.5)*.42+level*.35+(hard?Math.max(0,closing-3)*.72:0)));health=Math.max(0,health-damage);setHealthUI();try{damageFlash.animate([{opacity:hard?.58:.42},{opacity:0}],{duration:hard?360:260,easing:'ease-out'});hpWrap.animate([{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'translateX(0)'}],{duration:220})}catch(e){}if(health<=0)startDeath()};

/* ===== 9mm pistol: shared PC/touch input, center-screen hitscan, finite ammo and police return fire ===== */
const PISTOL={mag:12,damageOfficer:38,damageCar:19,range:88,interval:.285,reload:1.28,reserveStart:96};
const weaponState={ammo:PISTOL.mag,reserve:PISTOL.reserveStart,reloadTimer:0,shotTimer:0,flashTimer:0,hitTimer:0,aim:0,aimToggle:0,recoil:0,lastCrimeAt:-9999,lastBulletDamageAt:-9999,emptyAt:-9999};
const weaponRay=new T.Raycaster(),weaponNdc=new T.Vector2();weaponRay.far=PISTOL.range;
const weaponTracers=[],weaponFlashes=[];let weaponTracerIndex=0,weaponFlashIndex=0;
for(let i=0;i<14;i++){const geo=new T.BufferGeometry(),pos=new Float32Array(6);geo.setAttribute('position',new T.BufferAttribute(pos,3));const mat=new T.LineBasicMaterial({color:0xffdfa1,transparent:true,opacity:0,depthWrite:false,toneMapped:false});const line=new T.Line(geo,mat);line.visible=false;line.frustumCulled=false;sc.add(line);weaponTracers.push({line,life:0,max:.11})}
for(let i=0;i<8;i++){const spr=new T.Sprite(new T.SpriteMaterial({map:GTX,color:0xffb35d,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false,toneMapped:false,opacity:0}));spr.visible=false;spr.scale.set(.6,.6,1);sc.add(spr);weaponFlashes.push({spr,life:0,max:.075})}
const weaponUpdateHUD=()=>{ammoReadout.textContent=weaponState.ammo+' / '+weaponState.reserve;ammoStatus.textContent=weaponState.reloadTimer>0?'RELOADING':weaponState.aim>.5?'AIMING · 9MM':'SEMI-AUTO · '+(drive?'DRIVE-BY':'SIDEARM');ammoReadout.style.color=weaponState.ammo<=2?'#ff8b79':'#fff';ammoStatus.style.color=weaponState.reloadTimer>0?'#ffd27b':'#9eb2c7'};
const weaponReset=()=>{weaponState.ammo=PISTOL.mag;weaponState.reserve=PISTOL.reserveStart;weaponState.reloadTimer=0;weaponState.shotTimer=0;weaponState.flashTimer=0;weaponState.hitTimer=0;weaponState.aim=0;weaponState.aimToggle=0;weaponState.recoil=0;weaponUpdateHUD()};
const weaponReload=()=>{if(!started||deathState.active||weaponState.reloadTimer>0||weaponState.ammo>=PISTOL.mag||weaponState.reserve<=0)return;weaponState.reloadTimer=PISTOL.reload;sfx('click');noise(.12,{type:'bandpass',f:1800,f2:650,q:2,v:.095,a:.006});weaponUpdateHUD()};
const weaponOwner=o=>{for(let n=o;n;n=n.parent)if(n.userData&&n.userData.weaponEntity)return n.userData.weaponEntity;return null};
const weaponStaticBlocked=(from,to)=>{const dx=to.x-from.x,dz=to.z-from.z,d=Math.hypot(dx,dz),steps=Math.max(2,Math.ceil(d/1.2));for(let i=1;i<steps;i++){const q=i/steps,x=from.x+dx*q,z=from.z+dz*q;for(const o of abNear(x,z)){const ca=Math.cos(o.a||0),sa=Math.sin(o.a||0),ox=x-o.x,oz=z-o.z,ex=Math.abs(ox*ca-oz*sa)-o.hx,ez=Math.abs(ox*sa+oz*ca)-o.hz;if(ex<.16&&ez<.16)return 1}}return 0};
const weaponMuzzleWorld=()=>{ivo.updateMatrixWorld(true);return playerPistol.localToWorld(new T.Vector3(0,.025,.47))};
const weaponTracer=(from,to,police=false)=>{const q=weaponTracers[weaponTracerIndex++%weaponTracers.length],a=q.line.geometry.attributes.position.array;a[0]=from.x;a[1]=from.y;a[2]=from.z;a[3]=to.x;a[4]=to.y;a[5]=to.z;q.line.geometry.attributes.position.needsUpdate=true;q.line.geometry.computeBoundingSphere();q.line.material.color.setHex(police?0xff624f:0xffdfa1);q.line.material.opacity=.92;q.life=q.max;q.line.visible=true};
const weaponFlash=(p,police=false)=>{const q=weaponFlashes[weaponFlashIndex++%weaponFlashes.length];q.spr.position.copy(p);q.spr.material.color.setHex(police?0xff654b:0xffc66b);q.spr.material.opacity=.95;q.spr.scale.setScalar(police?.58:.48);q.life=q.max;q.spr.visible=true};
const weaponPlayerTarget=()=>new T.Vector3(drive?drive.x:PL.x,drive?hf(drive.x,drive.z)+1.05:PL.y+1.12,drive?drive.z:PL.z);
const applyPlayerGunDamage=damage=>{const now=performance.now();if(!started||deathState.active||now-weaponState.lastBulletDamageAt<520)return;weaponState.lastBulletDamageAt=now;lastDamageAt=now;health=Math.max(0,health-damage);setHealthUI();sfx('hurt');try{damageFlash.animate([{opacity:.48},{opacity:0}],{duration:280,easing:'ease-out'});hpWrap.animate([{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'translateX(0)'}],{duration:220})}catch(e){}if(health<=0)startDeath()};
const policeBulletShot=(origin,target,range,spread,damage)=>{const to=target.clone().sub(origin),distance=to.length();if(distance>range||distance<3||weaponStaticBlocked(origin,target))return 0;const dir=to.normalize();dir.x+=(Math.random()-.5)*spread;dir.y+=(Math.random()-.5)*spread*.7;dir.z+=(Math.random()-.5)*spread;dir.normalize();const along=target.clone().sub(origin).dot(dir);let end=origin.clone().addScaledVector(dir,Math.min(range,Math.max(7,along)));const closest=origin.clone().addScaledVector(dir,along),radius=drive?1.35:.62,hit=along>0&&along<range&&closest.distanceTo(target)<radius;if(hit){end=closest;applyPlayerGunDamage(damage)}weaponTracer(origin,end,true);weaponFlash(origin,true);return hit?1:0};
const policeShootFromCruiser=(u,dt,level)=>{if(!u.policeActive||u.policeDisabled||PO.state!=='chase'||PO.standoff||level<2)return;const shooters=Math.min(2,Math.max(1,level-1));if(u.policeIndex>=shooters)return;u.policeShotTimer=(u.policeShotTimer||0)-dt;if(u.policeShotTimer>0)return;u.policeShotTimer=1.18+Math.random()*.58+(u.policeIndex*.18);const target=weaponPlayerTarget(),distance=Math.hypot(target.x-u.x,target.z-u.z);if(distance>54||distance<7)return;const side=(target.x-u.x)*Math.cos(u.a)-(target.z-u.z)*Math.sin(u.a)>=0?1:-1,origin=new T.Vector3(u.x+Math.cos(u.a)*side*.87+Math.sin(u.a)*.32,hf(u.x,u.z)+1.14,u.z-Math.sin(u.a)*side*.87+Math.cos(u.a)*.32);if(policeRayBlocked(origin.x,origin.z,target.x,target.z))return;const spread=.025+distance*.00125;policeBulletShot(origin,target,62,spread,4.5+Math.min(2,level*.18))};
const policeShootFromOfficer=(a,dt,level)=>{if(!a.policeActive||a.hit||PO.state!=='chase'||PO.standoff||level<3)return;a.policeShotTimer=(a.policeShotTimer||1)-dt;if(a.policeShotTimer>0)return;a.policeShotTimer=1.55+Math.random()*.8;const target=weaponPlayerTarget(),distance=Math.hypot(target.x-a.x,target.z-a.z);if(distance>34||distance<3)return;const origin=new T.Vector3(a.x+Math.sin(a.a)*.28,hf(a.x,a.z)+1.38,a.z+Math.cos(a.a)*.28);if(policeRayBlocked(origin.x,origin.z,target.x,target.z))return;const spread=.04+distance*.002;policeBulletShot(origin,target,38,spread,4.0+Math.min(1.5,level*.12))};
const firePlayerPistol=()=>{if(!started||deathState.active||drive&&drive.P.boat||weaponState.reloadTimer>0||weaponState.shotTimer>0)return;if(weaponState.ammo<=0){const now=performance.now();if(now-weaponState.emptyAt>420){weaponState.emptyAt=now;sfx('click')}weaponReload();return}weaponState.ammo--;weaponState.shotTimer=PISTOL.interval;weaponState.flashTimer=.055;weaponState.recoil=1;sfx('shot');weaponUpdateHUD();
 cam.updateMatrixWorld(true);const speed=drive?Math.abs(drive.v):Math.hypot(PL.vx,PL.vz),spread=(weaponState.aim>.5?.0028:.008+Math.min(.012,speed*.00042))+weaponState.recoil*.0035;weaponNdc.set((Math.random()-.5)*spread,(Math.random()-.5)*spread);weaponRay.setFromCamera(weaponNdc,cam);weaponRay.far=PISTOL.range;
 const roots=[];for(const u of PO.cars)if(u.policeActive&&!u.policeDisabled&&u.g.visible){u.g.updateMatrixWorld(true);roots.push(u.g)}for(const a of PO.officers)if(a.policeActive&&a.g.visible){a.g.updateMatrixWorld(true);roots.push(a.g)}
 const muzzle=weaponMuzzleWorld(),hits=weaponRay.intersectObjects(roots,true);let target=null,hitPoint=weaponRay.ray.origin.clone().addScaledVector(weaponRay.ray.direction,PISTOL.range);
 for(const hit of hits){const owner=weaponOwner(hit.object);if(!owner)continue;if(weaponStaticBlocked(muzzle,hit.point))break;target=owner;hitPoint=hit.point;break}
 weaponTracer(muzzle,hitPoint,false);weaponFlash(muzzle,false);if(target){weaponState.hitTimer=.16;weaponCrosshair.style.color='#ff5b56';const now=performance.now();if(now-weaponState.lastCrimeAt>1100){weaponState.lastCrimeAt=now;addWanted(.85)}if(target.police){if(target.k==='person'){target.policeWeaponHp=Math.max(0,(target.policeWeaponHp===undefined?100:target.policeWeaponHp)-PISTOL.damageOfficer);if(!target.hit){const dir=weaponRay.ray.direction;target.hit={t:0,vx:dir.x*2.15,vz:dir.z*2.15,roll:(Math.random()<.5?-1:1)*.86,pitch:.24,yaw:Math.atan2(dir.x,dir.z),homeA:target.a};target.walk=0;target.v=0}if(target.policeWeaponHp<=0){target.policeActive=0;target.weaponEliminated=1;target.g.visible=false}}else if(target.police){target.policeVehicleHp=Math.max(0,(target.policeVehicleHp===undefined?160:target.policeVehicleHp)-PISTOL.damageCar);if(target.policeVehicleHp<=0){target.policeDisabled=1;target.v=0;target.vx=target.vz=0;target.loose=0;target.st=0}}} }
};
const weaponUp=dt=>{if(weaponState.reloadTimer>0){weaponState.reloadTimer=Math.max(0,weaponState.reloadTimer-dt);if(weaponState.reloadTimer===0){const need=PISTOL.mag-weaponState.ammo,take=Math.min(need,weaponState.reserve);weaponState.ammo+=take;weaponState.reserve-=take;sfx('click');weaponUpdateHUD()}}
 const aimHeld=!!(K.MouseRight||K.KeyK||weaponState.aimToggle),targetAim=aimHeld&&!(drive&&drive.P.boat)?1:0;weaponState.aim+=(targetAim-weaponState.aim)*Math.min(1,dt*10);weaponState.shotTimer=Math.max(0,weaponState.shotTimer-dt);weaponState.recoil=Math.max(0,weaponState.recoil-dt*5.8);weaponState.hitTimer=Math.max(0,weaponState.hitTimer-dt);weaponState.flashTimer=Math.max(0,weaponState.flashTimer-dt);
 const baseFov=65,wantFov=baseFov-8*weaponState.aim;if(Math.abs(cam.fov-wantFov)>.05){cam.fov+=(wantFov-cam.fov)*Math.min(1,dt*9);cam.updateProjectionMatrix()}
 if(playerPistol){cam.updateMatrixWorld(true);playerPistol.visible=!(drive&&drive.P.boat);if(playerPistol.visible){const d=cam.getWorldDirection(new T.Vector3()),yaw=Math.atan2(d.x,d.z),base=drive?drive.a:PL.a,reloadPhase=weaponState.reloadTimer>0?1-weaponState.reloadTimer/PISTOL.reload:0,reloadDip=weaponState.reloadTimer>0?Math.sin(reloadPhase*Math.PI)*.24:0;playerPistol.rotation.y=Math.atan2(Math.sin(yaw-base),Math.cos(yaw-base));playerPistol.rotation.x=-Math.asin(Math.max(-.8,Math.min(.8,d.y)))-weaponState.recoil*.045;playerPistol.position.set(.34,(drive?.82:1.26)-reloadDip,.24);pistolSlide.position.z=.12-weaponState.recoil*.045;pistolMagazine.position.y=-.242-(weaponState.reloadTimer>0&&reloadPhase<.48?Math.sin(Math.min(1,reloadPhase/.48)*Math.PI)*.17:0);pistolFlash.visible=weaponState.flashTimer>0;pistolFlash.material.opacity=Math.min(1,weaponState.flashTimer/.055)}}
 weaponCrosshair.style.display=started&&!deathState.active?'flex':'none';weaponCrosshair.style.width=(34-9*weaponState.aim)+'px';weaponCrosshair.style.height=(34-9*weaponState.aim)+'px';if(weaponState.hitTimer<=0)weaponCrosshair.style.color='#fff';ammoHud.style.display=started&&!deathState.active?'block':'none';if(K.MouseLeft||K.KeyJ)firePlayerPistol();
 for(const q of weaponTracers){if(q.life>0){q.life-=dt;q.line.material.opacity=Math.max(0,q.life/q.max*.92);if(q.life<=0)q.line.visible=false}}
 for(const q of weaponFlashes){if(q.life>0){q.life-=dt;q.spr.material.opacity=Math.max(0,q.life/q.max*.95);q.spr.scale.setScalar(.42+(.075-q.life)*6);if(q.life<=0)q.spr.visible=false}}
};
const weaponSyncReset=()=>{weaponReset();weaponCrosshair.style.display='none';ammoHud.style.display='none';};

const updateDeath=dt=>{if(!deathState.active)return;deathState.time+=dt;const u=Math.min(1,deathState.time/3.1),ease=1-Math.pow(1-u,3),target=deathState.target,climb=Math.min(18,Math.max(0,deathState.time-3.1)*1.6),goal=new T.Vector3(target.x+Math.sin(deathState.time*.22)*.65,target.y+48+climb,target.z+Math.cos(deathState.time*.22)*.65);cam.position.copy(deathState.from).lerp(goal,ease);cam.up.set(0,Math.cos(ease*Math.PI/2),-Math.sin(ease*Math.PI/2)).normalize();cam.lookAt(target);const fade=Math.max(0,Math.min(1,(deathState.time-1)/1.45));deathTitle.style.opacity=String(fade);deathTitle.style.transform='translateY('+(14*(1-fade))+'px)';deathHint.style.opacity=String(Math.max(0,Math.min(1,(deathState.time-.7)/1.2)));if(deathState.time>=4.4)respawnBtn.hidden=false};
const respawnGame=()=>{if(!deathState.active||respawnBtn.hidden)return;deathState.active=false;weaponSyncReset();health=HEALTH_MAX;wanted=0;wantedT=99;setWantedUI();lastDamageAt=-9999;if(drive){drive.v=0;drive.side=0;drive.st=0}resetDriverPose();drive=null;ivo.visible=true;PL.x=0;PL.z=326;PL.y=hf(0,326);PL.vy=0;PL.a=Math.PI;PL.ph=0;CM.yaw=0;CM.pitch=.3;CM.dist=4.4;CM.idle=9;PL.vx=PL.vz=0;PL.grounded=true;cam.up.set(0,1,0);deathLayer.style.display='none';hud.style.opacity='1';pr.style.opacity='1';cv.style.transition='filter .6s ease';cv.style.filter='contrast(1.06) saturate(1.15)';setHealthUI();lock();setTimeout(()=>{if(cv.isConnected)cv.style.transition=''},700)};
respawnBtn.addEventListener('pointerdown',e=>{if(!deathState.active||respawnBtn.hidden)return;e.preventDefault();e.stopPropagation();respawnGame()});const deathKey=e=>{if(!deathState.active)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();if(deathState.time>=4.4)respawnGame()}};document.addEventListener('keydown',deathKey,true);setHealthUI();  const act=()=>document.pointerLockElement===cv||document.activeElement===b;
  const lock=()=>{if(deathState.active)return;started=1;ov.style.display='none';hpWrap.style.display='flex';wantedWrap.style.display='flex';ammoHud.style.display='block';weaponCrosshair.style.display='flex';setHealthUI();setWantedUI();weaponUpdateHUD();b.focus();cv.requestPointerLock&&cv.requestPointerLock();saveGame()};
const SAVE_KEY='mta_save',hasSave=()=>{try{const d=JSON.parse(localStorage.getItem(SAVE_KEY));return !!d&&Number.isFinite(d.px)&&Number.isFinite(d.pz)&&Number.isFinite(d.pa)}catch(e){return false}};
const saveGame=()=>{if(!started)return;const i=drive?V.indexOf(drive):-1,ride=i>=0?{x:drive.x,z:drive.z,a:drive.a,v:drive.v,side:Number.isFinite(drive.side)?drive.side:0}:null;try{localStorage.setItem(SAVE_KEY,JSON.stringify({px:PL.x,pz:PL.z,py:PL.y,pa:PL.a,cy:CM.yaw,cp:CM.pitch,cd:CM.dist,hp:health,trip:ODO.trip,vi:i,ride}))}catch(e){}};
const restoreGame=()=>{try{const d=JSON.parse(localStorage.getItem(SAVE_KEY));if(!d||!Number.isFinite(d.px)||!Number.isFinite(d.pz)||!Number.isFinite(d.pa))return false;PL.x=d.px;PL.z=d.pz;PL.y=Number.isFinite(d.py)?d.py:hf(d.px,d.pz);PL.vy=0;PL.a=d.pa;CM.yaw=Number.isFinite(d.cy)?d.cy:0;CM.pitch=Number.isFinite(d.cp)?d.cp:.3;CM.dist=Number.isFinite(d.cd)?Math.max(3,Math.min(8.5,d.cd)):4.4;PL.vx=PL.vz=0;PL.grounded=true;ODO.trip=Number.isFinite(d.trip)?d.trip:0;health=Number.isFinite(d.hp)?Math.max(1,Math.min(HEALTH_MAX,d.hp)):HEALTH_MAX;setHealthUI();drive=null;ivo.visible=true;if(Number.isInteger(d.vi)&&d.vi>=0&&d.vi<V.length&&d.ride){const v=V[d.vi],r=d.ride;if(v&&!v.npc&&Number.isFinite(r.x)&&Number.isFinite(r.z)&&Number.isFinite(r.a)&&Number.isFinite(r.v)){v.x=r.x;v.z=r.z;v.a=r.a;v.v=r.v;v.side=Number.isFinite(r.side)?r.side:0;drive=v;ivo.visible=false}}return true}catch(e){return false}};
const newGame=()=>{try{localStorage.removeItem(SAVE_KEY)}catch(e){}weaponSyncReset();drive=null;ivo.visible=true;PL.x=0;PL.z=326;PL.y=hf(0,326);PL.vy=0;PL.a=Math.PI;PL.ph=0;CM.yaw=0;CM.pitch=.3;CM.dist=4.4;CM.idle=9;PL.vx=PL.vz=0;PL.grounded=true;ODO.trip=0;health=HEALTH_MAX;wanted=0;wantedT=99;setHealthUI();saveClock=0;lock()};
const continueGame=()=>{if(!restoreGame())return;saveClock=0;lock()};
const showStartMenu=()=>{ov.style.display='flex';ov.style.background='radial-gradient(ellipse at 50% 120%,rgba(255,60,150,.55),rgba(60,20,120,.84) 46%,rgba(8,4,24,.97) 82%)';ov.style.backdropFilter='blur(10px)';ov.innerHTML='<div style="font:900 clamp(28px,5vw,46px) Segoe UI,sans-serif;letter-spacing:.08em;text-shadow:0 5px 22px rgba(0,0,0,.8)"><span style="background:linear-gradient(180deg,#fff,#ffb3dc 45%,#ff6fb5 75%,#ff9a3c);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;filter:drop-shadow(0 4px 22px rgba(255,60,160,.5))">MARIO THEFT AUTO</span></div><p style="color:#ffd6ec">Choose how to play</p>';const row=h('div',{class:'gta-menu',style:'display:flex;gap:12px;justify-content:center;flex-wrap:wrap'}),fresh=h('button',{class:'b big',onclick:newGame},'New Game'),resume=h('button',{class:'b big',onclick:continueGame},'Continue');resume.disabled=!hasSave();if(resume.disabled){resume.style.opacity='.45';resume.title='No saved game yet'}row.append(fresh,resume,h('button',{class:'b big',onclick:()=>gfxUI()},'⚙ Graphics'));ov.append(row);ov.append(h('div',{class:'mtaHelp',style:'max-width:min(90vw,680px);font:500 13px/1.5 Segoe UI,sans-serif;color:#ffd6ec;opacity:.9;margin-top:6px;text-align:center'},window.DEVICE?window.DEVICE.help():''));if(resume.disabled)ov.append(h('small',{style:'color:#d5d9e2'},'Start a new game to create your first save.'))};
  document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==cv){K.MouseLeft=0;K.MouseRight=0}if(!b.dead&&started&&document.pointerLockElement!==cv&&ov.style.display!=='flex'){saveGame();msg('Пауза','Кликнете, за да продължите.','▶ Продължи',lock);ov.append(h('button',{class:'b big',style:'margin-top:8px',onclick:e=>{e.stopPropagation();gfxUI()}},'⚙ Graphics'))}});
  const RD={on:0,au:null};
  const radio=on=>{RD.on=on;if(on){if(!RD.au){const d=document.getElementById('radiomp3');RD.au=new Audio('data:audio/mpeg;base64,'+d.textContent.trim());RD.au.loop=true;RD.au.volume=.85;b.radioFr=RD.au}RD.au.play().catch(()=>{})}else RD.au&&RD.au.pause()};
  document.addEventListener('keydown',e=>{if(b.dead||!act())return;K[e.code]=1;if(e.code==='KeyX'&&started&&!e.repeat)weaponReload();if(e.code==='KeyQ'&&started&&!e.repeat)weaponState.aimToggle=weaponState.aimToggle?0:1;if(e.code==='KeyM'&&started)mpBig=!mpBig;if(e.code==='KeyG'&&started)gpsNext();if(e.code==='KeyN'&&started){TOD.t=(TOD.t+.125)%1;TOD.paint=1}if(e.code==='KeyR'&&drive&&started)radio(!RD.on);if(e.code==='KeyT'&&drive&&started)ODO.trip=0;if(e.code==='KeyY'&&drive&&started)CR.repair(drive);if(e.code==='KeyF'&&started)enter();if(e.code==='KeyH'&&drive)sfx('horn');if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()});
  document.addEventListener('keyup',e=>{K[e.code]=0});
  document.addEventListener('mousedown',e=>{if(!started||deathState.active||document.pointerLockElement!==cv)return;if(e.button===0){K.MouseLeft=1;e.preventDefault()}else if(e.button===2){K.MouseRight=1;e.preventDefault()}});
  document.addEventListener('mouseup',e=>{if(e.button===0)K.MouseLeft=0;if(e.button===2)K.MouseRight=0});
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('mousemove',e=>{if(e.buttons===0&&document.pointerLockElement!==cv){K.MouseLeft=0;K.MouseRight=0}});
  b.addEventListener('mousemove',e=>{if(document.pointerLockElement===cv||e.buttons&1){CM.yaw-=e.movementX*.0026;CM.pitch=Math.max(-.15,Math.min(1.25,CM.pitch+e.movementY*.0026));CM.idle=0}});b.addEventListener('wheel',e=>{if(!started||drive||deathState.active)return;e.preventDefault();e.stopPropagation();CM.dist=Math.max(3,Math.min(8.5,(CM.dist||4.4)+Math.sign(e.deltaY)*.45))},{passive:false});
  let last=performance.now();
  /* ===== РЕАЛИСТИЧНИ ОБЛАЦИ, НЕБЕ И ТРЕВА С ФИЗИКА ===== */
  const LOWQ=(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4||!!(window.DEVICE&&window.DEVICE.phone);
  /* --- по-богато небе: по-гъст купол с градиент и слънчев ореол --- */
  {const g2=new T.SphereGeometry(1600,48,24);g2.setAttribute('color',new T.BufferAttribute(new Float32Array(g2.attributes.position.count*3),3));skyM.geometry.dispose();skyM.geometry=g2}
  const sunG=new T.Sprite(new T.SpriteMaterial({map:GTX,color:0xffb070,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false,toneMapped:false,opacity:0}));sunG.scale.set(2600,2600,1);sc.add(sunG);
  /* --- облаци: процедурен шейдър (два слоя) върху купол около камерата, осветен от слънцето --- */
  const CU={uTime:{value:0},uSunDir:{value:new T.Vector3(0,1,0)},uLit:{value:new T.Color(0xffffff)},uShade:{value:new T.Color(0x8f9db8)},uOp:{value:.95},uCover:{value:.5},uWind:{value:new T.Vector2(1,.35)},uLow:{value:LOWQ?1:0}};
  const cloudDome=new T.Mesh(new T.SphereGeometry(700,32,16,0,Math.PI*2,0,Math.PI/2),new T.ShaderMaterial({uniforms:CU,transparent:true,depthWrite:false,side:T.BackSide,fog:false,
   vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:`precision highp float;varying vec3 vW;uniform float uTime,uOp,uCover,uLow;uniform vec3 uSunDir,uLit,uShade;uniform vec2 uWind;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.2);a*=.5;if(i>=3&&uLow>.5)break;}return s;}
void main(){vec3 dir=normalize(vW-cameraPosition);if(dir.y<.015)discard;float hz=smoothstep(.015,.2,dir.y);
vec2 pA=(cameraPosition.xz+dir.xz*(480./dir.y))*.0011+uWind*uTime*.0016;
float d=fbm(pA);float aA=smoothstep(uCover,uCover+.28,d)*uOp;
vec2 sd=normalize(uSunDir.xz+vec2(1e-4))*.035;float d2=fbm(pA+sd);float lit=clamp(.55+(d-d2)*5.5,0.,1.);
float edge=aA*(1.-smoothstep(uCover+.28,uCover+.62,d));float sg=pow(max(dot(dir,uSunDir),0.),4.);
vec3 cA=mix(uShade,uLit,lit)+uLit*edge*.4*sg;
float aB=0.;vec3 cB=mix(uShade,uLit,.8);
if(uLow<.5){vec2 pB=(cameraPosition.xz+dir.xz*(1100./dir.y))*vec2(.00035,.0011)+uWind*uTime*.0009;aB=smoothstep(.45,.85,fbm(pB*vec2(1.,3.)))*.42*uOp;}
float a=1.-(1.-aA)*(1.-aB);vec3 col=(cA*aA+cB*aB*(1.-aA))/max(aA+aB*(1.-aA),1e-3);
gl_FragColor=vec4(col,a*hz);
#include <encodings_fragment>
}`}));
  cloudDome.frustumCulled=false;cloudDome.renderOrder=-1;sc.add(cloudDome);cl.visible=false;
  const CL={lD:new T.Color(0xfffaf0),lDu:new T.Color(0xff8c60),lN:new T.Color(0x55608c),sD:new T.Color(0x8f9db8),sDu:new T.Color(0x6b3f6e),sN:new T.Color(0x0d0b22)};
  const cloudColors=(day,night,dusk)=>{CU.uLit.value.copy(CL.lN).lerp(CL.lD,day).lerp(CL.lDu,dusk*.9);CU.uShade.value.copy(CL.sN).lerp(CL.sD,day).lerp(CL.sDu,dusk*.85);CU.uCover.value=.5+.07*Math.sin(TOD.t*37);CU.uOp.value=.95-.2*night};
  /* --- трева: инстансирани стръкове с вятър, отместване от играча/коли и възстановяване --- */
  const GR=(()=>{
   /* ===== REALISTIC GRASS =====
      curved, tapered, multi-segment blades with baked ambient occlusion + per-blade colour variation,
      two streamed density layers (tall meadow + dense short undergrowth), travelling wind ripples,
      per-blade flutter, sun translucency, shadow receiving. Geometry is indexed, so the reverse-winding
      back faces reuse the same vertices (no extra vertex-shader work). */
   let seed=20240611;const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
   const mix3=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
   const CB=[.05,.11,.03],CM=[.17,.33,.065],CT=[.44,.58,.16];
   const mkBlades=(nb,segs,o)=>{
    const pos=[],nor=[],col=[],phs=[],idx=[];let vi=0;
    for(let b=0;b<nb;b++){
     const a=(b+rnd()*.7)/nb*Math.PI*2,r=o.cr*(.2+.8*Math.sqrt(rnd())),ox=Math.cos(a)*r,oz=Math.sin(a)*r,
      ht=o.h0+(o.h1-o.h0)*rnd(),w0=o.w0*(.75+.5*rnd()),ba=a+(rnd()-.5)*1.7,lean=o.l0+(o.l1-o.l0)*rnd(),
      dx=Math.cos(ba),dz=Math.sin(ba),sx=-dz,sz=dx,br=.8+.4*rnd(),hue=(rnd()-.5)*.18,pp=rnd()*6.2832,f0=vi;
     for(let i=0;i<=segs;i++){
      const t=i/segs,tip=i===segs,bend=lean*ht*t*t*1.15,y=ht*t*(1-.22*lean*t),w=tip?0:o.w0*(.75+.5*(pp/6.2832))*Math.pow(1-t,.72),
       cx=ox+dx*bend,cz=oz+dz*bend,c=t<.38?mix3(CB,CM,t/.38):mix3(CM,CT,(t-.38)/.62),
       rr=c[0]*br*(1+hue),gg=c[1]*br*(1-hue*.15),bb=c[2]*br*(1-hue*.9),nt=.18+.4*lean*t;
      for(const sg of(tip?[0]:[-1,1])){
       pos.push(cx+sx*w*sg,y,cz+sz*w*sg);
       let nx=dx*nt+sx*sg*.3,ny=.9,nz=dz*nt+sz*sg*.3;const nl=Math.hypot(nx,ny,nz);nor.push(nx/nl,ny/nl,nz/nl);
       col.push(rr,gg,bb);phs.push(pp);vi++}
     }
     for(let i=0;i<segs;i++){const L0=f0+2*i;
      if(i<segs-1){const R0=L0+1,L1=L0+2,R1=L0+3;idx.push(L0,R0,L1,R0,R1,L1,L0,L1,R0,R0,L1,R1)}
      else{const R0=L0+1,TP=f0+2*segs;idx.push(L0,R0,TP,L0,TP,R0)}}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
    g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('aPh',new T.Float32BufferAttribute(phs,1));g.setIndex(idx);return g};
   const UB={uTime:{value:0},uWind:{value:new T.Vector2(1,0)},uWindS:{value:.6},uSun:{value:sunD},uSunK:{value:1},uI:{value:Array.from({length:16},()=>new T.Vector4(0,0,1,0))}};
   const U=UB;
   const mkMat=R=>{const UU=Object.assign({},UB,{uR:{value:R}});const m=new T.MeshLambertMaterial({vertexColors:true});
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,UU);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime,uWindS,uR,uSunK;uniform vec2 uWind;uniform vec3 uSun;uniform vec4 uI[16];attribute float aPh;').replace('#include <project_vertex>',`
vec4 gB=instanceMatrix*vec4(0.,0.,0.,1.);vec4 gW=instanceMatrix*vec4(transformed,1.);float gs=length(instanceMatrix[1].xyz);
float gy=clamp(position.y/.67,0.,1.);float gh=gy*gy;float fd=1.-smoothstep(uR*.78,uR,length(gB.xz-cameraPosition.xz));gW.y=gB.y+(gW.y-gB.y)*fd;gh*=fd;
float ph=uTime*1.8+gB.x*.31+gB.z*.23+aPh*.12;float gust=.5+.5*sin(uTime*.55+gB.x*.045+gB.z*.037);
float rip=.5+.5*sin(dot(gB.xz,uWind)*.17-uTime*1.9+aPh*.05);
float sw=(sin(ph)*.5+sin(ph*2.3+1.7)*.22+.5)*(.25+.45*gust+.4*rip)*uWindS;
float fl=sin(uTime*5.1+aPh*7.)*.05*uWindS;
gW.xz+=(uWind*(sw*.3+fl)+vec2(-uWind.y,uWind.x)*fl*.7)*gh*gs;
if(gh>.001){for(int i=0;i<16;i++){vec4 q=uI[i];if(q.w<=0.)continue;vec2 dv=gB.xz-q.xy;float dd=length(dv);float f=smoothstep(q.z,0.,dd)*q.w;vec2 dr=dv/max(dd,.001);gW.xz+=dr*f*gh*gs*.85;gW.y-=f*gh*gs*.45;}}
vec4 mvPosition=modelViewMatrix*vec4(gW.xyz,1.);gl_Position=projectionMatrix*mvPosition;
#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)
vec3 gvd=normalize(gW.xyz-cameraPosition);float gtr=pow(max(dot(gvd,uSun),0.),2.5)*uSunK;
vColor.rgb*=(.9+.2*clamp(sw,0.,1.)*gy)*(1.+gtr*gy*1.5*vec3(1.,.96,.55));
#endif
`)};return m};
   /* mask: roads, pavements, houses and the square — no grass */
   const mx0=Math.floor(VPX0-40),mz0=Math.floor(VPZ0-40),MW=Math.ceil(VPX1-VPX0+80),MH=Math.ceil(VPZ1-VPZ0+80),mask=new Uint8Array(MW*MH);
   const mkc=(x,z,r)=>{const i0=Math.max(0,Math.floor(x-r-mx0)),i1=Math.min(MW-1,Math.ceil(x+r-mx0)),j0=Math.max(0,Math.floor(z-r-mz0)),j1=Math.min(MH-1,Math.ceil(z+r-mz0));for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const dx=i+mx0+.5-x,dz=j+mz0+.5-z;if(dx*dx+dz*dz<r*r)mask[i*MH+j]=1}};
   VRP.forEach(q=>mkc(q[0],q[1],q[2]+1.7));mkc(VCH[0]+16,VCH[1],10.5);
   for(const o of AB){if(Math.min(o.hx,o.hz)<.45)continue;const a=o.a||0,ca=Math.cos(a),sa=Math.sin(a),r=Math.hypot(o.hx,o.hz)+1,i0=Math.max(0,Math.floor(o.x-r-mx0)),i1=Math.min(MW-1,Math.ceil(o.x+r-mx0)),j0=Math.max(0,Math.floor(o.z-r-mz0)),j1=Math.min(MH-1,Math.ceil(o.z+r-mz0));for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const dx=i+mx0+.5-o.x,dz=j+mz0+.5-o.z,lx=dx*ca-dz*sa,lz=dx*sa+dz*ca;if(Math.abs(lx)<o.hx+.9&&Math.abs(lz)<o.hz+.9)mask[i*MH+j]=1}}
   const hh=(a,b,c)=>{let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,1274126177);h=Math.imul(h^(h>>>13),1103515245);h^=h>>>16;return(h>>>0)/4294967296};
   const m4=new T.Matrix4(),q4=new T.Quaternion(),p3=new T.Vector3(),s3=new T.Vector3(),yA=new T.Vector3(0,1,0),cc=new T.Color();
   /* one streamed layer = one InstancedMesh recycled on a torus grid around the camera */
   const mkLayer=c=>{
    const W=c.W,cs=c.cs,N=W*W,mesh=new T.InstancedMesh(mkBlades(c.nb,c.segs,c),mkMat(W*cs/2),N);
    mesh.frustumCulled=false;mesh.setColorAt(0,new T.Color(1,1,1));mesh.receiveShadow=!LOWQ;sc.add(mesh);
    const idX=new Int32Array(N).fill(-99999),idZ=new Int32Array(N).fill(-99999);let lcx=-1e9,lcz=-1e9,done=false;
    const calc=(s,ix,iz)=>{const x=(ix+hh(ix,iz,1))*cs,z=(iz+hh(ix,iz,2))*cs,inV=x>VPX0&&x<VPX1&&z>VPZ0&&z<VPZ1,y=hf(x,z);let ok=y>.5&&hh(ix,iz,3)<(inV?.65:.95);
     if(ok&&x>mx0&&z>mz0&&x<mx0+MW&&z<mz0+MH&&mask[((x-mx0)|0)*MH+((z-mz0)|0)])ok=false;
     const pat=.5+.5*Math.sin(x*.05+1.3)*Math.sin(z*.043+.4),sy=(.55+.9*hh(ix,iz,4))*(.7+.6*pat)*(inV?.7:1)*c.hMul,sx=(.8+.5*hh(ix,iz,5))*c.wMul;
     p3.set(x,y-.02,z);q4.setFromAxisAngle(yA,hh(ix,iz,7)*6.2832);s3.set(ok?sx:0,ok?sy:0,ok?sx:0);m4.compose(p3,q4,s3);mesh.setMatrixAt(s,m4);
     const dry=hh(ix,iz,6)*.6*(1-pat),br=.85+.3*hh(ix,iz,8);cc.setRGB((1+dry*.55-.1)*br,(1-dry*.15)*br,(1-dry*.5)*br);mesh.setColorAt(s,cc)};
    const upd=budget=>{const cx=Math.floor(cam.position.x/cs),cz=Math.floor(cam.position.z/cs),h2=W>>1;if(done&&cx===lcx&&cz===lcz)return;let n=0;
     outer:for(let a=cx-h2;a<cx+h2;a++){const sx=((a%W)+W)%W;for(let b=cz-h2;b<cz+h2;b++){const s=sx*W+((b%W)+W)%W;if(idX[s]!==a||idZ[s]!==b){idX[s]=a;idZ[s]=b;calc(s,a,b);if(++n>=budget)break outer}}}
     done=n<budget;lcx=cx;lcz=cz;if(n){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}};
    return{upd,bud:c.bud}};
   const LY=[mkLayer({W:LOWQ?72:104,cs:LOWQ?1.05:.78,nb:LOWQ?4:6,segs:LOWQ?2:3,cr:.34,h0:.34,h1:.7,w0:.038,l0:.12,l1:.55,hMul:1,wMul:1,bud:LOWQ?500:900})];
   if(!LOWQ)LY.push(mkLayer({W:80,cs:.27,nb:5,segs:3,cr:.12,h0:.16,h1:.42,w0:.022,l0:.1,l1:.5,hMul:.85,wMul:.9,bud:700}));
   /* physics: wind + displacement by the player/cars, a trail that recovers */
   const trail=[];let first=1;
   const step=dt=>{U.uTime.value+=dt;const ang=.6+Math.sin(t*.03)*.5;U.uWind.value.set(Math.cos(ang),Math.sin(ang));U.uWindS.value=Math.max(.2,Math.min(1.05,.5+.3*Math.sin(t*.11)+.2*Math.sin(t*.37)));U.uSunK.value=Math.max(0,Math.min(1,dl.intensity*.5));
    const mx=drive?drive.x:PL.x,mz=drive?drive.z:PL.z,mr=drive?(drive.P&&drive.P.boat?0:2.8):1.15,A=U.uI.value,lt=trail[0];
    if(mr>0&&(!lt||Math.hypot(mx-lt.x,mz-lt.z)>mr*.7))trail.unshift({x:mx,z:mz,r:mr,age:0});
    for(const q of trail)q.age+=dt;while(trail.length>12||(trail.length&&trail[trail.length-1].age>3.4))trail.pop();
    A[0].set(mx,mz,mr||1,mr>0?1:0);for(let i=0;i<12;i++){const q=trail[i];if(q)A[1+i].set(q.x,q.z,q.r*.9,Math.exp(-q.age/1.3)*.85);else A[1+i].set(0,0,1,0)}
    let k=0;for(const v of V){if(k>=3)break;if(v===drive||!v.g||!v.g.userData||!v.g.userData.W||(v.P&&v.P.boat)||Math.abs(v.v)<1.5)continue;const dx=v.x-cam.position.x,dz=v.z-cam.position.z;if(dx*dx+dz*dz>3600)continue;A[13+k].set(v.x,v.z,2.8,1);k++}for(;k<3;k++)A[13+k].set(0,0,1,0);
    for(const l of LY)l.upd(first?3000:l.bud);first=0};
   return{step}})();
  const grassUpdate=dt=>{CU.uTime.value+=dt;GR.step(dt)};
  /* ===== ДЕН/НОЩ ЦИКЪЛ — неонова Vice City атмосфера ===== */
  const TOD={t:.3,len:360,cube:null,acc:9,paint:1,sunV:new T.Vector3(),sunOp:0};
  const clk=()=>{const hh=TOD.t*24;return String(Math.floor(hh)).padStart(2,'0')+':'+String(Math.floor((hh%1)*60)).padStart(2,'0')};
  const smooth=(a,c,x)=>{x=Math.max(0,Math.min(1,(x-a)/(c-a)));return x*x*(3-2*x)},CC=x=>new T.Color(x);
  const TC={fogD:CC(0xcfdde8),fogDu:CC(0xff8a6a),fogN:CC(0x1a0d3d),zenD:CC(0x4f86c6),zenDu:CC(0x6a3fa0),zenN:CC(0x05051c),horD:CC(0xdde8ee),horDu:CC(0xff7a5c),horN:CC(0x2f1363),skyHD:CC(0xcfe3f5),skyHN:CC(0x5a35b8),grD:CC(0x6b6a52),grN:CC(0x1a1248),sunD:CC(0xfff0d0),sunDu:CC(0xff9a5a),moon:CC(0x8f9cff),moonS:CC(0xc8d0ff)};
  const cF=new T.Color(),cZ=new T.Color(),cH=new T.Color(),cT=new T.Color();
  const stars=(()=>{const n=900,pa=new Float32Array(n*3);for(let i=0;i<n;i++){const u=Math.random()*6.283,v=Math.random()*.95+.02,r=Math.sqrt(1-v*v);pa.set([Math.cos(u)*r*700,v*700,Math.sin(u)*r*700],i*3)}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pa,3));const q=new T.Points(g,new T.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false,toneMapped:false}));q.frustumCulled=false;sc.add(q);return q})();
  const HLM=new T.SpriteMaterial({map:GTX,color:0xfff1c8,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false,toneMapped:false,opacity:0}),TLM=new T.SpriteMaterial({map:GTX,color:0xff2030,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false,toneMapped:false,opacity:0}),HCM=new T.MeshBasicMaterial({map:GTX,color:0xfff2cc,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:0,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5}),HLV=[];
  V.forEach(v=>{if(!v.g||!v.g.userData||!v.g.userData.W||(v.P&&v.P.boat))return;const o=[0,1,2,3].map(i=>{const s=new T.Sprite(i<2?HLM:TLM);s.scale.set(i<2?1.8:1.1,i<2?1.8:1.1,1);s.visible=false;sc.add(s);return s});const cone=new T.Mesh(new T.PlaneGeometry(3.4,10).rotateX(-Math.PI/2).translate(0,0,5.5),HCM);cone.frustumCulled=false;cone.visible=false;sc.add(cone);HLV.push([v,o,cone])});
  const todUpdate=dt=>{
   if(started)TOD.t=(TOD.t+dt/TOD.len)%1;
   const ph=(TOD.t-.25)*6.2832;TOD.sunV.set(Math.cos(ph)*.85,Math.sin(ph),.5).normalize();const sY=TOD.sunV.y,day=smooth(-.08,.22,sY),night=1-day,dusk=Math.exp(-Math.pow(sY/.2,2))*.95;TOD.night=night;
   if(sY>=0)sunD.copy(TOD.sunV);else sunD.copy(TOD.sunV).negate();
   dl.intensity=smooth(-.02,.18,sY)*1.5+smooth(0,.2,-sY)*.42;
   if(sY>=0)dl.color.copy(TC.sunDu).lerp(TC.sunD,smooth(0,.35,sY));else dl.color.copy(TC.moon);
   hemi.color.copy(TC.skyHN).lerp(TC.skyHD,day);hemi.groundColor.copy(TC.grN).lerp(TC.grD,day);hemi.intensity=.55+.4*day;
   const mixC=(o,a,du,n)=>o.copy(n).lerp(a,day).lerp(du,dusk*.85);
   mixC(cF,TC.fogD,TC.fogDu,TC.fogN);mixC(cZ,TC.zenD,TC.zenDu,TC.zenN);mixC(cH,TC.horD,TC.horDu,TC.horN);
   sc.fog.color.copy(cF);WU.fogC.value.copy(cF);R.toneMappingExposure=.95+.2*day;
   if(sc.background&&sc.background.isCubeTexture)TOD.cube=sc.background;
   const useDome=!FX.sky||sY<=-.12;
   if(FX.sky){const U=FX.sky.material.uniforms;U.sunPosition.value.copy(TOD.sunV).multiplyScalar(1e5);U.turbidity.value=8+dusk*6;U.rayleigh.value=2.2+dusk*1.4;FX.sky.visible=!useDome}
   skyM.visible=useDome&&!(TOD.cube&&!useDome);
   if(TOD.cube&&!useDome){if(sc.background!==TOD.cube)sc.background=TOD.cube;skyM.visible=false}else{if(!(sc.background&&sc.background.isColor))sc.background=new T.Color();sc.background.copy(cH)}
   sunS.visible=!FX.sky||sY<0;if(sY>=0){if(!TOD.sunOp)TOD.sunOp=sunS.material.opacity;sunS.material.opacity=TOD.sunOp;sunS.material.color.copy(TC.sunDu).lerp(TC.sunD,smooth(0,.35,sY));sunS.scale.set(500,500,1)}else{sunS.material.opacity=.95;sunS.material.color.copy(TC.moonS);sunS.scale.set(300,300,1)}
   stars.position.copy(cam.position);stars.material.opacity=night*night;CU.uSunDir.value.copy(TOD.sunV);cloudDome.position.copy(cam.position);sunG.position.copy(cam.position).addScaledVector(TOD.sunV,1400);sunG.visible=sY>-.12;sunG.material.opacity=(.1+.45*dusk)*smooth(-.12,.05,sY);sunG.material.color.copy(TC.sunDu).lerp(TC.sunD,smooth(.05,.5,sY)*.6);
   if(TOD.paint||(TOD.acc+=dt)>.2){TOD.acc=0;TOD.paint=0;
    const sp=skyM.geometry.attributes.position,ca=skyM.geometry.attributes.color,sv=TOD.sunV,gl2=smooth(-.25,.1,sY);for(let i=0;i<sp.count;i++){const x=sp.getX(i),y=sp.getY(i),z=sp.getZ(i);cT.copy(cH).lerp(cZ,Math.pow(Math.min(1,Math.max(0,y/1100)),.65));const gd=Math.max(0,(x*sv.x+y*sv.y+z*sv.z)/1600),g3=(Math.pow(gd,6)*(.1+.8*dusk)+Math.pow(gd,60)*.5)*gl2;if(g3>0)cT.lerp(TC.sunDu,Math.min(.85,g3));ca.setXYZ(i,cT.r,cT.g,cT.b)}ca.needsUpdate=true;
    cloudColors(day,night,dusk);
    GLS.forEach(m=>{m.emissiveIntensity=.05+night*1.2});NEON.forEach(m=>m.color.copy(m.userData.c).multiplyScalar(.3+night*2.1));
    LAMPM.color.setScalar(.35+night*2);GLOWM.forEach(m=>m.opacity=night*.9);POOLM.opacity=night*.6;LGL.visible=night>.03;HLM.opacity=night*.95;TLM.opacity=night*.85;HCM.opacity=night*.3;
    const A=[255,170,90,.08],B=[255,80,150,.18],N1=[150,60,255,.22],A2=[40,90,160,.07],B2=[120,40,200,.16],N2=[20,110,255,.2],mx=(a,c,e)=>a.map((q,i)=>q*e+c[i]*(1-e)),f=(a,c)=>{const o=mx(mx(a,c,day),B,1-dusk*.8);return 'rgba('+o.slice(0,3).map(Math.round)+','+o[3].toFixed(3)+')'};
    if(todG)todG.style.background='radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 55%,rgba(10,10,40,'+(.38+.22*night).toFixed(2)+') 100%),linear-gradient('+f(A,N1)+','+f(A2,N2)+')'}
   if(night>.04){for(const [v,o,cone] of HLV){const dx=v.x-cam.position.x,dz=v.z-cam.position.z,on=dx*dx+dz*dz<32400&&(!v.g||v.g.visible!==false);o.forEach(s=>s.visible=on);cone.visible=on;if(!on)continue;const fx=Math.sin(v.a),fz=Math.cos(v.a),rx=fz,rz=-fx,Ln=((v.P&&v.P.r)||2)*.95,y=hf(v.x,v.z);
     o[0].position.set(v.x+fx*Ln+rx*.7,y+.7,v.z+fz*Ln+rz*.7);o[1].position.set(v.x+fx*Ln-rx*.7,y+.7,v.z+fz*Ln-rz*.7);o[2].position.set(v.x-fx*Ln+rx*.7,y+.8,v.z-fz*Ln+rz*.7);o[3].position.set(v.x-fx*Ln-rx*.7,y+.8,v.z-fz*Ln-rz*.7);cone.position.set(v.x,y+.12,v.z);cone.rotation.y=v.a}}
   else for(const [v,o,cone] of HLV){o.forEach(s=>s.visible=false);cone.visible=false}
  };
  const loop=ts=>{if(b.dead||!cv.isConnected)return;requestAnimationFrame(loop);const rawDt=(ts-last)/1000,dt=Math.min(.05,rawDt);last=ts;t+=dt;dtG=dt;todUpdate(dt);grassUpdate(dt);gov(rawDt);if(started&&ov.style.display!=='flex'){saveClock+=dt;if(saveClock>=3){saveClock=0;saveGame()}}
   if(!GV.fz&&t>1.5){GV.fz=1;try{const dyn=new Set([ivo,cl,sunS,dl,dl.target]);V.forEach(v=>dyn.add(v.g));AN.forEach(a=>dyn.add(a.g));sc.children.forEach(o=>{if(dyn.has(o)||!(o.isMesh||o.isGroup))return;o.updateMatrixWorld(true);o.traverse(c=>{c.matrixAutoUpdate=false})})}catch(e){console.warn('freeze',e)}}
   const w2=cv.clientWidth,h2=cv.clientHeight,pr2=R.getPixelRatio();if(w2&&h2&&(cv.width!==(w2*pr2|0)||cv.height!==(h2*pr2|0))){R.setSize(w2,h2,false);FX.comp&&FX.comp.setSize(w2,h2,false);cam.aspect=w2/h2;cam.updateProjectionMatrix()}
   if(started&&ov.style.display!=='flex'){if(drive){stepV(drive,dt);CR.skid(drive.P.boat?0:(drive.skid||0),drive.v);ODO.add(Math.abs(drive.v)*dt);if((ee+=dt)>.2){ee=0;if(drive.P.boat){CR.stopEngine();sfx('engine',Math.abs(drive.v)*.9)}else CR.engine(Math.abs(drive.v))}}else{CR.stopEngine();upPl(dt)}horseUp(dt);anUp(dt)}else CR.stopEngine();
   if(started&&ov.style.display!=='flex')qemit(dt);qu(dt);su(dt);CR.upd(started&&ov.style.display!=='flex'?dt:0);policeUp(started&&ov.style.display!=='flex'?dt:0);V.forEach(place);AN.forEach(a=>{if(a.k==='pig'&&Math.hypot(a.x-MUD[0],a.z-MUD[1])<3.4)a.g.position.y-=.09;if(a.k==='person'){if(a.hit){const u=a.g.userData,h=a.hit,down=Math.min(1,h.t/.34),recover=Math.max(0,Math.min(1,(h.t-2.4)/.7)),fall=down*(1-recover);a.g.rotation.z=h.roll*1.35*fall;a.g.rotation.x=h.pitch*fall;u.l.forEach((q,i)=>{q.rotation.x=Math.sin(h.t*13+i*1.7)*.75*fall;q.rotation.z=i>=2?(i===2?-.7:.7)*fall:0})}else a.g.position.y+=Math.abs(Math.sin(a.ph))*.06*a.g.userData.am}});if(drive&&!drive.P.boat){ivo.visible=true;const seat=drive.g.localToWorld(new T.Vector3(.32,.14,.38));ivo.position.copy(seat);ivo.quaternion.copy(drive.g.quaternion);ivo.scale.set(.9,.62,.9);const sw=drive.g.userData.steeringWheel;if(sw)sw.rotation.z=-(drive.st||0)*.48;poseDriver(drive)}else{ivo.visible=!drive;ivo.position.set(PL.x,PL.y+(ivo.userData.bob||0),PL.z);ivo.rotation.set(0,PL.a,0)}camUp(dt);weaponUp(dt);if(ivo.userData.mixer)ivo.userData.mixer.update(dt);updateDeath(dt);
   const px=drive?drive.x:PL.x,pz=drive?drive.z:PL.z;dl.position.set(px+sunD.x*148,sunD.y*148,pz+sunD.z*148);dl.target.position.set(px,0,pz);WU.t.value=t;cl.position.set(cam.position.x,520,cam.position.z);clt.offset.set(cam.position.x/2000+t*.003,-cam.position.z/2000);sunS.position.copy(cam.position).addScaledVector(sunD,1400);
   const hs='Долни Цибър · р. Дунав'+(drive?`\n${drive.name} · ${Math.round(Math.abs(drive.v)*3.6)} км/ч${drive.dmg>.01?' · повреди '+Math.round(drive.dmg*100)+'%':''}${RD.on?' · 📻 King Zako — Radio ON (R — off)':' · R — radio'}`:'');if(hs!==GV.hs){GV.hs=hs;hud.textContent=hs}
   const n=drive?null:near();const ps2=ov.style.display==='flex'?'':drive?'F — слез':n?'F — качи се: '+n.name:'';if(ps2!==GV.ps){GV.ps=ps2;pr.textContent=ps2}mapUp(dt);if(FX.sky)FX.sky.position.copy(cam.position);if(FX.comp&&FX.on){FX.comp.render(dt)}else R.render(sc,cam);if(!window.__mtaWorldFrame){window.__mtaWorldFrame=1;window.__cinemaLoader&&window.__cinemaLoader.markWorldReady()}};
  showStartMenu();requestAnimationFrame(loop)};
 const startAfterThree=()=>{if(window.THREE&&THREE.GLTFLoader){window.__cinemaLoader&&window.__cinemaLoader.attach(window.THREE);setTimeout(go,4000);return}const ls=document.createElement('script');ls.src='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js';ls.onload=()=>{window.__cinemaLoader&&window.__cinemaLoader.attach(window.THREE);setTimeout(go,4000)};ls.onerror=()=>{msg('Character model loader failed','Could not load the 3D character loader. Check your internet connection and reload.');window.__cinemaLoader&&window.__cinemaLoader.fail('Character model loader failed')};document.head.append(ls)};if(window.THREE)startAfterThree();else{const sx=document.createElement('script');sx.src='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';sx.onload=startAfterThree;sx.onerror=()=>{msg('Няма връзка','Играта има нужда от интернет, за да зареди 3D библиотеката.');window.__cinemaLoader&&window.__cinemaLoader.fail('Three.js library failed to load')};document.head.append(sx)}}};
