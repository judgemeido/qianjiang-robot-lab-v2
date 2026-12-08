import type { GameMeta } from '../../core/game-contract';
import { YUNHE_LEVELS } from './levels';

export const yunhePingpongMeta: GameMeta = {
  id: 'yunhe-pingpong',
  number: '07',
  code: 'QJ-07',
  name: '运河乒神',
  enTitle: 'YUNHE EKF VISION',
  hangzhouAnchor: '杭州拱墅运河“玉琮”亚运国球馆（高速视觉人形机械臂 EKF 轨迹预测与奇异点实验）',
  robotName: 'QJ-07 运河视觉机械臂',
  gameplayGenre: '高速乒乓球对抗与轨迹预测',
  scienceTopic: '高速采样、扩展卡尔曼滤波与机械臂灵活度',
  coreQuestion: '机器人如何从带噪视觉帧预测旋转来球，并利用对手手臂的受限区域得分？',
  controlGroupDesc: '调整视觉采样、轨迹预测和拍面角度，观察击球与落点的变化。',
  controlsHint: '移动鼠标或使用方向键/WASD 控制球拍；点击或按 Space 击球；1/2/3 切换拍面，Q/E 调整，V 显示物理信息。',
  levels: [...YUNHE_LEVELS],
  codexIds: ['highspeed-sampling', 'ekf-prediction', 'jacobian-singularity'],
};
