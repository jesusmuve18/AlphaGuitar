import { useEffect, useState } from 'react';
import {
  AudioLines,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  Command as CommandIcon,
  Download,
  FileText,
  Guitar,
  Hourglass,
  Moon,
  Palette,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Pause,
  Pencil,
  Piano,
  Play,
  Printer,
  Redo2,
  Repeat,
  SkipBack,
  SkipForward,
  Sun,
  Undo2,
  Usb,
  X,
} from 'lucide-react';
import { midiBridge } from '../../core/audio/midiBridge';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import { getBarFillInfo } from '../../core/notation/barDuration';
import { formatPitchNote } from '../../core/notation/chordNotation';
import { useEditorStore } from '../../store/useEditorStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useScoreStore } from '../../store/useScoreStore';
import { ACCENT_PRESETS, useThemeStore } from '../../store/useThemeStore';
import { useUIStore } from '../../store/useUIStore';

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export function TransportBar() {
  const [exportOpen, setExportOpen] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [midiConnected, setMidiConnected] = useState(false);
  const [midiCount, setMidiCount] = useState(0);

  const metadata = useScoreStore((s) => s.metadata);
  const tracks = useScoreStore((s) => s.tracks);
  const layoutMode = useScoreStore((s) => s.layoutMode);
  const sheetTheme = useScoreStore((s) => s.sheetTheme);
  const chordNotation = useScoreStore((s) => s.chordNotation);
  const zoom = useScoreStore((s) => s.zoom);

  const isReady = usePlayerStore((s) => s.isReady);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playbackSpeed = usePlayerStore((s) => s.playbackSpeed);
  const isLooping = usePlayerStore((s) => s.isLooping);
  const metronomeEnabled = usePlayerStore((s) => s.metronomeEnabled);
  const countInEnabled = usePlayerStore((s) => s.countInEnabled);
  const currentTimeMs = usePlayerStore((s) => s.currentTimeMs);
  const endTimeMs = usePlayerStore((s) => s.endTimeMs);
  const currentBar = usePlayerStore((s) => s.currentBar);
  const totalBars = usePlayerStore((s) => s.totalBars);
  const baseTempo = usePlayerStore((s) => s.baseTempo);

  const isEditMode = useEditorStore((s) => s.isEditMode);
  const toggleEditMode = useEditorStore((s) => s.toggleEditMode);
  const editorDoc = useEditorStore((s) => s.document);
  const editorCursor = useEditorStore((s) => s.cursor);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  const showLeftPalette = useUIStore((s) => s.showLeftPalette);
  const showBottomPanel = useUIStore((s) => s.showBottomPanel);
  const bottomPanelTab = useUIStore((s) => s.bottomPanelTab);
  const showRightInspector = useUIStore((s) => s.showRightInspector);
  const toggleLeftPalette = useUIStore((s) => s.toggleLeftPalette);
  const toggleBottomPanel = useUIStore((s) => s.toggleBottomPanel);
  const openOrToggleBottomTab = useUIStore((s) => s.openOrToggleBottomTab);
  const toggleRightInspector = useUIStore((s) => s.toggleRightInspector);
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const accentPopoverOpen = useUIStore((s) => s.accentPopoverOpen);
  const setAccentPopoverOpen = useUIStore((s) => s.setAccentPopoverOpen);
  const upsertActiveTab = useUIStore((s) => s.upsertActiveTab);

  const showAudioTrack = showBottomPanel && bottomPanelTab === 'audio';
  const showFretboard = showBottomPanel && bottomPanelTab === 'fretboard';
  const showPiano = showBottomPanel && bottomPanelTab === 'piano';

  const themeMode = useThemeStore((s) => s.themeMode);
  const toggleThemeMode = useThemeStore((s) => s.toggleThemeMode);
  const accentHex = useThemeStore((s) => s.accentHex);
  const setAccentHex = useThemeStore((s) => s.setAccentHex);

  useEffect(() => {
    const unsub = midiBridge.onDevicesChanged(() => {
      const devices = midiBridge.getDevices();
      setMidiCount(devices.length);
      setMidiConnected(devices.length > 0);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (metadata?.title) {
      upsertActiveTab(metadata.title, metadata.artist);
    }
  }, [metadata?.title, metadata?.artist, upsertActiveTab]);

  const handleConnectMidi = async () => {
    const ok = await midiBridge.connect();
    if (ok) {
      const devices = midiBridge.getDevices();
      setMidiCount(devices.length);
      setMidiConnected(true);
    }
  };

  const activeTrack =
    tracks[editorCursor.trackIndex] ?? tracks[0] ?? null;
  const cursorBar =
    editorDoc?.tracks[editorCursor.trackIndex]?.bars[editorCursor.barIndex];
  const cursorMasterBar = editorDoc?.masterBars[editorCursor.barIndex];
  const barFill = getBarFillInfo(cursorBar, cursorMasterBar);

  // Active pitch label shown in the GP8 LCD top-right (e.g. G#4)
  const activePitchLabel = (() => {
    const track = editorDoc?.tracks[editorCursor.trackIndex];
    const beat = cursorBar?.beats[editorCursor.beatIndex];
    const note =
      beat?.notes.find((n) => n.string === editorCursor.stringNumber) ??
      beat?.notes[0];
    if (!track || track.isPercussion || !note) return '—';
    const baseMidi = track.tuning[note.string - 1];
    if (baseMidi === undefined) return '—';
    const midi = baseMidi + (track.capo ?? 0) + note.fret;
    const rawNote = `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
    return formatPitchNote(rawNote, chordNotation);
  })();

  const effectiveBpm = Math.round(baseTempo * playbackSpeed);
  const progressPct =
    endTimeMs > 0 ? Math.min(100, (currentTimeMs / endTimeMs) * 100) : 0;
  const displayTotalBars = Math.max(
    1,
    editorDoc?.masterBars.length ?? totalBars
  );
  const displayBar =
    isEditMode && !isPlaying
      ? Math.min(editorCursor.barIndex + 1, displayTotalBars)
      : Math.min(currentBar, displayTotalBars);

  return (
    <header
      className="shrink-0 select-none z-30 border-b"
      style={{
        backgroundColor: 'var(--ag-panel)',
        borderColor: 'var(--ag-border)',
      }}
    >
      {/* Main Guitar Pro 8 Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5">
        {/* LEFT GROUP: 3 Panel Toggles, Zoom, Layout, Undo/Redo, Export/Print */}
        <div className="flex items-center gap-1.5">
          {/* GP8 3-Panel Toggle Strip */}
          <div
            className="flex items-center rounded-md border overflow-hidden"
            style={{
              backgroundColor: 'var(--ag-surface)',
              borderColor: 'var(--ag-border)',
            }}
          >
            <button
              type="button"
              onClick={toggleLeftPalette}
              className={`p-1.5 transition cursor-pointer ${
                showLeftPalette ? 'ag-accent-bg' : 'opacity-65 hover:opacity-100'
              }`}
              title="Mostrar / Ocultar Panel de Edición Izquierdo"
            >
              <PanelLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleBottomPanel}
              className={`p-1.5 border-x transition cursor-pointer ${
                showBottomPanel ? 'ag-accent-bg' : 'opacity-65 hover:opacity-100'
              }`}
              style={{ borderColor: 'var(--ag-border)' }}
              title="Mostrar / Ocultar Panel Inferior (F8 / Ctrl+J)"
            >
              <PanelBottom className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleRightInspector}
              className={`p-1.5 transition cursor-pointer ${
                showRightInspector ? 'ag-accent-bg' : 'opacity-65 hover:opacity-100'
              }`}
              title="Mostrar / Ocultar Inspector Derecho (Canción / Pista)"
            >
              <PanelRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Zoom selector */}
          <select
            id="ag-zoom-select"
            name="zoom"
            value={String(Math.round(zoom * 100))}
            onChange={(e) => alphaTabBridge.setZoom(Number(e.target.value) / 100)}
            className="px-1.5 py-1 rounded-md border text-[11px] font-mono cursor-pointer focus:outline-none"
            style={{
              backgroundColor: 'var(--ag-surface)',
              borderColor: 'var(--ag-border)',
              color: 'var(--ag-text)',
            }}
            title="Nivel de zoom"
          >
            {[60, 75, 90, 100, 110, 125, 150, 175].map((pct) => (
              <option key={pct} value={pct}>
                {pct}%
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              alphaTabBridge.setLayoutMode(
                layoutMode === 'page' ? 'horizontal' : 'page'
              )
            }
            className={`p-1.5 rounded-md border transition cursor-pointer ${
              layoutMode === 'horizontal' ? 'ag-accent-soft' : ''
            }`}
            style={
              layoutMode !== 'horizontal'
                ? {
                    backgroundColor: 'var(--ag-surface)',
                    borderColor: 'var(--ag-border)',
                  }
                : undefined
            }
            title={
              layoutMode === 'page'
                ? 'Cambiar a vista horizontal continua'
                : 'Cambiar a vista de página'
            }
          >
            <Columns2 className="w-3.5 h-3.5" />
          </button>

          {/* Undo / Redo */}
          <div className="hidden md:flex items-center gap-0.5">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              className="p-1.5 rounded-md border disabled:opacity-35 cursor-pointer"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
              title="Deshacer (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              className="p-1.5 rounded-md border disabled:opacity-35 cursor-pointer"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
              title="Rehacer (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Export / Print */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              className={`p-1.5 rounded-md border cursor-pointer ${
                exportOpen ? 'ag-accent-bg ag-accent-border' : ''
              }`}
              style={
                !exportOpen
                  ? {
                      backgroundColor: 'var(--ag-surface)',
                      borderColor: 'var(--ag-border)',
                    }
                  : undefined
              }
              title="Exportar (.alphaTex, .mid, .gp) o Imprimir PDF"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            {exportOpen && (
              <div
                className="absolute left-0 mt-1.5 w-52 rounded-lg border shadow-2xl p-1.5 z-50 space-y-0.5 text-xs"
                style={{
                  backgroundColor: 'var(--ag-panel)',
                  borderColor: 'var(--ag-border)',
                }}
              >
                <div className="flex items-center justify-between px-2 py-1 text-[10px] uppercase tracking-wider opacity-60">
                  <span>Exportar</span>
                  <button
                    type="button"
                    onClick={() => setExportOpen(false)}
                    className="cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    alphaTabBridge.exportAlphaTex();
                    setExportOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded flex justify-between hover:bg-[rgba(var(--ag-accent-rgb),0.15)] cursor-pointer"
                >
                  <span>AlphaTex</span>
                  <span className="font-mono text-[10px] ag-accent-text">.alphaTex</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    alphaTabBridge.exportMidi();
                    setExportOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded flex justify-between hover:bg-[rgba(var(--ag-accent-rgb),0.15)] cursor-pointer"
                >
                  <span>MIDI Estándar</span>
                  <span className="font-mono text-[10px] text-emerald-400">.mid</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    alphaTabBridge.exportGp7();
                    setExportOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded flex justify-between hover:bg-[rgba(var(--ag-accent-rgb),0.15)] cursor-pointer"
                >
                  <span>Guitar Pro 7/8</span>
                  <span className="font-mono text-[10px] text-sky-400">.gp</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    alphaTabBridge.printScore();
                    setExportOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded flex justify-between hover:bg-[rgba(var(--ag-accent-rgb),0.15)] cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Printer className="w-3 h-3" /> Imprimir / PDF
                  </span>
                  <span className="font-mono text-[10px] opacity-60">.pdf</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* CENTER GROUP: Transport Controls + GP8 LCD Screen + Loop + Speed */}
        <div className="flex items-center gap-2 flex-1 justify-center max-w-2xl">
          {/* Transport Buttons (Inicio, Compás Ant, Circular Play/Pause, Compás Sig, Fin) */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => alphaTabBridge.stop()}
              disabled={!isReady}
              className="p-1.5 rounded hover:bg-[rgba(var(--ag-accent-rgb),0.15)] disabled:opacity-35 cursor-pointer"
              title="Inicio / Detener (Esc)"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                alphaTabBridge.jumpToBar(Math.max(0, displayBar - 2))
              }
              disabled={!isReady}
              className="p-1.5 rounded hover:bg-[rgba(var(--ag-accent-rgb),0.15)] disabled:opacity-35 cursor-pointer"
              title="Compás anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => alphaTabBridge.playPause()}
              disabled={!isReady}
              className="w-9 h-9 rounded-full border-2 flex items-center justify-center transition cursor-pointer disabled:opacity-40 shadow-md"
              style={{
                backgroundColor: isPlaying ? 'var(--ag-accent)' : 'transparent',
                borderColor: isPlaying ? 'var(--ag-accent)' : 'var(--ag-text-secondary)',
                color: isPlaying ? 'var(--ag-accent-contrast)' : 'var(--ag-text)',
              }}
              title="Reproducir / Pausar (Espacio)"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                alphaTabBridge.jumpToBar(
                  Math.min(displayTotalBars - 1, displayBar)
                )
              }
              disabled={!isReady}
              className="p-1.5 rounded hover:bg-[rgba(var(--ag-accent-rgb),0.15)] disabled:opacity-35 cursor-pointer"
              title="Compás siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                alphaTabBridge.jumpToBar(Math.max(0, displayTotalBars - 1))
              }
              disabled={!isReady}
              className="p-1.5 rounded hover:bg-[rgba(var(--ag-accent-rgb),0.15)] disabled:opacity-35 cursor-pointer"
              title="Último compás"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Authentic Guitar Pro 8 Dark LCD Screen */}
          <div
            className="flex-1 min-w-[260px] max-w-[410px] rounded-md border px-2.5 py-1 text-zinc-100 relative overflow-hidden"
            style={{
              backgroundColor: 'var(--ag-lcd)',
              borderColor: 'var(--ag-border)',
            }}
          >
            {/* LCD Top Row */}
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-zinc-400" />
                <span className="font-semibold truncate">
                  {activeTrack
                    ? `${activeTrack.index + 1}. ${activeTrack.name}`
                    : metadata?.title ?? 'AlphaGuitar'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => alphaTabBridge.toggleCountIn()}
                  className={`p-0.5 rounded cursor-pointer transition ${
                    countInEnabled ? 'ag-accent-text' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                  title="Cuenta atrás (C)"
                >
                  <Hourglass className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => alphaTabBridge.toggleMetronome()}
                  className={`p-0.5 rounded cursor-pointer transition ${
                    metronomeEnabled ? 'ag-accent-text' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                  title="Metrónomo (M)"
                >
                  <Clock className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-[11px] font-semibold text-zinc-200 min-w-[26px] text-right">
                  {activePitchLabel}
                </span>
              </div>
            </div>

            {/* LCD Bottom Row: Bar X/Y • Bar Fill Indicator (e.g. 2/4, 0.5/4) • Time • BPM */}
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-zinc-300 mt-0.5">
              <span>
                {displayBar}/{displayTotalBars}
              </span>

              {/* Bar Fill Readout (requested by user!) */}
              {editorDoc && (
                <span
                  className={`px-1.5 rounded font-semibold ${
                    barFill.status === 'complete'
                      ? 'text-emerald-300 bg-emerald-500/15'
                      : barFill.status === 'empty'
                        ? 'text-zinc-400 bg-zinc-800'
                        : 'text-rose-300 bg-rose-500/20'
                  }`}
                  title={`Llenado del compás ${editorCursor.barIndex + 1}: ${barFill.displayText}`}
                >
                  {barFill.displayText}
                </span>
              )}

              <span className="text-zinc-400">
                {formatTime(currentTimeMs)} / {formatTime(endTimeMs)}
              </span>

              <span className="text-zinc-200">♩ = {effectiveBpm}</span>
            </div>

            {/* Slim interactive progress scrubber along LCD bottom edge */}
            <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-zinc-800">
              <div
                className="h-full transition-[width] duration-75"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: 'var(--ag-accent)',
                }}
              />
              <input
                id="ag-playback-scrubber"
                name="playbackScrubber"
                type="range"
                min={0}
                max={Math.max(1, endTimeMs)}
                value={currentTimeMs}
                onChange={(e) => alphaTabBridge.seekMs(Number(e.target.value))}
                disabled={!isReady || endTimeMs <= 0}
                aria-label="Posición de reproducción"
                className="absolute -top-2 inset-x-0 h-4 opacity-0 cursor-pointer"
              />
            </div>
          </div>

          {/* Loop + Speed Trainer + Edit Mode */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => alphaTabBridge.toggleLoop()}
              className={`p-1.5 rounded-md border transition cursor-pointer ${
                isLooping ? 'ag-accent-bg ag-accent-border' : ''
              }`}
              style={
                !isLooping
                  ? {
                      backgroundColor: 'var(--ag-surface)',
                      borderColor: 'var(--ag-border)',
                    }
                  : undefined
              }
              title="Activar/Desactivar Bucle (L)"
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setSpeedOpen((v) => !v)}
                className="px-2 py-1 rounded-md border text-[11px] font-mono cursor-pointer"
                style={{
                  backgroundColor: 'var(--ag-surface)',
                  borderColor:
                    playbackSpeed !== 1 ? 'var(--ag-accent)' : 'var(--ag-border)',
                  color:
                    playbackSpeed !== 1 ? 'var(--ag-accent)' : 'var(--ag-text)',
                }}
                title="Speed Trainer (25% – 150%)"
              >
                {Math.round(playbackSpeed * 100)}%
              </button>
              {speedOpen && (
                <div
                  className="absolute right-0 mt-1.5 w-52 rounded-lg border shadow-2xl p-3 z-50 space-y-2 text-xs"
                  style={{
                    backgroundColor: 'var(--ag-panel)',
                    borderColor: 'var(--ag-border)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Speed Trainer</span>
                    <span className="font-mono ag-accent-text">
                      {Math.round(playbackSpeed * 100)}% ({effectiveBpm} BPM)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={1.5}
                    step={0.05}
                    value={playbackSpeed}
                    onChange={(e) => alphaTabBridge.setSpeed(Number(e.target.value))}
                    className="daw-slider w-full"
                  />
                  <div className="grid grid-cols-4 gap-1">
                    {[0.5, 0.75, 1.0, 1.25].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => alphaTabBridge.setSpeed(sp)}
                        className={`py-1 rounded text-[10px] font-mono border cursor-pointer ${
                          Math.abs(playbackSpeed - sp) < 0.01 ? 'ag-accent-bg' : ''
                        }`}
                        style={
                          Math.abs(playbackSpeed - sp) >= 0.01
                            ? {
                                backgroundColor: 'var(--ag-surface)',
                                borderColor: 'var(--ag-border)',
                              }
                            : undefined
                        }
                      >
                        {Math.round(sp * 100)}%
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleEditMode}
              className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition cursor-pointer ${
                isEditMode ? 'ag-accent-bg ag-accent-border' : ''
              }`}
              style={
                !isEditMode
                  ? {
                      backgroundColor: 'var(--ag-surface)',
                      borderColor: 'var(--ag-border)',
                    }
                  : undefined
              }
              title="Alternar Modo Edición (E)"
            >
              <Pencil className="w-3 h-3" />
              <span className="hidden xl:inline">Editar</span>
            </button>
          </div>
        </div>

        {/* RIGHT GROUP: Audio Track, Fretboard, Piano, Web MIDI, Command Palette, Theme & Accent */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openOrToggleBottomTab('audio')}
            className={`p-1.5 rounded-md border transition cursor-pointer ${
              showAudioTrack ? 'ag-accent-bg ag-accent-border' : ''
            }`}
            style={
              !showAudioTrack
                ? {
                    backgroundColor: 'var(--ag-surface)',
                    borderColor: 'var(--ag-border)',
                  }
                : undefined
            }
            title="Pista de Audio Externa sincronizada (MP3/WAV/OGG)"
          >
            <AudioLines className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => openOrToggleBottomTab('fretboard')}
            className={`p-1.5 rounded-md border transition cursor-pointer ${
              showFretboard ? 'ag-accent-bg ag-accent-border' : ''
            }`}
            style={
              !showFretboard
                ? {
                    backgroundColor: 'var(--ag-surface)',
                    borderColor: 'var(--ag-border)',
                  }
                : undefined
            }
            title="Mostrar / Ocultar Diapasón Interactivo"
          >
            <Guitar className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => openOrToggleBottomTab('piano')}
            className={`p-1.5 rounded-md border transition cursor-pointer ${
              showPiano ? 'ag-accent-bg ag-accent-border' : ''
            }`}
            style={
              !showPiano
                ? {
                    backgroundColor: 'var(--ag-surface)',
                    borderColor: 'var(--ag-border)',
                  }
                : undefined
            }
            title="Mostrar / Ocultar Teclado Virtual"
          >
            <Piano className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void handleConnectMidi()}
            className={`p-1.5 rounded-md border transition cursor-pointer ${
              midiConnected ? 'ag-accent-soft' : ''
            }`}
            style={
              !midiConnected
                ? {
                    backgroundColor: 'var(--ag-surface)',
                    borderColor: 'var(--ag-border)',
                  }
                : undefined
            }
            title={
              midiConnected
                ? `Web MIDI activo (${midiCount} dispositivos)`
                : 'Conectar dispositivo Web MIDI'
            }
          >
            <Usb className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-mono cursor-pointer"
            style={{
              backgroundColor: 'var(--ag-surface)',
              borderColor: 'var(--ag-border)',
              color: 'var(--ag-text-muted)',
            }}
            title="Paleta de Comandos (Ctrl+K)"
          >
            <CommandIcon className="w-3 h-3" />
            <span>K</span>
          </button>

          {/* Independent Folio (Sheet) Theme Toggle: White Paper (black notes) <-> Dark Folio */}
          <button
            type="button"
            onClick={() =>
              alphaTabBridge.setSheetTheme(sheetTheme === 'paper' ? 'dark' : 'paper')
            }
            className="flex items-center gap-1 px-1.5 py-1 rounded-md border text-[10px] font-medium cursor-pointer"
            style={{
              backgroundColor: sheetTheme === 'paper' ? '#ffffff' : '#171922',
              borderColor: 'var(--ag-border)',
              color: sheetTheme === 'paper' ? '#111827' : '#e2e8f0',
            }}
            title={
              sheetTheme === 'paper'
                ? 'Folio en blanco (notas negras) — clic para cambiar a folio oscuro (independiente del tema de la app)'
                : 'Folio oscuro (notas claras) — clic para cambiar a folio blanco con notas negras (independiente del tema de la app)'
            }
          >
            <FileText className="w-3 h-3" />
            <span className="hidden xl:inline">
              {sheetTheme === 'paper' ? 'Folio Blanco' : 'Folio Oscuro'}
            </span>
          </button>

          {/* App Windows Dark/Light Toggle (independent from Sheet/Folio theme) */}
          <button
            type="button"
            onClick={toggleThemeMode}
            className="p-1.5 rounded-md border cursor-pointer"
            style={{
              backgroundColor: 'var(--ag-surface)',
              borderColor: 'var(--ag-border)',
            }}
            title={
              themeMode === 'dark'
                ? 'Ventanas de la app en Oscuro — clic para cambiar toda la interfaz a Claro (independiente del folio)'
                : 'Ventanas de la app en Claro — clic para cambiar toda la interfaz a Oscuro (independiente del folio)'
            }
          >
            {themeMode === 'dark' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Customizable Pastel Purple Accent Picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setAccentPopoverOpen(!accentPopoverOpen)}
              className="flex items-center gap-1 p-1.5 rounded-md border cursor-pointer"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
              title="Personalizar color de resalte"
            >
              <span
                className="w-3.5 h-3.5 rounded-full border border-white/30"
                style={{ backgroundColor: accentHex }}
              />
            </button>

            {accentPopoverOpen && (
              <div
                className="absolute right-0 mt-1.5 w-56 rounded-lg border shadow-2xl p-3 z-50 space-y-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--ag-panel)',
                  borderColor: 'var(--ag-border)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5" />
                    Color de resalte
                  </span>
                  <button
                    type="button"
                    onClick={() => setAccentPopoverOpen(false)}
                    className="cursor-pointer opacity-60 hover:opacity-100"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {ACCENT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setAccentHex(preset.hex)}
                      className="w-6 h-6 rounded-full border-2 cursor-pointer transition-transform hover:scale-110"
                      style={{
                        backgroundColor: preset.hex,
                        borderColor:
                          accentHex.toLowerCase() === preset.hex.toLowerCase()
                            ? 'var(--ag-text)'
                            : 'transparent',
                      }}
                      title={preset.name}
                    />
                  ))}
                </div>

                <label
                  className="flex items-center justify-between pt-2 border-t text-[11px]"
                  style={{ borderColor: 'var(--ag-border-subtle)' }}
                >
                  <span>Color libre:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] opacity-75">
                      {accentHex}
                    </span>
                    <input
                      type="color"
                      value={accentHex}
                      onChange={(e) => setAccentHex(e.target.value)}
                      className="w-7 h-6 rounded cursor-pointer bg-transparent border-0"
                    />
                  </div>
                </label>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
