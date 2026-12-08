import type { ThemeMode } from '../../core/game-contract';
import { drawBakedSprite, drawSceneBackdrop, fillPbrTexture } from '../../core/asset-loader';
import { drawVectorArrow } from '../../core/schematic-draw';
import type { SimState, Vec2 } from './simulation';
import { BALL_RADIUS, ROBOT_RADIUS, predictBallTrajectory } from './simulation';

export function renderSoccer(ctx: CanvasRenderingContext2D, w: number, h: number, s: SimState, theme: ThemeMode, overlay: boolean, aim: { x: number; y: number }, charge: number, autoPilot = true): void {
  const dark = theme === 'dark', px = w * 0.07, py = h * 0.14, pw = w * 0.86, ph = h * 0.75;
  const X = (v: number) => px + v * pw, Y = (v: number) => py + v * ph;
  const line = (pts: readonly Vec2[]) => { ctx.beginPath(); pts.forEach((v, i) => i ? ctx.lineTo(X(v.x), Y(v.y)) : ctx.moveTo(X(v.x), Y(v.y))); ctx.stroke(); };
  const label = (text: string, x: number, y: number, color: string) => { ctx.save(); ctx.font = 'bold 9px sans-serif'; const width = ctx.measureText(text).width + 9; ctx.fillStyle = 'rgba(16,20,24,.88)'; ctx.fillRect(x, y - 10, width, 14); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y - 9.5, width - 1, 13); ctx.fillStyle = color; ctx.fillText(text, x + 4, y); ctx.restore(); };
  ctx.save();
  ctx.fillStyle = dark ? '#121619' : '#1E2428'; ctx.fillRect(0, 0, w, h);
  const backdrop = drawSceneBackdrop(ctx, w, h, 'huanglong-soccer', theme, { scrimAlpha: dark ? 0.68 : 0.56, vignette: true });
  if (!backdrop) {
    ctx.strokeStyle = dark ? 'rgba(237,237,237,.13)' : 'rgba(255,255,255,.17)'; ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(w / 2, py + ph * .52, pw * (.38 + i * .045), ph * (.37 + i * .045), 0, Math.PI, Math.PI * 2); ctx.stroke(); }
  }
  ctx.save(); ctx.globalAlpha = backdrop ? 0.55 : 1;
  fillPbrTexture(ctx, 'concrete', 0, 0, w, h, { scale: .55, tint: dark ? 'rgba(14,18,22,0.58)' : 'rgba(26,32,38,0.42)' });
  ctx.restore();
  // Industrial perimeter scale, kept outside the playable surface.
  ctx.save(); ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 20; i++) { const xx = X(i / 20); ctx.beginPath(); ctx.moveTo(xx, py - 8); ctx.lineTo(xx, py - (i % 2 ? 3 : 1)); ctx.stroke(); if (i % 2 === 0) ctx.fillText(String(i * 5), xx, py - 11); }
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,.48)'; ctx.fillRect(px - 5, py - 5, pw + 10, ph + 10);
  ctx.fillStyle = '#174D2A'; ctx.fillRect(px, py, pw, ph);
  fillPbrTexture(ctx, 'turf', px, py, pw, ph, { scale: .45, tint: 'rgba(18,75,38,0.22)' });
  ctx.save(); ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
  for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? 'rgba(5,35,19,.10)' : 'rgba(137,190,111,.075)'; ctx.fillRect(px + i * pw / 12, py, pw / 12, ph); }
  ctx.restore();
  const chalkW = Math.max(1.4, Math.min(2.2, pw / 500));
  ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.lineWidth = chalkW; ctx.shadowColor = 'rgba(255,255,255,.22)'; ctx.shadowBlur = 3;
  ctx.strokeRect(px + .5, py + .5, pw - 1, ph - 1);
  ctx.beginPath(); ctx.moveTo(X(.5), py); ctx.lineTo(X(.5), py + ph); ctx.stroke();
  ctx.beginPath(); ctx.arc(X(.5), Y(.5), ph * .12, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(X(.5), Y(.5), 2.2, 0, Math.PI * 2); ctx.fill();
  for (const side of [0, 1]) {
    const goalX = X(side), sign = side === 0 ? 1 : -1;
    ctx.strokeRect(side ? goalX - pw * .13 : goalX, Y(.31), pw * .13, ph * .38);
    ctx.strokeRect(side ? goalX - pw * .055 : goalX, Y(.41), pw * .055, ph * .18);
    ctx.fillStyle = 'rgba(220,230,228,.14)'; ctx.fillRect(side ? goalX - pw * .015 : goalX, Y(.37), pw * .015, ph * .26);
    ctx.strokeStyle = 'rgba(220,230,228,.62)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) { const yy = Y(.37 + i * .26 / 6); ctx.beginPath(); ctx.moveTo(goalX, yy); ctx.lineTo(goalX + sign * pw * .045, yy); ctx.stroke(); }
    for (let i = 0; i <= 5; i++) { const xx = goalX + sign * pw * .045 * i / 5; ctx.beginPath(); ctx.moveTo(xx, Y(.37)); ctx.lineTo(xx, Y(.63)); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.lineWidth = chalkW;
    ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fillRect(goalX - (side ? 2 : 0), Y(.37), 3, ph * .26);
    ctx.beginPath(); ctx.arc(X(side ? .89 : .11), Y(.5), 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.lineWidth = chalkW;
  ctx.beginPath(); ctx.arc(X(.08), Y(.08), 9, 0, Math.PI / 2); ctx.stroke(); ctx.beginPath(); ctx.arc(X(.92), Y(.08), 9, Math.PI / 2, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(X(.08), Y(.92), 9, -Math.PI / 2, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(X(.92), Y(.92), 9, Math.PI, Math.PI * 1.5); ctx.stroke();
  ctx.shadowBlur = 0;

  const robotSize = Math.max(28, ROBOT_RADIUS * 2 * Math.min(pw, ph) * 1.45);
  for (const r of s.robots) {
    const rx = X(r.x), ry = Y(r.y), rival = r.team === 1, accent = rival ? '#E5007D' : '#FFFA00';
    ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(rx, ry + robotSize * .24, robotSize * .36, robotSize * .15, 0, 0, Math.PI * 2); ctx.fill();
    const sprite = drawBakedSprite(ctx, rival ? 'quad_top_rival' : 'quad_top_blue', rx, ry, robotSize, robotSize, { rotation: r.facing, shadow: true });
    if (!sprite) { ctx.save(); ctx.translate(rx, ry); ctx.rotate(r.facing); ctx.fillStyle = rival ? '#8F175B' : '#2C79B9'; ctx.strokeStyle = rival ? '#FF66B1' : '#CDEFFF'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-robotSize * .38, -robotSize * .27, robotSize * .76, robotSize * .54, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#EDEDED'; ctx.beginPath(); ctx.arc(robotSize * .22, 0, robotSize * .07, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    if (r.active) {
      ctx.strokeStyle = 'rgba(22,22,22,.8)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(rx, ry, robotSize * .56, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(rx, ry, robotSize * .56, 0, charge > 0 ? Math.PI * 2 * Math.min(1, charge) : Math.PI * 1.72); ctx.stroke();
      ctx.save(); ctx.translate(rx, ry); ctx.rotate(r.facing); ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(robotSize * .55, 0); ctx.lineTo(robotSize * .72, 0); ctx.moveTo(robotSize * .7, -5); ctx.lineTo(robotSize * .8, 0); ctx.lineTo(robotSize * .7, 5); ctx.stroke(); ctx.restore();
    }
    const role = r.role === 'STRIKER' ? '[ATK]' : r.role === 'KEEPER' ? '[GK]' : '[SUP]';
    ctx.save(); ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; const bw = ctx.measureText(role).width + 10, by = ry - robotSize * .58 - 8; ctx.fillStyle = 'rgba(16,20,24,.9)'; ctx.fillRect(rx - bw / 2, by - 10, bw, 15); ctx.strokeStyle = rival ? '#E5007D' : 'rgba(237,237,237,.8)'; ctx.lineWidth = 1; ctx.strokeRect(rx - bw / 2 + .5, by - 9.5, bw - 1, 14); ctx.fillStyle = accent; ctx.fillText(role, rx, by + 1); ctx.restore();
  }
  const b = s.ball, bx = X(b.x), by = Y(b.y), ballDiam = Math.max(15, BALL_RADIUS * 2 * Math.min(pw, ph) * 1.35), now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  for (let i = 0; i < b.trail.length; i++) { const t = (i + 1) / b.trail.length, q = b.trail[i]; ctx.fillStyle = `rgba(255,250,0,${t * .28})`; ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), 1 + t * ballDiam * .12, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(0,0,0,.48)'; ctx.beginPath(); ctx.ellipse(bx, by + ballDiam * .3, ballDiam * .43, ballDiam * .17, 0, 0, Math.PI * 2); ctx.fill();
  const ballSpinAngle = now / 500 + b.spin * now / 900 + Math.atan2(b.vy, b.vx);
  ctx.strokeStyle = 'rgba(22,22,22,.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, by, ballDiam * .7, ballSpinAngle, ballSpinAngle + Math.PI * 1.2); ctx.stroke();
  if (!drawBakedSprite(ctx, 'soccer_ball', bx, by, ballDiam, ballDiam, { rotation: ballSpinAngle, shadow: true })) {
    ctx.fillStyle = '#F4F2E8'; ctx.strokeStyle = '#161616'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx, by, ballDiam * .48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.translate(bx, by); ctx.rotate(ballSpinAngle); ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.moveTo(0, -ballDiam * .16); ctx.lineTo(ballDiam * .15, -ballDiam * .05); ctx.lineTo(ballDiam * .09, ballDiam * .13); ctx.lineTo(-ballDiam * .09, ballDiam * .13); ctx.lineTo(-ballDiam * .15, -ballDiam * .05); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  const active = s.robots.find(r => r.active);
  if (active && (Math.hypot(active.x - b.x, active.y - b.y) < .2 || charge > 0)) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(16,20,24,.9)'; ctx.lineWidth = 7; line(s.previewArc); ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 3; line(s.previewArc);
    ctx.strokeStyle = 'rgba(16,20,24,.8)'; ctx.lineWidth = 5; ctx.setLineDash([5, 6]); line(s.previewTangent); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; line(s.previewTangent); ctx.setLineDash([]);
    if (Math.abs(s.spinAim) > 0.02) {
      const spinGlyph = s.spinAim >= 0 ? '\u21bb' : '\u21ba', spinX = bx + s.spinAim * 24, spinY = by - 14;
      ctx.save(); ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(16,20,24,.95)'; ctx.strokeText(spinGlyph, spinX, spinY);
      ctx.fillStyle = '#FFFA00'; ctx.fillText(spinGlyph, spinX, spinY); ctx.restore();
    }
    ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 2; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo((bx + X(aim.x)) / 2, (by + Y(aim.y)) / 2 - 12, X(aim.x), Y(aim.y)); ctx.stroke(); ctx.setLineDash([]);
  }
  if (overlay) {
    for (const r of s.robots) {
      const ax = X(r.x), ay = Y(r.y);
      const attX = X(r.x + r.attVec.x * .075), attY = Y(r.y + r.attVec.y * .075);
      const repX = X(r.x + r.repVec.x * .05), repY = Y(r.y + r.repVec.y * .05);
      const velX = X(r.x + r.vx * .06), velY = Y(r.y + r.vy * .06);
      drawVectorArrow(ctx, ax, ay, attX, attY, r.team ? '#69BFFF' : '#6BFFD0', undefined, 2); label('ATT', attX + 8, attY - 6, r.team ? '#69BFFF' : '#6BFFD0');
      drawVectorArrow(ctx, ax, ay, repX, repY, '#FF72C2', undefined, 2); label('REP', repX + 8, repY - 6, '#FF72C2');
      drawVectorArrow(ctx, ax, ay, velX, velY, '#FFFFFF', undefined, 2); label('VEL', velX + 8, velY - 6, '#FFFFFF');
      ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(X(r.targetPos.x), Y(r.targetPos.y), 8, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    const blue = s.robots.filter(r => r.team === 0); ctx.strokeStyle = 'rgba(255,250,0,.42)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < blue.length; i++) for (let j = i + 1; j < blue.length; j++) { ctx.beginPath(); ctx.moveTo(X(blue[i].x), Y(blue[i].y)); ctx.lineTo(X(blue[j].x), Y(blue[j].y)); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.setLineDash([6, 5]); for (const v of [.25, .5, .75]) { ctx.beginPath(); ctx.moveTo(X(v), py); ctx.lineTo(X(v), py + ph); ctx.stroke(); } ctx.setLineDash([]);
    const magnus = predictBallTrajectory(b, .9, 24, true), straight = predictBallTrajectory(b, .9, 24, false);
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(16,20,24,.85)'; ctx.setLineDash([3, 5]); line(magnus.points); ctx.strokeStyle = '#FF72C2'; ctx.lineWidth = 2; line(magnus.points);
    ctx.setLineDash([8, 5]); ctx.strokeStyle = 'rgba(16,20,24,.85)'; ctx.lineWidth = 4; line(straight.points); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; line(straight.points); ctx.setLineDash([]);
    label('MAGNUS', px + 8, py + ph - 12, '#FF72C2'); label('TANGENT', px + 86, py + ph - 12, '#FFFFFF');
  }
  // Compact glass scoreboard centered within the safe band above the pitch.
  const scoreText = `BLUE  ${s.score[0]} : ${s.score[1]}  RED`, status = `${Math.ceil(s.time)} s   \u03c9 / \u8bbe\u5b9a\u65cb\u8f6c ${s.ball.spin.toFixed(2)}   ${autoPilot ? '[AUTO]' : '[MANUAL]'}`;
  ctx.save(); ctx.textAlign = 'center'; ctx.font = 'bold 14px sans-serif'; const scoreW = ctx.measureText(scoreText).width; ctx.font = '10px sans-serif'; const statusW = ctx.measureText(status).width;
  const boxW = Math.max(scoreW, statusW) + 34, boxH = 38, sx = (w - boxW) / 2, sy = 5;
  ctx.fillStyle = 'rgba(16,20,24,.9)'; ctx.fillRect(sx, sy, boxW, boxH); ctx.strokeStyle = 'rgba(237,237,237,.68)'; ctx.lineWidth = 1; ctx.strokeRect(sx + .5, sy + .5, boxW - 1, boxH - 1); ctx.fillStyle = '#FFFA00'; ctx.fillRect(sx, sy, 4, boxH);
  ctx.fillStyle = '#EDEDED'; ctx.font = 'bold 14px sans-serif'; ctx.fillText(scoreText, w / 2, sy + 16); ctx.fillStyle = '#FFFA00'; ctx.font = '10px sans-serif'; ctx.fillText(status, w / 2, sy + 31);
  if (s.kickoffPause > 0) { ctx.font = 'bold 10px sans-serif'; const gw = ctx.measureText('[GOAL!]').width + 12; ctx.fillStyle = '#FFFA00'; ctx.fillRect(sx + boxW + 5, sy + 10, gw, 18); ctx.fillStyle = '#161616'; ctx.fillText('[GOAL!]', sx + boxW + 5 + gw / 2, sy + 23); }
  ctx.restore();
  ctx.restore();
}
