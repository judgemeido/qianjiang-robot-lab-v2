import type { GameHostAPI } from '../../core/game-contract';
import { CameraRig, clamp, createFixedLoop } from '../../core/canvas-engine';
import { levels, type SupportMode, type StanceBeat, type WulinLevel } from './levels';

export interface WulinState {
  time: number;
  comX: number;
  comVx: number;
  accX: number;
  zCom: number;
  zmpX: number;
  torsoTilt: number;
  torsoOmega: number;
  armAngle: number;
  armOmega: number;
  Ldot: number;
  footLeft: number;
  footRight: number;
  supportMode: SupportMode;
  stanceKind: string;
  tempC: number;
  peakTemp: number;
  peakPush: number;
  stance: string;
  phase: string;
  stability: number;
  avgStability: number;
  inZoneRatio: number;
  margin: number;
  pushN: number;
  pushDir: -1 | 0 | 1;
  upcomingPush: { side: -1 | 1; forceN: number; eta: number } | null;
  armsEnabled: boolean;
  dampingEnabled: boolean;
  gain: number;
  thermalThrottle: number;
  taijiGlow: number;
  stepDir: -1 | 0 | 1;
  overlay: boolean;
  hit: number;
  combo: number;
  progress: number;
}

interface Hooks {
  render(s: WulinState): void;
  changed(s: WulinState): void;
  finish(passed: boolean): void;
}

const TOTAL_DURATION = (level: WulinLevel) => level.choreography.reduce((sum, beat) => sum + beat.duration, 0);

