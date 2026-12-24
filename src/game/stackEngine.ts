import { GameAudio } from './audio';
import { getBestScore, setBestScore } from './storage';
import {
  DebrisPiece,
  FloatingText,
  GameMode,
  GameSnapshot,
  GameState,
  PulseRing,
  StackBlock,
} from './types';

interface PaletteTone {
  top: [number, number, number];
  left: [number, number, number];
  right: [number, number, number];
}

// Curated architectural matte ceramic palette (smoothly interpolated by height)
const PALETTE: PaletteTone[] = [
  { top: [71, 85, 105], left: [51, 65, 85], right: [30, 41, 59] },     // Slate
  { top: [52, 168, 134], left: [22, 130, 99], right: [14, 96, 73] },   // Sea Emerald
  { top: [245, 178, 66], left: [217, 136, 22], right: [168, 94, 10] }, // Warm Amber
  { top: [229, 121, 95], left: [194, 88, 65], right: [145, 58, 41] },  // Baked Terracotta
  { top: [122, 149, 189], left: [89, 114, 152], right: [58, 78, 110] },// Dusk Cobalt
  { top: [173, 138, 184], left: [137, 103, 148], right: [98, 69, 108] },// Muted Plum
  { top: [108, 180, 170], left: [72, 142, 132], right: [48, 105, 97] }, // Ceramic Sage
  { top: [232, 193, 104], left: [194, 152, 64], right: [145, 110, 40] },// Sand Gold
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getTone(index: number): { top: string; left: string; right: string } {
  const n = PALETTE.length;
  const scaled = (index * 0.22) % n;
  const i0 = Math.floor(scaled) % n;
  const i1 = (i0 + 1) % n;
  const f = scaled - Math.floor(scaled);
  const t0 = PALETTE[i0];
  const t1 = PALETTE[i1];
  const mix = (c0: [number, number, number], c1: [number, number, number]) =>
    `rgb(${Math.round(lerp(c0[0], c1[0], f))}, ${Math.round(lerp(c0[1], c1[1], f))}, ${Math.round(lerp(c0[2], c1[2], f))})`;
  return {
    top: mix(t0.top, t1.top),
    left: mix(t0.left, t1.left),
    right: mix(t0.right, t1.right),
  };
}

const INITIAL_SIZE = 3.2;
const BLOCK_HEIGHT = 0.56;
const SWING_BOUND = 4.55;

export class StackEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: GameAudio;
  private onSnapshot: (snap: GameSnapshot) => void;
  private onGameFinished: (data: { mode: GameMode; score: number; perfectCount: number; maxCombo: number }) => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;

  private state: GameState = 'TITLE_MENU';
  private mode: GameMode = 'classic';
  private score = 0;
  private bestScore = 0;
  private combo = 0;
  private maxCombo = 0;
  private perfectCount = 0;
  private isNewBest = false;
  private lastEvent: GameSnapshot['lastEvent'] = 'none';
  private lastEventId = 0;

  private stack: StackBlock[] = [];
  private activeBlock: StackBlock | null = null;
  private direction = 1;
  private speed = 3.2;
  private debris: DebrisPiece[] = [];
  private rings: PulseRing[] = [];
  private floats: FloatingText[] = [];

  private cameraY = 0;
  private targetCameraY = 0;
  private shakeTimer = 0;
  private shakeMagnitude = 0;
  private previewTime = 0;

  constructor(
    canvas: HTMLCanvasElement,
    audio: GameAudio,
    onSnapshot: (snap: GameSnapshot) => void,
    onGameFinished: (data: { mode: GameMode; score: number; perfectCount: number; maxCombo: number }) => void,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D context not available');
    }
    this.ctx = context;
    this.audio = audio;
    this.onSnapshot = onSnapshot;
    this.onGameFinished = onGameFinished;

    this.bestScore = getBestScore(this.mode);
    this.setupPreviewTower();
    this.resize();
    this.emit();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(240, rect.width);
    this.height = Math.max(300, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public setMode(mode: GameMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.bestScore = getBestScore(mode);
    this.audio.playClick();
    this.emit();
  }

  public start(mode?: GameMode): void {
    if (mode) this.mode = mode;
    this.audio.unlock();
    this.audio.playClick();
    this.state = 'PLAYING';
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.perfectCount = 0;
    this.isNewBest = false;
    this.bestScore = getBestScore(this.mode);
    this.debris = [];
    this.rings = [];
    this.floats = [];
    this.shakeTimer = 0;

    // Base pedestal + starting foundation
    this.stack = [
      { x: 0, z: 0, w: INITIAL_SIZE, d: INITIAL_SIZE, y: -BLOCK_HEIGHT * 2, colorIndex: 0 },
      { x: 0, z: 0, w: INITIAL_SIZE, d: INITIAL_SIZE, y: -BLOCK_HEIGHT, colorIndex: 0 },
      { x: 0, z: 0, w: INITIAL_SIZE, d: INITIAL_SIZE, y: 0, colorIndex: 1 },
    ];
    this.cameraY = 0;
    this.targetCameraY = 0;
    this.speed = this.mode === 'fast' ? 4.4 : 3.05;
    this.direction = 1;
    this.spawnNextBlock();
    this.markEvent('none');
    this.emit();
  }

  public togglePause(): void {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.audio.playClick();
      this.emit();
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.lastTime = performance.now();
      this.audio.playClick();
      this.emit();
    }
  }

  public returnToTitle(): void {
    this.state = 'TITLE_MENU';
    this.setupPreviewTower();
    this.audio.playClick();
    this.emit();
  }

  public drop(): void {
    if (this.state !== 'PLAYING' || !this.activeBlock) return;
    const current = this.activeBlock;
    const prev = this.stack[this.stack.length - 1];
    const axis = current.axis || 'x';

    const tolerance = this.mode === 'fast' ? 0.14 : 0.18;
    const delta = axis === 'x' ? current.x - prev.x : current.z - prev.z;
    const absDelta = Math.abs(delta);
    const size = axis === 'x' ? prev.w : prev.d;

    if (absDelta >= size) {
      // Completely missed — drop entire slab
      this.debris.push({
        x: current.x,
        z: current.z,
        w: current.w,
        d: current.d,
        y: current.y,
        vx: axis === 'x' ? this.direction * 2.2 : 0,
        vz: axis === 'z' ? this.direction * 2.2 : 0,
        vy: -0.6,
        alpha: 1,
        colorIndex: current.colorIndex,
      });
      this.activeBlock = null;
      this.triggerGameOver();
      return;
    }

    if (absDelta <= tolerance) {
      // Perfect alignment!
      const placed: StackBlock = {
        x: prev.x,
        z: prev.z,
        w: prev.w,
        d: prev.d,
        y: current.y,
        colorIndex: current.colorIndex,
      };
      this.combo += 1;
      this.perfectCount += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;

      // Gently restore slab width after 3 consecutive perfect hits
      if (this.combo >= 3) {
        if (axis === 'x' && placed.w < INITIAL_SIZE) {
          placed.w = Math.min(INITIAL_SIZE, placed.w + 0.18);
        } else if (axis === 'z' && placed.d < INITIAL_SIZE) {
          placed.d = Math.min(INITIAL_SIZE, placed.d + 0.18);
        }
      }

      this.stack.push(placed);
      this.rings.push({
        x: placed.x,
        z: placed.z,
        w: placed.w,
        d: placed.d,
        y: placed.y + BLOCK_HEIGHT * 0.5,
        progress: 0,
        combo: this.combo,
      });
      const pt = this.project(placed.x, placed.y + BLOCK_HEIGHT, placed.z);
      this.floats.push({
        x: pt.x,
        y: pt.y - 14,
        text: this.combo >= 2 ? `Tam İsabet · x${this.combo}` : 'Tam İsabet',
        alpha: 1,
        life: 0,
        color: '#FBBF24',
      });
      this.shakeTimer = 0.11;
      this.shakeMagnitude = Math.min(2.2 + this.combo * 0.4, 5.5);
      this.audio.playPerfect(this.combo);
      this.score += 1;
      this.markEvent('perfect');
    } else {
      // Sliced placement
      this.combo = 0;
      const overlap = size - absDelta;
      const placed: StackBlock = { ...current };
      const piece: DebrisPiece = {
        x: current.x,
        z: current.z,
        w: current.w,
        d: current.d,
        y: current.y,
        vx: 0,
        vz: 0,
        vy: -0.4,
        alpha: 1,
        colorIndex: current.colorIndex,
      };

      if (axis === 'x') {
        placed.w = overlap;
        placed.x = prev.x + delta / 2;
        piece.w = absDelta;
        piece.x = delta > 0 ? placed.x + overlap / 2 + absDelta / 2 : placed.x - overlap / 2 - absDelta / 2;
        piece.vx = delta > 0 ? 1.65 : -1.65;
      } else {
        placed.d = overlap;
        placed.z = prev.z + delta / 2;
        piece.d = absDelta;
        piece.z = delta > 0 ? placed.z + overlap / 2 + absDelta / 2 : placed.z - overlap / 2 - absDelta / 2;
        piece.vz = delta > 0 ? 1.65 : -1.65;
      }

      this.stack.push(placed);
      this.debris.push(piece);
      this.audio.playPlace(this.score);
      this.score += 1;
      this.markEvent('place');
    }

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
      setBestScore(this.mode, this.bestScore);
    }

    // Increase speed smoothly with tower height
    const baseSpeed = this.mode === 'fast' ? 4.4 : 3.05;
    const speedStep = this.mode === 'fast' ? 0.14 : 0.095;
    const maxSpeed = this.mode === 'fast' ? 8.6 : 6.7;
    this.speed = Math.min(maxSpeed, baseSpeed + this.score * speedStep);

    this.targetCameraY = Math.max(0, (this.stack.length - 4) * BLOCK_HEIGHT);
    this.spawnNextBlock();
    this.emit();
  }

  private setupPreviewTower(): void {
    this.stack = [
      { x: 0, z: 0, w: INITIAL_SIZE, d: INITIAL_SIZE, y: -BLOCK_HEIGHT * 2, colorIndex: 0 },
      { x: 0, z: 0, w: INITIAL_SIZE, d: INITIAL_SIZE, y: -BLOCK_HEIGHT, colorIndex: 0 },
    ];
    let w = INITIAL_SIZE;
    let d = INITIAL_SIZE;
    for (let i = 0; i < 6; i++) {
      if (i > 0) {
        if (i % 2 === 0) w = Math.max(1.85, w - 0.14);
        else d = Math.max(1.85, d - 0.16);
      }
      this.stack.push({
        x: 0,
        z: 0,
        w,
        d,
        y: i * BLOCK_HEIGHT,
        colorIndex: i + 1,
      });
    }
    this.activeBlock = {
      x: 0,
      z: 0,
      w: w - 0.1,
      d,
      y: 6 * BLOCK_HEIGHT,
      colorIndex: 8,
      axis: 'x',
    };
    this.debris = [];
    this.rings = [];
    this.floats = [];
    this.cameraY = BLOCK_HEIGHT * 1.6;
    this.targetCameraY = BLOCK_HEIGHT * 1.6;
  }

  private spawnNextBlock(): void {
    const prev = this.stack[this.stack.length - 1];
    const axis: 'x' | 'z' = this.stack.length % 2 === 1 ? 'x' : 'z';
    this.direction = Math.random() > 0.5 ? 1 : -1;
    const offset = -this.direction * (SWING_BOUND - 0.15);

    this.activeBlock = {
      x: axis === 'x' ? prev.x + offset : prev.x,
      z: axis === 'z' ? prev.z + offset : prev.z,
      w: prev.w,
      d: prev.d,
      y: prev.y + BLOCK_HEIGHT,
      colorIndex: prev.colorIndex + 1,
      axis,
    };
  }

  private triggerGameOver(): void {
    this.state = 'GAME_OVER';
    this.shakeTimer = 0.24;
    this.shakeMagnitude = 6.5;
    this.audio.playGameOver();
    this.markEvent('gameover');
    if (this.score > 0) {
      this.onGameFinished({
        mode: this.mode,
        score: this.score,
        perfectCount: this.perfectCount,
        maxCombo: this.maxCombo,
      });
    }
    this.emit();
  }

  private markEvent(ev: GameSnapshot['lastEvent']): void {
    this.lastEvent = ev;
    this.lastEventId += 1;
  }

  private emit(): void {
    this.onSnapshot({
      state: this.state,
      mode: this.mode,
      score: this.score,
      bestScore: this.bestScore,
      combo: this.combo,
      maxCombo: this.maxCombo,
      perfectCount: this.perfectCount,
      lastEvent: this.lastEvent,
      lastEventId: this.lastEventId,
      isNewBest: this.isNewBest,
    });
  }

  private getScale(): number {
    const base = Math.min(this.width, this.height);
    return Math.max(28, Math.min(54, base * 0.088));
  }

  private project(x: number, y: number, z: number): { x: number; y: number } {
    const scale = this.getScale();
    const ox = this.width * 0.5;
    const oy = this.height * 0.68;
    const isoX = (x - z) * 0.88 * scale;
    const isoY = (x + z) * 0.44 * scale - (y - this.cameraY) * scale * 1.12;
    return { x: ox + isoX, y: oy + isoY };
  }

  private drawSlab(
    block: { x: number; y: number; z: number; w: number; d: number; colorIndex: number },
    alpha = 1,
    highlight = false,
  ): void {
    const ctx = this.ctx;
    const { x, y, z, w, d } = block;
    const hw = w / 2;
    const hd = d / 2;
    const topY = y + BLOCK_HEIGHT;

    const tTop = this.project(x - hw, topY, z - hd);
    const tRight = this.project(x + hw, topY, z - hd);
    const tFront = this.project(x + hw, topY, z + hd);
    const tLeft = this.project(x - hw, topY, z + hd);

    const bRight = this.project(x + hw, y, z - hd);
    const bFront = this.project(x + hw, y, z + hd);
    const bLeft = this.project(x - hw, y, z + hd);

    const tone = getTone(block.colorIndex);
    ctx.save();
    ctx.globalAlpha = alpha;

    // Left visible face (z = +hd)
    ctx.beginPath();
    ctx.moveTo(tLeft.x, tLeft.y);
    ctx.lineTo(tFront.x, tFront.y);
    ctx.lineTo(bFront.x, bFront.y);
    ctx.lineTo(bLeft.x, bLeft.y);
    ctx.closePath();
    ctx.fillStyle = tone.left;
    ctx.fill();

    // Right visible face (x = +hw)
    ctx.beginPath();
    ctx.moveTo(tFront.x, tFront.y);
    ctx.lineTo(tRight.x, tRight.y);
    ctx.lineTo(bRight.x, bRight.y);
    ctx.lineTo(bFront.x, bFront.y);
    ctx.closePath();
    ctx.fillStyle = tone.right;
    ctx.fill();

    // Top lit face
    ctx.beginPath();
    ctx.moveTo(tTop.x, tTop.y);
    ctx.lineTo(tRight.x, tRight.y);
    ctx.lineTo(tFront.x, tFront.y);
    ctx.lineTo(tLeft.x, tLeft.y);
    ctx.closePath();
    ctx.fillStyle = tone.top;
    ctx.fill();

    // Crisp rim bevel for architectural clarity
    ctx.strokeStyle = highlight ? 'rgba(251, 191, 36, 0.7)' : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = highlight ? 1.5 : 0.85;
    ctx.stroke();

    ctx.restore();
  }

  private drawPulseRing(ring: PulseRing): void {
    const ctx = this.ctx;
    const expand = ring.progress * 0.85;
    const hw = ring.w / 2 + expand;
    const hd = ring.d / 2 + expand;
    const p1 = this.project(ring.x - hw, ring.y, ring.z - hd);
    const p2 = this.project(ring.x + hw, ring.y, ring.z - hd);
    const p3 = this.project(ring.x + hw, ring.y, ring.z + hd);
    const p4 = this.project(ring.x - hw, ring.y, ring.z + hd);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(p4.x, p4.y);
    ctx.closePath();
    ctx.strokeStyle = ring.combo >= 3 ? '#FBBF24' : '#34D399';
    ctx.globalAlpha = Math.max(0, 1 - ring.progress) * 0.9;
    ctx.lineWidth = 2.5 - ring.progress * 1.5;
    ctx.stroke();
    ctx.restore();
  }

  private update(dt: number): void {
    if (this.state === 'PAUSED') return;

    this.previewTime += dt;

    // Smooth camera tracking
    const camLerp = 1 - Math.exp(-7 * dt);
    this.cameraY += (this.targetCameraY - this.cameraY) * camLerp;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.state === 'TITLE_MENU' && this.activeBlock) {
      this.activeBlock.x = Math.sin(this.previewTime * 1.15) * 1.6;
    }

    if (this.state === 'PLAYING' && this.activeBlock) {
      const axis = this.activeBlock.axis || 'x';
      const prev = this.stack[this.stack.length - 1];
      if (axis === 'x') {
        this.activeBlock.x += this.direction * this.speed * dt;
        const rel = this.activeBlock.x - prev.x;
        if (rel > SWING_BOUND) {
          this.activeBlock.x = prev.x + SWING_BOUND;
          this.direction = -1;
        } else if (rel < -SWING_BOUND) {
          this.activeBlock.x = prev.x - SWING_BOUND;
          this.direction = 1;
        }
      } else {
        this.activeBlock.z += this.direction * this.speed * dt;
        const rel = this.activeBlock.z - prev.z;
        if (rel > SWING_BOUND) {
          this.activeBlock.z = prev.z + SWING_BOUND;
          this.direction = -1;
        } else if (rel < -SWING_BOUND) {
          this.activeBlock.z = prev.z - SWING_BOUND;
          this.direction = 1;
        }
      }
    }

    // Update debris
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.vy -= 14.5 * dt;
      d.x += d.vx * dt;
      d.z += d.vz * dt;
      d.y += d.vy * dt;
      d.alpha -= dt * 0.9;
      if (d.alpha <= 0) this.debris.splice(i, 1);
    }

    // Update pulse rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.progress += dt * 2.1;
      if (r.progress >= 1) this.rings.splice(i, 1);
    }

    // Update floating labels
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life += dt;
      f.y -= dt * 38;
      f.alpha = Math.max(0, 1 - f.life / 0.95);
      if (f.life >= 0.95) this.floats.splice(i, 1);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle atmospheric horizon gradient shifting slowly with tower height
    const progress = Math.min(1, this.score / 50);
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    const topR = Math.round(lerp(15, 28, progress));
    const topG = Math.round(lerp(23, 25, progress));
    const topB = Math.round(lerp(42, 48, progress));
    bgGrad.addColorStop(0, `rgb(${topR}, ${topG}, ${topB})`);
    bgGrad.addColorStop(0.55, '#111C31');
    bgGrad.addColorStop(1, '#0B1220');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Soft amber architectural backlight behind tower axis
    const rad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.45,
      20,
      this.width * 0.5,
      this.height * 0.45,
      Math.max(this.width, this.height) * 0.55,
    );
    rad.addColorStop(0, 'rgba(245, 158, 11, 0.08)');
    rad.addColorStop(0.55, 'rgba(16, 185, 129, 0.03)');
    rad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Camera micro-shake offset
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      const m = this.shakeMagnitude * (this.shakeTimer / 0.24);
      sx = (Math.random() - 0.5) * 2 * m;
      sy = (Math.random() - 0.5) * 2 * m;
    }

    ctx.save();
    ctx.translate(sx, sy);

    // Draw subtle architectural reference lines on the ground plane
    const gridAlpha = Math.max(0, 0.09 - this.cameraY * 0.018);
    if (gridAlpha > 0.005) {
      ctx.strokeStyle = `rgba(148, 163, 184, ${gridAlpha})`;
      ctx.lineWidth = 1;
      for (let g = -5; g <= 5; g += 2.5) {
        const a = this.project(g, -BLOCK_HEIGHT * 2, -5);
        const b = this.project(g, -BLOCK_HEIGHT * 2, 5);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        const c = this.project(-5, -BLOCK_HEIGHT * 2, g);
        const d = this.project(5, -BLOCK_HEIGHT * 2, g);
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }
    }

    // Draw visible stacked blocks (skip very deep off-screen blocks)
    const startIdx = Math.max(0, this.stack.length - 28);
    for (let i = startIdx; i < this.stack.length; i++) {
      const b = this.stack[i];
      this.drawSlab(b, 1, i === this.stack.length - 1 && this.state === 'PLAYING');
    }

    // Draw active pulse rings
    for (const r of this.rings) {
      this.drawPulseRing(r);
    }

    // Draw active swinging slab
    if (this.activeBlock) {
      this.drawSlab(this.activeBlock, this.state === 'TITLE_MENU' ? 0.92 : 1, true);
    }

    // Draw falling sliced debris
    for (const d of this.debris) {
      this.drawSlab(d, d.alpha, false);
    }

    // Draw floating feedback text
    for (const f of this.floats) {
      ctx.save();
      ctx.globalAlpha = f.alpha;
      ctx.font = '600 14px "Outfit", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.update(dt);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };
}
