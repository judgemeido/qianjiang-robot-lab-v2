import type { GameMeta } from '../../core/game-contract';
export const qiantangParkourMeta: GameMeta = {
 id: 'qiantang-parkour', number: '01', code: 'QJ-01', name: '钱江潮跃', enTitle: 'QIANTANG SLIP TUNER',
 hangzhouAnchor: '钱江新城阳台 × 杭州奥体中心莲花碗', robotName: '潮跃四足机器人', gameplayGenre: '节奏跳跃与落地调校', scienceTopic: '弹性腿部、地面摩擦与姿态恢复',
 coreQuestion: '怎样让四足机器人在落差、湿滑和侧向冲击中稳定前进？', controlGroupDesc: '切换腿部弹性、姿态恢复和关节力矩限制，比较落地冲击与通过表现。', controlsHint: 'Space / W 起跳；S 蓄能踩点；A / D 修正姿态；V 查看受力。',
 levels: [
  { index: 0, code: '01-01', title: '弹性储能初测', scenario: '钱江新城阳台的分级海堤', goal: '跨过落差并保持机身完整', scienceFocus: '腿部弹簧刚度、阻尼与落地冲击' },
  { index: 1, code: '01-02', title: '湿滑潮面摩擦', scenario: '摩擦系数 μ = 0.35 的潮湿石板', goal: '控制侧滑并到达终点', scienceFocus: '摩擦锥与 QDD 关节力矩限制' },
  { index: 2, code: '01-03', title: '一线潮侧冲恢复', scenario: '涌潮与阵风交替的江岸步道', goal: '抵抗侧向冲击并稳定通过', scienceFocus: '姿态反馈与强化学习恢复' },
 ], codexIds: ['slip-spring', 'qdd-actuator', 'rl-recovery'],
};
