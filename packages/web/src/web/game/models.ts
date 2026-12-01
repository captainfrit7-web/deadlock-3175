import * as T from 'three';
import { gloves, weapons, type Loadout } from './equipment';

export const solid = (parent:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,color:number)=>{
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.78}));m.position.set(x,y,z);parent.add(m);return m;
};
export function makeBot(tier:number){
  const root=new T.Group();const armor=tier===2?0x7f5847:0x68604e, cloth=0x353831, dark=0x272a25;
  const parts=[solid(root,.56,.61,.33,0,1.19,0,cloth),solid(root,.52,.37,.11,0,1.22,.20,armor),solid(root,.42,.38,.39,0,1.71,0,dark),solid(root,.46,.20,.43,0,1.83,.015,armor),solid(root,.32,.082,.055,0,1.72,.215,0xff693c),solid(root,.23,.085,.05,0,1.05,.24,0x37372c)];
  for(const x of [-.17,0,.17])parts.push(solid(root,.117,.18,.065,x,1.14,.27,0x414139));
  const legs=[-.16,.16].map(x=>{const leg=new T.Group();leg.position.set(x,.86,0);root.add(leg);parts.push(solid(leg,.225,.67,.23,0,-.33,0,cloth),solid(leg,.231,.18,.24,0,-.36,.032,armor),solid(leg,.24,.16,.36,0,-.76,.047,dark));return leg;});
  for(const x of [-.37,.37]){const arm=solid(root,.19,.54,.22,x,1.23,.12,cloth);arm.rotation.x=-.66;parts.push(arm);}
  parts.push(solid(root,.13,.14,.53,.28,1.25,.46,dark),solid(root,.066,.064,.34,.28,1.27,.82,dark));
  for(const p of parts)p.castShadow=true;
  return {root,parts,legs};
}
export function makeView(loadout:Loadout,slot:number,tactical=0){
  const g=new T.Group(); const metal=0x32372f,black=0x1b211d,highlight=0x666950,glove=gloves[loadout.glove].color,skin=0x766350;
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,c:number)=>solid(g,w,h,d,x,y,z,c);
  const arm=box(.14,.145,.44,.105,-.10,.145,skin);arm.rotation.y=-.34;arm.rotation.x=.12;
  box(.147,.15,.20,.067,-.088,-.053,glove).rotation.x=.28;box(.145,.042,.11,.065,-.013,-.06,0x323427);
  let tip=-.82;
  if(slot===2){
    if(loadout.knife===2){
      for(const y of [-.049,.031]){
        box(.084,.062,.29,0,y,-.20,0x554c66);
        box(.011,.047,.25,.047,y,-.19,0x796d8b);
        for(let i=0;i<5;i++)box(.013,.022,.023,.055,y,-.11-i*.041,black);
        box(.092,.057,.06,0,y,-.337,0x9b958c);
      }
      for(const x of [-.053,.053])for(const y of [-.049,.031])box(.014,.032,.036,x,y,-.337,black);
      box(.043,.059,.058,0,-.04,-.038,highlight);
    }else{box(.084,.11,.28,0,-.008,-.19,black);box(.20,.055,.045,0,0,-.34,highlight);}
    const shape=new T.Shape();shape.moveTo(0,0);shape.lineTo(.10,.015);
    if(loadout.knife===0){shape.quadraticCurveTo(.39,.04,.41,.23);shape.quadraticCurveTo(.28,.11,.08,.09);}else if(loadout.knife===2){shape.lineTo(.33,.018);shape.quadraticCurveTo(.43,.02,.48,.071);shape.quadraticCurveTo(.38,.112,.22,.113);shape.lineTo(.07,.096);}else{shape.lineTo(.46,.015);shape.lineTo(.51,.055);shape.lineTo(.34,.105);shape.lineTo(.07,.108);}shape.lineTo(0,0);
    const blade=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.025,bevelEnabled:true,bevelSegments:1,bevelSize:.008,bevelThickness:.009}),new T.MeshStandardMaterial({color:loadout.knife===2?0xd1d3df:0xa7b7a7,metalness:.53,roughness:.33}));blade.rotation.y=Math.PI/2;blade.position.set(-.015,-.035,-.35);g.add(blade);
  } else if(slot===3){
    const c=[0x6d7844,0xabb3a1,0xa38b52][tactical];const can=new T.Mesh(new T.CylinderGeometry(.087,.08,.23,8),new T.MeshStandardMaterial({color:c,roughness:.7}));can.position.set(0,.064,-.22);can.rotation.x=.43;g.add(can);box(.17,.04,.14,0,.12,-.20,highlight);box(.053,.08,.045,0,.216,-.20,black);
  }else{
    const w=weapons[slot===0?loadout.primary:loadout.secondary]; const pistol=w.style===3;const sniper=w.style===2;const compact=w.style===1;
    const len=pistol?.30:sniper?.74:compact?.48:.59;
    box(pistol?.115:.146,.115,len,0,.05,-len*.36,metal);box(.117,.043,len*.92,0,.126,-len*.40,highlight);box(.13,.035,len*.72,0,.149,-len*.39,black);
    const grip=box(.096,.17,.105,0,-.05,-.023,black);grip.rotation.x=-.22;
    box(.109,.024,.21,0,-.024,-.15,black);
    if(!pistol){const mag=box(.09,.235,.16,0,-.072,-len*.53,black);mag.rotation.x=.23;box(.097,.03,.16,0,-.19,-len*.56,highlight);box(.15,.125,.18,0,.038,.075,black);}
    const barrel=sniper?.46:pistol?.06:.20;tip=-len*.86-barrel;
    box(.052,.051,barrel,0,.071,tip+barrel/2,black);box(.082,.08,.092,0,.071,tip,metal);
    if(sniper){const glass=new T.Mesh(new T.CylinderGeometry(.069,.055,.29,10),new T.MeshStandardMaterial({color:black}));glass.rotation.x=Math.PI/2;glass.position.set(0,.215,-.19);g.add(glass);box(.08,.07,.15,0,.175,-.19,black);box(.075,.045,.004,0,.221,-.041,0x4a655f);}
    else {box(.10,.034,.056,0,.167,-.082,black);for(const x of [-.043,.043])box(.021,.047,.034,x,.186,-.085,black);box(.037,.067,.036,0,.164,-len*.75,black);box(.017,.012,.015,0,.20,-len*.75,0xbbcf62);}
    if(!pistol){const other=box(.15,.13,.28,-.144,-.10,-len*.74,glove);other.rotation.z=.45;other.rotation.y=.37;}
  }
  const muzzle=new T.Mesh(new T.OctahedronGeometry(.105),new T.MeshBasicMaterial({color:0xffd372}));muzzle.scale.set(.66,.66,2.1);muzzle.position.set(0,.074,tip-.14);muzzle.visible=false;g.add(muzzle);return {g,muzzle};
}
export function dispose(root:T.Object3D){
  const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>();
  root.traverse(o=>{if(!(o instanceof T.Mesh))return;gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);if(m.map)ts.add(m.map);}});
  gs.forEach(x=>x.dispose());ms.forEach(x=>x.dispose());ts.forEach(x=>x.dispose());
}
