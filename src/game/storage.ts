import { GameMode, ScoreEntry } from './types';

const KEYS = {
  bestClassic: 'kule_best_classic',
  bestFast: 'kule_best_fast',
  history: 'kule_history_v1',
  muted: 'kule_muted',
} as const;

export function getBestScore(mode: GameMode): number {
  try {
    const raw = localStorage.getItem(mode === 'classic' ? KEYS.bestClassic : KEYS.bestFast);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function setBestScore(mode: GameMode, score: number): void {
  try {
    localStorage.setItem(mode === 'classic' ? KEYS.bestClassic : KEYS.bestFast, String(score));
  } catch {
    // Ignore storage quota errors
  }
}

export function getScoreHistory(): ScoreEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 12);
  } catch {
    return [];
  }
}

export function saveScoreEntry(entry: Omit<ScoreEntry, 'id' | 'playedAt'>): ScoreEntry[] {
  const next: ScoreEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    playedAt: new Date().toISOString(),
  };
  const list = [next, ...getScoreHistory()].slice(0, 12);
  try {
    localStorage.setItem(KEYS.history, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
  return list;
}

export function clearScoreHistory(): void {
  try {
    localStorage.removeItem(KEYS.history);
    localStorage.removeItem(KEYS.bestClassic);
    localStorage.removeItem(KEYS.bestFast);
  } catch {
    // Ignore storage errors
  }
}

export function getMutedPreference(): boolean {
  try {
    return localStorage.getItem(KEYS.muted) === '1';
  } catch {
    return false;
  }
}

export function setMutedPreference(muted: boolean): void {
  try {
    localStorage.setItem(KEYS.muted, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}
