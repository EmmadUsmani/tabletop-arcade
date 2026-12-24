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
