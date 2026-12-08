import type { GameMeta } from '../../core/game-contract';

export const feilaiClimbMeta: GameMeta = {
  id: 'feilai-climb', number: '06', code: 'QJ-06', name: '飞来攀岩', enTitle: 'FEILAI STATICS CLIMB',
  hangzhouAnchor: '灵隐飞来峰 · 宝石山绝壁（云深处特种仿生攀爬四足狗静力学测试）',
  robotName: 'FL-06 微刺足攀爬四足机器人', gameplayGenre: '四肢换点攀爬与静力学规划',
  scienceTopic: '支撑多边形 · 库仑摩擦 · 逆运动学工作空间',
  coreQuestion: '抬起一只脚之前，怎样让质心和剩余支撑点保持安全？',
  controlGroupDesc: '切换预览与自动移重，比较三点支撑、摩擦和预紧力对攀爬的影响。',
  controlsHint: '1–4 选脚；WASD / 方向键移动质心；拖动质心手柄；点击可达岩点换脚；V 切换物理图层。',
  levels: [
    { index: 0, code: '06-01', title: '支撑三角形初探', scenario: '干燥岩壁与宽阔岩点。', goal: '安全换脚到达顶端锚线。', scienceFocus: '抬脚前将质心移入另外三只脚构成的三角形。' },
    { index: 1, code: '06-02', title: '湿苔摩擦锥抉择', scenario: '干岩与湿苔混合岩点。', goal: '管理切向力与预紧力，安全登顶。', scienceFocus: '避免切向力超过摩擦锥边界。' },
    { index: 2, code: '06-03', title: '飞来绝壁落石与碎岩', scenario: '狭窄换点、风化碎岩与落石。', goal: '避开落石并在碎岩破裂前登顶。', scienceFocus: '留意承载比例、停留时间和落石预警。' },
  ],
  codexIds: ['support-polygon', 'coulomb-friction', 'ik-workspace'],
};
