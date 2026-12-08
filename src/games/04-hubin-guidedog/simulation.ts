import { clamp } from '../../core/canvas-engine';
import { HUBIN_LEVELS } from './levels';

export interface Vec { x: number; y: number }
export interface Obstacle extends Vec {
  id: string;
  kind: 'bollard' | 'glass' | 'person' | 'ebike' | 'store';
  radius: number;
  vx: number;
  vy: number;
  known: boolean;
}
export interface Crosswalk extends Vec { width: number; signal: 'RED' | 'GREEN'; phase: number; passed: boolean }
export interface GhostHint { x: number; y: number; kind: Obstacle['kind']; reason: 'glass' | 'rain' | 'blind'; timer: number }
export interface HubinState {
  level: number; dog: Vec; citizen: Vec; heading: number; citizenVelocity: Vec; obstacles: Obstacle[]; crosswalks: Crosswalk[];
  grid: Float32Array; gridCols: number; gridRows: number; lidarRays: Vec[][]; sonarDetectedIds: Set<string>;
  battery: number; comfort: number; force: number; peakForce: number; distance: number; hazardsAvoided: number;
  avoidedIds: Set<string>; time: number; event: string; eventTime: number; flash: number; lastGhost: GhostHint | null;
  done: boolean; passed: boolean; sit: boolean; block: boolean; blockTime: number; compliance: number;
}

const layout: Record<number, { x: number; y: number; kind: Obstacle['kind']; radius: number; vx?: number; vy?: number }[]> = {
  0: [{x:170,y:315,kind:'bollard',radius:16},{x:430,y:210,kind:'person',radius:17},{x:650,y:390,kind:'bollard',radius:15},{x:850,y:320,kind:'person',radius:17}],
  1: [{x:190,y:285,kind:'glass',radius:24},{x:385,y:400,kind:'bollard',radius:15},{x:640,y:265,kind:'glass',radius:25},{x:860,y:385,kind:'bollard',radius:15}],
  2: [{x:180,y:295,kind:'glass',radius:23},{x:355,y:205,kind:'person',radius:17,vx:0,vy:33},{x:500,y:390,kind:'ebike',radius:20,vx:-78,vy:0},{x:680,y:260,kind:'glass',radius:23},{x:865,y:400,kind:'ebike',radius:20,vx:-70,vy:-4},{x:1030,y:220,kind:'person',radius:18,vx:0,vy:38}],
};

export function createHubinSimulation(level: number): HubinState {
  const config = HUBIN_LEVELS[level] ?? HUBIN_LEVELS[0];
  const crosswalks: Crosswalk[] = Array.from({ length: config.crosswalks }, (_, i) => ({
    x: 255 + i * (config.length - 480) / Math.max(1, config.crosswalks - 1), y: 0,
    width: 78, signal: i === 0 ? 'GREEN' : 'RED', phase: i * 1.7, passed: false,
  }));
  const obstacles = (layout[level] ?? layout[0]).map((obstacle, index) => ({
    ...obstacle, id: `obstacle-${index}`, vx: obstacle.vx ?? 0, vy: obstacle.vy ?? 0, known: false,
  }));
  const gridCols = 38;
  const gridRows = 24;
  return {
    level, dog: { x: 42, y: 300 }, citizen: { x: 12, y: 300 }, heading: 0,
    citizenVelocity: { x: 0, y: 0 }, obstacles, crosswalks, gridCols, gridRows,
    grid: new Float32Array(gridCols * gridRows), lidarRays: [], sonarDetectedIds: new Set(),
    battery: config.battery, comfort: 100, force: 0, peakForce: 0, distance: 0, hazardsAvoided: 0,
    avoidedIds: new Set(), time: 0, event: '', eventTime: 0, flash: 0, lastGhost: null,
    done: false, passed: false, sit: false, block: false, blockTime: 0, compliance: 0.72,
  };
}

export interface Sensors { rgb: boolean; lidar: boolean; sonar: boolean; admittance: boolean }
export interface StepInput { up: boolean; down: boolean; left: boolean; right: boolean; sit: boolean; block: boolean }

const GRID_MIN = -3.5;
const GRID_MAX = 3.5;
const logistic = (odds: number) => 1 / (1 + Math.exp(-odds));

