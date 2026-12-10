import {
  Crosshair,
  Eye,
  Headphones,
  Layers,
  Plus,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import { getBarFillInfo } from '../../core/notation/barDuration';
import { useEditorStore } from '../../store/useEditorStore';
import { useMixerStore } from '../../store/useMixerStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useScoreStore } from '../../store/useScoreStore';
import { useUIStore } from '../../store/useUIStore';

interface TrackMixerPanelProps {
  onOpenAddTrack: () => void;
  embedded?: boolean;
}

export function TrackMixerPanel({ onOpenAddTrack, embedded = false }: TrackMixerPanelProps) {
  const showBottomPanel = useUIStore((s) => s.showBottomPanel);

  const tracks = useScoreStore((s) => s.tracks);
  const selectedTrackIndices = useScoreStore((s) => s.selectedTrackIndices);
  const toggleTrackInView = useScoreStore((s) => s.toggleTrackInView);

  const channels = useMixerStore((s) => s.channels);
  const focusedTrackIndex = useMixerStore((s) => s.focusedTrackIndex);
  const setTrackVolume = useMixerStore((s) => s.setTrackVolume);
  const toggleMute = useMixerStore((s) => s.toggleMute);
  const toggleSolo = useMixerStore((s) => s.toggleSolo);
  const toggleFocus = useMixerStore((s) => s.toggleFocus);
  const resetMixer = useMixerStore((s) => s.resetMixer);

  const masterVolume = usePlayerStore((s) => s.masterVolume);
  const currentBar = usePlayerStore((s) => s.currentBar);
  const doc = useEditorStore((s) => s.document);
  const cursor = useEditorStore((s) => s.cursor);

  if (!embedded && !showBottomPanel) return null;

  const barCount = Math.max(
    doc?.masterBars.length ?? 0,
    usePlayerStore.getState().totalBars || 1
  );

  const handleSelectSingle = (index: number) => {
    alphaTabBridge.renderSelectedTracks([index]);
  };

  const handleToggleMultiView = (index: number) => {
    toggleTrackInView(index);
    const updated = useScoreStore.getState().selectedTrackIndices;
    alphaTabBridge.renderSelectedTracks(updated);
  };

  const handleShowAllTracks = () => {
    useScoreStore.getState().toggleAllTracks(cursor.trackIndex);
    const updated = useScoreStore.getState().selectedTrackIndices;
    alphaTabBridge.renderSelectedTracks(updated);
  };

  const handleVolumeChange = (index: number, value: number) => {
    setTrackVolume(index, value);
    alphaTabBridge.syncMixer();
  };

  const handleToggleMute = (index: number) => {
    toggleMute(index);
    alphaTabBridge.syncMixer();
  };

  const handleToggleSolo = (index: number) => {
    toggleSolo(index);
    alphaTabBridge.syncMixer();
  };

  const handleToggleFocus = (index: number) => {
    toggleFocus(index);
    alphaTabBridge.syncMixer();
  };

  const handleResetMixer = () => {
    resetMixer();
    alphaTabBridge.syncMixer();
  };

  const allSelected =
    tracks.length > 0 && selectedTrackIndices.length === tracks.length;

  return (
    <section
      className={`shrink-0 select-none text-xs ${embedded ? '' : 'border-t'}`}
      style={{
        backgroundColor: 'var(--ag-panel)',
        borderColor: 'var(--ag-border)',
        color: 'var(--ag-text)',
      }}
    >
      {/* Header Row matching Guitar Pro 8 Global View */}
      <div
        className="flex items-center border-b h-7 text-[11px]"
        style={{
          backgroundColor: 'var(--ag-panel-alt)',
          borderColor: 'var(--ag-border-subtle)',
        }}
      >
        {/* Left Mixer Columns Header */}
        <div
          className="w-[375px] shrink-0 flex items-center justify-between px-2.5 border-r h-full"
          style={{ borderColor: 'var(--ag-border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenAddTrack}
              className="p-0.5 rounded opacity-80 hover:opacity-100 cursor-pointer"
              title="Añadir pista (Guitarra 6/7/8c, Bajo, Batería, Teclados)"
            >
              <Plus className="w-4 h-4" />
            </button>
            <span className="font-semibold">Pistas</span>
            {tracks.length > 1 && (
              <button
                type="button"
                onClick={handleShowAllTracks}
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border cursor-pointer ${
                  allSelected ? 'ag-accent-bg ag-accent-border' : ''
                }`}
                style={
                  !allSelected
                    ? {
                        backgroundColor: 'var(--ag-surface)',
                        borderColor: 'var(--ag-border)',
                      }
                    : undefined
                }
                title={
                  allSelected
                    ? 'Desactivar vista multipista (volver a la pista activa)'
                    : 'Mostrar todas las pistas juntas'
                }
              >
                <Layers className="w-3 h-3" />
                <span>Todas</span>
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-4 text-[10px]"
            style={{ color: 'var(--ag-text-muted)' }}
          >
            <span>M / S / F</span>
            <span>Vol.</span>
            <button
              type="button"
              onClick={handleResetMixer}
              className="hover:opacity-100 opacity-70 cursor-pointer"
              title="Restablecer mezcla"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Right Global View Bar Numbers Ruler */}
        <div className="flex-1 overflow-x-auto flex items-center px-2 gap-0.5">
          {Array.from({ length: barCount }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => alphaTabBridge.jumpToBar(i)}
              className={`w-5 shrink-0 text-center text-[9px] font-mono rounded cursor-pointer ${
                i + 1 === currentBar
                  ? 'ag-accent-text font-bold'
                  : 'opacity-55 hover:opacity-100'
              }`}
              title={`Ir al compás ${i + 1}`}
            >
              {i === 0 || (i + 1) % 4 === 0 || i + 1 === currentBar ? i + 1 : '·'}
            </button>
          ))}
        </div>
      </div>

      {/* Track Rows + Global View Bar Matrix */}
      <div className="max-h-36 overflow-y-auto divide-y" style={{ borderColor: 'var(--ag-border-subtle)' }}>
        {tracks.map((track) => {
          const ch = channels[track.index] ?? {
            index: track.index,
            volume: 1,
            balance: 0,
            isMuted: false,
            isSolo: false,
          };
          const isVisible = selectedTrackIndices.includes(track.index);
          const isActiveTrack = track.index === cursor.trackIndex;
          const isFocused = focusedTrackIndex === track.index;
          const isDimmedByFocus =
            focusedTrackIndex !== null && focusedTrackIndex !== track.index;
          const editableTrack = doc?.tracks[track.index];

          return (
            <div
              key={track.index}
              className={`flex items-center h-8 transition ${
                isDimmedByFocus ? 'opacity-60' : ''
              }`}
              style={{
                backgroundColor: isActiveTrack
                  ? 'rgba(var(--ag-accent-rgb), 0.14)'
                  : 'transparent',
              }}
            >
              {/* Left Mixer Controls for this Track */}
              <div
                className="w-[375px] shrink-0 flex items-center justify-between gap-1.5 px-2.5 h-full border-r"
                style={{ borderColor: 'var(--ag-border-subtle)' }}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span
                    className="w-1.5 h-4 rounded-full shrink-0"
                    style={{
                      backgroundColor: isActiveTrack
                        ? 'var(--ag-accent)'
                        : 'var(--ag-border)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleSelectSingle(track.index)}
                    className={`text-left truncate text-[11px] cursor-pointer hover:underline ${
                      isActiveTrack ? 'font-semibold' : 'font-normal opacity-80'
                    }`}
                    title={`${track.name} • ${track.tuningLabel}`}
                  >
                    {track.index + 1}. {track.name}
                  </button>
                </div>

                {/* Visibility Eye, Mute, Solo, Focus, Volume */}
                <div className="flex items-center gap-1 shrink-0">
                  {tracks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleToggleMultiView(track.index)}
                      className={`p-1 rounded cursor-pointer ${
                        isVisible ? 'opacity-95' : 'opacity-35 hover:opacity-75'
                      }`}
                      title="Mostrar / Ocultar pista en la partitura"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleMute(track.index)}
                    className={`p-1 rounded cursor-pointer ${
                      ch.isMuted
                        ? 'text-rose-400 bg-rose-500/20'
                        : 'opacity-55 hover:opacity-100'
                    }`}
                    title="Mute"
                  >
                    <VolumeX className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleSolo(track.index)}
                    className={`p-1 rounded cursor-pointer ${
                      ch.isSolo ? 'ag-accent-soft' : 'opacity-55 hover:opacity-100'
                    }`}
                    title="Solo"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleFocus(track.index)}
                    className={`p-1 rounded cursor-pointer ${
                      isFocused ? 'ag-accent-bg' : 'opacity-55 hover:opacity-100'
                    }`}
                    title="Focus / Unfocus"
                  >
                    <Crosshair className="w-3 h-3" />
                  </button>

                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.02}
                    value={ch.volume}
                    onChange={(e) =>
                      handleVolumeChange(track.index, Number(e.target.value))
                    }
                    className="daw-slider w-20 ml-1"
                    title={`Volumen: ${Math.round(ch.volume * 100)}%`}
                  />
                </div>
              </div>

              {/* Right Global View Matrix Cells (like Guitar Pro 8's clickable bar blocks!) */}
              <div className="flex-1 overflow-x-auto flex items-center px-2 gap-0.5 h-full">
                {Array.from({ length: barCount }, (_, barIdx) => {
                  const barObj = editableTrack?.bars[barIdx];
                  const fill = getBarFillInfo(barObj, doc?.masterBars[barIdx]);
                  const isCurrentCell =
                    barIdx === cursor.barIndex && track.index === cursor.trackIndex;
                  const isPlayingBar = barIdx + 1 === currentBar;

                  let bgColor = 'var(--ag-input)';
                  if (isCurrentCell) {
                    bgColor = 'var(--ag-accent)';
                  } else if (fill.status === 'complete') {
                    bgColor = 'var(--ag-hover)';
                  } else if (
                    fill.status === 'incomplete' ||
                    fill.status === 'overflow'
                  ) {
                    bgColor = 'rgba(244, 63, 94, 0.72)';
                  }

                  return (
                    <button
                      key={barIdx}
                      type="button"
                      onClick={() => {
                        if (!isVisible) {
                          alphaTabBridge.renderSelectedTracks([track.index]);
                        }
                        useEditorStore
                          .getState()
                          .setCursor({ trackIndex: track.index, barIndex: barIdx, beatIndex: 0 });
                        alphaTabBridge.jumpToBar(barIdx);
                      }}
                      className="w-5 h-5 shrink-0 rounded-[2px] border transition cursor-pointer hover:brightness-115"
                      style={{
                        backgroundColor: bgColor,
                        borderColor: isCurrentCell
                          ? 'var(--ag-accent)'
                          : isPlayingBar
                            ? 'var(--ag-text-secondary)'
                            : 'var(--ag-border-subtle)',
                      }}
                      title={`Pista ${track.index + 1} • Compás ${barIdx + 1} (${fill.displayText})`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Master Row (just like GP8's "Máster" row at the very bottom!) */}
        <div
          className="flex items-center h-7"
          style={{ backgroundColor: 'var(--ag-panel-alt)' }}
        >
          <div
            className="w-[375px] shrink-0 flex items-center justify-between px-2.5 h-full border-r text-[11px]"
            style={{ borderColor: 'var(--ag-border-subtle)' }}
          >
            <span className="font-semibold opacity-80">Máster</span>
            <div className="flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 opacity-75" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={masterVolume}
                onChange={(e) =>
                  alphaTabBridge.setMasterVolume(Number(e.target.value))
                }
                className="daw-slider w-24"
                title={`Volumen Máster: ${Math.round(masterVolume * 100)}%`}
              />
              <span className="w-8 text-right font-mono text-[10px] opacity-75">
                {Math.round(masterVolume * 100)}%
              </span>
            </div>
          </div>
          <div
            className="flex-1 px-3 text-[10px] truncate"
            style={{ color: 'var(--ag-text-muted)' }}
          >
            Haz clic en cualquier bloque del Global View para saltar directamente a ese compás
          </div>
        </div>
      </div>
    </section>
  );
}
