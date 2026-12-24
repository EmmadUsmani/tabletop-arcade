import {Canvas,useThree} from "@react-three/fiber";
import {poolTable,type RoomGame} from "@tabletop-arcade/shared";
import {useLayoutEffect} from "react";
import {PerspectiveCamera} from "three";
import {AirHockeyMallet,AirHockeyPuck} from "./AirHockeyPieces";
import {AirHockeyRink} from "./AirHockeyRink";
import {BlackjackPreviewPieces} from "./BlackjackPreviewPieces";
import {BlackjackSurface} from "./BlackjackSurface";
import {homePoolRack} from "./homePoolMotion";
import {Inn} from "./Inn";
import {Light,Shade} from "./Light";
import {PoolBallModel,PoolCueModel} from "./PoolPieces";
import PoolTable from "./PoolTable";

function Framing(){
 const {camera,size}=useThree();
 useLayoutEffect(()=>{
 if(!(camera instanceof PerspectiveCamera))return;
 camera.fov=2*Math.atan(1.6*Math.tan(Math.PI/10)/camera.aspect)*180/Math.PI;
 camera.lookAt(0,1.2,0);camera.updateProjectionMatrix();
 },[camera,size])
 return null
}
export default function Hall({game}:{game:RoomGame}){
 return <Canvas aria-hidden="true" camera={{position:[0,3.4,11],fov:36}} shadows="percentage" frameloop="demand" dpr={[1,1.5]}>
 <Framing/><Inn view="hall"/><Light/>
 <group position={[-3.86,game==="blackjack"?.16:0,0]} scale={.304}>
 <Shade w={15} d={11} y={-1.32}/>
 <BlackjackSurface/><BlackjackPreviewPieces interactive={false}/>
 </group>
 <group position={[0,game==="pool"?.16:0,0]} rotation={[0,-.32,0]} scale={1.15}>
 <Shade w={4.5} d={3.1} y={-.735}/>
 <group position={[-poolTable.length/2,0,poolTable.width/2]}>
 <PoolTable showFloor={false}/>
 {homePoolRack.map(ball=><PoolBallModel key={ball.number} {...ball}/>)}
 <PoolCueModel position={{x:.99,y:poolTable.width/2}} shot={{direction:{x:1,y:0},tipOffset:{x:0,y:0},power:.3}} showSpin={false}/>
 </group></group>
 <group position={[3.86,game==="air_hockey"?.16:0,0]} rotation={[0,1.2,0]} scale={1.38}>
 <Shade w={2.4} d={3.35} y={-.44}/>
 <AirHockeyRink/>
 <AirHockeyMallet position={{x:-.1,y:.64}} seat={0}/>
 <AirHockeyMallet position={{x:.19,y:-.59}} seat={1}/>
 <AirHockeyPuck position={{x:-.11,y:.12}}/>
 </group>
 </Canvas>
}
