import {
  drawGridBackground,
  drawHatchRect,
  drawLandmarkBackdrop,
  drawOscilloscope,
  drawRobotLink,
  drawVectorArrow,
  getCanvasPalette,
} from '../../core/schematic-draw';
import type { ThemeMode } from '../../core/game-contract';
import { batteryLevels, BASE, FRESH_TRAY, L1, L2, QUENCH } from './levels';
import { solveArm, type BatteryState } from './simulation';

interface Workspace {
  scale: number;
  ox: number;
  oy: number;
  px(x: number): number;
  py(y: number): number;
  radius(r: number): number;
}

function createWorkspace(w: number, h: number): Workspace {
  const scale = Math.min(w, h) * 0.86;
  const ox = (w - scale) / 2;
  const oy = (h - scale) / 2;
  return {
    scale,
    ox,
    oy,
    px: (x) => ox + x * scale,
    py: (y) => oy + y * scale,
    radius: (r) => r * scale,
  };
}

function drawArm(
  ctx: CanvasRenderingContext2D,
  state: BatteryState,
  ws: Workspace,
  p: ReturnType<typeof getCanvasPalette>,
  ghost = false,
  elbowSign = state.elbowSign,
): void {
  const pose = solveArm(state, state.actual, elbowSign);
  const baseX = ws.px(BASE.x);
  const baseY = ws.py(BASE.y);
  const elbowX = ws.px(BASE.x + pose.jointX);
  const elbowY = ws.py(BASE.y - pose.jointY);
  const endX = ws.px(state.actual.x);
  const endY = ws.py(state.actual.y);
  ctx.save();
  if (ghost) {
    ctx.setLineDash([7, 6]);
    ctx.globalAlpha = 0.58;
  }
  drawRobotLink(ctx, baseX, baseY, elbowX, elbowY, ghost ? 7 : 15, p, { jointRadius: ghost ? 5 : 11 });
  drawRobotLink(ctx, elbowX, elbowY, endX, endY, ghost ? 5 : 11, p, { jointRadius: ghost ? 4 : 8 });
  ctx.translate(endX, endY);
  ctx.rotate(state.wrist);
  ctx.strokeStyle = ghost ? p.trace : p.ink;
  ctx.lineWidth = ghost ? 2 : 3;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(12, 0);
  ctx.moveTo(-12, 0);
  ctx.lineTo(-12, 14);
  ctx.moveTo(12, 0);
  ctx.lineTo(12, 14);
  ctx.stroke();
  if (state.carried) {
    ctx.fillStyle = state.carried.hot ? '#E74A32' : p.mint;
    ctx.fillRect(-8, 14, 16, 30);
    ctx.strokeStyle = p.ink;
    ctx.strokeRect(-8, 14, 16, 30);
  }
  ctx.restore();
}

