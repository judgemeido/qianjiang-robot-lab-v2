import type { GameId, GameModule } from '../core/game-contract';
import { qiantangParkourGame } from './01-qiantang-parkour';
import { wulinKungfuGame } from './02-wulin-kungfu';
import { huanglongSoccerGame } from './03-huanglong-soccer';
import { hubinGuidedogGame } from './04-hubin-guidedog';
import { qiantangBatteryGame } from './05-qiantang-battery';
import { feilaiClimbGame } from './06-feilai-climb';
import { yunhePingpongGame } from './07-yunhe-pingpong';
import { xianghuGaitGame } from './08-xianghu-gait';

export const GAME_MODULES: GameModule[] = [
  qiantangParkourGame, wulinKungfuGame, huanglongSoccerGame, hubinGuidedogGame,
  qiantangBatteryGame, feilaiClimbGame, yunhePingpongGame, xianghuGaitGame,
];

export function getGameModule(id: GameId): GameModule | undefined {
  return GAME_MODULES.find(({ meta }) => meta.id === id);
}
