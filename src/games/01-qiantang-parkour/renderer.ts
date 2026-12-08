import type { CanvasPalette } from '../../core/schematic-draw';
import { drawGridBackground, drawHatchRect, drawVectorArrow, drawOscilloscope, solve2LinkIK, drawRobotLink, getCanvasPalette } from '../../core/schematic-draw';
import type { ThemeMode } from '../../core/game-contract';
import type { SimulationState } from './simulation';
import { PARKOUR_LEVELS } from './levels';

export interface RenderOptions {
  theme: ThemeMode;
  showPhysicsOverlay: boolean;
  stiffness: number;
  damping: number;
  compliant: boolean;
  samples: readonly number[];
}

export function renderParkour(ctx: CanvasRenderingContext2D, w: number, h: number, s: SimulationState, o: RenderOptions): void {
  const p: CanvasPalette = getCanvasPalette(o.theme);
  drawGridBackground(ctx, w, h, p, 32, s.x * 0.28, 0);
  const ground = h * 0.77;
  const scale = Math.min(w / 900, 1.1);
  const cam = Math.max(0, s.x - 250);

  ctx.save();
  ctx.strokeStyle = p.mutedInk;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, ground);
  ctx.lineTo(w, ground);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const x = ((i * 190 - cam * 0.35) % (w + 220) + w + 220) % (w + 220) - 110;
    ctx.beginPath();
    ctx.moveTo(x, ground);
    ctx.lineTo(x + 28, ground - 32);
    ctx.lineTo(x + 88, ground - 32);
    ctx.lineTo(x + 118, ground);
    ctx.stroke();
  }

  const domeX = w * 0.76;
  const domeY = h * 0.39;
  const domeRX = Math.min(w * 0.19, 170);
  const domeRY = h * 0.19;
  ctx.strokeStyle = p.hairline;
  ctx.beginPath();
  ctx.ellipse(domeX, domeY + domeRY * 0.55, domeRX, domeRY * 0.52, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 13; i++) {
    const angle = Math.PI + i * Math.PI / 12;
    ctx.beginPath();
    ctx.moveTo(domeX, domeY + domeRY * 0.55);
    ctx.quadraticCurveTo(domeX + Math.cos(angle) * domeRX * 0.45, domeY - domeRY * 0.2,
      domeX + Math.cos(angle) * domeRX, domeY + Math.sin(angle) * domeRY * 0.52);
    ctx.stroke();
  }

  const level = PARKOUR_LEVELS[s.level] ?? PARKOUR_LEVELS[0];
  if (s.level === 2) {
    ctx.strokeStyle = p.trace;
    ctx.beginPath();
    ctx.moveTo((s.tidalX - cam) * scale + w * 0.26, ground + 12);
    for (let x = 0; x < 110; x += 8) {
      const px = (s.tidalX - cam) * scale + w * 0.26 + x;
      ctx.lineTo(px, ground - 28 - Math.sin(x * 0.08 + s.time * 3) * 12);
    }
    ctx.stroke();
    for (let x = 0; x < 90; x += 9) {
      const px = (s.tidalX - cam) * scale + w * 0.26 + x;
      drawHatchRect(ctx, px, ground - 34, 5, 22, p.trace, 4, 45);
    }
  } else {
    ctx.strokeStyle = p.trace;
    ctx.beginPath();
    ctx.moveTo(0, ground - 55);
    for (let x = 0; x <= w; x += 12) ctx.lineTo(x, ground - 55 + Math.sin((x + cam) * 0.025) * 7);
    ctx.stroke();
  }

  for (const ob of level.obstacles) {
    const x = (ob.x - cam) * scale + w * 0.26;
    if (x < -180 || x > w + 100) continue;
    if (ob.kind === 'gap') {
      ctx.fillStyle = p.paper;
      ctx.fillRect(x, ground - 3, ob.width * scale, 18);
      ctx.strokeStyle = p.ink;
      ctx.beginPath();
      ctx.moveTo(x, ground);
      ctx.lineTo(x + ob.width * scale, ground);
      ctx.stroke();
    } else {
      ctx.fillStyle = ob.kind === 'wet' ? p.mint : p.board;
      ctx.fillRect(x, ground - ob.height, ob.width * scale, ob.height);
      ctx.strokeStyle = p.ink;
      ctx.strokeRect(x, ground - ob.height, ob.width * scale, ob.height);
      if (ob.kind === 'wet') {
        drawHatchRect(ctx, x, ground - ob.height, ob.width * scale, ob.height, p.mutedInk, 7, 35);
        ctx.fillStyle = p.ink;
        ctx.font = '11px sans-serif';
        ctx.fillText('μ 0.35', x + 5, ground - ob.height - 5);
      }
    }
  }

  const robotX = w * 0.28;
  const base = ground - s.y * scale - 35 * scale;
  ctx.save();
  ctx.translate(robotX, base);
  ctx.rotate(s.pitch);
  ctx.strokeStyle = p.ink;
  ctx.fillStyle = p.board;
  ctx.lineWidth = 2;
  ctx.fillRect(-31 * scale, -15 * scale, 62 * scale, 25 * scale);
  ctx.strokeRect(-31 * scale, -15 * scale, 62 * scale, 25 * scale);
  ctx.fillRect(16 * scale, -21 * scale, 18 * scale, 12 * scale);
  ctx.strokeRect(16 * scale, -21 * scale, 18 * scale, 12 * scale);
  const phase = s.time * 11;
  for (let i = 0; i < 4; i++) {
    const front = i % 2 === 0;
    const side = i < 2 ? -1 : 1;
    const hipX = (front ? 20 : -22) * scale;
    const hipY = (side < 0 ? -11 : 8) * scale;
    const swing = s.grounded ? Math.sin(phase + (front ? 0 : Math.PI)) * 0.12 : Math.sin(phase) * 0.3;
    const footX = hipX + (front ? 1 : -1) * (24 * scale * Math.sin(swing));
    const footY = ground - base + (s.grounded ? s.compression * scale : 0);
    const ik = solve2LinkIK(footX - hipX, footY - hipY, 24 * scale, 24 * scale, side);
    drawRobotLink(ctx, hipX, hipY, hipX + ik.jointX, hipY + ik.jointY, 5 * scale, p);
    drawRobotLink(ctx, hipX + ik.jointX, hipY + ik.jointY, footX, footY, 4 * scale, p);
  }
  ctx.restore();

  const finish = (level.length - cam) * scale + w * 0.26;
  if (finish < w + 80) {
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(finish, ground - 112, 26, 112);
    ctx.fillStyle = p.signal;
    ctx.fillRect(finish + 3, ground - 108, 20, 23);
    ctx.fillStyle = p.signalInk;
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('FIN', finish + 4, ground - 93);
  }
  if (s.charge > 0) {
    ctx.fillStyle = p.signal;
    ctx.fillRect(robotX - 30, base + 22, 60 * s.charge, 4);
  }
  if (s.hitFlash > 0) {
    ctx.globalAlpha = Math.min(0.55, s.hitFlash * 5);
    ctx.fillStyle = p.signal;
    ctx.fillRect(robotX - 45, base - 46, 90, 58);
    ctx.globalAlpha = 1;
  }
  if (s.eventTime > 0 && s.event) {
    ctx.fillStyle = p.signal;
    ctx.fillRect(robotX - 78, base - 72, 156, 20);
    ctx.fillStyle = p.signalInk;
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(s.event, robotX - 72, base - 58);
  }

  if (o.showPhysicsOverlay) {
    const coilX = robotX;
    const coilY = base + 15;
    ctx.strokeStyle = p.trace;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(coilX, coilY);
    for (let j = 0; j < 8; j++) ctx.lineTo(coilX + (j % 2 ? 7 : -7), coilY + 5 + j * 4);
    ctx.lineTo(coilX, coilY + 38);
    ctx.stroke();
    ctx.fillStyle = p.ink;
    ctx.font = '11px sans-serif';
    ctx.fillText(`SLIP  k ${Math.round(o.stiffness)} N/cm · ζ ${o.damping.toFixed(2)}`, coilX + 14, coilY + 24);
    drawVectorArrow(ctx, robotX + 48, base + 5, robotX + 48, base + 5 - Math.min(100, s.grf / 9), p.trace, `GRF ${Math.round(s.grf)} N`);
    const frictionX = robotX - 44;
    const frictionY = ground + 18;
    ctx.strokeStyle = p.mutedInk;
    ctx.beginPath();
    ctx.moveTo(frictionX - 34, frictionY);
    ctx.lineTo(frictionX, frictionY - 42);
    ctx.lineTo(frictionX + 34, frictionY);
    ctx.stroke();
    ctx.fillText('μN', frictionX - 7, frictionY - 31);
    drawOscilloscope(ctx, w - 178, 18, 160, 58, o.samples, p);
    ctx.fillStyle = p.ink;
    ctx.fillText('GRF / N · 0–900', w - 175, 13);
  }
  ctx.restore();
}
