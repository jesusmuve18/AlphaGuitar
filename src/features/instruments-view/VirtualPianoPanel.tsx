import { X } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';
import { useUIStore } from '../../store/useUIStore';

const BLACK_KEY_OFFSETS = new Set([1, 3, 6, 8, 10]);
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export function VirtualPianoPanel({ embedded = false }: { embedded?: boolean }) {
  const showBottomPanel = useUIStore((s) => s.showBottomPanel);
  const bottomPanelTab = useUIStore((s) => s.bottomPanelTab);
  const toggleBottomPanel = useUIStore((s) => s.toggleBottomPanel);
  const showPiano = embedded || (showBottomPanel && bottomPanelTab === 'piano');

  const doc = useEditorStore((s) => s.document);
  const cursor = useEditorStore((s) => s.cursor);
  const setExactNote = useEditorStore((s) => s.setExactNote);
  const setEditMode = useEditorStore((s) => s.setEditMode);

  if (!showPiano || !doc) return null;

  const track = doc.tracks[cursor.trackIndex];
  if (!track || track.isPercussion) return null;

  const tuning = track.tuning.length > 0 ? track.tuning : [64, 59, 55, 50, 45, 40];
  const capo = track.capo ?? 0;
  const currentBeat = track.bars[cursor.barIndex]?.beats[cursor.beatIndex];

  const activeMidis = new Set<number>();
  for (const n of currentBeat?.notes ?? []) {
    const baseMidi = tuning[n.string - 1];
    if (baseMidi !== undefined) {
      activeMidis.add(baseMidi + capo + n.fret);
    }
  }

  // Range: E2 (40) to E6 (88) — covers full guitar + bass + melody range
  const startMidi = 40;
  const endMidi = 88;
  const allKeys = Array.from(
    { length: endMidi - startMidi + 1 },
    (_, i) => startMidi + i
  );

  const handleKeyClick = (midi: number) => {
    // Pick best string/fret (preferring current string if playable 0..24)
    const curBase = tuning[cursor.stringNumber - 1];
    if (curBase !== undefined) {
      const f = midi - (curBase + capo);
      if (f >= 0 && f <= 24) {
        setEditMode(true);
        setExactNote(cursor.stringNumber, f);
        return;
      }
    }
    let best: { str: number; fret: number } | null = null;
    for (let i = 0; i < tuning.length; i++) {
      const f = midi - (tuning[i] + capo);
      if (f >= 0 && f <= 24 && (!best || f < best.fret)) {
        best = { str: i + 1, fret: f };
      }
    }
    if (best) {
      setEditMode(true);
      setExactNote(best.str, best.fret);
    }
  };

  return (
    <section
      className={`shrink-0 px-3 py-2 select-none overflow-x-auto ${embedded ? '' : 'border-t'}`}
      style={{
        backgroundColor: 'var(--ag-panel-alt)',
        borderColor: 'var(--ag-border)',
      }}
    >
      <div className="flex items-center justify-between mb-1.5 text-[11px]">
        <div className="flex items-center gap-2">
          <span className="font-semibold">Teclado Virtual — {track.name}</span>
          <span style={{ color: 'var(--ag-text-muted)' }}>
            Haz clic en una tecla para escribir la nota en la tablatura
          </span>
        </div>
        {!embedded && (
          <button
            type="button"
            onClick={toggleBottomPanel}
            className="p-0.5 rounded opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex items-end h-20 min-w-[740px] rounded-md overflow-hidden border" style={{ borderColor: 'var(--ag-border)' }}>
        {allKeys.map((midi) => {
          const pc = midi % 12;
          const isBlack = BLACK_KEY_OFFSETS.has(pc);
          const isActive = activeMidis.has(midi);
          const label = `${NOTE_NAMES[pc]}${Math.floor(midi / 12) - 1}`;

          if (isBlack) {
            return (
              <button
                key={midi}
                type="button"
                onClick={() => handleKeyClick(midi)}
                className="relative -mx-2 z-20 w-4 h-12 self-start rounded-b border border-zinc-900 transition cursor-pointer"
                style={{
                  backgroundColor: isActive ? 'var(--ag-accent)' : '#18181f',
                }}
                title={label}
              />
            );
          }

          return (
            <button
              key={midi}
              type="button"
              onClick={() => handleKeyClick(midi)}
              className="flex-1 h-full border-r border-zinc-300 flex items-end justify-center pb-1 text-[9px] font-mono transition cursor-pointer"
              style={{
                backgroundColor: isActive ? 'var(--ag-accent)' : '#f8f9fc',
                color: isActive ? 'var(--ag-accent-contrast)' : '#64748b',
              }}
              title={label}
            >
              {pc === 0 ? label : ''}
            </button>
          );
        })}
      </div>
    </section>
  );
}

