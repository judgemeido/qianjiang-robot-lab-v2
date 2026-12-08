import { clamp } from '../../core/canvas-engine';
import { HUANGLONG_LEVELS } from './levels';

export type RobotRole = 'STRIKER' | 'SUPPORTER' | 'KEEPER';
export interface Vec2 { x: number; y: number }
export interface Robot extends Vec2 { vx: number; vy: number; team: 0 | 1; role: RobotRole; active: boolean; phase: number; attVec: Vec2; repVec: Vec2; netVec: Vec2; targetPos: Vec2; facing: number; gaitPhase: number; roleTimer: number }
export interface Ball extends Vec2 { vx: number; vy: number; spin: number; trail: Vec2[]; lastKickSpin: number }
export type SimEvent = 'kick' | 'bounce' | 'save' | 'goal_blue' | 'goal_red' | 'pass_ok' | 'clump';
export interface SimState { robots: Robot[]; ball: Ball; score: [number, number]; time: number; clumpCollisions: number; passes: number; passAttempts: number; passCompletions: number; magnusGoals: number; charge: number; spinAim: number; done: boolean; won: boolean; level: number; targetGoals: number; matchTimeLimit: number; kickoffPause: number; events: SimEvent[]; previewArc: Vec2[]; previewTangent: Vec2[]; passFlight: { targetId: number; elapsed: number } | null; }
export interface SimParams { lead?: number; leadPredict?: number; repulsion?: number; apfRepulsion?: number; fsm?: boolean; fsmCoop?: boolean; magnus?: boolean; magnusComp?: boolean; level?: number; autoPilot?: boolean }
export interface SimInput { keys?: Set<string>; aim?: Vec2; kick?: boolean; charging?: boolean; pass?: boolean; autoPilot?: boolean; aimSpin?: number }

export const ROBOT_RADIUS = 0.026;
export const BALL_RADIUS = 0.014;
const MAGNUS_K = 1.05, GOAL_MIN = 0.37, GOAL_MAX = 0.63;
const clampPitch = (v: number, lo = ROBOT_RADIUS, hi = 1 - ROBOT_RADIUS): number => clamp(v, lo, hi);
const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);
const normalize = (x: number, y: number): Vec2 => { const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; };
const vec = (): Vec2 => ({ x: 0, y: 0 });

export function predictBallTrajectory(ball: Ball, horizonSec: number, steps: number, useMagnus: boolean): { points: Vec2[]; end: Vec2 } {
  const count = Math.max(1, Math.floor(steps)), dt = Math.max(0, horizonSec) / count;
  let { x, y, vx, vy, spin } = ball; const points: Vec2[] = [];
  for (let i = 0; i < count; i++) { if (useMagnus && spin !== 0) { const ax = -MAGNUS_K * spin * vy, ay = MAGNUS_K * spin * vx; vx += ax * dt; vy += ay * dt; } x += vx * dt; y += vy * dt; vx *= Math.pow(.985, dt * 60); vy *= Math.pow(.985, dt * 60); spin *= Math.pow(.994, dt * 60); if (y < BALL_RADIUS || y > 1 - BALL_RADIUS) { y = clamp(y, BALL_RADIUS, 1 - BALL_RADIUS); vy *= -.78; } if (x < BALL_RADIUS || x > 1 - BALL_RADIUS) { x = clamp(x, BALL_RADIUS, 1 - BALL_RADIUS); vx *= -.78; } points.push({ x, y }); }
  return { points, end: { x, y } };
}
function makeRobot(team: 0 | 1, x: number, y: number, phase: number, role: RobotRole): Robot { return { x, y, vx: 0, vy: 0, team, role, active: false, phase, attVec: vec(), repVec: vec(), netVec: vec(), targetPos: { x, y }, facing: team ? Math.PI : 0, gaitPhase: 0, roleTimer: 0 }; }
function formation(level: number): Robot[] { const spec = HUANGLONG_LEVELS[level], robots: Robot[] = []; for (let i = 0; i < spec.squad.allies; i++) robots.push(makeRobot(0, .19 + i * .095, .34 + i * .3, i, i === 0 ? 'STRIKER' : i === spec.squad.allies - 1 ? 'KEEPER' : 'SUPPORTER')); for (let i = 0; i < spec.squad.opponents; i++) robots.push(makeRobot(1, .81 - i * .09, .34 + i * .3, i, i === spec.squad.opponents - 1 ? 'KEEPER' : 'STRIKER')); robots.find(r => r.team === 0)!.active = true; return robots; }
export function createSimulation(level: number): SimState { const index = clamp(Math.floor(level), 0, HUANGLONG_LEVELS.length - 1), spec = HUANGLONG_LEVELS[index]; return { robots: formation(index), ball: { x: .5, y: .5, vx: 0, vy: 0, spin: 0, trail: [], lastKickSpin: 0 }, score: [0, 0], time: spec.matchTimeLimit, clumpCollisions: 0, passes: 0, passAttempts: 0, passCompletions: 0, magnusGoals: 0, charge: 0, spinAim: 0, done: false, won: false, level: index, targetGoals: spec.targetGoals, matchTimeLimit: spec.matchTimeLimit, kickoffPause: 0, events: [], previewArc: [], previewTangent: [], passFlight: null }; }
function chooseRoles(s: SimState, dt: number): void { const blue = s.robots.filter(r => r.team === 0), defending = s.ball.x < .43, keeper = blue.reduce((a, b) => distance(a, { x: .07, y: .5 }) < distance(b, { x: .07, y: .5 }) ? a : b), candidates = blue.filter(r => r !== keeper), striker = candidates.reduce((a, b) => distance(a, s.ball) < distance(b, s.ball) ? a : b, candidates[0] ?? keeper); for (const r of blue) { const desired: RobotRole = r === keeper && (defending || blue.length >= 3) ? 'KEEPER' : r === striker ? 'STRIKER' : 'SUPPORTER'; if (r.role === desired) r.roleTimer = 0; else if ((r.roleTimer += dt) >= .35) { r.role = desired; r.roleTimer = 0; } } if (blue.length === 2 && !defending) for (const r of blue) { const role = r === striker ? 'STRIKER' : 'SUPPORTER'; if (r.role !== role && (r.roleTimer += dt) >= .35) { r.role = role; r.roleTimer = 0; } } const active = blue.find(r => r.role === 'STRIKER') ?? blue[0]; for (const r of blue) r.active = r === active; }
function leadPredict(from: Robot, target: Robot, lead: number): Vec2 { const t = lead * distance(from, target) / .72; return { x: clampPitch(target.x + target.vx * t), y: clamp(target.y + target.vy * t, .08, .92) }; }
function updatePreview(s: SimState, aim: Vec2): void { const d = normalize(aim.x - s.ball.x, aim.y - s.ball.y), speed = .42 + s.charge * 1.5, preview: Ball = { ...s.ball, vx: d.x * speed, vy: d.y * speed, spin: s.spinAim }; s.previewArc = predictBallTrajectory(preview, .85, 25, true).points; s.previewTangent = predictBallTrajectory({ ...preview, spin: 0 }, .85, 25, false).points; }

