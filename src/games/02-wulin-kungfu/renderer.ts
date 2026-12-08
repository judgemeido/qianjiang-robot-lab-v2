import type { ThemeMode } from '../../core/game-contract';
import type { CameraRig } from '../../core/canvas-engine';
import { drawAngleArc, drawHatchRect, drawRobotLink, drawVectorArrow, getCanvasPalette, solve2LinkIK } from '../../core/schematic-draw';
import { drawBakedLimb, drawBakedSprite, drawSceneBackdrop, fillPbrTexture } from '../../core/asset-loader';
import type { WulinState } from './simulation';

const BADGE = 'rgba(22,22,22,0.84)';

export function renderWulin(ctx: CanvasRenderingContext2D, w: number, h: number, s: WulinState, theme: ThemeMode, camera: CameraRig): void {
  ctx.fillStyle = theme === 'dark' ? '#181A1B' : '#D9E7E7';
  ctx.fillRect(0, 0, w, h);
  drawSceneBackdrop(ctx, w, h, 'wulin-kungfu', theme, { scrimAlpha: theme === 'dark' ? 0.45 : 0.14, vignette: true });

  const deck = h * 0.77;
  const center = w * 0.5;
  const scale = Math.min(w * 0.28, 180);
  const sx = (x: number) => center + x * scale;
  const platformX = w * 0.12;
  const platformW = w * 0.76;
  const deckH = 25;

  // Water shimmer remains below the floating deck.
  ctx.save();
  for (let row = 0; row < 7; row += 1) {
    const y = deck + 35 + row * 13;
    ctx.beginPath();
    for (let x = platformX - 24; x <= platformX + platformW + 24; x += 8) {
      const yy = y + Math.sin(x * 0.024 + row * 1.3 + s.time * 0.7) * 3;
      if (x === platformX - 24) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = theme === 'dark' ? 'rgba(184,222,224,.24)' : 'rgba(22,72,84,.28)';
    ctx.lineWidth = row % 2 ? 1 : 1.5;
    ctx.stroke();
  }
  ctx.restore();

  // Stone subframe and textured timber deck; flat fills keep a clean fallback before assets load.
  ctx.fillStyle = '#555B59'; ctx.fillRect(platformX, deck + deckH, platformW, 17);
  fillPbrTexture(ctx, 'granite', platformX, deck + deckH, platformW, 17, { scale: 0.32, tint: 'rgba(60,65,64,.38)', borderColor: 'rgba(22,22,22,.65)' });
  ctx.fillStyle = '#806345'; ctx.fillRect(platformX, deck, platformW, deckH);
  fillPbrTexture(ctx, 'wood', platformX, deck, platformW, deckH, { scale: 0.42, tint: 'rgba(116,77,39,.22)', borderColor: 'rgba(22,22,22,.75)' });
  ctx.strokeStyle = '#161616'; ctx.lineWidth = 2; ctx.strokeRect(platformX, deck, platformW, deckH);
  ctx.fillStyle = 'rgba(22,22,22,.68)'; ctx.fillRect(platformX + 8, deck + 5, 194, 15);
  ctx.fillStyle = '#FFFFFF'; ctx.font = '11px sans-serif'; ctx.fillText('西湖浮台 // 双足载荷测试', platformX + 14, deck + 16);

  // Load cells align directly with simulation foot coordinates.
  for (const foot of [s.footLeft, s.footRight]) {
    const padX = sx(foot) - 17;
    ctx.fillStyle = '#565D60'; ctx.fillRect(padX, deck - 2, 34, 5);
    fillPbrTexture(ctx, 'metal', padX, deck - 2, 34, 5, { scale: 0.28, tint: 'rgba(170,185,188,.34)', borderColor: '#161616' });
    ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 1; ctx.strokeRect(padX + 4, deck - 1, 26, 3);
  }
  for (let i = -10; i <= 10; i += 1) {
    const x = center + i * scale * 0.1;
    ctx.strokeStyle = '#161616'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, deck); ctx.lineTo(x, deck + (i % 5 === 0 ? 9 : 5)); ctx.stroke();
  }

  // Rams sit just inside each deck edge; the right baked unit is mirrored.
  const drawRam = (side: -1 | 1) => {
    ctx.save();
    const x = side < 0 ? platformX + 32 : platformX + platformW - 32;
    const y = deck - 85;
    ctx.fillStyle = BADGE; ctx.fillRect(x - 36, y - 57, 72, 22);
    ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    const force = s.pushDir === side ? s.pushN : (s.upcomingPush?.side === side ? s.upcomingPush.forceN : 0);
    ctx.fillText(`${Math.round(force)} N`, x, y - 42);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x - 29, y - 31, 58, 4);
    const charge = s.upcomingPush?.side === side ? Math.max(0, 1 - s.upcomingPush.eta / 1.2) : (s.pushDir === side ? Math.min(1, s.pushN / 160) : 0);
    ctx.fillStyle = '#FFFA00'; ctx.fillRect(x - 29, y - 31, 58 * charge, 4);
    if (!drawBakedSprite(ctx, 'push_ram', x, y, 86, undefined, { flipX: side > 0, shadow: true })) {
      ctx.fillStyle = '#42494C'; ctx.fillRect(x - 8, y - 38, 16, 66);
      ctx.fillStyle = '#B6C0C1'; ctx.fillRect(x - 13, y - 2, 26, 14);
    }
    if (s.pushDir === side && s.pushN > 0) drawVectorArrow(ctx, x, y, x + side * Math.min(78, s.pushN * 0.35), y, '#FFFA00', undefined, 3);
    ctx.restore();
  };
  drawRam(-1); drawRam(1);

  const hipX = sx(s.comX);
  const hipY = deck - 82 + camera.shake * 0.3;
  const isKick = s.stanceKind === 'kick';
  const lift = s.supportMode === 'left' ? 1 : s.supportMode === 'right' ? -1 : 0;
  // Grounded shadows and rear leg stay in world coordinates; only the upper body tilts.
  const legInfo = (side: -1 | 1) => {
    const hipOffsetX = side * 12;
    let footX = sx(side < 0 ? s.footLeft : s.footRight) - hipX;
    let footY = 78;
    if (lift === side) { footX = side * 38; footY = 36 + Math.sin(s.time * 3) * 5; }
    if (isKick && side === -lift) { footX = side * 72; footY = 37; }
    if (s.stepDir === side) { footX = side * 48; footY = 78; }
    const ik = solve2LinkIK(footX - hipOffsetX, footY, 43, 43, side);
    return { hipOffsetX, footX, footY, kneeX: hipX + hipOffsetX + ik.jointX, kneeY: hipY + ik.jointY, ankleX: hipX + footX, ankleY: hipY + footY };
  };
  const rear = legInfo(1); const front = legInfo(-1); const palette = getCanvasPalette(theme);
  for (const leg of [rear, front]) if (leg.footY >= 70) {
    ctx.fillStyle = 'rgba(0,0,0,.24)'; ctx.beginPath(); ctx.ellipse(leg.ankleX, deck - 2, 19, 4, 0, 0, Math.PI * 2); ctx.fill();
  }
  const drawLeg = (leg: ReturnType<typeof legInfo>) => {
    if (!drawBakedLimb(ctx, 'humanoid_limb_upper', hipX + leg.hipOffsetX, hipY, leg.kneeX, leg.kneeY, 13)) drawRobotLink(ctx, hipX + leg.hipOffsetX, hipY, leg.kneeX, leg.kneeY, 13, palette);
    if (!drawBakedLimb(ctx, 'humanoid_limb_lower', leg.kneeX, leg.kneeY, leg.ankleX, leg.ankleY, 11)) drawRobotLink(ctx, leg.kneeX, leg.kneeY, leg.ankleX, leg.ankleY, 11, palette);
    ctx.fillStyle = '#AAB4B6'; ctx.fillRect(leg.ankleX - 13, leg.ankleY - 5, 27, 9); ctx.fillStyle = '#161616'; ctx.fillRect(leg.ankleX - 13, leg.ankleY + 2, 27, 2);
  };
  drawLeg(rear);
  ctx.save(); ctx.translate(hipX, hipY); ctx.rotate(s.torsoTilt);
  const arm = (side: -1 | 1) => {
    const angle = s.armAngle * side + side * 0.3;
    const ax = side * 20; const ay = -57;
    const ex = ax + Math.sin(angle) * 35; const ey = ay + Math.cos(angle) * 35;
    const wx = ex + Math.sin(angle + 0.2) * 30; const wy = ey + Math.cos(angle + 0.2) * 30;
    if (!drawBakedLimb(ctx, 'humanoid_limb_upper', ax, ay, ex, ey, 12)) drawRobotLink(ctx, ax, ay, ex, ey, 12, palette);
    if (!drawBakedLimb(ctx, 'humanoid_limb_lower', ex, ey, wx, wy, 10)) drawRobotLink(ctx, ex, ey, wx, wy, 10, palette);
    ctx.fillStyle = s.armsEnabled ? '#D8DEDE' : '#777'; ctx.beginPath(); ctx.arc(ax, ay, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = s.tempC >= 85 ? '#DC2626' : '#FFFA00'; ctx.beginPath(); ctx.arc(ex, ey, 3 + Math.min(3, s.tempC / 40), 0, Math.PI * 2); ctx.fill();
    if (!s.armsEnabled) { ctx.strokeStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(ax - 4, ay - 4); ctx.lineTo(ax + 4, ay + 4); ctx.moveTo(ax + 4, ay - 4); ctx.lineTo(ax - 4, ay + 4); ctx.stroke(); }
  };
  arm(1);
  if (!drawBakedSprite(ctx, 'humanoid_torso', 0, -30, 46, 68, { shadow: true })) {
    ctx.fillStyle = '#657174'; ctx.strokeStyle = '#161616'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-17, -62); ctx.lineTo(17, -62); ctx.lineTo(23, -5); ctx.lineTo(-23, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (!drawBakedSprite(ctx, 'humanoid_head', 0, -78, 32, 32, { shadow: true })) {
    ctx.fillStyle = '#AAB4B6'; ctx.strokeStyle = '#161616'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -78, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  arm(-1);
  if (s.taijiGlow > 0.05) { ctx.globalAlpha = s.taijiGlow * 0.45; ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -32, 36 + s.taijiGlow * 10, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
  drawLeg(front);

  const badge = (x: number, y: number, width: number, text: string, color = '#FFFFFF') => {
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = BADGE; ctx.fillRect(x, y, width, 23); ctx.fillStyle = color; ctx.font = 'bold 11px sans-serif'; ctx.fillText(text, x + 8, y + 16);
  };
  badge(16, 12, Math.min(300, w - 32), `QJ-02  西湖武韵  //  ${s.stance || '待命'}`, '#FFFA00');
  badge(16, 39, Math.min(290, w - 32), `稳定 ${Math.round(s.avgStability)}%   温度 ${s.tempC.toFixed(1)}°C   连击 ${s.combo}`);
  ctx.fillStyle = 'rgba(255,255,255,.42)'; ctx.fillRect(16, 67, 190, 4);
  ctx.fillStyle = '#FFFA00'; ctx.fillRect(16, 67, 190 * s.progress, 4);
  if (s.upcomingPush) badge(w * 0.5 - 98, 12, 196, `推力预告 ${Math.round(s.upcomingPush.forceN)} N · ${s.upcomingPush.eta.toFixed(1)} s`, '#FFFA00');

  if (s.overlay) {
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const left = sx(s.footLeft); const right = sx(s.footRight); const zmpY = deck + 40;
    const comX = sx(s.comX); const zmpX = sx(s.zmpX);
    const outside = s.zmpX < s.footLeft || s.zmpX > s.footRight;
    const nearEdge = !outside && Math.min(s.zmpX - s.footLeft, s.footRight - s.zmpX) < 0.035;
    ctx.fillStyle = BADGE; ctx.fillRect(left, zmpY, Math.max(1, right - left), 15);
    ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 2; ctx.strokeRect(left, zmpY, right - left, 15);
    drawHatchRect(ctx, w * 0.08, zmpY, Math.max(0, left - w * 0.08), 15, 'rgba(255,255,255,.7)', 7);
    drawHatchRect(ctx, right, zmpY, Math.max(0, w * 0.92 - right), 15, 'rgba(255,255,255,.7)', 7);
    if (nearEdge) { ctx.fillStyle = '#FFFA00'; ctx.fillRect(left, zmpY, Math.max(0, right - left), 15); }
    if (outside) drawHatchRect(ctx, zmpX - 8, zmpY - 4, 16, 23, '#FFFA00', 5);
    ctx.setLineDash([5, 5]); ctx.strokeStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(comX, hipY - 105); ctx.lineTo(comX, deck + 36); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#FFFA00'; ctx.beginPath(); ctx.moveTo(zmpX, deck + 31); ctx.lineTo(zmpX + 7, deck + 38); ctx.lineTo(zmpX, deck + 45); ctx.lineTo(zmpX - 7, deck + 38); ctx.closePath(); ctx.fill();
    badge(left, zmpY - 25, Math.max(116, right - left), 'ZMP 支撑区', '#FFFA00');
    drawAngleArc(ctx, hipX, hipY - 35, 39, -0.7, -0.7 + s.torsoTilt, '#FFFA00', undefined);
    drawVectorArrow(ctx, hipX, hipY - 72, hipX + Math.sin(s.torsoTilt) * 26, hipY - 72 - Math.cos(s.torsoTilt) * 26, '#FFFFFF', undefined);
    badge(hipX + 42, hipY - 56, 82, `Ldot ${s.Ldot.toFixed(1)}`, '#FFFA00');
    if (s.pushDir && s.pushN > 0) {
      drawVectorArrow(ctx, hipX, hipY - 20, hipX + s.pushDir * Math.min(90, s.pushN * 0.45), hipY - 20, '#FFFA00', undefined);
      badge(hipX + s.pushDir * 42, hipY - 8, 54, `${Math.round(s.pushN)} N`, '#FFFFFF');
    }
    const t = Math.max(0, Math.min(100, s.tempC)) / 100;
    ctx.fillStyle = BADGE; ctx.fillRect(w - 106, deck - 104, 98, 54);
    ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 11px sans-serif'; ctx.fillText(`温度 ${s.tempC.toFixed(1)}°C`, w - 98, deck - 86);
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(w - 98, deck - 77, 80, 7);
    const thresholdX = w - 98 + 80 * 0.85;
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(thresholdX, deck - 81); ctx.lineTo(thresholdX, deck - 66); ctx.stroke();
    ctx.fillStyle = s.tempC >= 85 ? '#DC2626' : '#FFFA00'; ctx.fillRect(w - 98, deck - 77, 80 * t, 7);
    badge(16, h - 32, Math.min(360, w - 32), `ZMP ${s.zmpX.toFixed(2)} m   CoM ${s.comX.toFixed(2)} m   Ldot ${s.Ldot.toFixed(2)}   V 隐藏`, '#FFFA00');
  }
}
