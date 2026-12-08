import { drawGridBackground, drawHatchRect, drawLandmarkBackdrop, drawOscilloscope, drawRobotLink, getCanvasPalette, solve2LinkIK } from '../../core/schematic-draw';
import type { ThemeMode } from '../../core/game-contract';
import type { XianghuLevel } from './levels';
import { footTrajectory, terrainAt, type GaitState } from './simulation';

const legs = ['FL', 'FR', 'RL', 'RR'];
const terrainColor: Record<string, string> = { asphalt: '#858D8D', cobble: '#A9D8BD', mud: '#98724F', boardwalk: '#C2A56A' };
export function renderXianghu(ctx: CanvasRenderingContext2D, w: number, h: number, s: GaitState, level: XianghuLevel, theme: ThemeMode, overlay: boolean): void {
  const p = getCanvasPalette(theme); drawGridBackground(ctx, w, h, p, 28, s.distance * 8, 0);
  const horizon = h * .54;
  drawLandmarkBackdrop(ctx, w, h * .78, 'xianghu-gait', p, s.distance * 9);
  ctx.fillStyle = p.board; ctx.fillRect(0, horizon, w, h - horizon);
  ctx.strokeStyle = p.hairline; ctx.beginPath(); ctx.moveTo(0, horizon); ctx.lineTo(w, horizon); ctx.stroke();
  drawTerrain(ctx, w, h, s, level, p);
  ctx.strokeStyle = p.mutedInk; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w * .56, horizon + 8); ctx.quadraticCurveTo(w * .72, horizon - 68, w * .9, horizon + 8); ctx.stroke();
  const groundY = h * .74;
  const robotX = w * .34 + Math.sin(s.time * 4) * 2, bodyY = groundY - 64 - Math.sin(s.time * 2 * Math.PI * s.frequency) * 2 - s.stumble * 6;
  drawDog(ctx, robotX, bodyY, s, p, false);
  const relative = s.rivalDistance - s.distance;
  const rivalX = robotX + relative * .12;
  if (rivalX > -55 && rivalX < w + 55) drawDog(ctx, rivalX, groundY - 58, s, p, true);
  else drawRivalIndicator(ctx, rivalX < 0 ? 12 : w - 12, groundY - 45, relative > 0, p);
  ctx.fillStyle = p.hairline; ctx.fillRect(16, 16, w - 32, 8); ctx.fillStyle = p.signal; ctx.fillRect(16, 16, (w - 32) * Math.min(1, s.distance / level.distance), 8);
  ctx.fillStyle = p.ink; ctx.font = 'bold 13px sans-serif'; ctx.fillText(`${level.code}   ${s.distance.toFixed(0)} / ${level.distance} m`, 16, 42);
  const batteryPct = s.battery / level.battery * 100;
  ctx.fillText(`电量 ${batteryPct.toFixed(0)}%   CoT ${s.cot.toFixed(2)}   ${s.locked ? 'Bound' : s.gait}`, 16, 62);
  if (s.stumble > .3) { ctx.fillStyle = '#B97930'; ctx.fillText('！足端绊碰', robotX + 52, bodyY - 22); }
  if (overlay) drawOverlay(ctx, w, h, s, p);
}
function drawTerrain(ctx: CanvasRenderingContext2D, w: number, h: number, s: GaitState, level: XianghuLevel, p: ReturnType<typeof getCanvasPalette>): void {
  if (![w, h, s.distance, level.distance].every(Number.isFinite) || w <= 0 || h <= 0 || level.distance <= 0 || !level.strips.length) return;
  const strips = level.strips.filter(strip => Number.isFinite(strip.length) && strip.length > 0 && Number.isFinite(strip.grade));
  if (!strips.length) return;
  const groundTop = h * .74, barY = h - 42, barH = 28, lookAhead = Math.max(180, w * .9), scale = w / lookAhead;
  if (!Number.isFinite(scale) || scale <= 0) return;
  let worldX = s.distance - w * .34 / scale;
  const end = s.distance + (w - w * .34) / scale;
  if (![worldX, end].every(Number.isFinite) || end <= worldX) return;
  ctx.save(); ctx.beginPath(); ctx.rect(0, groundTop, w, h - groundTop); ctx.clip();
  let iterations = 0;
  while (worldX < end && iterations++ < strips.length + 1) {
    let cursor = 0, strip = strips[strips.length - 1];
    for (const item of strips) { cursor += item.length; if (worldX < cursor) { strip = item; break; } }
    if (!Number.isFinite(cursor) || !Number.isFinite(strip.length) || strip.length <= 0 || cursor <= worldX) break;
    const x = (worldX - s.distance) * scale + w * .34, nextX = Math.min(end, cursor), span = Math.max(1, (nextX - worldX) * scale);
    if (![x, span, nextX].every(Number.isFinite) || span <= 0) break;
    const rise = strip.kind === 'boardwalk' ? 9 : Math.max(0, strip.grade * 22);
    ctx.fillStyle = terrainColor[strip.kind]; ctx.fillRect(x, groundTop - rise, span + 1, h - groundTop + rise);
    ctx.strokeStyle = p.ink; ctx.globalAlpha = .55; ctx.lineWidth = 1;
    if (strip.kind === 'cobble') for (let px = x; px < x + span; px += 17) { ctx.beginPath(); ctx.ellipse(px + 7, groundTop - 3, 7, 4, 0, 0, Math.PI * 2); ctx.stroke(); }
    if (strip.kind === 'mud') { for (let px = x; px < x + span; px += 25) { ctx.beginPath(); ctx.moveTo(px, groundTop - 5); ctx.quadraticCurveTo(px + 6, groundTop - 9, px + 12, groundTop - 5); ctx.stroke(); } drawHatchRect(ctx, x, groundTop, span, h - groundTop, p.ink, 10); }
    if (strip.kind === 'boardwalk') for (let px = x; px < x + span; px += 19) { ctx.beginPath(); ctx.moveTo(px, groundTop - rise); ctx.lineTo(px, h); ctx.stroke(); }
    if (strip.kind === 'asphalt') { ctx.setLineDash([11, 9]); ctx.beginPath(); ctx.moveTo(x, groundTop + 13); ctx.lineTo(x + span, groundTop + 13); ctx.stroke(); ctx.setLineDash([]); }
    ctx.globalAlpha = 1;
    if (!(nextX > worldX)) break;
    worldX = nextX;
  }
  ctx.restore();
  ctx.fillStyle = p.board; ctx.fillRect(0, barY, w, barH); ctx.strokeStyle = p.hairline; ctx.strokeRect(0, barY, w, barH);
  for (let i = 0, n = 0; i < w && n++ < 8192; i += 2) { const kind = terrainAt(level, s.distance + i / scale); ctx.fillStyle = terrainColor[kind]; ctx.fillRect(i, barY, 2, barH); }
  ctx.fillStyle = p.ink; ctx.font = 'bold 10px sans-serif'; ctx.fillText(`前方 ${terrainAt(level, s.distance + 45)} · LOOKAHEAD`, 8, barY - 5);
  if (s.distance < level.distance) { const finishX = w * .34 + (level.distance - s.distance) * scale; if (finishX >= 0 && finishX <= w) { ctx.strokeStyle = p.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(finishX, groundTop - 24); ctx.lineTo(finishX, groundTop + 4); ctx.stroke(); ctx.fillStyle = p.ink; ctx.fillText('FINISH', finishX + 4, groundTop - 12); } }
}
function drawDog(ctx: CanvasRenderingContext2D, x: number, y: number, s: GaitState, p: ReturnType<typeof getCanvasPalette>, rival: boolean): void {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = rival ? p.mutedInk : p.ink; ctx.fillRect(-31, -17, 62, 27); ctx.fillRect(19, -28, 22, 20); ctx.fillRect(34, -23, 8, 4);
  ctx.fillStyle = rival ? p.paper : p.signal; ctx.fillRect(-20, -12, 15, 8);
  legs.forEach((label, i) => {
    const front = i < 2, side = i % 2 === 0 ? -1 : 1, hipX = front ? 22 : -20, hipY = side * 9;
    const gait = rival ? ((s.time * 2.6 + [0, .5, .5, 0][i]) % 1) : 0;
    const legState = rival ? { ...s, phases: [gait, (gait + .5) % 1, (gait + .5) % 1, gait] } : s;
    const foot = footTrajectory(legState, i), targetX = foot.x, targetY = 31 + foot.y;
    const ik = solve2LinkIK(targetX, targetY, 19, 20, side);
    drawRobotLink(ctx, hipX, hipY, hipX + ik.jointX, hipY + ik.jointY, 5, p, { jointRadius: 2 });
    drawRobotLink(ctx, hipX + ik.jointX, hipY + ik.jointY, hipX + ik.endX, hipY + ik.endY, 4, p, { jointRadius: 2 });
    ctx.fillStyle = foot.contact ? p.mint : p.signal; ctx.beginPath(); ctx.arc(hipX + ik.endX, hipY + ik.endY, 3, 0, Math.PI * 2); ctx.fill();
    if (!rival && i < 2) { ctx.fillStyle = p.mutedInk; ctx.font = '8px sans-serif'; ctx.fillText(label, hipX - 7, hipY - 18); }
  }); ctx.restore();
}
function drawRivalIndicator(ctx: CanvasRenderingContext2D, x: number, y: number, ahead: boolean, p: ReturnType<typeof getCanvasPalette>): void {
  ctx.fillStyle = p.mutedInk; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (ahead ? -8 : 8), y - 7); ctx.lineTo(x + (ahead ? -8 : 8), y + 7); ctx.closePath(); ctx.fill();
}
function drawOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, s: GaitState, p: ReturnType<typeof getCanvasPalette>): void {
  const boxW = Math.min(340, w * .46), boxH = Math.min(h - 90, 260), x = w - boxW - 12, y = 76;
  if (boxH < 110) return;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, boxW, boxH); ctx.clip();
  ctx.fillStyle = p.board; ctx.globalAlpha = .96; ctx.fillRect(x, y, boxW, boxH); ctx.globalAlpha = 1;
  const oscH = Math.max(12, Math.min(20, (boxH - 112) / 5));
  ctx.fillStyle = p.ink; ctx.font = 'bold 10px sans-serif'; ctx.fillText('CPG PHASE / STANCE DUTY', x + 8, y + 13);
  for (let i = 0; i < 4; i++) {
    const rowY = y + 17 + i * (oscH + 4), samples = Array.from({ length: 40 }, (_, k) => Math.sin(k / 39 * Math.PI * 2 + (s.phases[i] ?? 0) * 2 * Math.PI));
    drawOscilloscope(ctx, x + 32, rowY, boxW - 42, oscH, samples, p, { color: i % 2 ? p.magenta : p.trace });
    ctx.fillStyle = p.ink; ctx.fillText(legs[i], x + 7, rowY + oscH - 2);
  }
  const dutyY = y + 17 + 4 * (oscH + 4) + 3; ctx.fillStyle = p.ink; ctx.fillText('STANCE', x + 7, dutyY + 9);
  ctx.fillStyle = p.hairline; ctx.fillRect(x + 52, dutyY, boxW - 62, 7); ctx.fillStyle = p.mint; ctx.fillRect(x + 52, dutyY, (boxW - 62) * s.duty, 7);
  const chartY = dutyY + 18; ctx.fillStyle = p.ink; ctx.fillText('HILDEBRAND / CONTACT', x + 8, chartY);
  const rows = s.contactHistory.slice(-Math.max(4, Math.floor((boxW - 20) / 6))), cellW = (boxW - 20) / Math.max(1, rows.length);
  rows.forEach((row, ri) => row.forEach((v, li) => { ctx.fillStyle = v ? (li % 2 ? p.magenta : p.trace) : p.hairline; ctx.fillRect(x + 10 + ri * cellW, chartY + 5 + li * 5, Math.max(1, cellW - 1), 4); }));
  const graphY = chartY + 33; ctx.fillStyle = p.ink; ctx.fillText('CoT vs SPEED · nominal < 0.45', x + 8, graphY);
  const cot = s.cotSamples.slice(-24), speed = s.speedSamples.slice(-24), gx = x + 14, gy = graphY + 6, gw = boxW - 26, gh = Math.max(16, y + boxH - gy - 7);
  ctx.strokeStyle = p.mint; ctx.setLineDash([3, 3]); const nominalY = gy + gh * .45 / 1.5; ctx.beginPath(); ctx.moveTo(gx, nominalY); ctx.lineTo(gx + gw, nominalY); ctx.stroke(); ctx.setLineDash([]);
  if (cot.length > 1) { const maxSpeed = Math.max(1, ...speed); ctx.strokeStyle = p.signalInk; ctx.lineWidth = 2; ctx.beginPath(); cot.forEach((v, i) => { const px = gx + i / (cot.length - 1) * gw, py = gy + gh - ((Math.min(v, 1.5) / 1.5) * .7 + (speed[i] / maxSpeed) * .3) * gh; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.stroke(); }
  ctx.restore();
}
