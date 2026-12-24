import {Court} from "./Courts"
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type AirHockeySeat,
  airHockeyPushSteps,
  airHockeyPushTarget,
  airHockeyStepMs,
  createAirHockey,clampAirHockeyMallet,
  moveAirHockeyMallet,
  type Vector2,
} from "@tabletop-arcade/shared";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { type Group, MathUtils, type Mesh, PerspectiveCamera } from "three";
import { AirHockeyMallet, AirHockeyPuck } from "./AirHockeyPieces";
import { AirHockeyRink } from "./AirHockeyRink";
import {Plane,Raycaster,Vector2 as ScreenPoint,Vector3} from "three";
function positionAirHockeyCamera(camera:PerspectiveCamera,seat:AirHockeySeat,aspect:number,t:number){
 const angle=(.925+t*.6457)
 const distance=Math.max(2.4,3.87/aspect)
 camera.position.set((seat===0?1:-1)*Math.cos(angle)*distance,Math.sin(angle)*distance,0)
 camera.up.set(seat===0?-1:1,0,0)
 camera.lookAt(0,0,0)
 camera.aspect=aspect
 camera.fov=39
 camera.updateProjectionMatrix()
 camera.updateMatrixWorld()
}
function Tracker({seat,target,active}:Pick<Parameters<typeof Pieces>[0],"seat"|"target"|"active">){
 const {gl,camera}=useThree()
 useLayoutEffect(()=>{
 if(!active)return
 const canvas=gl.domElement
 const ray=new Raycaster(),plane=new Plane(new Vector3(0,1,0)),point=new Vector3()
 function move(e:PointerEvent){
 if(e.pointerType!=="mouse"||document.pointerLockElement)return
 const r=canvas.getBoundingClientRect()
 ray.setFromCamera(new ScreenPoint(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera)
 if(ray.ray.intersectPlane(plane,point))target.current=clampAirHockeyMallet(seat,{x:point.x,y:point.z})
 }
 canvas.addEventListener("pointermove",move)
 return ()=>canvas.removeEventListener("pointermove",move)
 },[gl,camera,seat,target,active])
 return null
}
import type { AirHockeyUpdates } from "./airHockeyUpdates";

const initial = createAirHockey();
const cameraFlightSeconds = 0.6;

function Camera({
  seat,
  overhead,
}: {
  seat: AirHockeySeat;
  overhead: boolean;
}) {
  const { camera, size } = useThree();
  const [motionPreference] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)"),
  );
  const destination = overhead ? 1 : 0;
  const flight = useRef({
    position: destination,
    from: destination,
    to: destination,
    elapsed: 0,
  });
  const aspect = size.width / size.height;

  useLayoutEffect(() => {
    if (
      camera instanceof PerspectiveCamera &&
      Number.isFinite(aspect) &&
      aspect > 0
    )
      positionAirHockeyCamera(camera, seat, aspect, flight.current.position);
  }, [camera, aspect, seat]);

  useFrame((_, delta) => {
    if (
      !(camera instanceof PerspectiveCamera) ||
      !Number.isFinite(aspect) ||
      aspect <= 0
    )
      return;
    const current = flight.current;
    if (current.to !== destination) {
      current.from = current.position;
      current.to = destination;
      current.elapsed = 0;
    } else if (current.position !== destination) {
      current.elapsed += delta;
    }
    if (current.position === destination) return;
    const progress = MathUtils.smootherstep(
      current.elapsed,
      0,
      cameraFlightSeconds,
    );
    current.position = motionPreference.matches
      ? destination
      : MathUtils.lerp(current.from, current.to, progress);
    positionAirHockeyCamera(camera, seat, aspect, current.position);
  });
  return null;
}

function Pieces({
  seat,
  updates,
  target,
  pushedAt,
  active,
}: {
  seat: AirHockeySeat;
  updates: AirHockeyUpdates | null;
  target: RefObject<Vector2 | undefined>;
  pushedAt: RefObject<number>;
  active: boolean;
}) {
  const puck = useRef<Mesh>(null);
  const first = useRef<Group>(null);
  const second = useRef<Group>(null);
  const local = useRef(initial.mallets[seat]);

  useFrame((_, delta) => {
    const now = performance.now();
    const frame = updates?.sample(now) ?? initial;
    puck.current?.position.set(frame.puck.x, 0.01, frame.puck.y);
    const aim = active ? target.current : undefined;
    const moving =
      aim && now - pushedAt.current < airHockeyPushSteps * airHockeyStepMs
        ? airHockeyPushTarget(seat, aim)
        : aim;
    local.current = moving
      ? moveAirHockeyMallet(local.current, moving, Math.min(delta, 0.05))
      : frame.mallets[seat];
    for (const index of [0, 1] as const) {
      const position = index === seat ? local.current : frame.mallets[index];
      const mallet = index === 0 ? first : second;
      mallet.current?.position.set(position.x, 0, position.y);
    }
  });

  return (
    <>
      <AirHockeyPuck position={initial.puck} meshRef={puck} />
      <AirHockeyMallet
        position={initial.mallets[0]}
        seat={0}
        groupRef={first}
      />
      <AirHockeyMallet
        position={initial.mallets[1]}
        seat={1}
        groupRef={second}
      />
    </>
  );
}

export default function AirHockeyScene({
  overhead,
  ...props
}: Parameters<typeof Pieces>[0] & { overhead: boolean }) {
  return (
    <Canvas camera={{ near: 0.1, far: 30 }} dpr={[1, 1.5]}>
      <Camera seat={props.seat} overhead={overhead} />
      <hemisphereLight args={["#fffaff","#edacd5",1.61]}/>
      <directionalLight position={[-2, 4, 3]} intensity={1.6} />
      <group rotation={[0,props.seat===0?Math.PI/2:-Math.PI/2,0]}><Court hockey/></group><AirHockeyRink />
      <Tracker {...props}/><Pieces {...props} />
    </Canvas>
  );
}
