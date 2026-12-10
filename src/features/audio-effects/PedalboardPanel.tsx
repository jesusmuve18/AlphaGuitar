import { useEffect, useRef } from 'react';
import {
  Activity,
  Drum,
  Flame,
  Gauge,
  Power,
  RotateCcw,
  Sliders,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import { audioEffectsEngine } from '../../core/audio/audioEffectsEngine';
import {
  AUDIO_FX_PRESETS,
  EQ_FREQUENCIES,
  useAudioEffectsStore,
  type AcousticBodyMode,
  type DriveMode,
  type ReverbRoom,
} from '../../store/useAudioEffectsStore';

function formatFreq(hz: number): string {
  return hz >= 1000 ? `${hz / 1000}k` : `${hz}`;
}

function PedalHeader({
  title,
  subtitle,
  icon,
  enabled,
  onToggle,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className="flex items-center justify-between px-3 py-2 border-b"
      style={{ borderColor: 'var(--ag-border-subtle)' }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span style={{ color: enabled ? 'var(--ag-accent)' : 'var(--ag-text-dim)' }}>
          {icon}
        </span>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold leading-tight truncate">{title}</div>
          <div
            className="text-[10px] leading-tight truncate"
            style={{ color: 'var(--ag-text-dim)' }}
          >
            {subtitle}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`h-6 px-2 rounded text-[10px] font-semibold flex items-center gap-1 transition cursor-pointer ${
          enabled ? 'ag-accent-bg' : 'border hover:bg-[var(--ag-hover)]'
        }`}
        style={
          enabled
            ? undefined
            : {
                borderColor: 'var(--ag-border)',
                color: 'var(--ag-text-dim)',
              }
        }
        title={enabled ? 'Desactivar módulo' : 'Activar módulo'}
      >
        <Power className="w-3 h-3" />
        <span>{enabled ? 'ON' : 'OFF'}</span>
      </button>
    </div>
  );
}

function SliderRow({
  label,
  valueText,
  min,
  max,
  step,
  value,
  disabled,
  onChange,
}: {
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[10px]">
        <span style={{ color: 'var(--ag-text-muted)' }}>{label}</span>
        <span className="font-mono" style={{ color: 'var(--ag-text-dim)' }}>
          {valueText}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 cursor-pointer disabled:opacity-40"
      />
    </div>
  );
}

function LiveSpectrumMeter() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const data = new Uint8Array(64);

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          const analyser = audioEffectsEngine.getAnalyser();
          if (analyser) {
            analyser.getByteFrequencyData(data);
          } else {
            data.fill(0);
          }

          const bars = 24;
          const gap = 2;
          const barW = (w - gap * (bars - 1)) / bars;
          const accent =
            getComputedStyle(document.documentElement)
              .getPropertyValue('--ag-accent')
              .trim() || '#c084fc';

          for (let i = 0; i < bars; i++) {
            const bin = Math.min(data.length - 1, Math.floor(i * 1.6));
            const norm = data[bin] / 255;
            const barH = Math.max(2, norm * (h - 2));
            ctx.fillStyle = norm > 0.04 ? accent : 'rgba(148, 163, 184, 0.25)';
            ctx.fillRect(i * (barW + gap), h - barH, barW, barH);
          }
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={120}
      height={24}
      className="rounded border px-1 py-0.5"
      style={{
        backgroundColor: 'var(--ag-surface)',
        borderColor: 'var(--ag-border)',
      }}
      title="Analizador de espectro en tiempo real"
    />
  );
}

