import type { GameMeta } from '../../core/game-contract';

export const qiantangBatteryMeta: GameMeta = {
  id: 'qiantang-battery', number: '05', code: 'QJ-05', name: '钱塘电驱', enTitle: 'QIANTANG IK COMPLIANCE',
  hangzhouAnchor: '杭州钱塘区 800V 新能源电池防爆智造线 × 强脑级精密力控拆装台',
  robotName: '钱塘精密拆装臂', gameplayGenre: '精密拆装与力控实验', scienceTopic: '逆运动学、柔顺装配与预测遥操作',
  coreQuestion: '机械臂如何在避开母线的同时，柔和地拔出并装入电芯？',
  controlGroupDesc: '比较导纳柔顺控制与延迟预测显示对拆装的影响。',
  controlsHint: '鼠标或 WASD 移动目标；Q/R 转腕，E 翻肘，空格夹取；V 查看力学数据。',
  levels: [
    { index: 0, code: '05-01', title: '轴孔柔顺拔插实验', scenario: '电芯拆装台 · 三组不同角度的电芯槽', goal: '将 3 个热电芯放入淬火槽，再装入 3 个新电芯。', scienceFocus: '轴孔对准与导纳柔顺力控' },
    { index: 1, code: '05-02', title: '800V 母线翻肘双解', scenario: '高压母线区 · 受限机械臂工作空间', goal: '完成电芯更换，并切换肘部姿态避开母线。', scienceFocus: '双解逆运动学与路径避障' },
    { index: 2, code: '05-03', title: '200ms 隔室遥操作淬火', scenario: '远程隔爆舱 · 多电芯热失控告警', goal: '优先淬火最热电芯，在温度失控前完成转移。', scienceFocus: '预测遥操作与延迟补偿' },
  ],
  codexIds: ['compliance-assembly', 'ik-dual-solution', 'predictive-teleop'],
};
