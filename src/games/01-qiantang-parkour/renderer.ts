import type { CanvasPalette } from '../../core/schematic-draw';
import { drawGridBackground, drawHatchRect, drawVectorArrow, drawOscilloscope, solve2LinkIK, drawRobotLink, getCanvasPalette } from '../../core/schematic-draw';
import { drawBakedLimb, drawBakedSprite, drawSceneBackdrop, fillPbrTexture } from '../../core/asset-loader';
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
  const ground = h * 0.77;
  const scale = Math.min(w / 900, 1.1);
  const level = PARKOUR_LEVELS[s.level] ?? PARKOUR_LEVELS[0];
  const cam = Math.max(0, s.x - 250);
  const worldX = (x: number) => (x - cam) * scale + w * 0.26;
  const parallaxX = Math.max(-1, Math.min(1, cam / Math.max(1, level.length) * 1.8 - 0.9));
  ctx.save();
  const scenic = drawSceneBackdrop(ctx, w, h, 'qiantang-parkour', o.theme, {
    parallaxX, scrimAlpha: o.theme === 'dark' ? 0.48 : 0.18, vignette: true,
  });
  if (!scenic) {
    drawGridBackground(ctx, w, h, p, 32, s.x * 0.28, 0);
    ctx.strokeStyle = p.mutedInk; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, ground); ctx.lineTo(w, ground); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const x = ((i * 190 - cam * 0.35) % (w + 220) + w + 220) % (w + 220) - 110;
      ctx.beginPath(); ctx.moveTo(x, ground); ctx.lineTo(x + 28, ground - 32); ctx.lineTo(x + 88, ground - 32); ctx.lineTo(x + 118, ground); ctx.stroke();
    }
    const dx = w * 0.76, dy = h * 0.39, rx = Math.min(w * 0.19, 170), ry = h * 0.19;
    ctx.strokeStyle = p.hairline; ctx.beginPath(); ctx.ellipse(dx, dy + ry * 0.55, rx, ry * 0.52, 0, Math.PI, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 13; i++) { const a = Math.PI + i * Math.PI / 12; ctx.beginPath(); ctx.moveTo(dx, dy + ry * 0.55); ctx.quadraticCurveTo(dx + Math.cos(a) * rx * 0.45, dy - ry * 0.2, dx + Math.cos(a) * rx, dy + Math.sin(a) * ry * 0.52); ctx.stroke(); }
  }

  const concreteTint = o.theme === 'dark' ? 'rgba(15,20,28,0.35)' : 'rgba(220,228,232,0.12)';
  const gaps = level.obstacles.filter((ob) => ob.kind === 'gap');
  const deckY = ground;
  const drawDeck = (x: number, width: number) => {
    if (width <= 0) return;
    if (!fillPbrTexture(ctx, 'concrete', x, deckY, width, h - deckY, { scale: 0.35, offsetX: -cam * scale, tint: concreteTint, borderColor: '#161616' })) { ctx.fillStyle = p.board; ctx.fillRect(x, deckY, width, h - deckY); }
    ctx.fillStyle = o.theme === 'dark' ? '#AEB6B8' : '#E3E7E5'; ctx.fillRect(x, deckY, width, 3);
    ctx.fillStyle = 'rgba(10,14,18,0.22)'; ctx.fillRect(x, deckY + 3, width, 5);
  };
  let cursor = 0;
  for (const gap of gaps) {
    const gx = worldX(gap.x), gw = gap.width * scale;
    drawDeck(cursor, Math.max(0, gx - cursor));
    // Open chasm reveals river and cut concrete faces.
    const water = ctx.createLinearGradient(0, ground, 0, h);
    water.addColorStop(0, 'rgba(36,112,126,0.82)'); water.addColorStop(1, 'rgba(10,39,52,0.96)');
    ctx.fillStyle = water; ctx.fillRect(gx, ground, gw, h - ground);
    ctx.fillStyle = '#778184'; ctx.fillRect(gx, ground, 4, Math.max(12, h - ground)); ctx.fillRect(gx + gw - 4, ground, 4, Math.max(12, h - ground));
    ctx.strokeStyle = 'rgba(211,237,235,0.75)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let px = gx; px <= gx + gw; px += 6) { const py = ground + 12 + Math.sin(px * 0.06 + s.time * 2) * 2; if (px === gx) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.stroke();
    cursor = gx + gw;
  }
  drawDeck(cursor, w - cursor);

  // River line / pursuing tidal bore, kept behind obstacles and robot.
  const surgeX = s.level === 2 ? worldX(s.tidalX) : 0;
  const waveLeft = s.level === 2 ? surgeX : 0;
  const waveRight = s.level === 2 ? Math.min(w, surgeX + Math.max(180, w * 0.42)) : w;
  ctx.save(); ctx.beginPath(); ctx.rect(waveLeft, ground - 94, Math.max(0, waveRight - waveLeft), 104); ctx.clip();
  for (let layer = 0; layer < 3; layer++) {
    ctx.beginPath();
    for (let x = waveLeft; x <= waveRight; x += 7) { const y = ground - 38 - layer * 14 + Math.sin(x * 0.035 + s.time * (2.5 + layer * 0.4)) * (5 + layer * 2); if (x === waveLeft) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.lineTo(waveRight, ground + 8); ctx.lineTo(waveLeft, ground + 8); ctx.closePath(); ctx.fillStyle = ['rgba(132,190,190,0.22)','rgba(188,218,211,0.28)','rgba(226,239,232,0.33)'][layer]; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(240,250,244,0.82)'; ctx.lineWidth = 2;
  for (let x = waveLeft; x < waveRight; x += 31) { const y = ground - 48 + Math.sin(x * 0.035 + s.time * 3) * 8; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 9, y - 5, x + 19, y + 1); ctx.stroke(); }
  for (let i = 0; i < 24; i++) { const seed = i * 37.17; const x = waveLeft + ((seed + s.time * (18 + i % 5) * 9) % Math.max(1, waveRight - waveLeft)); const y = ground - 21 - ((i * 13) % 47) + Math.sin(s.time * 5 + i) * 3; ctx.fillStyle = `rgba(245,250,244,${0.3 + (i % 4) * 0.13})`; ctx.beginPath(); ctx.arc(x, y, 1 + i % 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();

  for (const ob of level.obstacles) {
    const x = worldX(ob.x), ow = ob.width * scale;
    if (x < -180 || x > w + 100) continue;
    if (ob.kind === 'gap') continue;
    if (ob.kind === 'wet') {
      const y = ground - ob.height;
      if (!fillPbrTexture(ctx, 'moss', x, y, ow, ob.height, { scale: 0.3, offsetX: -cam * scale, tint: 'rgba(16,80,70,0.28)' })) { ctx.fillStyle = p.mint; ctx.fillRect(x, y, ow, ob.height); drawHatchRect(ctx, x, y, ow, ob.height, p.mutedInk, 7, 35); }
      ctx.fillStyle = 'rgba(221,250,235,0.82)'; ctx.fillRect(x, y, ow, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.24)'; ctx.fillRect(x + 4, y + 4, Math.max(0, ow - 8), 1);
      ctx.fillStyle = o.theme === 'dark' ? '#161616' : '#161616'; ctx.fillRect(x + 4, y - 19, 57, 16); ctx.fillStyle = '#FFFA00'; ctx.font = 'bold 10px sans-serif'; ctx.fillText('μ 0.35', x + 9, y - 7);
    } else if (ob.kind === 'step') {
      const y = ground - ob.height;
      if (!fillPbrTexture(ctx, 'concrete', x, y, ow, ob.height, { scale: 0.35, offsetX: -cam * scale, tint: concreteTint, borderColor: '#161616' })) { ctx.fillStyle = p.board; ctx.fillRect(x, y, ow, ob.height); ctx.strokeStyle = p.ink; ctx.strokeRect(x + 0.5, y + 0.5, ow - 1, ob.height - 1); }
      ctx.fillStyle = '#D5DBD9'; ctx.fillRect(x, y, ow, 3); ctx.fillStyle = 'rgba(10,14,18,0.28)'; ctx.fillRect(x, y + 3, ow, 5);
    } else {
      ctx.save(); ctx.strokeStyle = 'rgba(223,246,241,0.42)'; ctx.lineWidth = 1;
      for (let j = 0; j < 5; j++) { const sy = ground - 24 - j * 11 + Math.sin(s.time * 5 + j) * 4; ctx.beginPath(); ctx.moveTo(x - 34 - j * 9, sy); ctx.quadraticCurveTo(x + ow * 0.5, sy - 9, x + ow + 36 + j * 8, sy + 2); ctx.stroke(); }
      if (s.gustActive) { ctx.fillStyle = '#FFFA00'; ctx.beginPath(); ctx.moveTo(x + ow / 2, ground - ob.height - 12); ctx.lineTo(x + ow / 2 + 8, ground - ob.height + 2); ctx.lineTo(x + ow / 2 - 8, ground - ob.height + 2); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
  }

  // Finish gantry with checkered signal panels.
  const finish = worldX(level.length);
  if (finish < w + 80) {
    ctx.fillStyle = '#333B3E'; ctx.fillRect(finish, ground - 118, 8, 118); ctx.fillRect(finish + 100, ground - 118, 8, 118); ctx.fillRect(finish, ground - 121, 108, 8);
    ctx.fillStyle = '#FFFA00'; ctx.fillRect(finish + 8, ground - 113, 92, 25);
    ctx.fillStyle = '#161616'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('FINISH', finish + 29, ground - 96);
    for (let i = 0; i < 8; i++) { ctx.fillStyle = (i + Math.floor(i / 2)) % 2 ? '#F4F5F2' : '#161616'; ctx.fillRect(finish + 8 + i * 11.5, ground - 84, 11.5, 14); }
  }

  const robotX = w * 0.28;
  const base = ground - s.y * scale - (34 - (s.grounded ? s.compression * 14 : 0)) * scale;
  const supportY = s.grounded ? ground - s.y * scale : ground;
  const bodyW = 84 * scale, bodyH = bodyW * 144 / 256;
  const robotOverGap = gaps.some((gap) => s.x > gap.x && s.x < gap.x + gap.width);
  const shadowLift = Math.max(0, Math.min(1, s.y / 150));
  if (!robotOverGap) { ctx.fillStyle = `rgba(8,15,18,${0.25 - shadowLift * 0.16})`; ctx.beginPath(); ctx.ellipse(robotX, supportY + 2, 32 * scale * (1 - shadowLift * 0.38), 6 * scale * (1 - shadowLift * 0.25), 0, 0, Math.PI * 2); ctx.fill(); }
  const legs = [
    { front: false, rear: true }, { front: true, rear: true },
    { front: false, rear: false }, { front: true, rear: false },
  ];
  const phase = s.time * 11;
  const drawLeg = (front: boolean, rear: boolean) => {
    const localX = (front ? 24 : -24) * scale;
    const localY = (rear ? 2 : 5) * scale;
    const cosPitch = Math.cos(s.pitch), sinPitch = Math.sin(s.pitch);
    const hipX = robotX + localX * cosPitch - localY * sinPitch;
    const hipY = base + localX * sinPitch + localY * cosPitch;
    const swing = s.grounded ? Math.sin(phase + (front ? 0 : Math.PI)) * 0.12 : Math.sin(phase) * 0.3;
    const fx = hipX + (front ? 1 : -1) * 20 * scale * Math.sin(swing);
    const fy = s.grounded ? ground - s.y * scale : base + (34 - Math.max(-8, Math.min(10, s.vy * 0.015))) * scale + Math.cos(phase + (front ? 0 : Math.PI)) * 6 * scale;
    const l1 = 27 * scale, l2 = 27 * scale;
    let dx = fx - hipX, dy = fy - hipY;
    const distance = Math.hypot(dx, dy), maxReach = 0.96 * (l1 + l2);
    if (distance > maxReach) { const ratio = maxReach / distance; dx *= ratio; dy *= ratio; }
    const targetX = hipX + dx, targetY = hipY + dy;
    const ik = solve2LinkIK(dx, dy, l1, l2, front ? -1 : 1);
    const kx = hipX + ik.jointX, ky = hipY + ik.jointY;
    const alpha = rear ? 0.78 : 1;
    const thigh = drawBakedLimb(ctx, 'quad_thigh_side', hipX, hipY, kx, ky, 17 * scale, { alpha });
    if (!thigh) drawRobotLink(ctx, hipX, hipY, kx, ky, 5 * scale, p);
    const shin = drawBakedLimb(ctx, 'quad_shin_side', kx, ky, targetX, targetY, 14 * scale, { alpha });
    if (!shin) drawRobotLink(ctx, kx, ky, targetX, targetY, 4 * scale, p);
  };
  ctx.save();
  for (const leg of legs.slice(0, 2)) drawLeg(leg.front, leg.rear);
  const bodyDrawn = drawBakedSprite(ctx, 'quad_body_side', robotX, base, bodyW, undefined, { rotation: s.pitch, shadow: true });
  if (!bodyDrawn) { ctx.save(); ctx.translate(robotX, base); ctx.rotate(s.pitch); ctx.fillStyle = p.board; ctx.strokeStyle = p.ink; ctx.lineWidth = 2; ctx.fillRect(-31 * scale, -15 * scale, 62 * scale, 25 * scale); ctx.strokeRect(-31 * scale, -15 * scale, 62 * scale, 25 * scale); ctx.fillRect(16 * scale, -21 * scale, 18 * scale, 12 * scale); ctx.strokeRect(16 * scale, -21 * scale, 18 * scale, 12 * scale); ctx.restore(); }
  for (const leg of legs.slice(2)) drawLeg(leg.front, leg.rear);
  if (s.charge > 0 || s.preloaded) { ctx.strokeStyle = `rgba(255,250,0,${0.55 + 0.35 * Math.sin(s.time * 12)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(robotX, base - 2, bodyW * 0.58, bodyH * 0.62, 0, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#161616'; ctx.fillRect(robotX - 31 * scale, base + bodyH * 0.58, 62 * scale, 5); ctx.fillStyle = '#FFFA00'; ctx.fillRect(robotX - 30 * scale, base + bodyH * 0.58 + 1, 60 * scale * s.charge, 3); }
  if (s.landingPulse > 0 || s.hitFlash > 0) {
    const intensity = Math.max(s.landingPulse / 0.18, s.hitFlash / 0.12);
    ctx.strokeStyle = `rgba(255,250,0,${Math.min(0.9, intensity)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(robotX, ground - 2, 20 + (1 - intensity) * 45, 5 + (1 - intensity) * 12, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 12; i++) { const a = i * 2.399 + s.x * 0.013; const r = 12 + (1 - intensity) * 34 + (i % 4) * 3; const px = robotX + Math.cos(a) * r; const py = ground - 5 - Math.abs(Math.sin(a)) * r * 0.6 - (1 - intensity) * (i % 5) * 3; ctx.fillStyle = `rgba(232,240,227,${Math.min(0.8, intensity)})`; ctx.fillRect(px, py, 2, 2); }
  }
  if (s.hitFlash > 0) { ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(robotX, base, 45 + (0.12 - s.hitFlash) * 160, 0, Math.PI * 2); ctx.stroke(); }
  if (s.eventTime > 0 && s.event) { ctx.fillStyle = o.theme === 'dark' ? '#FFFA00' : '#161616'; ctx.fillRect(robotX - 83, base - 72, 166, 22); ctx.fillStyle = o.theme === 'dark' ? '#161616' : '#FFFA00'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(s.event, robotX, base - 57, 156); ctx.textAlign = 'start'; }
  ctx.restore();

  if (o.showPhysicsOverlay) {
    const cardFill = o.theme === 'dark' ? 'rgba(20,24,26,0.9)' : 'rgba(248,249,246,0.92)';
    const cardStroke = o.theme === 'dark' ? 'rgba(255,250,0,0.65)' : 'rgba(22,22,22,0.55)';
    const pill = (x: number, y: number, width: number, height: number) => { ctx.fillStyle = cardFill; ctx.fillRect(x, y, width, height); ctx.strokeStyle = cardStroke; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1); };
    const coilX = robotX, coilY = base + 12;
    ctx.strokeStyle = p.trace; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(coilX, coilY); for (let j = 0; j < 8; j++) ctx.lineTo(coilX + (j % 2 ? 7 : -7), coilY + 5 + j * 4); ctx.lineTo(coilX, coilY + 38); ctx.stroke();
    pill(coilX + 12, coilY + 4, 174, 31); ctx.fillStyle = p.ink; ctx.font = 'bold 10px sans-serif'; ctx.fillText(`SLIP  k ${Math.round(o.stiffness)} N/cm  ζ ${o.damping.toFixed(2)}`, coilX + 19, coilY + 23);
    const grfLabel = `GRF ${Math.round(s.grf)} N`; const arrowX = robotX + 48, arrowY1 = base + 5, arrowY2 = base + 5 - Math.min(100, s.grf / 9); pill(arrowX + 4, arrowY2 - 19, 88, 19); drawVectorArrow(ctx, arrowX, arrowY1, arrowX, arrowY2, p.trace, grfLabel);
    const frictionX = robotX - 44, frictionY = ground + 18; ctx.strokeStyle = p.trace; ctx.beginPath(); ctx.moveTo(frictionX - 34, frictionY); ctx.lineTo(frictionX, frictionY - 42); ctx.lineTo(frictionX + 34, frictionY); ctx.stroke();
    pill(frictionX - 34, frictionY - 43, 68, 20); ctx.fillStyle = p.ink; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`μN ${Math.round(s.wetSlip * s.grf)}N`, frictionX, frictionY - 30); ctx.textAlign = 'start';
    const sx = w - 184, sy = 18; pill(sx - 5, sy - 5, 174, 83); drawOscilloscope(ctx, sx, sy + 15, 160, 52, o.samples, p); ctx.fillStyle = p.ink; ctx.font = 'bold 10px sans-serif'; ctx.fillText('GRF / N   0–900', sx, sy + 9);
  }
  ctx.restore();
}