function updateGrid(s: HubinState, sensors: Sensors, cfg: typeof HUBIN_LEVELS[number]): void {
  s.lidarRays = [];
  if (!sensors.lidar) return;
  const cellWidth = cfg.length / s.gridCols;
  const cellHeight = 275 / s.gridRows;
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 36) {
    const ray: Vec[] = [];
    const direction = angle + s.heading;
    for (let distance = 0; distance <= 190; distance += Math.min(cellWidth, cellHeight) * 0.55) {
      const x = s.dog.x + Math.cos(direction) * distance;
      const y = s.dog.y + Math.sin(direction) * distance;
      if (x < 0 || x >= cfg.length || y < 170 || y > 445) break;
      ray.push({ x, y });
      const gx = Math.floor(x / cellWidth);
      const gy = Math.floor((y - 170) / cellHeight);
      const index = gy * s.gridCols + gx;
      const obstacle = s.obstacles.find((item) => item.kind !== 'glass' && Math.hypot(x - item.x, y - item.y) <= item.radius);
      if (obstacle) {
        s.grid[index] = clamp(s.grid[index] + 0.85, GRID_MIN, GRID_MAX);
        break;
      }
      s.grid[index] = clamp(s.grid[index] - 0.16, GRID_MIN, GRID_MAX);
    }
    if (ray.length) s.lidarRays.push(ray);
  }
  for (const obstacle of s.obstacles) {
    if (obstacle.kind === 'glass') continue;
    if (Math.hypot(obstacle.x - s.dog.x, obstacle.y - s.dog.y) < 190) obstacle.known = true;
  }
}

