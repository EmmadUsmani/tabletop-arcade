import { Canvas,useFrame,useThree } from '@react-three/fiber'
import { useMemo,useRef } from 'react'
import * as T from 'three'
import {Model,cat,miniature} from './models'

function lamp(m:Model,x:number,y:number,z:number,r:number,peach:boolean){
 const c=peach?"+#ff6633":"+#ffb635"
 m.ell(x,y,z,r,r*1.24,r,c,0,16)
 for(const s of [-1,1]){
 m.cyl(x,y+s*r*1.19,z,r*.48,.25*r,"#411935",r*.48,12)
 for(let i=1;i<4;i++)m.cyl(x,y+s*r*i*.267,z,r*(Math.sqrt(1-(i*.215)**2)+.01),r*.045,peach?"#fd5425":"#ff9833",undefined,16)
 }
 m.cyl(x,y-r*1.63,z,.056*r,.702*r,"#ff6e37")
 m.ell(x,y-r*1.48,z,.157*r,.157*r,.157*r,"+#ffbb32",0,8)
}
function scenery(home:boolean){
 const m=new Model()
 let seed=91
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 for(let i=-14;i<=14;i++){
 const x=i*2.42,z=-14-rand()*3
 m.ell(x,0,-23,6,3+rand()*5,5,"#66509c",0,10)
 const tiers=Math.abs(i)===4?4:1+Math.floor(rand()*1.3)
 for(let j=0;j<tiers;j++){
 const w=2.24-j*.234,y=j*1.231+1.15
 m.box(x,y-.611,z,w*.858,1.37,1.46,"#522653")
 for(let a=-2;a<=2;a++)m.box(x+w*a*.149,y-.46,z+.745,w*.086,.506,.049,rand()>.25?"+#ff9744":"#aa4361")
 m.box(x,y-.48,z+.78,w*.858,.055,.075,"#61244b")
 m.cyl(x,y+.3,z,w*.296,.69,"#252256",w*.86,4)
 m.box(x,y,z,w*1.224,.11,w*1.22,"#291745")
 for(const s of [-1,1])m.box(x+s*w*.54,y+.048,z,w*.277,.134,w*1.24,"#322352",.0,s*.296)
 if(tiers>2&&j===tiers-1){
 m.cyl(x,y+1.02,z,.019,1.35,"#331945",.123,8)
 for(let a=0;a<3;a++)m.ell(x,y+.89+a*.265,z,.16,.126,.16,"#fa6946",0,10)
 }
 }
 }
 for(let i=0;i<43;i++){
 const x=rand()*36-18,z=-9-rand()*3
 m.ell(x,.46,z,1.35,.65+rand()*.79,1,"#39255d",0,10)
 if(i%2===0)lamp(m,x,.94,z+1,.16,true)
 }
 // Reflections break into narrow strokes along the far bank.
 for(let i=0;i<320;i++){
 const x=(Math.floor(rand()*21)-10)*1.45+rand()*.59,z=-10+rand()*10
 m.ell(x,.014,z,.046+rand()*.25,.008,.025,rand()>.7?"+#ff9852":"#c15c98",0,6)
 }
 for(const s of [-1,1]){
 const x=s*(home?6.72:6.26)
 for(let i=0;i<3;i++){
 const z=-4+i*3.2
 m.cyl(x,.56,z,.096,1.55,"#7b293f")
 lamp(m,x,1.58,z,.295,true)
 }
 m.box(x,.85,-.75,.117,.124,7.3,"#cc3e44")
 for(let a=0;a<3;a++){
 const z=-6+a*.85
 m.cyl(s*(7+a),1.95,z,.13,4.2,"#431b47",.245,8,s*.168)
 for(let i=0;i<43;i++){
 const dx=rand()*4-2
 m.ell(s*(7+a)+dx,3.59+a*.6+rand()*.98-dx*dx*.23,z+rand()*1.85,.28+rand()*.67,.31+rand()*.47,.6,["#c44282","#fa6f9c","#9e316e","#ff91a7"][i%4]!,0,8)
 }
 }
 for(let j=0;j<17;j++){
 const x=s*(2.92+rand()*4),z=2+rand()*4
 const r=rand()*.349+.14
 m.cyl(x,.025,z,r,.051,j%2?"#088586":"#176a75",r,14)
 if(j%3===1){
 for(let a=0;a<7;a++)m.ell(x+.113*Math.sin(a*.898),.156,z+.113*Math.cos(a*.898),.09,.068,.181,"#ff79ab",0,10,.59,a*.898)
 m.ell(x,.179,z,.104,.094,.104,"+#ffbe38",0,10)
 }
 }
 }
 for(let i=0;i<115;i++){
 const r=rand()*.025+.009
 m.ell(rand()*19-9.5,rand()*7,-6+rand()*10,r,r,r,"+#ffbc45",0,6)
 }
 if(home)for(const s of [-1,1]){
 function cord(a:number):[number,number,number]{return [s*(2.13+a*5),4.88+1.14*(a-.25)**2+.61*(1-a),2.35+a*2.1]}
 m.arc([cord(0),cord(.32),cord(.67),cord(1)],.027,"#28132d")
 for(let i=0;i<6;i++){
 const [x,y,z]=cord(i*.151+.052),r=.172+i*.057
 m.cyl(x,y-.12,z,.015,.28,"#42193d")
 lamp(m,x,y-r*1.16-.23,z,r,i%2===0)
 }
 }
 return m.bake()
}
const sky=`
varying vec3 p;
void main(){
vec3 v=normalize(p-cameraPosition);
float h=smoothstep(-.1,.24,v.y);
vec3 col=mix(vec3(1.,.19,.22),vec3(.15,.053,.38),smoothstep(-.135,.04,v.y));
col=mix(col,vec3(.011,.01,.099),h);
float moon=length(v.xy-vec2(.18,.002));
col+=vec3(.8,.34,.085)*exp(-moon*21.)+vec3(1.,.77,.29)*(1.-smoothstep(.044,.045,moon));
gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`
const water=`
varying vec3 p; uniform float time;
void main(){
vec2 q=p.xz;
float z=q.y+.12*sin(q.x*3.+time);
float rip=sin(17.*z+time+sin(q.x*4.1+z*1.7))*sin(q.x*2.+z*3.+time*.41);
float glint=smoothstep(.89,.99,rip);
float x=q.x+.13*rip;
vec3 col=mix(vec3(.014,.017,.102),vec3(.033,.165,.31),.5+.5*cos(z*2.7+sin(x*1.7)+rip*.37));
col+=vec3(.067,.23,.28)*glint;
col+=vec3(.35,.067,.18)*smoothstep(2.,11.,-z)*(.7+.3*rip);
col+=vec3(.83,.12,.032)*pow(max(0.,cos(1.028*x)),20.)*(.65+rip*.35)*smoothstep(-1.,4.,z);
gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`
const vertexShader='varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}'
export function River({home=false}:{home?:boolean}){
 const geometry=useMemo(()=>scenery(home),[home])
 const uniforms=useMemo(()=>({time:{value:0}}),[])
 const petals=useRef<T.InstancedMesh>(null)
 useFrame(({clock})=>{
 const t=clock.elapsedTime
 uniforms.time.value=t
 if(!petals.current)return
 const o=new T.Object3D()
 for(let i=0;i<70;i++){
 o.position.set(8*Math.sin(i*417.26)+.44*Math.sin(t+i),6-((t*.44+i*1.347)%6),Math.cos(i*673)*4)
 o.rotation.set(i+t,i+t*.35,t*.7+i*19)
 o.updateMatrix()
 petals.current.setMatrixAt(i,o.matrix)
 }
 petals.current.instanceMatrix.needsUpdate=true
 })
 return <>
 <mesh geometry={geometry}><meshStandardMaterial vertexColors roughness={.68}/></mesh>
 <mesh><sphereGeometry args={[42,32,18]}/><shaderMaterial side={T.BackSide} vertexShader={vertexShader} fragmentShader={sky}/></mesh>
 <mesh rotation={[-Math.PI/2,0,0]}><planeGeometry args={[66,66]}/><shaderMaterial vertexShader={vertexShader} fragmentShader={water} uniforms={uniforms}/></mesh>
 <instancedMesh ref={petals} args={[undefined,undefined,70]} frustumCulled={false}><sphereGeometry args={[.032,6,4]} /><meshBasicMaterial color="#ff92af"/></instancedMesh>
 </>
}
export function LuckyCat({kind=0}:{kind?:number}){
 const geometry=useMemo(()=>cat(kind),[kind])
 const ref=useRef<T.Mesh>(null)
 useFrame(({clock,pointer})=>{
 const t=clock.elapsedTime*2+kind
 if(!ref.current)return
 ref.current.rotation.y=.12*pointer.x+.06*Math.sin(t*.57)
 ref.current.rotation.z=.043*Math.sin(t*.69)
 ref.current.position.y=.036*Math.cos(t)
 })
 return <mesh ref={ref} geometry={geometry}><meshStandardMaterial vertexColors roughness={.51}/></mesh>
}
function Boat({kind,hot,hide}:{kind:number;hot:boolean;hide:boolean}){
 const geometry=useMemo(()=>miniature(kind),[kind])
 const ref=useRef<T.Group>(null)
 useFrame(({clock},dt)=>{
 const b=ref.current
 if(!b)return
 b.rotation.y=(1-kind)*.183+.033*Math.sin(clock.elapsedTime+kind)
 b.position.y=T.MathUtils.damp(b.position.y,hide?-4:hot?.22:0,6,dt)
 b.rotation.z=.012*Math.sin(clock.elapsedTime*1.33+kind*2)
 })
 return <group ref={ref} position={[(kind-1)*4.38,0,0]}>
 <mesh geometry={geometry}><meshStandardMaterial vertexColors roughness={.49}/></mesh>
 <group position={[0,1.79,-.405]} scale={1.19}><LuckyCat kind={kind}/></group>
 </group>
}
function Lens({focus}:{focus:number}){
 const {camera,size}=useThree()
 useFrame((state,dt)=>{
 const a=size.width/size.height
 const x=focus<0?0:4.38*(focus-1)+1.74
 const z=focus<0?Math.max(15,23.9/a):Math.max(9.3,14/a)
 camera.position.x=T.MathUtils.damp(camera.position.x,x,6,dt)
 camera.position.z=T.MathUtils.damp(camera.position.z,z,6,dt)
 camera.lookAt(camera.position.x+state.pointer.x*.086,1.64+state.pointer.y*.06,0)
 })
 return null
}
export default function Festival({focus,hover}:{focus:number;hover:number}){
 return <Canvas dpr={[1,1.5]} camera={{position:[0,5.8,16],fov:32,far:80}}>
 <Lens focus={focus}/>
 <hemisphereLight args={["#fff1ff","#fc98b8",1.55]}/>
 <directionalLight position={[-5,9,6]} intensity={2.25} color="#ffe3b1"/>
 <directionalLight position={[2,3,-5]} intensity={3} color="#ff80aa"/>
 <River home/>
 {[0,1,2].map(i=><Boat key={i} kind={i} hot={hover===i&&focus<0} hide={focus>=0&&i!==focus}/>)}
 </Canvas>
}
