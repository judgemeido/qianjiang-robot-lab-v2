import type { ExperimentResult, GameModule, TelemetryMetric } from '../../core/game-contract';
import { clamp, createFixedLoop, mountHiDPICanvas } from '../../core/canvas-engine';
import { qiantangParkourMeta as meta } from './meta';
import { PARKOUR_LEVELS } from './levels';
import { renderParkour } from './renderer';
import { createSimulation, stepSimulation } from './simulation';

export const qiantangParkourGame: GameModule = {
  meta,
  mount(hostEl, api) {
    const surface = mountHiDPICanvas(hostEl);
    let s = createSimulation(api.getLevel());
    let paused = api.isPaused();
    let overlay = api.isPhysicsOverlay();
    let theme = api.getTheme();
    let compliant = true;
    let recovery = true;
    let qdd = true;
    let stiffness = 68;
    let damping = 0.58;
    const held = { jump: false, preload: false, left: false, right: false };
    const pulseTimers = new Map<string, number>();
    const pulse = (id: string): void => {
      held[id as keyof typeof held] = true;
      const previous = pulseTimers.get(id);
      if (previous !== undefined) window.clearTimeout(previous);
      const timer = window.setTimeout(() => {
        held[id as keyof typeof held] = false;
        pulseTimers.delete(id);
      }, 220);
      pulseTimers.set(id, timer);
    };
    let samples: number[] = [];
    let reported = false;

    const metrics = (): TelemetryMetric[] => [
      { id: 'integrity', label: '机身完整度', enLabel: 'INTEGRITY', value: `${Math.round(s.integrity)}%`, ratio: s.integrity / 100, status: s.integrity < 35 ? 'warn' : 'normal' },
      { id: 'grf', label: '峰值地面反力', enLabel: 'PEAK GRF', value: `${Math.round(s.peakGrf)} N`, ratio: clamp(s.peakGrf / 900, 0, 1) },
      { id: 'slip', label: '侧滑次数', enLabel: 'SLIPS', value: String(s.slipCount), status: s.slipCount ? 'warn' : 'normal' },
      { id: 'distance', label: '前进距离', enLabel: 'DISTANCE', value: `${Math.round(s.distance)} m`, ratio: clamp(s.distance / (PARKOUR_LEVELS[s.level]?.length ?? 1), 0, 1) },
      { id: 'pitch', label: '躯干倾角', enLabel: 'BODY PITCH', value: `${(s.pitch * 57.3).toFixed(1)}°` },
      { id: 'recovery', label: '能量回收', enLabel: 'ENERGY RETURN', value: `${Math.round(s.energyRecovered * 100)}%` },
    ];

    const controls = (): void => api.setControlToggles([
      { id: 'slip_compliance', label: 'SLIP 弹簧柔顺', enLabel: 'SLIP COMPLIANCE', active: compliant, description: '启用可调弹簧与阻尼，缓和落地冲击。' },
      { id: 'rl_recovery', label: 'RL 姿态自稳恢复', enLabel: 'RL RECOVERY', active: recovery, description: '受到侧向冲击后主动恢复躯干平衡。' },
      { id: 'qdd_limit', label: 'QDD 透明力矩限制', enLabel: 'QDD LIMIT', active: qdd, description: '限制关节输出，减少湿面制动侧滑。' },
    ], (id, value) => {
      if (id === 'slip_compliance') compliant = value;
      if (id === 'rl_recovery') recovery = value;
      if (id === 'qdd_limit') qdd = value;
    });

    api.setParamSliders([
      { id: 'stiffness', label: '弹簧刚度', enLabel: 'SPRING K', min: 30, max: 120, step: 1, value: stiffness, unit: 'N/cm' },
      { id: 'damping', label: '阻尼比', enLabel: 'DAMPING RATIO', min: 0.15, max: 0.85, step: 0.01, value: damping, unit: 'ζ' },
    ], (id, value) => {
      if (id === 'stiffness') stiffness = value;
      if (id === 'damping') damping = value;
    });
    api.setQuickActions([
      { id: 'jump', label: '起跳 (Space)', hotkey: 'Space', primary: true },
      { id: 'preload', label: '蓄能踩点 (S)', hotkey: 'S' },
      { id: 'left', label: '左姿态修正', hotkey: 'A' },
      { id: 'right', label: '右姿态修正', hotkey: 'D' },
    ], (id) => {
      if (id === 'jump' || id === 'preload' || id === 'left' || id === 'right') pulse(id);
    });
    controls();
    api.setObjective(meta.levels[s.level].goal);
    api.setTelemetry(metrics());

    const key = (event: KeyboardEvent, down: boolean): void => {
      const value = event.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'a', 'd', 'arrowleft', 'arrowright', 's', 'w'].includes(value)) event.preventDefault();
      if (value === ' ' || value === 'w' || value === 'arrowup') held.jump = down;
      if (value === 's' || value === 'arrowdown') held.preload = down;
      if (value === 'a' || value === 'arrowleft') held.left = down;
      if (value === 'd' || value === 'arrowright') held.right = down;
    };
    const down = (event: KeyboardEvent): void => key(event, true);
    const up = (event: KeyboardEvent): void => key(event, false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);

    const pointer = (event: PointerEvent): void => {
      const rect = surface.canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      if (x < 0.33) held.left = true;
      else if (x > 0.67) held.right = true;
      else held.jump = true;
      surface.canvas.setPointerCapture(event.pointerId);
    };
    const release = (): void => {
      held.jump = false;
      held.left = false;
      held.right = false;
    };
    surface.canvas.addEventListener('pointerdown', pointer);
    surface.canvas.addEventListener('pointerup', release);
    surface.canvas.addEventListener('pointercancel', release);

    const finish = (): void => {
      if (reported) return;
      reported = true;
      const passed = s.complete && !s.failed;
      const stars = (passed ? (s.integrity > 75 && s.slipCount === 0 ? 3 : s.integrity > 40 ? 2 : 1) : 0) as 0 | 1 | 2 | 3;
      const codexId = meta.codexIds[s.level];
      api.unlockCodex(codexId);
      const result: ExperimentResult = {
        levelIndex: s.level,
        passed,
        stars,
        score: Math.round(s.integrity + s.maxCombo * 15 + s.energyRecovered * 30),
        headline: passed ? '挑战完成' : '本次未能通过',
        summary: `距离 ${Math.round(s.distance)} m，峰值地面反力 ${Math.round(s.peakGrf)} N。`,
        metrics: [
          { label: '机身完整度', value: `${Math.round(s.integrity)}%` },
          { label: '侧滑次数', value: String(s.slipCount) },
        ],
        insightCard: {
          principleName: ['弹簧与阻尼', '湿面摩擦与关节驱动', '姿态反馈恢复'][s.level],
          hangzhouCase: meta.levels[s.level].scenario,
          whatYouObserved: `峰值地面反力 ${Math.round(s.peakGrf)} N，能量回收 ${(s.energyRecovered * 100).toFixed(0)}%。`,
          formulaOrRule: ['F = kx + cv', '|Ft| ≤ μFn', '根据躯干倾角调整恢复力矩'][s.level],
          codexId,
        },
      };
      api.completeExperiment(result);
    };

    const loop = createFixedLoop((dt) => {
      stepSimulation(s, dt, { ...held }, { slipCompliance: compliant, rlRecovery: recovery, qddLimit: qdd }, { stiffness, damping });
      samples.push(clamp(s.grf / 900, -1, 1));
      if (samples.length > 96) samples.shift();
      api.setTelemetry(metrics());
      if (s.complete || s.failed) finish();
    }, () => renderParkour(surface.ctx, surface.width, surface.height, s, { theme, showPhysicsOverlay: overlay, stiffness, damping, compliant, samples }));

    return {
      destroy() {
        loop.destroy();
        for (const timer of pulseTimers.values()) window.clearTimeout(timer);
        pulseTimers.clear();
        surface.destroy();
        window.removeEventListener('keydown', down);
        window.removeEventListener('keyup', up);
        surface.canvas.removeEventListener('pointerdown', pointer);
        surface.canvas.removeEventListener('pointerup', release);
        surface.canvas.removeEventListener('pointercancel', release);
      },
      setLevel(index) {
        s = createSimulation(clamp(index, 0, 2));
        samples = [];
        reported = false;
        api.setObjective(meta.levels[s.level].goal);
        api.setTelemetry(metrics());
      },
      restart() {
        s = createSimulation(s.level);
        samples = [];
        reported = false;
        api.setTelemetry(metrics());
      },
      setPaused(value) {
        paused = value;
        loop.pause(paused);
      },
      setPhysicsOverlay(value) { overlay = value; },
      setTheme(value) { theme = value; },
    };
  },
};
