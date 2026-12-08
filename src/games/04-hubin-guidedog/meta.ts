import type { GameMeta } from '../../core/game-contract';

export const hubinGuidedogMeta: GameMeta = {
  id: 'hubin-guidedog', number: '04', code: 'QJ-04', name: '湖滨领航', enTitle: 'HUBIN SENSOR FUSION',
  hangzhouAnchor: '杭州湖滨步行街 · 龙翔桥 · 西湖畔（AI 电子导盲犬多传感器融合与安全导盲中试）',
  robotName: 'QJ-04 湖滨电子导盲犬', gameplayGenre: '街区感知与安全领航',
  scienceTopic: '多传感器融合 · 占据栅格 · 导纳牵引',
  coreQuestion: '摄像头、激光雷达和超声波各有盲区时，怎样安全地带领行人穿过湖滨街区？',
  controlGroupDesc: '按路况切换传感器；关闭柔顺牵引后，急转与急停会增加拉力。',
  controlsHint: 'WASD / 方向键移动；Space 停步；Shift 护行；V 显示传感器与受力信息；R 重新开始。',
  levels: [
    { index: 0, code: '04-01', title: '晴日湖滨盲道与红绿灯', scenario: '晴天湖滨街区，经过两处带信号灯的斑马线。', goal: '看清信号灯，沿盲道安全通过两处斑马线。', scienceFocus: '摄像头识别信号灯与盲道，柔顺牵引跟随行人停走。' },
    { index: 1, code: '04-02', title: '暴雨反光与玻璃橱窗', scenario: '雨水反光干扰摄像头，玻璃隔栏会漏过激光。', goal: '组合激光雷达与超声波，通过雨中玻璃街段。', scienceFocus: '不同传感器互补盲区，栅格地图随测量逐步更新。' },
    { index: 2, code: '04-03', title: '龙翔桥晚高峰混合流', scenario: '雨夜路口有行人、电动车、玻璃隔栏与变化信号灯。', goal: '避让混合人流与电动车，安全抵达西湖站点。', scienceFocus: '融合多源感知，预判移动风险并保持舒适牵引。' },
  ],
  codexIds: ['sensor-fusion', 'occupancy-grid', 'admittance-leash'],
};

export default hubinGuidedogMeta;
