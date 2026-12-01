import * as T from 'three';
import { createMovement } from './movement';
import { buildArena, bounds } from './arena';
import { initialLoadout, MAX_WAVES, utilities, weapons, type Loadout } from './equipment';
import { dispose, makeBot, makeView } from './models';

export type Phase = 'ready'|'live'|'paused'|'won'|'lost';
export type Hud = {phase:Phase; hp:number; wave:number; enemies:number; kills:number; slot:number; mag:number; reserve:number; utility:[number,number,number]; tactical:number; reloading:boolean; scoped:boolean; move:string; message:string; lock:boolean; time:number; heading:number; best:number; hit:number; hurt:number; white:number};
export const hudDefaults:Hud={phase:'ready',hp:100,wave:1,enemies:5,kills:0,slot:0,mag:30,reserve:3,utility:[2,2,2],tactical:0,reloading:false,scoped:false,move:'STANDING',message:'',lock:false,time:0,heading:0,best:0,hit:0,hurt:0,white:0};
type Bot=ReturnType<typeof makeBot>&{ hp:number; cd:number; seed:number; stunned:number; path:T.Vector3[]; think:number };
const ray=new T.Raycaster();
const drop=(v:number,dt:number)=>Math.max(0,v-dt);

export function createEngine(el:HTMLDivElement,emit:(hud:Hud)=>void){
  const touchDevice=window.matchMedia('(pointer: coarse)').matches;
  let touchMode=touchDevice,touchX=0,touchZ=0,touchCrouch=false;
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.55));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  const gl=renderer.getContext();const gpuInfo=gl.getExtension('WEBGL_debug_renderer_info');const software=!!(gpuInfo&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL)));
  const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','Freightyard 3D arena');el.appendChild(canvas);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.035,160);const {obstacles,walls}=buildArena(scene);
  const viewScene=new T.Scene(),viewCam=new T.PerspectiveCamera(60,1,.025,8);viewScene.add(new T.HemisphereLight(0xe7eedc,0x6a624c,2.25)); const lamp=new T.DirectionalLight(0xffe8c0,2.6);lamp.position.set(-3,5,0);viewScene.add(lamp);
  const keys=new Set<string>();const player=new T.Vector3(0,0,17),movement=createMovement(player);let yaw=0,pitch=0,clock=0,tick=0,shoot=false,aim=false,shot=0,reload=0,lastHurt=9,recoil=0,hit=0,hurt=0,white=0,toast=0,gap=0,last=performance.now(),raf=0,fireGlow=0,edge=0,wheelAt=-Infinity;
  const hud={...hudDefaults};try{hud.best=Number(localStorage.getItem('deadlock-best'))||0;}catch{/* optional */}
  let loadout:Loadout=initialLoadout,queued=loadout,view=makeView(loadout,0);viewScene.add(view.g);
  let mags=[30,12],reserves=[3,2],bots:Bot[]=[];
  const particles:{mesh:T.Mesh;v:T.Vector3;ttl:number}[]=[];
  const clouds:{group:T.Group;ttl:number}[]=[];
  let renderedPhase:Phase|undefined,dirty=true;
  let grenade:{mesh:T.Mesh;v:T.Vector3;ttl:number;kind:number}|null=null;
  let audio:AudioContext|undefined;let noise:AudioBuffer|undefined;let muted=false;
  const inform=()=>{Object.assign(hud,{mag:hud.slot<2?mags[hud.slot]:0,reserve:hud.slot<2?reserves[hud.slot]:0,utility:[...hud.utility],scoped:aim&&hud.slot<2,hit,hurt,white,heading:(-yaw*180/Math.PI+3600)%360,lock:document.pointerLockElement===canvas,reloading:reload>0});emit({...hud});};
  function sound(kind:'fire'|'bot'|'hit'|'knife'|'pop'|'reload'|'wave'){
    if(!audio||muted||audio.state!=='running')return;
    const now=audio.currentTime,g=audio.createGain();g.connect(audio.destination);
    if(kind==='hit'||kind==='wave'){const o=audio.createOscillator();o.type='triangle';o.frequency.setValueAtTime(kind==='hit'?640:290,now);o.frequency.exponentialRampToValueAtTime(kind==='hit'?360:520,now+.1);g.gain.setValueAtTime(.10,now);g.gain.exponentialRampToValueAtTime(.001,now+.15);o.connect(g);o.start(now);o.stop(now+.16);return;}
    const src=audio.createBufferSource();src.buffer=noise!;const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value={fire:760,bot:410,knife:1600,pop:350,reload:2200}[kind];src.connect(filter);filter.connect(g);const dur=kind==='pop'?.44:kind==='fire'?.125:.085;g.gain.setValueAtTime(kind==='fire'?.29:kind==='pop'?.46:.075,now);g.gain.exponentialRampToValueAtTime(.001,now+dur);src.start(now,Math.random()*.12,dur);
  }
  function wake(){try{if(!audio){audio=new AudioContext();noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}void audio.resume().catch(()=>{});}catch{/* sound optional */}}
  function rebuild(){viewScene.remove(view.g);dispose(view.g);view=makeView(loadout,hud.slot,hud.tactical);viewScene.add(view.g);}
  function setLoadout(l:Loadout){queued=l;if(hud.phase==='ready'){loadout=l;mags=[weapons[l.primary].mag,weapons[l.secondary].mag];rebuild();inform();}}
  let lastWeapon=0;
  function select(n:number,tactical=hud.tactical){
    if(n===hud.slot&&(n!==3||tactical===hud.tactical))return;
    hud.slot=n;hud.tactical=tactical;if(n<3)lastWeapon=n;
    reload=0;shoot=false;shot=n===3?0:.22;recoil=.7;rebuild();inform();
  }
  function cycle(direction:number){select(hud.slot===3?lastWeapon:(hud.slot+direction+3)%3);}
  function trackWheel(e:WheelEvent){
    if(hud.phase!=='live'||!e.deltaY||(document.pointerLockElement!==canvas&&!el.contains(e.target as Node)))return;
    e.preventDefault();const now=performance.now();if(now-wheelAt<120)return;wheelAt=now;cycle(Math.sign(e.deltaY));
  }
  function resize(){dirty=true;const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;camera.aspect=viewCam.aspect=w/h;camera.updateProjectionMatrix();viewCam.updateProjectionMatrix();renderer.setSize(w,h);}
  const observer=new ResizeObserver(resize);observer.observe(el);resize();
  function occupied(x:number,z:number,r=.31,y=0){return Math.abs(x)>bounds-r||Math.abs(z)>bounds-r||obstacles.some(o=>y<o.h&&Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r);}
  function move(p:T.Vector3,x:number,z:number,r=.31,y=0){if(!occupied(p.x+x,p.z,r,y))p.x+=x;if(!occupied(p.x,p.z+z,r,y))p.z+=z;}
  function blocked(a:T.Vector3,b:T.Vector3){const d=b.clone().sub(a);ray.set(a,d.clone().normalize());ray.far=d.length();return ray.intersectObjects(walls,false).length>0;}
  const grid=24,cell=2;const nav=Array.from({length:grid*grid},(_,i)=>!occupied((i%grid+.5)*cell-bounds,(Math.floor(i/grid)+.5)*cell-bounds,.48));
  const idx=(x:number,z:number)=>Math.max(0,Math.min(grid-1,Math.floor((z+bounds)/cell)))*grid+Math.max(0,Math.min(grid-1,Math.floor((x+bounds)/cell)));
  function path(a:T.Vector3,b:T.Vector3){
    const start=idx(a.x,a.z),end=idx(b.x,b.z),seen=new Int16Array(nav.length).fill(-1);seen[start]=start;const q=[start];let closest=start,ds=1e9;
    for(let i=0;i<q.length;i++){const n=q[i],x=n%grid,z=Math.floor(n/grid),d=(x-end%grid)**2+(z-Math.floor(end/grid))**2;if(d<ds){closest=n;ds=d;}if(n===end)break;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,zz=z+dz,m=zz*grid+xx;if(xx>=0&&xx<grid&&zz>=0&&zz<grid&&seen[m]<0&&nav[m]){seen[m]=n;q.push(m);}}}
    const result:T.Vector3[]=[];while(closest!==start){result.push(new T.Vector3((closest%grid+.5)*cell-bounds,0,(Math.floor(closest/grid)+.5)*cell-bounds));closest=seen[closest];}return result.reverse();
  }
  function toastMsg(text:string,secs=2){hud.message=text;toast=secs;}
  function spawn(){
    const spots=[[0,3],[-7,-7],[7,-9],[-3,-18],[8,-16],[-10,-13],[8,8],[-14,7],[15,5],[2,-16],[13,15]];
    const offset=hud.wave===1?0:hud.wave===2?2:4;const count=3+2*hud.wave;
    for(let i=0;i<count;i++){let [x,z]=spots[(i+offset)%spots.length];if(Math.hypot(x-player.x,z-player.z)<7){const alt=spots.find(([ax,az])=>Math.hypot(ax-player.x,az-player.z)>12&&!bots.some(b=>Math.hypot(b.root.position.x-ax,b.root.position.z-az)<1.2));if(alt)[x,z]=alt;}
      const model=makeBot(i%3);model.root.position.set(x,0,z);scene.add(model.root);bots.push({...model,hp:72+hud.wave*8,cd:1.2+Math.random(),seed:Math.random()*10,stunned:0,path:[],think:0});}
    hud.enemies=bots.length;toastMsg('WAVE 0'+hud.wave+' INBOUND',2.1);sound('wave');
  }
  function clear(){for(const b of bots){scene.remove(b.root);dispose(b.root);}bots=[];for(const e of particles){scene.remove(e.mesh);dispose(e.mesh);}particles.length=0;for(const c of clouds){scene.remove(c.group);dispose(c.group);}clouds.length=0;if(grenade){scene.remove(grenade.mesh);dispose(grenade.mesh);grenade=null;}}
  function lock(){if(touchMode)return;try {const result=canvas.requestPointerLock?.();if(result)void result.catch(()=>{});}catch{/* embedded previews can run with free look */}}
  async function fullscreen(){try{if(!document.fullscreenElement)await (el.parentElement??el).requestFullscreen();const n=navigator as Navigator&{keyboard?:{lock:(keys:string[])=>Promise<void>}};await n.keyboard?.lock(['Escape']);}catch{/* Space and Escape free look remain available */}canvas.focus();lock();}
  function start(touch=false){
    touchMode=touch;touchX=touchZ=0;touchCrouch=false;
    clear();loadout=queued;keys.clear();wake();player.set(0,0,17);yaw=0;pitch=0;movement.reset();shoot=false;aim=false;reload=0;gap=0;hit=0;hurt=0;white=0;lastHurt=9;shot=0;edge=0;
    const best=hud.best;Object.assign(hud,hudDefaults,{best,phase:'live',utility:[2,2,2]});lastWeapon=0;wheelAt=-Infinity;mags=[weapons[loadout.primary].mag,weapons[loadout.secondary].mag];reserves=[3,2];rebuild();spawn();camera.position.set(0,1.68,17);camera.rotation.set(0,0,0,'YXZ');camera.updateMatrixWorld();canvas.focus({preventScroll:true});lock();inform();
  }
  function unlock(){if(document.pointerLockElement===canvas)document.exitPointerLock();}
  function pause(){if(hud.phase!=='live')return;hud.phase='paused';keys.clear();touchX=touchZ=0;touchCrouch=false;shoot=aim=false;edge=0;unlock();inform();}
  function resume(){if(hud.phase!=='paused')return;hud.phase='live';canvas.focus({preventScroll:true});lock();inform();}
  function ready(){hud.phase='ready';keys.clear();touchX=touchZ=0;touchCrouch=false;shoot=aim=false;clear();unlock();inform();}
  function finish(phase:'won'|'lost'){hud.phase=phase;if(hud.kills>hud.best){hud.best=hud.kills;try{localStorage.setItem('deadlock-best',String(hud.best));}catch{/* optional */}}shoot=aim=false;unlock();inform();}
  function damage(b:Bot,n:number){b.hp-=n;hit=.18;sound('hit');if(b.hp>0)return;scene.remove(b.root);dispose(b.root);bots=bots.filter(x=>x!==b);hud.kills++;reserves[hud.slot===1?1:0]++;hud.enemies=bots.length;toastMsg('ELIMINATED  /  +1 MAG',1.45);if(!bots.length)gap=2;}
  function beginReload(){if(hud.slot>1||reload||!reserves[hud.slot]||mags[hud.slot]===weapons[hud.slot?loadout.secondary:loadout.primary].mag)return;reload=hud.slot===1?.65:1.05;sound('reload');inform();}
  function meshAt(color:number,size:number,pos:T.Vector3){const m=new T.Mesh(new T.IcosahedronGeometry(size,0),new T.MeshBasicMaterial({color}));m.position.copy(pos);scene.add(m);return m;}
  function burst(pos:T.Vector3,c:number,num:number,size:number){for(let i=0;i<num;i++)particles.push({mesh:meshAt(c,size,pos),v:new T.Vector3((Math.random()-.5)*5,Math.random()*4,(Math.random()-.5)*5),ttl:.19+Math.random()*.25});}
  function throwUtility(){const kind=hud.tactical;if(grenade)return;if(!hud.utility[kind]){toastMsg(`NO ${utilities[kind].toUpperCase()} LEFT`);inform();return;}hud.utility[kind]--;shot=.55;recoil=1.35;const dir=new T.Vector3();camera.getWorldDirection(dir);const pos=camera.position.clone().addScaledVector(dir,.65);const m=meshAt([0x879352,0xc1cdb3,0xd4b76e][kind],.12,pos);grenade={mesh:m,v:dir.multiplyScalar(14).add(new T.Vector3(0,4.2,0)),ttl:1.15,kind};inform();}
  function detonate(){if(!grenade)return;const {mesh,kind}=grenade;const pos=mesh.position.clone();scene.remove(mesh);dispose(mesh);grenade=null;sound('pop');burst(pos,kind===0?0xffb859:0xcdd0bb,kind===0?36:13,.085);
    if(kind===0){for(const b of [...bots]){const p=b.root.position.clone().add(new T.Vector3(0,1,0));const d=p.distanceTo(pos);if(d<7&&!blocked(pos,p))damage(b,Math.round(165*(1-d/8.1)));}}
    if(kind===1){const group=new T.Group();group.position.copy(pos);group.position.y=.65;for(let i=0;i<24;i++){const c=new T.Mesh(new T.IcosahedronGeometry(.65+Math.random()*.7,1),new T.MeshStandardMaterial({color:i%2?0x858c80:0xa6ad9f,depthWrite:false,transparent:true,opacity:.22,roughness:1}));const a=i*2.4,r=Math.random()*3;c.position.set(Math.cos(a)*r,Math.random()*2,Math.sin(a)*r);group.add(c);}scene.add(group);clouds.push({group,ttl:8});toastMsg('SMOKE ACTIVE');}
    if(kind===2){for(const b of bots){const p=b.root.position.clone().add(new T.Vector3(0,1.6,0));if(p.distanceTo(pos)<13&&!blocked(pos,p))b.stunned=3.7;}const d=camera.position.distanceTo(pos);if(d<10&&!blocked(pos,camera.position))white=Math.max(white,.77*(1-d/13));toastMsg('FLASH DEPLOYED');}
  }
  function fire(){
    if(shot>0||reload>0)return;if(hud.slot===3){throwUtility();return;}
    const knife=hud.slot===2,w=weapons[hud.slot===1?loadout.secondary:loadout.primary];
    if(!knife&&!mags[hud.slot]){beginReload();if(!reload){shot=.27;toastMsg('OUT OF AMMO  /  SWITCH WEAPON');sound('reload');}return;}
    shot=knife?.38:w.rate;recoil=knife?1.1:1;if(!knife){mags[hud.slot]--;fireGlow=.047;sound('fire');}else sound('knife');
    camera.updateMatrixWorld();const dir=new T.Vector3();camera.getWorldDirection(dir);
    if(!knife){const jitter=aim?.003:.012;dir.add(new T.Vector3((Math.random()-.5)*jitter,(Math.random()-.5)*jitter,(Math.random()-.5)*jitter)).normalize();}
    ray.set(camera.position,dir);ray.far=knife?2.5:95;const objects=[...walls,...bots.flatMap(b=>b.parts)];const contact=ray.intersectObjects(objects,false)[0];
    if(contact){const b=bots.find(b=>b.parts.includes(contact.object as T.Mesh));if(b){const head=contact.point.y>1.54;damage(b,knife?115:w.damage*(head?1.85:1));burst(contact.point,0xedbd72,7,.038);}else if(!knife)burst(contact.point,0xcbb890,5,.034);}
    if(!knife&&mags[hud.slot]===0&&reserves[hud.slot]) beginReload();
    inform();
  }
  const inputX=()=>Math.max(-1,Math.min(1,Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+touchX));
  const inputZ=()=>Math.max(-1,Math.min(1,Number(keys.has('KeyS'))-Number(keys.has('KeyW'))+touchZ));
  const crouched=()=>touchCrouch||keys.has('ControlLeft')||keys.has('ControlRight');
  function resolvePlayer(x:number,z:number,y:number){const px=player.x,pz=player.z;move(player,x,z,.32,y);return {x:x!==0&&player.x===px,z:z!==0&&player.z===pz};}
  const kdown=(e:KeyboardEvent)=>{if(hud.phase!=='live')return;const k=e.code;if(!['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','Escape','Space','Digit1','Digit2','Digit3','KeyR','KeyQ'].includes(k))return;e.preventDefault();keys.add(k);if(!e.repeat){if(k==='Escape'||k==='Space')movement.jump();if(k.startsWith('Digit'))select(3,Number(k.slice(-1))-1);if(k==='KeyQ')cycle(1);if(k==='KeyR')beginReload();if(k.startsWith('Shift'))movement.slide(inputX(),inputZ(),yaw,crouched()||e.ctrlKey);}};
  const kup=(e:KeyboardEvent)=>{keys.delete(e.code);};
  const mousemove=(e:MouseEvent)=>{if(touchMode||hud.phase!=='live')return;const locked=document.pointerLockElement===canvas;if(!locked&&!el.contains(e.target as Node)){edge=0;return;}const speed=aim?.00125:.00205;const dx=T.MathUtils.clamp(e.movementX,-120,120),dy=T.MathUtils.clamp(e.movementY,-100,100);yaw-=dx*speed;pitch=T.MathUtils.clamp(pitch-dy*speed,-1.27,1.27);if(!locked){const r=el.getBoundingClientRect();const f=(e.clientX-r.left)/r.width;edge=f<.065?-1:f>.935?1:0;}};
  const md=(e:MouseEvent)=>{if(hud.phase!=='live'||(e.button!==0&&e.button!==2))return;e.preventDefault();if(e.button===2){if(hud.slot===3)fire();else{shoot=true;fire();}}else aim=true;};
  const mu=(e:MouseEvent)=>{if(e.button===2)shoot=false;if(e.button===0)aim=false;};
  const noMenu=(e:Event)=>e.preventDefault();
  let wasLocked=false;
  const unlocked=()=>{const nowLocked=document.pointerLockElement===canvas;if(wasLocked&&!nowLocked&&hud.phase==='live')movement.jump();wasLocked=nowLocked;edge=0;inform();};
  const out=()=>{shoot=aim=false;edge=0;};
  const onBlur=()=>pause();
  const onVisibility=()=>{if(document.hidden)pause();};
  document.addEventListener('visibilitychange',onVisibility);
  document.addEventListener('wheel',trackWheel,{passive:false});document.addEventListener('keydown',kdown);document.addEventListener('keyup',kup);document.addEventListener('mousemove',mousemove);document.addEventListener('mouseup',mu);document.addEventListener('pointerlockchange',unlocked);window.addEventListener('blur',onBlur);canvas.addEventListener('mouseleave',out);canvas.addEventListener('mousedown',md);canvas.addEventListener('contextmenu',noMenu);
  function simulate(dt:number){
    hud.time+=dt;shot=drop(shot,dt);hit=drop(hit,dt);hurt=drop(hurt,dt);white=drop(white,dt*.80);toast=drop(toast,dt);recoil=drop(recoil,dt*4.3);fireGlow=drop(fireGlow,dt);lastHurt+=dt;if(!toast)hud.message='';
    if(reload>0){reload=drop(reload,dt);if(!reload&&hud.slot<2){reserves[hud.slot]--;mags[hud.slot]=weapons[hud.slot?loadout.secondary:loadout.primary].mag;}}
    if(lastHurt>2.0)hud.hp=Math.min(100,hud.hp+dt*33);
    yaw-=edge*dt*(aim?.74:1.55);
    const motion=movement.step(dt,inputX(),inputZ(),yaw,crouched(),aim,resolvePlayer);
    const eye=motion.eye;
    hud.move=motion.mode;
    camera.position.set(player.x,eye,player.z);camera.rotation.set(pitch+recoil*.024,yaw,motion.lean,'YXZ');
    const zoom=aim&&hud.slot<2?weapons[hud.slot?loadout.secondary:loadout.primary].zoom:68;
    camera.fov=T.MathUtils.lerp(camera.fov,zoom,Math.min(1,dt*15));camera.updateProjectionMatrix();
    if(shoot&&hud.slot!==3)fire();
    scene.updateMatrixWorld();
    for(const b of bots){
      b.cd-=dt;b.stunned=drop(b.stunned,dt);b.think-=dt;const p=b.root.position,d=Math.hypot(player.x-p.x,player.z-p.z);const botEye=p.clone().add(new T.Vector3(0,1.43,0));const target=new T.Vector3(player.x,eye,player.z);const clearSight=!blocked(botEye,target);const obscured=clouds.some(c=>{const line=target.clone().sub(botEye);const t=T.MathUtils.clamp(c.group.position.clone().sub(botEye).dot(line)/Math.max(.01,line.lengthSq()),0,1);return botEye.clone().addScaledVector(line,t).distanceTo(c.group.position)<3.2;});
      if(b.stunned>0){b.root.rotation.z=Math.sin(clock*12)*.085;continue;}b.root.rotation.z=0;
      if(b.think<=0){b.think=.52;const floorSight=!blocked(p.clone().setY(.48),player.clone().setY(.48));b.path=floorSight?[]:path(p,player);}
      if(b.path[0]?.distanceTo(p)<.36)b.path.shift();const dest=b.path[0]??player;const angle=Math.atan2(dest.x-p.x,dest.z-p.z);b.root.rotation.y=clearSight?Math.atan2(player.x-p.x,player.z-p.z):angle;
      if(d>2.4){const pace=(2.16+hud.wave*.32)*dt;let mx=Math.sin(angle)*pace,mz=Math.cos(angle)*pace;for(const other of bots){if(other===b)continue;const ox=p.x-other.root.position.x,oz=p.z-other.root.position.z,od=Math.hypot(ox,oz);if(od>0&&od<.92){mx+=ox/od*pace*.62;mz+=oz/od*pace*.62;}}move(p,mx,mz,.38);b.legs.forEach((leg,i)=>leg.rotation.x=Math.sin(clock*11+b.seed+i*Math.PI)*.62);}else b.legs.forEach(leg=>leg.rotation.x=0);
      if(d<24&&d>.1&&b.cd<=0&&clearSight&&!obscured){b.cd=.83+Math.random()*.83;sound('bot');burst(botEye,0xffb25c,2,.05);if(Math.random()<Math.max(.20,.84-d*.027)-(motion.sliding?.135:0)){hud.hp=Math.max(0,hud.hp-(d<4?12:7)-hud.wave);hurt=.28;lastHurt=0;if(!hud.hp){finish('lost');break;}}}
    }
    if(!bots.length&&gap>0){gap=drop(gap,dt);if(!gap){if(hud.wave===MAX_WAVES)finish('won');else{hud.wave++;hud.utility=[Math.min(3,hud.utility[0]+1),Math.min(3,hud.utility[1]+1),Math.min(3,hud.utility[2]+1)];hud.hp=100;spawn();}}}
    if(grenade){const g=grenade,p=g.mesh.position;const nx=p.x+g.v.x*dt,nz=p.z+g.v.z*dt;if(occupied(nx,p.z,.11,p.y))g.v.x*=-.50;if(occupied(p.x,nz,.11,p.y))g.v.z*=-.50;p.addScaledVector(g.v,dt);g.v.y-=13*dt;if(p.y<.12){p.y=.12;g.v.y=Math.abs(g.v.y)*.35;g.v.x*=.78;g.v.z*=.78;}g.ttl-=dt;if(g.ttl<=0)detonate();}
    for(let i=particles.length-1;i>=0;i--){const e=particles[i];e.ttl-=dt;if(e.ttl<=0){scene.remove(e.mesh);dispose(e.mesh);particles.splice(i,1);}else{e.mesh.position.addScaledVector(e.v,dt);e.v.y-=8*dt;}}
    for(let i=clouds.length-1;i>=0;i--){const c=clouds[i];c.ttl-=dt;if(c.ttl<=0){scene.remove(c.group);dispose(c.group);clouds.splice(i,1);}else{c.group.scale.setScalar(Math.min(1.2,(8.15-c.ttl)*1.15));for(const m of c.group.children as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[])m.material.opacity=.26*Math.min(1,c.ttl/1.5);}}
    const sniper=aim&&hud.slot<2&&zoom<30;view.g.visible=!sniper;
    const ix=aim&&hud.slot<2?0:.34;view.g.position.x=T.MathUtils.lerp(view.g.position.x,ix+Math.sin(motion.stride)*motion.strength*.021,Math.min(1,dt*14));view.g.position.y=T.MathUtils.lerp(view.g.position.y,(aim&&hud.slot<2?-.20:-.295)-(reload>0?.28:0)+motion.bob*.016-(motion.sliding?.09:0),Math.min(1,dt*14));view.g.position.z=-.62+recoil*.095;
    view.g.rotation.x=recoil*(hud.slot===2?.8:.13)-(reload>0?.45:0);view.g.rotation.z=reload>0?-.34:motion.lean*1.85;view.muzzle.visible=fireGlow>0&&hud.slot<2;
    tick+=dt;if(tick>.055){tick=0;inform();}
  }
  function frame(now:number){if(hud.phase!=='live'&&renderedPhase===hud.phase&&!dirty){raf=requestAnimationFrame(frame);return;}dirty=false;const phaseChanged=renderedPhase!==hud.phase;if(phaseChanged){const lightweight=software||touchMode;renderer.shadowMap.enabled=!lightweight;renderer.setPixelRatio(lightweight?(hud.phase==='ready'?1:software?.73:1):Math.min(devicePixelRatio,1.55));}renderer.shadowMap.autoUpdate=phaseChanged||hud.phase==='live';renderedPhase=hud.phase;const dt=Math.max(0,Math.min((now-last)/1000,.05));last=now;clock+=dt;if(hud.phase==='ready'){camera.position.set(7.6,3.7,18.75);camera.fov=61;camera.updateProjectionMatrix();camera.lookAt(-1.1,3.6,-20);}else if(hud.phase==='live')simulate(dt);
    renderer.autoClear=true;renderer.render(scene,camera);if(hud.phase==='live'||hud.phase==='paused'){renderer.autoClear=false;renderer.clearDepth();renderer.render(viewScene,viewCam);}raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
  return {start,pause,resume,ready,setLoadout,fullscreen,
    touchMove:(x:number,z:number)=>{touchX=x;touchZ=z;},
    touchLook:(dx:number,dy:number)=>{if(hud.phase!=='live')return;const sensitivity=aim?.003:.0055;yaw-=dx*sensitivity;pitch=T.MathUtils.clamp(pitch-dy*sensitivity,-1.27,1.27);},
    touchFire:(held:boolean)=>{if(!held){shoot=false;return;}if(hud.phase!=='live')return;if(hud.slot!==3)shoot=true;fire();},
    touchAim:(held:boolean)=>{aim=held&&hud.phase==='live';},
    touchCrouch:()=>{touchCrouch=!touchCrouch;},touchSlide:()=>movement.slide(inputX(),inputZ(),yaw,crouched()),
    touchJump:movement.jump,touchReload:beginReload,touchCycle:()=>cycle(1),touchTactical:(i:number)=>select(3,i),setMuted:(m:boolean)=>{muted=m;},destroy:()=>{cancelAnimationFrame(raf);observer.disconnect();document.removeEventListener('visibilitychange',onVisibility);document.removeEventListener('wheel',trackWheel);document.removeEventListener('keydown',kdown);document.removeEventListener('keyup',kup);document.removeEventListener('mousemove',mousemove);document.removeEventListener('mouseup',mu);document.removeEventListener('pointerlockchange',unlocked);window.removeEventListener('blur',onBlur);canvas.removeEventListener('mouseleave',out);canvas.removeEventListener('mousedown',md);canvas.removeEventListener('contextmenu',noMenu);unlock();dispose(scene);for(const wall of walls)wall.geometry.dispose();dispose(viewScene);renderer.dispose();canvas.remove();if(audio)void audio.close().catch(()=>{});}};
}
