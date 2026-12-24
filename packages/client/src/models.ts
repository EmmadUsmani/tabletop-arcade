import * as T from "three"
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js"

// Bake each rigid assembly into one vertex-coloured draw call.
export class Model {
 parts:T.BufferGeometry[]=[]
 add(g:T.BufferGeometry,x:number,y:number,z:number,c:string,rz=0,rx=0,ry=0){
 const b=g.index?g.toNonIndexed():g
 const p=b.getAttribute('position')
 const colors=new Float32Array(p.count*3)
 const color=new T.Color(c.startsWith('+')?c.slice(1):c).multiplyScalar(c.startsWith('+')?2.3:1)
 for(let i=0;i<p.count;i++)color.toArray(colors,i*3)
 b.setAttribute("color",new T.BufferAttribute(colors,3))
 b.deleteAttribute('uv')
 b.rotateZ(rz).rotateX(rx).rotateY(ry).translate(x,y,z)
 this.parts.push(b)
 return b
 }
 ell(x:number,y:number,z:number,a:number,b:number,d:number,c:string,r=0,n=20,rx=0,ry=0){
 return this.add(new T.SphereGeometry(1,n,Math.max(6,n*0.65|0)).scale(a,b,d),x,y,z,c,r,rx,ry)}
 box(x:number,y:number,z:number,a:number,b:number,d:number,c:string,bevel=0,r=0,rx=0,ry=0){
 this.add(bevel?new RoundedBoxGeometry(a,b,d,2,bevel):new T.BoxGeometry(a,b,d),x,y,z,c,r,rx,ry)}
 cyl(x:number,y:number,z:number,a:number,h:number,c:string,b=a,n=32,r=0,rx=0){
 this.add(new T.CylinderGeometry(a,b,h,n),x,y,z,c,r,rx)}
 ring(x:number,y:number,z:number,a:number,b:number,c:string,rx=Math.PI/2){
 this.add(new T.TorusGeometry(a,b,8,44),x,y,z,c,0,rx)}
 arc(points:[number,number,number][],w:number,c:string){
 this.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),16,w,7,false),0,0,0,c)}
 bake(){return mergeGeometries(this.parts)}
}
const ink="#291b35", milk="#fff0ce",red="#ef3947",gold="#ffac24"
export const accents=[red,"#17bf99","#4c97ff"]
export function cat(k:number){
 const m=new Model()
 const black=k===1, fur=black?"#353047":k===0?milk:"#ffa33b",patch=black?"#17172e":k===0?"#fb7d1b":"#b64223"
 const scarf=accents[k]!
 m.ell(0,-.56,0,.82,.56,.59,scarf)
 m.ell(0,-.56,.21,.67,.45,.54,black?"#128078":"#af2545")
 m.ell(0,-.57,.76,.195,.196,.175,gold)
 m.ring(0,-.57,.76,.19,.025,"#ffe56a",0)
 m.ell(0,-.59,.93,.04,.04,.02,ink)
 m.box(0,-.655,.925,.024,.12,.018,ink)
 for(const s of [-1,1]){
 const ear=k===0&&s===1?ink:fur
 m.cyl(.72*s,.64,0,.077,.92,ear,.47,32,-s*.32)
 m.ell(.866*s,1.07,0,.081,.083,.08,ear)
 m.ell(.74*s,.73,.228,.18,.315,.055,"#ff8285",-s*.31,24,.32)
 m.ell(.796*s,-.64,.59,.266,.21,.26,black?fur:milk)
 for(let j=-1;j<=1;j++)m.ell(.796*s+j*.092,-.68,.824,.044,.074,.032,black?"#514862":"#ffd49f")
 }
 const head=m.ell(0,.13,0,1.07,.82,.786,fur,0,80)
 const p=head.getAttribute('position'),col=head.getAttribute('color')
 for(let i=0;i<p.count;i++){
 const x=p.getX(i),y=p.getY(i),ax=Math.abs(x)
 const f=1.018-.13*(y-.12)
 p.setX(i,x*f)
 let c=fur
 if(k===0 && y>.83-1.12*ax+.06*Math.cos(x*9))c=x>0?ink:patch
 if(k===2 && y<.02-.36*ax+.07*Math.cos(x*6))c=milk
 if(k===2 && Math.abs(x- Math.round(x/.25)*.25)<.068&&ax<.33&&y>.51+ax*.45)c=patch
 const rgb=new T.Color(c)
 col.setXYZ(i,rgb.r,rgb.g,rgb.b)
 }
 head.computeVertexNormals()
 for(const s of [-1,1]){
 const x=s*.42
 if(k===0){
 m.arc([[x-.127,.11,.752],[x,.225,.764],[x+.127,.11,.752]],.041,ink)
 }else{
 m.ell(x,.139,.733,.091,.132,.053,black?"#ffca42":ink)
 m.ell(x-.02,.192,.782,.026,.031,.013,"+#fff7e1")
 }
 if(black){
 m.ring(x,.14,.785,.262,.032,gold,0)
 m.ell(x,.49,.66,.09,.035,.036,"#e9ac70",s*.31)
 }
 m.ell(.676*s,-.034,.60,.145,.072,.042,black?"#c95569":"#ff7980",0,24,0,s*.55)
 for(const j of [-1,1])m.arc([[s*.847,.015+j*.072,.48],[s*1.04,j*.114,.39],[s*1.21,j*.178,.33]],.017,black?milk:ink)
 m.arc([[0,.017,.806],[s*.086,-.072,.798],[s*.183,-.011,.78]],.022,black?milk:ink)
 }
 if(black)m.arc([[-.16,.16,.788],[0,.19,.83],[.16,.16,.788]],.029,gold)
 m.ell(0,.052,.799,.076,.047,.032,black?"#ff9087":"#aa4041")
 if(k===0){
 for(let j=0;j<5;j++){const a=j*1.2566;m.ell(-.74+.148*Math.sin(a),.622+.148*Math.cos(a),.527,.104,.123,.072,red,-a)}
 m.ell(-.74,.622,.615,.094,.094,.05,gold)
 }else if(k===1){
 m.cyl(0,.904,0,.476,.09,"#12665f",.552)
 m.ell(0,1.01,-.06,.477,.198,.44,scarf)
 m.ell(0,1.216,-.06,.075,.06,.075,gold)
 }else{
 for(const [dy,c] of [[0,scarf],[.08,milk],[-.08,milk]] as const)m.arc([[-.99,.49+dy,.22],[-.63,.53+dy,.609],[0,.56+dy,.704],[.63,.53+dy,.609],[.99,.49+dy,.22]],.053,c)
 m.ell(.92,.56,.4,.137,.133,.129,scarf)
 for(const s of [-1,1])m.ell(1.09,.55+s*.149,.27,.245,.1,.08,scarf,s*.71)
 }
 return m.bake()
}
export function miniature(k:number){
 const m=new Model(),color=accents[k]!
 const wood="#893342"
 for(const [y,r,h,c] of [[.16,1.94,.29,wood],[.31,1.99,.067,gold],[.405,2,.124,color],[.49,1.95,.06,"#ffbb72"]] as const)m.cyl(0,y,0,r,h,c,r-.04,64)
 for(let i=0;i<32;i++){const a=i*Math.PI/16;m.ell(1.97*Math.sin(a),.398,1.97*Math.cos(a),.035,.034,.035,"+#fff4ac",0,8)}
 m.box(0,.636,.35,3.49,.33,1.91,"#411d3c",.16)
 m.box(0,.78,.35,3.55,.155,1.96,gold,.077)
 m.box(0,.88,.35,3.58,.183,2.01,color,.09)
 m.box(0,.946,.35,3.32,.08,1.78,k===2?"#cefaff":k===0?"#8f204a":"#006e69",.039)
 if(k===0){
 for(const s of [-1,1]){
 const x=.31*s
 m.box(x,1.375,.77,.768,1,.067,milk,.032,-s*.26,-.36)
 const c=s===1?red:ink
 m.ell(x-.082,1.47,.817,.115,.117,.052,c)
 m.ell(x+.082,1.47,.817,.115,.117,.052,c)
 m.box(x,1.396,.842,.245,.245,.06,c,.025,.785,-.36)
 if(s<0)m.cyl(x,1.23,.902,.026,.16,ink,.083)
 for(let i=0;i<(s===1?4:3);i++){
 m.cyl(1.125*s,1.05+i*.102,.733,.271,.099,s===1?gold:red)
 m.ring(1.125*s,1.1+i*.102,.733,.186,.014,milk)
 for(let j=0;j<8;j++)m.box(1.125*s+.26*Math.cos(j*.785),1.05+i*.102,.733+.26*Math.sin(j*.785),.048,.08,.05,milk)
 }
 }
 }else if(k===1){
 for(const s of [-1,1])for(let i=-1;i<=1;i++)m.cyl(i*1.54,.991,.35+s*.75,.11,.022,ink)
 for(const [i,c] of [red,"#ffac16",ink,"#368fff",milk].entries()){
 const r=i===2?.49:.303,x=(i-2)*.621
 m.ell(x,1+r,.63+Math.cos(i*3)*.14,r,r,r,c,0,36)
 }
 m.cyl(0,1.54,1.23,.29,.042,milk,.29,40,0,1.35)
 for(const s of [-1,1])m.ring(0,1.54+s*.092,1.26-s*.02,.092,.038,ink,1.35)
 m.cyl(-.998,1.61,.1,.024,2.85,"#ffc77a",.06,18,-.541)
 }else{
 m.box(0,.99,.35,.037,.01,1.69,"#259cbd")
 m.ring(0,1,.35,.424,.018,"#259cbd")
 for(const s of [-1,1]){
 const x=s*.94,z=.453+s*.233,c=s===1?"#287afa":red
 m.cyl(x,1.1,z,.441,.208,c,.49)
 m.ring(x,1.094,z,.465,.019,milk)
 m.cyl(x,1.25,z,.236,.304,c,.176)
 m.ell(x,1.391,z,.236,.125,.236,c)
 }
 m.cyl(-.1,1.084,.93,.266,.173,ink)
 m.ring(-.1,1.098,.93,.265,.015,gold)
 }
 return m.bake()
}
