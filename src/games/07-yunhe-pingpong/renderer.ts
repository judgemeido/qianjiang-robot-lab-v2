import type { ThemeMode } from '../../core/game-contract';
import { drawBakedLimb, drawBakedSprite, drawSceneBackdrop } from '../../core/asset-loader';
import { drawHatchRect, drawVectorArrow } from '../../core/schematic-draw';
import { NET_HEIGHT, OPPONENT_BASE_X, OPPONENT_BASE_Y, TABLE_HALF_L, TABLE_HALF_W, type PingpongState } from './simulation';

type Point3 = { x: number; y: number; z?: number };
type Point2 = { x: number; y: number };

export function renderPingpong(ctx: CanvasRenderingContext2D, w: number, h: number, s: PingpongState, theme: ThemeMode, overlay: boolean, fps: number, ekf: boolean): void {
  const horizon = h * 0.23;
  const focal = w * 0.94;
  const camY = 4.3;
  const camZ = 2.25;

  // Layer 1 — indoor competition arena backdrop.
  const hasBackdrop = drawSceneBackdrop(ctx, w, h, 'yunhe-pingpong', theme, {
    scrimAlpha: theme === 'dark' ? 0.50 : 0.28,
    vignette: true,
  });
  if (!hasBackdrop) {
    const backdrop = ctx.createLinearGradient(0, 0, 0, h);
    if (theme === 'dark') {
      backdrop.addColorStop(0, '#182028');
      backdrop.addColorStop(1, '#0d141b');
    } else {
      backdrop.addColorStop(0, '#d8dfe6');
      backdrop.addColorStop(1, '#b8c4cf');
    }
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, w, h);
  }

  const project = (x: number, y: number, z = 0): Point2 => {
    const distance = Math.max(0.45, camY - y);
    const scale = focal / distance;
    return { x: w * 0.5 + x * scale, y: horizon + (camZ - z) * scale };
  };
  const path3 = (points: Point3[]): void => {
    ctx.beginPath();
    points.forEach((point, index) => {
      const p = project(point.x, point.y, point.z ?? 0);
      if (index === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
  };
  const line3 = (a: Point3, b: Point3, color: string, width: number): void => {
    const pa = project(a.x, a.y, a.z ?? 0);
    const pb = project(b.x, b.y, b.z ?? 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  };
  const aluminum = (a: Point3, b: Point3, c: Point3, d: Point3, highlights = false): void => {
    path3([a, b, c, d]);
    const pa = project(a.x, a.y, a.z ?? 0);
    const pc = project(c.x, c.y, c.z ?? 0);
    const gradient = ctx.createLinearGradient(pa.x, pa.y, pc.x, pc.y);
    gradient.addColorStop(0, '#9aa6ae');
    gradient.addColorStop(0.48, '#707d87');
    gradient.addColorStop(1, '#55616b');
    ctx.fillStyle = gradient;
    ctx.fill();
    if (highlights) {
      ctx.save();
      path3([a, b, c, d]);
      ctx.clip();
      ctx.strokeStyle = 'rgba(235,242,246,.20)';
      ctx.lineWidth = 1;
      for (let y = Math.min(pa.y, pc.y); y < Math.max(pa.y, pc.y); y += 4) {
        ctx.beginPath();
        ctx.moveTo(Math.min(pa.x, pc.x), y);
        ctx.lineTo(Math.max(pa.x, pc.x), y);
        ctx.stroke();
      }
      ctx.restore();
    }
  };
  const pill = (text: string, x: number, y: number, font = '600 11px system-ui,sans-serif', color = '#f4f6f7'): { width: number; height: number } => {
    ctx.save();
    ctx.font = font;
    const width = ctx.measureText(text).width + 16;
    const height = 23;
    ctx.fillStyle = 'rgba(13,20,27,.86)';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 8, y + height / 2);
    ctx.restore();
    return { width, height };
  };

  ctx.save();

  // Layer 2 — apron and four brushed-aluminum supports, behind the playing surface.
  aluminum(
    { x: -TABLE_HALF_W, y: -TABLE_HALF_L, z: -0.065 },
    { x: TABLE_HALF_W, y: -TABLE_HALF_L, z: -0.065 },
    { x: TABLE_HALF_W, y: TABLE_HALF_L, z: -0.065 },
    { x: -TABLE_HALF_W, y: TABLE_HALF_L, z: -0.065 },
    true,
  );
  aluminum(
    { x: -TABLE_HALF_W, y: TABLE_HALF_L, z: 0 },
    { x: TABLE_HALF_W, y: TABLE_HALF_L, z: 0 },
    { x: TABLE_HALF_W, y: TABLE_HALF_L, z: -0.065 },
    { x: -TABLE_HALF_W, y: TABLE_HALF_L, z: -0.065 },
    true,
  );
  for (const side of [-1, 1]) {
    aluminum(
      { x: side * TABLE_HALF_W, y: -TABLE_HALF_L, z: 0 },
      { x: side * TABLE_HALF_W, y: TABLE_HALF_L, z: 0 },
      { x: side * TABLE_HALF_W, y: TABLE_HALF_L, z: -0.065 },
      { x: side * TABLE_HALF_W, y: -TABLE_HALF_L, z: -0.065 },
      true,
    );
  }
  for (const x of [-0.57, 0.57]) {
    for (const y of [-0.93, 0.93]) {
      aluminum(
        { x: x - 0.026, y: y - 0.025, z: -0.065 },
        { x: x + 0.026, y: y - 0.025, z: -0.065 },
        { x: x + 0.026, y: y + 0.025, z: -0.065 },
        { x: x - 0.026, y: y + 0.025, z: -0.065 },
      );
      aluminum(
        { x: x - 0.018, y: y - 0.018, z: -0.065 },
        { x: x + 0.018, y: y - 0.018, z: -0.065 },
        { x: x + 0.018, y: y + 0.018, z: -0.58 },
        { x: x - 0.018, y: y + 0.018, z: -0.58 },
        true,
      );
      line3({ x: x - 0.018, y: y - 0.018, z: -0.065 }, { x: x - 0.018, y: y + 0.018, z: -0.58 }, '#9aa6ae', 1.3);
    }
  }

  path3([
    { x: -TABLE_HALF_W, y: -TABLE_HALF_L },
    { x: TABLE_HALF_W, y: -TABLE_HALF_L },
    { x: TABLE_HALF_W, y: TABLE_HALF_L },
    { x: -TABLE_HALF_W, y: TABLE_HALF_L },
  ]);
  const table = ctx.createLinearGradient(0, h * 0.29, 0, h * 0.93);
  table.addColorStop(0, '#203b5c');
  table.addColorStop(0.42, '#142842');
  table.addColorStop(1, '#102239');
  ctx.fillStyle = table;
  ctx.fill();
  ctx.strokeStyle = '#f4f5f6';
  ctx.lineWidth = 2;
  ctx.stroke();
  path3([
    { x: -TABLE_HALF_W, y: -TABLE_HALF_L, z: 0.006 },
    { x: TABLE_HALF_W, y: -TABLE_HALF_L, z: 0.006 },
    { x: TABLE_HALF_W, y: -0.72, z: 0.006 },
    { x: -TABLE_HALF_W, y: -0.72, z: 0.006 },
  ]);
  const sheen = ctx.createLinearGradient(0, h * 0.34, 0, h * 0.58);
  sheen.addColorStop(0, 'rgba(213,231,244,.16)');
  sheen.addColorStop(1, 'rgba(180,215,238,0)');
  ctx.fillStyle = sheen;
  ctx.fill();
  line3({ x: 0, y: -TABLE_HALF_L, z: 0.012 }, { x: 0, y: TABLE_HALF_L, z: 0.012 }, 'rgba(255,255,255,.88)', 1.5);
  for (const x of [-TABLE_HALF_W, TABLE_HALF_W]) {
    line3({ x, y: -TABLE_HALF_L, z: 0.012 }, { x, y: TABLE_HALF_L, z: 0.012 }, '#f4f5f6', 2);
  }
  for (const y of [-TABLE_HALF_L, TABLE_HALF_L]) {
    line3({ x: -TABLE_HALF_W, y, z: 0.012 }, { x: TABLE_HALF_W, y, z: 0.012 }, '#f4f5f6', 2);
  }

  // Highlight the far-plane Jacobian singularity area before the net and actors.
  const zone: Point3[] = [
    { x: -0.16, y: -1.18, z: 0.014 },
    { x: 0.16, y: -1.18, z: 0.014 },
    { x: 0.16, y: -0.45, z: 0.014 },
    { x: -0.16, y: -0.45, z: 0.014 },
  ];
  path3(zone);
  ctx.fillStyle = 'rgba(255,250,0,.17)';
  ctx.fill();
  ctx.save();
  path3(zone);
  ctx.clip();
  const zonePoints = zone.map((point) => project(point.x, point.y, point.z));
  const minX = Math.min(...zonePoints.map((point) => point.x));
  const maxX = Math.max(...zonePoints.map((point) => point.x));
  const minY = Math.min(...zonePoints.map((point) => point.y));
  const maxY = Math.max(...zonePoints.map((point) => point.y));
  drawHatchRect(ctx, minX, minY, maxX - minX, maxY - minY, 'rgba(255,250,0,.76)', 7);
  ctx.restore();
  const zoneCenter = project(0, -0.86, 0.025);
  ctx.font = '600 10px system-ui,sans-serif';
  ctx.textAlign = 'center';
  const zoneLabel = '奇异区 σmin→0';
  const zoneWidth = ctx.measureText(zoneLabel).width + 14;
  ctx.fillStyle = 'rgba(13,20,27,.86)';
  ctx.fillRect(zoneCenter.x - zoneWidth / 2, zoneCenter.y - 11, zoneWidth, 21);
  ctx.fillStyle = '#FFFA00';
  ctx.textBaseline = 'middle';
  ctx.fillText(zoneLabel, zoneCenter.x, zoneCenter.y);

  // Fine translucent woven net, white tape and metal posts.
  const netLeft = project(-TABLE_HALF_W, 0);
  const netRight = project(TABLE_HALF_W, 0);
  const netTopLeft = project(-TABLE_HALF_W, 0, NET_HEIGHT);
  const netTopRight = project(TABLE_HALF_W, 0, NET_HEIGHT);
  ctx.fillStyle = 'rgba(220,232,238,.22)';
  ctx.beginPath();
  ctx.moveTo(netLeft.x, netLeft.y);
  ctx.lineTo(netRight.x, netRight.y);
  ctx.lineTo(netTopRight.x, netTopRight.y);
  ctx.lineTo(netTopLeft.x, netTopLeft.y);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(netLeft.x, netLeft.y);
  ctx.lineTo(netRight.x, netRight.y);
  ctx.lineTo(netTopRight.x, netTopRight.y);
  ctx.lineTo(netTopLeft.x, netTopLeft.y);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(245,248,250,.45)';
  ctx.lineWidth = 0.65;
  for (let i = 1; i < 25; i += 1) {
    const t = i / 25;
    const x0 = netLeft.x + (netRight.x - netLeft.x) * t;
    const x1 = netTopLeft.x + (netTopRight.x - netTopLeft.x) * t;
    ctx.beginPath();
    ctx.moveTo(x0, netLeft.y);
    ctx.lineTo(x1, netTopLeft.y);
    ctx.stroke();
  }
  for (let i = 1; i < 6; i += 1) {
    const t = i / 6;
    ctx.beginPath();
    ctx.moveTo(netLeft.x, netLeft.y + (netTopLeft.y - netLeft.y) * t);
    ctx.lineTo(netRight.x, netRight.y + (netTopRight.y - netRight.y) * t);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#f2f6f8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(netTopLeft.x, netTopLeft.y);
  ctx.lineTo(netTopRight.x, netTopRight.y);
  ctx.stroke();
  for (const post of [netLeft, netRight]) {
    ctx.strokeStyle = '#c8d2d8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(post.x, post.y);
    ctx.lineTo(post.x, post.y - 11);
    ctx.stroke();
  }

  // Layer 3 — articulated 3D robot players and ball.
  const torsoX = OPPONENT_BASE_X + s.opponentX * 0.48;
  const torsoAnchor = project(torsoX, OPPONENT_BASE_Y, 0.66);
  if (!drawBakedSprite(ctx, 'humanoid_torso', torsoAnchor.x, torsoAnchor.y, 66, 86)) {
    ctx.fillStyle = '#273a4b';
    ctx.strokeStyle = '#d2dce1';
    ctx.lineWidth = 1.5;
    ctx.fillRect(torsoAnchor.x - 22, torsoAnchor.y - 38, 44, 54);
    ctx.strokeRect(torsoAnchor.x - 22, torsoAnchor.y - 38, 44, 54);
  }
  const head = project(torsoX, OPPONENT_BASE_Y - 0.01, 1.04);
  if (!drawBakedSprite(ctx, 'humanoid_head', head.x, head.y, 33, 33)) {
    ctx.fillStyle = '#aebbc3';
    ctx.strokeStyle = '#24333e';
    ctx.beginPath();
    ctx.arc(head.x, head.y - 8, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const shoulder = project(torsoX + 0.13, OPPONENT_BASE_Y, 0.82);
  const elbow = project(torsoX + 0.25, -1.30, 0.69);
  const hand = project(torsoX + 0.12, -1.09, 0.57);
  if (!drawBakedLimb(ctx, 'humanoid_limb_upper', shoulder.x, shoulder.y, elbow.x, elbow.y, 17)) {
    ctx.strokeStyle = '#b7c3ca';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shoulder.x, shoulder.y);
    ctx.lineTo(elbow.x, elbow.y);
    ctx.stroke();
  }
  if (!drawBakedLimb(ctx, 'humanoid_limb_lower', elbow.x, elbow.y, hand.x, hand.y, 14)) {
    ctx.strokeStyle = '#d0d8dd';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(elbow.x, elbow.y);
    ctx.lineTo(hand.x, hand.y);
    ctx.stroke();
  }
  ctx.fillStyle = '#d2dce1';
  ctx.beginPath();
  ctx.arc(elbow.x, elbow.y, 5, 0, Math.PI * 2);
  ctx.fill();
  if (!drawBakedSprite(ctx, 'paddle_ai', hand.x, hand.y, 44, 55, { rotation: Math.sin(s.elapsed * 7) * 0.12 })) {
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(Math.sin(s.elapsed * 7) * 0.12);
    ctx.fillStyle = '#bd3d43';
    ctx.strokeStyle = '#f2f6f8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -13, 13, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b7c3ca';
    ctx.fillRect(-3, 1, 6, 17);
    ctx.restore();
  }

  const shoulderNear = project(s.paddleX + 0.30, 1.18, 0.54);
  const elbowNear = project(s.paddleX + 0.13, 1.00, 0.49);
  const palm = project(s.paddleX - 0.08, s.paddleY, 0.36);
  if (!drawBakedLimb(ctx, 'humanoid_limb_upper', shoulderNear.x, shoulderNear.y, elbowNear.x, elbowNear.y, 21)) {
    ctx.strokeStyle = '#8998a2';
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shoulderNear.x, shoulderNear.y);
    ctx.lineTo(elbowNear.x, elbowNear.y);
    ctx.stroke();
  }
  if (!drawBakedLimb(ctx, 'humanoid_limb_lower', elbowNear.x, elbowNear.y, palm.x, palm.y, 17)) {
    ctx.strokeStyle = '#c0cbd1';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(elbowNear.x, elbowNear.y);
    ctx.lineTo(palm.x, palm.y);
    ctx.stroke();
  }
  ctx.fillStyle = '#e1e7ea';
  ctx.beginPath();
  ctx.arc(elbowNear.x, elbowNear.y, 6, 0, Math.PI * 2);
  ctx.fill();
  const pitchAngle = [-0.52, 0, 0.52][s.paddlePitch] + (s.hitFlash > 0 || s.strikeBuffer > 0 ? -0.16 : 0);
  if (!drawBakedSprite(ctx, 'paddle_player', palm.x, palm.y, 56, 70, { rotation: pitchAngle })) {
    ctx.save();
    ctx.translate(palm.x, palm.y);
    ctx.rotate(pitchAngle);
    ctx.fillStyle = '#e03a40';
    ctx.strokeStyle = '#f4f5f6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -20, 17, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b7c3ca';
    ctx.fillRect(-4, 0, 8, 22);
    ctx.restore();
  }

  // Camera blips and EKF overlays stay projected in world coordinates.
  ctx.save();
  for (const observation of s.observations) {
    const point = project(observation.x, observation.y, observation.z);
    const blurEnd = project(observation.x + observation.blurVx, observation.y + observation.blurVy, observation.z + observation.blurVz);
    ctx.globalAlpha = fps < 60 ? 0.45 : 0.72;
    ctx.strokeStyle = '#E5007D';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(blurEnd.x, blurEnd.y);
    ctx.stroke();
    ctx.fillStyle = '#E5007D';
    ctx.beginPath();
    ctx.arc(point.x, point.y, fps >= 240 ? 2.5 : 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (ekf && s.predictedArc.length > 0) {
    ctx.strokeStyle = '#A9D8BD';
    ctx.lineWidth = 2;
    ctx.beginPath();
    s.predictedArc.forEach((point, index) => {
      const projected = project(point.x, point.y, point.z);
      if (index === 0) ctx.moveTo(projected.x, projected.y);
      else ctx.lineTo(projected.x, projected.y);
    });
    ctx.stroke();
    if (s.landingEllipse.active) {
      const center = project(s.landingEllipse.x, s.landingEllipse.y, 0.01);
      const scale = focal / Math.max(0.5, camY - s.landingEllipse.y);
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.scale(scale, scale);
      ctx.strokeStyle = '#FFFA00';
      ctx.lineWidth = 1.5 / scale;
      ctx.setLineDash([4 / scale, 3 / scale]);
      ctx.beginPath();
      ctx.ellipse(0, 0, s.landingEllipse.rx, s.landingEllipse.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  for (const marker of s.bounceMarkers) {
    const center = project(marker.x, marker.y, 0.015);
    const radius = 0.04 + marker.age * 0.34;
    const scale = focal / Math.max(0.5, camY - marker.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - marker.age / 1.2);
    ctx.strokeStyle = marker.side === 'near' ? '#FFFA00' : '#A9D8BD';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, radius * scale, radius * 0.62 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (overlay && s.ballTrail.length > 1) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#FFFA00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    s.ballTrail.forEach((point, index) => {
      const projected = project(point.x, point.y, point.z);
      if (index === 0) ctx.moveTo(projected.x, projected.y);
      else ctx.lineTo(projected.x, projected.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  const ball = s.ball;
  const ballPoint = project(ball.x, ball.y, ball.z);
  const shadow = project(ball.x, ball.y, 0.01);
  const shadowFade = Math.max(0.16, 1 - Math.max(0, ball.z) * 0.9);
  const shadowScale = focal / Math.max(0.5, camY - ball.y);
  ctx.save();
  ctx.globalAlpha = 0.36 * shadowFade;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.ellipse(shadow.x, shadow.y, Math.max(2.5, 0.07 * shadowScale) * shadowFade, Math.max(1.2, 0.025 * shadowScale) * shadowFade, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const diam = Math.max(11, Math.min(24, 2 * 0.02 * focal / Math.max(0.5, camY - ball.y) * 1.45));
  if (!drawBakedSprite(ctx, 'pingpong_ball', ballPoint.x, ballPoint.y, diam, diam)) {
    const ballGradient = ctx.createRadialGradient(ballPoint.x - diam * 0.2, ballPoint.y - diam * 0.23, 1, ballPoint.x, ballPoint.y, diam * 0.55);
    ballGradient.addColorStop(0, '#ffffff');
    ballGradient.addColorStop(0.62, '#f5f1e8');
    ballGradient.addColorStop(1, '#c8c2b8');
    ctx.fillStyle = ballGradient;
    ctx.beginPath();
    ctx.arc(ballPoint.x, ballPoint.y, diam * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (overlay) {
    const spinLabel = ball.spinKind === 'top' ? '上旋' : ball.spinKind === 'back' ? '下旋' : '侧旋';
    drawVectorArrow(ctx, ballPoint.x, ballPoint.y, ballPoint.x + ball.spinX * 28 + 5, ballPoint.y - ball.spinY * 28 - 18, '#FFFA00', spinLabel);
  }

  // Layer 4 — separated status and telemetry banners, clear of the lower controls.
  const bannerY = h * 0.025;
  ctx.fillStyle = 'rgba(13,20,27,.88)';
  ctx.fillRect(w * 0.025, bannerY, w * 0.95, 52);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFA00';
  ctx.font = '700 22px system-ui,sans-serif';
  ctx.fillText(`${s.score[0]} : ${s.score[1]}`, w * 0.5, bannerY + 17);
  ctx.fillStyle = '#f1f4f5';
  ctx.font = '11px system-ui,sans-serif';
  const spinStatus = ball.spinKind === 'top' ? '上旋 TOPSPIN' : ball.spinKind === 'back' ? '下旋 BACKSPIN' : '侧旋 SIDESPIN';
  ctx.fillText(`${fps} FPS | EKF ${ekf ? "ON" : "OFF"} | ${spinStatus} | 回合 ${s.rally}`, w * 0.5, bannerY + 39);
  if (overlay) {
    const telemetry = `σmin(J) ${s.sigmaMin.toFixed(3)} | EKF σ ${Math.sqrt(Math.max(0, s.P?.[0] ?? 0)).toFixed(3)}`;
    ctx.font = '600 10px system-ui,sans-serif';
    const width = ctx.measureText(telemetry).width + 16;
    pill(telemetry, w - width - w * 0.025, bannerY + 58, '600 10px system-ui,sans-serif');
  }

  const chips = ['1 压拍', '2 平拍', '3 挑拍'];
  const chipX = w * 0.035;
  const chipY = h * 0.925;
  const chipW = Math.min(94, w * 0.105);
  const chipH = 27;
  const gap = 6;
  ctx.font = '600 12px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  chips.forEach((label, index) => {
    const x = chipX + index * (chipW + gap);
    const active = s.paddlePitch === index;
    const recommended = overlay && s.recommendedPitch === index && !active;
    ctx.fillStyle = active ? '#FFFA00' : 'rgba(13,20,27,.88)';
    ctx.fillRect(x, chipY, chipW, chipH);
    ctx.strokeStyle = recommended ? '#FFFA00' : 'rgba(255,255,255,.55)';
    ctx.lineWidth = recommended ? 2 : 1;
    ctx.strokeRect(x, chipY, chipW, chipH);
    ctx.fillStyle = active ? '#161616' : '#f4f5f6';
    ctx.fillText(label, x + chipW / 2, chipY + 18);
  });
  if (s.lastPoint) {
    const calloutX = w * 0.58;
    const calloutW = w * 0.37;
    ctx.fillStyle = 'rgba(13,20,27,.92)';
    ctx.fillRect(calloutX, chipY - chipH - 6, calloutW, chipH);
    ctx.fillStyle = '#FFFA00';
    ctx.fillText(s.lastPoint, calloutX + calloutW / 2, chipY - 6 - 9);
  }

  ctx.restore();
}
