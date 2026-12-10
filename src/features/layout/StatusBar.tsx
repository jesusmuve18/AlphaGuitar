import { AlertCircle, CheckCircle2, FileAudio, Pencil, Play } from 'lucide-react';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import { getBarFillInfo } from '../../core/notation/barDuration';
import { formatTuningLabel } from '../../core/notation/chordNotation';
import { useEditorStore } from '../../store/useEditorStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useScoreStore } from '../../store/useScoreStore';

interface StatusBarProps {
  onOpenSoundFont: () => void;
}

/**
 * VSCode-style 24px Status Bar along the bottom edge showing Mode, Track/Tuning,
 * Cursor coordinates, Bar Fill validation (F4), SoundFont, Speed/BPM, and Zoom.
 */
export function StatusBar({ onOpenSoundFont }: StatusBarProps) {
  const isEditMode = useEditorStore((s) => s.isEditMode);
  const toggleEditMode = useEditorStore((s) => s.toggleEditMode);
  const doc = useEditorStore((s) => s.document);
  const cursor = useEditorStore((s) => s.cursor);
  const selection = useEditorStore((s) => s.selection);
  const findNextInvalidBarIndex = useEditorStore((s) => s.findNextInvalidBarIndex);

  const tracks = useScoreStore((s) => s.tracks);
  const soundFont = useScoreStore((s) => s.soundFont);
  const chordNotation = useScoreStore((s) => s.chordNotation);
  const zoom = useScoreStore((s) => s.zoom);

  const playbackSpeed = usePlayerStore((s) => s.playbackSpeed);
  const baseTempo = usePlayerStore((s) => s.baseTempo);
  const isReady = usePlayerStore((s) => s.isReady);

  const activeTrackMeta = tracks[cursor.trackIndex] ?? tracks[0];
  const cursorBar = doc?.tracks[cursor.trackIndex]?.bars[cursor.barIndex];
  const cursorMb = doc?.masterBars[cursor.barIndex];
  const barFill = getBarFillInfo(cursorBar, cursorMb);
  const effectiveBpm = Math.round(baseTempo * playbackSpeed);

  const handleCheckBarDuration = () => {
    const idx = findNextInvalidBarIndex();
    if (idx !== null) {
      alphaTabBridge.jumpToBar(idx);
    }
  };

  return (
    <footer
      className="shrink-0 h-6 px-2.5 border-t flex items-center justify-between text-[11px] select-none"
      style={{
        backgroundColor: 'var(--ag-activity)',
        borderColor: 'var(--ag-border)',
        color: 'var(--ag-text-secondary)',
      }}
    >
      {/* Left Status Items */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={toggleEditMode}
          className={`flex items-center gap-1 px-1.5 h-4 rounded-xs text-[10px] font-semibold tracking-wide cursor-pointer ${
            isEditMode ? 'ag-accent-bg' : 'opacity-80 hover:opacity-100'
          }`}
          title="Alternar Modo Edición / Lectura (E)"
        >
          {isEditMode ? (
            <>
              <Pencil className="w-2.5 h-2.5" />
              <span>EDICIÓN</span>
            </>
          ) : (
            <>
              <Play className="w-2.5 h-2.5" />
              <span>LECTURA</span>
            </>
          )}
        </button>

        {activeTrackMeta && (
          <span className="truncate hidden md:inline opacity-85">
            {activeTrackMeta.index + 1}. {activeTrackMeta.name}{' '}
            <span className="font-mono text-[10px] opacity-70">
              ({formatTuningLabel(activeTrackMeta.tuningLabel, chordNotation)})
            </span>
          </span>
        )}

        <span className="font-mono text-[10px] opacity-80">
          C{cursor.barIndex + 1} · P{cursor.beatIndex + 1} · Cda {cursor.stringNumber}
          {selection ? ' · Sel' : ''}
        </span>

        {/* Bar Fill Indicator + F4 Check Bar Duration button */}
        {doc && (
          <button
            type="button"
            onClick={handleCheckBarDuration}
            className={`flex items-center gap-1 px-1.5 rounded-xs font-mono text-[10px] font-semibold cursor-pointer ${
              barFill.status === 'complete'
                ? 'text-emerald-400'
                : barFill.status === 'empty'
                  ? 'opacity-65'
                  : 'text-rose-400'
            }`}
            title="Llenado del compás actual (F4 para saltar al siguiente compás incompleto)"
          >
            {barFill.status === 'complete' ? (
              <CheckCircle2 className="w-3 h-3" />
            ) : barFill.status === 'incomplete' || barFill.status === 'overflow' ? (
              <AlertCircle className="w-3 h-3" />
            ) : null}
            <span>{barFill.displayText}</span>
          </button>
        )}
      </div>

      {/* Right Status Items */}
      <div className="flex items-center gap-3 shrink-0 font-mono text-[10px] opacity-80">
        <button
          type="button"
          onClick={onOpenSoundFont}
          className="hidden sm:flex items-center gap-1 hover:opacity-100 cursor-pointer"
          title="Cambiar SoundFont (.sf2 / .sf3)"
        >
          <FileAudio className="w-3 h-3" />
          <span className="max-w-[140px] truncate">
            {soundFont?.name ?? 'SoundFont'}
          </span>
        </button>

        <span className={isReady ? 'text-emerald-500 font-semibold' : 'opacity-65'}>
          {isReady ? '● Audio' : '○ Audio'}
        </span>

        <span>
          {Math.round(playbackSpeed * 100)}% · {effectiveBpm} BPM
        </span>

        <span>{Math.round(zoom * 100)}%</span>
        <span className="hidden lg:inline opacity-60">GPLv3</span>
      </div>
    </footer>
  );
}

