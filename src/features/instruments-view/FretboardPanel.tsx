import { X } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';
import { useUIStore } from '../../store/useUIStore';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const INLAY_FRETS = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
const FRET_COUNT = 22;

function midiNoteLabel(midi: number): string {
  return NOTE_NAMES[((midi % 12) + 12) % 12];
}

export function FretboardPanel({ embedded = false }: { embedded?: boolean }) {
  const showBottomPanel = useUIStore((s) => s.showBottomPanel);
  const bottomPanelTab = useUIStore((s) => s.bottomPanelTab);
  const toggleBottomPanel = useUIStore((s) => s.toggleBottomPanel);
  const showFretboard = embedded || (showBottomPanel && bottomPanelTab === 'fretboard');

  const doc = useEditorStore((s) => s.document);
  const cursor = useEditorStore((s) => s.cursor);
  const setExactNote = useEditorStore((s) => s.setExactNote);
  const setEditMode = useEditorStore((s) => s.setEditMode);

  if (!showFretboard || !doc) return null;

  const track = doc.tracks[cursor.trackIndex];
  if (!track || track.isPercussion) return null;

  const tuning = track.tuning.length > 0 ? track.tuning : [64, 59, 55, 50, 45, 40];
  const capo = track.capo ?? 0;
  const currentBeat = track.bars[cursor.barIndex]?.beats[cursor.beatIndex];
  const activeNotes = new Map<string, number>();
  for (const n of currentBeat?.notes ?? []) {
    activeNotes.set(`${n.string}:${n.fret}`, n.fret);
  }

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
          <span className="font-semibold">Diapasón Interactivo — {track.name}</span>
          {capo > 0 && (
            <span className="px-1.5 py-0.5 rounded ag-accent-soft text-[10px] font-mono">
              Capo {capo}
            </span>
          )}
          <span style={{ color: 'var(--ag-text-muted)' }}>
            Haz clic en cualquier traste para escribir esa nota en el pulso actual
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

      {/* Fretboard Grid */}
      <div className="min-w-[820px] rounded-md border overflow-hidden" style={{ borderColor: 'var(--ag-border)', backgroundColor: '#19161d' }}>
        {tuning.map((openMidi, idx) => {
          const stringNum = idx + 1;
          const isCursorString = cursor.stringNumber === stringNum;
          return (
            <div
              key={stringNum}
              className="flex items-center h-6 relative"
              style={{
                backgroundColor: isCursorString
                  ? 'rgba(var(--ag-accent-rgb), 0.08)'
                  : undefined,
              }}
            >
              {/* String horizontal wire */}
              <div
                className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2"
                style={{
                  height: `${Math.min(3, 1 + idx * 0.35)}px`,
                  backgroundColor: isCursorString
                    ? 'rgba(var(--ag-accent-rgb), 0.65)'
                    : 'rgba(180, 185, 200, 0.32)',
                }}
              />

              {Array.from({ length: FRET_COUNT + 1 }, (_, fret) => {
                const isActive = activeNotes.has(`${stringNum}:${fret}`);
                const noteName = midiNoteLabel(openMidi + capo + fret);
                return (
                  <button
                    key={fret}
                    type="button"
                    onClick={() => {
                      setEditMode(true);
                      setExactNote(stringNum, fret);
                    }}
                    className={`relative z-10 flex-1 h-full flex items-center justify-center text-[10px] font-mono border-r transition cursor-pointer hover:bg-white/10 ${
                      fret === 0 ? 'max-w-9 border-r-2 border-zinc-400 bg-black/35' : 'border-zinc-700/70'
                    }`}
                    title={`Cuerda ${stringNum} • Traste ${fret} (${noteName})`}
                  >
                    {isActive ? (
                      <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shadow ag-accent-bg">
                        {fret}
                      </span>
                    ) : fret === 0 ? (
                      <span className="text-zinc-400">{noteName}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          );
        })}

        {/* Fret numbers footer */}
        <div className="flex items-center h-4 bg-black/40 border-t border-zinc-800">
          {Array.from({ length: FRET_COUNT + 1 }, (_, fret) => (
            <div
              key={fret}
              className={`flex-1 text-center text-[9px] font-mono ${
                fret === 0 ? 'max-w-9' : ''
              } ${INLAY_FRETS.has(fret) ? 'ag-accent-text font-bold' : 'text-zinc-500'}`}
            >
              {fret}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

