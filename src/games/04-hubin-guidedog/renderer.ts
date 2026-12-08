import type { ThemeMode } from '../../core/game-contract';
import { drawGridBackground, drawVectorArrow, getCanvasPalette } from '../../core/schematic-draw';
import { clamp } from '../../core/canvas-engine';
import { HUBIN_LEVELS } from './levels';
import { occupancyProbability } from './simulation';
import type { HubinState, Obstacle } from './simulation';

type Palette = ReturnType<typeof getCanvasPalette>;
type PointMap = (value: number) => number;

export function renderHubin(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: HubinState,
  theme: ThemeMode,
  overlay: boolean,
  sensors: { rgb: boolean; lidar: boolean; sonar: boolean },
  rain: boolean,
): void {
  const p = getCanvasPalette(theme);
  const cfg = HUBIN_LEVELS[s.level] ?? HUBIN_LEVELS[0];
  const left = w * 0.055;
  const top = h * 0.27;
  const roadW = w * 0.89;
  const roadH = h * 0.58;
  const scale = roadW / cfg.length;
  const X = (value: number) => left + value * scale;
  const Y = (value: number) => top + (value - 170) * roadH / 275;
  const dogX = X(s.dog.x);
  const dogY = Y(s.dog.y);
  const citizenX = X(s.citizen.x);
  const citizenY = Y(s.citizen.y);

  drawGridBackground(ctx, w, h, p, 28);
  ctx.fillStyle = p.ink;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('湖滨步行街 / 西湖方向', left, 25);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = p.mutedInk;
  ctx.fillText(`${cfg.code}   ${cfg.title}`, left, 44);
  drawBlueprint(ctx, left, top, roadW, roadH, p);

  // Fog is the base world layer. Each sensor then paints only its own field of view.
  ctx.fillStyle = theme === 'dark' ? 'rgba(10,12,13,.96)' : 'rgba(70,77,74,.96)';
  ctx.fillRect(left, top, roadW, roadH);
  if (sensors.lidar) drawLidarWorld(ctx, s, dogX, dogY, left, top, roadW, roadH, X, Y, p, theme);
  if (sensors.rgb && !rain) drawRgbWorld(ctx, s, dogX, dogY, X, Y, left, top, roadW, roadH, p, theme);
  if (sensors.sonar) drawSonarWorld(ctx, s, dogX, dogY, X, Y, left, top, roadW, roadH, p);
  if (rain && sensors.rgb) drawRainGlare(ctx, dogX, dogY, s.heading, scale, left, top, roadW, roadH, p, theme);

  drawActors(ctx, s, X, Y, dogX, dogY, citizenX, citizenY, p);
  if (s.lastGhost && s.lastGhost.timer > 0) drawGhost(ctx, s, X, Y, p);
  if (overlay) drawPhysicsOverlay(ctx, s, X, Y, left, top, roadW, roadH, dogX, dogY, p, theme);
  drawHud(ctx, s, cfg, sensors, rain, left, top, roadW, roadH, p, overlay);
}

function drawBlueprint(ctx: CanvasRenderingContext2D, left: number, top: number, width: number, height: number, p: Palette): void {
  ctx.save();
  ctx.strokeStyle = p.hairline;
  ctx.lineWidth = 1;
  ctx.strokeRect(left, top, width, height);
  ctx.beginPath();
  ctx.moveTo(left, top + height * 0.18);
  ctx.lineTo(left + width, top + height * 0.18);
  ctx.moveTo(left, top + height * 0.82);
  ctx.lineTo(left + width, top + height * 0.82);
  ctx.stroke();
  ctx.restore();
}

function clipRoad(ctx: CanvasRenderingContext2D, left: number, top: number, width: number, height: number): void {
  ctx.beginPath();
  ctx.rect(left, top, width, height);
  ctx.clip();
}

function drawRoad(ctx: CanvasRenderingContext2D, left: number, top: number, width: number, height: number, theme: ThemeMode): void {
  ctx.fillStyle = theme === 'dark' ? '#303536' : '#DDE4E1';
  ctx.fillRect(left, top, width, height);
  ctx.fillStyle = pBoard(theme);
  ctx.fillRect(left, top + height * 0.18, width, height * 0.64);
  ctx.fillStyle = theme === 'dark' ? '#25312D' : '#D8E9E0';
  ctx.fillRect(left, top + height * 0.78, width, height * 0.22);
  ctx.fillStyle = theme === 'dark' ? '#40474A' : '#E8EAE8';
  ctx.fillRect(left, top, width, height * 0.18);
  ctx.fillRect(left, top + height * 0.82, width, height * 0.18);
}

function pBoard(theme: ThemeMode): string {
  return theme === 'dark' ? '#212426' : '#FFFFFF';
}

