import { drawBakedLimb, drawBakedSprite, drawSceneBackdrop, fillPbrTexture } from '../../core/asset-loader';
import { clamp } from '../../core/canvas-engine';
import { drawVectorArrow, getCanvasPalette } from '../../core/schematic-draw';
import type { ThemeMode } from '../../core/game-contract';
import { batteryLevels, BASE, FRESH_TRAY, L1, L2, QUENCH } from './levels';
import { solveArm, type BatteryState } from './simulation';

interface Workspace {
  scale: number;
  px(x: number): number;
  py(y: number): number;
  radius(r: number): number;
}

function createWorkspace(w: number, h: number): Workspace {
  const scale = Math.min(w, h) * 0.86;
  const ox = (w - scale) / 2;
  const oy = (h - scale) / 2;
  return { scale, px: (x) => ox + x * scale, py: (y) => oy + y * scale, radius: (r) => r * scale };
}

function roundedLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, p: ReturnType<typeof getCanvasPalette>): void {
  ctx.save();
  ctx.font = '600 11px sans-serif';
  const padX = 7;
  const boxW = Math.min(width, ctx.measureText(text).width + padX * 2);
  ctx.fillStyle = p.board;
  ctx.fillRect(x - boxW / 2, y - 13, boxW, 19);
  ctx.fillStyle = p.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - 3, boxW - padX * 2);
  ctx.restore();
}

function drawFactory(ctx: CanvasRenderingContext2D, w: number, h: number, ws: Workspace, theme: ThemeMode, p: ReturnType<typeof getCanvasPalette>): void {
  drawSceneBackdrop(ctx, w, h, 'qiantang-battery', theme, { scrimAlpha: theme === 'dark' ? 0.62 : 0.45, vignette: true });
  ctx.save();
  ctx.fillStyle = theme === 'dark' ? 'rgba(18,25,32,.72)' : 'rgba(235,240,242,.78)';
  ctx.fillRect(ws.px(0.08), ws.py(0.12), ws.radius(0.84), ws.radius(0.78));
  ctx.strokeStyle = theme === 'dark' ? 'rgba(255,250,0,.22)' : 'rgba(22,22,22,.2)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 9; i += 1) {
    const x = ws.px(0.1 + i * 0.1);
    ctx.beginPath(); ctx.moveTo(x, ws.py(0.13)); ctx.lineTo(x, ws.py(0.88)); ctx.stroke();
  }
  ctx.restore();
  const bx = ws.px(0.52); const by = ws.py(0.5); const bw = ws.radius(0.78); const bh = ws.radius(0.72);
  ctx.save();
  ctx.fillStyle = '#26313b'; ctx.fillRect(bx - bw / 2, by - bh / 2, bw, bh);
  fillPbrTexture(ctx, 'metal', bx - bw / 2, by - bh / 2, bw, bh, { scale: 0.38, tint: 'rgba(20,26,34,0.35)' });
  ctx.strokeStyle = theme === 'dark' ? '#85939c' : '#57636a'; ctx.lineWidth = 3;
  ctx.strokeRect(bx - bw / 2, by - bh / 2, bw, bh);
  ctx.restore();
  ctx.fillStyle = p.ink; ctx.font = 'bold 12px sans-serif';
  ctx.fillText('800V BATTERY DISASSEMBLY / AUTOMATED ASSEMBLY BAY', ws.px(0.14), ws.py(0.145));
}

function drawHazardBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, p: ReturnType<typeof getCanvasPalette>): void {
  ctx.save();
  ctx.fillStyle = '#282b2e'; ctx.fillRect(x - 3, y - h * 1.5, w + 6, h * 4);
  ctx.fillStyle = '#FFFA00'; ctx.fillRect(x, y - h, w, h * 3);
  ctx.beginPath(); ctx.rect(x, y - h, w, h * 3); ctx.clip();
  ctx.strokeStyle = '#161616'; ctx.lineWidth = Math.max(3, h * 1.1);
  for (let sx = x - h * 4; sx < x + w + h * 4; sx += h * 3) { ctx.beginPath(); ctx.moveTo(sx, y + h * 2); ctx.lineTo(sx + h * 3, y - h); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = p.ink; ctx.fillRect(x, y + h * 2, w, Math.max(2, h * 0.35));
}

function drawCell(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, hot: boolean, angle: number): void {
  drawBakedSprite(ctx, hot ? 'cell_hot' : 'cell_fresh', x, y, size, size * 1.72, { rotation: angle, shadow: true });
}

function drawArm(ctx: CanvasRenderingContext2D, state: BatteryState, ws: Workspace, p: ReturnType<typeof getCanvasPalette>, ghost = false, point = state.actual, elbowSign = state.elbowSign): void {
  const pose = solveArm(state, point, elbowSign);
  const baseX = ws.px(BASE.x); const baseY = ws.py(BASE.y);
  const elbowX = ws.px(BASE.x + pose.jointX); const elbowY = ws.py(BASE.y - pose.jointY);
  const endX = ws.px(point.x); const endY = ws.py(point.y);
  ctx.save();
  if (ghost) { ctx.globalAlpha = 0.55; ctx.setLineDash([7, 6]); ctx.strokeStyle = p.trace; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(elbowX, elbowY); ctx.lineTo(endX, endY); ctx.stroke(); }
  else {
    drawBakedSprite(ctx, 'arm_base', baseX, baseY, ws.radius(0.16), ws.radius(0.16), { shadow: true });
    drawBakedLimb(ctx, 'arm_link1', baseX, baseY, elbowX, elbowY, ws.radius(0.075), { orientation: 'horizontal' });
    drawBakedLimb(ctx, 'arm_link2', elbowX, elbowY, endX, endY, ws.radius(0.057), { orientation: 'horizontal' });
    drawBakedSprite(ctx, 'arm_gripper', endX, endY, ws.radius(0.11), undefined, { rotation: state.wrist, shadow: true });
    if (state.carried) drawCell(ctx, endX, endY + ws.radius(0.045), ws.radius(0.035), state.carried.hot, state.carried.angle);
  }
  if (ghost) {
    ctx.translate(endX, endY); ctx.rotate(state.wrist); ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(-10, 0); ctx.lineTo(-10, 13); ctx.moveTo(10, 0); ctx.lineTo(10, 13); ctx.stroke();
  }
  ctx.restore();
}

export function renderBattery(ctx: CanvasRenderingContext2D, w: number, h: number, s: BatteryState, theme: ThemeMode, overlay: boolean, predictive: boolean): void {
  const p = getCanvasPalette(theme); const ws = createWorkspace(w, h);
  drawFactory(ctx, w, h, ws, theme, p);
  const packX = ws.px(0.56); const packY = ws.py(0.20); const packW = ws.radius(0.38); const packH = ws.radius(0.32);
  ctx.fillStyle = '#18232b'; ctx.fillRect(packX, packY, packW, packH);
  ctx.strokeStyle = theme === 'dark' ? '#aab7bd' : '#414b51'; ctx.lineWidth = 2; ctx.strokeRect(packX, packY, packW, packH);
  roundedLabel(ctx, '800V BATTERY PACK', packX + packW / 2, packY - 3, packW - 8, p);
  s.cells.forEach((cell, index) => {
    const x = ws.px(cell.x); const y = ws.py(cell.y); const slotW = ws.radius(0.075); const slotH = ws.radius(0.12);
    ctx.save(); ctx.translate(x, y); ctx.rotate(cell.slotAngle);
    ctx.fillStyle = '#11171c'; ctx.fillRect(-slotW / 2, -slotH / 2, slotW, slotH);
    ctx.fillStyle = '#343d43'; ctx.fillRect(-slotW / 2 + 3, -slotH / 2 + 3, slotW - 6, slotH - 6);
    ctx.strokeStyle = cell.jammed ? '#DC2626' : '#77858c'; ctx.lineWidth = 1; ctx.strokeRect(-slotW / 2, -slotH / 2, slotW, slotH);
    if (cell.present) drawCell(ctx, 0, 0, ws.radius(0.032), cell.hot, cell.angle - cell.slotAngle);
    ctx.restore();
    const labelY = y + ws.radius(0.105);
    roundedLabel(ctx, `SLOT ${index + 1} · ${Math.round(cell.heat)}°C · ${cell.hot ? 'HOT' : 'READY'}`, x, labelY, ws.radius(0.18), p);
    ctx.fillStyle = p.hairline; ctx.fillRect(x - ws.radius(0.055), labelY + 7, ws.radius(0.11), 4);
    ctx.fillStyle = cell.heat >= 120 ? '#DC2626' : '#39a9ad'; ctx.fillRect(x - ws.radius(0.055), labelY + 7, ws.radius(0.11) * clamp(cell.heat / 135, 0, 1), 4);
    if (cell.jammed) roundedLabel(ctx, 'JAM · >120N', x, y - ws.radius(0.075), ws.radius(0.15), p);
  });

  const tankX = ws.px(QUENCH.x); const tankY = ws.py(QUENCH.y); const trayX = ws.px(FRESH_TRAY.x); const trayY = ws.py(FRESH_TRAY.y);
  ctx.fillStyle = '#203943'; ctx.fillRect(tankX - ws.radius(0.075), tankY - ws.radius(0.045), ws.radius(0.15), ws.radius(0.095));
  ctx.fillStyle = 'rgba(104,194,205,.65)'; ctx.fillRect(tankX - ws.radius(0.067), tankY - ws.radius(0.036), ws.radius(0.134), ws.radius(0.065));
  ctx.strokeStyle = '#a4e6e8'; ctx.strokeRect(tankX - ws.radius(0.075), tankY - ws.radius(0.045), ws.radius(0.15), ws.radius(0.095));
  roundedLabel(ctx, 'DIELECTRIC QUENCH', tankX, tankY + ws.radius(0.07), ws.radius(0.19), p);
  ctx.fillStyle = '#343d43'; ctx.fillRect(trayX - ws.radius(0.075), trayY - ws.radius(0.04), ws.radius(0.15), ws.radius(0.08));
  ctx.strokeStyle = '#aab7bd'; ctx.strokeRect(trayX - ws.radius(0.075), trayY - ws.radius(0.04), ws.radius(0.15), ws.radius(0.08));
  drawCell(ctx, trayX, trayY, ws.radius(0.027), false, 0);
  roundedLabel(ctx, 'FRESH MODULES', trayX, trayY + ws.radius(0.07), ws.radius(0.16), p);

  for (const bar of batteryLevels[s.level].busbars) {
    const x = ws.px(bar.x); const y = ws.py(bar.y); const bw = ws.radius(bar.w); const bh = Math.max(7, ws.radius(bar.h));
    drawHazardBar(ctx, x, y, bw, bh, p);
    const grad = ctx.createLinearGradient(x, y, x, y + bh); grad.addColorStop(0, '#fff0c2'); grad.addColorStop(.35, '#d9954e'); grad.addColorStop(1, '#70451f');
    ctx.fillStyle = grad; ctx.fillRect(x + 4, y + bh * .2, bw - 8, bh * .6);
    roundedLabel(ctx, '800V COPPER BUSBAR', x + bw / 2, y - bh * 1.8, Math.min(bw, ws.radius(.2)), p);
  }

  const baseX = ws.px(BASE.x); const baseY = ws.py(BASE.y);
  if (overlay) {
    ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = p.trace; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(baseX, baseY, ws.radius(L1 + L2), 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(baseX, baseY, ws.radius(Math.abs(L1 - L2)), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    drawArm(ctx, s, ws, p, true, s.actual, s.elbowSign === 1 ? -1 : 1);
  }
  drawArm(ctx, s, ws, p);
  if (predictive && s.level === 2) {
    const leadX = clamp(s.target.x + (s.target.x - s.actual.x) * 0.2, 0.02, 0.98);
    const leadY = clamp(s.target.y + (s.target.y - s.actual.y) * 0.2, 0.02, 0.98);
    drawArm(ctx, s, ws, p, true, { x: leadX, y: leadY });
  }
  ctx.save(); ctx.strokeStyle = p.trace; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ws.px(s.target.x), ws.py(s.target.y), 6, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  ctx.fillStyle = p.signal; ctx.fillRect(12, h - 37, Math.min(w - 24, 390), 26); ctx.fillStyle = p.signalInk; ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`CONTACT ${Math.round(s.force)} N  ·  INTEGRITY ${Math.round(s.integrity)}%  ·  QUENCHED ${s.quenched}/${s.inserted}`, 20, h - 20);
  if (s.arcFlashTimer > 0 && s.arcFlashPos) { const x = ws.px(s.arcFlashPos.x); const y = ws.py(s.arcFlashPos.y); ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 12, y - 18); ctx.lineTo(x + 3, y - 3); ctx.lineTo(x - 5, y + 1); ctx.lineTo(x + 14, y + 17); ctx.stroke(); }
  if (overlay) {
    const endX = ws.px(s.actual.x); const endY = ws.py(s.actual.y);
    drawVectorArrow(ctx, endX, endY, endX + s.force * 0.12, endY - s.force * 0.08, '#39a9ad', `${Math.round(s.force)} N`);
    const cardW = Math.min(176, w - 24); const cardH = 82; const scopeX = Math.max(12, w - cardW - 12); const scopeY = Math.max(12, h - cardH - 48);
    ctx.fillStyle = p.board; ctx.fillRect(scopeX, scopeY, cardW, cardH); ctx.strokeStyle = p.hairline; ctx.strokeRect(scopeX, scopeY, cardW, cardH);
    ctx.fillStyle = p.ink; ctx.font = 'bold 11px sans-serif'; ctx.fillText('CONTACT FORCE · 120 N', scopeX + 8, scopeY + 15);
    const gx = scopeX + 8; const gy = scopeY + 23; const gw = cardW - 16; const gh = cardH - 32;
    ctx.fillStyle = theme === 'dark' ? '#202a31' : '#e6ecee'; ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = '#DC2626'; ctx.setLineDash([4, 3]); const thresholdY = gy + gh * .25; ctx.beginPath(); ctx.moveTo(gx, thresholdY); ctx.lineTo(gx + gw, thresholdY); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = p.trace; ctx.lineWidth = 1.5; ctx.beginPath();
    s.scope.forEach((value, i) => { const x = gx + (i / Math.max(1, s.scope.length - 1)) * gw; const y = gy + gh - clamp(value, 0, 1) * gh; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.stroke();
  }
}
