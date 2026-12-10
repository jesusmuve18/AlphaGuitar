import { useEffect, useState } from 'react';
import {
  AudioLines,
  FileAudio,
  Moon,
  Palette,
  Power,
  Sliders,
  Sun,
  Volume2,
} from 'lucide-react';
import { listAvailableSoundFonts } from '../../core/audio/soundFontLoader';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import type { SoundFontInfo } from '../../types/music';
import {
  INSTRUMENT_PRESETS,
  TUNING_PRESETS,
} from '../../core/notation/presets';
import {
  AUDIO_FX_PRESETS,
  useAudioEffectsStore,
} from '../../store/useAudioEffectsStore';
import { useEditorStore } from '../../store/useEditorStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useScoreStore } from '../../store/useScoreStore';
import { ACCENT_PRESETS, useThemeStore } from '../../store/useThemeStore';
import { useUIStore } from '../../store/useUIStore';

interface RightInspectorPanelProps {
  onOpenSoundFont: () => void;
}

export function RightInspectorPanel({
  onOpenSoundFont,
}: RightInspectorPanelProps) {
  const showRightInspector = useUIStore((s) => s.showRightInspector);
  const tab = useUIStore((s) => s.rightInspectorTab);
  const setTab = useUIStore((s) => s.setRightInspectorTab);
  const openOrToggleBottomTab = useUIStore((s) => s.openOrToggleBottomTab);

  const doc = useEditorStore((s) => s.document);
  const cursor = useEditorStore((s) => s.cursor);
  const updateScoreMetadata = useEditorStore((s) => s.updateScoreMetadata);
  const updateTrackTuning = useEditorStore((s) => s.updateTrackTuning);
  const updateTrackProperties = useEditorStore((s) => s.updateTrackProperties);

  const sheetTheme = useScoreStore((s) => s.sheetTheme);
  const layoutMode = useScoreStore((s) => s.layoutMode);
  const chordNotation = useScoreStore((s) => s.chordNotation);
  const soundFont = useScoreStore((s) => s.soundFont);
  const masterVolume = usePlayerStore((s) => s.masterVolume);

  const themeMode = useThemeStore((s) => s.themeMode);
  const toggleThemeMode = useThemeStore((s) => s.toggleThemeMode);
  const accentHex = useThemeStore((s) => s.accentHex);
  const setAccentHex = useThemeStore((s) => s.setAccentHex);

  const [transpose, setTranspose] = useState(0);
  const [availableSfs, setAvailableSfs] = useState<SoundFontInfo[]>([]);

  const fxPresetId = useAudioEffectsStore((s) => s.activePresetId);
  const fxParams = useAudioEffectsStore((s) => s.params);
  const applyFxPreset = useAudioEffectsStore((s) => s.applyPreset);
  const setFxBypass = useAudioEffectsStore((s) => s.setBypass);
  const updateBody = useAudioEffectsStore((s) => s.updateBody);
  const updateReverb = useAudioEffectsStore((s) => s.updateReverb);
  const updatePercussion = useAudioEffectsStore((s) => s.updatePercussion);
  const updateEqEnabled = useAudioEffectsStore((s) => s.updateEqEnabled);
  const setPedalboardOpen = useAudioEffectsStore((s) => s.setPedalboardOpen);

  useEffect(() => {
    void listAvailableSoundFonts().then(setAvailableSfs);
  }, []);

  if (!showRightInspector) return null;

  const track = doc?.tracks[cursor.trackIndex] ?? doc?.tracks[0];
  const matchingTunings = TUNING_PRESETS.filter((t) =>
    track?.isPercussion ? false : t.tunings.length > 0
  );
  const currentTuningKey = track?.tuning.join(',') ?? '';

  return (
    <aside
      className="w-64 shrink-0 border-l flex flex-col overflow-y-auto select-none text-xs"
      style={{
        backgroundColor: 'var(--ag-panel)',
        borderColor: 'var(--ag-border)',
        color: 'var(--ag-text)',
      }}
    >
      {/* Top Tabs: CANCIÓN | PISTA (exact GP8 right sidebar header!) */}
      <div
        className="grid grid-cols-2 border-b text-[11px] font-semibold tracking-wide"
        style={{ borderColor: 'var(--ag-border)' }}
      >
        <button
          type="button"
          onClick={() => setTab('song')}
          className={`py-2 text-center transition cursor-pointer ${
            tab === 'song' ? 'ag-accent-bg' : 'opacity-70 hover:opacity-100'
          }`}
        >
          CANCIÓN
        </button>
        <button
          type="button"
          onClick={() => setTab('track')}
          className={`py-2 text-center transition cursor-pointer ${
            tab === 'track' ? 'ag-accent-bg' : 'opacity-70 hover:opacity-100'
          }`}
        >
          PISTA
        </button>
      </div>

      {tab === 'song' ? (
        <div className="p-3 space-y-4">
          {/* INFORMACIÓN */}
          <section className="space-y-2">
            <h3
              className="text-[11px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--ag-text-muted)' }}
            >
              Información
            </h3>

            <div className="space-y-1.5">
              <label className="block space-y-0.5">
                <span className="text-[11px] opacity-80">Título:</span>
                <input
                  id="ag-score-title"
                  name="title"
                  type="text"
                  value={doc?.title ?? ''}
                  onChange={(e) =>
                    updateScoreMetadata({ title: e.target.value })
                  }
                  className="w-full px-2 py-1 rounded border text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--ag-input)',
                    borderColor: 'var(--ag-border)',
                  }}
                />
              </label>

              <label className="block space-y-0.5">
                <span className="text-[11px] opacity-80">Artista:</span>
                <input
                  id="ag-score-artist"
                  name="artist"
                  type="text"
                  value={doc?.artist ?? ''}
                  onChange={(e) =>
                    updateScoreMetadata({ artist: e.target.value })
                  }
                  className="w-full px-2 py-1 rounded border text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--ag-input)',
                    borderColor: 'var(--ag-border)',
                  }}
                />
              </label>

              <label className="block space-y-0.5">
                <span className="text-[11px] opacity-80">Subtítulo:</span>
                <input
                  id="ag-score-subtitle"
                  name="subtitle"
                  type="text"
                  value={doc?.subtitle ?? ''}
                  onChange={(e) =>
                    updateScoreMetadata({ subtitle: e.target.value })
                  }
                  className="w-full px-2 py-1 rounded border text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--ag-input)',
                    borderColor: 'var(--ag-border)',
                  }}
                />
              </label>

              <label className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] opacity-80">Tempo base (BPM):</span>
                <input
                  id="ag-score-tempo"
                  name="tempo"
                  type="number"
                  min={30}
                  max={300}
                  value={doc?.tempo ?? 120}
                  onChange={(e) => {
                    const v = Number.parseInt(e.target.value, 10);
                    if (!Number.isNaN(v) && v >= 30 && v <= 300) {
                      updateScoreMetadata({ tempo: v });
                    }
                  }}
                  className="w-20 px-2 py-1 rounded border font-mono text-xs text-center focus:outline-none"
                  style={{
                    backgroundColor: 'var(--ag-input)',
                    borderColor: 'var(--ag-border)',
                  }}
                />
              </label>
            </div>
          </section>

          {/* NOTACIÓN MUSICAL */}
          <section
            className="pt-3 border-t space-y-2"
            style={{ borderColor: 'var(--ag-border-subtle)' }}
          >
            <h3
              className="text-[11px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--ag-text-muted)' }}
            >
              Notación Musical
            </h3>

            <div className="flex items-center justify-between">
              <span className="text-[11px]">Folio (Partitura):</span>
              <div className="flex rounded border overflow-hidden" style={{ borderColor: 'var(--ag-border)' }}>
                <button
                  type="button"
                  onClick={() => alphaTabBridge.setSheetTheme('paper')}
                  className={`px-2 py-0.5 text-[10px] font-medium cursor-pointer ${
                    sheetTheme === 'paper' ? 'ag-accent-bg' : ''
                  }`}
                  title="Folio blanco con notas en negro (independiente del tema de la aplicación)"
                >
                  Blanco
                </button>
                <button
                  type="button"
                  onClick={() => alphaTabBridge.setSheetTheme('dark')}
                  className={`px-2 py-0.5 text-[10px] font-medium cursor-pointer ${
                    sheetTheme === 'dark' ? 'ag-accent-bg' : ''
                  }`}
                  title="Folio oscuro con notas claras (independiente del tema de la aplicación)"
                >
                  Oscuro
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px]">Disposición:</span>
              <div className="flex rounded border overflow-hidden" style={{ borderColor: 'var(--ag-border)' }}>
                <button
                  type="button"
                  onClick={() => alphaTabBridge.setLayoutMode('page')}
                  className={`px-2 py-0.5 text-[10px] font-medium cursor-pointer ${
                    layoutMode === 'page' ? 'ag-accent-bg' : ''
                  }`}
                >
                  Página
                </button>
                <button
                  type="button"
                  onClick={() => alphaTabBridge.setLayoutMode('horizontal')}
                  className={`px-2 py-0.5 text-[10px] font-medium cursor-pointer ${
                    layoutMode === 'horizontal' ? 'ag-accent-bg' : ''
                  }`}
                >
                  Horizontal
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px]">Cifrado de acordes:</span>
              <div className="flex rounded border overflow-hidden" style={{ borderColor: 'var(--ag-border)' }}>
                <button
                  type="button"
                  onClick={() => alphaTabBridge.setChordNotation('american')}
                  className={`px-2 py-0.5 text-[10px] font-medium cursor-pointer ${
                    chordNotation === 'american' ? 'ag-accent-bg' : ''
                  }`}
                  title="Notación americana (C D E F G A B)"
                >
                  C D E
                </button>
                <button
                  type="button"
                  onClick={() => alphaTabBridge.setChordNotation('latin')}
                  className={`px-2 py-0.5 text-[10px] font-medium cursor-pointer ${
                    chordNotation === 'latin' ? 'ag-accent-bg' : ''
                  }`}
                  title="Notación latina (Do Re Mi Fa Sol La Si)"
                >
                  Do Re Mi
                </button>
              </div>
            </div>
          </section>

          {/* MASTERING DE SONIDO */}
          <section
            className="pt-3 border-t space-y-2.5"
            style={{ borderColor: 'var(--ag-border-subtle)' }}
          >
            <h3
              className="text-[11px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--ag-text-muted)' }}
            >
              Mastering de Sonido
            </h3>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5 opacity-75" />
                  Volumen Máster
                </span>
                <span className="font-mono">{Math.round(masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={masterVolume}
                onChange={(e) =>
                  alphaTabBridge.setMasterVolume(Number(e.target.value))
                }
                className="daw-slider w-full"
              />
            </div>

            {availableSfs.length > 1 && (
              <div className="space-y-1">
                <span className="text-[11px] opacity-80 block">Banco de sonido activo:</span>
                <select
                  aria-label="Banco de sonido activo"
                  value={soundFont?.name ?? ''}
                  onChange={(e) => {
                    const found = availableSfs.find((s) => s.name === e.target.value);
                    if (found) void alphaTabBridge.loadSoundFontByInfo(found);
                  }}
                  className="w-full px-2 py-1.5 rounded border text-[11px] focus:outline-none"
                  style={{
                    backgroundColor: 'var(--ag-input)',
                    borderColor: 'var(--ag-border)',
                  }}
                >
                  {availableSfs.map((sf) => (
                    <option key={sf.name} value={sf.name}>
                      {sf.name}
                    </option>
                  ))}
                  {soundFont?.source === 'custom' && (
                    <option value={soundFont.name}>
                      {soundFont.name} (Personalizado)
                    </option>
                  )}
                </select>
              </div>
            )}

            {/* Quick Web Audio Mastering Chain (GP8-style!) */}
            <div
              className="rounded-md border p-2 space-y-2"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-wide opacity-80">
                  Cadena Web Audio
                </span>
                <button
                  type="button"
                  onClick={() => setFxBypass(!fxParams.bypass)}
                  className={`h-5 px-1.5 rounded text-[9px] font-semibold flex items-center gap-1 cursor-pointer ${
                    !fxParams.bypass
                      ? 'ag-accent-bg'
                      : 'border hover:bg-[var(--ag-hover)]'
                  }`}
                  style={
                    !fxParams.bypass
                      ? undefined
                      : {
                          borderColor: 'var(--ag-border)',
                          color: 'var(--ag-text-dim)',
                        }
                  }
                  title="Activar o desactivar toda la cadena de efectos"
                >
                  <Power className="w-2.5 h-2.5" />
                  <span>{fxParams.bypass ? 'OFF' : 'ON'}</span>
                </button>
              </div>

              <select
                aria-label="Preset de mastering y pedales"
                value={fxPresetId}
                onChange={(e) => applyFxPreset(e.target.value)}
                className="w-full px-2 py-1 rounded border text-[11px] focus:outline-none"
                style={{
                  backgroundColor: 'var(--ag-input)',
                  borderColor: 'var(--ag-border)',
                }}
              >
                {AUDIO_FX_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                {fxPresetId === 'custom' && (
                  <option value="custom">Personalizado</option>
                )}
              </select>

              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => updateBody({ enabled: !fxParams.body.enabled })}
                  className={`py-1 px-1.5 rounded text-[10px] font-medium border text-left truncate cursor-pointer ${
                    !fxParams.bypass && fxParams.body.enabled
                      ? 'ag-accent-bg border-transparent'
                      : 'hover:bg-[var(--ag-hover)]'
                  }`}
                  style={
                    !fxParams.bypass && fxParams.body.enabled
                      ? undefined
                      : { borderColor: 'var(--ag-border)' }
                  }
                  title="Activar/desactivar resonador de caja acústica"
                >
                  Caja Acústica
                </button>
                <button
                  type="button"
                  onClick={() => updateReverb({ enabled: !fxParams.reverb.enabled })}
                  className={`py-1 px-1.5 rounded text-[10px] font-medium border text-left truncate cursor-pointer ${
                    !fxParams.bypass && fxParams.reverb.enabled
                      ? 'ag-accent-bg border-transparent'
                      : 'hover:bg-[var(--ag-hover)]'
                  }`}
                  style={
                    !fxParams.bypass && fxParams.reverb.enabled
                      ? undefined
                      : { borderColor: 'var(--ag-border)' }
                  }
                  title="Activar/desactivar reverb de estudio"
                >
                  Reverb Sala
                </button>
                <button
                  type="button"
                  onClick={() => updateEqEnabled(!fxParams.eq.enabled)}
                  className={`py-1 px-1.5 rounded text-[10px] font-medium border text-left truncate cursor-pointer ${
                    !fxParams.bypass && fxParams.eq.enabled
                      ? 'ag-accent-bg border-transparent'
                      : 'hover:bg-[var(--ag-hover)]'
                  }`}
                  style={
                    !fxParams.bypass && fxParams.eq.enabled
                      ? undefined
                      : { borderColor: 'var(--ag-border)' }
                  }
                  title="Activar/desactivar ecualizador de 10 bandas"
                >
                  EQ 10 Bandas
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updatePercussion({ enabled: !fxParams.percussion.enabled })
                  }
                  className={`py-1 px-1.5 rounded text-[10px] font-medium border text-left truncate cursor-pointer ${
                    fxParams.percussion.enabled
                      ? 'ag-accent-bg border-transparent'
                      : 'hover:bg-[var(--ag-hover)]'
                  }`}
                  style={
                    fxParams.percussion.enabled
                      ? undefined
                      : { borderColor: 'var(--ag-border)' }
                  }
                  title="Activar/desactivar golpes percusivos de guitarra (pulgar, dedo, slap)"
                >
                  Golpes / Slap
                </button>
              </div>

              <button
                type="button"
                onClick={() => setPedalboardOpen(true)}
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border text-[11px] font-medium cursor-pointer hover:bg-[var(--ag-hover)]"
                style={{
                  backgroundColor: 'var(--ag-panel)',
                  borderColor: 'var(--ag-border)',
                }}
              >
                <Sliders className="w-3.5 h-3.5 opacity-80" />
                <span>Mostrar pedales...</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenSoundFont}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded border text-[11px] cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              <span className="flex items-center gap-1.5 truncate">
                <FileAudio className="w-3.5 h-3.5 opacity-75 shrink-0" />
                <span className="truncate">
                  {soundFont?.name ?? 'SoundFont GM'}
                </span>
              </span>
              <span className="text-[10px] opacity-75 shrink-0 ml-1">
                Archivo .sf2/.sf3
              </span>
            </button>

            <button
              type="button"
              onClick={() => openOrToggleBottomTab('audio')}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border text-[11px] font-medium cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              <AudioLines className="w-3.5 h-3.5 opacity-80" />
              <span>Pista de audio externa</span>
            </button>
          </section>

          {/* APARIENCIA Y COLOR DE RESALTE */}
          <section
            className="pt-3 border-t space-y-2"
            style={{ borderColor: 'var(--ag-border-subtle)' }}
          >
            <h3
              className="text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5"
              style={{ color: 'var(--ag-text-muted)' }}
            >
              <Palette className="w-3.5 h-3.5" />
              Apariencia
            </h3>

            <div className="flex items-center justify-between">
              <span className="text-[11px]">Ventanas (App):</span>
              <div className="flex rounded border overflow-hidden" style={{ borderColor: 'var(--ag-border)' }}>
                <button
                  type="button"
                  onClick={() => {
                    if (themeMode !== 'dark') toggleThemeMode();
                  }}
                  className={`px-2 py-0.5 text-[10px] font-medium flex items-center gap-1 cursor-pointer ${
                    themeMode === 'dark' ? 'ag-accent-bg' : ''
                  }`}
                >
                  <Moon className="w-2.5 h-2.5" />
                  <span>Oscuro</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (themeMode !== 'light') toggleThemeMode();
                  }}
                  className={`px-2 py-0.5 text-[10px] font-medium flex items-center gap-1 cursor-pointer ${
                    themeMode === 'light' ? 'ag-accent-bg' : ''
                  }`}
                >
                  <Sun className="w-2.5 h-2.5" />
                  <span>Claro</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] block">Color de resalte:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {ACCENT_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAccentHex(p.hex)}
                    className="w-5 h-5 rounded-full border-2 cursor-pointer transition-transform hover:scale-110"
                    style={{
                      backgroundColor: p.hex,
                      borderColor:
                        accentHex.toLowerCase() === p.hex.toLowerCase()
                          ? 'var(--ag-text)'
                          : 'transparent',
                    }}
                    title={p.name}
                  />
                ))}
                <input
                  type="color"
                  value={accentHex}
                  onChange={(e) => setAccentHex(e.target.value)}
                  className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                  title="Elegir color personalizado"
                />
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="p-3 space-y-4">
          {track ? (
            <>
              <section className="space-y-2">
                <h3
                  className="text-[11px] font-bold tracking-wider uppercase"
                  style={{ color: 'var(--ag-text-muted)' }}
                >
                  Pista {cursor.trackIndex + 1}
                </h3>

                <label className="block space-y-0.5">
                  <span className="text-[11px] opacity-80">Nombre:</span>
                  <input
                    type="text"
                    value={track.name}
                    onChange={(e) =>
                      updateTrackProperties(cursor.trackIndex, {
                        name: e.target.value,
                      })
                    }
                    className="w-full px-2 py-1 rounded border text-xs focus:outline-none"
                    style={{
                      backgroundColor: 'var(--ag-input)',
                      borderColor: 'var(--ag-border)',
                    }}
                  />
                </label>

                <label className="block space-y-0.5">
                  <span className="text-[11px] opacity-80">Nombre corto:</span>
                  <input
                    type="text"
                    value={track.shortName}
                    onChange={(e) =>
                      updateTrackProperties(cursor.trackIndex, {
                        shortName: e.target.value.slice(0, 10),
                      })
                    }
                    className="w-full px-2 py-1 rounded border text-xs focus:outline-none"
                    style={{
                      backgroundColor: 'var(--ag-input)',
                      borderColor: 'var(--ag-border)',
                    }}
                  />
                </label>

                {!track.isPercussion && (
                  <label className="block space-y-0.5">
                    <span className="text-[11px] opacity-80">Instrumento GM:</span>
                    <select
                      value={track.gmProgram}
                      onChange={(e) =>
                        updateTrackProperties(cursor.trackIndex, {
                          gmProgram: Number(e.target.value),
                        })
                      }
                      className="w-full px-2 py-1 rounded border text-xs focus:outline-none"
                      style={{
                        backgroundColor: 'var(--ag-input)',
                        borderColor: 'var(--ag-border)',
                      }}
                    >
                      {INSTRUMENT_PRESETS.filter((p) => !p.isPercussion).map(
                        (p) => (
                          <option key={p.id} value={p.gmProgram}>
                            {p.name}
                          </option>
                        )
                      )}
                    </select>
                  </label>
                )}
              </section>

              {/* Notación de la pista */}
              <section
                className="pt-3 border-t space-y-2"
                style={{ borderColor: 'var(--ag-border-subtle)' }}
              >
                <h3
                  className="text-[11px] font-bold tracking-wider uppercase"
                  style={{ color: 'var(--ag-text-muted)' }}
                >
                  Notación de Pista
                </h3>

                <label className="flex items-center justify-between text-[11px] cursor-pointer">
                  <span>Partitura estándar</span>
                  <input
                    type="checkbox"
                    checked={track.showStandardNotation}
                    onChange={(e) =>
                      updateTrackProperties(cursor.trackIndex, {
                        showStandardNotation: e.target.checked,
                      })
                    }
                    className="accent-[var(--ag-accent)]"
                  />
                </label>

                {!track.isPercussion && (
                  <label className="flex items-center justify-between text-[11px] cursor-pointer">
                    <span>Tablatura (TAB)</span>
                    <input
                      type="checkbox"
                      checked={track.showTablature}
                      onChange={(e) =>
                        updateTrackProperties(cursor.trackIndex, {
                          showTablature: e.target.checked,
                        })
                      }
                      className="accent-[var(--ag-accent)]"
                    />
                  </label>
                )}

                {!track.isPercussion && (
                  <label
                    className="flex items-center justify-between gap-2 text-[11px] cursor-pointer pt-1"
                    title="Prolonga automáticamente cada nota hasta que vuelva a sonar esa cuerda o termine el compás (ideal para arpegios)"
                  >
                    <div>
                      <span className="block">Dejar sonar automático</span>
                      <span className="block text-[9px] opacity-60">
                        Alarga notas en arpegios (Let Ring)
                      </span>
                    </div>
                    <input
                      id="ag-auto-let-ring"
                      name="autoLetRing"
                      type="checkbox"
                      checked={Boolean(track.autoLetRing)}
                      onChange={(e) =>
                        updateTrackProperties(cursor.trackIndex, {
                          autoLetRing: e.target.checked,
                        })
                      }
                      className="accent-[var(--ag-accent)] shrink-0"
                    />
                  </label>
                )}
              </section>

              {/* Afinación, Capo y Transposición */}
              {!track.isPercussion && (
                <section
                  className="pt-3 border-t space-y-2.5"
                  style={{ borderColor: 'var(--ag-border-subtle)' }}
                >
                  <h3
                    className="text-[11px] font-bold tracking-wider uppercase"
                    style={{ color: 'var(--ag-text-muted)' }}
                  >
                    Afinación y Cejilla
                  </h3>

                  <select
                    value={
                      matchingTunings.find(
                        (t) => t.tunings.join(',') === currentTuningKey
                      )?.id ?? ''
                    }
                    onChange={(e) => {
                      const found = matchingTunings.find(
                        (t) => t.id === e.target.value
                      );
                      if (found) {
                        updateTrackTuning(cursor.trackIndex, found.tunings);
                      }
                    }}
                    className="w-full px-2 py-1.5 rounded border text-[11px] focus:outline-none"
                    style={{
                      backgroundColor: 'var(--ag-input)',
                      borderColor: 'var(--ag-border)',
                    }}
                  >
                    <option value="" disabled>
                      Personalizada ({track.stringCount} cuerdas)
                    </option>
                    {matchingTunings.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>

                  <label className="flex items-center justify-between text-[11px]">
                    <span>Cejilla (Capo):</span>
                    <select
                      value={track.capo ?? 0}
                      onChange={(e) =>
                        updateTrackProperties(cursor.trackIndex, {
                          capo: Number(e.target.value),
                        })
                      }
                      className="w-24 px-2 py-1 rounded border text-xs font-mono"
                      style={{
                        backgroundColor: 'var(--ag-input)',
                        borderColor: 'var(--ag-border)',
                      }}
                    >
                      <option value={0}>Sin capo</option>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((f) => (
                        <option key={f} value={f}>
                          Traste {f}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span>Transposición audio:</span>
                      <span
                        className={`font-mono ${transpose !== 0 ? 'ag-accent-text font-semibold' : 'opacity-75'}`}
                      >
                        {transpose > 0 ? `+${transpose}` : transpose} st
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      value={transpose}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setTranspose(val);
                        alphaTabBridge.setTrackTransposition(
                          cursor.trackIndex,
                          val
                        );
                      }}
                      className="daw-slider w-full"
                    />
                  </div>
                </section>
              )}
            </>
          ) : (
            <p style={{ color: 'var(--ag-text-muted)' }}>
              Carga o crea una partitura para inspeccionar sus pistas.
            </p>
          )}
        </div>
      )}
    </aside>
  );
}

