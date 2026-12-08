import { useSyncExternalStore } from 'react';
import type { ExperimentResult, GameId, ThemeMode } from './game-contract';

export const SAVE_STORAGE_KEY = 'qianjiang_lab_v2_save';
type LevelIndex = 0 | 1 | 2;
export interface SavedLevelResult { passed: boolean; stars: 0 | 1 | 2 | 3; bestScore: number }
export interface SaveSnapshot {
  levels: Partial<Record<GameId, Partial<Record<LevelIndex, SavedLevelResult>>>>;
  unlockedCodex: string[];
  theme: ThemeMode;
  muted: boolean;
}

const DEFAULT_SNAPSHOT: SaveSnapshot = { levels: {}, unlockedCodex: [], theme: 'light', muted: false };
let snapshot: SaveSnapshot = DEFAULT_SNAPSHOT;
const listeners = new Set<() => void>();

function storage(): Storage | undefined {
  try { return typeof window === 'undefined' ? undefined : window.localStorage; } catch { return undefined; }
}

function normalize(raw: unknown): SaveSnapshot {
  if (!raw || typeof raw !== 'object') return DEFAULT_SNAPSHOT;
  const value = raw as Partial<SaveSnapshot>;
  const levels: SaveSnapshot['levels'] = {};
  if (value.levels && typeof value.levels === 'object') {
    for (const [gameId, gameLevels] of Object.entries(value.levels)) {
      if (!gameLevels || typeof gameLevels !== 'object') continue;
      const valid: Partial<Record<LevelIndex, SavedLevelResult>> = {};
      for (const [index, result] of Object.entries(gameLevels)) {
        const i = Number(index);
        if ((i !== 0 && i !== 1 && i !== 2) || !result || typeof result !== 'object') continue;
        const item = result as Partial<SavedLevelResult>;
        valid[i as LevelIndex] = {
          passed: item.passed === true,
          stars: item.stars === 1 || item.stars === 2 || item.stars === 3 ? item.stars : 0,
          bestScore: typeof item.bestScore === 'number' && Number.isFinite(item.bestScore) ? item.bestScore : 0,
        };
      }
      levels[gameId as GameId] = valid;
    }
  }
  return {
    levels,
    unlockedCodex: Array.isArray(value.unlockedCodex) ? [...new Set(value.unlockedCodex.filter((id): id is string => typeof id === 'string'))] : [],
    theme: value.theme === 'dark' ? 'dark' : 'light',
    muted: value.muted === true,
  };
}

function persist(): void {
  try { storage()?.setItem(SAVE_STORAGE_KEY, JSON.stringify(snapshot)); } catch { /* Storage may be disabled or full. */ }
}

function update(next: SaveSnapshot): void {
  snapshot = next;
  persist();
  listeners.forEach((listener) => listener());
}

function hydrate(): void {
  try {
    const stored = storage()?.getItem(SAVE_STORAGE_KEY);
    if (stored) snapshot = normalize(JSON.parse(stored) as unknown);
  } catch { snapshot = DEFAULT_SNAPSHOT; }
  syncTheme(snapshot.theme);
}

function syncTheme(theme: ThemeMode): void {
  if (typeof document !== 'undefined') document.documentElement.dataset.efTheme = theme;
}

hydrate();

export function getSaveSnapshot(): SaveSnapshot { return snapshot; }
export function useSaveStore(): SaveSnapshot { return useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, getSaveSnapshot, () => DEFAULT_SNAPSHOT); }

export function recordExperimentResult(gameId: GameId, result: ExperimentResult): void {
  if (result.levelIndex !== 0 && result.levelIndex !== 1 && result.levelIndex !== 2) return;
  const index = result.levelIndex as LevelIndex;
  const previous = snapshot.levels[gameId]?.[index];
  const stars = Math.max(previous?.stars ?? 0, result.stars) as 0 | 1 | 2 | 3;
  const bestScore = Math.max(previous?.bestScore ?? Number.NEGATIVE_INFINITY, Number.isFinite(result.score) ? result.score : 0);
  const levels = { ...snapshot.levels, [gameId]: { ...snapshot.levels[gameId], [index]: { passed: Boolean(previous?.passed || result.passed), stars, bestScore } } };
  const codexId = result.insightCard?.codexId;
  const observed = Boolean(result.insightCard?.whatYouObserved.trim());
  const unlockedCodex = codexId && (result.passed || observed) && !snapshot.unlockedCodex.includes(codexId)
    ? [...snapshot.unlockedCodex, codexId] : snapshot.unlockedCodex;
  update({ ...snapshot, levels, unlockedCodex });
}

export function unlockCodex(codexId: string): void {
  if (!codexId || snapshot.unlockedCodex.includes(codexId)) return;
  update({ ...snapshot, unlockedCodex: [...snapshot.unlockedCodex, codexId] });
}
export function setTheme(theme: ThemeMode): void { syncTheme(theme); update({ ...snapshot, theme }); }
export function setMuted(muted: boolean): void { update({ ...snapshot, muted }); }
export function getTotalStars(): number { return Object.values(snapshot.levels).reduce((total, levels) => total + Object.values(levels ?? {}).reduce((sum, level) => sum + (level?.stars ?? 0), 0), 0); }
export function getGameStars(gameId: GameId): number { return Object.values(snapshot.levels[gameId] ?? {}).reduce((total, level) => total + (level?.stars ?? 0), 0); }
export function resetAllProgress(): void {
  snapshot = DEFAULT_SNAPSHOT;
  try { storage()?.removeItem(SAVE_STORAGE_KEY); } catch { /* Storage may be unavailable. */ }
  syncTheme('light');
  listeners.forEach((listener) => listener());
}
