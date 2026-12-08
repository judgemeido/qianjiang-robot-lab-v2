import type { LevelSpec, ScienceInsightCard } from '../../core/game-contract';

export interface HuanglongLevelConfig extends LevelSpec {
  pitchWidth: number;
  pitchHeight: number;
  squad: { allies: number; opponents: number };
  opponentFormation: string;
  opponentAI: { pressure: number; speed: number; shotSpin: number; keeperSpeed: number };
  targetGoals: number;
  matchTimeLimit: number;
  defaults: {
    leadPredict: number;
    apfRepulsion: number;
    fsmCoop: boolean;
    magnusComp: boolean;
  };
  codexId: string;
  insightCard: ScienceInsightCard;
}

const pitchWidth = 960;
const pitchHeight = 560;

export const HUANGLONG_LEVELS: readonly [HuanglongLevelConfig, HuanglongLevelConfig, HuanglongLevelConfig] = [
  {
    index: 0, code: '03-01', title: '角色协商破铁桶',
    scenario: '2 对 2，小队面对密集防守。',
    goal: '先攻入 2 球。',
    scienceFocus: '启用 FSM 角色分工，让 STRIKER 主攻、SUPPORTER 接应、KEEPER 留守；关闭后观察蜂群式扎堆。',
    pitchWidth, pitchHeight, squad: { allies: 2, opponents: 2 },
    opponentFormation: '紧凑防线',
    opponentAI: { pressure: 0.45, speed: 0.72, shotSpin: 0.15, keeperSpeed: 0.7 },
    targetGoals: 2, matchTimeLimit: 90,
    defaults: { leadPredict: 0.8, apfRepulsion: 0.9, fsmCoop: true, magnusComp: true },
    codexId: 'fsm-roles',
    insightCard: {
      principleName: '有限状态机与角色分工',
      hangzhouCase: '杭州黄龙体育中心 × 浙江大学 RoboCup 多机协同足球实验室',
      whatYouObserved: '观察主攻、接应和守门位置如何随球权变化；关闭分工时，队员更容易同时追球。',
      formulaOrRule: '根据球权与位置切换角色：STRIKER 主攻，SUPPORTER 接应，KEEPER 守门。',
      codexId: 'fsm-roles',
    },
  },
  {
    index: 1, code: '03-02', title: '势场穿插与直塞',
    scenario: '3 对 3，中场由紧密站位的防守队员封堵。',
    goal: '先攻入 3 球。',
    scienceFocus: '用人工势场 APF 避开密集防守，并根据队友移动预测直塞落点。',
    pitchWidth, pitchHeight, squad: { allies: 3, opponents: 3 },
    opponentFormation: '紧密中场封锁',
    opponentAI: { pressure: 0.82, speed: 0.78, shotSpin: 0.2, keeperSpeed: 0.82 },
    targetGoals: 3, matchTimeLimit: 105,
    defaults: { leadPredict: 1.15, apfRepulsion: 1.45, fsmCoop: true, magnusComp: true },
    codexId: 'apf-steering',
    insightCard: {
      principleName: '人工势场避障与路径预测',
      hangzhouCase: '杭州黄龙体育中心 × 浙江大学 RoboCup 多机协同足球实验室',
      whatYouObserved: '观察队员如何绕开中场防守，并把直塞送到接球队员预计到达的位置。',
      formulaOrRule: '目标吸引队员前进，障碍排斥队员远离；传球落点随提前预测量调整。',
      codexId: 'apf-steering',
    },
  },
  {
    index: 2, code: '03-03', title: '香蕉球与守门拦截',
    scenario: '3 对 3，对手积极踢出弧线球，快速门将尝试拦截。',
    goal: '先攻入 3 球，或在时间结束时领先。',
    scienceFocus: '比较高旋转射门的弧线与门将启用马格努斯补偿后的拦截位置。',
    pitchWidth, pitchHeight, squad: { allies: 3, opponents: 3 },
    opponentFormation: '前压射手与高速门将',
    opponentAI: { pressure: 0.9, speed: 0.92, shotSpin: 0.95, keeperSpeed: 1.15 },
    targetGoals: 3, matchTimeLimit: 120,
    defaults: { leadPredict: 1.05, apfRepulsion: 1.1, fsmCoop: true, magnusComp: true },
    codexId: 'magnus-intercept',
    insightCard: {
      principleName: '马格努斯效应与来球拦截',
      hangzhouCase: '杭州黄龙体育中心 × 浙江大学 RoboCup 多机协同足球实验室',
      whatYouObserved: '比较不同旋转下足球的弧线，并观察门将是否提前补偿偏移来球。',
      formulaOrRule: '旋转会使运动中的球产生侧向偏移；拦截时需把球路弯曲纳入判断。',
      codexId: 'magnus-intercept',
    },
  },
];
