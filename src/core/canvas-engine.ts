export interface HiDPICanvas { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; width: number; height: number; dpr: number; resize(): void; destroy(): void }
export function mountHiDPICanvas(container: HTMLElement): HiDPICanvas {
  const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable');
  container.append(canvas); let width = 0, height = 0, dpr = 1;
  const resize = () => { const box = container.getBoundingClientRect(); width = box.width; height = box.height; dpr = Math.max(1, window.devicePixelRatio || 1); canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr); canvas.style.width = `${width}px`; canvas.style.height = `${height}px`; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const observer = new ResizeObserver(resize); observer.observe(container); resize();
  return { canvas, ctx, get width() { return width; }, get height() { return height; }, get dpr() { return dpr; }, resize, destroy: () => { observer.disconnect(); canvas.remove(); } };
}
export interface FixedLoop { pause(paused: boolean): void; destroy(): void }
export function createFixedLoop(onStep: (dt: number) => void, onRender: (alpha: number) => void, fixedHz = 60): FixedLoop {
  const step = 1 / fixedHz; let accumulator = 0, previous = 0, paused = false, dead = false, frame = 0;
  const tick = (time: number) => { if (dead) return; frame = requestAnimationFrame(tick); if (paused) { previous = time; return; } const raw = previous ? (time - previous) / 1000 : 0; previous = time; accumulator += Math.min(raw, .05); while (accumulator >= step) { onStep(step); accumulator -= step; } onRender(accumulator / step); };
  frame = requestAnimationFrame(tick); return { pause(value) { paused = value; }, destroy() { dead = true; cancelAnimationFrame(frame); } };
}
export function createRng(seed: number): () => number { let state = seed >>> 0; return () => { state = (state + 0x6D2B79F5) | 0; let t = Math.imul(state ^ state >>> 15, 1 | state); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export class CameraRig { shake = 0; private hitstopUntil = 0; addShake(amount: number): void { this.shake = Math.max(this.shake, amount); } triggerHitstop(ms: number): void { this.hitstopUntil = Math.max(this.hitstopUntil, performance.now() + ms); } isHitstopped(now = performance.now()): boolean { return now < this.hitstopUntil; } update(dt: number): void { this.shake = Math.max(0, this.shake - dt * 28); } }
