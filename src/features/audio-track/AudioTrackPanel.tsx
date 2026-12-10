import { useEffect, useRef } from 'react';
import WaveSurfer from 'wavesurfer.js';
import {
  AudioLines,
  Link2,
  Link2Off,
  Pin,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import { useAudioTrackStore } from '../../store/useAudioTrackStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useThemeStore } from '../../store/useThemeStore';
import { useUIStore } from '../../store/useUIStore';

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
}

export function AudioTrackPanel({ embedded = false }: { embedded?: boolean }) {
  const showBottomPanel = useUIStore((s) => s.showBottomPanel);
  const bottomPanelTab = useUIStore((s) => s.bottomPanelTab);
  const toggleBottomPanel = useUIStore((s) => s.toggleBottomPanel);
  const showAudioTrack = embedded || (showBottomPanel && bottomPanelTab === 'audio');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const waveContainerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);

  const fileName = useAudioTrackStore((s) => s.fileName);
  const objectUrl = useAudioTrackStore((s) => s.objectUrl);
  const durationSec = useAudioTrackStore((s) => s.durationSec);
  const currentTimeSec = useAudioTrackStore((s) => s.currentTimeSec);
  const volume = useAudioTrackStore((s) => s.volume);
  const isMuted = useAudioTrackStore((s) => s.isMuted);
  const syncEnabled = useAudioTrackStore((s) => s.syncEnabled);
  const offsetSec = useAudioTrackStore((s) => s.offsetSec);
  const syncPoints = useAudioTrackStore((s) => s.syncPoints);

  const loadAudioFile = useAudioTrackStore((s) => s.loadAudioFile);
  const clearAudioFile = useAudioTrackStore((s) => s.clearAudioFile);
  const setDurationSec = useAudioTrackStore((s) => s.setDurationSec);
  const setCurrentTimeSec = useAudioTrackStore((s) => s.setCurrentTimeSec);
  const setVolume = useAudioTrackStore((s) => s.setVolume);
  const toggleMute = useAudioTrackStore((s) => s.toggleMute);
  const toggleSyncEnabled = useAudioTrackStore((s) => s.toggleSyncEnabled);
  const setOffsetSec = useAudioTrackStore((s) => s.setOffsetSec);
  const addSyncPoint = useAudioTrackStore((s) => s.addSyncPoint);
  const removeSyncPoint = useAudioTrackStore((s) => s.removeSyncPoint);

  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playbackSpeed = usePlayerStore((s) => s.playbackSpeed);
  const currentTimeMs = usePlayerStore((s) => s.currentTimeMs);
  const currentBar = usePlayerStore((s) => s.currentBar);
  const accentHex = useThemeStore((s) => s.accentHex);

  // Initialize / destroy WaveSurfer instance when an audio file is loaded
  useEffect(() => {
    if (!showAudioTrack || !objectUrl || !waveContainerRef.current) return;

    const ws = WaveSurfer.create({
      container: waveContainerRef.current,
      waveColor: 'rgba(155, 163, 180, 0.45)',
      progressColor: accentHex,
      cursorColor: accentHex,
      cursorWidth: 2,
      height: 54,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      normalize: true,
    });

    wsRef.current = ws;
    void ws.load(objectUrl);

    ws.on('ready', () => {
      setDurationSec(ws.getDuration());
      ws.setVolume(isMuted ? 0 : volume);
      ws.setPlaybackRate(playbackSpeed, true);
    });

    ws.on('timeupdate', (t) => {
      setCurrentTimeSec(t);
    });

    ws.on('interaction', (newTime) => {
      setCurrentTimeSec(newTime);
      if (useAudioTrackStore.getState().syncEnabled) {
        const targetTabMs = Math.max(
          0,
          (newTime - useAudioTrackStore.getState().offsetSec) * 1000
        );
        alphaTabBridge.seekMs(targetTabMs);
      }
    });

    return () => {
      ws.destroy();
      wsRef.current = null;
    };
  }, [showAudioTrack, objectUrl]);

  // Update waveform accent color dynamically
  useEffect(() => {
    if (!wsRef.current) return;
    wsRef.current.setOptions({
      progressColor: accentHex,
      cursorColor: accentHex,
    });
  }, [accentHex]);

  // Sync volume & mute
  useEffect(() => {
    if (!wsRef.current) return;
    wsRef.current.setVolume(isMuted ? 0 : volume);
  }, [volume, isMuted]);

  // Sync playback speed (preserving pitch!)
  useEffect(() => {
    if (!wsRef.current) return;
    wsRef.current.setPlaybackRate(playbackSpeed, true);
  }, [playbackSpeed]);

  // Sync Play / Pause & drift correction with alphaTab player
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !syncEnabled || durationSec <= 0) return;

    const targetSec = Math.max(0, Math.min(durationSec, currentTimeMs / 1000 + offsetSec));

    if (isPlaying) {
      const drift = Math.abs(ws.getCurrentTime() - targetSec);
      if (drift > 0.28) {
        ws.setTime(targetSec);
      }
      if (!ws.isPlaying()) {
        void ws.play();
      }
    } else {
      if (ws.isPlaying()) {
        ws.pause();
      }
    }
  }, [isPlaying, syncEnabled, currentTimeMs, offsetSec, durationSec]);

  if (!showAudioTrack) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      loadAudioFile(file);
    }
    e.target.value = '';
  };

  return (
    <section
      className={`shrink-0 px-3 py-2 select-none ${embedded ? '' : 'border-t'}`}
      style={{
        backgroundColor: 'var(--ag-panel-alt)',
        borderColor: 'var(--ag-border)',
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/mpeg,audio/wav,audio/ogg,audio/*,.mp3,.wav,.ogg,.flac"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 text-xs">
        <div className="flex items-center gap-2">
          <AudioLines className="w-4 h-4 opacity-80" />
          <span className="font-semibold">Pista de Audio Externa</span>
          {fileName && (
            <span
              className="px-2 py-0.5 rounded text-[11px] font-mono truncate max-w-[220px]"
              style={{
                backgroundColor: 'var(--ag-input)',
                color: 'var(--ag-text-secondary)',
              }}
            >
              {fileName} ({formatSec(currentTimeSec)} / {formatSec(durationSec)})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border cursor-pointer transition hover:opacity-90"
            style={{
              backgroundColor: 'var(--ag-surface)',
              borderColor: 'var(--ag-border)',
            }}
          >
            <Upload className="w-3 h-3" />
            <span>{fileName ? 'Cambiar audio' : 'Importar MP3/WAV/OGG'}</span>
          </button>

          {fileName && (
            <>
              <button
                type="button"
                onClick={toggleSyncEnabled}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border cursor-pointer ${
                  syncEnabled ? 'ag-accent-soft' : 'opacity-65'
                }`}
                style={
                  !syncEnabled
                    ? {
                        backgroundColor: 'var(--ag-surface)',
                        borderColor: 'var(--ag-border)',
                      }
                    : undefined
                }
                title="Sincronizar reproducción y velocidad con la tablatura"
              >
                {syncEnabled ? (
                  <Link2 className="w-3 h-3" />
                ) : (
                  <Link2Off className="w-3 h-3" />
                )}
                <span>Sync</span>
              </button>

              <div
                className="flex items-center gap-1 px-2 py-0.5 rounded border text-[11px]"
                style={{
                  backgroundColor: 'var(--ag-input)',
                  borderColor: 'var(--ag-border)',
                }}
                title="Desfase (offset en segundos) respecto al compás 1"
              >
                <span style={{ color: 'var(--ag-text-muted)' }}>Offset:</span>
                <input
                  type="number"
                  step={0.1}
                  value={offsetSec}
                  onChange={(e) => setOffsetSec(Number(e.target.value) || 0)}
                  className="w-14 bg-transparent font-mono text-center focus:outline-none"
                />
                <span style={{ color: 'var(--ag-text-muted)' }}>s</span>
              </div>

              <button
                type="button"
                onClick={() => addSyncPoint(currentBar - 1, currentTimeSec)}
                className="flex items-center gap-1 px-2 py-1 rounded text-[11px] border cursor-pointer"
                style={{
                  backgroundColor: 'var(--ag-surface)',
                  borderColor: 'var(--ag-border)',
                }}
                title="Fijar punto de sincronización entre el compás actual y este instante del audio"
              >
                <Pin className="w-3 h-3" />
                <span>Anclar C{currentBar}</span>
              </button>

              <div className="flex items-center gap-1 pl-1">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="p-1 rounded cursor-pointer"
                  title={isMuted ? 'Activar audio' : 'Silenciar pista externa'}
                >
                  {isMuted ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="daw-slider w-16"
                />
              </div>

              <button
                type="button"
                onClick={clearAudioFile}
                className="p-1 rounded hover:text-rose-400 cursor-pointer"
                title="Quitar pista de audio"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {!embedded && (
            <button
              type="button"
              onClick={toggleBottomPanel}
              className="p-1 rounded opacity-70 hover:opacity-100 cursor-pointer"
              title="Cerrar panel de audio"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Waveform Area */}
      {fileName ? (
        <div className="space-y-1.5">
          <div
            ref={waveContainerRef}
            className="w-full rounded-md border px-2 py-1"
            style={{
              backgroundColor: 'var(--ag-input)',
              borderColor: 'var(--ag-border-subtle)',
            }}
          />
          {syncPoints.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              <span style={{ color: 'var(--ag-text-muted)' }}>Sync Points:</span>
              {syncPoints.map((sp) => (
                <span
                  key={sp.barIndex}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-mono ag-accent-soft"
                >
                  <button
                    type="button"
                    onClick={() => {
                      alphaTabBridge.jumpToBar(sp.barIndex);
                      wsRef.current?.setTime(sp.timeSec);
                    }}
                    className="cursor-pointer hover:underline"
                  >
                    C{sp.barIndex + 1} ↔ {sp.timeSec.toFixed(2)}s
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSyncPoint(sp.barIndex)}
                    className="hover:text-rose-400 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="h-12 rounded-md border border-dashed flex items-center justify-center gap-2 text-xs cursor-pointer transition hover:opacity-90"
          style={{
            borderColor: 'var(--ag-border)',
            color: 'var(--ag-text-muted)',
            backgroundColor: 'var(--ag-input)',
          }}
        >
          <Upload className="w-3.5 h-3.5 opacity-75" />
          <span>
            Haz clic para importar un archivo MP3, WAV u OGG y sincronizar su forma de onda con la tablatura
          </span>
        </div>
      )}
    </section>
  );
}

