import type { ThemeMode } from '../../core/game-contract';
import type { CameraRig } from '../../core/canvas-engine';
import {
  drawAngleArc,
  drawGridBackground,
  drawHatchRect,
  drawRobotLink,
  drawVectorArrow,
  getCanvasPalette,
  solve2LinkIK,
} from '../../core/schematic-draw';
import type { WulinState } from './simulation';

export function renderWulin(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: WulinState,
  theme: ThemeMode,
  camera: CameraRig,
): void {
  const p = getCanvasPalette(theme);
  drawGridBackground(ctx, w, h, p, 30, -s.time * 5, 0);
  const deck = h * 0.77;
  const center = w * 0.5;
  const scale = Math.min(w * 0.28, 180);
  const sx = (x: number) => center + x * scale;

  ctx.save();
  ctx.strokeStyle = p.mutedInk;
  ctx.lineWidth = 2;

  // West Lake broken bridge arch
  ctx.beginPath();
  ctx.moveTo(w * 0.04, deck - 48);
  ctx.quadraticCurveTo(w * 0.25, deck - 172, w * 0.43, deck - 48);
  ctx.moveTo(w * 0.04, deck - 48);
  ctx.lineTo(w * 0.43, deck - 48);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.04, deck - 48);
  ctx.quadraticCurveTo(w * 0.18, deck - 112, w * 0.29, deck - 95);
  ctx.stroke();

  // Leifeng Pagoda wireframe
  const towerX = w * 0.78;
  const towerY = deck - 150;
  for (let i = 0; i < 5; i += 1) {
    const y = towerY + i * 25;
    const halfWidth = 42 + i * 10;
    ctx.beginPath();
    ctx.moveTo(towerX - halfWidth, y + 12);
    ctx.lineTo(towerX, y);
    ctx.lineTo(towerX + halfWidth, y + 12);
    ctx.lineTo(towerX + halfWidth - 8, y + 18);
    ctx.lineTo(towerX - halfWidth + 8, y + 18);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(towerX - halfWidth + 8, y + 18);
    ctx.lineTo(towerX - halfWidth + 8, y + 32);
    ctx.moveTo(towerX + halfWidth - 8, y + 18);
    ctx.lineTo(towerX + halfWidth - 8, y + 32);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(towerX, towerY);
  ctx.lineTo(towerX, towerY - 22);
  ctx.stroke();

  // Water contours
  ctx.strokeStyle = p.hairline;
  for (let j = 0; j < 7; j += 1) {
    const yBase = deck + 20 + j * 15;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = yBase + Math.sin(x * 0.025 + j + s.time * 0.65) * 3;
      if (x) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }

  // Floating test platform and ruler
  ctx.fillStyle = p.board;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.fillRect(w * 0.12, deck, w * 0.76, 28);
  ctx.strokeRect(w * 0.12, deck, w * 0.76, 28);
  ctx.fillStyle = p.ink;
  ctx.font = '11px sans-serif';
  ctx.fillText('西湖断桥水上力学台', w * 0.12 + 10, deck + 19);
  for (let i = -10; i <= 10; i += 1) {
    const x = center + i * scale * 0.1;
    ctx.beginPath();
    ctx.moveTo(x, deck);
    ctx.lineTo(x, deck + (i % 5 === 0 ? 11 : 6));
    ctx.stroke();
  }

  // Push rigs
  const drawRig = (side: -1 | 1) => {
    const x = side < 0 ? w * 0.12 : w * 0.88;
    const y = deck - 115;
    const wind = s.upcomingPush?.side === side ? Math.max(0, 1 - s.upcomingPush.eta / 1.2) : 0;
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 4;
    ctx.strokeRect(x - 18, y - 45, 36, 90);
    ctx.beginPath();
    ctx.moveTo(x, y - 40);
    ctx.lineTo(x + side * (42 + wind * 35), y - 40);
    ctx.stroke();
    ctx.fillStyle = p.board;
    ctx.fillRect(x + side * 32 - 9, y - 50, 18, 20);
    ctx.strokeRect(x + side * 32 - 9, y - 50, 18, 20);
    ctx.fillStyle = p.signal;
    ctx.fillRect(x - 34, y - 82, 68, 25);
    ctx.fillStyle = p.signalInk;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${s.upcomingPush?.side === side ? Math.round(s.upcomingPush.forceN) : Math.round(s.pushN)} N`, x, y - 65);
    ctx.textAlign = 'left';
    if (s.pushDir === side && s.pushN > 0) {
      drawVectorArrow(
        ctx,
        x + side * 25,
        y - 5,
        x + side * (25 + Math.min(80, s.pushN * 0.35)),
        y - 5,
        p.magenta,
        undefined,
        3,
      );
    }
  };
  drawRig(-1);
  drawRig(1);

  // Articulated humanoid
  const hipX = sx(s.comX);
  const hipY = deck - 94 + camera.shake * 0.3;
  const torsoLength = 61;
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(s.torsoTilt);
  const shoulderY = -torsoLength;
  drawRobotLink(ctx, 0, 0, 0, shoulderY, 17, p, { jointRadius: 9 });
  ctx.fillStyle = p.board;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.fillRect(-14, shoulderY - 30, 28, 26);
  ctx.strokeRect(-14, shoulderY - 30, 28, 26);
  ctx.fillStyle = p.ink;
  ctx.fillRect(-8, shoulderY - 19, 16, 5);
  ctx.beginPath();
  ctx.moveTo(-18, shoulderY + 2);
  ctx.lineTo(18, shoulderY + 2);
  ctx.stroke();

  if (s.taijiGlow > 0.05) {
    ctx.save();
    ctx.globalAlpha = s.taijiGlow * 0.35;
    ctx.strokeStyle = p.trace;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -26, 35 + s.taijiGlow * 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const isKick = s.stanceKind === 'kick';
  const lift = s.supportMode === 'left' ? 1 : s.supportMode === 'right' ? -1 : 0;
  for (const side of [-1, 1] as const) {
    const hipOffsetX = side * 12;
    const hipOffsetY = 0;
    let footX = sx(side < 0 ? s.footLeft : s.footRight) - hipX;
    let footY = 78;
    if (lift === side) {
      footX = side * 38;
      footY = 36 + Math.sin(s.time * 3) * 5;
    }
    if (isKick && side === -lift) {
      footX = side * 72;
      footY = 37;
    }
    if (s.stepDir === side) {
      footX = side * 48;
      footY = 78;
    }
    const ik = solve2LinkIK(footX - hipOffsetX, footY - hipOffsetY, 42, 42, side);
    drawRobotLink(ctx, hipOffsetX, hipOffsetY, hipOffsetX + ik.jointX, hipOffsetY + ik.jointY, 8, p, { jointRadius: 5 });
    drawRobotLink(ctx, hipOffsetX + ik.jointX, hipOffsetY + ik.jointY, footX, footY, 7, p, { jointRadius: 4 });
    ctx.beginPath();
    ctx.moveTo(footX - 13, footY);
    ctx.lineTo(footX + 12, footY);
    ctx.stroke();
  }

  for (const side of [-1, 1] as const) {
    const armX = side * 20;
    const armY = shoulderY + 4;
    const angle = s.armAngle * side + side * 0.3;
    const elbowX = armX + Math.sin(angle) * 35;
    const elbowY = armY + Math.cos(angle) * 35;
    const wristX = elbowX + Math.sin(angle + 0.2) * 30;
    const wristY = elbowY + Math.cos(angle + 0.2) * 30;
    drawRobotLink(ctx, armX, armY, elbowX, elbowY, 7, p, { jointRadius: 5 });
    drawRobotLink(ctx, elbowX, elbowY, wristX, wristY, 6, p, { jointRadius: 4 });
    if (!s.armsEnabled) {
      ctx.strokeStyle = p.mutedInk;
      ctx.strokeRect(armX - 7, armY - 7, 14, 14);
      ctx.beginPath();
      ctx.moveTo(armX - 5, armY - 5);
      ctx.lineTo(armX + 5, armY + 5);
      ctx.moveTo(armX + 5, armY - 5);
      ctx.lineTo(armX - 5, armY + 5);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.restore();

  // Compact HUD
  ctx.fillStyle = p.ink;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('// QJ-02  西湖平衡试验', 18, 25);
  ctx.font = '12px sans-serif';
  ctx.fillText(`${s.stance}  ·  ${Math.round(s.progress * 100)}%`, 18, 46);
  ctx.fillStyle = p.mutedInk;
  ctx.fillText(`稳定 ${Math.round(s.avgStability)}%   温度 ${s.tempC.toFixed(1)}°C   连击 ${s.combo}`, 18, 65);
  ctx.fillStyle = p.hairline;
  ctx.fillRect(18, 76, 150, 5);
  ctx.fillStyle = p.signal;
  ctx.fillRect(18, 76, 150 * s.progress, 5);
  if (s.upcomingPush) {
    ctx.fillStyle = p.signal;
    ctx.fillRect(w * 0.5 - 90, 24, 180, 28);
    ctx.fillStyle = p.signalInk;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`侧推预告 ${s.upcomingPush.forceN} N · ${s.upcomingPush.eta.toFixed(1)} s`, w * 0.5, 43);
    ctx.textAlign = 'left';
  }

  if (s.overlay) {
    const left = sx(s.footLeft);
    const right = sx(s.footRight);
    const zmpY = deck + 39;
    ctx.fillStyle = p.board;
    ctx.fillRect(left, zmpY, right - left, 14);
    ctx.strokeStyle = p.trace;
    ctx.lineWidth = 2;
    ctx.strokeRect(left, zmpY, right - left, 14);
    drawHatchRect(ctx, w * 0.08, zmpY, Math.max(0, left - w * 0.08), 14, p.dangerHatch, 7);
    drawHatchRect(ctx, right, zmpY, Math.max(0, w * 0.92 - right), 14, p.dangerHatch, 7);
    for (const x of [left, right]) {
      ctx.beginPath();
      ctx.moveTo(x, zmpY - 5);
      ctx.lineTo(x, zmpY + 20);
      ctx.stroke();
    }
    const comX = sx(s.comX);
    const zmpX = sx(s.zmpX);
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(comX, hipY - 105);
    ctx.lineTo(comX, deck + 36);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = p.magenta;
    ctx.beginPath();
    ctx.moveTo(zmpX, deck + 31);
    ctx.lineTo(zmpX + 7, deck + 38);
    ctx.lineTo(zmpX, deck + 45);
    ctx.lineTo(zmpX - 7, deck + 38);
    ctx.closePath();
    ctx.fill();
    const near = s.margin < 0.04;
    const outside = s.zmpX < s.footLeft || s.zmpX > s.footRight;
    if (near && !outside) {
      ctx.fillStyle = p.signal;
      ctx.fillRect(zmpX - 4, deck + 34, 8, 8);
      ctx.fillStyle = p.signalInk;
      ctx.fillRect(zmpX - 2, deck + 36, 4, 4);
    }
    if (outside) drawHatchRect(ctx, zmpX - 10, deck + 28, 20, 20, p.magenta, 5);
    drawAngleArc(ctx, hipX, hipY - 35, 39, -0.7, -0.7 + s.torsoTilt, p.trace, `L̇ ${s.Ldot.toFixed(1)}`);
    drawVectorArrow(
      ctx,
      hipX,
      hipY - 72,
      hipX + Math.sin(s.torsoTilt) * 26,
      hipY - 72 - Math.cos(s.torsoTilt) * 26,
      p.trace,
    );

    const bx = Math.min(w - 92, hipX + 105);
    const by = deck - 85;
    const temperatureRatio = clampTemp(s.tempC) / 100;
    ctx.strokeStyle = p.hairline;
    ctx.strokeRect(bx, by, 16, 84);
    ctx.fillStyle = s.tempC >= 85 ? p.magenta : p.signal;
    ctx.fillRect(bx + 2, by + 82 - temperatureRatio * 80, 12, temperatureRatio * 80);
    ctx.strokeStyle = p.magenta;
    ctx.beginPath();
    ctx.moveTo(bx - 4, by + 14);
    ctx.lineTo(bx + 21, by + 14);
    ctx.stroke();
    ctx.fillStyle = p.ink;
    ctx.font = '10px sans-serif';
    ctx.fillText(`${s.tempC.toFixed(0)}°C / 85`, bx + 23, by + 18);
    ctx.fillText('ZMP 支撑区', left, zmpY + 31);
  }
}

function clampTemp(value: number): number {
  return Math.max(0, Math.min(100, value));
}
