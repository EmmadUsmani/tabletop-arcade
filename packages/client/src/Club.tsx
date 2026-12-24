import { useThree } from "@react-three/fiber";
import {useLayoutEffect,useMemo} from "react";
import {CanvasTexture,DataTexture,EquirectangularReflectionMapping,FloatType,RepeatWrapping,RGBAFormat,SRGBColorSpace} from "three";

// A virtual striplight rig. Store radiance above white for sharp lacquer highlights.
function studio(){
 const w=512,h=256,data=new Float32Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const a=(x/w-.5)*Math.PI*2,b=(y/h-.5)*Math.PI;
 const u=Math.cos(a)*Math.cos(b),v=Math.sin(b),z=Math.sin(a)*Math.cos(b);
 let l=.012+Math.max(v,0)*.08;
 if(v>.02 && v<.39 && Math.cos(a*18)>.4)l+=.24;
 if(v>.5 && Math.abs(u/v+.55)<.43 && Math.abs(z/v-.35)<.115)l=10;
 if(v>.3 && Math.abs(u/v-.85)<.095 && Math.abs(z/v+.43)<.65)l=6;
 if(z<-.55&&v>.15&&v<.25)l=2;
 data.set([l*(u>0?.83:1),l*.92,l*(u>0?1:.78),1],(y*w+x)*4)
 }
 const t=new DataTexture(data,w,h,RGBAFormat,FloatType);t.mapping=EquirectangularReflectionMapping;t.needsUpdate=true;return t;
}
export function Reflections(){
 const scene=useThree(s=>s.scene);
 useLayoutEffect(()=>{const env=studio();scene.environment=env;scene.environmentIntensity=.65;return()=>{scene.environment=null;env.dispose()}},[scene]);return null
}
function grain(wood:boolean){
 const c=document.createElement("canvas"); c.width=c.height=512;
 const ctx=c.getContext("2d")!;const pixels=ctx.createImageData(512,512);
 let seed=19;
 for(let i=0;i<512*512;i++){
 const x=i%512,y=Math.floor(i/512); seed=seed*16807%2147483647;
 const warp=y+.8*Math.sin(x*.04+y*.01)+4*Math.sin(.019*x+.05*y);
 const n=seed/2147483647;
 const value=wood?134+45*Math.sin(warp*1.3)+32*Math.sin(warp*.29)+33*n:135+115*n+5*Math.sin((x+y)*Math.PI*.5);
 pixels.data.set([value,value,value,255],i*4)
 }
 ctx.putImageData(pixels,0,0);const map=new CanvasTexture(c);map.wrapS=map.wrapT=RepeatWrapping;map.anisotropy=8;map.colorSpace=SRGBColorSpace;return map;
}
export function Finish({wood=false,color,repeat=3}:{wood?:boolean;color:string;repeat?:number}){
 const map=useMemo(()=>{const texture=grain(wood);texture.repeat.set(repeat,repeat);return texture},[wood,repeat]);
 useLayoutEffect(()=>()=>map.dispose(),[map]);
 return <meshStandardMaterial map={map} color={color} roughness={wood?.31:.93} bumpMap={map} bumpScale={wood?.00012:.00035}/>
}
export function Contact({size,opacity=.82}:{size:number;opacity?:number}){
 const map=useMemo(()=>{const c=document.createElement("canvas");c.width=c.height=128;const ctx=c.getContext("2d")!;const g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,"#000");g.addColorStop(.33,"#000c");g.addColorStop(.6,"#0005");g.addColorStop(1,"#0000");ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new CanvasTexture(c)},[]);
 useLayoutEffect(()=>()=>map.dispose(),[map]);
 return <mesh rotation-x={-Math.PI/2}><planeGeometry args={[size,size]}/><meshBasicMaterial transparent opacity={opacity} map={map} depthWrite={false}/></mesh>
}

