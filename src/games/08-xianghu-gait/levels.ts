import type { LevelSpec, ScienceInsightCard } from '../../core/game-contract';

export type TerrainKind = 'asphalt' | 'cobble' | 'mud' | 'boardwalk';
export interface TerrainStrip { kind: TerrainKind; length: number; grade: number; label: string }
export interface XianghuLevel extends LevelSpec {
  distance: number; battery: number; rivalSpeed: number; parTime: number; parCoT: number;
  strips: readonly TerrainStrip[]; codexId: string; insightCard: ScienceInsightCard;
}
const card = (principleName: string, whatYouObserved: string, formulaOrRule: string, codexId: string): ScienceInsightCard => ({
  principleName, hangzhouCase: '杭州湘湖跨湖桥越野测试场：仿生四足步态与能效实验。',
  whatYouObserved, formulaOrRule, codexId,
});
export const XIANGHU_LEVELS: readonly [XianghuLevel, XianghuLevel, XianghuLevel] = [
  { index: 0, code: '08-01', title: '湖岸试跑', scenario: '柏油直道与缓坡石板路。', goal: '抵达终点并熟悉步态切换。', scienceFocus: '步态相位与运输能耗。', distance: 520, battery: 100, rivalSpeed: 2.45, parTime: 115, parCoT: .48,
    strips: [{ kind: 'asphalt', length: 190, grade: 0, label: '柏油' }, { kind: 'cobble', length: 140, grade: .24, label: '石板坡' }, { kind: 'asphalt', length: 190, grade: 0, label: '柏油' }], codexId: 'gait-phase-code',
    insightCard: card('步态相位编码', '切换步态后，四足落地顺序和身体起伏随相位差改变。', 'θᵢ = (ωt + Δφᵢ) mod 2π', 'gait-phase-code') },
  { index: 1, code: '08-02', title: '湿地与栈道', scenario: '泥沼、石阶与木栈道交替出现。', goal: '稳住步频，减少绊脚并留存电量。', scienceFocus: '足端反馈与抬腿高度。', distance: 680, battery: 112, rivalSpeed: 2.75, parTime: 155, parCoT: .52,
    strips: [{ kind: 'cobble', length: 130, grade: .2, label: '石阶' }, { kind: 'mud', length: 190, grade: -.08, label: '泥沼' }, { kind: 'boardwalk', length: 160, grade: .15, label: '栈道' }, { kind: 'asphalt', length: 200, grade: 0, label: '柏油' }], codexId: 'cpg-oscillator',
    insightCard: card('中枢模式发生器', '足端反馈在突起地形上帮助抬腿，减轻速度损失与冲击。', 'θ̇ᵢ = ω + K Σ sin(θⱼ − θᵢ − φᵢⱼ)', 'cpg-oscillator') },
  { index: 2, code: '08-03', title: '跨湖耐力赛', scenario: '四类路面连续变化，对手同步竞速。', goal: '先到终点，并让机器人保留电量。', scienceFocus: '配速与运输成本的权衡。', distance: 900, battery: 145, rivalSpeed: 3.0, parTime: 195, parCoT: .5,
    strips: [{ kind: 'asphalt', length: 210, grade: 0, label: '柏油' }, { kind: 'cobble', length: 180, grade: .27, label: '石板坡' }, { kind: 'mud', length: 190, grade: -.1, label: '泥沼' }, { kind: 'boardwalk', length: 150, grade: .18, label: '栈道' }, { kind: 'asphalt', length: 170, grade: 0, label: '终点直道' }], codexId: 'cot-efficiency',
    insightCard: card('运输成本与步态效率', '较快步速未必更省电；地形匹配的步态可降低单位距离消耗。', 'CoT = (Pmech + Pelec) / (m g v)', 'cot-efficiency') },
];
