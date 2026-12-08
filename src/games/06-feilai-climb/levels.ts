import type { LevelSpec } from '../../core/game-contract';

export type HoldMaterial = 'dry' | 'moss' | 'crumbly';
export interface HoldSpec { id: string; x: number; y: number; material: HoldMaterial; route: number }
export interface ClimbLevel extends LevelSpec {
  holds: HoldSpec[]; route: string[]; summitY: number; defaults: { staticsPreview: boolean; autoComShift: boolean; gripPreload: number };
  rockLane?: { x: number; start: number; period: number };
}

const l1: HoldSpec[] = [
  { id:'a',x:.34,y:.82,material:'dry',route:0 },{ id:'b',x:.62,y:.82,material:'dry',route:0 },{ id:'c',x:.37,y:.65,material:'dry',route:1 },{ id:'d',x:.60,y:.64,material:'dry',route:1 },
  { id:'e',x:.35,y:.48,material:'dry',route:2 },{ id:'f',x:.63,y:.47,material:'dry',route:2 },{ id:'g',x:.39,y:.30,material:'dry',route:3 },{ id:'h',x:.61,y:.29,material:'dry',route:3 },
  { id:'i',x:.43,y:.13,material:'dry',route:4 },{ id:'j',x:.58,y:.12,material:'dry',route:4 },
];
const l2: HoldSpec[] = [
  {id:'a',x:.34,y:.82,material:'dry',route:0},{id:'b',x:.62,y:.82,material:'dry',route:0},{id:'c',x:.38,y:.65,material:'moss',route:1},{id:'d',x:.59,y:.64,material:'dry',route:1},
  {id:'e',x:.35,y:.48,material:'dry',route:2},{id:'f',x:.63,y:.47,material:'moss',route:2},{id:'g',x:.39,y:.30,material:'moss',route:3},{id:'h',x:.61,y:.29,material:'dry',route:3},
  {id:'i',x:.43,y:.13,material:'dry',route:4},{id:'j',x:.58,y:.12,material:'dry',route:4},
];
const l3: HoldSpec[] = [
  {id:'a',x:.34,y:.82,material:'dry',route:0},{id:'b',x:.62,y:.82,material:'dry',route:0},{id:'c',x:.38,y:.65,material:'crumbly',route:1},{id:'d',x:.59,y:.64,material:'dry',route:1},
  {id:'e',x:.34,y:.48,material:'dry',route:2},{id:'f',x:.64,y:.47,material:'crumbly',route:2},{id:'g',x:.4,y:.30,material:'dry',route:3},{id:'h',x:.61,y:.29,material:'crumbly',route:3},
  {id:'i',x:.44,y:.13,material:'dry',route:4},{id:'j',x:.58,y:.12,material:'dry',route:4},
];

export const FEILAI_LEVELS: readonly [ClimbLevel, ClimbLevel, ClimbLevel] = [
  {index:0,code:'06-01',title:'支撑三角形初探',scenario:'干燥花岗岩，路线岩点间距小于双连杆可达距离。',goal:'保持三点支撑并抵达顶端锚线。',scienceFocus:'质心投影位于支撑三角形内时再抬脚。',holds:l1,route:['a','b','c','d','e','f','g','h','i','j'],summitY:.075,defaults:{staticsPreview:true,autoComShift:true,gripPreload:1}},
  {index:1,code:'06-02',title:'湿苔摩擦锥抉择',scenario:'湿苔与干岩混合，横向伸展会增大切向力。',goal:'调节质心与预紧力，避开摩擦极限。',scienceFocus:'比较摩擦系数和法向预紧力的作用。',holds:l2,route:['a','b','c','d','e','f','g','h','i','j'],summitY:.075,defaults:{staticsPreview:true,autoComShift:false,gripPreload:1}},
  {index:2,code:'06-03',title:'飞来绝壁落石与碎岩',scenario:'狭窄路线有易裂岩点和周期落石。',goal:'避开落石并赶在岩点破裂前登顶。',scienceFocus:'监控碎岩承载与落石预警。',holds:l3,route:['a','b','c','d','e','f','g','h','i','j'],summitY:.075,defaults:{staticsPreview:true,autoComShift:false,gripPreload:1},rockLane:{x:.5,start:7,period:9}},
];

// Each adjacent route tier rises 0.17 of the wall; opposite-side holds alternate within 0.30, below L1+L2=0.34.
