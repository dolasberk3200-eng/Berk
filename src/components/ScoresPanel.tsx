import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ScoreEntry } from '../game/types';

interface ScoresPanelProps {
  bestClassic: number;
  bestFast: number;
  history: ScoreEntry[];
  onClear: () => void;
}

function formatDateShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export const ScoresPanel: React.FC<ScoresPanelProps> = ({
  bestClassic,
  bestFast,
  history,
  onClear,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      {/* Personal Best Summary */}
      <div className="grid grid-cols-2 gap-4 pb-5 border-b border-slate-700/50 tabular-nums">
        <div>
          <div className="text-xs text-slate-400">Klasik En İyi</div>
          <div className="mt-1 font-display text-3xl font-bold text-slate-50">{bestClassic}</div>
        </div>
        <div>
          <div className="text-xs text-slate-400">Hızlı En İyi</div>
          <div className="mt-1 font-display text-3xl font-bold text-amber-400">{bestFast}</div>
        </div>
      </div>

      {/* Recent Runs */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-100">Son Oyunlar</h3>
          {history.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors min-h-[32px] px-2 -mr-2 rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Temizle
            </button>
          )}
          {confirmClear && (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  onClear();
                  setConfirmClear(false);
                }}
                className="font-semibold text-rose-400 hover:text-rose-300"
              >
                Sil
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                Vazgeç
              </button>
            </div>
          )}
        </div>

        {history.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 leading-relaxed">
            Henüz kayıtlı oyun yok. İlk turunu tamamladığında skorların burada görünür.
          </div>
        ) : (
          <div className="divide-y divide-slate-700/40">
            {history.slice(0, 7).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between py-2.5 text-sm tabular-nums"
              >
                <div>
                  <div className="font-medium text-slate-100">
                    {item.mode === 'fast' ? 'Hızlı' : 'Klasik'}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {formatDateShort(item.playedAt)}
                    {item.perfectCount > 0 ? ` · ${item.perfectCount} tam isabet` : ''}
                  </div>
                </div>
                <div className="font-display text-lg font-semibold text-slate-50">
                  {item.score}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-1 text-xs text-slate-400">
        Skorlar yalnızca bu cihazda saklanır.
      </div>
    </div>
  );
};
