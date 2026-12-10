import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Music2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import {
  BUILTIN_CHORD_LIBRARY,
  CHORD_QUALITIES,
  CHORD_ROOTS,
  lookupBuiltInChord,
  makeChordId,
  type ChordDefinition,
  type ChordQualityKey,
} from '../../core/notation/chordLibrary';
import {
  formatChordName,
  formatRootLabel,
  normalizeChordToAmerican,
  type ChordNotationSystem,
} from '../../core/notation/chordNotation';
import {
  deleteCustomChord,
  getCustomChords,
  saveCustomChord,
  type CustomChordRecord,
} from '../../core/storage/db';
import { useEditorStore } from '../../store/useEditorStore';
import { useScoreStore } from '../../store/useScoreStore';
import { useUIStore } from '../../store/useUIStore';

type ModalTab = 'song' | 'library' | 'creator';

/**
 * Clean vector SVG chord diagram renderer matching our sheet/PDF visual style:
 * - Bold chord name formatted to C D E or Do Re Mi
 * - ONLY `x` and `o` above the nut (never fret numbers)
 * - Large crisp dots and barre bars
 * - Left-side `firstFret` indicator when `firstFret > 1`
 */
function ChordDiagramSvg({
  name,
  strings,
  firstFret,
  barreFrets,
  notation,
  size = 'sm',
  interactive = false,
  onToggleTopString,
  onClickFret,
}: {
  name: string;
  strings: number[];
  firstFret: number;
  barreFrets: number[];
  notation: ChordNotationSystem;
  size?: 'sm' | 'lg';
  interactive?: boolean;
  onToggleTopString?: (highToLowIndex: number) => void;
  onClickFret?: (highToLowIndex: number, absFret: number) => void;
}) {
  const stringCount = Math.max(4, Math.min(8, strings.length || 6));
  const fretsToShow = 5;

  const isLg = size === 'lg';
  const stringGap = isLg ? 24 : 13;
  const fretGap = isLg ? 26 : 14;
  const padLeft = isLg ? 32 : 18;
  const padRight = isLg ? 22 : 14;
  const padTop = isLg ? 44 : 28;
  const padBottom = isLg ? 14 : 8;

  const gridW = (stringCount - 1) * stringGap;
  const gridH = fretsToShow * fretGap;
  const svgW = padLeft + gridW + padRight;
  const svgH = padTop + gridH + padBottom;
  const dotR = isLg ? 7.8 : 4.2;

  const displayName = formatChordName(name, notation) || 'Acorde';

  // Display order left-to-right = LOWEST string (index stringCount-1) -> HIGHEST string (index 0)
  const lowToHighIndices = Array.from(
    { length: stringCount },
    (_, col) => stringCount - 1 - col
  );

  return (
    <svg
      width={svgW}
      height={svgH}
      viewBox={`0 0 ${svgW} ${svgH}`}
      className="select-none overflow-visible"
    >
      {/* Chord Name */}
      <text
        x={padLeft + gridW / 2}
        y={isLg ? 16 : 11}
        textAnchor="middle"
        fill="currentColor"
        fontWeight="700"
        fontSize={isLg ? 17 : 11}
        fontFamily="Inter, sans-serif"
      >
        {displayName}
      </text>

      {/* Top row: ONLY x and o (clickable in creator mode) */}
      {lowToHighIndices.map((sIdx, col) => {
        const fret = strings[sIdx] ?? -1;
        const x = padLeft + col * stringGap;
        const y = padTop - (isLg ? 12 : 7);
        return (
          <g
            key={`top-${col}`}
            className={interactive ? 'cursor-pointer' : undefined}
            onClick={() => interactive && onToggleTopString?.(sIdx)}
          >
            {interactive && (
              <rect
                x={x - stringGap / 2}
                y={y - 10}
                width={stringGap}
                height={18}
                fill="transparent"
              />
            )}
            {fret < 0 ? (
              <g
                stroke="currentColor"
                strokeWidth={isLg ? 1.8 : 1.3}
                strokeLinecap="round"
                opacity={0.85}
              >
                <line
                  x1={x - (isLg ? 4 : 2.5)}
                  y1={y - (isLg ? 4 : 2.5)}
                  x2={x + (isLg ? 4 : 2.5)}
                  y2={y + (isLg ? 4 : 2.5)}
                />
                <line
                  x1={x + (isLg ? 4 : 2.5)}
                  y1={y - (isLg ? 4 : 2.5)}
                  x2={x - (isLg ? 4 : 2.5)}
                  y2={y + (isLg ? 4 : 2.5)}
                />
              </g>
            ) : fret === 0 ? (
              <circle
                cx={x}
                cy={y}
                r={isLg ? 4.4 : 2.7}
                fill="none"
                stroke="currentColor"
                strokeWidth={isLg ? 1.7 : 1.2}
                opacity={0.9}
              />
            ) : null}
          </g>
        );
      })}

      {/* Left-side firstFret label when > 1 */}
      {firstFret > 1 && (
        <text
          x={padLeft - (isLg ? 12 : 7)}
          y={padTop + fretGap / 2 + (isLg ? 4 : 3)}
          textAnchor="end"
          fill="currentColor"
          opacity={0.75}
          fontSize={isLg ? 12 : 9}
          fontFamily="JetBrains Mono, monospace"
          fontWeight="600"
        >
          {firstFret}fr
        </text>
      )}

      {/* Nut (thick bar for fret 1, thin line otherwise) */}
      <rect
        x={padLeft - 0.5}
        y={padTop - (firstFret === 1 ? (isLg ? 2.5 : 1.5) : 0)}
        width={gridW + 1}
        height={firstFret === 1 ? (isLg ? 4.5 : 3) : 1.2}
        fill="currentColor"
      />

      {/* Horizontal fret lines */}
      {Array.from({ length: fretsToShow + 1 }, (_, f) => (
        <line
          key={`fret-${f}`}
          x1={padLeft}
          y1={padTop + f * fretGap}
          x2={padLeft + gridW}
          y2={padTop + f * fretGap}
          stroke="currentColor"
          strokeWidth={isLg ? 1.2 : 0.9}
          opacity={0.55}
        />
      ))}

      {/* Vertical string lines */}
      {lowToHighIndices.map((_, col) => (
        <line
          key={`str-${col}`}
          x1={padLeft + col * stringGap}
          y1={padTop}
          x2={padLeft + col * stringGap}
          y2={padTop + gridH}
          stroke="currentColor"
          strokeWidth={isLg ? 1.2 : 0.9}
          opacity={0.65}
        />
      ))}

      {/* Barre bars */}
      {barreFrets.map((barreFret) => {
        const rel = barreFret - firstFret;
        if (rel < 0 || rel >= fretsToShow) return null;
        const colsWithFret: number[] = [];
        lowToHighIndices.forEach((sIdx, col) => {
          if (strings[sIdx] === barreFret) colsWithFret.push(col);
        });
        if (colsWithFret.length < 2) return null;
        const x1 = padLeft + Math.min(...colsWithFret) * stringGap;
        const x2 = padLeft + Math.max(...colsWithFret) * stringGap;
        const cy = padTop + rel * fretGap + fretGap / 2;
        return (
          <rect
            key={`barre-${barreFret}`}
            x={x1}
            y={cy - dotR * 0.72}
            width={x2 - x1}
            height={dotR * 1.44}
            rx={dotR * 0.5}
            fill="currentColor"
          />
        );
      })}

      {/* Interactive hit cells (creator mode) */}
      {interactive &&
        lowToHighIndices.map((sIdx, col) =>
          Array.from({ length: fretsToShow }, (_, row) => {
            const absFret = firstFret + row;
            const cx = padLeft + col * stringGap;
            const cy = padTop + row * fretGap + fretGap / 2;
            return (
              <rect
                key={`hit-${col}-${row}`}
                x={cx - stringGap / 2}
                y={cy - fretGap / 2}
                width={stringGap}
                height={fretGap}
                fill="transparent"
                className="cursor-pointer hover:fill-[rgba(var(--ag-accent-rgb),0.18)]"
                onClick={() => onClickFret?.(sIdx, absFret)}
              />
            );
          })
        )}

      {/* Large crisp finger dots */}
      {lowToHighIndices.map((sIdx, col) => {
        const fret = strings[sIdx] ?? -1;
        if (fret <= 0) return null;
        const rel = fret - firstFret;
        if (rel < 0 || rel >= fretsToShow) return null;
        const cx = padLeft + col * stringGap;
        const cy = padTop + rel * fretGap + fretGap / 2;
        return (
          <circle
            key={`dot-${col}`}
            cx={cx}
            cy={cy}
            r={dotR}
            fill="currentColor"
            className={interactive ? 'pointer-events-none' : undefined}
          />
        );
      })}
    </svg>
  );
}