export function stepSimulation(s: SimState, p: SimParams, dt: number, input: SimInput): void;
export function stepSimulation(s: SimState, p: SimParams, dt: number, keys: Set<string>, aim: Vec2, kick: boolean, pass: boolean): void;
export function stepSimulation(s: SimState, p: SimParams, dt: number, inputOrKeys: SimInput | Set<string>, oldAim?: Vec2, oldKick = false, oldPass = false): void {
  if (s.done) return;
  const input: SimInput = inputOrKeys instanceof Set ? { keys: inputOrKeys, aim: oldAim, kick: oldKick, pass: oldPass } : inputOrKeys, keys = input.keys ?? new Set<string>(), aim = input.aim ?? { x: 1, y: .5 };
  const level = HUANGLONG_LEVELS[s.level], lead = clamp(p.leadPredict ?? p.lead ?? level.defaults.leadPredict, 0, 1.5), repulsion = clamp(p.apfRepulsion ?? p.repulsion ?? level.defaults.apfRepulsion, .2, 2), fsm = p.fsmCoop ?? p.fsm ?? level.defaults.fsmCoop, magnusComp = p.magnusComp ?? p.magnus ?? level.defaults.magnusComp;
  s.events.length = 0; if (input.aimSpin !== undefined) s.spinAim = clamp(input.aimSpin, -1, 1); if (input.charging) s.charge = Math.min(1, s.charge + dt * 1.15); updatePreview(s, aim); s.time = Math.max(0, s.time - dt);
  if (s.kickoffPause > 0) { s.kickoffPause = Math.max(0, s.kickoffPause - dt); if (s.kickoffPause === 0) s.robots = formation(s.level); return; }
  if (fsm) chooseRoles(s, dt); else { for (const r of s.robots.filter(r => r.team === 0)) { r.role = 'STRIKER'; r.active = r.phase === 0; } }
  const ball = s.ball, blue = s.robots.filter(r => r.team === 0), controlled = blue.find(r => r.active) ?? blue[0];
  const manualDx = Number(keys.has('d') || keys.has('ArrowRight')) - Number(keys.has('a') || keys.has('ArrowLeft')), manualDy = Number(keys.has('s') || keys.has('ArrowDown')) - Number(keys.has('w') || keys.has('ArrowUp')), hasMoveKey = manualDx !== 0 || manualDy !== 0;
  if (input.pass && distance(controlled, ball) < .1) { const receiver = blue.filter(r => r !== controlled).sort((a, b) => distance(a, ball) - distance(b, ball))[0]; if (receiver) { s.passAttempts++; const target = leadPredict(controlled, receiver, lead), d = normalize(target.x - ball.x, target.y - ball.y); ball.vx = d.x * .72; ball.vy = d.y * .72; ball.spin = 0; s.passFlight = { targetId: receiver.phase, elapsed: 0 }; s.events.push('kick'); } }
  const possession = s.robots.filter(r => r.role !== 'KEEPER').sort((a, b) => distance(a, ball) - distance(b, ball))[0];
  for (const r of s.robots) {
    let target: Vec2;
    if (r.team === 0 && r === controlled && !input.autoPilot && hasMoveKey) target = { x: r.x + manualDx, y: r.y + manualDy };
    else if (r.team === 0 && r.role === 'KEEPER') { const predicted = predictBallTrajectory(ball, .6, 24, magnusComp).end; target = { x: .065, y: clamp(predicted.y, .37, .63) }; }
    else if (r.team === 0 && r.role === 'SUPPORTER') { const receiver = blue.find(q => q.role === 'STRIKER') ?? controlled; target = { x: clampPitch(Math.max(ball.x + .1, receiver.x + receiver.vx * lead + .15)), y: clamp(receiver.y + (r.phase % 2 ? -.16 : .16), .12, .88) }; }
    else if (r.team === 0) target = distance(r, ball) < .10 ? { x: .9, y: clamp(ball.y, GOAL_MIN + .03, GOAL_MAX - .03) } : ball;
    else if (r.role === 'KEEPER') { const pred = predictBallTrajectory(ball, .55, 22, true).end; target = { x: .95, y: clamp(pred.y * level.opponentAI.keeperSpeed + .5 * (1 - level.opponentAI.keeperSpeed), .37, .63) }; }
    else target = distance(r, ball) < .11 ? { x: .08, y: clamp(ball.y, GOAL_MIN + .02, GOAL_MAX - .02) } : { x: clamp(ball.x - .035, .12, .88), y: ball.y };
    r.targetPos = target; const ad = normalize(target.x - r.x, target.y - r.y); r.attVec = ad; let rx = 0, ry = 0;
    for (const other of s.robots) if (other !== r) { const dx = r.x - other.x, dy = r.y - other.y, d = Math.hypot(dx, dy), range = other.team === r.team ? .13 : .15; if (d > .0001 && d < range) { const strength = (range - d) / range * (other.team === r.team ? .8 : .55); rx += dx / d * strength; ry += dy / d * strength; } }
    const wall = .11; if (r.x < wall) rx += (wall - r.x) * 2; if (r.x > 1 - wall) rx -= (r.x - (1 - wall)) * 2; if (r.y < wall) ry += (wall - r.y) * 2; if (r.y > 1 - wall) ry -= (r.y - (1 - wall)) * 2; r.repVec = { x: rx, y: ry };
    const nx = ad.x * 2.6 + rx * repulsion * 4.2, ny = ad.y * 2.6 + ry * repulsion * 4.2; r.netVec = { x: nx, y: ny };
    if (r.team === 0 && r === controlled && !input.autoPilot && hasMoveKey) { r.vx += manualDx * 3.1 * dt + rx * 1.6 * dt; r.vy += manualDy * 3.1 * dt + ry * 1.6 * dt; } else { const ai = r.team === 1 ? level.opponentAI.speed : 1; r.vx += nx * ai * dt; r.vy += ny * ai * dt; }
    const maxSpeed = r.team === 1 ? .68 + level.opponentAI.speed * .22 : .72, speed = Math.hypot(r.vx, r.vy); if (speed > maxSpeed) { r.vx *= maxSpeed / speed; r.vy *= maxSpeed / speed; } r.x = clampPitch(r.x + r.vx * dt); r.y = clampPitch(r.y + r.vy * dt, .05, .95); r.vx *= Math.pow(.88, dt * 60); r.vy *= Math.pow(.88, dt * 60); if (speed > .015) r.facing = Math.atan2(r.vy, r.vx); r.gaitPhase += speed * dt * 18;
  }
  for (let i = 0; i < blue.length; i++) for (let j = i + 1; j < blue.length; j++) { const a = blue[i], b = blue[j], d = distance(a, b); if (d < ROBOT_RADIUS * 2.1) { const key = a.phase + ':' + b.phase; const cds = (s as SimState & { _clumpCooldowns?: Map<string, number> })._clumpCooldowns ?? ((s as SimState & { _clumpCooldowns?: Map<string, number> })._clumpCooldowns = new Map()); for (const [k, v] of cds) { if (v <= dt) cds.delete(k); else cds.set(k, v - dt); } if (!cds.has(key)) { cds.set(key, .6); s.clumpCollisions++; s.events.push('clump'); } } if (d < ROBOT_RADIUS * 2 && d > 0) { const n = normalize(a.x - b.x, a.y - b.y), overlap = ROBOT_RADIUS * 2 - d; a.x = clampPitch(a.x + n.x * overlap * .5); a.y = clampPitch(a.y + n.y * overlap * .5, .05, .95); b.x = clampPitch(b.x - n.x * overlap * .5); b.y = clampPitch(b.y - n.y * overlap * .5, .05, .95); } }
  const canAutoShoot = (r: Robot) => distance(r, ball) < ROBOT_RADIUS + BALL_RADIUS + .045 && (r.team === 0 ? ball.x > .62 : ball.x < .42);
  if (input.autoPilot && controlled && canAutoShoot(controlled)) { const d = normalize(1 - ball.x, clamp(.5, GOAL_MIN, GOAL_MAX) - ball.y); ball.vx = d.x * .92; ball.vy = d.y * .92; ball.spin = s.spinAim || .18; ball.lastKickSpin = ball.spin; s.events.push('kick'); }
  else if (possession?.team === 0 && possession.role === 'SUPPORTER' && canAutoShoot(possession)) { const d = normalize(1 - ball.x, .5 - ball.y); ball.vx = d.x * .88; ball.vy = d.y * .88; ball.spin = s.spinAim || .12; ball.lastKickSpin = ball.spin; s.events.push('kick'); }
  for (const r of s.robots) { const d = distance(r, ball), reach = ROBOT_RADIUS + BALL_RADIUS; if (d < reach) { const n = normalize(ball.x - r.x, ball.y - r.y), overlap = reach - d; ball.x += n.x * overlap; ball.y += n.y * overlap; if (r.role === 'KEEPER' && Math.hypot(ball.vx, ball.vy) > .52 && r.team !== (ball.vx > 0 ? 0 : 1)) s.events.push('save'); ball.vx += r.vx * .55 + n.x * .12; ball.vy += r.vy * .55 + n.y * .12;  } }
  const kickReach = ROBOT_RADIUS + BALL_RADIUS + .048;
  if (controlled && input.kick && distance(controlled, ball) <= kickReach) { const d = normalize(aim.x - ball.x, aim.y - ball.y), speed = .45 + s.charge * 1.35; ball.vx = d.x * speed; ball.vy = d.y * speed; ball.spin = s.spinAim; ball.lastKickSpin = s.spinAim; s.charge = 0; s.events.push('kick'); }
  const prev = { x: ball.x, y: ball.y }; if (ball.spin !== 0) { const ax = -MAGNUS_K * ball.spin * ball.vy, ay = MAGNUS_K * ball.spin * ball.vx; ball.vx += ax * dt; ball.vy += ay * dt; } ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.vx *= Math.pow(.985, dt * 60); ball.vy *= Math.pow(.985, dt * 60); ball.spin *= Math.pow(.994, dt * 60);
  if (ball.y < BALL_RADIUS || ball.y > 1 - BALL_RADIUS) { ball.y = clamp(ball.y, BALL_RADIUS, 1 - BALL_RADIUS); ball.vy *= -.78; s.events.push('bounce'); }
  if (ball.x < 0 && (ball.y < GOAL_MIN || ball.y > GOAL_MAX) || ball.x > 1 && (ball.y < GOAL_MIN || ball.y > GOAL_MAX)) { ball.x = clamp(ball.x, BALL_RADIUS, 1 - BALL_RADIUS); ball.vx *= -.78; s.events.push('bounce'); }
  if (ball.x < 0 && ball.y >= GOAL_MIN && ball.y <= GOAL_MAX) { s.score[1]++; s.events.push('goal_red'); s.kickoffPause = .9; }
  else if (ball.x > 1 && ball.y >= GOAL_MIN && ball.y <= GOAL_MAX) { s.score[0]++; if (Math.abs(ball.lastKickSpin) >= .35) s.magnusGoals++; s.events.push('goal_blue'); s.kickoffPause = .9; }
  if (s.kickoffPause) { ball.x = .5; ball.y = .5; ball.vx = ball.vy = ball.spin = 0; }
  if (s.passFlight) { s.passFlight.elapsed += dt; const receiver = blue.find(r => r.phase === s.passFlight!.targetId); if (receiver && distance(receiver, ball) < .045) { s.passCompletions++; s.passes++; s.passFlight = null; s.events.push('pass_ok'); } else if (s.passFlight.elapsed > .85) s.passFlight = null; }
  ball.trail.push(prev); if (ball.trail.length > 26) ball.trail.shift(); if (s.score[0] >= s.targetGoals || s.score[1] >= s.targetGoals || s.time <= 0) { s.done = true; s.won = s.score[0] > s.score[1]; }
}
