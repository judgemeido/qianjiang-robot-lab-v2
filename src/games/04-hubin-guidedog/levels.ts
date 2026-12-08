import type { LevelSpec, ScienceInsightCard } from '../../core/game-contract';

export interface HubinLevel extends LevelSpec {
  length: number; rain: boolean; glass: boolean; traffic: boolean; moving: boolean;
  battery: number; crosswalks: number; codexId: string; insightCard: ScienceInsightCard;
}

const anchor = '杭州湖滨步行街 · 龙翔桥 · 西湖畔';
export const HUBIN_LEVELS: readonly [HubinLevel, HubinLevel, HubinLevel] = [
  { index: 0, code: '04-01', title: '晴日湖滨盲道与红绿灯', scenario: '晴天街区，两处信号灯斑马线与连续盲道。', goal: '识别红绿灯并安全通过两处斑马线，抵达西湖站点。', scienceFocus: 'RGB 读取信号灯和盲道；导纳牵引让行人平稳跟随。', length: 1040, rain: false, glass: false, traffic: true, moving: false, battery: 100, crosswalks: 2, codexId: 'sensor-fusion', insightCard: { principleName: '多传感器融合', hangzhouCase: anchor, whatYouObserved: '摄像头识别信号灯与盲道，并在停步时观察牵引力变化。', formulaOrRule: '结合多种有误差的测量，得到更稳健的环境判断。', codexId: 'sensor-fusion' } },
  { index: 1, code: '04-02', title: '暴雨反光与玻璃橱窗', scenario: '雨幕与路面反光遮蔽摄像头，玻璃隔栏不反射激光。', goal: '用激光雷达与近距超声波确认通道，安全抵达湖畔。', scienceFocus: '占据栅格汇总激光回波，超声波补足透明障碍盲区。', length: 1120, rain: true, glass: true, traffic: true, moving: false, battery: 115, crosswalks: 2, codexId: 'occupancy-grid', insightCard: { principleName: '占据栅格地图', hangzhouCase: anchor, whatYouObserved: '观察激光回波如何更新地图，并用超声波发现玻璃隔栏。', formulaOrRule: '每次测量都会修正网格被障碍占据的概率。', codexId: 'occupancy-grid' } },
  { index: 2, code: '04-03', title: '龙翔桥晚高峰混合流', scenario: '雨夜高峰，行人、电动车、玻璃隔栏与信号灯同时出现。', goal: '避让移动交通并通过路口，舒适、安全地到达西湖站点。', scienceFocus: '融合感知并预判移动风险，以柔顺牵引平稳引导。', length: 1250, rain: true, glass: true, traffic: true, moving: true, battery: 145, crosswalks: 3, codexId: 'admittance-leash', insightCard: { principleName: '导盲牵引与导纳控制', hangzhouCase: anchor, whatYouObserved: '观察导盲犬转向、行人跟随和牵引力峰值的关系。', formulaOrRule: 'M ẍ + B ẋ + Kx = Fhuman；柔顺跟随可减小突发拉力。', codexId: 'admittance-leash' } },
];