export function stepHubin(s: HubinState, sensors: Sensors, input: StepInput, dt: number): void {
  if (s.done) return;
  const cfg = HUBIN_LEVELS[s.level] ?? HUBIN_LEVELS[0];
  s.time += dt;
  s.eventTime = Math.max(0, s.eventTime - dt);
  s.flash = Math.max(0, s.flash - dt);
  if (s.lastGhost) {
    s.lastGhost.timer = Math.max(0, s.lastGhost.timer - dt);
    if (!s.lastGhost.timer) s.lastGhost = null;
  }
  if (!s.eventTime) s.event = '';
  s.blockTime = Math.max(0, s.blockTime - dt);

  for (const crosswalk of s.crosswalks) {
    crosswalk.phase += dt;
    crosswalk.signal = Math.sin(crosswalk.phase * 0.65) > -0.08 ? 'GREEN' : 'RED';
  }
  const rain = cfg.rain && s.dog.x > 90 && s.dog.x < cfg.length - 80;
  for (const obstacle of s.obstacles) {
    obstacle.x += obstacle.vx * dt;
    obstacle.y += obstacle.vy * dt;
    if (obstacle.y < 180 || obstacle.y > 420) obstacle.vy *= -1;
    if (obstacle.x < 230 || obstacle.x > cfg.length - 160) obstacle.vx *= -1;
    obstacle.known = false;
  }

  const moveX = Number(input.right) - Number(input.left);
  const moveY = Number(input.down) - Number(input.up);
  const magnitude = Math.hypot(moveX, moveY);
  const moving = magnitude > 0 && !input.sit;
  const direction = moving ? { x: moveX / magnitude, y: moveY / magnitude } : { x: 0, y: 0 };
  if (moving) {
    const targetHeading = Math.atan2(direction.y, direction.x);
    const difference = Math.atan2(Math.sin(targetHeading - s.heading), Math.cos(targetHeading - s.heading));
    s.heading += difference * Math.min(1, dt * (sensors.admittance ? 5.5 : 13));
  }
  const speed = 150;
  const oldX = s.dog.x;
  const oldY = s.dog.y;
  const dx = direction.x * speed * dt;
  const dy = direction.y * speed * dt;
  const nx = clamp(oldX + dx, 28, cfg.length - 28);
  const ny = clamp(oldY + dy, 178, 432);
  // Perception uses the dog's current (pre-movement) pose, before collision is resolved.
  s.sonarDetectedIds.clear();
  for (const obstacle of s.obstacles) {
    const angle = Math.atan2(obstacle.y - oldY, obstacle.x - oldX) - s.heading;
    const distance = Math.hypot(obstacle.x - oldX, obstacle.y - oldY);
    if (sensors.sonar && distance < 125 && Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < 0.58) {
      obstacle.known = true;
      s.sonarDetectedIds.add(obstacle.id);
    }
    if (sensors.rgb && !rain && obstacle.kind !== 'glass' && distance < 210 && Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < 0.75) obstacle.known = true;
  }
  updateGrid(s, sensors, cfg);
  const desiredX = nx - Math.cos(s.heading) * 34;
  const desiredY = ny - Math.sin(s.heading) * 34;
  const spring = sensors.admittance ? 4.2 * s.compliance : 16;
  const damping = sensors.admittance ? 3.8 : 1.2;
  s.citizenVelocity.x += (desiredX - s.citizen.x) * spring * dt - s.citizenVelocity.x * damping * dt;
  s.citizenVelocity.y += (desiredY - s.citizen.y) * spring * dt - s.citizenVelocity.y * damping * dt;
  s.citizen.x += s.citizenVelocity.x * dt;
  s.citizen.y += s.citizenVelocity.y * dt;
  s.force = Math.hypot(desiredX - s.citizen.x, desiredY - s.citizen.y) * (sensors.admittance ? 0.34 : 1.55)
    + Math.hypot(dx, dy) * (sensors.admittance ? 1 : 4.5);
  s.peakForce = Math.max(s.peakForce, s.force);
  if (s.force > 25) {
    s.comfort = Math.max(0, s.comfort - dt * (s.force - 24) * 0.28);
    s.event = '牵引力偏大，转弯时请放慢';
    s.eventTime = 0.8;
  }

  const activeLight = s.crosswalks.find((crosswalk) => !crosswalk.passed && nx >= crosswalk.x - 9 && nx <= crosswalk.x + crosswalk.width);
  let nextX = nx;
  let nextY = ny;
  if (activeLight?.signal === 'RED' && nx > activeLight.x + 10) {
    s.comfort = Math.max(0, s.comfort - 10);
    s.event = '红灯，请停下等待';
    s.eventTime = 1.2;
    s.flash = 0.3;
    nextX = oldX;
    nextY = oldY;
  }

  if (input.block) {
    const bike = s.obstacles.find((obstacle) => obstacle.kind === 'ebike'
      && Math.hypot(obstacle.x - nextX, obstacle.y - nextY) < 100);
    if (bike) {
      const alreadyAvoided = s.avoidedIds.has(bike.id);
      bike.vx *= -0.25;
      bike.vy *= -0.25;
      bike.x += Math.cos(s.heading) * 16;
      bike.y += Math.sin(s.heading) * 16;
      s.blockTime = 0.55;
      s.event = '护行挡住了电动自行车';
      s.eventTime = 0.7;
      if (!alreadyAvoided) {
        s.avoidedIds.add(bike.id);
        s.hazardsAvoided += 1;
        s.comfort = Math.min(100, s.comfort + 2);
      }
    }
  }

  const collision = s.obstacles.find((obstacle) => Math.hypot(nextX - obstacle.x, nextY - obstacle.y) < obstacle.radius + 16);
  if (collision) {
    const perceived = collision.kind === 'glass'
      ? sensors.sonar && s.sonarDetectedIds.has(collision.id)
      : collision.known;
    nextX = oldX;
    nextY = oldY;
    if (perceived) {
      if (!s.avoidedIds.has(collision.id)) {
        s.avoidedIds.add(collision.id);
        s.hazardsAvoided += 1;
      }
      s.event = collision.kind === 'glass' ? '超声波发现玻璃隔栏，已绕开' : '传感器发现障碍，已停下';
      s.eventTime = 0.9;
    } else {
      const reason = collision.kind === 'glass' ? 'glass' : rain && sensors.rgb && !sensors.lidar ? 'rain' : 'blind';
      s.comfort = Math.max(0, s.comfort - 18);
      s.event = reason === 'glass' ? '盲区诊断：LiDAR 光线穿过玻璃，请开启超声波'
        : reason === 'rain' ? '盲区诊断：雨水反光致盲，请开启 LiDAR'
          : '盲区诊断：当前传感器未覆盖此处障碍';
      s.eventTime = 1.7;
      s.flash = 0.45;
      s.lastGhost = { x: collision.x, y: collision.y, kind: collision.kind, reason, timer: 2.8 };
    }
  }
  s.dog.x = nextX;
  s.dog.y = nextY;

  for (let index = 0; index < s.grid.length; index += 1) s.grid[index] *= 0.998;
  const current = s.crosswalks.find((crosswalk) => !crosswalk.passed);
  if (current && s.dog.x > current.x + current.width + 15) current.passed = true;
  const demand = (sensors.rgb ? 3.4 : 0) + (sensors.lidar ? 7.1 : 0) + (sensors.sonar ? 2.3 : 0) + (sensors.admittance ? 2 : 0);
  s.battery = Math.max(0, s.battery - (0.035 + demand * 0.0022) * dt * 60);
  s.distance = s.dog.x;
  if (s.battery <= 0) { s.done = true; s.passed = false; s.event = '电量耗尽'; }
  else if (s.comfort <= 0) { s.done = true; s.passed = false; s.event = '行人舒适度耗尽'; }
  else if (s.distance >= cfg.length - 34) { s.done = true; s.passed = true; s.event = '已抵达西湖站点'; }
}

export function occupancyProbability(logOdds: number): number { return logistic(logOdds); }
