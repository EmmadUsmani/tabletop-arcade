import {Canvas,useFrame} from '@react-three/fiber'
import {type RoomGame,poolTable} from '@tabletop-arcade/shared'
import {useRef,useState} from 'react'
import type {Group} from 'three'
import {Carrier,Sky} from './Flight'
import {BlackjackSurface} from './BlackjackSurface'
import {BlackjackPreviewPieces} from './BlackjackPreviewPieces'
import PoolTable from './PoolTable'
import {PoolBallModel} from './PoolPieces'
import {homePoolRack} from './homePoolMotion'
import {AirHockeyRink} from './AirHockeyRink'
import {AirHockeyMallet,AirHockeyPuck} from './AirHockeyPieces'

function Flight({game}:{game:RoomGame}){
 const ref=useRef<Group>(null),start=useRef<number>(undefined),flip=useRef(-10)
 const [cheer,setCheer]=useState(false)
 useFrame(({clock,pointer,size})=>{
 const t=clock.elapsedTime
 start.current??=t
 const enter=Math.max(0,1-(t-start.current)*1.25)**3
 const roll=Math.min(1,(performance.now()/1000-flip.current)/1.1)
 if(roll>=1&&cheer)setCheer(false)
 if(!ref.current)return
 const compact=size.width/size.height<1.22
 ref.current.position.set((compact?0:1.69)+enter*7,(compact?1.35:.38)+Math.sin(t*1.9)*.095+Math.sin(roll*Math.PI)*.7,0)
 ref.current.rotation.set(.32+pointer.y*.09,-.98+pointer.x*.24+Math.sin(t*.66)*.08+Math.PI*2*roll*roll*(3-2*roll),-.09+.045*Math.sin(t*1.5))
 ref.current.scale.setScalar(compact?Math.min(.65,size.width/size.height*1.1):Math.min(1,size.width/size.height*.65))
 })
 return <group ref={ref} onClick={()=>{flip.current=performance.now()/1000;setCheer(true)}}>
 <Carrier game={game} cheer={cheer}>
 <group position={[0,.01,-.57]}>
 {game==='blackjack'?<group rotation={[0,Math.PI/2,0]} scale={.35}><BlackjackSurface miniature/><BlackjackPreviewPieces interactive={false}/></group>:game==='pool'?<group rotation={[0,Math.PI/2,0]} scale={1.27}><group position={[-poolTable.length/2,0,poolTable.width/2]}><PoolTable showFloor={false}/>{homePoolRack.map(b=><PoolBallModel key={b.number} {...b}/>)}</group></group>:<group scale={1.62}><AirHockeyRink/><AirHockeyMallet seat={0} position={{x:.1,y:.53}}/><AirHockeyMallet seat={1} position={{x:-.1,y:-.53}}/><AirHockeyPuck position={{x:.1,y:-.1}}/></group>}
 </group></Carrier></group>
}
export default function HomePreview({game}:{game:RoomGame}){
 return <Canvas camera={{position:[0,0,11],fov:38,far:70}} dpr={[1,1.5]}>
 <hemisphereLight args={['#fffbf5','#e3b2ff',1.72]}/><directionalLight position={[-4,8,4]} intensity={2.05} color="#fff3df"/><directionalLight position={[3,4,-5]} intensity={2.4} color="#fff7ad"/>
 <Sky home game={game}/><Flight key={game} game={game}/>
 </Canvas>
}
