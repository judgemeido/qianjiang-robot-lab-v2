import type { GameMeta } from '../../core/game-contract';

export const xianghuGaitMeta: GameMeta = {
  id: 'xianghu-gait', number: '08', code: 'QJ-08', name: '湘湖竞速', enTitle: 'XIANGHU CPG SYNTH',
  hangzhouAnchor: '杭州湘湖跨湖桥十里越野测试场（仿生四足 CPG 中枢模式发生器与 CoT 能效实验室）',
  robotName: '四足步态实验犬', gameplayGenre: '步态合成与地形竞速', scienceTopic: '耦合中枢模式发生器与运输能耗',
  coreQuestion: '怎样配合腿部相位、步频和抬腿高度，让机器人跨越变化地形并节省电量？',
  controlGroupDesc: '比较足端反馈与固定 Bound 步态对稳定性和电量的影响。',
  controlsHint: '按 1–4 切换步态；V 显示相位与能效图；调节频率和抬腿高度。',
  levels: [
    { index: 0, code: '08-01', title: '湖岸试跑', scenario: '柏油直道连接缓坡石板路。', goal: '熟悉步态切换并抵达终点。', scienceFocus: '比较对角小跑与不同步频下的运输能耗。' },
    { index: 1, code: '08-02', title: '湿地与栈道', scenario: '泥沼、石阶与木栈道交替出现。', goal: '避免绊脚并保留足够电量。', scienceFocus: '观察反馈补偿、抬腿高度和支撑相位。' },
    { index: 2, code: '08-03', title: '跨湖耐力赛', scenario: '四类路面连续切换，测试犬同步竞速。', goal: '先于对手抵达终点且电量大于零。', scienceFocus: '平衡速度、步态匹配与运输成本。' },
  ],
  codexIds: ['cpg-oscillator', 'gait-phase-code', 'cot-efficiency'],
};
