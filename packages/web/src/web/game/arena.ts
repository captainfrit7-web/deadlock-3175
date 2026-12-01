import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Obstacle = {x:number; z:number; w:number; d:number; h:number};
export const bounds = 24;
const palette = {rock:'#797664', shade:'#555647', trim:'#3e433a', steel:'#4d5042', orange:'#80583b', green:'#56624e', roof:'#262d29'};
export function terrainTexture(color:string, kind='concrete') {
  const c=document.createElement('canvas'); c.width=c.height=256; const ctx=c.getContext('2d')!;
  let seed=91; const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  ctx.fillStyle=color;ctx.fillRect(0,0,256,256);
  for(let i=0;i<34000;i++){const x=rand()*256,y=rand()*256;ctx.fillStyle=rand()>.48?`rgba(230,222,192,${rand()*.12})`:`rgba(11,13,8,${rand()*.23})`;ctx.fillRect(x,y,1+rand()*3,1+rand()*3);}
  for(let i=0;i<90;i++){const x=rand()*256,y=rand()*256,r=5+rand()*44;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rand()>.47?'rgba(222,201,149,.10)':'rgba(33,31,17,.23)');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);}
  if(kind==='ground'){ctx.strokeStyle='#4c4c40';ctx.lineWidth=2;ctx.strokeRect(0,0,256,256);ctx.strokeStyle='#9c9681';ctx.lineWidth=1;ctx.strokeRect(2,2,252,252);}
  else {for(let i=0;i<16;i++){ctx.fillStyle='rgba(25,26,14,.12)';ctx.fillRect(rand()*256,0,1+rand()*5,rand()*256);}}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8; return tex;
}
export function buildArena(scene:T.Scene){
  scene.background=new T.Color('#939483');scene.fog=new T.FogExp2('#a5a391',.016);
  const hemi=new T.HemisphereLight('#e3e7d7','#77705d',2.0);scene.add(hemi);
  const sun=new T.DirectionalLight('#fff1cd',2.65);sun.position.set(-22,34,-16);sun.target.position.set(1,0,-4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,far:95});sun.shadow.bias=-.00025;sun.shadow.normalBias=.035;scene.add(sun,sun.target);
  const sky=new T.Mesh(new T.SphereGeometry(130,36,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{},vertexShader:'varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 v; void main(){vec3 d=normalize(v);float h=smoothstep(-.08,.8,d.y);vec3 c=mix(vec3(.74,.70,.57),vec3(.33,.43,.43),h);float s=max(dot(d,normalize(vec3(-.53,.35,-.78))),0.);c+=vec3(.33,.24,.11)*pow(s,13.);c+=vec3(.55,.48,.34)*pow(s,440.);gl_FragColor=vec4(c,1.);}`})); scene.add(sky);
  const materials=new Map<string,T.MeshStandardMaterial>();
  function mat(color:string, texture=false){const id=color+texture;if(!materials.has(id))materials.set(id,new T.MeshStandardMaterial(texture?{map:terrainTexture(color),roughness:.92}:{color,roughness:.86}));return materials.get(id)!;}
  const obstacles:Obstacle[]=[]; const walls:T.Mesh[]=[];
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:string,tex=false,solid=false){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat(color,tex));m.position.set(x,y,z);m.receiveShadow=true;m.castShadow=true;scene.add(m);if(solid){obstacles.push({x,z,w,d,h:y+h/2});walls.push(m);}return m;}
  const ground=terrainTexture('#7b7460','ground');ground.repeat.set(20,20);
  const floor=new T.Mesh(new T.PlaneGeometry(84,84),new T.MeshStandardMaterial({map:ground,roughness:1}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const line='#a49663';
  for(const x of [-4.4,4.4])for(let z=-21;z<24;z+=3.2)box(x,.01,z,.07,.014,1.7,line);
  for(let i=0;i<10;i++)box(-3+i*.59,.018,12.1,.27,.014,1.35,'#92825c').rotation.y=-.46;
  // Perimeter retaining walls and repeating expansion bays.
  for(const x of [-25,25]){box(x,2.65,0,1.4,5.3,52,palette.shade,true,true);box(x,5.32,0,1.65,.23,52,palette.trim);for(let z=-24;z<25;z+=5){box(x*.975,2.65,z,.7,5.3,.35,palette.rock,true);box(x,6.1,z,.12,1.4,.12,palette.trim);}for(const y of [5.64,6.03,6.45])box(x,y,0,.055,.045,52,palette.trim);}
  box(0,3,-25,52,6,1.4,palette.rock,true,true);box(0,6.1,-25,52,.3,1.7,palette.trim);box(0,2,25,52,4,1.4,palette.shade,true,true);
  // Concrete industrial wings with roof ducts, bands and clerestory glazing.
  function building(x:number,z:number,w:number,d:number,h:number,col:string){box(x,h/2,z,w,h,d,col,true,true);box(x,h,z,w+.5,.31,d+.45,palette.roof);box(x,h-.8,z+d/2+.05,w,.14,.17,palette.trim);for(let dx=-w/2+1;dx<w/2-.3;dx+=1.85){box(x+dx,h*.73,z+d/2+.07,1.32,1,.13,'#292e29');box(x+dx,h*.73,z+d/2+.145,1.13,.76,.08,'#57605a');box(x+dx,h*.73,z+d/2+.21,.045,.8,.08,palette.trim);}for(let dx=-w/2+.5;dx<w/2;dx+=3.7)box(x+dx,h/2,z+d/2+.13,.18,h,.24,palette.shade,true);}
  building(-18,-14,12,12,9.1,'#797865');building(17,-16,14,14,9.4,'#686e5e');building(-20,5,8,10,7.2,'#7c7560');building(21,4,7,13,8,'#737461');building(1,-25,13,5,7.3,'#71705c');
  for(const [x,z,h] of [[-20,-15,9.2],[18,-18,9.5],[-17,-12,9.2],[20,4,8.1]] as const){box(x,h+.43,z,2.2,.85,1.5,'#535744',true);for(let i=0;i<7;i++)box(x-.83+i*.27,h+.42,z+.76,.14,.56,.06,'#2d322a');}
  box(1,2.2,-22.42,7.5,4.4,.25,'#373f35',true); for(let i=0;i<13;i++)box(1, .28+i*.32,-22.25,7.36,.057,.045,'#555745');
  box(1,4.65,-22.19,8,.24,.62,palette.trim);for(const x of [-3.02,5.02])box(x,2.25,-22.15,.34,4.55,.4,'#989079',true);
  // Watchtower and aerials on the skyline.
  for(const x of [-2.9,2.9])for(const z of [-30,-34])box(x,6.4,z,.37,12.8,.37,'#494b42');
  box(0,10.8,-32,6.8,.42,5.4,palette.trim);box(0,12.1,-32,5.3,2.6,3.8,'#5a5e50',true);box(0,13.52,-32,6,.29,4.4,palette.roof);
  for(let i=0;i<4;i++)box(-1.82+i*1.22,12.45,-30.05,1.05,.81,.11,'#353f3e');
  for(const [x,z,h] of [[-22,-17,13],[18,-21,15],[1,-32,17]] as const){box(x,h-1.5,z,.11,3,.1,'#3b4038');box(x,h-.48,z,1.4,.065,.065,'#3b4038');}
  function container(x:number,z:number,w:number,d:number,c:string,y=0){box(x,y+1.36,z,w,2.72,d,c,true,y===0);for(const xx of [x-w/2+.035,x+w/2-.035]){for(let i=.28;i<d-.20;i+=.30)box(xx,y+1.36,z-d/2+i,.13,2.48,.092,c);for(const yy of [y+.09,y+2.64])box(xx,yy,z,.14,.16,d,palette.trim);}for(const zz of [z-d/2,z+d/2]){for(let i=.25;i<w-.15;i+=.34)box(x-w/2+i,y+1.36,zz,.10,2.45,.10,c);for(const xx of [x-w/2+.04,x+w/2-.04])box(xx,y+1.36,zz,.19,2.72,.20,palette.trim);for(const yy of [y+.12,y+2.61])box(x,yy,zz,w,.16,.12,palette.trim);}}
  container(-10,-1,3.1,8.6,palette.orange);container(-10,-2.7,3.1,5.4,'#686746',2.72);container(11,-7,3.3,9.2,palette.green);container(11,-8.2,3.3,6.6,'#75674c',2.72);container(15,8,7.2,3.2,'#655b45');container(-14,13,3.2,7,'#566255');container(18,-4,3.1,6,'#7b533d');
  function crate(x:number,z:number,s:number){box(x,s/2,z,s,s,s,'#776650',true,true);for(const zz of [z-s/2-.02,z+s/2+.02]){for(const dx of [-.43,.43])box(x+s*dx,s/2,zz,s*.12,s,.055,'#504b3b');for(const yy of [s*.12,s*.89])box(x,yy,zz,s,.12,.06,'#928063');}}
  for(const [x,z,s] of [[-5,-7,1.6],[-6.5,-8,1.1],[5,2,1.53],[6,3.2,1.15],[-5,7,1.62],[5,-14,1.65],[-15,1,1.8],[16,16,1.6],[.2,-13,1.42]] as const)crate(x,z,s);
  for(const [x,z] of [[-22,12],[22,11],[-8,-19],[8,-20]] as const){box(x,2.7,z,.12,5.4,.12,palette.trim);box(x,5.3,z,.63,.16,.32,palette.trim);box(x,5.2,z,.5,.06,.23,'#b5a982');}
  // Stencilled signs are generated as in-world textures.
  function sign(text:string,x:number,y:number,z:number,w:number,h:number){const c=document.createElement('canvas');c.width=512;c.height=128;const q=c.getContext('2d')!;q.fillStyle='#343b32';q.fillRect(0,0,512,128);q.strokeStyle='#909076';q.lineWidth=5;q.strokeRect(9,9,494,110);q.fillStyle='#c4b78b';q.font='bold 63px monospace';q.textAlign='center';q.textBaseline='middle';q.fillText(text,256,69);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex}));o.position.set(x,y,z);scene.add(o);}
  sign('FREIGHT 01',1,5.4,-22.45,5.6,1.4);sign('BAY 02',17,5.15,-8.9,3.6,.9);sign('CARGO',-18,4.12,-7.9,3.6,.9);
  scene.updateMatrixWorld(true);
  const batches=new Map<T.Material,T.Mesh[]>();
  for(const o of [...scene.children]){
    if(!(o instanceof T.Mesh)||!(o.geometry instanceof T.BoxGeometry))continue;
    const list=batches.get(o.material)??[];list.push(o);batches.set(o.material,list);
  }
  for(const [material,parts] of batches){
    const transformed=parts.map(m=>m.geometry.clone().applyMatrix4(m.matrixWorld));
    const geometry=mergeGeometries(transformed);transformed.forEach(g=>g.dispose());
    if(!geometry)continue;
    const batch=new T.Mesh(geometry,material);batch.castShadow=batch.receiveShadow=true;scene.add(batch);
    for(const m of parts){scene.remove(m);if(!walls.includes(m))m.geometry.dispose();}
  }
  return {obstacles,walls};
}