function drawLidarWorld(
  ctx: CanvasRenderingContext2D, s: HubinState, dogX: number, dogY: number, left: number, top: number, roadW: number, roadH: number,
  X: PointMap, Y: PointMap, p: Palette, theme: ThemeMode,
): void {
  ctx.save();
  clipRoad(ctx, left, top, roadW, roadH);
  ctx.beginPath();
  ctx.arc(dogX, dogY, 190 * (X(1) - X(0)), 0, Math.PI * 2);
  ctx.clip();
  drawRoad(ctx, left, top, roadW, roadH, theme);
  const cellW = roadW / s.gridCols;
  const cellH = roadH / s.gridRows;
  for (let gy = 0; gy < s.gridRows; gy += 1) {
    for (let gx = 0; gx < s.gridCols; gx += 1) {
      const probability = occupancyProbability(s.grid[gy * s.gridCols + gx]);
      if (probability > 0.57) {
        ctx.fillStyle = theme === 'dark' ? `rgba(255,250,0,${(probability - 0.5) * 0.58})` : `rgba(22,22,22,${(probability - 0.5) * 0.5})`;
        ctx.fillRect(left + gx * cellW, top + gy * cellH, cellW, cellH);
      } else if (probability < 0.4) {
        ctx.fillStyle = theme === 'dark' ? 'rgba(237,237,237,.05)' : 'rgba(22,22,22,.035)';
        ctx.fillRect(left + gx * cellW, top + gy * cellH, cellW, cellH);
      }
    }
  }
  ctx.restore();
  void Y;
  void p;
}

function drawRgbWorld(
  ctx: CanvasRenderingContext2D, s: HubinState, dogX: number, dogY: number,
  X: PointMap, Y: PointMap, left: number, top: number, roadW: number, roadH: number, p: Palette, theme: ThemeMode,
): void {
  ctx.save();
  clipRoad(ctx, left, top, roadW, roadH);
  ctx.beginPath();
  ctx.moveTo(dogX, dogY);
  ctx.arc(dogX, dogY, 210 * (X(1) - X(0)), s.heading - 0.62, s.heading + 0.62);
  ctx.closePath();
  ctx.clip();
  drawRoad(ctx, left, top, roadW, roadH, theme);
  ctx.fillStyle = p.signal;
  ctx.fillRect(left, top + roadH * 0.47, roadW, Math.max(8, roadH * 0.055));
  ctx.fillStyle = p.signalInk;
  for (let x = left + 5; x < left + roadW; x += 12) ctx.fillRect(x, top + roadH * 0.47, 2, Math.max(8, roadH * 0.055));
  drawCrosswalks(ctx, s, X, top, roadH, p, theme);
  for (const obstacle of s.obstacles) {
    if (obstacle.kind !== 'glass' && obstacle.known) drawObstacle(ctx, obstacle, X, Y, p);
  }
  ctx.restore();
}

function drawSonarWorld(
  ctx: CanvasRenderingContext2D, s: HubinState, dogX: number, dogY: number,
  X: PointMap, Y: PointMap, left: number, top: number, roadW: number, roadH: number, p: Palette,
): void {
  ctx.save();
  clipRoad(ctx, left, top, roadW, roadH);
  ctx.beginPath();
  ctx.moveTo(dogX, dogY);
  ctx.arc(dogX, dogY, 125 * (X(1) - X(0)), s.heading - 0.58, s.heading + 0.58);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(22,22,22,.04)';
  ctx.fillRect(left, top, roadW, roadH);
  ctx.strokeStyle = p.trace;
  ctx.lineWidth = 1.5;
  for (const radius of [32, 52, 72]) {
    ctx.beginPath();
    ctx.arc(dogX, dogY, radius * (X(1) - X(0)), s.heading - 0.58, s.heading + 0.58);
    ctx.stroke();
  }
  for (const obstacle of s.obstacles) {
    if (obstacle.kind === 'glass' && s.sonarDetectedIds.has(obstacle.id)) drawObstacle(ctx, obstacle, X, Y, p, true);
  }
  ctx.restore();
}

