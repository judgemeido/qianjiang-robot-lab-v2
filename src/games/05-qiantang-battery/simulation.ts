import { clamp } from '../../core/canvas-engine';
import { solve2LinkIK } from '../../core/schematic-draw';
import { batteryLevels, BASE, FRESH_TRAY, L1, L2, QUENCH } from './levels';

export interface Cell {
  hot: boolean;
  heat: number;
  present: boolean;
  angle: number;
}

export interface BayState extends Cell {
  x: number;
  y: number;
  slotAngle: number;
  jammed: boolean;
}

export interface PoseTarget {
  t: number;
  x: number;
  y: number;
  wrist: number;
}

export interface BatteryState {
  level: number;
  target: { x: number; y: number };
  actual: { x: number; y: number };
  elbowSign: 1 | -1;
  wrist: number;
  carried: Cell | null;
  cells: BayState[];
  quenched: number;
  inserted: number;
  peakForce: number;
  force: number;
  integrity: number;
  arcs: number;
  flips: number;
  elapsed: number;
  scope: number[];
  delayQueue: PoseTarget[];
  arcFlashPos: { x: number; y: number } | null;
  arcFlashTimer: number;
  arcCooldown: number;
  done: boolean;
  failed: boolean;
}

const wrapAngle = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

function distanceToPoint(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function solveArm(s: BatteryState, point = s.actual, elbowSign = s.elbowSign) {
  return solve2LinkIK((point.x - BASE.x), (BASE.y - point.y), L1, L2, elbowSign);
}

export function createSimulation(level: number): BatteryState {
  const safeLevel = clamp(level, 0, batteryLevels.length - 1);
  const spec = batteryLevels[safeLevel];
  return {
    level: safeLevel,
    target: { x: BASE.x + 0.25, y: BASE.y - 0.05 },
    actual: { x: BASE.x + 0.25, y: BASE.y - 0.05 },
    elbowSign: 1,
    wrist: 0,
    carried: null,
    cells: spec.bays.map((bay) => ({
      x: bay.x,
      y: bay.y,
      slotAngle: bay.slotAngle,
      hot: true,
      heat: bay.heat,
      present: true,
      angle: bay.slotAngle,
      jammed: false,
    })),
    quenched: 0,
    inserted: 0,
    peakForce: 0,
    force: 0,
    integrity: 100,
    arcs: 0,
    flips: 0,
    elapsed: 0,
    scope: Array(96).fill(0),
    delayQueue: [],
    arcFlashPos: null,
    arcFlashTimer: 0,
    arcCooldown: 0,
    done: false,
    failed: false,
  };
}

export function stepSimulation(
  s: BatteryState,
  dt: number,
  compliance: boolean,
  stiff: number,
  _predictiveGhost: boolean,
): void {
  if (s.done || s.failed) return;

  s.elapsed += dt;
  s.arcCooldown = Math.max(0, s.arcCooldown - dt);
  s.arcFlashTimer = Math.max(0, s.arcFlashTimer - dt);
  const spec = batteryLevels[s.level];
  for (const cell of s.cells) {
    if (cell.present && cell.hot) cell.heat += dt * (s.level === 2 ? 8 : 1.1);
  }

  const current: PoseTarget = { t: s.elapsed, ...s.target, wrist: s.wrist };
  s.delayQueue.push(current);
  const delayedTime = s.elapsed - spec.delay;
  while (s.delayQueue.length > 2 && s.delayQueue[1].t <= delayedTime) s.delayQueue.shift();
  const delayedCommand = s.delayQueue.find((entry) => entry.t >= delayedTime) ?? s.delayQueue[0];
  const command = spec.delay > 0 ? delayedCommand : current;
  const maxSpeed = compliance ? 1.7 : 2.8;
  const dx = command.x - s.actual.x;
  const dy = command.y - s.actual.y;
  const distance = Math.hypot(dx, dy);
  const travel = Math.min(distance, maxSpeed * dt);
  if (distance > 0) {
    s.actual.x += (dx / distance) * travel;
    s.actual.y += (dy / distance) * travel;
  }
  s.actual.x = clamp(s.actual.x, 0.02, 0.98);
  s.actual.y = clamp(s.actual.y, 0.02, 0.98);

  let contactBay: BayState | undefined;
  let nearestError = Number.POSITIVE_INFINITY;
  for (const bay of s.cells) {
    if (!bay.present && !s.carried) continue;
    const dxBay = s.actual.x - bay.x;
    const dyBay = s.actual.y - bay.y;
    const along = dxBay * Math.cos(bay.slotAngle) + dyBay * Math.sin(bay.slotAngle);
    const lateral = Math.abs(-dxBay * Math.sin(bay.slotAngle) + dyBay * Math.cos(bay.slotAngle));
    const error = Math.hypot(along, lateral);
    if (error < 0.075 && error < nearestError) {
      nearestError = error;
      contactBay = bay;
    }
  }

  s.force *= Math.max(0, 1 - dt * 8);
  if (contactBay) {
    const dxBay = s.actual.x - contactBay.x;
    const dyBay = s.actual.y - contactBay.y;
    const lateral = Math.abs(-dxBay * Math.sin(contactBay.slotAngle) + dyBay * Math.cos(contactBay.slotAngle));
    const angularError = Math.abs(wrapAngle(s.wrist - contactBay.slotAngle));
    const stiffness = clamp(stiff, 0.2, 2);
    const rawForce = stiffness * (angularError * 520 + lateral * 1400) + distance * 300;
    if (compliance) {
      s.wrist += wrapAngle(contactBay.slotAngle - s.wrist) * Math.min(1, dt * (4 + stiffness * 2));
      s.actual.x += (contactBay.x - s.actual.x) * Math.min(1, dt * 5);
      s.actual.y += (contactBay.y - s.actual.y) * Math.min(1, dt * 5);
      s.force = clamp(25 + rawForce * 0.16, 25, 65);
      contactBay.jammed = false;
    } else {
      s.force = rawForce;
      if (angularError > 0.07 || lateral > 0.018 || s.force > 120) {
        contactBay.jammed = true;
        s.force = Math.max(121, s.force);
        s.integrity = Math.max(0, s.integrity - dt * 7);
      }
    }
  }
  s.peakForce = Math.max(s.peakForce, s.force);
  s.scope.push(clamp(s.force / 160, 0, 1));
  if (s.scope.length > 96) s.scope.shift();

  const arm = solveArm(s);
  const elbow = { x: BASE.x + arm.jointX, y: BASE.y - arm.jointY };
  for (const bar of spec.busbars) {
    if (s.arcCooldown > 0) break;
    if (segmentIntersectsAabb(BASE, elbow, bar) || segmentIntersectsAabb(elbow, s.actual, bar)) {
      s.arcs += 1;
      s.integrity = Math.max(0, s.integrity - 12);
      s.arcFlashPos = { x: (bar.x + bar.w / 2), y: (bar.y + bar.h / 2) };
      s.arcFlashTimer = 0.45;
      s.arcCooldown = 0.6;
      break;
    }
  }

  if (s.level === 2 && s.cells.some((cell) => cell.present && cell.heat >= 135)) s.failed = true;
  if (s.integrity <= 0) s.failed = true;
  if (s.quenched >= spec.required && s.inserted >= spec.required) s.done = true;
}

function segmentIntersectsAabb(
  start: { x: number; y: number },
  end: { x: number; y: number },
  box: { x: number; y: number; w: number; h: number },
): boolean {
  let tMin = 0;
  let tMax = 1;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  for (const [origin, delta, min, max] of [
    [start.x, dx, box.x, box.x + box.w],
    [start.y, dy, box.y, box.y + box.h],
  ]) {
    if (Math.abs(delta) < 1e-9) {
      if (origin < min || origin > max) return false;
      continue;
    }
    let near = (min - origin) / delta;
    let far = (max - origin) / delta;
    if (near > far) [near, far] = [far, near];
    tMin = Math.max(tMin, near);
    tMax = Math.min(tMax, far);
    if (tMin > tMax) return false;
  }
  return true;
}

function alignedForBay(s: BatteryState, bay: BayState, compliance: boolean): boolean {
  const lateral = Math.abs(-(s.actual.x - bay.x) * Math.sin(bay.slotAngle) + (s.actual.y - bay.y) * Math.cos(bay.slotAngle));
  const angular = Math.abs(wrapAngle(s.wrist - bay.slotAngle));
  return compliance || (!bay.jammed && angular <= 0.07 && lateral <= 0.018);
}

export function toggleGrip(s: BatteryState, compliance = true): string {
  if (s.carried) {
    if (s.carried.hot) {
      if (distanceToPoint(s.actual, QUENCH) > 0.07) return '移到淬火冷却槽后再释放';
      s.quenched += 1;
      s.carried = null;
      return '热电芯已放入淬火槽';
    }
    const bay = s.cells.find((slot) => !slot.present && distanceToPoint(s.actual, slot) < 0.07);
    if (!bay) return '移到空电芯槽后再插入';
    if (!alignedForBay(s, bay, compliance)) {
      bay.jammed = true;
      s.force = Math.max(s.force, 121);
      s.integrity = Math.max(0, s.integrity - 2);
      return '槽口卡滞：按 Q 或 R 对齐腕部';
    }
    bay.present = true;
    bay.hot = false;
    bay.heat = 22;
    bay.angle = bay.slotAngle;
    bay.jammed = false;
    s.inserted += 1;
    s.carried = null;
    return '新电芯已装入电池槽';
  }

  const bay = s.cells.find((slot) => slot.present && slot.hot && distanceToPoint(s.actual, slot) < 0.07);
  if (bay) {
    if (!alignedForBay(s, bay, compliance)) {
      bay.jammed = true;
      s.force = Math.max(s.force, 121);
      s.integrity = Math.max(0, s.integrity - 2);
      return '槽口卡滞：按 Q 或 R 对齐腕部';
    }
    bay.present = false;
    bay.jammed = false;
    s.carried = { hot: true, heat: bay.heat, present: true, angle: bay.slotAngle };
    return '已夹取热电芯';
  }

  if (distanceToPoint(s.actual, FRESH_TRAY) < 0.075 && s.inserted < s.quenched) {
    s.carried = { hot: false, heat: 22, present: true, angle: 0 };
    return '已从供料盘取出新电芯';
  }
  return '移到电芯槽或供料盘再夹取';
}

export function setTargetWrist(s: BatteryState, wrist: number): void {
  s.wrist = wrapAngle(wrist);
}
