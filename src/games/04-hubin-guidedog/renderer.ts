import type { ThemeMode } from '../../core/game-contract';
import { drawGridBackground, drawVectorArrow, getCanvasPalette } from '../../core/schematic-draw';
import { clamp } from '../../core/canvas-engine';
import { drawBakedSprite, drawSceneBackdrop, fillPbrTexture } from '../../core/asset-loader';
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

  if (!drawSceneBackdrop(ctx, w, h, 'hubin-guidedog', theme, { scrimAlpha: 0.65 })) drawGridBackground(ctx, w, h, p, 28);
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
  if (rain && sensors.rgb) drawRainGlare(ctx, dogX, dogY, s.heading, scale, left, top, roadW, roadH, theme, s.time);

  drawActors(ctx, s, X, Y, dogX, dogY, citizenX, citizenY, p, theme);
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
  const avenueTop = top + height * 0.18, avenueHeight = height * 0.60;
  if (!fillPbrTexture(ctx, 'granite', left, avenueTop, width, avenueHeight, { scale: 0.35, offsetX: left * 0.35, offsetY: top * 0.35, tint: theme === 'dark' ? 'rgba(27,31,32,.42)' : 'rgba(226,231,229,.30)' })) {
    ctx.fillStyle = theme === 'dark' ? '#343A3B' : '#C9D0CD'; ctx.fillRect(left, avenueTop, width, avenueHeight);
  }
  ctx.save(); ctx.strokeStyle = theme === 'dark' ? 'rgba(237,237,237,.12)' : 'rgba(22,22,22,.12)'; ctx.lineWidth = 1;
  for (let x = left; x < left + width; x += 38) { ctx.beginPath(); ctx.moveTo(x, avenueTop); ctx.lineTo(x, avenueTop + avenueHeight); ctx.stroke(); }
  for (let y = avenueTop; y < avenueTop + avenueHeight; y += 24) { ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(left + width, y); ctx.stroke(); }
  const trackY = avenueTop + avenueHeight * .48;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(left, trackY + 5, width, 10);
  ctx.fillStyle = '#FFFA00'; ctx.fillRect(left, trackY, width, 9);
  ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.fillRect(left, trackY, width, 1);
  ctx.fillStyle = 'rgba(22,22,22,.5)';
  for (let x = left + 4; x < left + width; x += 14) { ctx.fillRect(x, trackY + 2, 3, 5); ctx.fillRect(x + 5, trackY + 2, 3, 5); }
  for (const panelY of [top + height * .035, top + height * .835]) { const panelH = height * .11; ctx.fillStyle = theme === 'dark' ? 'rgba(51,139,164,.26)' : 'rgba(64,157,180,.22)'; ctx.fillRect(left,panelY,width,panelH); ctx.strokeStyle = theme === 'dark' ? 'rgba(176,235,246,.58)' : 'rgba(35,103,123,.58)'; ctx.lineWidth=1; ctx.strokeRect(left+.5,panelY+.5,width-1,panelH-1); for(let gx=left+16;gx<left+width;gx+=72){ctx.beginPath();ctx.moveTo(gx,panelY+panelH-2);ctx.lineTo(gx+panelH*.72,panelY+2);ctx.stroke();} }
  ctx.restore();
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
      ctx.strokeStyle=theme==='dark'?'rgba(255,250,0,.42)':'rgba(22,22,22,.42)';ctx.lineWidth=.7;ctx.strokeRect(left+gx*cellW+.5,top+gy*cellH+.5,cellW-1,cellH-1);
      } else if (probability < 0.4) {
        ctx.fillStyle = theme === 'dark' ? 'rgba(237,237,237,.05)' : 'rgba(22,22,22,.035)';
        ctx.fillRect(left + gx * cellW, top + gy * cellH, cellW, cellH);
      ctx.strokeStyle=theme==='dark'?'rgba(255,250,0,.42)':'rgba(22,22,22,.42)';ctx.lineWidth=.7;ctx.strokeRect(left+gx*cellW+.5,top+gy*cellH+.5,cellW-1,cellH-1);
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
  const trackY = top + roadH * .18 + roadH * .60 * .48;
  ctx.fillStyle='rgba(0,0,0,.3)'; ctx.fillRect(left,trackY+5,roadW,10); ctx.fillStyle='#FFFA00'; ctx.fillRect(left,trackY,roadW,9); ctx.fillStyle='rgba(255,255,255,.72)'; ctx.fillRect(left,trackY,roadW,1); ctx.fillStyle=p.signalInk; for(let x=left+4;x<left+roadW;x+=14){ctx.fillRect(x,trackY+2,3,5);ctx.fillRect(x+5,trackY+2,3,5);}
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
    if (s.sonarDetectedIds.has(obstacle.id)) { if(obstacle.kind==='glass') drawObstacle(ctx,obstacle,X,Y,p,true); else {ctx.strokeStyle='rgba(220,240,255,.72)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(X(obstacle.x),Y(obstacle.y),Math.max(5,obstacle.radius*(X(1)-X(0)))+3,0,Math.PI*2);ctx.stroke();} }
  }
  ctx.restore();
}

function drawCrosswalks(
  ctx: CanvasRenderingContext2D, s: HubinState, X: PointMap, top: number, roadH: number, p: Palette, theme: ThemeMode,
): void {
  for (const crosswalk of s.crosswalks) {
    const x = X(crosswalk.x);
    const width = crosswalk.width * (X(1) - X(0));
    ctx.fillStyle = theme === 'dark' ? '#D9DEDA' : '#FFFFFF';
    for (let stripe = 0; stripe < 5; stripe += 1) { ctx.fillRect(x + stripe * width / 5, top + roadH * 0.2, width / 10, roadH * 0.6); ctx.fillStyle = 'rgba(22,22,22,.12)'; ctx.fillRect(x + stripe * width / 5, top + roadH * .2 + roadH * .6 - 2, width / 10, 2); ctx.fillStyle = theme === 'dark' ? '#D9DEDA' : '#FFFFFF'; }
    ctx.fillStyle = crosswalk.signal === 'GREEN' ? '#327A54' : '#A63E36';
    ctx.fillStyle = '#25292A'; ctx.fillRect(x, top + roadH * 0.08, 16, 22);
    ctx.fillStyle = p.board;
    ctx.fillRect(x + 4, top + roadH * 0.095, 8, 8);
    ctx.fillStyle = crosswalk.signal === 'GREEN' ? '#327A54' : '#A63E36';
    ctx.beginPath();
    ctx.arc(x + 8, top + roadH * 0.095 + 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.ink;
    ctx.font = '9px sans-serif';
    ctx.fillStyle = p.board; ctx.fillRect(x + 18, top + roadH * .08, 36, 14); ctx.fillStyle = p.ink;
    ctx.fillText(`${crosswalk.signal} ${Math.max(0, Math.ceil(8 - (crosswalk.phase % 8)))}`, x + 20, top + roadH * 0.08 + 11);
  }
}

function drawObstacle(
  ctx: CanvasRenderingContext2D, obstacle: Obstacle, X: PointMap, Y: PointMap, p: Palette, sonarEcho = false,
): void {
  const x = X(obstacle.x);
  const y = Y(obstacle.y);
  const radius = Math.max(5, obstacle.radius * (X(1) - X(0)));
  if (!sonarEcho && obstacle.kind === 'ebike') { const size=Math.max(19,obstacle.radius*2*(X(1)-X(0))); if(drawBakedSprite(ctx,'ebike_top',x,y,size*1.5,size,{rotation:Math.atan2(obstacle.vy,obstacle.vx),shadow:true})) return; }
  if (!sonarEcho && obstacle.kind === 'person') { const size=Math.max(19,obstacle.radius*2*(X(1)-X(0))); if(drawBakedSprite(ctx,'citizen_top',x,y,size,size,{rotation:Math.atan2(obstacle.vy,obstacle.vx),shadow:true})){ctx.strokeStyle='#2D8C9E';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,size*.62,0,Math.PI*2);ctx.stroke();return;} }
  if (obstacle.kind === 'glass') {
    ctx.fillStyle = sonarEcho ? 'rgba(22,22,22,.20)' : 'rgba(67,166,190,.26)';
    ctx.fillRect(x - radius, y - radius * 0.42, radius * 2, radius * 0.84);
    ctx.strokeStyle = 'rgba(220,250,255,.8)'; ctx.beginPath(); ctx.moveTo(x-radius*.7,y+radius*.25); ctx.lineTo(x+radius*.3,y-radius*.25); ctx.stroke();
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
  left: number, top: number, roadW: number, roadH: number, theme: ThemeMode, time: number,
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
  ctx.strokeStyle = 'rgba(220,240,255,.7)';
  for (let i = 0; i < 48; i++) { const x = left + ((i * 73 + time * 90) % Math.max(1, roadW)); const y = top + ((i * 47 + time * 55) % Math.max(1, roadH)); ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-4,y+12); ctx.stroke(); }
  drawBackedCallout(ctx, '雨水反光致盲', dogX + 12, dogY - 20, '#D97706', theme);
  ctx.restore();
}

function drawActors(
  ctx: CanvasRenderingContext2D, s: HubinState, X: PointMap, Y: PointMap,
  dogX: number, dogY: number, citizenX: number, citizenY: number, p: Palette, theme: ThemeMode,
): void {
  const forceColor = s.force > 25 ? '#DC2626' : s.force >= 15 ? '#D97706' : '#327A54';
  ctx.strokeStyle = '#344047'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(citizenX,citizenY); ctx.lineTo(dogX,dogY); ctx.stroke();
  ctx.strokeStyle = forceColor; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(citizenX,citizenY); ctx.lineTo(dogX,dogY); ctx.stroke();
  for (const [x,y] of [[citizenX,citizenY],[dogX,dogY]]) { ctx.fillStyle='#AEB9BD'; ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#344047'; ctx.lineWidth=1; ctx.stroke(); }
  const dogSize = 32, citizenSize = 29;
  if (!drawBakedSprite(ctx,'quad_top_blue',dogX,dogY,dogSize,dogSize,{rotation:s.heading,shadow:true})) { ctx.fillStyle=p.signal; ctx.beginPath(); ctx.arc(dogX,dogY,10,0,Math.PI*2); ctx.fill(); ctx.strokeStyle=p.ink; ctx.stroke(); }
  if (!drawBakedSprite(ctx,'citizen_top',citizenX,citizenY,citizenSize,citizenSize,{rotation:s.heading,shadow:true})) { ctx.fillStyle=p.ink; ctx.beginPath(); ctx.arc(citizenX,citizenY,8,0,Math.PI*2); ctx.fill(); }
  drawBackedCallout(ctx, `${s.force.toFixed(1)} N`, (citizenX+dogX)/2, (citizenY+dogY)/2-10, forceColor, theme);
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

function drawBackedCallout(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, accentColor: string, theme: ThemeMode): void {
  ctx.save();
  ctx.font = 'bold 11px sans-serif';
  const width = ctx.measureText(text).width + 16;
  const height = 20;
  ctx.fillStyle = theme === 'dark' ? 'rgba(18,22,24,0.88)' : 'rgba(255,255,255,0.92)';
  ctx.fillRect(x - width / 2, y - height / 2, width, height);
  ctx.strokeStyle = accentColor; ctx.lineWidth = 1.5; ctx.strokeRect(x - width / 2 + .75, y - height / 2 + .75, width - 1.5, height - 1.5);
  ctx.fillStyle = accentColor; ctx.fillRect(x - width / 2, y - height / 2, 3, height);
  ctx.fillStyle = theme === 'dark' ? '#FFFFFF' : '#161616';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + 1.5, y);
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
      ctx.strokeStyle=theme==='dark'?'rgba(255,250,0,.42)':'rgba(22,22,22,.42)';ctx.lineWidth=.7;ctx.strokeRect(left+gx*cellW+.5,top+gy*cellH+.5,cellW-1,cellH-1);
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
    if(ray.length>1){const b=ray[ray.length-1];ctx.fillStyle='#FFFA00';ctx.beginPath();ctx.arc(X(b.x),Y(b.y),2,0,Math.PI*2);ctx.fill();}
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
    const ox=X(obstacle.x), oy=Y(obstacle.y), angle=Math.atan2(obstacle.vy,obstacle.vx), span=Math.max(12,Math.hypot(endX-ox,endY-oy)*.24);
    ctx.fillStyle = theme === 'dark' ? 'rgba(255,250,0,.18)' : 'rgba(22,22,22,.13)';
    ctx.beginPath();
    ctx.moveTo(ox,oy);
    ctx.lineTo(endX+Math.cos(angle+Math.PI/2)*span,endY+Math.sin(angle+Math.PI/2)*span);
    ctx.lineTo(endX+Math.cos(angle-Math.PI/2)*span,endY+Math.sin(angle-Math.PI/2)*span);
    ctx.closePath();
    ctx.fill();
    drawVectorArrow(ctx, X(obstacle.x), Y(obstacle.y), endX, endY, p.trace, '', 1);
    drawBackedCallout(ctx, '预测', endX, endY - 14, p.trace, theme);
  }
  const fx=X(s.citizen.x), fy=Y(s.citizen.y), forceColor=s.force>25?'#DC2626':s.force>=15?'#D97706':'#327A54';
  drawVectorArrow(ctx, fx, fy, dogX, dogY, forceColor, '', 2);
  drawBackedCallout(ctx, `${s.force.toFixed(1)} N`, (fx+dogX)/2, (fy+dogY)/2-8, forceColor, theme);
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
