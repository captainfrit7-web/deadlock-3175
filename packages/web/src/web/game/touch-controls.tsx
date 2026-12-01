import { useRef, useState, type PointerEvent } from 'react';
import { ArrowDown, ArrowUp, Crosshair, Focus, RefreshCw, Repeat2, Wind } from 'lucide-react';
import type { createEngine, Hud } from './engine';

type Engine = ReturnType<typeof createEngine>;
type Point = { id: number; x: number; y: number };
const point = (e: PointerEvent): Point => ({ id: e.pointerId, x: e.clientX, y: e.clientY });

export function TouchControls({ engine, hud }: { engine: Engine; hud: Hud }) {
  const stick = useRef<Point | null>(null), look = useRef<Point | null>(null), fire = useRef<Point | null>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const [aiming, setAiming] = useState(false), [crouching, setCrouching] = useState(false);

  function grab(e: PointerEvent<HTMLElement>, target: {current: Point | null}, stickZone = false) {
    if (target.current || e.button !== 0) return false;
    e.preventDefault();
    target.current = point(e);
    if (stickZone) {
      const r = e.currentTarget.getBoundingClientRect();
      target.current.x = r.left + r.width / 2;
      target.current.y = r.top + r.height / 2;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    return true;
  }
  function release(e: PointerEvent, target: {current: Point | null}, reset?: () => void) {
    if (target.current?.id !== e.pointerId) return;
    target.current = null;
    reset?.();
  }
  function moveStick(e: PointerEvent) {
    const p = stick.current;
    if (p?.id !== e.pointerId) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    const length = Math.hypot(dx, dy), range = 33;
    const scale = Math.min(1, range / (length || 1));
    const deadzone = length < 4 ? 0 : scale;
    engine.touchMove(dx * deadzone / range, dy * deadzone / range);
    if (knob.current) knob.current.style.transform = `translate(${dx * scale}px,${dy * scale}px)`;
  }
  function stopStick(e: PointerEvent) {
    release(e, stick, () => {
      engine.touchMove(0, 0);
      if (knob.current) knob.current.style.transform = '';
    });
  }
  function turn(e: PointerEvent, target: {current: Point | null}) {
    const p = target.current;
    if (p?.id !== e.pointerId) return;
    engine.touchLook(e.clientX - p.x, e.clientY - p.y);
    target.current = point(e);
  }
  const stopFire = (e: PointerEvent) => release(e, fire, () => engine.touchFire(false));
  const stopLook = (e: PointerEvent) => release(e, look);
  const press = (action: () => void) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      action();
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => { if (!e.detail) action(); },
  });

  return <div className="touch-controls" aria-label="Touch controls" onContextMenu={e => e.preventDefault()}>
    <div className="touch-look" aria-label="Drag to look" onPointerDown={e => grab(e, look)} onPointerMove={e => turn(e, look)} onPointerUp={stopLook} onPointerCancel={stopLook} onLostPointerCapture={stopLook}/>
    <div className="touch-stick" aria-label="Movement joystick" onPointerDown={e => {if (grab(e, stick, true)) moveStick(e);}} onPointerMove={moveStick} onPointerUp={stopStick} onPointerCancel={stopStick} onLostPointerCapture={stopStick}>
      <i/><span ref={knob}/>
    </div>
    <div className="touch-mobility">
      <button type="button" aria-label="Jump" {...press(engine.touchJump)}><ArrowUp/>JUMP</button>
      <button type="button" aria-label="Slide" {...press(engine.touchSlide)}><Wind/>SLIDE</button>
      <button type="button" aria-label="Crouch" aria-pressed={crouching} {...press(() => {engine.touchCrouch();setCrouching(!crouching);})}><ArrowDown/>DUCK</button>
    </div>
    <div className="touch-combat">
      <button type="button" aria-label="Switch weapon" {...press(engine.touchCycle)}><Repeat2/>KIT</button>
      <button type="button" aria-label="Reload" {...press(engine.touchReload)}><RefreshCw/>LOAD</button>
      <button type="button" aria-label="Aim down sights" aria-pressed={aiming} {...press(() => {engine.touchAim(!aiming);setAiming(!aiming);})}><Focus/>AIM</button>
      <button type="button" className="touch-fire" aria-label={hud.slot === 3 ? 'Throw' : 'Fire'} onPointerDown={e => {if (grab(e, fire)) engine.touchFire(true);}} onPointerMove={e => turn(e, fire)} onPointerUp={stopFire} onPointerCancel={stopFire} onLostPointerCapture={stopFire} onClick={e => {if (!e.detail) {engine.touchFire(true);engine.touchFire(false);}}}><Crosshair/>{hud.slot === 3 ? 'THROW' : 'FIRE'}</button>
    </div>
    <div className="touch-tactical" aria-label="Tactical inventory">{['Frag','Smoke','Flash'].map((name, i) => <button type="button" key={name} aria-label={`Equip ${name.toLowerCase()}`} aria-pressed={hud.slot === 3 && hud.tactical === i} {...press(() => engine.touchTactical(i))}>{name}<b>{hud.utility[i]}</b></button>)}</div>
  </div>;
}
