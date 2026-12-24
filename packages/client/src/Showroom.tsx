import {Canvas,useFrame,useThree} from "@react-three/fiber";
import {type RoomGame, poolTable,airHockeyTable} from "@tabletop-arcade/shared";
import {useRef} from "react";
import {type Group,MathUtils} from "three";
import {AirHockeyMallet,AirHockeyPuck} from "./AirHockeyPieces";
import {Contact,Finish,Reflections} from "./Club";
import {PoolBallModel} from "./PoolPieces";
import {Card,ChipStack} from "./TablePieces";

function Display({game}:{game:RoomGame}){
 const root=useRef<Group>(null);
 const {width,height}=useThree(s=>s.size);
 const narrow=width/height<1.1;
 const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
 useFrame(({camera,pointer,clock},dt)=>{
 if(!root.current)return;
 const t=reduced?0:clock.elapsedTime;
 root.current.rotation.y=MathUtils.damp(root.current.rotation.y,reduced?0:pointer.x*.115+Math.sin(t*.36)*.055,5,dt);
 const pitch=(game==="blackjack"?.96:game==="pool"?.43:.54)+(reduced?0:pointer.y*.055);
 const distance=narrow?10:8;
 camera.position.set(0,.7+distance*Math.sin(pitch),distance*Math.cos(pitch));camera.lookAt(0,.7,0)
 })
 return <>
 <Reflections/>
 <hemisphereLight args={["#d5edff","#44312b",.45]}/>
 <directionalLight castShadow shadow-mapSize={[2048,2048]} shadow-bias={-.00018} shadow-normalBias={.005} shadow-radius={5} color="#ffe1be" position={[-4,7,3]} intensity={2}/>
 <pointLight position={[3.4,4,-2]} intensity={58} color={game==="air_hockey"?"#6bcfff":"#fff6de"}/>
 <mesh position={[0,-.002,0]} rotation-x={-Math.PI/2} receiveShadow><planeGeometry args={[70,70]}/><Finish repeat={38} color={game==="pool"?"#157676":game==="blackjack"?"#125746":"#436894"}/></mesh>
 <group position={narrow?[.4,0,-1.9]:[width/height*1.12,0,0]} ref={root}>
 {game==="pool"?<>
 {([[8,0,.75,0],[3,-1.65,-.55,-.88],[9,1.86,-.1,.51],[2,-.25,-2.14,.49],[5,2,-2.45,-.19]] as const).map(([n,x,z,a])=><group key={n} position={[x,0,z]} rotation={[0,a,0]} scale={1/poolTable.ballRadius}><PoolBallModel number={n} position={{x:0,y:0}}/></group>)}
 <group rotation-y={-.31} position={[-1,.19,2.55]}>
 <mesh rotation-z={Math.PI/2} castShadow><cylinderGeometry args={[.15,.24,16,40]}/><Finish wood color="#f2b679" repeat={1}/></mesh>
 {[-.4,-.32,-.24,.2].map(x=><mesh key={x} position-x={x} rotation-z={Math.PI/2}><cylinderGeometry args={[.202,.202,x===.2?.72:.04,40]}/><meshStandardMaterial color={x===.2?"#101115":"#eebd74"} metalness={.45} roughness={.23}/></mesh>)}</group>
 </>:game==="blackjack"?<group scale={1.65} rotation-y={-.13}>
 <Card rank="A" suit="♠" position={[-.5,.027,.14]} color="#131725" angle={.22}/>
 <Card rank="K" suit="♥" position={[.15,.075,.24]} color="#c71421" angle={-.31}/>
 <ChipStack position={[1,0,-.53]} count={10} color="#ae1a14" accent="#ffe5ae"/>
 <ChipStack position={[.45,0,-.94]} count={6} color="#142339" accent="#fff4cf"/>
 <ChipStack position={[1.12,0,.2]} count={3} color="#d68b19" accent="#fff3d6"/>
 </group>:<>
 <group scale={1.38/airHockeyTable.malletRadius} position={[.32,0,.15]}><AirHockeyMallet position={{x:0,y:0}} seat={0}/></group>
 <group scale={1.15/airHockeyTable.malletRadius} position={[-1.5,0,-2.24]}><AirHockeyMallet position={{x:0,y:0}} seat={1}/></group>
 <group scale={.74/airHockeyTable.puckRadius} position={[-1.42,0,1.5]}><AirHockeyPuck position={{x:0,y:0}}/></group>
 <mesh rotation-x={-Math.PI/2}><ringGeometry args={[2.64,2.7,96]}/><meshStandardMaterial color="#e9f4ff"/></mesh>
 <group position={[0,.001,0]}><Contact size={4}/></group>
 </>}
 </group></>
}
export default function Showroom({game}:{game:RoomGame}){
 return <Canvas shadows="percentage" camera={{fov:32,position:[0,4,7]}} dpr={[1,1.25]}><Display game={game}/></Canvas>
}
