export interface Obstacle { x: number; width: number; height: number; kind: 'step' | 'gap' | 'wet' | 'gust' }
export interface ParkourLevel { index: number; length: number; friction: number; obstacles: Obstacle[] }

export const PARKOUR_LEVELS: ParkourLevel[] = [
  { index: 0, length: 1680, friction: 0.82, obstacles: [
    { x: 280, width: 58, height: 44, kind: 'step' }, { x: 500, width: 72, height: 72, kind: 'gap' },
    { x: 790, width: 68, height: 60, kind: 'step' }, { x: 1050, width: 90, height: 88, kind: 'gap' }, { x: 1360, width: 70, height: 54, kind: 'step' },
  ] },
  { index: 1, length: 1780, friction: 0.35, obstacles: [
    { x: 250, width: 180, height: 12, kind: 'wet' }, { x: 510, width: 70, height: 58, kind: 'gap' },
    { x: 700, width: 210, height: 12, kind: 'wet' }, { x: 1020, width: 74, height: 62, kind: 'gap' },
    { x: 1190, width: 240, height: 12, kind: 'wet' }, { x: 1510, width: 76, height: 66, kind: 'gap' },
  ] },
  { index: 2, length: 1900, friction: 0.72, obstacles: [
    { x: 300, width: 68, height: 50, kind: 'gust' }, { x: 540, width: 76, height: 64, kind: 'gap' },
    { x: 760, width: 64, height: 48, kind: 'gust' }, { x: 980, width: 82, height: 72, kind: 'gap' },
    { x: 1250, width: 70, height: 58, kind: 'gust' }, { x: 1510, width: 84, height: 74, kind: 'gap' },
  ] },
];
