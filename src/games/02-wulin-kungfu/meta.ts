import type { GameMeta } from '../../core/game-contract';
import { levels } from './levels';

export const meta: GameMeta = {
  id: 'wulin-kungfu',
  number: '02',
  code: 'QJ-02',
  name: '西湖武韵',
  enTitle: 'WEST LAKE WBC BALANCE',
  hangzhouAnchor: '西湖断桥水上力学台 × 全尺寸人形机器人全身协调与双足动态平衡实验',
  robotName: '全尺寸人形机器人',
  gameplayGenre: '平衡与武术动作编排实验',
  scienceTopic: 'ZMP 零力矩点、角动量调节与全身协调热约束',
  coreQuestion: '单脚站立或受到侧推时，怎样让零力矩点留在支撑脚范围内？',
  controlGroupDesc: '对比关闭手臂摆动或全身稳定控制时，观察机器人抵抗扰动的变化。',
  controlsHint: 'A/D 摆臂，J/L 垫步，空格 太极卸力；也可水平拖动画面摆臂。',
  levels,
  codexIds: ['zmp-stability', 'angular-momentum', 'wbc-thermal'],
};
