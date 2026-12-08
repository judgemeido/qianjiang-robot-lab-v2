import type { GameId, ThemeMode } from './game-contract';

export type SpriteKey = 'quad_body_side' | 'quad_rival_side' | 'quad_thigh_side' | 'quad_shin_side' | 'quad_top_blue' | 'quad_top_rival' | 'quad_top_climb' | 'climb_claw_leg' | 'citizen_top' | 'ebike_top' | 'humanoid_head' | 'humanoid_torso' | 'humanoid_limb_upper' | 'humanoid_limb_lower' | 'paddle_player' | 'paddle_ai' | 'push_ram' | 'arm_base' | 'arm_link1' | 'arm_link2' | 'arm_gripper' | 'cell_fresh' | 'cell_hot' | 'soccer_ball' | 'pingpong_ball' | 'rock_dry' | 'rock_moss' | 'rock_crumbly';
export type TextureKey = 'concrete' | 'turf' | 'granite' | 'metal' | 'limestone' | 'moss' | 'mud' | 'wood';
export type SceneKey = GameId | 'hero';

/** Atlas frame in source pixels; anchors are normalized coordinates within the frame (0..1). */
export interface SpriteFrame { x: number; y: number; w: number; h: number; anchorX: number; anchorY: number }
type DrawableImage = CanvasImageSource & { readonly width: number; readonly height: number };
interface SpriteAssets { image: DrawableImage; frames: Partial<Record<SpriteKey, SpriteFrame>> }

const atlasUrl = './assets/sprites/robots-3d-atlas.png';
const manifestUrl = './assets/sprites/robots-3d-manifest.json';
const sceneUrls: Record<SceneKey, string> = {
  hero: './assets/scenes/hero-lab.png',
  'qiantang-parkour': './assets/scenes/scene-01-qiantang.jpg',
  'wulin-kungfu': './assets/scenes/scene-02-westlake.jpg',
  'huanglong-soccer': './assets/scenes/scene-03-huanglong.jpg',
  'hubin-guidedog': './assets/scenes/scene-04-hubin.jpg',
  'qiantang-battery': './assets/scenes/scene-05-battery.jpg',
  'feilai-climb': './assets/scenes/scene-06-feilai.jpg',
  'yunhe-pingpong': './assets/scenes/scene-07-yunhe.jpg',
  'xianghu-gait': './assets/scenes/scene-08-xianghu.jpg',
};
const textureUrls: Record<TextureKey, string> = {
  concrete: './assets/textures/concrete.jpg', turf: './assets/textures/turf.jpg',
  granite: './assets/textures/granite.jpg', metal: './assets/textures/metal.jpg',
  limestone: './assets/textures/limestone.jpg', moss: './assets/textures/moss.jpg',
  mud: './assets/textures/mud.jpg', wood: './assets/textures/wood.jpg',
};

const scenes: Partial<Record<SceneKey, DrawableImage>> = {};
const textures: Partial<Record<TextureKey, DrawableImage>> = {};
const patterns = new WeakMap<CanvasRenderingContext2D, Partial<Record<TextureKey, CanvasPattern | null>>>();
const patternMatrix = typeof DOMMatrix !== 'undefined' ? new DOMMatrix() : undefined;
let spriteAssets: SpriteAssets | undefined;
let preloadPromise: Promise<void> | undefined;

