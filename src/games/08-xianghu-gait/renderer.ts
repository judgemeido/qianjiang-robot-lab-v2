import { drawHatchRect, drawOscilloscope, drawRobotLink, getCanvasPalette, solve2LinkIK } from '../../core/schematic-draw';
import type { ThemeMode } from '../../core/game-contract';
import { drawBakedLimb, drawBakedSprite, drawSceneBackdrop, fillPbrTexture } from '../../core/asset-loader';
import type { XianghuLevel } from './levels';
import { footTrajectory, terrainAt, type GaitState } from './simulation';

const legs = ['FL', 'FR', 'RL', 'RR'];
const terrainColor: Record<string, string> = { asphalt: '#858D8D', cobble: '#A9D8BD', mud: '#98724F', boardwalk: '#C2A56A' };
export function renderXianghu(ctx: CanvasRenderingContext2D, w: number, h: number, s: GaitState, level: XianghuLevel, theme: ThemeMode, overlay: boolean): void {
  const p = getCanvasPalette(theme); const hasBackdrop = drawSceneBackdrop(ctx, w, h, 'xianghu-gait', theme, { parallaxX: s.distance * 8, scrimAlpha: theme === 'dark' ? 0.45 : 0.16, vignette: true });
  const horizon = h * .54;
  if (!hasBackdrop) { ctx.fillStyle = p.paper; ctx.fillRect(0, 0, w, h); ctx.fillStyle = p.board; ctx.fillRect(0, horizon, w, h - horizon); }
  ctx.strokeStyle = p.hairline; ctx.beginPath(); ctx.moveTo(0, horizon); ctx.lineTo(w, horizon); ctx.stroke();
  drawTerrain(ctx, w, h, s, level, p, theme);
  const groundY = h * .74;
  const robotX = w * .34 + Math.sin(s.time * 4) * 2, bodyY = groundY - 64 - Math.sin(s.time * 2 * Math.PI * s.frequency) * 2 - s.stumble * 6;
  drawDog(ctx, robotX, bodyY, s, p, false);
  const relative = s.rivalDistance - s.distance;
  const rivalX = robotX + relative * .12;
  if (rivalX > -55 && rivalX < w + 55) drawDog(ctx, rivalX, groundY - 58, s, p, true);
  else drawRivalIndicator(ctx, rivalX < 0 ? 12 : w - 12, groundY - 45, relative > 0, p);
  ctx.fillStyle = theme === 'dark' ? 'rgba(22,22,22,0.78)' : 'rgba(255,255,255,0.85)'; ctx.fillRect(8, 8, Math.min(330, w - 16), 62); ctx.strokeStyle = p.hairline; ctx.lineWidth = 1; ctx.strokeRect(8.5, 8.5, Math.min(329, w - 17), 61);
  const progressW = Math.min(314, w - 32); ctx.fillStyle = p.hairline; ctx.fillRect(16, 16, progressW, 8); ctx.fillStyle = p.signal; ctx.fillRect(16, 16, progressW * Math.min(1, s.distance / level.distance), 8);
  ctx.fillStyle = p.ink; ctx.font = 'bold 13px sans-serif'; ctx.fillText(`${level.code}   ${s.distance.toFixed(0)} / ${level.distance} m`, 16, 42);
  const batteryPct = s.battery / level.battery * 100;
  ctx.fillText(`电量 ${batteryPct.toFixed(0)}%   CoT ${s.cot.toFixed(2)}   ${s.locked ? 'Bound' : s.gait}`, 16, 62);
  if (s.stumble > .3) { ctx.fillStyle = '#B97930'; ctx.fillText('！足端绊碰', robotX + 52, bodyY - 22); }
  if (overlay) drawOverlay(ctx, w, h, s, p, theme);
}
function drawTerrain(ctx: CanvasRenderingContext2D, w: number, h: number, s: GaitState, level: XianghuLevel, p: ReturnType<typeof getCanvasPalette>, theme: ThemeMode): void {
  if (![w, h, s.distance, level.distance].every(Number.isFinite) || w <= 0 || h <= 0 || level.distance <= 0 || !level.strips.length) return;
  const strips = level.strips.filter(strip => Number.isFinite(strip.length) && strip.length > 0 && Number.isFinite(strip.grade));
  if (!strips.length) return;
  const groundTop = h * .74, barY = h - 42, barH = 28, lookAhead = Math.max(180, w * .9), scale = w / lookAhead;
  if (!Number.isFinite(scale) || scale <= 0) return;
  let worldX = s.distance - w * .34 / scale;
  const end = s.distance + (w - w * .34) / scale;
  if (![worldX, end].every(Number.isFinite) || end <= worldX) return;
  ctx.save(); ctx.beginPath(); const clipTop = Math.max(0, groundTop - 56); ctx.rect(0, clipTop, w, h - clipTop); ctx.clip();
  let iterations = 0;
  while (worldX < end && iterations++ < strips.length + 1) {
    let cursor = 0, strip = strips[strips.length - 1];
    for (const item of strips) { cursor += item.length; if (worldX < cursor) { strip = item; break; } }
    if (!Number.isFinite(cursor) || !Number.isFinite(strip.length) || strip.length <= 0 || cursor <= worldX) break;
    const x = (worldX - s.distance) * scale + w * .34, nextX = Math.min(end, cursor), span = Math.max(1, (nextX - worldX) * scale);
    if (![x, span, nextX].every(Number.isFinite) || span <= 0) break;
    const rise = strip.kind === 'boardwalk' ? 9 : Math.max(0, strip.grade * 22);
    const surfaceY = groundTop - rise;
    ctx.fillStyle = terrainColor[strip.kind]; ctx.fillRect(x, surfaceY, span + 1, h - surfaceY);
    const texture = strip.kind === 'asphalt' ? 'concrete' : strip.kind === 'cobble' ? 'granite' : strip.kind === 'mud' ? 'mud' : 'wood';
    const tint = strip.kind === 'asphalt' ? 'rgba(28,34,42,0.52)' : strip.kind === 'cobble' ? 'rgba(100,95,88,0.22)' : strip.kind === 'mud' ? 'rgba(65,45,25,0.25)' : 'rgba(90,60,30,0.18)';
    fillPbrTexture(ctx, texture, x, surfaceY, span + 1, h - surfaceY, { scale: 0.45, offsetX: -s.distance * scale, tint });
    ctx.strokeStyle = p.ink; ctx.globalAlpha = .75; ctx.lineWidth = 1;
    if (strip.kind === 'cobble') for (let px = x; px < x + span; px += 17) { ctx.beginPath(); ctx.ellipse(px + 7, groundTop - 3, 7, 4, 0, 0, Math.PI * 2); ctx.stroke(); }
    if (strip.kind === 'mud') { for (let px = x; px < x + span; px += 25) { ctx.beginPath(); ctx.moveTo(px, groundTop - 5); ctx.quadraticCurveTo(px + 6, groundTop - 9, px + 12, groundTop - 5); ctx.stroke(); } drawHatchRect(ctx, x, groundTop, span, h - groundTop, p.ink, 10); }

    if (strip.kind === 'asphalt') { ctx.setLineDash([18, 13]); ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, groundTop + 13); ctx.lineTo(x + span, groundTop + 13); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, groundTop + 17); ctx.lineTo(x + span, groundTop + 17); ctx.stroke(); }
    if (strip.kind === 'cobble') { ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, surfaceY); ctx.lineTo(x + span, surfaceY); ctx.stroke(); }
    if (strip.kind === 'mud') { ctx.fillStyle = 'rgba(28,23,18,0.42)'; for (let px = x + 8; px < x + span; px += 47) { ctx.beginPath(); ctx.ellipse(px, groundTop + 9, 13, 3, 0, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = 'rgba(205,224,222,0.5)'; for (let px = x + 15; px < x + span; px += 61) { ctx.beginPath(); ctx.arc(px, groundTop - 8, 1.5, 0, Math.PI * 2); ctx.fill(); } }
    if (strip.kind === 'boardwalk') { ctx.strokeStyle = p.ink; ctx.lineWidth = 2; for (let px = x + 9; px < x + span; px += 19) { ctx.beginPath(); ctx.moveTo(px, surfaceY); ctx.lineTo(px, h); ctx.stroke(); } ctx.strokeStyle = '#F2F0E8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, surfaceY - 22); ctx.lineTo(x + span, surfaceY - 22); ctx.stroke(); for (let px = x + 8; px < x + span; px += 34) { ctx.fillStyle = p.ink; ctx.fillRect(px, surfaceY - 22, 3, 22); } }
    ctx.globalAlpha = 1;
    if (!(nextX > worldX)) break;
    worldX = nextX;
  }
  ctx.restore();
  ctx.fillStyle = p.board; ctx.fillRect(0, barY, w, barH); ctx.strokeStyle = p.hairline; ctx.strokeRect(0, barY, w, barH);
  for (let i = 0, n = 0; i < w && n++ < 8192; i += 2) { const kind = terrainAt(level, s.distance + i / scale); ctx.fillStyle = terrainColor[kind]; ctx.fillRect(i, barY, 2, barH); }
  ctx.font = 'bold 10px sans-serif'; const lookaheadText = `前方 ${terrainAt(level, s.distance + 45)} · LOOKAHEAD`; const lookaheadW = ctx.measureText(lookaheadText).width + 12; ctx.fillStyle = theme === 'dark' ? 'rgba(22,22,22,0.78)' : 'rgba(255,255,255,0.88)'; ctx.fillRect(4, barY - 19, lookaheadW, 16); ctx.fillStyle = p.ink; ctx.fillText(lookaheadText, 10, barY - 7);
  if (s.distance < level.distance) { const finishX = w * .34 + (level.distance - s.distance) * scale; if (finishX >= 0 && finishX <= w) { ctx.strokeStyle = p.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(finishX, groundTop - 28); ctx.lineTo(finishX, groundTop + 4); ctx.stroke(); ctx.fillStyle = theme === 'dark' ? 'rgba(22,22,22,0.9)' : 'rgba(255,255,255,0.94)'; ctx.fillRect(finishX + 3, groundTop - 27, 48, 16); ctx.fillStyle = p.ink; ctx.font = 'bold 10px sans-serif'; ctx.fillText('FINISH', finishX + 7, groundTop - 15); } }
}
function drawDog(ctx: CanvasRenderingContext2D, x: number, y: number, s: GaitState, p: ReturnType<typeof getCanvasPalette>, rival: boolean): void {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 35, 37, 6, 0, 0, Math.PI * 2); ctx.fill();
  legs.forEach((label, i) => {
    const front = i < 2, side = i % 2 === 0 ? -1 : 1, hipX = front ? 22 : -20, hipY = side * 9;
    const gait = rival ? ((s.time * 2.6 + [0, .5, .5, 0][i]) % 1) : 0;
    const legState = rival ? { ...s, phases: [gait, (gait + .5) % 1, (gait + .5) % 1, gait] } : s;
    const foot = footTrajectory(legState, i), targetX = foot.x, targetY = 31 + foot.y;
    const ik = solve2LinkIK(targetX, targetY, 19, 20, side);
    const thigh = rival ? 8 : 9, shin = rival ? 6 : 7;
    if (!drawBakedLimb(ctx, 'quad_thigh_side', hipX, hipY, hipX + ik.jointX, hipY + ik.jointY, thigh, { alpha: rival ? 0.8 : 1 })) drawRobotLink(ctx, hipX, hipY, hipX + ik.jointX, hipY + ik.jointY, thigh, p, { jointRadius: 2 });
    if (!drawBakedLimb(ctx, 'quad_shin_side', hipX + ik.jointX, hipY + ik.jointY, hipX + ik.endX, hipY + ik.endY, shin, { alpha: rival ? 0.8 : 1 })) drawRobotLink(ctx, hipX + ik.jointX, hipY + ik.jointY, hipX + ik.endX, hipY + ik.endY, shin, p, { jointRadius: 2 });
    ctx.fillStyle = p.ink; ctx.beginPath(); ctx.arc(hipX + ik.jointX, hipY + ik.jointY, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = foot.contact ? p.mint : p.signal; ctx.beginPath(); ctx.arc(hipX + ik.endX, hipY + ik.endY, 3, 0, Math.PI * 2); ctx.fill();
    if (!rival && i < 2) { ctx.fillStyle = p.mutedInk; ctx.font = '8px sans-serif'; ctx.fillText(label, hipX - 7, hipY - 18); }
  });
  const sprite = rival ? 'quad_rival_side' : 'quad_body_side';
  if (!drawBakedSprite(ctx, sprite, 0, -8, 76, 42, { shadow: false, alpha: rival ? 0.9 : 1 })) { ctx.globalAlpha = rival ? 0.9 : 1; ctx.fillStyle = p.board; ctx.fillRect(-29, -25, 48, 23); ctx.fillRect(15, -20, 15, 17); ctx.fillRect(23, -23, 3, 5); ctx.fillRect(26, -23, 3, 5); ctx.globalAlpha = 1; }
  ctx.restore();
}
function drawRivalIndicator(ctx: CanvasRenderingContext2D, x: number, y: number, ahead: boolean, p: ReturnType<typeof getCanvasPalette>): void {
  ctx.fillStyle = p.mutedInk; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (ahead ? -8 : 8), y - 7); ctx.lineTo(x + (ahead ? -8 : 8), y + 7); ctx.closePath(); ctx.fill();
}
function drawOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, s: GaitState, p: ReturnType<typeof getCanvasPalette>, theme: ThemeMode): void {
  const boxW = Math.min(340, w * .46), boxH = Math.min(h - 90, 260), x = w - boxW - 12, y = 76;
  if (boxH < 110) return;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, boxW, boxH); ctx.clip();
  ctx.fillStyle = theme === 'dark' ? 'rgba(22,22,22,0.88)' : 'rgba(255,255,255,0.92)'; ctx.globalAlpha = 1; ctx.fillRect(x, y, boxW, boxH);
  ctx.strokeStyle = p.ink; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, boxW - 1, boxH - 1);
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
  if (cot.length > 1) { const maxSpeed = Math.max(1, ...speed); ctx.strokeStyle = p.trace; ctx.lineWidth = 2; ctx.beginPath(); cot.forEach((v, i) => { const px = gx + i / (cot.length - 1) * gw, py = gy + gh - ((Math.min(v, 1.5) / 1.5) * .7 + (speed[i] / maxSpeed) * .3) * gh; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.stroke(); }
  ctx.restore();
}
