import { clamp } from '../../core/canvas-engine';
import type { TerrainKind, XianghuLevel } from './levels';

export type GaitName = 'Walk' | 'Trot' | 'Bound' | 'Pronk';
export const GAITS: Record<GaitName, { phases: readonly number[]; duty: number }> = {
  Walk: { phases: [0, .5, .75, .25], duty: .75 }, Trot: { phases: [0, .5, .5, 0], duty: .58 },
  Bound: { phases: [0, 0, .5, .5], duty: .48 }, Pronk: { phases: [0, 0, 0, 0], duty: .42 },
};
export interface GaitState {
  time: number; distance: number; battery: number; speed: number; rivalDistance: number; frequency: number; lift: number;
  gait: GaitName; phases: number[]; duty: number; cot: number; averageCot: number; stumble: number;
  feedback: boolean; locked: boolean; finished: boolean; passed: boolean; contactHistory: number[][]; cotSamples: number[]; speedSamples: number[];
}
export const terrainAt = (level: XianghuLevel, distance: number): TerrainKind => {
  if (!Number.isFinite(distance)) return level.strips[0]?.kind ?? 'asphalt';
  let cursor = 0;
  for (const strip of level.strips) {
    if (!Number.isFinite(strip.length) || strip.length <= 0) continue;
    cursor += strip.length;
    if (distance < cursor) return strip.kind;
  }
  return level.strips[level.strips.length - 1]?.kind ?? 'asphalt';
};
const TARGET_PHASE: Record<GaitName, readonly number[]> = { Walk: GAITS.Walk.phases, Trot: GAITS.Trot.phases, Bound: GAITS.Bound.phases, Pronk: GAITS.Pronk.phases };

export function createGaitState(level: XianghuLevel): GaitState {
  return { time: 0, distance: 0, battery: level.battery, speed: 0, rivalDistance: 0, frequency: 2.6, lift: 20,
    gait: 'Trot', phases: [...GAITS.Trot.phases], duty: GAITS.Trot.duty, cot: .45, averageCot: .45, stumble: 0,
    feedback: true, locked: false, finished: false, passed: false, contactHistory: [], cotSamples: [], speedSamples: [] };
}
export function setGait(s: GaitState, gait: GaitName): void { if (!s.locked) s.gait = gait; }
export function updateGait(s: GaitState, level: XianghuLevel, dt: number): void {
  if (s.finished || !Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, .1);
  if (![s.time, s.distance, s.battery, s.speed, s.rivalDistance, s.frequency, s.lift].every(Number.isFinite)) return;
  s.frequency = clamp(s.frequency, 0, 20);
  s.lift = clamp(s.lift, 0, 100);
  s.time += dt;
  const terrain = terrainAt(level, s.distance), activeGait: GaitName = s.locked ? 'Bound' : s.gait;
  const target = TARGET_PHASE[activeGait], gaitSpec = GAITS[activeGait];
  const coupling = s.feedback ? 3.2 : 1.5;
  const baseOmega = 2 * Math.PI * s.frequency;
  s.phases = s.phases.map((phase, i) => {
    let correction = 0;
    for (let j = 0; j < 4; j++) if (i !== j) {
      const desired = 2 * Math.PI * (target[i] - target[j]);
      correction += Math.sin(phase * 2 * Math.PI - s.phases[j] * 2 * Math.PI - desired);
    }
    return ((phase + (baseOmega + coupling * correction / 3) * dt / (2 * Math.PI)) % 1 + 1) % 1;
  });
  s.duty = gaitSpec.duty;
  const difficulty = terrain === 'mud' ? .72 : terrain === 'cobble' ? .46 : terrain === 'boardwalk' ? .62 : .18;
  const preferred: Record<TerrainKind, GaitName> = { asphalt: 'Bound', cobble: 'Trot', mud: 'Walk', boardwalk: 'Pronk' };
  const match = activeGait === preferred[terrain] ? 1 : activeGait === 'Walk' && terrain === 'cobble' ? .94 : .72;
  const clearance = terrain === 'boardwalk' ? .8 : terrain === 'mud' || terrain === 'cobble' ? .45 : 0;
  const lowLiftSnag = clearance ? Math.max(0, (18 - s.lift) / 18) * (activeGait === 'Pronk' && terrain === 'boardwalk' ? .18 : 1) : 0;
  const highLiftWaste = Math.max(0, (s.lift - 18) / 14);
  const gaitCost = activeGait === 'Pronk' ? .34 : activeGait === 'Bound' ? .14 : activeGait === 'Walk' ? .02 : 0;
  const gaitSpeed = activeGait === 'Bound' && terrain === 'asphalt' ? 1.22 : activeGait === 'Pronk' && terrain === 'boardwalk' ? 1.08 : 1;
  const desiredSpeed = (1.45 + s.frequency * .52) * match * gaitSpeed * (1 - difficulty * .22) * (1 - lowLiftSnag * .5) + (activeGait === 'Pronk' ? clearance * .22 : 0);
  s.stumble = clamp(s.stumble + (lowLiftSnag * difficulty * 2.4 - .8) * dt, 0, 1);
  s.speed += (desiredSpeed - s.speed) * Math.min(1, dt * 2.8);
  const mechPower = 7.5 + s.speed * (3.3 + difficulty * 3.2) + gaitCost * 11 + highLiftWaste * 4;
  const elecPower = 13 + s.frequency * 2.1 + (s.feedback ? 2 : 0) + gaitCost * 7;
  s.cot = clamp((mechPower + elecPower) / (28 * 9.81 * Math.max(.45, s.speed)), .08, 2.5);
  const batteryUse = (mechPower + elecPower) / level.battery * 2.1;
  s.battery = Math.max(0, s.battery - batteryUse * dt);
  s.distance += s.speed * dt; s.rivalDistance += level.rivalSpeed * dt;
  s.averageCot += (s.cot - s.averageCot) * Math.min(1, dt / Math.max(s.time, 1));
  if (Math.floor(s.time * 8) !== Math.floor((s.time - dt) * 8)) {
    s.contactHistory.push(s.phases.map((phase) => phase < s.duty ? 1 : 0));
    if (s.contactHistory.length > 48) s.contactHistory.shift();
    s.cotSamples.push(s.cot); s.speedSamples.push(s.speed);
    if (s.cotSamples.length > 48) s.cotSamples.shift(); if (s.speedSamples.length > 48) s.speedSamples.shift();
  }
  if (s.distance >= level.distance || s.battery <= 0) { s.finished = true; s.passed = s.distance >= level.distance; }
}
export function footTrajectory(s: GaitState, index: number): { x: number; y: number; contact: boolean } {
  const phase = s.phases[index] ?? 0, duty = s.duty;
  const contact = phase < duty;
  if (contact) return { x: ((phase / duty) - .5) * 26, y: 0, contact: true };
  const swing = (phase - duty) / Math.max(.01, 1 - duty);
  const lift = s.lift * (s.feedback ? 1 + s.stumble * .35 : 1);
  return { x: (swing - .5) * 26, y: -Math.sin(swing * Math.PI) * lift * .55, contact: false };
}