function loadImage(url: string): Promise<DrawableImage> {
  if (typeof createImageBitmap === 'function' && typeof fetch === 'function') {
    return fetch(url).then((response) => {
      if (!response.ok) throw new Error(`Unable to load image: ${url}`);
      return response.blob();
    }).then((blob) => createImageBitmap(blob)).catch(() => loadHtmlImage(url));
  }
  return loadHtmlImage(url);
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Unable to load image: ${url}`));
    image.src = url;
  });
}

function validFrame(value: unknown): value is SpriteFrame {
  if (!value || typeof value !== 'object') return false;
  const frame = value as Partial<SpriteFrame>;
  return [frame.x, frame.y, frame.w, frame.h, frame.anchorX, frame.anchorY].every((n) => typeof n === 'number' && Number.isFinite(n)) &&
    (frame.x ?? -1) >= 0 && (frame.y ?? -1) >= 0 && (frame.w ?? 0) > 0 && (frame.h ?? 0) > 0 &&
    (frame.anchorX ?? -1) >= 0 && (frame.anchorX ?? 2) <= 1 && (frame.anchorY ?? -1) >= 0 && (frame.anchorY ?? 2) <= 1;
}

function loadManifest(): Promise<Partial<Record<SpriteKey, SpriteFrame>>> {
  return fetch(manifestUrl).then((response) => {
    if (!response.ok) throw new Error('Unable to load sprite manifest');
    return response.json() as Promise<unknown>;
  }).then((data) => {
    if (!data || typeof data !== 'object') throw new Error('Invalid sprite manifest');
    const source = (data as { sprites?: unknown }).sprites ?? data;
    if (!source || typeof source !== 'object' || Array.isArray(source)) throw new Error('Invalid sprite manifest');
    const frames: Partial<Record<SpriteKey, SpriteFrame>> = {};
    for (const key of Object.keys(source) as SpriteKey[]) {
      const frame = (source as Record<string, unknown>)[key];
      if (validFrame(frame)) frames[key] = frame;
    }
    if (Object.keys(frames).length === 0) throw new Error('Sprite manifest has no valid frames');
    return frames;
  });
}

export function getSceneUrl(key: SceneKey): string { return sceneUrls[key]; }

export function preloadLabAssets(): Promise<void> {
  if (preloadPromise) return preloadPromise;
  const atlasImage = loadImage(atlasUrl);
  const manifest = loadManifest();
  const sceneLoads = (Object.keys(sceneUrls) as SceneKey[]).map(async (key) => { scenes[key] = await loadImage(sceneUrls[key]); });
  const textureLoads = (Object.keys(textureUrls) as TextureKey[]).map(async (key) => { textures[key] = await loadImage(textureUrls[key]); });
  const atlasLoad = Promise.all([atlasImage, manifest]).then(([image, frames]) => { spriteAssets = { image, frames }; });
  preloadPromise = Promise.allSettled([atlasLoad, ...sceneLoads, ...textureLoads]).then(() => undefined);
  return preloadPromise;
}

function ensurePreload(): void { void preloadLabAssets(); }
export function isAtlasReady(): boolean { ensurePreload(); return spriteAssets !== undefined; }

export interface BakedSpriteOptions { rotation?: number; flipX?: boolean; flipY?: boolean; alpha?: number; shadow?: boolean }
export function drawBakedSprite(ctx: CanvasRenderingContext2D, key: SpriteKey, x: number, y: number, drawW: number, drawH?: number, opts: BakedSpriteOptions = {}): boolean {
  ensurePreload();
  const assets = spriteAssets;
  const frame = assets?.frames[key];
  if (!assets || !frame || ![x, y, drawW].every(Number.isFinite) || drawW <= 0) return false;
  const height = drawH ?? drawW * frame.h / frame.w;
  if (!Number.isFinite(height) || height <= 0) return false;
  const alpha = opts.alpha;
  ctx.save();
  if (alpha !== undefined) ctx.globalAlpha *= Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  if (opts.rotation) ctx.rotate(opts.rotation);
  ctx.scale(opts.flipX ? -1 : 1, opts.flipY ? -1 : 1);
  if (opts.shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, height * 0.035, drawW * 0.38, Math.max(1, height * 0.045), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.drawImage(assets.image, frame.x, frame.y, frame.w, frame.h, -frame.anchorX * drawW, -frame.anchorY * height, drawW, height);
  ctx.restore();
  return true;
}

export interface BakedLimbOptions { orientation?: 'vertical' | 'horizontal'; flipY?: boolean; alpha?: number }
export function drawBakedLimb(ctx: CanvasRenderingContext2D, key: SpriteKey, x1: number, y1: number, x2: number, y2: number, thickness: number, opts: BakedLimbOptions = {}): boolean {
  const dx = x2 - x1; const dy = y2 - y1; const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || length <= 0 || !Number.isFinite(thickness) || thickness <= 0) return false;
  const horizontal = opts.orientation === 'horizontal' || (opts.orientation === undefined && (key === 'arm_link1' || key === 'arm_link2'));
  const frame = spriteAssets?.frames[key];
  const anchor = frame ? (horizontal ? frame.anchorX : frame.anchorY) : 0;
  const drawnLength = length / Math.max(0.35, 1 - 2 * anchor);
  return drawBakedSprite(ctx, key, x1, y1, horizontal ? drawnLength : thickness, horizontal ? thickness : drawnLength, {
    rotation: Math.atan2(dy, dx) - (horizontal ? 0 : Math.PI / 2), flipY: opts.flipY, alpha: opts.alpha,
  });
}

export interface SceneBackdropOptions { parallaxX?: number; parallaxY?: number; scrimAlpha?: number; cropMode?: 'cover' | 'stretch'; vignette?: boolean }
export function drawSceneBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, key: SceneKey, theme: ThemeMode, opts: SceneBackdropOptions = {}): boolean {
  ensurePreload();
  const image = scenes[key];
  if (!image || w <= 0 || h <= 0) return false;
  if (opts.cropMode === 'stretch') ctx.drawImage(image, 0, 0, w, h);
  else {
    const scale = Math.max(w / image.width, h / image.height) * ((opts.parallaxX !== undefined || opts.parallaxY !== undefined) ? 1.08 : 1);
    const dw = image.width * scale; const dh = image.height * scale;
    const maxX = Math.max(0, dw - w); const maxY = Math.max(0, dh - h);
    const px = Math.max(-1, Math.min(1, opts.parallaxX ?? 0)); const py = Math.max(-1, Math.min(1, opts.parallaxY ?? 0));
    ctx.drawImage(image, Math.max(-maxX, Math.min(0, -maxX / 2 - px * maxX / 2)), Math.max(-maxY, Math.min(0, -maxY / 2 - py * maxY / 2)), dw, dh);
  }
  const baseAlpha = theme === 'dark' ? 0.5 : 0.22;
  const scrimAlpha = opts.scrimAlpha === undefined ? baseAlpha : Math.max(0, Math.min(1, opts.scrimAlpha));
  ctx.fillStyle = theme === 'dark' ? `rgba(14,18,22,${scrimAlpha})` : `rgba(242,245,246,${scrimAlpha})`;
  ctx.fillRect(0, 0, w, h);
  if (opts.vignette) {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.72);
    gradient.addColorStop(0, 'rgba(0,0,0,0)'); gradient.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
  }
  return true;
}

export interface PbrFillOptions { scale?: number; offsetX?: number; offsetY?: number; tint?: string; borderColor?: string }
function getPattern(ctx: CanvasRenderingContext2D, key: TextureKey, scale: number, offsetX: number, offsetY: number): CanvasPattern | null {
  const image = textures[key];
  if (!image) return null;
  let cache = patterns.get(ctx);
  if (!cache) { cache = {}; patterns.set(ctx, cache); }
  let pattern = cache[key];
  if (pattern === undefined) {
    pattern = ctx.createPattern(image, 'repeat');
    cache[key] = pattern;
  }
  if (pattern && patternMatrix && 'setTransform' in pattern) {
    patternMatrix.a = scale; patternMatrix.b = 0; patternMatrix.c = 0; patternMatrix.d = scale;
    patternMatrix.e = offsetX; patternMatrix.f = offsetY;
    pattern.setTransform(patternMatrix);
  }
  return pattern ?? null;
}

export function fillPbrTexture(ctx: CanvasRenderingContext2D, key: TextureKey, x: number, y: number, w: number, h: number, opts: PbrFillOptions = {}): boolean {
  ensurePreload();
  if (!textures[key] || !(w > 0 && h > 0)) return false;
  const pattern = getPattern(ctx, key, opts.scale ?? 1, opts.offsetX ?? 0, opts.offsetY ?? 0);
  if (!pattern) return false;
  ctx.save();
  try {
    ctx.fillStyle = pattern; ctx.fillRect(x, y, w, h);
    if (opts.tint) { ctx.fillStyle = opts.tint; ctx.fillRect(x, y, w, h); }
    if (opts.borderColor) { ctx.strokeStyle = opts.borderColor; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
  } finally { ctx.restore(); }
  return true;
}

export interface PbrPathOptions { scale?: number; offsetX?: number; offsetY?: number; tint?: string }
/** drawPath defines the current path; it is invoked after beginPath(), then filled with the texture and optional tint. */
export function fillPbrPath(ctx: CanvasRenderingContext2D, key: TextureKey, drawPath: () => void, opts: PbrPathOptions = {}): boolean {
  ensurePreload();
  if (!textures[key]) return false;
  const pattern = getPattern(ctx, key, opts.scale ?? 1, opts.offsetX ?? 0, opts.offsetY ?? 0);
  if (!pattern) return false;
  ctx.save();
  try {
    ctx.beginPath(); drawPath(); ctx.fillStyle = pattern; ctx.fill();
    if (opts.tint) { ctx.fillStyle = opts.tint; ctx.fill(); }
  } finally { ctx.restore(); }
  return true;
}
