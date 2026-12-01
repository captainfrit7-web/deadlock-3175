import { MathUtils, Vector3 } from 'three';

const up=new Vector3(0,1,0);
const damp=(from:number,to:number,rate:number,dt:number)=>MathUtils.lerp(from,to,1-Math.exp(-rate*dt));
const SLIDE_DURATION=.68;
type Resolve=(x:number,z:number,y:number)=>{x:boolean;z:boolean};

export function createMovement(position:Vector3){
  const velocity=new Vector3(),wish=new Vector3();
  let vertical=0,timer=0,cooldown=0,stride=0,landing=0,eye=1.68,strength=0,lean=0;
  const reset=()=>{velocity.set(0,0,0);vertical=timer=cooldown=stride=landing=strength=lean=0;eye=1.68;};
  const jump=()=>{if(position.y===0&&timer===0){vertical=4.2;position.y=.001;}};
  const slide=(x:number,z:number,yaw:number,crouched:boolean)=>{
    if(position.y!==0||cooldown>0||timer>0||crouched||(!x&&!z))return false;
    // Carry the existing direction through a slide rather than snapping to the camera heading.
    if(velocity.length()<1.9)velocity.set(x,0,z).normalize().applyAxisAngle(up,yaw).multiplyScalar(6.5);
    else velocity.setLength(MathUtils.clamp(velocity.length()+2.5,6.5,7.5));
    timer=SLIDE_DURATION;cooldown=1.18;return true;
  };
  function step(dt:number,x:number,z:number,yaw:number,crouched:boolean,aiming:boolean,resolve:Resolve){
    cooldown=Math.max(0,cooldown-dt);
    if(timer>0){timer=Math.max(0,timer-dt);velocity.multiplyScalar(Math.exp(-1.92*dt));}
    else{
      const speed=crouched?2.0:aiming?2.75:4.65;
      wish.set(x,0,z);if(wish.lengthSq()>1)wish.normalize();wish.applyAxisAngle(up,yaw).multiplyScalar(speed);
      const rate=position.y>0?2.2:(x||z?11:15);
      velocity.x=damp(velocity.x,wish.x,rate,dt);velocity.z=damp(velocity.z,wish.z,rate,dt);
    }
    const hit=resolve(velocity.x*dt,velocity.z*dt,position.y);
    if(hit.x)velocity.x=0;if(hit.z)velocity.z=0;
    if(timer>0&&velocity.lengthSq()<2)timer=0;
    if(position.y>0){position.y+=vertical*dt;vertical-=15.8*dt;if(position.y<=0){position.y=0;landing=Math.min(.12,Math.abs(vertical)*.024);vertical=0;}}
    const speed=velocity.length(), sliding=timer>0, airborne=position.y>0;
    if(!airborne&&!sliding)stride+=dt*speed*2.5;
    strength=damp(strength,airborne||sliding?0:Math.min(1,speed/4.65),11,dt);
    eye=damp(eye,sliding?.94:crouched?1.16:1.68,sliding?17:11,dt);
    lean=damp(lean,sliding?.055:airborne?0:-x*strength*.015,11,dt);
    landing=damp(landing,0,13,dt);
    const bob=Math.sin(stride*2)*strength;
    return {speed,stride,strength,bob,lean,sliding,eye:position.y+eye+bob*.023-landing,mode:sliding?'SLIDING':airborne?'AIRBORNE':crouched?'CROUCHED':speed>.24?'MOVING':'STANDING'};
  }
  return {reset,jump,slide,step};
}
