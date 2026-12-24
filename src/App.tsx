import React, { useCallback, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { DownloadPanel } from './components/DownloadPanel';
import { GameStage } from './components/GameStage';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ScoresPanel } from './components/ScoresPanel';
import { GameAudio } from './game/audio';
import { StackEngine } from './game/stackEngine';
import {
  clearScoreHistory,
  getBestScore,
  getMutedPreference,
  getScoreHistory,
  saveScoreEntry,
  setMutedPreference,
} from './game/storage';
import { GameMode, GameSnapshot, ScoreEntry } from './game/types';
import { useOnlineStatus } from './hooks/useOnlineStatus';

type SideTab = 'download' | 'scores';
type MobileTab = 'game' | 'download' | 'scores';

const INITIAL_SNAPSHOT: GameSnapshot = {
  state: 'TITLE_MENU',
  mode: 'classic',
  score: 0,
  bestScore: 0,
  combo: 0,
  maxCombo: 0,
  perfectCount: 0,
  lastEvent: 'none',
  lastEventId: 0,
  isNewBest: false,
};

export default function App() {
  const isOnline = useOnlineStatus();
  const [muted, setMuted] = useState<boolean>(() => getMutedPreference());
  const audio = useMemo(() => new GameAudio(getMutedPreference()), []);
  const engineRef = useRef<StackEngine | null>(null);

  const [snapshot, setSnapshot] = useState<GameSnapshot>(() => ({
    ...INITIAL_SNAPSHOT,
    bestScore: getBestScore('classic'),
  }));
  const [history, setHistory] = useState<ScoreEntry[]>(() => getScoreHistory());
  const [bestClassic, setBestClassic] = useState<number>(() => getBestScore('classic'));
  const [bestFast, setBestFast] = useState<number>(() => getBestScore('fast'));
  const [sideTab, setSideTab] = useState<SideTab>('download');
  const [mobileTab, setMobileTab] = useState<MobileTab>('game');

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audio.setMuted(next);
      setMutedPreference(next);
      return next;
    });
  }, [audio]);

  const handleGameFinished = useCallback(
    (data: { mode: GameMode; score: number; perfectCount: number; maxCombo: number }) => {
      const updated = saveScoreEntry(data);
      setHistory(updated);
      setBestClassic(getBestScore('classic'));
      setBestFast(getBestScore('fast'));
    },
    [],
  );

  const handleClearScores = useCallback(() => {
    clearScoreHistory();
    setHistory([]);
    setBestClassic(0);
    setBestFast(0);
    setSnapshot((prev) => ({ ...prev, bestScore: 0 }));
  }, []);

  const openDownloadSection = useCallback(() => {
    setSideTab('download');
    setMobileTab('download');
  }, []);

  const openScoresSection = useCallback(() => {
    setSideTab('scores');
    setMobileTab('scores');
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#0F172A] text-slate-100">
      {/* Top Bar Contract: 3 zones, gap-8, single-line controls */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0F172A]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#oyun"
            onClick={(e) => {
              e.preventDefault();
              setMobileTab('game');
            }}
            className="font-display text-xl font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
          >
            Kule
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            <a
              href="#oyun"
              onClick={(e) => {
                e.preventDefault();
                setMobileTab('game');
              }}
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Oyun
            </a>
            <button
              type="button"
              onClick={openDownloadSection}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                sideTab === 'download' ? 'text-slate-100' : 'hover:text-slate-100'
              }`}
            >
              Android APK
            </button>
            <button
              type="button"
              onClick={openScoresSection}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                sideTab === 'scores' ? 'text-slate-100' : 'hover:text-slate-100'
              }`}
            >
              Skorlar
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <PWAInstallButton onFallbackClick={openDownloadSection} />
          </div>
        </div>
      </header>

      {/* Mobile Tab Switcher (compact, respects 15% sticky height cap) */}
      <div className="md:hidden px-4 pt-3">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => setMobileTab('game')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              mobileTab === 'game' ? 'bg-slate-800 text-white' : 'text-slate-400'
            }`}
          >
            Oyun
          </button>
          <button
            type="button"
            onClick={openDownloadSection}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              mobileTab === 'download' ? 'bg-slate-800 text-white' : 'text-slate-400'
            }`}
          >
            APK & İndir
          </button>
          <button
            type="button"
            onClick={openScoresSection}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              mobileTab === 'scores' ? 'bg-slate-800 text-white' : 'text-slate-400'
            }`}
          >
            Skorlar
          </button>
        </div>
      </div>

      {/* Main Content Area: Full 1440px balanced 2-column desktop layout */}
      <main id="oyun" className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Dominant Game Stage */}
          <section
            className={`lg:col-span-8 flex flex-col ${
              mobileTab === 'game' ? 'flex' : 'hidden md:flex'
            }`}
            aria-label="Kule Oyunu"
          >
            <GameStage
              snapshot={snapshot}
              muted={muted}
              onToggleMute={handleToggleMute}
              onSnapshot={setSnapshot}
              onGameFinished={handleGameFinished}
              audio={audio}
              engineRef={engineRef}
            />
          </section>

          {/* Companion Panel (APK / Downloads & Scores) */}
          <aside
            className={`lg:col-span-4 flex flex-col rounded-2xl bg-slate-800/45 border border-slate-700/60 p-6 ${
              mobileTab !== 'game' ? 'flex md:hidden lg:flex' : 'hidden lg:flex'
            }`}
          >
            {/* Desktop Segmented Control */}
            <div className="hidden lg:grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/60 mb-6">
              <button
                type="button"
                onClick={() => setSideTab('download')}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  sideTab === 'download'
                    ? 'bg-slate-700/80 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                APK & İndir
              </button>
              <button
                type="button"
                onClick={() => setSideTab('scores')}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  sideTab === 'scores'
                    ? 'bg-slate-700/80 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Skorlar
              </button>
            </div>

            {/* Active Panel Body */}
            <div className="flex-1">
              {sideTab === 'download' ? (
                <DownloadPanel />
              ) : (
                <ScoresPanel
                  bestClassic={bestClassic}
                  bestFast={bestFast}
                  history={history}
                  onClear={handleClearScores}
                />
              )}
            </div>
          </aside>
        </div>

        {/* Tablet secondary section below game */}
        <section className="hidden md:block lg:hidden mt-6 rounded-2xl bg-slate-800/45 border border-slate-700/60 p-6">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-700/60 mb-6 max-w-xs">
            <button
              type="button"
              onClick={() => setSideTab('download')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                sideTab === 'download'
                  ? 'bg-slate-700/80 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              APK & İndir
            </button>
            <button
              type="button"
              onClick={() => setSideTab('scores')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                sideTab === 'scores'
                  ? 'bg-slate-700/80 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Skorlar
            </button>
          </div>
          {sideTab === 'download' ? (
            <DownloadPanel />
          ) : (
            <ScoresPanel
              bestClassic={bestClassic}
              bestFast={bestFast}
              history={history}
              onClear={handleClearScores}
            />
          )}
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="hidden sm:block border-t border-slate-800/80 py-4 px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between text-xs text-slate-400">
          <span>Kule</span>
          <span>Dokun veya Boşluk tuşuyla blok bırak · P ile duraklat</span>
        </div>
      </footer>

      {/* Offline Connectivity Notice */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          Çevrimdışı mod — Oyun önbellekten çalışıyor
        </div>
      )}
    </div>
  );
}
