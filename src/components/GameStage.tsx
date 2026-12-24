import React, { useEffect, useRef } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { GameAudio } from '../game/audio';
import { StackEngine } from '../game/stackEngine';
import { GameMode, GameSnapshot } from '../game/types';

interface GameStageProps {
  snapshot: GameSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onSnapshot: (snap: GameSnapshot) => void;
  onGameFinished: (data: { mode: GameMode; score: number; perfectCount: number; maxCombo: number }) => void;
  audio: GameAudio;
  engineRef: React.MutableRefObject<StackEngine | null>;
}

export const GameStage: React.FC<GameStageProps> = ({
  snapshot,
  muted,
  onToggleMute,
  onSnapshot,
  onGameFinished,
  audio,
  engineRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onSnapshotRef = useRef(onSnapshot);
  const onGameFinishedRef = useRef(onGameFinished);

  onSnapshotRef.current = onSnapshot;
  onGameFinishedRef.current = onGameFinished;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new StackEngine(
      canvas,
      audio,
      (snap) => onSnapshotRef.current(snap),
      (data) => onGameFinishedRef.current(data),
    );
    engineRef.current = engine;

    const handleResize = () => engine.resize();
    const resizeObserver = new ResizeObserver(() => engine.resize());
    resizeObserver.observe(canvas);
    window.addEventListener('resize', handleResize);

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        engine.drop();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        engine.togglePause();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
  }, [audio, engineRef]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (snapshot.state === 'PLAYING') {
      e.preventDefault();
      engineRef.current?.drop();
    }
  };

  const handleModeChange = (mode: GameMode) => {
    engineRef.current?.setMode(mode);
  };

  const handleStart = () => {
    engineRef.current?.start(snapshot.mode);
  };

  const handleTogglePause = () => {
    engineRef.current?.togglePause();
  };

  const handleReturnToTitle = () => {
    engineRef.current?.returnToTitle();
  };

  return (
    <div className="relative flex flex-col w-full h-full min-h-[460px] lg:min-h-[600px] rounded-2xl overflow-hidden border border-slate-700/60 bg-[#0B1220]">
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        className="game-canvas block w-full h-full flex-1 cursor-pointer"
        aria-label="Kule oyun alanı"
      />

      {/* Active Gameplay HUD (unobtrusive top row) */}
      {snapshot.state !== 'TITLE_MENU' && (
        <div className="pointer-events-none absolute top-0 left-0 right-0 flex items-start justify-between p-5">
          <div>
            <div className="font-display text-4xl sm:text-5xl font-bold leading-none tracking-tight text-slate-50 tabular-nums">
              {snapshot.score}
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs text-slate-300 tabular-nums">
              <span>En İyi: {snapshot.bestScore}</span>
              <span aria-hidden="true">·</span>
              <span>{snapshot.mode === 'fast' ? 'Hızlı' : 'Klasik'}</span>
              {snapshot.combo >= 2 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-400">Seri x{snapshot.combo}</span>
                </>
              )}
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
              className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-slate-900/70 border border-slate-600/50 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label={snapshot.state === 'PAUSED' ? 'Devam et' : 'Duraklat'}
              className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-slate-900/70 border border-slate-600/50 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {snapshot.state === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {/* Subtle tap instruction at bottom during early floors */}
      {snapshot.state === 'PLAYING' && snapshot.score < 2 && (
        <div className="pointer-events-none absolute bottom-5 left-0 right-0 text-center text-xs font-medium text-slate-300/90">
          Bloku bırakmak için dokun veya Boşluk tuşuna bas
        </div>
      )}

      {/* Title Menu Overlay */}
      {snapshot.state === 'TITLE_MENU' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-950/45 backdrop-blur-[3px]">
          <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-slate-50 text-balance">
            Kule
          </h1>
          <p className="mt-3 max-w-xs text-sm sm:text-base text-slate-300 leading-relaxed">
            Bloku tam hizada bırak, kesilmeden kuleyi olabildiğince yükselt.
          </p>

          <div
            className="mt-6 inline-flex items-center gap-1 rounded-xl bg-slate-900/80 p-1 border border-slate-700/70"
            role="group"
            aria-label="Oyun modu"
          >
            <button
              type="button"
              onClick={() => handleModeChange('classic')}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                snapshot.mode === 'classic'
                  ? 'bg-slate-700/80 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Klasik
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('fast')}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                snapshot.mode === 'fast'
                  ? 'bg-slate-700/80 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Hızlı
            </button>
          </div>

          <button
            type="button"
            onClick={handleStart}
            className="mt-5 inline-flex items-center justify-center gap-2 min-h-[48px] px-9 py-3 rounded-xl bg-amber-500 text-slate-950 font-semibold text-base hover:bg-amber-400 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            <Play className="w-4 h-4 fill-current" />
            Oyna
          </button>

          <div className="mt-5 flex items-center gap-2 text-xs text-slate-300/90 tabular-nums">
            <span>En İyi: {snapshot.bestScore}</span>
            <span aria-hidden="true">·</span>
            <span>Dokun veya Boşluk</span>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {snapshot.state === 'PAUSED' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-950/65 backdrop-blur-sm">
          <h2 className="font-display text-3xl font-bold text-slate-50">Duraklatıldı</h2>
          <p className="mt-2 text-sm text-slate-300">Hazır olduğunda kaldığın yerden devam et.</p>
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={handleTogglePause}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-7 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              Devam Et
            </button>
            <button
              type="button"
              onClick={handleReturnToTitle}
              className="inline-flex items-center justify-center min-h-[46px] px-5 py-2.5 rounded-xl bg-slate-800 border border-slate-600/60 text-slate-200 font-medium text-sm hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              Ana Menü
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {snapshot.state === 'GAME_OVER' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-950/68 backdrop-blur-sm">
          <div className="text-xs font-medium text-slate-300">
            {snapshot.isNewBest ? 'Yeni Rekor' : 'Oyun Bitti'}
          </div>
          <h2 className="mt-1 font-display text-5xl font-bold text-slate-50 tabular-nums">
            {snapshot.score}
          </h2>

          <div className="mt-6 flex items-center justify-center gap-6 sm:gap-8 text-center tabular-nums">
            <div>
              <div className="text-xs text-slate-400">En İyi</div>
              <div className="mt-1 font-display text-xl font-semibold text-slate-100">{snapshot.bestScore}</div>
            </div>
            <div className="h-8 w-px bg-slate-700/80" aria-hidden="true" />
            <div>
              <div className="text-xs text-slate-400">Tam İsabet</div>
              <div className="mt-1 font-display text-xl font-semibold text-amber-400">{snapshot.perfectCount}</div>
            </div>
            <div className="h-8 w-px bg-slate-700/80" aria-hidden="true" />
            <div>
              <div className="text-xs text-slate-400">En Uzun Seri</div>
              <div className="mt-1 font-display text-xl font-semibold text-emerald-400">{snapshot.maxCombo}</div>
            </div>
          </div>

          <div className="mt-7 flex items-center gap-3">
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              <RotateCcw className="w-4 h-4" />
              Tekrar Oyna
            </button>
            <button
              type="button"
              onClick={handleReturnToTitle}
              className="inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded-xl bg-slate-800/90 border border-slate-600/60 text-slate-200 font-medium text-sm hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              Mod Değiştir
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
