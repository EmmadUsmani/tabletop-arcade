import {useFrame} from '@react-three/fiber'
import {useRef,useLayoutEffect} from 'react'
import type {RoomGame} from '@tabletop-arcade/shared'
import {Object3D, type Group,type InstancedMesh,Color} from 'three'

type V=[number,number,number]
const tau=2*Math.PI
const ink='#26203e',cream='#fff3cb',orange='#ff7126',red='#f22d46'
export const plumage={blackjack:'#ffb714',pool:'#ff717f',air_hockey:'#5494fc'}
const sides=[-1,1]
function Orb({p,s,c,r=[0,0,0]}:{p:V;s:V;c:string;r?:V}){
 return <mesh position={p} scale={s} rotation={r} castShadow receiveShadow><sphereGeometry args={[1,32,20]}/><meshStandardMaterial color={c} roughness={.52}/></mesh>
}
function Band({y,r,c,w}:{y:number;r:number;c:string;w:number}){
 return <mesh position={[0,y,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[r,w,12,48]}/><meshStandardMaterial color={c}/></mesh>
}

export function Pilot({game,small=false,cheer=false}:{game:RoomGame;small?:boolean;cheer?:boolean}){
 const color=plumage[game],penguin=game==='air_hockey'
 const eyes=useRef<Group>(null),prop=useRef<Group>(null),head=useRef<Group>(null)
 useFrame(({clock,pointer})=>{
 const t=clock.elapsedTime
 if(eyes.current)eyes.current.scale.y=.08+.92*Math.min(1,Math.abs(Math.sin(t*1.13))*12)
 if(prop.current)prop.current.rotation.y=t*(cheer?24:8)
 if(head.current){head.current.rotation.y=pointer.x*.2+Math.sin(t*1.8)*.08;head.current.rotation.z=Math.sin(t*(cheer?12:2))*(cheer?.24:.05);head.current.position.y=Math.abs(Math.sin(t*6))*(cheer?.34:.025)}
 })
 return <group ref={head}>
 <Orb p={[0,0,0]} s={[1,.95,.94]} c={color}/>
 {penguin&&sides.map(i=><Orb key={i} p={[.28*i,-.1,.48]} s={[.54,.66,.49]} c={cream}/>)}
 <group position={[0,.02,0]} ref={eyes}>{sides.map(i=><group key={i} position={[.446*i,0,penguin?.95:.835]}>
 <Orb p={[0,0,0]} s={[.078,.118,.059]} c={ink}/>
 <Orb p={[-.02,.045,.052]} s={[.024,.026,.016]} c="white"/>
 </group>)}</group>
 {sides.map(i=><Orb key={i} p={[.62*i,-.16,penguin?.858:.719]} r={[0,i*.69,0]} s={[.145,.072,.035]} c={game==='pool'?'#e73750':'#ff7967'}/>)}
 <Orb p={[0,-.235,.937]} s={[.32,.108,.31]} c="#d73822"/>
 <Orb p={[0,-.15,.98]} s={[.393,.127,.35]} c={orange}/>
 {sides.map(i=><Orb key={i} p={[i*.105,-.042,1.128]} s={[.022,.012,.04]} c="#a94529"/>)}
 {small?<group>{sides.map(i=><Orb key={i} p={[i*.1,.94,0]} r={[.48,0,-i*.45]} s={[.1,.25,.1]} c={color}/>)}</group>:<>
 <group position={[0,.46,0]} rotation={[-.22,0,0]}>
 <Orb p={[0,.05,0]} s={[.948,.56,.935]} c={ink}/>
 <Band y={-.047} r={.909} c="#7d3440" w={.064}/>
 <Orb p={[0,.025,.936]} s={[.29,.06,.06]} c="#ffc452"/>
 {sides.map(i=><group key={i} position={[.403*i,.025,.85]} rotation={[0,i*.42,0]}>
 <Orb p={[0,0,0]} s={[.397,.397,.142]} c="#602b39"/>
 <mesh position={[0,0,.104]}><torusGeometry args={[.308,.057,16,48]}/><meshStandardMaterial color="#ffb226" roughness={.34}/></mesh>
 <Orb p={[0,0,.108]} s={[.276,.276,.115]} c="#183965"/>
 <Orb p={[-.085,.09,.215]} s={[.105,.047,.012]} r={[0,0,.7]} c="#97eeff"/>
 <Orb p={[.04,.154,.202]} s={[.035,.035,.02]} c="white"/>
 </group>)}
 <Orb p={[0,.65,0]} s={[.052,.18,.052]} c={ink}/>
 <group ref={prop} position={[0,.79,0]}>{sides.map(i=><Orb key={i} p={[i*.414,0,0]} s={[.44,.046,.134]} r={[.34,0,0]} c={red}/>)}</group>
 <Orb p={[0,.81,0]} s={[.123,.12,.123]} c="#ffce24"/>
 </group>
 <Band y={-.62} r={.766} c={red} w={.133}/>
 <Band y={-.74} r={.689} c="#b61e41" w={.105}/>
 </>}
 </group>
}
function Wing({side,color}:{side:number;color:string}){
 const ref=useRef<Group>(null)
 useFrame(({clock})=>{if(ref.current)ref.current.rotation.z=side*(.17+.3*Math.sin(clock.elapsedTime*2.7))})
 return <group ref={ref} position={[side*1.07,-.76,0]} scale={[side,1,1]}>
 <Orb p={[.72,0,0]} s={[1.1,.33,.77]} c={color}/>
 {[0,1,2,3].map(j=><Orb key={j} p={[1.31-j*.16,0,.46-j*.38]} r={[0,.22+j*.14,0]} s={[1.03-j*.07,.207,.297]} c={color}/>)}
 </group>
}
export function Carrier({game,children,cheer=false}:{game:RoomGame;children?:React.ReactNode;cheer?:boolean}){
 const color=plumage[game]
 return <group>
 <Orb p={[0,-1.04,0]} s={[1.76,1.05,2.51]} c={color}/>
 <Orb p={[0,-1.47,.1]} s={[1.48,.73,2.23]} c={cream}/>
 {sides.map(i=><group key={i}>
 <Wing side={i} color={color}/>
 <Orb p={[i*.55,-1.52,-1.85]} s={[.306,.137,.52]} r={[.32,-.21*i,0]} c={orange}/>
 {[0,1].map(j=><Orb key={j} p={[i*(.24+j*.34),-.68,-2.24]} s={[.32,.24,.91]} r={[.58,-i*(.17+.34*j),0]} c={color}/>)}
 </group>)}
 <group position={[0,-.33,2.04]} scale={1.23}><Pilot game={game} cheer={cheer}/></group>
 {children}
 </group>
}

function Clouds({home}:{home:boolean}){
 const ref=useRef<InstancedMesh>(null)
 useLayoutEffect(()=>{
 if(!ref.current)return
 const o=new Object3D()
 let seed=287
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 for(let i=0;i<96;i++){
 const a=rand()*tau,d=5+rand()*20,x=Math.sin(a)*d,z=Math.cos(a)*d
 const y=home?(z>0?-6-rand()*3:rand()*8-7):-2.4-rand()*6
 const size=.43+rand()*1.25
 for(let j=0;j<6;j++){
 const r=(.51+rand()*.63)*size
 o.position.set(x+(j-2.5)*.73*size,y+r*.44,z+rand()*.82)
 o.scale.set(r*1.25,r,r);o.updateMatrix();ref.current.setMatrixAt(i*6+j,o.matrix)
 }
 }
 ref.current.instanceMatrix.needsUpdate=true
 },[home])
 useFrame(({clock})=>{if(ref.current)ref.current.rotation.y=clock.elapsedTime*.012})
 return <instancedMesh args={[undefined,undefined,576]} ref={ref} frustumCulled={false}><sphereGeometry args={[1,16,12]}/><meshLambertMaterial color="#fff7ea" emissive="#b6b1d8" emissiveIntensity={.48}/></instancedMesh>
}

export function Balloon({p,scale,c}:{p:V;scale:number;c:string}){
 const ref=useRef<Group>(null)
 useFrame(({clock})=>{if(ref.current){ref.current.position.y=p[1]+Math.sin(clock.elapsedTime+p[0])*.24;ref.current.rotation.z=.1*Math.sin(clock.elapsedTime*.6+p[0])}})
 return <group ref={ref} position={p} scale={scale}>
 {Array.from({length:12},(_,j)=><group rotation={[0,j*tau/12,0]} key={j*2}><Orb p={[0,0,.455]} s={[.299,1.07,.51]} c={j%2?cream:c}/></group>)}
 <mesh position={[0,-.86,0]}><cylinderGeometry args={[.7,.256,.62,24]}/><meshStandardMaterial color={c}/></mesh>
 <Band y={-1.16} r={.26} w={.043} c={cream}/>
 {sides.map(i=><Orb key={i} p={[.2*i,-1.4,0]} s={[.019,.34,.019]} c={ink}/>)}
 <mesh position={[0,-1.76,0]}><cylinderGeometry args={[.29,.21,.35,8]}/><meshStandardMaterial color="#c2633b"/></mesh>
 </group>
}

export function Sky({game,home=false}:{game:RoomGame;home?:boolean}){
 const top={blackjack:'#39b6ff',pool:'#9273f5',air_hockey:'#4876ec'}[game]
 const bottom={blackjack:'#fff4db',pool:'#ffb695',air_hockey:'#9afbea'}[game]
 return <>
 <mesh frustumCulled={false} renderOrder={-10}><planeGeometry args={[2,2]}/><shaderMaterial depthWrite={false} depthTest={false} uniforms={{a:{value:new Color(top)},b:{value:new Color(bottom)}}} vertexShader="varying float v; void main(){v=uv.y; gl_Position=vec4(position.xy,1.,1.);}" fragmentShader={`uniform vec3 a,b; varying float v; void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-.16,1.04,v)),1.);
 #include <colorspace_fragment>
 }`}/></mesh>
 <Clouds home={home}/>
 {home?<><Balloon p={[5.8,1.4,-3]} c={red} scale={.61}/><Balloon p={[-5,.05,-6]} c="#fb7735" scale={.45}/><Balloon p={[.25,-2,-5]} c="#8553de" scale={.32}/></>:<>
 <Balloon p={[-5,-1.6,-4]} c={red} scale={.74}/><Balloon p={[4,-2,-3.3]} c="#ff8529" scale={.51}/><Balloon p={[-3.65,-2.5,1]} c="#8640de" scale={.38}/>
 </>}
 </>
}
