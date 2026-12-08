import type { GameHostAPI, GameInstance, GameModule, ThemeMode } from '../../core/game-contract';
import { clamp, createFixedLoop, mountHiDPICanvas } from '../../core/canvas-engine';
import { qiantangBatteryMeta } from './meta';
import { createSimulation, setTargetWrist, stepSimulation, toggleGrip } from './simulation';
import { renderBattery } from './renderer';
import { resultFor } from './levels';

export const qiantangBatteryGame: GameModule = {
  meta: qiantangBatteryMeta,
  mount(hostEl: HTMLElement, api: GameHostAPI): GameInstance {
    let level = clamp(api.getLevel(), 0, 2);
    let state = createSimulation(level);
    let theme: ThemeMode = api.getTheme();
    let overlay = api.isPhysicsOverlay();
    let compliance = true;
    let predictive = true;
    let stiffness = 1;
    let reported = false;
    let thermalWarned = false;
    const view = mountHiDPICanvas(hostEl);
    view.canvas.style.touchAction = 'none';
    view.canvas.tabIndex = 0;
    const keys = new Set<string>();
    const pointer = { x: state.target.x, y: state.target.y };

    const metrics = () => [
      {
        id: 'force',
        label: '峰值接触力',
        enLabel: 'Peak force',
        value: String(Math.round(state.peakForce)),
        unit: 'N',
        ratio: state.peakForce / 160,
        status: state.force > 120 ? 'critical' as const : 'normal' as const,
      },
      {
        id: 'integrity',
        label: '工位完整度',
        enLabel: 'Bay integrity',
        value: `${Math.round(state.integrity)}%`,
        ratio: state.integrity / 100,
      },
      {
        id: 'transfer',
        label: '电芯转移',
        enLabel: 'Transfers',
        value: `${state.quenched}/${state.inserted}`,
      },
      {
        id: 'arcs',
        label: '母线电弧',
        enLabel: 'Arc faults',
        value: String(state.arcs),
        status: state.arcs ? 'warn' as const : 'normal' as const,
      },
    ];

    const updateObjective = () => api.setObjective(qiantangBatteryMeta.levels[level].goal);
    const resetState = () => {
      state = createSimulation(level);
      pointer.x = state.target.x;
      pointer.y = state.target.y;
      reported = false;
      thermalWarned = false;
      updateObjective();
      api.setTelemetry(metrics());
    };

    const grip = () => {
      const notice = toggleGrip(state, compliance);
      api.pushNotice(notice);
      api.audio.click();
      if (notice.includes('卡滞')) api.audio.warn();
      if (state.done) api.audio.success();
    };

    const action = (id: string) => {
      if (id === 'elbow') {
        state.elbowSign = state.elbowSign === 1 ? -1 : 1;
        state.flips += 1;
        api.audio.switch();
        return;
      }
      if (id === 'grip') {
        grip();
        return;
      }
      if (id === 'q' || id === 'r') {
        setTargetWrist(state, state.wrist + (id === 'q' ? -0.08 : 0.08));
        api.audio.servo();
      }
    };

    const configureControls = () => {
      api.setControlToggles(
        [
          {
            id: 'compliance_ctrl',
            label: '导纳柔顺力控',
            enLabel: 'Admittance compliance',
            active: compliance,
            description: '柔和调整腕部与末端位置，降低电芯和槽壁的接触力。',
          },
          {
            id: 'predictive_ghost',
            label: '延迟预测幽灵臂',
            enLabel: 'Predictive ghost arm',
            active: predictive,
            description: '显示通信延迟期间机械臂将到达的位置。',
          },
        ],
        (id, active) => {
          if (id === 'compliance_ctrl') compliance = active;
          if (id === 'predictive_ghost') predictive = active;
          configureControls();
        },
      );
      api.setParamSliders(
        [{
          id: 'compliance_stiff',
          label: '末端柔顺刚度 K',
          enLabel: 'Compliance stiffness K',
          min: 0.2,
          max: 2,
          step: 0.1,
          value: stiffness,
          unit: 'K',
          hint: '数值较低时动作更柔和。',
        }],
        (id, value) => {
          if (id === 'compliance_stiff') stiffness = value;
        },
      );
      api.setQuickActions(
        [
          { id: 'elbow', label: '切换肘型 (E)', hotkey: 'E' },
          { id: 'grip', label: '夹取 / 释放 (Space)', hotkey: 'Space', primary: true },
          { id: 'q', label: '腕部逆时针 (Q)', hotkey: 'Q' },
          { id: 'r', label: '腕部顺时针 (R)', hotkey: 'R' },
        ],
        action,
      );
    };

    configureControls();
    updateObjective();
    api.setTelemetry(metrics());

    const updatePointer = (event: PointerEvent) => {
      const rect = view.canvas.getBoundingClientRect();
      const scale = Math.min(rect.width, rect.height) * 0.86;
      const ox = (rect.width - scale) / 2;
      const oy = (rect.height - scale) / 2;
      pointer.x = clamp((event.clientX - rect.left - ox) / scale, 0.02, 0.98);
      pointer.y = clamp((event.clientY - rect.top - oy) / scale, 0.02, 0.98);
    };
    const onPointerMove = (event: PointerEvent) => updatePointer(event);
    const onPointerDown = (event: PointerEvent) => {
      updatePointer(event);
      view.canvas.focus();
      grip();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
      if (key === 'e') {
        if (!keys.has(key)) action('elbow');
      } else if (key === ' ') {
        if (!keys.has(key)) grip();
      } else if (key === 'q' || key === 'r') {
        keys.add(key);
        if (!event.repeat) action(key);
      } else {
        keys.add(key);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase());
    const onBlur = () => keys.clear();
    view.canvas.addEventListener('pointermove', onPointerMove);
    view.canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    const finish = () => {
      if (reported) return;
      reported = true;
      const passed = state.done && !state.failed;
      const result = resultFor(
        level,
        passed,
        Math.round(state.integrity + state.quenched * 20 - state.arcs * 15),
        state.peakForce,
        state.arcs,
        state.flips,
        state.elapsed,
      );
      api.unlockCodex(result.insightCard.codexId);
      api.completeExperiment(result);
    };

    const loop = createFixedLoop((dt) => {
      if (api.isPaused() || state.done || state.failed) return;
      if (keys.has('w') || keys.has('arrowup')) pointer.y -= dt * 0.3;
      if (keys.has('s') || keys.has('arrowdown')) pointer.y += dt * 0.3;
      if (keys.has('a') || keys.has('arrowleft')) pointer.x -= dt * 0.3;
      if (keys.has('d') || keys.has('arrowright')) pointer.x += dt * 0.3;
      if (keys.has('q')) setTargetWrist(state, state.wrist - dt * 1.1);
      if (keys.has('r')) setTargetWrist(state, state.wrist + dt * 1.1);
      state.target = { x: clamp(pointer.x, 0.02, 0.98), y: clamp(pointer.y, 0.02, 0.98) };
      stepSimulation(state, dt, compliance, stiffness, predictive);
      if (state.arcFlashTimer > 0 && state.arcCooldown > 0.58) {
        api.pushNotice('800V 母线发生电弧，检查肘部路径', '警告');
        api.audio.warn();
      }
      if (!thermalWarned && level === 2 && state.cells.some((cell) => cell.present && cell.heat >= 120)) {
        thermalWarned = true;
        api.pushNotice('温度正在快速上升：优先处理最热电芯', '警告');
      }
      if (state.done || state.failed) finish();
      api.setTelemetry(metrics());
    }, () => renderBattery(view.ctx, view.width, view.height, state, theme, overlay, predictive));

    return {
      destroy() {
        loop.destroy();
        view.destroy();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
      },
      setLevel(nextLevel) {
        level = clamp(nextLevel, 0, 2);
        resetState();
      },
      restart() {
        resetState();
      },
      setPaused(paused) {
        loop.pause(paused);
      },
      setPhysicsOverlay(enabled) {
        overlay = enabled;
      },
      setTheme(nextTheme) {
        theme = nextTheme;
      },
    };
  },
};
