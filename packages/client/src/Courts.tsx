import {useMemo} from "react"
import {LuckyCat, River} from "./Festival"
import {Model} from "./models"

function gates(w:number,h:number,k:number){
 const m=new Model()
 for(const s of [-1,1]){
 const z=s*(h+.105)
 m.box(0,-.075,z,2*w+.18,.177,.108,"#ab3041",.022)
 m.box(0,-.014,z,2*w+.2,.035,.117,"#ffb635",.014)
 for(let i=-9;i<=9;i++){
 const x=i*w/9
 m.ell(x,.004,z,.019,.017,.019,"+#ffb530",0,10)
 }
 for(const side of [-1,1]){
 const x=side*(w+.095)
 m.box(x,-.076,0,.102,.171,2*h+.17,"#aa293e",.022)
 m.box(x,-.021,0,.115,.025,2*h+.12,"#ffb442",.009)
 for(const d of [.32,.8]){
 const a=x*1.075,b=z*d
 m.cyl(a,-.068,b,.035,.42,"#7e2339")
 m.cyl(a,.12,b,.061,.026,"#391934")
 m.ell(a,.199,b,.077,.099,.077,d>.5?"+#ff5431":"+#ffb124")
 m.cyl(a,.29,b,.048,.019,"#381940")
 }
 }
 }
 if(k===2)for(const s of [-1,1]){
 const c=s===1?"#ff5346":"#24c6ff"
 for(let i=-2;i<=2;i++){
 m.box(s*1.134,.035,i*.099,.06,.043,.084,c,.016)
 }
 }
 return m.bake()
}
export function Court({hockey=false}:{hockey?:boolean}){
 const g=useMemo(()=>hockey?gates(1.058,.63,2):gates(1.37,.74,1),[hockey])
 return <>
 <group position={[0,-.28,0]} scale={.335}><River/></group>
 <mesh geometry={g}><meshStandardMaterial vertexColors/></mesh>
 <group position={[0,.179,hockey?-.858:-.964]} rotation={[-.78,0,0]} scale={.214}><LuckyCat kind={hockey?2:1}/></group>
 </>
}