export function createSimulation(api: GameHostAPI, initialLevel: number, hooks: Hooks) {
  let levelIndex = initialLevel;
  let level: WulinLevel = levels[initialLevel] ?? levels[0];
  let elapsed = 0;
  let beat = 0;
  let beatElapsed = 0;
  let gain = 1;
  let arms = true;
  let damping = true;
  let dead = false;
  let cooldown = 0;
  let yielding = 0;
  let taijiCooldown = 0;
  let activePushKey = '';
  let overheated = false;
  let stabilityIntegral = 0;
  let stabilitySamples = 0;
  let inZoneSamples = 0;

  const state: WulinState = {
    time: 0, comX: 0, comVx: 0, accX: 0, zCom: 0.95, zmpX: 0,
    torsoTilt: 0, torsoOmega: 0, armAngle: 0, armOmega: 0, Ldot: 0,
    footLeft: -0.26, footRight: 0.26, supportMode: 'double', stanceKind: 'horse',
    tempC: 38, peakTemp: 38, peakPush: 0, stance: '', phase: '', stability: 100,
    avgStability: 100, inZoneRatio: 1, margin: 0.2, pushN: 0, pushDir: 0,
    upcomingPush: null, armsEnabled: true, dampingEnabled: true, gain: 1,
    thermalThrottle: 1, taijiGlow: 0, stepDir: 0, overlay: api.isPhysicsOverlay(),
    hit: 0, combo: 0, progress: 0,
  };
  const camera = new CameraRig();

  const setSupport = (b: StanceBeat) => {
    state.stance = b.label;
    state.stanceKind = b.kind;
    state.supportMode = b.support;
    state.zCom = b.kind === 'horse' ? 0.82 : 0.95;
    if (b.support === 'double') {
      state.footLeft = b.kind === 'horse' ? -0.30 : -0.26;
      state.footRight = b.kind === 'horse' ? 0.30 : 0.26;
    } else if (b.support === 'left') {
      state.footLeft = -0.22;
      state.footRight = -0.04;
      state.comVx += 0.12;
    } else {
      state.footLeft = 0.04;
      state.footRight = 0.22;
      state.comVx -= 0.12;
    }
    if (b.recoilImpulse) {
      state.comVx += (b.support === 'left' ? -1 : 1) * b.recoilImpulse * 0.015;
    }
  };

  const arm = (direction: number) => {
    if (arms) {
      state.armOmega += direction * 2.8;
      api.audio.servo(1.1);
    }
  };

  const step = (direction: number) => {
    if (cooldown > 0) return;
    const side: -1 | 1 = direction < 0 ? -1 : 1;
    state.stepDir = side;
    state.footLeft = side < 0 ? Math.min(state.footLeft, -0.34) : Math.min(state.footLeft, -0.04);
    state.footRight = side > 0 ? Math.max(state.footRight, 0.34) : Math.max(state.footRight, 0.04);
    state.comVx -= side * 0.18;
    state.tempC += 1.2;
    cooldown = 0.55;
    state.combo = Math.max(0, state.combo - 3);
    api.audio.servo(0.8);
  };

  const yieldMotion = () => {
    if (taijiCooldown > 0) return;
    yielding = 1.2;
    taijiCooldown = 0.85;
    state.taijiGlow = 1;
    state.comVx *= 0.45;
    state.torsoOmega *= 0.5;
    state.tempC = Math.max(34, state.tempC - 1);
    state.combo += 4;
    api.audio.parry(true);
  };

  const action = (id: string) => {
    if (id === 'arm_left') arm(-1);
    else if (id === 'arm_right') arm(1);
    else if (id === 'step_left') step(-1);
    else if (id === 'step_right') step(1);
    else if (id === 'step_recover') step(Math.sign(state.comX || state.comVx || 1));
    else if (id === 'taiji_yield') yieldMotion();
  };

  const controls = () => {
    api.setControlToggles([
      { id: 'arm_momentum', label: '手臂角动量补偿', enLabel: 'Arm momentum', active: arms, description: '允许手臂摆动帮助调整躯干姿态。' },
      { id: 'wbc_damping', label: 'WBC 全身阻尼协调', enLabel: 'WBC damping', active: damping, description: '协调腿部与躯干的稳定力矩。' },
    ], (id, active) => {
      if (id === 'arm_momentum') arms = active;
      if (id === 'wbc_damping') damping = active;
      state.armsEnabled = arms;
      state.dampingEnabled = damping;
      controls();
    });
    api.setParamSliders([
      { id: 'wbc_gain', label: 'WBC 姿态刚度增益', enLabel: 'WBC posture gain', min: 0.4, max: 1.8, step: 0.05, value: gain, unit: '×', hint: '增益越高抗推力越强，也越容易发热。' },
    ], (id, value) => {
      if (id === 'wbc_gain') gain = value;
      state.gain = gain;
    });
    api.setQuickActions([
      { id: 'arm_left', label: '左摆臂', hotkey: 'A' },
      { id: 'arm_right', label: '右摆臂', hotkey: 'D' },
      { id: 'step_recover', label: '垫步稳定', hotkey: 'J/L' },
      { id: 'taiji_yield', label: '太极卸力', hotkey: 'Space', primary: true },
    ], action);
  };

  setSupport(level.choreography[0]);
  controls();

  function tick(dt: number) {
    if (dead || api.isPaused()) return;
    elapsed += dt;
    beatElapsed += dt;
    cooldown = Math.max(0, cooldown - dt);
    yielding = Math.max(0, yielding - dt);
    taijiCooldown = Math.max(0, taijiCooldown - dt);
    state.taijiGlow = Math.max(0, state.taijiGlow - dt / 0.7);
    state.hit = Math.max(0, state.hit - dt * 4);
    if (cooldown === 0) state.stepDir = 0;
    state.time = elapsed;
    state.progress = clamp(elapsed / TOTAL_DURATION(level), 0, 1);

    const b = level.choreography[beat];
    state.stance = b.label;
    state.stanceKind = b.kind;
    state.phase = b.kind === 'yield' ? '太极卸力' : b.kind === 'impact' ? '抗冲击测试' : b.label;
    const upcoming = b.pushes?.find((push) => push.time > beatElapsed && push.time - beatElapsed <= 1.2);
    state.upcomingPush = upcoming
      ? { side: upcoming.side, forceN: upcoming.peakForceN, eta: upcoming.time - beatElapsed }
      : null;

    const activePush = b.pushes?.find((push) => beatElapsed >= push.time && beatElapsed < push.time + push.duration);
    const pushKey = activePush ? `${beat}:${activePush.time}:${activePush.side}` : '';
    if (activePush && pushKey !== activePushKey) {
      activePushKey = pushKey;
      state.hit = 1;
      camera.addShake(4);
      camera.triggerHitstop(45);
      api.audio.impact(0.65);
      api.pushNotice(`侧向冲击 ${activePush.peakForceN} N`, '冲击');
    } else if (!activePush) {
      activePushKey = '';
    }
    const pushProgress = activePush ? (beatElapsed - activePush.time) / activePush.duration : 0;
    state.pushN = activePush ? activePush.peakForceN * Math.sin(Math.PI * pushProgress) : 0;
    state.pushDir = activePush ? activePush.side : 0;
    state.peakPush = Math.max(state.peakPush, state.pushN);

    if (!arms) {
      state.armAngle = 0;
      state.armOmega = 0;
    }
    state.thermalThrottle = clamp(1 - Math.max(0, state.tempC - 85) / 35, 0.42, 1);
    if (state.tempC > 85 && !overheated) {
      overheated = true;
      api.pushNotice('电机温度超过 85°C，WBC 力矩受限', '热保护');
      api.audio.warn();
    } else if (state.tempC <= 85) {
      overheated = false;
    }

    state.Ldot = (arms ? -state.armOmega * 0.34 : 0) + state.pushDir * state.pushN * 0.002;
    const stabilizationTorque = damping
      ? clamp((-state.torsoTilt * 8 * gain - state.torsoOmega * 2.5 + (arms ? -state.armOmega * 0.34 : 0)) * state.thermalThrottle, -12, 12)
      : 0;
    state.accX = 9.81 / state.zCom * state.comX + stabilizationTorque * 0.018;
    const pushAcceleration = state.pushDir * state.pushN * 0.0008;
    state.comVx += (state.accX + pushAcceleration) * dt;
    state.comX += state.comVx * dt;
    state.torsoOmega += (state.comX * 1.8 + state.Ldot - (damping ? state.torsoOmega * 1.4 : 0)) * dt;
    state.torsoTilt += state.torsoOmega * dt;
    state.armOmega += arms ? (-state.armAngle * 4 - state.armOmega * 2) * dt : 0;
    state.armAngle += state.armOmega * dt;

    state.zmpX = state.comX - state.zCom / 9.81 * state.accX;
    state.margin = Math.min(state.zmpX - state.footLeft, state.footRight - state.zmpX);
    state.stability = clamp(50 + state.margin / Math.max(0.01, (state.footRight - state.footLeft) / 2) * 50, 0, 100);
    stabilityIntegral += state.stability * dt;
    stabilitySamples += dt;
    if (state.margin >= 0) inZoneSamples += dt;
    state.avgStability = stabilitySamples > 0 ? stabilityIntegral / stabilitySamples : 100;
    state.inZoneRatio = stabilitySamples > 0 ? inZoneSamples / stabilitySamples : 1;

    const load = (Math.abs(stabilizationTorque) / 12 + state.pushN / 160 + Math.abs(state.armOmega) * 0.04) * gain;
    state.tempC = Math.max(34, state.tempC + (load * load * 2.8 - (state.tempC - 34) * 0.025 - (yielding ? 1.1 : 0)) * dt);
    state.peakTemp = Math.max(state.peakTemp, state.tempC);

    if (beatElapsed >= b.duration) {
      beatElapsed = 0;
      beat += 1;
      state.combo += state.stability > 60 ? 8 : 2;
      if (beat >= level.choreography.length) {
        dead = true;
        hooks.finish(true);
        return;
      }
      setSupport(level.choreography[beat]);
    }
    if (Math.abs(state.torsoTilt) > 0.56 || Math.abs(state.comX) > 1.2) {
      dead = true;
      hooks.finish(false);
      return;
    }
    camera.update(dt);
    hooks.changed(state);
  }

  const loop = createFixedLoop(tick, () => hooks.render(state), 60);
  return {
    state,
    camera,
    action,
    toggleOverlay(value: boolean) { state.overlay = value; },
    setLevel(index: number) {
      levelIndex = clamp(index, 0, 2);
      level = levels[levelIndex];
      this.reset();
    },
    reset() {
      dead = false;
      elapsed = 0;
      beat = 0;
      beatElapsed = 0;
      cooldown = 0;
      yielding = 0;
      taijiCooldown = 0;
      activePushKey = '';
      overheated = false;
      stabilityIntegral = 0;
      stabilitySamples = 0;
      inZoneSamples = 0;
      arms = true;
      damping = true;
      gain = 1;
      Object.assign(state, {
        time: 0, comX: 0, comVx: 0, accX: 0, zCom: 0.95, zmpX: 0,
        torsoTilt: 0, torsoOmega: 0, armAngle: 0, armOmega: 0, Ldot: 0,
        footLeft: -0.26, footRight: 0.26, supportMode: 'double', stanceKind: 'horse',
        tempC: 38, peakTemp: 38, peakPush: 0, stance: '', phase: '', stability: 100,
        avgStability: 100, inZoneRatio: 1, margin: 0.2, pushN: 0, pushDir: 0,
        upcomingPush: null, armsEnabled: true, dampingEnabled: true, gain: 1,
        thermalThrottle: 1, taijiGlow: 0, stepDir: 0, overlay: api.isPhysicsOverlay(),
        hit: 0, combo: 0, progress: 0,
      });
      setSupport(level.choreography[0]);
      controls();
    },
    pause: loop.pause,
    destroy() { loop.destroy(); dead = true; },
  };
}
