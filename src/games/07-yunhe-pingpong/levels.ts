import type { LevelSpec, ScienceInsightCard } from '../../core/game-contract';

export interface PingpongLevel extends LevelSpec {
  target: number;
  speed: number;
  spin: number;
  opponentSpeed: number;
  autoPitchDefault?: boolean;
  serveSpins: readonly ('top' | 'back' | 'side')[];
  opponentArmDof: 0 | 7;
  chestCrossover: boolean;
  codexId: string;
  insightCard: ScienceInsightCard;
  /** Compatibility alias used by the current experiment result screen. */
  insight: ScienceInsightCard;
}

const anchor = '杭州拱墅运河“玉琮”亚运国球馆';

function makeInsightCard(
  principleName: string,
  whatYouObserved: string,
  formulaOrRule: string,
  codexId: string,
): ScienceInsightCard {
  return {
    principleName,
    hangzhouCase: anchor,
    whatYouObserved,
    formulaOrRule,
    codexId,
  };
}

function makeLevel(
  fields: Omit<PingpongLevel, 'insight' | 'insightCard'>,
  insightCard: ScienceInsightCard,
): PingpongLevel {
  return { ...fields, insightCard, insight: insightCard };
}

export const YUNHE_LEVELS: readonly [PingpongLevel, PingpongLevel, PingpongLevel] = [
  makeLevel({
    index: 0,
    code: '07-01',
    title: '采样率与 EKF 收敛',
    scenario: '迎击速度适中、旋转较轻的基础来球。',
    goal: '先得 5 分。',
    scienceFocus: '比较不同视觉采样频率下的观测误差与轨迹预测。',
    target: 5,
    speed: 1,
    spin: 0.22,
    opponentSpeed: 0.8,
    autoPitchDefault: true,
    serveSpins: ['top'],
    opponentArmDof: 0,
    chestCrossover: false,
    codexId: 'highspeed-sampling',
  }, makeInsightCard(
    '高速采样与运动模糊',
    '低帧率观测更稀疏、拖影更长；提高帧率能更快记录球的位置变化。',
    '采样间隔 Δt = 1 / fs',
    'highspeed-sampling',
  )),
  makeLevel({
    index: 1,
    code: '07-02',
    title: '强旋马格努斯拍面补偿',
    scenario: '判断上旋、下旋和侧旋发球，并调整拍面回球。',
    goal: '先得 7 分。',
    scienceFocus: '旋转会改变球的飞行弧线、弹跳方向和回球落点。',
    target: 7,
    speed: 1.12,
    spin: 0.9,
    opponentSpeed: 0.92,
    serveSpins: ['top', 'back', 'side'],
    opponentArmDof: 0,
    chestCrossover: false,
    codexId: 'ekf-prediction',
  }, makeInsightCard(
    '扩展卡尔曼滤波预测',
    '滤波器结合运动模型与带噪观测，持续修正球的位置和速度估计。',
    '先按运动模型预测，再用观测残差修正状态。',
    'ekf-prediction',
  )),
  makeLevel({
    index: 2,
    code: '07-03',
    title: '7-DOF 奇异区战术对决',
    scenario: '快速对手在胸前交叉区域转向受限，寻找合适的回球落点。',
    goal: '先得 7 分。',
    scienceFocus: '比较机械臂不同伸展姿态下的末端速度能力。',
    target: 7,
    speed: 1.2,
    spin: 0.72,
    opponentSpeed: 1.18,
    serveSpins: ['top', 'back', 'side'],
    opponentArmDof: 7,
    chestCrossover: true,
    codexId: 'jacobian-singularity',
  }, makeInsightCard(
    '雅可比矩阵与受限姿态',
    '回球进入胸前交叉区域时，对手手臂的可用运动方向减少，可能错过拦截。',
    'σmin(J) 越接近 0，机械臂越接近运动受限姿态。',
    'jacobian-singularity',
  )),
];
