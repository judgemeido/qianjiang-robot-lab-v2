import { clamp } from '../../core/canvas-engine';
import { FEILAI_LEVELS, type ClimbLevel, type HoldMaterial } from './levels';

export const LIMBS = ['FL', 'FR', 'RL', 'RR'] as const;
export const IK_L1 = 0.18;
export const IK_L2 = 0.18;
export interface ClimbState { level:number; feet:string[]; com:{x:number;y:number}; selected:number; steps:number; slips:number; integrity:number; battery:number; time:number; minMargin:number; done:boolean; won:boolean; move?:{limb:number;from:string;to:string;t:number}; cracks:Record<string,number>; broken:Record<string,boolean>; rockTime:number; rockX:number; rockY:number; lastSlip:boolean }
export interface Statics { loads:number[]; ratios:number[]; margin:number; inside:boolean; triangle:{x:number;y:number}[] }
export const material = (m:HoldMaterial) => m === 'moss' ? {mu:.35,label:'Moss',limit:1} : m === 'crumbly' ? {mu:.65,label:'Crumbly',limit:.45} : {mu:.85,label:'Dry rock',limit:1};
export function levelData(n:number):ClimbLevel { return FEILAI_LEVELS[clamp(n,0,2)]; }
export function createSimulation(level:number):ClimbState { const d=levelData(level); return {level,feet:d.route.slice(0,4),com:{x:.5,y:.77},selected:0,steps:0,slips:0,integrity:100,battery:100,time:0,minMargin:1,done:false,won:false,cracks:{},broken:{},rockTime:0,rockX:d.rockLane?.x??.5,rockY:-.1,lastSlip:false}; }
const cross=(a:{x:number;y:number},b:{x:number;y:number},p:{x:number;y:number})=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
const holdAt=(s:ClimbState,id:string)=>levelData(s.level).holds.find(h=>h.id===id);
export function statics(s:ClimbState,preload:number,liftedLimb=s.selected):Statics {
 const d=levelData(s.level), active=s.feet.map((id,i)=>({id,i,h:d.holds.find(v=>v.id===id)})).filter(v=>v.h&& (liftedLimb===4||v.i!==liftedLimb) && !s.broken[v.id]);
 const pts=active.map(v=>v.h!), loads=[0,0,0,0,0],ratios=[0,0,0,0,0];
 let inside=pts.length>=3, margin=pts.length===3?Infinity:0;
 if(pts.length===3){let sign=0;for(let i=0;i<3;i++){const a=pts[i],b=pts[(i+1)%3],v=cross(a,b,s.com),edge=Math.hypot(b.x-a.x,b.y-a.y),normalized=v/Math.max(.001,edge);if(Math.abs(v)>1e-8){if(sign===0)sign=Math.sign(v);else if(sign!==Math.sign(v))inside=false;}margin=Math.min(margin,Math.abs(normalized));}margin=clamp(margin/0.2,0,1);}
 else if(pts.length===4){const signs=pts.map((a,i)=>Math.sign(cross(a,pts[(i+1)%4],s.com))).filter(v=>v!==0);inside=signs.length===4&&signs.every(v=>v===signs[0]);const distances=pts.map((a,i)=>Math.abs(cross(a,pts[(i+1)%4],s.com))/Math.max(.001,Math.hypot(pts[(i+1)%4].x-a.x,pts[(i+1)%4].y-a.y)));margin=clamp(Math.min(...distances)/.2,0,1);}
 else inside=false;
 const weights=pts.map(p=>1/Math.max(.04,Math.hypot(p.x-s.com.x,p.y-s.com.y))),sum=weights.reduce((a,b)=>a+b,0)||1;
 active.forEach((v,j)=>{const share=weights[j]/sum,reach=Math.abs(v.h!.x-s.com.x),ft=share*(.18+reach*1.5+(s.com.y-v.h!.y)*.25),fn=share*preload;loads[v.i]=share;ratios[v.i]=ft/Math.max(.01,fn);});
 loads[4]=active.reduce((n,v)=>n+loads[v.i],0);ratios[4]=active.reduce((n,v)=>n+ratios[v.i],0);
 return {loads,ratios,margin,inside,triangle:pts.map(p=>({x:p.x,y:p.y}))};
}
export function canReach(s:ClimbState,limb:number,holdId:string):boolean {const h=holdAt(s,holdId);if(!h||s.broken[holdId])return false;const hip={x:s.com.x+(limb%2===0?-.045:.045),y:s.com.y+(limb<2?-.025:.025)};return Math.hypot(h.x-hip.x,h.y-hip.y)<=IK_L1+IK_L2;}
function slip(s:ClimbState,penalty=24):void{s.slips++;s.lastSlip=true;s.integrity=Math.max(0,s.integrity-penalty);s.com.y=Math.min(.96,s.com.y+.045);if(s.integrity<=0){s.done=true;s.won=false;}}
function safeSupports(s:ClimbState,st:Statics,limb:number):boolean {for(let i=0;i<4;i++){if(i===limb)continue;const h=holdAt(s,s.feet[i]);if(!h||s.broken[h.id]||st.ratios[i]>material(h.material).mu||(h.material==='crumbly'&&st.loads[i]>.45))return false;}return st.inside;}
export function attemptMove(s:ClimbState,limb:number,to:string,auto:boolean,preload:number):void {
 if(s.done||s.move||limb<0||limb>3||!canReach(s,limb,to))return;holdAt(s,to);
 if(s.broken[to]||s.feet.some((id,i)=>i!==limb&&id===to)){slip(s);return;}
 if(auto){const others=s.feet.map((id,i)=>i===limb?null:holdAt(s,id)).filter((h):h is NonNullable<typeof h>=>!!h&&!s.broken[h.id]);if(others.length===3){s.com.x=clamp(others.reduce((a,h)=>a+h.x,0)/3,.3,.7);s.com.y=clamp(others.reduce((a,h)=>a+h.y,0)/3,.25,.9);}}
 const transfer=statics(s,preload,limb);if(!safeSupports(s,transfer,limb)){slip(s);return;}
 const trial:ClimbState={...s,feet:s.feet.slice(),move:undefined};trial.feet[limb]=to;const landing=statics(trial,preload,4);
 let landingSafe=true;for(let i=0;i<4;i++){const h=holdAt(trial,trial.feet[i]);if(!h||trial.broken[h.id]||landing.ratios[i]>material(h.material).mu||(h.material==='crumbly'&&landing.loads[i]>.45))landingSafe=false;}
 if(!landingSafe){slip(s);return;}s.lastSlip=false;s.move={limb,from:s.feet[limb],to,t:0};s.steps++;s.battery=Math.max(0,s.battery-1.3*preload);
}
function fracture(s:ClimbState,limb:number,id:string):void {if(s.broken[id])return;s.broken[id]=true;s.cracks[id]=0;slip(s,30);const d=levelData(s.level),current=d.holds.find(h=>h.id===id),routeIndex=current?.route??0;const occupied=new Set(s.feet.filter((_,i)=>i!==limb));const lower=d.holds.filter(h=>h.route<routeIndex&&!s.broken[h.id]&&!occupied.has(h.id)).sort((a,b)=>b.route-a.route);if(lower[0])s.feet[limb]=lower[0].id;else s.feet[limb]='';}
export function stepSimulation(s:ClimbState,dt:number,preload:number):void {
 if(s.done)return;s.time+=dt;s.lastSlip=false;const d=levelData(s.level);
 if(s.move){s.move.t+=dt*2.6;if(s.move.t>=1){const {limb,to}=s.move;s.feet[limb]=to;s.move=undefined;}}
 const st=statics(s,preload,4);s.minMargin=Math.min(s.minMargin,st.margin);
 for(let i=0;i<4;i++){const id=s.feet[i],h=holdAt(s,id);if(!h||h.material!=='crumbly'||s.broken[id])continue;s.cracks[id]=(s.cracks[id]??0)+dt;if(st.loads[i]>.45||s.cracks[id]>9){fracture(s,i,id);break;}}
 if(d.rockLane){s.rockTime+=dt;const phase=s.rockTime%d.rockLane.period;if(phase>d.rockLane.period-1.7)s.rockY=Math.min(1,(phase-(d.rockLane.period-1.7))*.65);else s.rockY=-.1;if(s.rockY>.75&&Math.abs(s.com.x-d.rockLane.x)<.08){s.integrity=Math.max(0,s.integrity-18);s.slips++;s.lastSlip=true;s.com.y=Math.min(.95,s.com.y+.04);s.rockY=-.1;}}
 if(s.feet.every(id=>{const h=holdAt(s,id);return !!h&&h.y<=.12;})){s.done=true;s.won=true;}if(s.integrity<=0){s.done=true;s.won=false;}
}
