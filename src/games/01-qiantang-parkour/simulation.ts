import { clamp } from '../../core/canvas-engine';
import { PARKOUR_LEVELS } from './levels';

export interface SimulationState {
  level: number;
  x: number;
  y: number;
  vy: number;
  vx: number;
  pitch: number;
  pitchRate: number;
  integrity: number;
  grounded: boolean;
  coyote: number;
  jumpBuffer: number;
  charge: number;
  compression: number;
  hitstop: number;
  gustActive: boolean;
  tidalX: number;
  preloaded: boolean;
  combo: number;
  maxCombo: number;
  energyRecovered: number;
  landings: number;
  peakGrf: number;
  grf: number;
  slipCount: number;
  distance: number;
  time: number;
  frames: number;
  hitFlash: number;
  event: string;
  eventTime: number;
  complete: boolean;
  failed: boolean;
  wetSlip: number;
  landingPulse: number;
}

export interface SimulationControls { jump: boolean; preload: boolean; left: boolean; right: boolean }
export interface SimulationToggles { slipCompliance: boolean; rlRecovery: boolean; qddLimit: boolean }
export interface SimulationParams { stiffness: number; damping: number }

export function createSimulation(level: number): SimulationState {
  return {
    level, x: 80, y: 0, vy: 0, vx: 218, pitch: 0, pitchRate: 0, integrity: 100, grounded: true,
    coyote: 0, jumpBuffer: 0, charge: 0, compression: 0, hitstop: 0, gustActive: false, tidalX: -300,
    preloaded: false, combo: 0, maxCombo: 0, energyRecovered: 0, landings: 0, peakGrf: 0, grf: 0,
    slipCount: 0, distance: 0, time: 0, frames: 0, hitFlash: 0, event: '', eventTime: 0,
    complete: false, failed: false, wetSlip: 1, landingPulse: 0,
  };
}

function resolveLanding(s: SimulationState, toggles: SimulationToggles, params: SimulationParams, wet: boolean, braking: boolean, limitEnabled: boolean, friction: number): void {
  const mass = 28, gM = 9.81;
  const k = toggles.slipCompliance ? params.stiffness : 120;
  const zeta = toggles.slipCompliance ? params.damping : 0.15;
  const impactSpeed = Math.abs(s.vy) / 100;
  const natural = Math.sqrt(Math.max(1, k * 100) / mass);
  const compression = clamp(impactSpeed / (natural * 0.75), 0, 0.8);
  const loadPerSpeed = 0.5 * k - 14 + (0.58 - zeta) * 70;
  const grf = mass * gM + impactSpeed * Math.max(8, loadPerSpeed);
  s.grf = grf; s.peakGrf = Math.max(s.peakGrf, grf); s.landings++; s.landingPulse = 0.18;
  s.compression = compression;
  const recover = clamp(0.9 - Math.abs(0.58 - zeta) * 0.65 - Math.abs(k - 68) / 180, 0.18, 0.91);
  const perfect = s.preloaded && zeta >= 0.4 && zeta <= 0.72 && grf < 450 && compression <= 0.52;
  s.energyRecovered = (s.energyRecovered * (s.landings - 1) + recover * (perfect ? 1.28 : 1)) / s.landings;
  if (perfect) { s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo); s.vx = Math.min(330, s.vx + 38); s.hitFlash = 0.12; s.hitstop = 0.055; s.event = '弹性回收 · 连击'; s.eventTime = 0.75; }
  else { s.combo = 0; s.vx = Math.max(138, s.vx - Math.max(0, grf - 450) * 0.12); }
  s.preloaded = false; s.charge = 0;
  if (grf > 450) { s.integrity -= (grf - 450) / 22; s.event = '关节力矩过高'; s.eventTime = 0.65; }
  if (compression > 0.52 || k < 42) { s.integrity -= 8; s.event = '机身触底'; s.eventTime = 0.7; }
  if (s.level === 1 && wet && braking) {
    const demand = 0.42 * (limitEnabled ? 0.72 : 1);
    if (demand > friction * (limitEnabled ? 1.25 : 0.82)) { s.slipCount++; s.integrity -= 5; s.vx = Math.max(110, s.vx - 38); s.event = '湿面打滑'; s.eventTime = 0.6; }
  }
  if (zeta < 0.25) { s.grounded = false; s.vy = Math.max(80, impactSpeed * 100 * recover * 0.22); s.pitchRate += 0.8; s.event = '共振弹跳'; s.eventTime = 0.65; }
  else if (grf <= 450 && compression <= 0.52) { s.grounded = true; s.vy = 0; }
  else { s.grounded = false; s.vy = Math.max(35, impactSpeed * 100 * recover * 0.08); }
  if (s.grounded && !s.event) { s.event = '落地稳定'; s.eventTime = 0.25; }
}

