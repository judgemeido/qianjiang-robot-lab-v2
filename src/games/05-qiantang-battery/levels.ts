import type { ExperimentResult, ScienceInsightCard } from '../../core/game-contract';
import { qiantangBatteryMeta } from './meta';

export interface BatteryBaySpec {
  x: number;
  y: number;
  slotAngle: number;
  heat: number;
}

export interface BusbarSpec {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BatteryLevel {
  bays: BatteryBaySpec[];
  busbars: BusbarSpec[];
  delay: number;
  required: number;
  title: string;
}

export const BASE = { x: 0.22, y: 0.56 } as const;
export const L1 = 0.34;
export const L2 = 0.32;
export const QUENCH = { x: 0.76, y: 0.74 } as const;
export const FRESH_TRAY = { x: 0.30, y: 0.82 } as const;

const bayPositions = [
  { x: 0.62, y: 0.30, slotAngle: -0.24 },
  { x: 0.73, y: 0.32, slotAngle: 0.18 },
  { x: 0.82, y: 0.40, slotAngle: -0.14 },
];

export const batteryLevels: BatteryLevel[] = [
  {
    title: '轴孔柔顺拆装实验',
    bays: bayPositions.map((bay, index) => ({ ...bay, heat: [68, 82, 74][index] })),
    busbars: [],
    delay: 0,
    required: 3,
  },
  {
    title: '800V 母线双解避障',
    bays: bayPositions.map((bay, index) => ({ ...bay, heat: [76, 88, 80][index] })),
    busbars: [
      { x: 0.43, y: 0.36, w: 0.17, h: 0.025 },
      { x: 0.48, y: 0.62, w: 0.17, h: 0.025 },
    ],
    delay: 0,
    required: 3,
  },
  {
    title: '200ms 隔舱遥操作演练',
    bays: bayPositions.map((bay, index) => ({ ...bay, heat: [98, 90, 84][index] })),
    busbars: [
      { x: 0.43, y: 0.36, w: 0.17, h: 0.025 },
      { x: 0.48, y: 0.62, w: 0.17, h: 0.025 },
    ],
    delay: 0.2,
    required: 3,
  },
];

export function makeInsight(level: number, peakForce: number): ScienceInsightCard {
  const titles = ['柔顺装配', '双解逆运动学', '预测式遥操作'];
  const rules = [
    'F = K(xref − x) + B(vref − v)',
    '同一末端位置可对应两种肘部构型',
    '预测 x(t + Δt) 补偿 200ms 通信延迟',
  ];
  return {
    principleName: titles[level],
    hangzhouCase: qiantangBatteryMeta.hangzhouAnchor,
    whatYouObserved: `峰值接触力 ${Math.round(peakForce)} N；观察刚性定位与柔顺对准的差异。`,
    formulaOrRule: rules[level],
    codexId: qiantangBatteryMeta.codexIds[level],
  };
}

export function resultFor(
  level: number,
  passed: boolean,
  score: number,
  peakForce: number,
  arcs: number,
  flips: number,
  elapsed: number,
): ExperimentResult {
  const stars = (passed ? (arcs === 0 && peakForce < 70 ? 3 : arcs < 2 ? 2 : 1) : 0) as 0 | 1 | 2 | 3;
  return {
    levelIndex: level,
    passed,
    stars,
    score,
    headline: passed ? '拆装任务完成' : '任务中断',
    summary: `峰值接触力 ${Math.round(peakForce)} N，用时 ${elapsed.toFixed(1)} 秒。`,
    metrics: [
      { label: '峰值接触力', value: `${Math.round(peakForce)} N` },
      { label: '母线电弧', value: String(arcs) },
      { label: '肘部切换', value: String(flips) },
      { label: '用时', value: `${elapsed.toFixed(1)} s` },
    ],
    insightCard: makeInsight(level, peakForce),
  };
}