export function PedalboardPanel() {
  const isOpen = useAudioEffectsStore((s) => s.isPedalboardOpen);
  const setOpen = useAudioEffectsStore((s) => s.setPedalboardOpen);
  const activePresetId = useAudioEffectsStore((s) => s.activePresetId);
  const params = useAudioEffectsStore((s) => s.params);

  const applyPreset = useAudioEffectsStore((s) => s.applyPreset);
  const setBypass = useAudioEffectsStore((s) => s.setBypass);
  const updateBody = useAudioEffectsStore((s) => s.updateBody);
  const updateDrive = useAudioEffectsStore((s) => s.updateDrive);
  const updateEqEnabled = useAudioEffectsStore((s) => s.updateEqEnabled);
  const setEqBand = useAudioEffectsStore((s) => s.setEqBand);
  const resetEq = useAudioEffectsStore((s) => s.resetEq);
  const updateChorus = useAudioEffectsStore((s) => s.updateChorus);
  const updateDelay = useAudioEffectsStore((s) => s.updateDelay);
  const updateReverb = useAudioEffectsStore((s) => s.updateReverb);
  const updateCompressor = useAudioEffectsStore((s) => s.updateCompressor);
  const updatePercussion = useAudioEffectsStore((s) => s.updatePercussion);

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

  if (!isOpen) return null;

  const bypassed = params.bypass;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.58)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--ag-panel)',
          borderColor: 'var(--ag-border)',
          color: 'var(--ag-text)',
        }}
      >
        {/* Top Bar */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b shrink-0"
          style={{
            backgroundColor: 'var(--ag-header)',
            borderColor: 'var(--ag-border)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4" style={{ color: 'var(--ag-text-muted)' }} />
            <div>
              <h2 className="text-[13px] font-semibold leading-tight">
                Pedales, Caja Acústica y Mastering (Web Audio API)
              </h2>
              <p className="text-[10px]" style={{ color: 'var(--ag-text-dim)' }}>
                Procesamiento estéreo en tiempo real sobre AlphaSynth + sintetizador de percusión acústica
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LiveSpectrumMeter />

            <select
              aria-label="Preset de pedales y mastering"
              value={activePresetId}
              onChange={(e) => applyPreset(e.target.value)}
              className="h-7 px-2 rounded border text-[11px] font-medium outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
                color: 'var(--ag-text)',
              }}
            >
              {AUDIO_FX_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  Preset: {preset.name}
                </option>
              ))}
              {activePresetId === 'custom' && (
                <option value="custom">Preset: Personalizado</option>
              )}
            </select>

            <button
              type="button"
              onClick={() => setBypass(!bypassed)}
              className={`h-7 px-2.5 rounded text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                !bypassed ? 'ag-accent-bg' : 'border hover:bg-[var(--ag-hover)]'
              }`}
              style={
                !bypassed
                  ? undefined
                  : {
                      borderColor: 'var(--ag-border)',
                      color: 'var(--ag-text-dim)',
                    }
              }
              title="Activar o puentear (Bypass) toda la cadena de efectos"
            >
              <Power className="w-3.5 h-3.5" />
              <span>{bypassed ? 'Bypass' : 'Cadena Activa'}</span>
            </button>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-7 h-7 rounded flex items-center justify-center hover:bg-[var(--ag-hover)] cursor-pointer"
              style={{ color: 'var(--ag-text-muted)' }}
              title="Cerrar (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Pedalboard Grid */}
        <div
          className={`flex-1 overflow-y-auto p-4 space-y-3 transition-opacity ${
            bypassed ? 'opacity-55' : ''
          }`}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* 1. Acoustic Body Resonator */}
            <div
              className="rounded-lg border overflow-hidden flex flex-col"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              <PedalHeader
                title="Caja Acústica / Resonador"
                subtitle="Madera, aire de boca y ataque de uña"
                icon={<Sparkles className="w-3.5 h-3.5" />}
                enabled={params.body.enabled}
                onToggle={() => updateBody({ enabled: !params.body.enabled })}
              />
              <div className="p-3 space-y-2.5 text-[11px]">
                <select
                  aria-label="Tipo de caja acústica"
                  value={params.body.mode}
                  onChange={(e) =>
                    updateBody({ mode: e.target.value as AcousticBodyMode })
                  }
                  className="w-full h-7 px-2 rounded border text-[11px] outline-none"
                  style={{
                    backgroundColor: 'var(--ag-panel)',
                    borderColor: 'var(--ag-border)',
                    color: 'var(--ag-text)',
                  }}
                >
                  <option value="nylon-concert">Nylon Concierto (Clásica)</option>
                  <option value="flamenco">Flamenca (Ciprés brillante)</option>
                  <option value="steel-dreadnought">Acústica Dreadnought</option>
                  <option value="warm-studio">Estudio Cálida</option>
                </select>
                <SliderRow
                  label="Resonancia de caja"
                  valueText={`${Math.round(params.body.resonance * 100)}%`}
                  min={0}
                  max={1}
                  step={0.05}
                  value={params.body.resonance}
                  disabled={!params.body.enabled}
                  onChange={(v) => updateBody({ resonance: v })}
                />
                <SliderRow
                  label="Presencia / ataque dedos"
                  valueText={`${Math.round(params.body.presence * 100)}%`}
                  min={0}
                  max={1}
                  step={0.05}
                  value={params.body.presence}
                  disabled={!params.body.enabled}
                  onChange={(v) => updateBody({ presence: v })}
                />
              </div>
            </div>

            {/* 2. Acoustic Guitar Percussion Synth */}
            <div
              className="rounded-lg border overflow-hidden flex flex-col"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              <PedalHeader
                title="Percusión de Guitarra"
                subtitle="Golpe de pulgar, dedo, dead slap X"
                icon={<Drum className="w-3.5 h-3.5" />}
                enabled={params.percussion.enabled}
                onToggle={() =>
                  updatePercussion({ enabled: !params.percussion.enabled })
                }
              />
              <div className="p-3 space-y-2.5 text-[11px]">
                <SliderRow
                  label="Nivel de golpes"
                  valueText={`${Math.round(params.percussion.volume * 100)}%`}
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={params.percussion.volume}
                  disabled={!params.percussion.enabled}
                  onChange={(v) => updatePercussion({ volume: v })}
                />
                <SliderRow
                  label="Madera (Palo Santo ↔ Ciprés)"
                  valueText={`${Math.round(params.percussion.woodTone * 100)}%`}
                  min={0}
                  max={1}
                  step={0.05}
                  value={params.percussion.woodTone}
                  disabled={!params.percussion.enabled}
                  onChange={(v) => updatePercussion({ woodTone: v })}
                />
                <label className="flex items-center gap-2 text-[10px] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={params.percussion.enhanceDeadNotes}
                    disabled={!params.percussion.enabled}
                    onChange={(e) =>
                      updatePercussion({ enhanceDeadNotes: e.target.checked })
                    }
                  />
                  <span style={{ color: 'var(--ag-text-muted)' }}>
                    Realzar chasquido en notas muertas (x)
                  </span>
                </label>

                <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    disabled={!params.percussion.enabled}
                    onClick={() =>
                      audioEffectsEngine.triggerPercussiveHit('golpe-thumb', 0.95)
                    }
                    className="h-6 rounded border text-[10px] font-medium hover:bg-[var(--ag-hover)] cursor-pointer disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--ag-panel)',
                      borderColor: 'var(--ag-border)',
                    }}
                    title="Escuchar golpe de pulgar en la caja"
                  >
                    ▶ Pulgar
                  </button>
                  <button
                    type="button"
                    disabled={!params.percussion.enabled}
                    onClick={() =>
                      audioEffectsEngine.triggerPercussiveHit('golpe-finger', 0.95)
                    }
                    className="h-6 rounded border text-[10px] font-medium hover:bg-[var(--ag-hover)] cursor-pointer disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--ag-panel)',
                      borderColor: 'var(--ag-border)',
                    }}
                    title="Escuchar golpe flamenco con dedo/uña"
                  >
                    ▶ Dedo
                  </button>
                  <button
                    type="button"
                    disabled={!params.percussion.enabled}
                    onClick={() =>
                      audioEffectsEngine.triggerPercussiveHit('dead-slap', 0.95)
                    }
                    className="h-6 rounded border text-[10px] font-medium hover:bg-[var(--ag-hover)] cursor-pointer disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--ag-panel)',
                      borderColor: 'var(--ag-border)',
                    }}
                    title="Escuchar slap muerto (X) sobre cuerdas"
                  >
                    ▶ Slap X
                  </button>
                </div>
              </div>
            </div>

            {/* 3. Convolution Studio Reverb */}
            <div
              className="rounded-lg border overflow-hidden flex flex-col"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              <PedalHeader
                title="Reverb de Estudio"
                subtitle="Convolución estéreo por sala"
                icon={<Waves className="w-3.5 h-3.5" />}
                enabled={params.reverb.enabled}
                onToggle={() => updateReverb({ enabled: !params.reverb.enabled })}
              />
              <div className="p-3 space-y-2.5 text-[11px]">
                <select
                  aria-label="Sala de reverb"
                  value={params.reverb.room}
                  onChange={(e) =>
                    updateReverb({ room: e.target.value as ReverbRoom })
                  }
                  className="w-full h-7 px-2 rounded border text-[11px] outline-none"
                  style={{
                    backgroundColor: 'var(--ag-panel)',
                    borderColor: 'var(--ag-border)',
                    color: 'var(--ag-text)',
                  }}
                >
                  <option value="wood-studio">Estudio de Madera</option>
                  <option value="intimate-room">Sala Íntima / Tablao</option>
                  <option value="concert-hall">Auditorio de Concierto</option>
                  <option value="plate">Plate Vintage</option>
                  <option value="cathedral">Catedral / Hall Largo</option>
                </select>
                <SliderRow
                  label="Cola (Decay)"
                  valueText={`${params.reverb.decay.toFixed(1)} s`}
                  min={0.4}
                  max={4.5}
                  step={0.1}
                  value={params.reverb.decay}
                  disabled={!params.reverb.enabled}
                  onChange={(v) => updateReverb({ decay: v })}
                />
                <SliderRow
                  label="Mezcla (Wet)"
                  valueText={`${Math.round(params.reverb.mix * 100)}%`}
                  min={0}
                  max={0.65}
                  step={0.02}
                  value={params.reverb.mix}
                  disabled={!params.reverb.enabled}
                  onChange={(v) => updateReverb({ mix: v })}
                />
              </div>
            </div>

            {/* 4. Overdrive / Amp Sim */}
            <div
              className="rounded-lg border overflow-hidden flex flex-col"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              <PedalHeader
                title="Overdrive / Amplificador"
                subtitle="Saturación valvular + pantalla"
                icon={<Flame className="w-3.5 h-3.5" />}
                enabled={params.drive.enabled}
                onToggle={() => updateDrive({ enabled: !params.drive.enabled })}
              />
              <div className="p-3 space-y-2 text-[11px]">
                <select
                  aria-label="Modo de overdrive"
                  value={params.drive.mode}
                  onChange={(e) =>
                    updateDrive({ mode: e.target.value as DriveMode })
                  }
                  className="w-full h-7 px-2 rounded border text-[11px] outline-none"
                  style={{
                    backgroundColor: 'var(--ag-panel)',
                    borderColor: 'var(--ag-border)',
                    color: 'var(--ag-text)',
                  }}
                >
                  <option value="tube-od">Blues Tube Overdrive</option>
                  <option value="crunch">Classic Rock Crunch</option>
                  <option value="high-gain">Modern High-Gain</option>
                </select>
                <SliderRow
                  label="Ganancia (Drive)"
                  valueText={`${Math.round(params.drive.gain * 100)}%`}
                  min={0}
                  max={1}
                  step={0.02}
                  value={params.drive.gain}
                  disabled={!params.drive.enabled}
                  onChange={(v) => updateDrive({ gain: v })}
                />
                <SliderRow
                  label="Tono / Filtro Pantalla"
                  valueText={`${Math.round(params.drive.tone * 100)}%`}
                  min={0}
                  max={1}
                  step={0.02}
                  value={params.drive.tone}
                  disabled={!params.drive.enabled}
                  onChange={(v) => updateDrive({ tone: v })}
                />
                <SliderRow
                  label="Nivel salida"
                  valueText={`${Math.round(params.drive.level * 100)}%`}
                  min={0}
                  max={1}
                  step={0.02}
                  value={params.drive.level}
                  disabled={!params.drive.enabled}
                  onChange={(v) => updateDrive({ level: v })}
                />
              </div>
            </div>

            {/* 5. Stereo Chorus */}
            <div
              className="rounded-lg border overflow-hidden flex flex-col"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              <PedalHeader
                title="Stereo Chorus"
                subtitle="Modulación doble L/R"
                icon={<Activity className="w-3.5 h-3.5" />}
                enabled={params.chorus.enabled}
                onToggle={() => updateChorus({ enabled: !params.chorus.enabled })}
              />
              <div className="p-3 space-y-2.5 text-[11px]">
                <SliderRow
                  label="Velocidad (Rate)"
                  valueText={`${params.chorus.rate.toFixed(1)} Hz`}
                  min={0.1}
                  max={4.5}
                  step={0.1}
                  value={params.chorus.rate}
                  disabled={!params.chorus.enabled}
                  onChange={(v) => updateChorus({ rate: v })}
                />
                <SliderRow
                  label="Profundidad (Depth)"
                  valueText={`${Math.round(params.chorus.depth * 100)}%`}
                  min={0}
                  max={1}
                  step={0.05}
                  value={params.chorus.depth}
                  disabled={!params.chorus.enabled}
                  onChange={(v) => updateChorus({ depth: v })}
                />
                <SliderRow
                  label="Mezcla (Mix)"
                  valueText={`${Math.round(params.chorus.mix * 100)}%`}
                  min={0}
                  max={0.8}
                  step={0.02}
                  value={params.chorus.mix}
                  disabled={!params.chorus.enabled}
                  onChange={(v) => updateChorus({ mix: v })}
                />
              </div>
            </div>

            {/* 6. Stereo Delay + Mastering Compressor combined cleanly */}
            <div
              className="rounded-lg border overflow-hidden flex flex-col"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              <PedalHeader
                title="Stereo Delay"
                subtitle="Ping-pong con filtro de tono"
                icon={<Gauge className="w-3.5 h-3.5" />}
                enabled={params.delay.enabled}
                onToggle={() => updateDelay({ enabled: !params.delay.enabled })}
              />
              <div className="p-3 space-y-2 text-[11px]">
                <SliderRow
                  label="Tiempo"
                  valueText={`${Math.round(params.delay.timeMs)} ms`}
                  min={60}
                  max={800}
                  step={10}
                  value={params.delay.timeMs}
                  disabled={!params.delay.enabled}
                  onChange={(v) => updateDelay({ timeMs: v })}
                />
                <SliderRow
                  label="Repeticiones (Feedback)"
                  valueText={`${Math.round(params.delay.feedback * 100)}%`}
                  min={0}
                  max={0.7}
                  step={0.02}
                  value={params.delay.feedback}
                  disabled={!params.delay.enabled}
                  onChange={(v) => updateDelay({ feedback: v })}
                />
                <SliderRow
                  label="Tono / Mezcla"
                  valueText={`${Math.round(params.delay.mix * 100)}%`}
                  min={0}
                  max={0.6}
                  step={0.02}
                  value={params.delay.mix}
                  disabled={!params.delay.enabled}
                  onChange={(v) => updateDelay({ mix: v })}
                />
              </div>
            </div>
          </div>

          {/* Bottom Row: 10-Band EQ + Mastering Compressor */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {/* 10-Band Graphic EQ */}
            <div
              className="lg:col-span-2 rounded-lg border overflow-hidden"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              <div
                className="flex items-center justify-between px-3 py-2 border-b"
                style={{ borderColor: 'var(--ag-border-subtle)' }}
              >
                <div className="flex items-center gap-2">
                  <Sliders
                    className="w-3.5 h-3.5"
                    style={{
                      color: params.eq.enabled
                        ? 'var(--ag-accent)'
                        : 'var(--ag-text-dim)',
                    }}
                  />
                  <span className="text-[11px] font-semibold">
                    Ecualizador Gráfico 10 Bandas
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={resetEq}
                    className="h-6 px-2 rounded border text-[10px] flex items-center gap-1 hover:bg-[var(--ag-hover)] cursor-pointer"
                    style={{
                      borderColor: 'var(--ag-border)',
                      color: 'var(--ag-text-muted)',
                    }}
                    title="Restablecer todas las bandas a 0 dB"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Plano</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateEqEnabled(!params.eq.enabled)}
                    className={`h-6 px-2 rounded text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                      params.eq.enabled
                        ? 'ag-accent-bg'
                        : 'border hover:bg-[var(--ag-hover)]'
                    }`}
                    style={
                      params.eq.enabled
                        ? undefined
                        : {
                            borderColor: 'var(--ag-border)',
                            color: 'var(--ag-text-dim)',
                          }
                    }
                  >
                    <Power className="w-3 h-3" />
                    <span>{params.eq.enabled ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              </div>

              <div className="p-3 grid grid-cols-10 gap-1.5 items-end">
                {EQ_FREQUENCIES.map((freq, idx) => {
                  const val = params.eq.bands[idx] ?? 0;
                  return (
                    <div
                      key={freq}
                      className="flex flex-col items-center gap-1"
                    >
                      <span
                        className="text-[9px] font-mono"
                        style={{ color: 'var(--ag-text-dim)' }}
                      >
                        {val > 0 ? `+${val.toFixed(0)}` : val.toFixed(0)}
                      </span>
                      <div className="h-24 flex items-center justify-center">
                        <input
                          type="range"
                          aria-label={`EQ ${freq} Hz`}
                          min={-12}
                          max={12}
                          step={0.5}
                          value={val}
                          disabled={!params.eq.enabled}
                          onChange={(e) => setEqBand(idx, Number(e.target.value))}
                          className="w-20 h-1.5 -rotate-90 cursor-pointer disabled:opacity-40"
                        />
                      </div>
                      <span
                        className="text-[9px] font-mono font-medium"
                        style={{ color: 'var(--ag-text-muted)' }}
                      >
                        {formatFreq(freq)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Mastering Compressor */}
            <div
              className="rounded-lg border overflow-hidden flex flex-col"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              <PedalHeader
                title="Compresor Mastering"
                subtitle="Control dinámico y cuerpo final"
                icon={<Gauge className="w-3.5 h-3.5" />}
                enabled={params.compressor.enabled}
                onToggle={() =>
                  updateCompressor({ enabled: !params.compressor.enabled })
                }
              />
              <div className="p-3 space-y-2.5 text-[11px]">
                <SliderRow
                  label="Umbral (Threshold)"
                  valueText={`${params.compressor.threshold} dB`}
                  min={-40}
                  max={0}
                  step={1}
                  value={params.compressor.threshold}
                  disabled={!params.compressor.enabled}
                  onChange={(v) => updateCompressor({ threshold: v })}
                />
                <SliderRow
                  label="Ratio"
                  valueText={`${params.compressor.ratio.toFixed(1)}:1`}
                  min={1}
                  max={12}
                  step={0.5}
                  value={params.compressor.ratio}
                  disabled={!params.compressor.enabled}
                  onChange={(v) => updateCompressor({ ratio: v })}
                />
                <SliderRow
                  label="Ganancia (Makeup)"
                  valueText={`+${params.compressor.makeupGain.toFixed(1)} dB`}
                  min={0}
                  max={10}
                  step={0.5}
                  value={params.compressor.makeupGain}
                  disabled={!params.compressor.enabled}
                  onChange={(v) => updateCompressor({ makeupGain: v })}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