function drawCrosswalks(
  ctx: CanvasRenderingContext2D, s: HubinState, X: PointMap, top: number, roadH: number, p: Palette, theme: ThemeMode,
): void {
  for (const crosswalk of s.crosswalks) {
    const x = X(crosswalk.x);
    const width = crosswalk.width * (X(1) - X(0));
    ctx.fillStyle = theme === 'dark' ? '#B4B9B5' : '#FFFFFF';
    for (let stripe = 0; stripe < 5; stripe += 1) ctx.fillRect(x + stripe * width / 5, top + roadH * 0.2, width / 10, roadH * 0.6);
    ctx.fillStyle = crosswalk.signal === 'GREEN' ? '#327A54' : '#A63E36';
    ctx.fillRect(x, top + roadH * 0.08, 15, 15);
    ctx.fillStyle = p.board;
    ctx.fillRect(x + 3, top + roadH * 0.11, 9, 9);
    ctx.fillStyle = crosswalk.signal === 'GREEN' ? '#327A54' : '#A63E36';
    ctx.beginPath();
    ctx.arc(x + 7.5, top + roadH * 0.08 + 7.5, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.ink;
    ctx.font = '9px sans-serif';
    ctx.fillText(crosswalk.signal, x + 18, top + roadH * 0.08 + 11);
  }
}

function drawObstacle(
  ctx: CanvasRenderingContext2D, obstacle: Obstacle, X: PointMap, Y: PointMap, p: Palette, sonarEcho = false,
): void {
  const x = X(obstacle.x);
  const y = Y(obstacle.y);
  const radius = Math.max(5, obstacle.radius * (X(1) - X(0)));
  if (obstacle.kind === 'glass') {
    ctx.fillStyle = sonarEcho ? 'rgba(22,22,22,.14)' : 'rgba(22,22,22,.06)';
    ctx.fillRect(x - radius, y - radius * 0.42, radius * 2, radius * 0.84);
    ctx.strokeStyle = p.ink;
    ctx.setLineDash(sonarEcho ? [] : [4, 3]);
    ctx.strokeRect(x - radius, y - radius * 0.42, radius * 2, radius * 0.84);
    ctx.setLineDash([]);
    return;
  }
  ctx.fillStyle = obstacle.kind === 'ebike' ? '#B76A18' : obstacle.kind === 'person' ? p.board : p.ink;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (obstacle.kind === 'ebike') {
    ctx.beginPath();
    ctx.arc(x - radius * 0.55, y + radius * 0.85, radius * 0.35, 0, Math.PI * 2);
    ctx.arc(x + radius * 0.55, y + radius * 0.85, radius * 0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawRainGlare(
  ctx: CanvasRenderingContext2D, dogX: number, dogY: number, heading: number, scale: number,
  left: number, top: number, roadW: number, roadH: number, p: Palette, theme: ThemeMode,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(dogX, dogY);
  ctx.arc(dogX, dogY, 210 * scale, heading - 0.62, heading + 0.62);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(70,77,74,.48)';
  ctx.fillRect(left, top, roadW, roadH);
  ctx.strokeStyle = theme === 'dark' ? 'rgba(237,237,237,.45)' : 'rgba(22,22,22,.34)';
  ctx.lineWidth = 1;
  for (let index = -roadH; index < roadW; index += 18) {
    ctx.beginPath();
    ctx.moveTo(left + index, top + roadH);
    ctx.lineTo(left + index + roadH * 0.65, top);
    ctx.stroke();
  }
  ctx.fillStyle = p.ink;
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('雨水反光致盲', dogX + 12, dogY - 20);
  ctx.restore();
}

function drawActors(
  ctx: CanvasRenderingContext2D, s: HubinState, X: PointMap, Y: PointMap,
  dogX: number, dogY: number, citizenX: number, citizenY: number, p: Palette,
): void {
  ctx.strokeStyle = p.trace;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(dogX, dogY);
  ctx.lineTo(citizenX, citizenY);
  ctx.stroke();
  ctx.fillStyle = p.signal;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dogX, dogY, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.ink;
  ctx.beginPath();
  ctx.arc(citizenX, citizenY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawVectorArrow(ctx, citizenX, citizenY, dogX, dogY, s.force > 25 ? '#DC2626' : p.trace, `${s.force.toFixed(1)} N`, 2);
  if (s.blockTime > 0) {
    ctx.strokeStyle = p.trace;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(dogX + Math.cos(s.heading + Math.PI / 2) * 13, dogY + Math.sin(s.heading + Math.PI / 2) * 13);
    ctx.lineTo(dogX + Math.cos(s.heading - Math.PI / 2) * 13, dogY + Math.sin(s.heading - Math.PI / 2) * 13);
    ctx.stroke();
  }
  void X;
  void Y;
}

function drawGhost(ctx: CanvasRenderingContext2D, s: HubinState, X: PointMap, Y: PointMap, p: Palette): void {
  if (!s.lastGhost) return;
  const ghostX = X(s.lastGhost.x);
  const ghostY = Y(s.lastGhost.y);
  ctx.save();
  ctx.globalAlpha = clamp(s.lastGhost.timer / 2.8, 0, 1) * 0.62;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(ghostX, ghostY, Math.max(7, (s.lastGhost.kind === 'glass' ? 26 : 19) * (X(1) - X(0))), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = p.ink;
  ctx.font = 'bold 10px sans-serif';
  const hint = s.lastGhost.reason === 'glass' ? '玻璃穿透' : s.lastGhost.reason === 'rain' ? '雨雾致盲' : '传感器未覆盖';
  ctx.fillText(hint, ghostX + 12, ghostY - 12);
  ctx.restore();
}

function drawPhysicsOverlay(
  ctx: CanvasRenderingContext2D, s: HubinState, X: PointMap, Y: PointMap,
  left: number, top: number, roadW: number, roadH: number, dogX: number, dogY: number, p: Palette, theme: ThemeMode,
): void {
  const cellW = roadW / s.gridCols;
  const cellH = roadH / s.gridRows;
  ctx.save();
  for (let gy = 0; gy < s.gridRows; gy += 1) {
    for (let gx = 0; gx < s.gridCols; gx += 1) {
      const probability = occupancyProbability(s.grid[gy * s.gridCols + gx]);
      if (Math.abs(probability - 0.5) < 0.05) continue;
      ctx.fillStyle = probability > 0.5
        ? (theme === 'dark' ? `rgba(255,250,0,${(probability - 0.5) * 0.6})` : `rgba(22,22,22,${(probability - 0.5) * 0.5})`)
        : 'rgba(80,130,110,.15)';
      ctx.fillRect(left + gx * cellW, top + gy * cellH, cellW, cellH);
    }
  }
  ctx.strokeStyle = p.trace;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.24;
  for (const ray of s.lidarRays) {
    if (ray.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(X(ray[0].x), Y(ray[0].y));
    for (const point of ray.slice(1)) ctx.lineTo(X(point.x), Y(point.y));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(dogX, dogY);
  ctx.arc(dogX, dogY, 125 * (X(1) - X(0)), s.heading - 0.58, s.heading + 0.58);
  ctx.closePath();
  ctx.fillStyle = p.cautionFill;
  ctx.fill();
  for (const obstacle of s.obstacles) {
    if (obstacle.kind !== 'ebike') continue;
    const endX = X(obstacle.x + obstacle.vx * 0.8);
    const endY = Y(obstacle.y + obstacle.vy * 0.8);
    ctx.fillStyle = theme === 'dark' ? 'rgba(255,250,0,.12)' : 'rgba(22,22,22,.10)';
    ctx.beginPath();
    ctx.moveTo(X(obstacle.x), Y(obstacle.y));
    ctx.lineTo(endX - 12, endY - 9);
    ctx.lineTo(endX + 12, endY + 9);
    ctx.closePath();
    ctx.fill();
    drawVectorArrow(ctx, X(obstacle.x), Y(obstacle.y), endX, endY, p.trace, '预测', 1);
  }
  drawVectorArrow(ctx, X(s.citizen.x), Y(s.citizen.y), dogX, dogY, p.trace, `${s.force.toFixed(1)} N`, 2);
  ctx.restore();
}

function drawHud(
  ctx: CanvasRenderingContext2D, s: HubinState, cfg: typeof HUBIN_LEVELS[number],
  sensors: { rgb: boolean; lidar: boolean; sonar: boolean }, rain: boolean,
  left: number, top: number, roadW: number, roadH: number, p: Palette, overlay: boolean,
): void {
  ctx.fillStyle = p.board;
  ctx.fillRect(left, top - 26, roadW, 18);
  ctx.fillStyle = p.ink;
  ctx.font = '11px sans-serif';
  ctx.fillText(`电量 ${Math.round(s.battery)}%   舒适度 ${Math.round(s.comfort)}%   牵引 ${s.force.toFixed(1)} N   路程 ${Math.round(s.distance)} / ${cfg.length} m`, left + 5, top - 13);
  ctx.fillStyle = p.hairline;
  ctx.fillRect(left, top + roadH + 13, roadW, 8);
  ctx.fillStyle = p.signalInk;
  ctx.fillRect(left, top + roadH + 13, roadW * clamp(s.battery / cfg.battery, 0, 1), 8);
  ctx.fillStyle = p.ink;
  ctx.font = '10px sans-serif';
  const legend = [
    `RGB ${sensors.rgb ? (rain ? '雨中受扰' : '开启') : '关闭'}`,
    `LiDAR ${sensors.lidar ? '开启' : '关闭'}`,
    `超声波 ${sensors.sonar ? '开启' : '关闭'}`,
    `功耗 ${(sensors.rgb ? 3.4 : 0) + (sensors.lidar ? 7.1 : 0) + (sensors.sonar ? 2.3 : 0) + 2} W`,
  ];
  legend.forEach((label, index) => ctx.fillText(label, left + index * roadW / 4, top + roadH + 39));
  if (s.eventTime > 0) {
    ctx.fillStyle = p.ink;
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(s.event, left, top + roadH + 58);
  }
  if (overlay) {
    ctx.fillStyle = p.ink;
    ctx.font = '10px sans-serif';
    ctx.fillText(`占据概率网格 ${s.gridCols} × ${s.gridRows}  /  ${s.lidarRays.length} 条 LiDAR 回波`, left, top + roadH + 74);
  }
}