export function stepSimulation(s: SimulationState, dt: number, controls: SimulationControls, toggles: SimulationToggles, params: SimulationParams): void {
  if (s.complete || s.failed || s.hitstop > 0) {
    s.hitstop = Math.max(0, s.hitstop - dt);
    return;
  }
  const level = PARKOUR_LEVELS[s.level] ?? PARKOUR_LEVELS[0];
  s.frames++;
  s.time += dt;
  s.hitFlash = Math.max(0, s.hitFlash - dt);
  s.eventTime = Math.max(0, s.eventTime - dt);
  s.landingPulse = Math.max(0, s.landingPulse - dt);
  if (s.eventTime === 0) s.event = '';
  s.jumpBuffer = controls.jump ? 0.14 : Math.max(0, s.jumpBuffer - dt);
  if (controls.preload) {
    s.charge = clamp(s.charge + dt * (s.grounded ? 2.4 : 1.8), 0, 1);
    s.preloaded = s.charge > 0.28;
    s.compression = s.grounded ? Math.min(0.24, s.charge * 0.24) : s.compression;
  } else if (s.grounded) {
    s.charge = Math.max(0, s.charge - dt * 1.5);
    s.compression = Math.max(0, s.compression - dt * 1.8);
  }
  if (s.grounded) s.coyote = 0.11;
  else s.coyote = Math.max(0, s.coyote - dt);

  const obstacle = level.obstacles.find((item) => s.x + 28 >= item.x && s.x - 22 <= item.x + item.width);
  const gravity = 980;
  if (s.jumpBuffer > 0 && s.coyote > 0) {
    s.vy = +(440 + s.charge * 110);
    s.grounded = false;
    s.coyote = 0;
    s.jumpBuffer = 0;
    s.charge = 0;
    s.compression = 0;
    s.event = '起跳';
    s.eventTime = 0.28;
  }

  const wet = level.obstacles.find((item) => item.kind === 'wet' && s.x + 20 > item.x && s.x - 20 < item.x + item.width);
  s.wetSlip = wet ? level.friction : 1;
  const braking = controls.left || controls.right;
  const limitEnabled = s.level === 1 && toggles.qddLimit;
  const torqueFactor = limitEnabled ? 0.55 : 1;
  const desiredPitch = controls.left ? -0.42 : controls.right ? 0.42 : 0;

  s.gustActive = false;
  if (s.level === 2) {
    s.tidalX = Math.max(-300, s.x - (300 - Math.sin(s.time * 0.9) * 30));
    const gust = level.obstacles.find((item) => item.kind === 'gust' && s.x >= item.x - 36 && s.x <= item.x + item.width + 36);
    s.gustActive = !!gust || Math.sin(s.time * 1.7) > 0.88;
    if (s.gustActive) s.pitchRate += Math.sin(s.time * 9 + s.x * 0.02) * 1.45 * dt;
  }
  s.pitchRate += (desiredPitch * 12 * torqueFactor - s.pitch * (toggles.rlRecovery ? 11 : 1.8)) * dt;
  s.pitch += s.pitchRate * dt;
  if (toggles.rlRecovery) s.pitchRate *= Math.max(0, 1 - dt * 5.5);

  if (!s.grounded) {
    s.vy -= gravity * dt;
    const prevY = s.y;
    s.y += s.vy * dt;
    const inGap = obstacle?.kind === 'gap' && s.x > obstacle.x + 8 && s.x < obstacle.x + obstacle.width - 8;
    const step = obstacle?.kind === 'step' ? obstacle : undefined;
    if (step && s.vy <= 0 && prevY >= step.height - 6 && s.y <= step.height && s.x + 22 > step.x && s.x - 22 < step.x + step.width) {
      s.y = step.height;
      s.vy = 0;
      s.grounded = true;
      resolveLanding(s, toggles, params, !!wet, braking, limitEnabled, level.friction);
    } else if (!inGap && s.vy <= 0 && s.y <= 0) {
      s.y = 0;
      resolveLanding(s, toggles, params, !!wet, braking, limitEnabled, level.friction);
    }
    if (s.y < -95) {
      s.integrity -= 35;
      s.y = 0;
      s.vy = 0;
      s.x = Math.max(80, s.x - 90);
      s.grounded = true;
      s.event = '跌落恢复';
      s.eventTime = 0.8;
    }
  } else {
    s.grf = Math.max(0, s.grf - dt * 2200);
    if (s.y > 0 && !(obstacle?.kind === 'step' && s.x + 22 > obstacle.x && s.x - 22 < obstacle.x + obstacle.width)) s.grounded = false;
    if (obstacle?.kind === 'gap' && s.x > obstacle.x + 8 && s.x < obstacle.x + obstacle.width - 8) {
      s.grounded = false;
    }
    if (obstacle?.kind === 'step' && s.y < obstacle.height - 8 && s.x + 22 >= obstacle.x && s.x - 22 < obstacle.x) {
      s.vx = Math.max(85, s.vx - 42);
      s.integrity -= dt * 9;
      s.event = '碰到台阶';
      s.eventTime = 0.3;
    }
  }

  const targetSpeed = 218 + s.combo * 5;
  s.vx += (targetSpeed - s.vx) * Math.min(1, dt * 0.55);
  if (s.level === 1 && wet && braking && !limitEnabled) s.vx -= (1 - level.friction) * 105 * dt;
  s.x += Math.max(85, s.vx) * dt;
  s.distance = s.x;
  if (s.level === 2 && s.gustActive && !toggles.rlRecovery && Math.abs(s.pitch) > 0.36) s.integrity -= dt * 7;
  if (s.integrity <= 0) s.failed = true;
  if (s.x >= level.length) s.complete = true;
}