export function ChordDiagramModal() {
  const isOpen = useUIStore((s) => s.chordModalOpen);
  const setOpen = useUIStore((s) => s.setChordModalOpen);

  const chordNotation = useScoreStore((s) => s.chordNotation);
  const doc = useEditorStore((s) => s.document);
  const cursor = useEditorStore((s) => s.cursor);
  const setBeatChord = useEditorStore((s) => s.setBeatChord);
  const updateTrackChordDefinition = useEditorStore(
    (s) => s.updateTrackChordDefinition
  );

  const activeTrack = doc?.tracks[cursor.trackIndex];
  const currentBeat =
    activeTrack?.bars[cursor.barIndex]?.beats[cursor.beatIndex];
  const stringCount = activeTrack?.stringCount || 6;

  // Song chords already present in this track (deduplicated)
  const songChords: ChordDefinition[] = useMemo(() => {
    if (!activeTrack) return [];
    const map = new Map<string, ChordDefinition>();
    if (activeTrack.chords) {
      for (const def of Object.values(activeTrack.chords)) {
        map.set(def.name, def);
      }
    }
    // Also surface any beat chord strings not yet in track.chords
    for (const bar of activeTrack.bars) {
      for (const bt of bar.beats) {
        if (bt.chord && !map.has(bt.chord)) {
          const builtIn = lookupBuiltInChord(bt.chord);
          map.set(
            bt.chord,
            builtIn
              ? { ...builtIn, name: bt.chord, showDiagram: true }
              : {
                  id: makeChordId(bt.chord),
                  name: bt.chord,
                  strings: Array.from({ length: stringCount }, () => -1),
                  firstFret: 1,
                  barreFrets: [],
                  showDiagram: false,
                }
          );
        }
      }
    }
    return [...map.values()];
  }, [activeTrack, stringCount]);

  const [tab, setTab] = useState<ModalTab>('library');
  const [search, setSearch] = useState('');
  const [rootFilter, setRootFilter] = useState<string>('ALL');
  const [qualityFilter, setQualityFilter] = useState<ChordQualityKey | 'ALL'>(
    'ALL'
  );
  const [customChords, setCustomChords] = useState<CustomChordRecord[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);

  // Active working chord in right-hand preview / creator
  const [draftName, setDraftName] = useState('Am');
  const [draftStrings, setDraftStrings] = useState<number[]>([0, 1, 2, 2, 0, -1]);
  const [draftFirstFret, setDraftFirstFret] = useState(1);
  const [draftBarres, setDraftBarres] = useState<number[]>([]);
  const [showDiagramInHeader, setShowDiagramInHeader] = useState(true);

  const loadCustomLibrary = useCallback(async () => {
    const list = await getCustomChords();
    setCustomChords(list);
  }, []);

  // Initialize modal state whenever opened
  useEffect(() => {
    if (!isOpen) return;
    void loadCustomLibrary();
    setSavedNotice(false);

    if (currentBeat?.chord) {
      const existing =
        songChords.find((c) => c.name === currentBeat.chord) ??
        lookupBuiltInChord(currentBeat.chord);
      if (existing) {
        setDraftName(formatChordName(existing.name, chordNotation));
        setDraftStrings([...existing.strings]);
        setDraftFirstFret(existing.firstFret || 1);
        setDraftBarres([...(existing.barreFrets ?? [])]);
        setShowDiagramInHeader(existing.showDiagram);
      } else {
        setDraftName(formatChordName(currentBeat.chord, chordNotation));
        setDraftStrings(Array.from({ length: stringCount }, () => -1));
        setDraftFirstFret(1);
        setDraftBarres([]);
        setShowDiagramInHeader(false);
      }
      setTab(songChords.length > 0 ? 'song' : 'library');
    } else if (songChords.length > 0) {
      const first = songChords[0];
      setDraftName(formatChordName(first.name, chordNotation));
      setDraftStrings([...first.strings]);
      setDraftFirstFret(first.firstFret || 1);
      setDraftBarres([...(first.barreFrets ?? [])]);
      setShowDiagramInHeader(first.showDiagram);
      setTab('song');
    } else {
      const am = lookupBuiltInChord('Am')!;
      setDraftName(formatChordName(am.name, chordNotation));
      setDraftStrings([...am.strings]);
      setDraftFirstFret(am.firstFret);
      setDraftBarres([...am.barreFrets]);
      setShowDiagramInHeader(true);
      setTab('library');
    }
  }, [isOpen]);

  // Keep draftName formatted when user switches notation inside the modal
  const handleSwitchNotation = (next: ChordNotationSystem) => {
    alphaTabBridge.setChordNotation(next);
    setDraftName((prev) => formatChordName(prev, next));
  };

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setOpen]);

  const customAsDefs: ChordDefinition[] = useMemo(
    () =>
      customChords.map((c) => ({
        id: makeChordId(c.name),
        name: c.name,
        strings: c.strings,
        firstFret: c.firstFret,
        barreFrets: c.barreFrets,
        showDiagram: true,
        isCustom: true,
        customDbId: c.id,
      })),
    [customChords]
  );

  const filteredCustom = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customAsDefs;
    return customAsDefs.filter((c) => {
      const am = c.name.toLowerCase();
      const lat = formatChordName(c.name, 'latin').toLowerCase();
      return am.includes(q) || lat.includes(q);
    });
  }, [customAsDefs, search]);

  const filteredBuiltIn = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BUILTIN_CHORD_LIBRARY.filter((c) => {
      if (rootFilter !== 'ALL' && c.root !== rootFilter) return false;
      if (qualityFilter !== 'ALL' && c.quality !== qualityFilter) return false;
      if (!q) return true;
      const am = c.name.toLowerCase();
      const lat = formatChordName(c.name, 'latin').toLowerCase();
      return am.includes(q) || lat.includes(q);
    });
  }, [search, rootFilter, qualityFilter]);

  if (!isOpen) return null;

  const selectChordIntoDraft = (def: ChordDefinition) => {
    setDraftName(formatChordName(def.name, chordNotation));
    setDraftStrings([...def.strings]);
    setDraftFirstFret(def.firstFret || 1);
    setDraftBarres([...(def.barreFrets ?? [])]);
    setShowDiagramInHeader(def.showDiagram);
    setSavedNotice(false);
  };

  const applyDefinitionToBeat = (def: ChordDefinition, showDiag?: boolean) => {
    const canonical = normalizeChordToAmerican(def.name);
    if (!canonical) return;
    setBeatChord(canonical, {
      ...def,
      id: def.id || makeChordId(canonical),
      name: canonical,
      showDiagram: showDiag ?? def.showDiagram,
    });
    setOpen(false);
  };

  const handleApplyDraft = () => {
    const canonical = normalizeChordToAmerican(draftName);
    if (!canonical) return;
    const hasAnyDotOrOpen = draftStrings.some((f) => f >= 0);
    setBeatChord(canonical, {
      id: makeChordId(canonical),
      name: canonical,
      strings: [...draftStrings],
      firstFret: Math.max(1, draftFirstFret),
      barreFrets: [...draftBarres],
      showDiagram: showDiagramInHeader && hasAnyDotOrOpen,
    });
    setOpen(false);
  };

  const handleRemoveBeatChord = () => {
    setBeatChord(undefined);
    setOpen(false);
  };

  const handleSaveToLocalLibrary = async () => {
    const canonical = normalizeChordToAmerican(draftName);
    if (!canonical) return;
    await saveCustomChord({
      name: canonical,
      strings: [...draftStrings],
      firstFret: Math.max(1, draftFirstFret),
      barreFrets: [...draftBarres],
    });
    await loadCustomLibrary();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleToggleTopString = (highToLowIndex: number) => {
    setDraftStrings((prev) => {
      const next = [...prev];
      const cur = next[highToLowIndex] ?? -1;
      // Cycle muted (-1) <-> open (0); if fretted (>0), switch to muted (-1)
      next[highToLowIndex] = cur < 0 ? 0 : -1;
      return next;
    });
  };

  const handleClickFret = (highToLowIndex: number, absFret: number) => {
    setDraftStrings((prev) => {
      const next = [...prev];
      next[highToLowIndex] = next[highToLowIndex] === absFret ? -1 : absFret;
      return next;
    });
  };

  const handleToggleBarre = (absFret: number) => {
    setDraftBarres((prev) =>
      prev.includes(absFret)
        ? prev.filter((f) => f !== absFret)
        : [...prev, absFret].sort((a, b) => a - b)
    );
  };

  const startBlankCustomChord = () => {
    setDraftName('');
    setDraftStrings(Array.from({ length: stringCount }, () => -1));
    setDraftFirstFret(1);
    setDraftBarres([]);
    setShowDiagramInHeader(true);
    setTab('creator');
  };

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-4xl max-h-[86vh] rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--ag-panel)',
          borderColor: 'var(--ag-border)',
          color: 'var(--ag-text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b"
          style={{
            backgroundColor: 'var(--ag-header)',
            borderColor: 'var(--ag-border)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Music2 className="w-4 h-4 ag-accent-text shrink-0" />
            <h2 className="text-sm font-semibold truncate">
              Diagramas de Acordes
            </h2>
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded border"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
                color: 'var(--ag-text-muted)',
              }}
            >
              C{cursor.barIndex + 1} · P{cursor.beatIndex + 1}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Live Global Notation Toggle: C D E <-> Do Re Mi */}
            <div className="flex items-center gap-1.5 text-[11px]">
              <span
                className="hidden sm:inline"
                style={{ color: 'var(--ag-text-muted)' }}
              >
                Notación:
              </span>
              <div
                className="inline-flex rounded-md border overflow-hidden"
                style={{
                  backgroundColor: 'var(--ag-surface)',
                  borderColor: 'var(--ag-border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => handleSwitchNotation('american')}
                  className={`px-2 py-1 text-[11px] font-medium transition cursor-pointer ${
                    chordNotation === 'american'
                      ? 'ag-accent-bg'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  C D E
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchNotation('latin')}
                  className={`px-2 py-1 text-[11px] font-medium border-l transition cursor-pointer ${
                    chordNotation === 'latin'
                      ? 'ag-accent-bg'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ borderColor: 'var(--ag-border)' }}
                >
                  Do Re Mi
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-md opacity-70 hover:opacity-100 hover:bg-[var(--ag-hover)] cursor-pointer"
              title="Cerrar (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          className="shrink-0 flex items-center justify-between gap-2 px-4 border-b"
          style={{
            backgroundColor: 'var(--ag-panel-alt)',
            borderColor: 'var(--ag-border)',
          }}
        >
          <div className="flex items-center gap-1">
            {(
              [
                {
                  id: 'song' as const,
                  label: `En esta canción (${songChords.length})`,
                  icon: Sparkles,
                },
                {
                  id: 'library' as const,
                  label: `Librería (${BUILTIN_CHORD_LIBRARY.length + customAsDefs.length})`,
                  icon: BookOpen,
                },
                {
                  id: 'creator' as const,
                  label: 'Crear / Editar acorde',
                  icon: Plus,
                },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className="relative flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition cursor-pointer"
                  style={{
                    color: active ? 'var(--ag-text)' : 'var(--ag-text-muted)',
                  }}
                >
                  <Icon
                    className="w-3.5 h-3.5"
                    style={{
                      color: active ? 'var(--ag-accent)' : 'var(--ag-text-muted)',
                    }}
                  />
                  <span>{label}</span>
                  {active && (
                    <span
                      className="absolute bottom-0 left-0 right-0 h-[2px]"
                      style={{ backgroundColor: 'var(--ag-accent)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={startBlankCustomChord}
            className="text-[11px] font-medium ag-accent-text hover:underline cursor-pointer"
          >
            + Nuevo acorde en blanco
          </button>
        </div>

        {/* Main Body: Left Browser/Creator + Right Live Preview & Apply */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* LEFT AREA */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden p-4">
            {tab === 'song' && (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <p
                  className="text-xs mb-3"
                  style={{ color: 'var(--ag-text-muted)' }}
                >
                  Reutiliza acordes ya presentes en esta canción para asignarlos
                  al pulso actual <strong>sin duplicar su diagrama en la cabecera</strong>.
                  Haz doble clic para aplicar al instante.
                </p>

                {songChords.length === 0 ? (
                  <div
                    className="flex-1 rounded-lg border border-dashed flex flex-col items-center justify-center gap-3 p-6 text-center text-xs"
                    style={{
                      borderColor: 'var(--ag-border)',
                      color: 'var(--ag-text-muted)',
                    }}
                  >
                    <Music2 className="w-8 h-8 opacity-40" />
                    <p>Todavía no hay acordes en esta pista.</p>
                    <button
                      type="button"
                      onClick={() => setTab('library')}
                      className="px-3 py-1.5 rounded-md font-semibold ag-accent-bg cursor-pointer"
                    >
                      Explorar librería de acordes
                    </button>
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 content-start pr-1">
                    {songChords.map((ch) => {
                      const isSelected =
                        normalizeChordToAmerican(draftName).toLowerCase() ===
                        ch.name.toLowerCase();
                      return (
                        <div
                          key={ch.name}
                          onClick={() => selectChordIntoDraft(ch)}
                          onDoubleClick={() => applyDefinitionToBeat(ch)}
                          className="relative rounded-lg border p-2 flex flex-col items-center cursor-pointer transition hover:border-[var(--ag-accent)]"
                          style={{
                            backgroundColor: isSelected
                              ? 'rgba(var(--ag-accent-rgb), 0.14)'
                              : 'var(--ag-surface)',
                            borderColor: isSelected
                              ? 'var(--ag-accent)'
                              : 'var(--ag-border-subtle)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const updated = {
                                ...ch,
                                showDiagram: !ch.showDiagram,
                              };
                              updateTrackChordDefinition(updated);
                              if (isSelected) {
                                setShowDiagramInHeader(updated.showDiagram);
                              }
                            }}
                            className="absolute top-1.5 right-1.5 p-1 rounded opacity-70 hover:opacity-100 hover:bg-[var(--ag-hover)] cursor-pointer"
                            title={
                              ch.showDiagram
                                ? 'Diagrama visible en cabecera (clic para ocultar)'
                                : 'Solo texto en compás (clic para mostrar diagrama en cabecera)'
                            }
                          >
                            {ch.showDiagram ? (
                              <Eye className="w-3 h-3 ag-accent-text" />
                            ) : (
                              <EyeOff className="w-3 h-3 opacity-60" />
                            )}
                          </button>

                          <ChordDiagramSvg
                            name={ch.name}
                            strings={ch.strings}
                            firstFret={ch.firstFret}
                            barreFrets={ch.barreFrets}
                            notation={chordNotation}
                            size="sm"
                          />
                          <span
                            className="text-[9px] mt-0.5"
                            style={{ color: 'var(--ag-text-muted)' }}
                          >
                            {ch.showDiagram ? 'En cabecera' : 'Solo texto'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'library' && (
              <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
                {/* Search bar */}
                <div className="relative shrink-0">
                  <Search
                    className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--ag-text-muted)' }}
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      chordNotation === 'latin'
                        ? 'Buscar acorde (ej. Lam, Sol7, Re/Fa#, Am)...'
                        : 'Buscar acorde (ej. Am, G7, D/F#, Lam)...'
                    }
                    className="w-full pl-8 pr-3 py-1.5 rounded-md border text-xs focus:outline-none focus:border-[var(--ag-accent)]"
                    style={{
                      backgroundColor: 'var(--ag-input)',
                      borderColor: 'var(--ag-border)',
                      color: 'var(--ag-text)',
                    }}
                  />
                </div>

                {/* Root filter pills */}
                <div className="shrink-0 flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setRootFilter('ALL')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium border transition cursor-pointer ${
                      rootFilter === 'ALL'
                        ? 'ag-accent-bg border-transparent'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                    style={
                      rootFilter === 'ALL'
                        ? undefined
                        : {
                            backgroundColor: 'var(--ag-surface)',
                            borderColor: 'var(--ag-border)',
                          }
                    }
                  >
                    Todas
                  </button>
                  {CHORD_ROOTS.map((r) => {
                    const active = rootFilter === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRootFilter(r)}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium border transition cursor-pointer ${
                          active
                            ? 'ag-accent-bg border-transparent'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                        style={
                          active
                            ? undefined
                            : {
                                backgroundColor: 'var(--ag-surface)',
                                borderColor: 'var(--ag-border)',
                              }
                        }
                      >
                        {formatRootLabel(r, chordNotation)}
                      </button>
                    );
                  })}
                </div>

                {/* Quality filter pills */}
                <div className="shrink-0 flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setQualityFilter('ALL')}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium border transition cursor-pointer ${
                      qualityFilter === 'ALL'
                        ? 'ag-accent-soft'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    style={
                      qualityFilter === 'ALL'
                        ? undefined
                        : {
                            backgroundColor: 'var(--ag-surface)',
                            borderColor: 'var(--ag-border-subtle)',
                          }
                    }
                  >
                    Todos
                  </button>
                  {CHORD_QUALITIES.map((q) => {
                    const active = qualityFilter === q.key;
                    return (
                      <button
                        key={q.key}
                        type="button"
                        onClick={() => setQualityFilter(q.key)}
                        className={`px-2 py-0.5 rounded text-[10px] font-medium border transition cursor-pointer ${
                          active
                            ? 'ag-accent-soft'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        style={
                          active
                            ? undefined
                            : {
                                backgroundColor: 'var(--ag-surface)',
                                borderColor: 'var(--ag-border-subtle)',
                              }
                        }
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>

                {/* Scrollable library grid */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
                  {/* Local Custom Library */}
                  {filteredCustom.length > 0 && (
                    <div>
                      <div
                        className="text-[10px] font-semibold uppercase tracking-wider mb-1.5 flex items-center gap-1.5"
                        style={{ color: 'var(--ag-text-muted)' }}
                      >
                        <span>Mi librería local ({filteredCustom.length})</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                        {filteredCustom.map((ch) => {
                          const isSelected =
                            normalizeChordToAmerican(draftName).toLowerCase() ===
                            ch.name.toLowerCase();
                          return (
                            <div
                              key={`custom-${ch.customDbId ?? ch.name}`}
                              onClick={() => selectChordIntoDraft(ch)}
                              onDoubleClick={() =>
                                applyDefinitionToBeat(ch, showDiagramInHeader)
                              }
                              className="group relative rounded-lg border p-2 flex flex-col items-center cursor-pointer transition hover:border-[var(--ag-accent)]"
                              style={{
                                backgroundColor: isSelected
                                  ? 'rgba(var(--ag-accent-rgb), 0.14)'
                                  : 'var(--ag-surface)',
                                borderColor: isSelected
                                  ? 'var(--ag-accent)'
                                  : 'var(--ag-border-subtle)',
                              }}
                            >
                              {ch.customDbId !== undefined && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void deleteCustomChord(ch.customDbId!).then(
                                      loadCustomLibrary
                                    );
                                  }}
                                  className="absolute top-1.5 right-1.5 p-1 rounded opacity-0 group-hover:opacity-80 hover:!opacity-100 hover:text-rose-400 cursor-pointer"
                                  title="Eliminar de mi librería local"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                              <ChordDiagramSvg
                                name={ch.name}
                                strings={ch.strings}
                                firstFret={ch.firstFret}
                                barreFrets={ch.barreFrets}
                                notation={chordNotation}
                                size="sm"
                              />
                              <span className="text-[9px] ag-accent-text font-medium">
                                Personalizado
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Built-in Library */}
                  <div>
                    <div
                      className="text-[10px] font-semibold uppercase tracking-wider mb-1.5"
                      style={{ color: 'var(--ag-text-muted)' }}
                    >
                      Librería estándar ({filteredBuiltIn.length})
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                      {filteredBuiltIn.map((ch) => {
                        const isSelected =
                          normalizeChordToAmerican(draftName).toLowerCase() ===
                          ch.name.toLowerCase();
                        return (
                          <div
                            key={ch.id}
                            onClick={() => selectChordIntoDraft(ch)}
                            onDoubleClick={() =>
                              applyDefinitionToBeat(ch, showDiagramInHeader)
                            }
                            className="rounded-lg border p-2 flex flex-col items-center cursor-pointer transition hover:border-[var(--ag-accent)]"
                            style={{
                              backgroundColor: isSelected
                                ? 'rgba(var(--ag-accent-rgb), 0.14)'
                                : 'var(--ag-surface)',
                              borderColor: isSelected
                                ? 'var(--ag-accent)'
                                : 'var(--ag-border-subtle)',
                            }}
                          >
                            <ChordDiagramSvg
                              name={ch.name}
                              strings={ch.strings}
                              firstFret={ch.firstFret}
                              barreFrets={ch.barreFrets}
                              notation={chordNotation}
                              size="sm"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'creator' && (
              <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4 pr-1">
                <p
                  className="text-xs"
                  style={{ color: 'var(--ag-text-muted)' }}
                >
                  Haz clic en los trastes para colocar o quitar puntos negros, y
                  pulsa encima de cada cuerda para alternar entre{' '}
                  <strong>x</strong> (muteada) y <strong>o</strong> (al aire).
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                  {/* Interactive Fretboard */}
                  <div
                    className="rounded-xl border p-4 flex flex-col items-center justify-center"
                    style={{
                      backgroundColor: 'var(--ag-surface)',
                      borderColor: 'var(--ag-border)',
                    }}
                  >
                    <ChordDiagramSvg
                      name={draftName || 'Nuevo'}
                      strings={draftStrings}
                      firstFret={draftFirstFret}
                      barreFrets={draftBarres}
                      notation={chordNotation}
                      size="lg"
                      interactive
                      onToggleTopString={handleToggleTopString}
                      onClickFret={handleClickFret}
                    />
                  </div>

                  {/* Creator Controls */}
                  <div className="flex flex-col gap-3">
                    <div>
                      <label
                        className="block text-[11px] font-medium mb-1"
                        style={{ color: 'var(--ag-text-secondary)' }}
                      >
                        Nombre del acorde
                      </label>
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        placeholder={
                          chordNotation === 'latin'
                            ? 'Ej. Lam9, Do/Sol, Readd9...'
                            : 'Ej. Am9, C/G, Dadd9...'
                        }
                        className="w-full px-2.5 py-1.5 rounded-md border text-xs focus:outline-none focus:border-[var(--ag-accent)]"
                        style={{
                          backgroundColor: 'var(--ag-input)',
                          borderColor: 'var(--ag-border)',
                          color: 'var(--ag-text)',
                        }}
                      />
                    </div>

                    <div>
                      <label
                        className="block text-[11px] font-medium mb-1"
                        style={{ color: 'var(--ag-text-secondary)' }}
                      >
                        Traste inicial
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftFirstFret((f) => Math.max(1, f - 1))
                          }
                          className="w-7 h-7 rounded border text-xs font-bold hover:bg-[var(--ag-hover)] cursor-pointer"
                          style={{
                            backgroundColor: 'var(--ag-surface)',
                            borderColor: 'var(--ag-border)',
                          }}
                        >
                          −
                        </button>
                        <span className="w-12 text-center font-mono text-xs font-semibold">
                          {draftFirstFret}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftFirstFret((f) => Math.min(15, f + 1))
                          }
                          className="w-7 h-7 rounded border text-xs font-bold hover:bg-[var(--ag-hover)] cursor-pointer"
                          style={{
                            backgroundColor: 'var(--ag-surface)',
                            borderColor: 'var(--ag-border)',
                          }}
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        className="block text-[11px] font-medium mb-1"
                        style={{ color: 'var(--ag-text-secondary)' }}
                      >
                        Cejilla (Barre)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {Array.from({ length: 5 }, (_, i) => {
                          const f = draftFirstFret + i;
                          const active = draftBarres.includes(f);
                          return (
                            <button
                              key={f}
                              type="button"
                              onClick={() => handleToggleBarre(f)}
                              className={`px-2.5 py-1 rounded text-[11px] font-mono border transition cursor-pointer ${
                                active
                                  ? 'ag-accent-bg border-transparent'
                                  : 'opacity-75 hover:opacity-100'
                              }`}
                              style={
                                active
                                  ? undefined
                                  : {
                                      backgroundColor: 'var(--ag-surface)',
                                      borderColor: 'var(--ag-border)',
                                    }
                              }
                            >
                              T{f}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-1 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={!draftName.trim()}
                        onClick={() => void handleSaveToLocalLibrary()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition cursor-pointer disabled:opacity-40 hover:bg-[var(--ag-hover)]"
                        style={{
                          backgroundColor: 'var(--ag-surface)',
                          borderColor: 'var(--ag-border)',
                        }}
                      >
                        {savedNotice ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Guardado en tu librería</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="w-3.5 h-3.5 ag-accent-text" />
                            <span>Guardar en librería local</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDraftStrings(
                            Array.from({ length: stringCount }, () => -1)
                          );
                          setDraftBarres([]);
                        }}
                        className="px-2.5 py-1.5 rounded-md border text-xs opacity-75 hover:opacity-100 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--ag-surface)',
                          borderColor: 'var(--ag-border)',
                        }}
                      >
                        Limpiar mástil
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT SIDEBAR: Live Preview + Show-in-Header Checkbox + Apply */}
          <div
            className="w-full md:w-64 shrink-0 border-t md:border-t-0 md:border-l p-4 flex flex-col justify-between gap-4"
            style={{
              backgroundColor: 'var(--ag-panel-alt)',
              borderColor: 'var(--ag-border)',
            }}
          >
            <div className="flex flex-col items-center gap-3">
              <div
                className="text-[10px] font-semibold uppercase tracking-wider self-start"
                style={{ color: 'var(--ag-text-muted)' }}
              >
                Vista previa
              </div>

              <div
                className="w-full rounded-xl border p-3 flex flex-col items-center justify-center"
                style={{
                  backgroundColor: 'var(--ag-bg)',
                  borderColor: 'var(--ag-border)',
                }}
              >
                <ChordDiagramSvg
                  name={draftName || 'Acorde'}
                  strings={draftStrings}
                  firstFret={draftFirstFret}
                  barreFrets={draftBarres}
                  notation={chordNotation}
                  size="lg"
                />
              </div>

              {tab !== 'creator' && (
                <div className="w-full">
                  <label
                    className="block text-[10px] mb-1"
                    style={{ color: 'var(--ag-text-muted)' }}
                  >
                    Nombre del acorde
                  </label>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full px-2 py-1 rounded border text-xs focus:outline-none focus:border-[var(--ag-accent)]"
                    style={{
                      backgroundColor: 'var(--ag-input)',
                      borderColor: 'var(--ag-border)',
                      color: 'var(--ag-text)',
                    }}
                  />
                </div>
              )}

              <label className="w-full flex items-start gap-2 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showDiagramInHeader}
                  onChange={(e) => setShowDiagramInHeader(e.target.checked)}
                  className="mt-0.5 accent-[var(--ag-accent)] cursor-pointer"
                />
                <span>
                  <span className="font-medium block">
                    Mostrar diagrama bajo el título
                  </span>
                  <span
                    className="text-[10px] block"
                    style={{ color: 'var(--ag-text-muted)' }}
                  >
                    Si se desmarca, solo aparecerá el nombre del acorde sobre el
                    compás.
                  </span>
                </span>
              </label>

              {tab !== 'creator' && (
                <button
                  type="button"
                  onClick={() => setTab('creator')}
                  className="w-full py-1.5 rounded-md border text-[11px] font-medium hover:bg-[var(--ag-hover)] cursor-pointer"
                  style={{
                    backgroundColor: 'var(--ag-surface)',
                    borderColor: 'var(--ag-border)',
                  }}
                >
                  Personalizar digitación…
                </button>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={!draftName.trim()}
                onClick={handleApplyDraft}
                className="w-full py-2 rounded-md text-xs font-semibold ag-accent-bg transition cursor-pointer disabled:opacity-40"
              >
                Aplicar acorde al pulso
              </button>

              {currentBeat?.chord && (
                <button
                  type="button"
                  onClick={handleRemoveBeatChord}
                  className="w-full py-1.5 rounded-md border text-xs text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                  style={{ borderColor: 'var(--ag-border)' }}
                >
                  Quitar acorde de este pulso
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

