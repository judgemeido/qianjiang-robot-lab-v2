import type { GameMeta } from '../../core/game-contract';

export const HUANGLONG_SOCCER_META: GameMeta = {
  id: 'huanglong-soccer', number: '03', code: 'QJ-03', name: '黄龙球王',
  enTitle: 'HUANGLONG SWARM ROBOCUP',
  hangzhouAnchor: '杭州黄龙体育中心 × 浙江大学 RoboCup 多机协同足球实验室',
  robotName: 'QL-03 黄龙协同四足足球机器人',
  gameplayGenre: '多机协同策略 × 实时势场执教 × 弧线射门对抗',
  scienceTopic: 'FSM 角色分配 · 人工势场 APF · 马格努斯效应',
  coreQuestion: '队员怎样分工、避开拥挤并预判旋转来球，才能创造稳定的射门机会？',
  controlGroupDesc: '关闭协同与旋转补偿后观察队员各自追球；再启用设置，比较跑位、传球和拦截的变化。',
  controlsHint: 'WASD / 方向键操控；T 切换自动驾驶。鼠标瞄准，按住鼠标左键或 Space 蓄力、松开发射；Q/E 调整旋转，F 呼叫直塞，V 显示球路。可调传球提前量与避让力度，并开关队员分工和守门补偿。',
  levels: [
    { index: 0, code: '03-01', title: '角色协商破铁桶', scenario: '2 对 2，小队面对密集防守。', goal: '先进 2 球。', scienceFocus: '启用角色分工，让 STRIKER 主攻、SUPPORTER 接应、KEEPER 留守；关闭后观察队员扎堆追球。' },
    { index: 1, code: '03-02', title: '势场穿插与直塞', scenario: '3 对 3，中场由紧密站位的防守队员封堵。', goal: '先进 3 球。', scienceFocus: '人工势场让队员避开障碍，结合提前量把球送进传球空当。' },
    { index: 2, code: '03-03', title: '香蕉球与守门拦截', scenario: '3 对 3，高旋转来球与快速门将展开对抗。', goal: '先进 3 球，或在时间结束时领先。', scienceFocus: '利用马格努斯效应踢出弧线球，并观察门将对旋转来球的拦截补偿。' },
  ],
  codexIds: ['fsm-roles', 'apf-steering', 'magnus-intercept'],
};

export const huanglongSoccerMeta = HUANGLONG_SOCCER_META;
