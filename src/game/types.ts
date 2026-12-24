export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type GameMode = 'classic' | 'fast';

export interface ScoreEntry {
  id: string;
  mode: GameMode;
  score: number;
  perfectCount: number;
  maxCombo: number;
  playedAt: string;
}

export interface GameSnapshot {
  state: GameState;
  mode: GameMode;
  score: number;
  bestScore: number;
  combo: number;
  maxCombo: number;
  perfectCount: number;
  lastEvent: 'none' | 'place' | 'perfect' | 'gameover';
  lastEventId: number;
  isNewBest: boolean;
}

export interface StackBlock {
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  colorIndex: number;
  axis?: 'x' | 'z';
}

export interface DebrisPiece {
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  alpha: number;
  colorIndex: number;
}

export interface PulseRing {
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  progress: number;
  combo: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  alpha: number;
  life: number;
  color: string;
}
