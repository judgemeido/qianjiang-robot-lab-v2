import type { ExperimentResult, GameHostAPI, GameInstance, GameModule, ThemeMode } from '../../core/game-contract';
import { mountHiDPICanvas } from '../../core/canvas-engine';
import { meta } from './meta';
import { levels } from './levels';
import { createSimulation, type WulinState } from './simulation';
import { renderWulin } from './renderer';

const INSIGHTS = {
  'zmp-stability': {
    principleName: '零力矩点',
    formulaOrRule: 'xZMP = xCOM − (zCOM / g) · ẍCOM',
  },
  'angular-momentum': {
    principleName: '角动量调节',
    formulaOrRule: '摆臂可调节姿态，但不能替代脚下支撑',
  },
  'wbc-thermal': {
    principleName: '全身协调与热约束',
    formulaOrRule: '超过 85°C 后，可用控制力矩逐步下降',
  },
} as const;

export const wulinKungfuGame: GameModule = {
  meta,
  mount(hostEl: HTMLElement, api: GameHostAPI): GameInstance {
    const surface = mountHiDPICanvas(hostEl);
    let theme: ThemeMode = api.getTheme();
    let level = api.getLevel();
    let paused = api.isPaused();
    let overlay = api.isPhysicsOverlay();
    let finished = false;
    let sim: ReturnType<typeof createSimulation>;
    const canvas = surface.canvas;

    const update = (s: WulinState) => {
      api.setTelemetry([
        {
          id: 'stance',
          label: '架势 / 阶段',
          enLabel: 'STANCE / PHASE',
          value: `${s.stance} · ${s.phase}`,
          status: 'active',
        },
        {
          id: 'zmp',
          label: '支撑稳定率',
          enLabel: 'ZMP IN ZONE',
          value: `${Math.round(s.inZoneRatio * 100)}`,
          unit: '%',
          ratio: s.inZoneRatio,
          status: s.inZoneRatio > 0.75 ? 'normal' : 'warn',
        },
        {
          id: 'offset',
          label: 'ZMP 偏移',
          enLabel: 'ZMP OFFSET',
          value: `${s.zmpX - (s.footLeft + s.footRight) / 2 >= 0 ? '+' : ''}${(s.zmpX - (s.footLeft + s.footRight) / 2).toFixed(3)}`,
          unit: ' m',
        },
        {
          id: 'push',
          label: '推力 / 角动量',
          enLabel: 'PUSH / MOMENTUM',
          value: `${Math.round(s.pushN)} N · ${s.Ldot.toFixed(1)} N·m`,
        },
        {
          id: 'temp',
          label: '关节温度',
          enLabel: 'MOTOR TEMP',
          value: s.tempC.toFixed(1),
          unit: ' °C',
          ratio: s.tempC / 110,
          status: s.tempC >= 85 ? 'warn' : 'normal',
        },
        {
          id: 'combo',
          label: '连击 / 进度',
          enLabel: 'COMBO / PROGRESS',
          value: `${s.combo} · ${Math.round(s.progress * 100)}%`,
        },
      ]);
    };

    const finish = (passed: boolean) => {
      if (finished) return;
      finished = true;
      const s = sim.state;
      const lvl = levels[level];
      const stars: 0 | 1 | 2 | 3 = passed ? (s.avgStability >= 90 ? 3 : s.avgStability >= 75 ? 2 : 1) : 0;
      const score = Math.round(s.avgStability * (s.peakTemp > 100 ? 0.8 : 1));
      const insight = INSIGHTS[lvl.codexId as keyof typeof INSIGHTS];
      if (passed) api.unlockCodex(lvl.codexId);
      const result: ExperimentResult = {
        levelIndex: level,
        passed,
        stars,
        score,
        headline: passed ? '训练通过' : '平衡失稳',
        summary: `平均稳定度 ${s.avgStability.toFixed(1)}%，峰值推力 ${Math.round(s.peakPush)} N，最高温度 ${s.peakTemp.toFixed(1)}°C。`,
        metrics: [
          { label: '平均稳定度', value: `${s.avgStability.toFixed(1)}%`, status: s.avgStability >= 75 ? 'normal' : 'warn' },
          { label: '峰值侧推', value: `${Math.round(s.peakPush)} N` },
          { label: '最高关节温度', value: `${s.peakTemp.toFixed(1)}°C`, status: s.peakTemp >= 85 ? 'warn' : 'normal' },
        ],
        insightCard: {
          principleName: insight.principleName,
          hangzhouCase: '杭州西湖断桥旁的水上力学实验台记录了全尺寸人形机器人的平衡表现。',
          whatYouObserved: `平均稳定度 ${s.avgStability.toFixed(1)}%；峰值推力 ${Math.round(s.peakPush)} N；最高温度 ${s.peakTemp.toFixed(1)}°C。`,
          formulaOrRule: insight.formulaOrRule,
          codexId: lvl.codexId,
        },
      };
      api.completeExperiment(result);
      api.pushNotice(passed ? '训练完成' : '机器人失去平衡', passed ? '完成' : '注意');
    };

    const draw = (s: WulinState) => renderWulin(surface.ctx, surface.width, surface.height, s, theme, sim.camera);
    const makeSim = () => {
      finished = false;
      sim = createSimulation(api, level, { render: draw, changed: update, finish });
      sim.toggleOverlay(overlay);
      sim.pause(paused);
    };
    makeSim();
    api.setObjective(levels[level].goal);
    api.setTelemetry([]);

    const keydown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if ([' ', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
      if (key === 'a' || key === 'arrowleft') sim.action('arm_left');
      else if (key === 'd' || key === 'arrowright') sim.action('arm_right');
      else if (key === 'j') sim.action('step_left');
      else if (key === 'l') sim.action('step_right');
      else if (key === ' ') sim.action('taiji_yield');
    };
    let pointerX = 0;
    const pointerDown = (event: PointerEvent) => {
      canvas.setPointerCapture(event.pointerId);
      pointerX = event.clientX;
    };
    const pointerMove = (event: PointerEvent) => {
      if (!canvas.hasPointerCapture(event.pointerId)) return;
      const deltaX = event.clientX - pointerX;
      pointerX = event.clientX;
      if (Math.abs(deltaX) > 2) sim.action(deltaX < 0 ? 'arm_left' : 'arm_right');
    };
    const pointerUp = (event: PointerEvent) => {
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };

    window.addEventListener('keydown', keydown);
    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerUp);
    return {
      destroy() {
        sim.destroy();
        surface.destroy();
        window.removeEventListener('keydown', keydown);
        canvas.removeEventListener('pointerdown', pointerDown);
        canvas.removeEventListener('pointermove', pointerMove);
        canvas.removeEventListener('pointerup', pointerUp);
        canvas.removeEventListener('pointercancel', pointerUp);
      },
      setLevel(value) {
        level = Math.max(0, Math.min(2, Math.trunc(value)));
        sim.setLevel(level);
        finished = false;
        api.setObjective(levels[level].goal);
      },
      restart() {
        sim.reset();
        finished = false;
      },
      setPaused(value) {
        paused = value;
        sim.pause(value);
      },
      setPhysicsOverlay(value) {
        overlay = value;
        sim.toggleOverlay(value);
      },
      setTheme(value) {
        theme = value;
      },
    };
  },
};