export function renderBattery(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: BatteryState,
  theme: ThemeMode,
  overlay: boolean,
  predictive: boolean,
): void {
  const p = getCanvasPalette(theme);
  const ws = createWorkspace(w, h);
  drawGridBackground(ctx, w, h, p, 28);
  drawLandmarkBackdrop(ctx, w, h, 'qiantang-battery', p);

  const baseX = ws.px(BASE.x);
  const baseY = ws.py(BASE.y);
  ctx.fillStyle = p.board;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;

  // The battery pack and its three separately indexed slots.
  ctx.fillRect(ws.px(0.56), ws.py(0.20), ws.radius(0.38), ws.radius(0.32));
  ctx.strokeRect(ws.px(0.56), ws.py(0.20), ws.radius(0.38), ws.radius(0.32));
  ctx.fillStyle = p.ink;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('800V 电池包', ws.px(0.57), ws.py(0.185));
  s.cells.forEach((cell, index) => {
    const x = ws.px(cell.x);
    const y = ws.py(cell.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(cell.slotAngle);
    ctx.strokeStyle = cell.jammed ? '#DC2626' : p.mutedInk;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(-ws.radius(0.045), 0);
    ctx.lineTo(ws.radius(0.045), 0);
    ctx.stroke();
    ctx.setLineDash([]);
    if (cell.present) {
      ctx.fillStyle = cell.hot ? `rgb(230, ${Math.max(45, 180 - cell.heat)}, 40)` : p.mint;
      ctx.fillRect(-ws.radius(0.018), -ws.radius(0.045), ws.radius(0.036), ws.radius(0.09));
      ctx.strokeStyle = p.ink;
      ctx.strokeRect(-ws.radius(0.018), -ws.radius(0.045), ws.radius(0.036), ws.radius(0.09));
    }
    ctx.restore();
    ctx.fillStyle = p.ink;
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`槽 ${index + 1} · ${Math.round(cell.heat)}°C`, x, y + ws.radius(0.068));
    ctx.fillStyle = p.hairline;
    ctx.fillRect(x - 22, y + ws.radius(0.082), 44, 4);
    ctx.fillStyle = cell.heat >= 120 ? '#E74A32' : p.magenta;
    ctx.fillRect(x - 22, y + ws.radius(0.082), 44 * clamp(cell.heat / 135, 0, 1), 4);
    if (cell.jammed) {
      ctx.fillStyle = '#DC2626';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('JAM >120N', x, y - ws.radius(0.058));
    }
  });
  ctx.textAlign = 'left';

  // Cooling tank and fresh-module tray stay visible in every level and state.
  const tankX = ws.px(QUENCH.x);
  const tankY = ws.py(QUENCH.y);
  ctx.fillStyle = '#A8DDE4';
  ctx.fillRect(tankX - ws.radius(0.065), tankY - ws.radius(0.035), ws.radius(0.13), ws.radius(0.09));
  ctx.strokeStyle = p.ink;
  ctx.strokeRect(tankX - ws.radius(0.065), tankY - ws.radius(0.035), ws.radius(0.13), ws.radius(0.09));
  ctx.fillStyle = p.ink;
  ctx.fillText('淬火冷却槽', tankX - ws.radius(0.07), tankY + ws.radius(0.08));
  ctx.fillStyle = p.board;
  ctx.fillRect(ws.px(FRESH_TRAY.x) - ws.radius(0.065), ws.py(FRESH_TRAY.y) - ws.radius(0.035), ws.radius(0.13), ws.radius(0.07));
  ctx.strokeStyle = p.ink;
  ctx.strokeRect(ws.px(FRESH_TRAY.x) - ws.radius(0.065), ws.py(FRESH_TRAY.y) - ws.radius(0.035), ws.radius(0.13), ws.radius(0.07));
  ctx.fillStyle = p.mint;
  ctx.fillRect(ws.px(FRESH_TRAY.x) - ws.radius(0.045), ws.py(FRESH_TRAY.y) - ws.radius(0.022), ws.radius(0.025), ws.radius(0.045));
  ctx.fillStyle = p.ink;
  ctx.fillText('新电芯供料盘', ws.px(FRESH_TRAY.x) - ws.radius(0.07), ws.py(FRESH_TRAY.y) + ws.radius(0.07));

  // Pedestal with encoder marks.
  ctx.fillStyle = p.board;
  ctx.beginPath();
  ctx.arc(baseX, baseY, ws.radius(0.055), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(baseX + Math.cos(a) * ws.radius(0.06), baseY + Math.sin(a) * ws.radius(0.06));
    ctx.lineTo(baseX + Math.cos(a) * ws.radius(0.068), baseY + Math.sin(a) * ws.radius(0.068));
    ctx.stroke();
  }

  for (const bar of batteryLevels[s.level].busbars) {
    const x = ws.px(bar.x);
    const y = ws.py(bar.y);
    const bw = ws.radius(bar.w);
    const bh = ws.radius(bar.h);
    ctx.fillStyle = '#B87942';
    ctx.fillRect(x, y, bw, bh);
    drawHatchRect(ctx, x, y, bw, bh, p.ink, 7);
    ctx.strokeStyle = p.ink;
    ctx.strokeRect(x, y, bw, bh);
    ctx.fillStyle = p.ink;
    ctx.fillText('800V 高压铜母排', x, y - 4);
  }

  // Reach envelope and the alternate elbow solution.
  if (overlay) {
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = p.trace;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(baseX, baseY, ws.radius(L1 + L2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(baseX, baseY, ws.radius(Math.abs(L1 - L2)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawArm(ctx, s, ws, p, true, s.elbowSign === 1 ? -1 : 1);
  }

  drawArm(ctx, s, ws, p);
  if (predictive && s.level === 2) {
    const leadX = clamp(s.target.x + (s.target.x - s.actual.x) * 0.2, 0.02, 0.98);
    const leadY = clamp(s.target.y + (s.target.y - s.actual.y) * 0.2, 0.02, 0.98);
    const saved = { ...s.actual };
    s.actual.x = leadX;
    s.actual.y = leadY;
    drawArm(ctx, s, ws, p, true);
    s.actual.x = saved.x;
    s.actual.y = saved.y;
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = p.trace;
    ctx.beginPath();
    ctx.arc(ws.px(leadX), ws.py(leadY), 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Operator marker and compact live status strip.
  ctx.strokeStyle = p.trace;
  ctx.beginPath();
  ctx.arc(ws.px(s.target.x), ws.py(s.target.y), 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = p.signal;
  ctx.fillRect(12, h - 37, Math.min(w - 24, 390), 26);
  ctx.fillStyle = p.signalInk;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`接触力 ${Math.round(s.force)} N  ·  完整度 ${Math.round(s.integrity)}%  ·  淬火 ${s.quenched}/${s.inserted}`, 20, h - 20);

  if (s.arcFlashTimer > 0 && s.arcFlashPos) {
    const x = ws.px(s.arcFlashPos.x);
    const y = ws.py(s.arcFlashPos.y);
    ctx.strokeStyle = p.signal;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 18);
    ctx.lineTo(x + 3, y - 3);
    ctx.lineTo(x - 5, y + 1);
    ctx.lineTo(x + 14, y + 17);
    ctx.stroke();
  }

  if (overlay) {
    const endX = ws.px(s.actual.x);
    const endY = ws.py(s.actual.y);
    drawVectorArrow(ctx, endX, endY, endX + s.force * 0.12, endY - s.force * 0.08, p.magenta, `${Math.round(s.force)} N`);
    ctx.strokeStyle = p.hairline;
    ctx.beginPath();
    ctx.arc(endX, endY, ws.radius(0.045), -Math.PI * 0.25, Math.PI * 0.25);
    ctx.stroke();
    const scopeX = Math.max(8, w - 178);
    const scopeY = Math.max(8, h - 98);
    drawOscilloscope(ctx, scopeX, scopeY, 164, 66, s.scope, p, { color: p.trace });
    const thresholdY = scopeY + 66 * (0.5 - (120 / 160) * 0.45);
    ctx.strokeStyle = '#DC2626';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(scopeX, thresholdY);
    ctx.lineTo(scopeX + 164, thresholdY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = p.ink;
    ctx.fillText('力传感器 · 120 N', scopeX, scopeY - 5);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
