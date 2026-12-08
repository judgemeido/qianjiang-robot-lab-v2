import type { ActionButtonSpec, ExperimentResult, GameHostAPI, GameInstance, GameModule, ParamSliderSpec, ThemeMode } from '../../core/game-contract';
import { createFixedLoop, mountHiDPICanvas } from '../../core/canvas-engine';
import { XIANGHU_LEVELS } from './levels';
import { xianghuGaitMeta } from './meta';
import { renderXianghu } from './renderer';
import { createGaitState, setGait, updateGait, type GaitName, type GaitState } from './simulation';

export const xianghuGaitGame: GameModule = {
  meta: xianghuGaitMeta,
  mount(hostEl: HTMLElement, api: GameHostAPI): GameInstance {
    const surface = mountHiDPICanvas(hostEl), ctx = surface.ctx;
    let levelIndex = Math.max(0, Math.min(2, api.getLevel())), level = XIANGHU_LEVELS[levelIndex];
    let state: GaitState = createGaitState(level), overlay = api.isPhysicsOverlay(), theme: ThemeMode = api.getTheme();
    let completed = false, telemetryClock = 0;
    api.setObjective(level.goal);
    const controlSpecs = () => [
      { id: 'cpg_feedback', label: '足端传感反馈调制', enLabel: 'FOOT FEEDBACK', active: state.feedback, description: '根据足端触地情况调整抬腿动作。' },
      { id: 'lock_single_gait', label: '锁定单一固定步态（对照组）', enLabel: 'FIXED GAIT', active: state.locked, description: '锁定 Bound 步态，比较固定步态的能耗。' },
    ];
    const sliders: ParamSliderSpec[] = [
      { id: 'cpg_freq', label: 'CPG 振荡频率 f', enLabel: 'OSCILLATION FREQUENCY', min: 1.4, max: 5, step: .2, value: state.frequency, unit: 'Hz' },
      { id: 'step_lift', label: '摆动相抬腿高度 A', enLabel: 'FOOT CLEARANCE', min: 8, max: 32, step: 2, value: state.lift, unit: 'cm' },
    ];
    const actions: ActionButtonSpec[] = [
      { id: 'Walk', label: 'Walk 稳步 (1)', hotkey: '1' }, { id: 'Trot', label: 'Trot 对角步 (2)', hotkey: '2', primary: true },
      { id: 'Bound', label: 'Bound 跃步冲刺 (3)', hotkey: '3' }, { id: 'Pronk', label: 'Pronk 齐跃越障 (4)', hotkey: '4' },
    ];
    function refreshActions(): void { api.setQuickActions(actions.map((a) => ({ ...a, active: a.id === (state.locked ? 'Bound' : state.gait) })), activateGait); }
    function activateGait(id: string): void {
      if (!['Walk', 'Trot', 'Bound', 'Pronk'].includes(id)) return;
      if (state.locked) { api.pushNotice('固定步态对照已开启，当前保持 Bound。', '提示'); return; }
      setGait(state, id as GaitName); refreshActions(); api.audio.switch(); api.pushNotice(`已切换至 ${id} 步态。`, '步态');
    }
    function wireControls(): void {
      api.setControlToggles(controlSpecs(), (id, active) => {
        if (id === 'cpg_feedback') state.feedback = active;
        if (id === 'lock_single_gait') { state.locked = active; refreshActions(); }
      });
      api.setParamSliders(sliders.map((v) => ({ ...v, value: v.id === 'cpg_freq' ? state.frequency : state.lift })), (id, value) => {
        if (id === 'cpg_freq') state.frequency = value;
        if (id === 'step_lift') state.lift = value;
      });
      refreshActions();
    }
    wireControls();
    function finish(): void {
      if (completed) return; completed = true;
      const rank = state.passed ? (state.distance >= state.rivalDistance ? 1 : 2) : 0;
      const efficiency = Math.max(0, Math.min(100, (1 - state.averageCot / 1.5) * 100));
      const batteryPct = state.battery / level.battery * 100;
      const stars: 0 | 1 | 2 | 3 = !state.passed ? 0 : batteryPct > 30 && rank === 1 && state.averageCot < level.parCoT ? 3 : batteryPct > 10 ? 2 : 1;
      const result: ExperimentResult = {
        levelIndex, passed: state.passed, stars, score: Math.round(state.distance * 3 + batteryPct * 8 + efficiency * 5),
        headline: state.passed ? (rank === 1 ? '领先抵达湘湖终点' : '完成湘湖赛段') : '电量耗尽，未能完成赛段',
        summary: `名次 ${rank || '未完赛'}；平均 CoT ${state.averageCot.toFixed(2)}；剩余电量 ${batteryPct.toFixed(0)}%。`,
        metrics: [
          { label: '完赛名次', value: rank ? `第 ${rank} 名` : '未完赛', status: rank === 1 ? 'normal' : 'warn' },
          { label: '平均 CoT', value: state.averageCot.toFixed(2), status: state.averageCot < level.parCoT ? 'normal' : 'warn' },
          { label: '电量余量', value: `${batteryPct.toFixed(0)}%`, status: batteryPct > 20 ? 'normal' : 'critical' },
          { label: '步态效率', value: `${efficiency.toFixed(0)}%` },
        ], insightCard: level.insightCard,
      };
      api.unlockCodex(level.codexId); api.completeExperiment(result); state.passed ? api.audio.success() : api.audio.warn();
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
      const names: Record<string, string> = { '1': 'Walk', '2': 'Trot', '3': 'Bound', '4': 'Pronk' };
      if (names[event.key]) activateGait(names[event.key]);

    };
    window.addEventListener('keydown', onKey);
    const loop = createFixedLoop((dt) => {
      updateGait(state, level, dt); telemetryClock += dt;
      if (state.finished) finish();
      if (telemetryClock >= .2) {
        telemetryClock = 0;
        const batteryPct = state.battery / level.battery * 100;
        api.setTelemetry([
          { id: 'speed', label: '前进速度', enLabel: 'SPEED', value: state.speed.toFixed(1), unit: 'm/s', status: 'normal' },
          { id: 'cot', label: '运输成本', enLabel: 'COT', value: state.cot.toFixed(2), ratio: state.cot / 1.5, status: state.cot < .45 ? 'normal' : state.cot > .9 ? 'warn' : 'active' },
          { id: 'battery', label: '剩余电量', enLabel: 'BATTERY', value: batteryPct.toFixed(0), unit: '%', ratio: batteryPct / 100, status: batteryPct < 20 ? 'critical' : 'normal' },
          { id: 'gait', label: '当前步态', enLabel: 'GAIT', value: state.locked ? 'Bound / 固定' : state.gait, status: 'active' },
        ]);
      }
    }, () => renderXianghu(ctx, surface.width, surface.height, state, level, theme, overlay));
    const resetRun = (): void => {
      const controls = { feedback: state.feedback, locked: state.locked, frequency: state.frequency, lift: state.lift, gait: state.gait };
      state = { ...createGaitState(level), ...controls }; completed = false; telemetryClock = 0; api.setObjective(level.goal); wireControls();
    };
    return {
      destroy() { loop.destroy(); window.removeEventListener('keydown', onKey); surface.destroy(); },
      setLevel(index) { levelIndex = Math.max(0, Math.min(2, Math.floor(index))); level = XIANGHU_LEVELS[levelIndex]; resetRun(); },
      restart() { resetRun(); },
      setPaused(paused) { loop.pause(paused); },
      setPhysicsOverlay(enabled) { overlay = enabled; },
      setTheme(nextTheme) { theme = nextTheme; },
    };
  },
};
