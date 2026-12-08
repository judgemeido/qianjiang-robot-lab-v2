import type { LevelSpec } from '../../core/game-contract';

export type SupportMode = 'double' | 'left' | 'right';

export interface PushEvent {
  time: number;
  side: -1 | 1;
  peakForceN: number;
  duration: number;
}

export interface StanceBeat {
  kind: string;
  label: string;
  duration: number;
  support: SupportMode;
  recoilImpulse?: number;
  pushes?: PushEvent[];
}

export interface WulinLevel extends LevelSpec {
  targetScore: number;
  duration: number;
  choreography: StanceBeat[];
  codexId: string;
}

export const levels: [WulinLevel, WulinLevel, WulinLevel] = [
  {
    index: 0,
    code: '02-01',
    title: '单足立桩 ZMP 实验',
    scenario: '断桥水上力学台完成左右金鸡独立。',
    goal: '让 ZMP 留在支撑脚范围内，必要时垫步。',
    scienceFocus: '双脚支撑域较宽；单脚时缩至单足宽度。',
    targetScore: 70,
    duration: 16,
    codexId: 'zmp-stability',
    choreography: [
      { kind: 'horse', label: '起势扎马', duration: 3, support: 'double' },
      { kind: 'crane', label: '左金鸡独立', duration: 4, support: 'left' },
      { kind: 'recover', label: '回桩稳定', duration: 2, support: 'double' },
      { kind: 'crane', label: '右金鸡独立', duration: 4, support: 'right' },
      { kind: 'finish', label: '收势定桩', duration: 3, support: 'double' },
    ],
  },
  {
    index: 1,
    code: '02-02',
    title: '侧推抗扰与摆臂救险',
    scenario: '气动冲击锤从两侧施加可读数推力。',
    goal: '用摆臂抵抗冲击并保持站立。',
    scienceFocus: '手臂角动量能调整姿态，但不能替代脚下支撑。',
    targetScore: 72,
    duration: 16,
    codexId: 'angular-momentum',
    choreography: [
      { kind: 'horse', label: '起势扎马', duration: 3, support: 'double' },
      { kind: 'kick', label: '侧踹发力', duration: 4, support: 'left', recoilImpulse: 14 },
      {
        kind: 'impact',
        label: '抗冲击测试',
        duration: 5,
        support: 'double',
        pushes: [
          { time: 1, side: -1, peakForceN: 95, duration: 0.22 },
          { time: 3, side: 1, peakForceN: 115, duration: 0.24 },
        ],
      },
      { kind: 'yield', label: '太极卸力收势', duration: 4, support: 'double' },
    ],
  },
  {
    index: 2,
    code: '02-03',
    title: '连招表演与电机热包络',
    scenario: '连续动作与双侧冲击会累积膝立电机热量。',
    goal: '完成连招并控制峰值温度在 85°C 附近。',
    scienceFocus: '高力矩增加 I²R 发热；超过 85°C 后可用力矩受限。',
    targetScore: 76,
    duration: 19,
    codexId: 'wbc-thermal',
    choreography: [
      { kind: 'horse', label: '起势扎马', duration: 3, support: 'double' },
      { kind: 'crane', label: '金鸡独立', duration: 3, support: 'left' },
      { kind: 'kick', label: '侧踹发力', duration: 4, support: 'right', recoilImpulse: 18 },
      {
        kind: 'impact',
        label: '抗冲击测试',
        duration: 5,
        support: 'double',
        pushes: [
          { time: 1, side: -1, peakForceN: 110, duration: 0.2 },
          { time: 3, side: 1, peakForceN: 125, duration: 0.22 },
        ],
      },
      { kind: 'yield', label: '太极卸力收势', duration: 4, support: 'double' },
    ],
  },
];