type Triplet=[number,number,number];
function Block({at,size,color,lit=false}:{at:Triplet;size:Triplet;color:string;lit?:boolean}){
 return <mesh position={at}><boxGeometry args={size}/>{lit?<meshBasicMaterial color={color}/>:<meshStandardMaterial color={color} roughness={.49}/>}</mesh>
}
function Wall({cool}:{cool:boolean}){
 const light=cool?"#60e2ff":"#ffab54";
 return <>
 <Block at={[0,1,-3.25]} size={[7,4,.2]} color="#182221"/>
 <Block at={[0,-.18,-3.1]} size={[6.5,1.14,.14]} color="#412723"/>
 {[-.48,.33,.4,1.65].map(y=><Block key={y} at={[0,y,-3.01]} size={[6.5,.026,.05]} color={y===.33?light:"#a16b43"} lit={y===.33}/>)}
 {[-2,0,2].map(x=><group key={x} position-x={x}>
 <Block at={[0,1,-3.1]} size={[1.83,1.1,.05]} color="#091617"/>
 {[-.84,0,.84].map(a=><Block key={a} at={[a,1,-3.05]} size={[.032,1.1,.05]} color="#824d2c"/>)}
 <Block at={[0,1,-3]} size={[.06,.69,.13]} color="#bf8543"/>
 <mesh position={[0,1,-2.93]}><sphereGeometry args={[.115,20,12]}/><meshBasicMaterial color="#fff2cf"/></mesh>
 <Block at={[0,-.34,-2.68]} size={[1.92,.16,.58]} color="#622c22"/>
 <Block at={[0,-.54,-2.68]} size={[1.84,.29,.52]} color="#241d1b"/>
 {Array.from({length:9},(_,k)=>(k-4)*.211).map(dx=><mesh key={dx} position={[dx,-.09,-2.92]} scale={[.11,.34,.11]}><sphereGeometry args={[1,12,10]}/><meshStandardMaterial color={cool?"#163455":"#67291e"} roughness={.45}/></mesh>)}
 <mesh position={[0,-.045,-2.01]}><cylinderGeometry args={[.33,.32,.04,32]}/><meshStandardMaterial color="#78482a" roughness={.3}/></mesh>
 <mesh position={[0,-.38,-2.01]}><cylinderGeometry args={[.035,.06,.65,20]}/><meshStandardMaterial color="#ab7745" metalness={.7}/></mesh>
 <mesh position={[0,-.686,-2.01]}><cylinderGeometry args={[.16,.2,.04,24]}/><meshStandardMaterial color="#141312"/></mesh>
 <group position={[0,-.703,-2]}><Contact size={1.3}/></group>
 </group>)}
 </>
}
function boards(cool:boolean){
 const c=document.createElement("canvas");c.width=c.height=1024;const g=c.getContext("2d")!;
 let seed=117;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 g.fillStyle="#090909";g.fillRect(0,0,1024,1024);
 for(let i=0;i<40;i++)for(let j=-1;j<8;j++){
 const x=(j+i%3/3)*160,y=i*25.6;
 g.fillStyle="hsl("+(cool?208:24)+" 35% "+(15+rand()*10)+"%)";g.fillRect(x+1,y+1,159,24.6);
 for(let k=0;k<38;k++){g.fillStyle=rand()>.48?"#ffc68c13":"#01030223";g.fillRect(x+rand()*48,y+rand()*25,rand()*106,.7)}
 }
 const v=g.createRadialGradient(512,512,60,512,512,590);v.addColorStop(0,"#000c");v.addColorStop(.38,"#0002");v.addColorStop(.8,"#0009");v.addColorStop(1,"#000f");g.fillStyle=v;g.fillRect(0,0,1024,1024);
 const map=new CanvasTexture(c);map.colorSpace=SRGBColorSpace;map.anisotropy=8;return map
}
export function Lounge({center=[0,0,0],scale=1,cool=false}:{center?:Triplet;scale?:number;cool?:boolean}){
 const floor=useMemo(()=>boards(cool),[cool]);useLayoutEffect(()=>()=>floor.dispose(),[floor]);
 return <><Reflections/><color attach="background" args={["#080f13"]}/>
 <group position={center} scale={scale}>
 <mesh position-y={-.705} rotation-x={-Math.PI/2}><planeGeometry args={[7,7]}/><meshStandardMaterial map={floor} roughness={.67}/></mesh>
 {[0,1,2,3].map(i=><group key={i} rotation-y={i*Math.PI/2}><Wall cool={cool}/></group>)}
 {[-1,1].map(s=><pointLight key={s} position={[s*2.25,.52,-1.34]} intensity={2.6*scale*scale} distance={3.45*scale} color={cool?"#139eff":"#ff872c"}/>)}
 </group></>
}
