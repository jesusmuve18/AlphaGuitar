import { create } from 'zustand';

export type AcousticBodyMode =
  | 'nylon-concert'
  | 'flamenco'
  | 'steel-dreadnought'
  | 'warm-studio';

export type DriveMode = 'tube-od' | 'crunch' | 'high-gain';

export type ReverbRoom =
  | 'wood-studio'
  | 'intimate-room'
  | 'concert-hall'
  | 'plate'
  | 'cathedral';

export const EQ_FREQUENCIES = [
  31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000,
] as const;

export interface AudioEffectsParams {
  bypass: boolean;
  body: {
    enabled: boolean;
    mode: AcousticBodyMode;
    resonance: number; // 0..1
    presence: number; // 0..1
  };
  drive: {
    enabled: boolean;
    mode: DriveMode;
    gain: number; // 0..1
    tone: number; // 0..1
    level: number; // 0..1
  };
  eq: {
    enabled: boolean;
    bands: number[]; // 10 bands, -12..+12 dB
  };
  chorus: {
    enabled: boolean;
    rate: number; // 0.1..5 Hz
    depth: number; // 0..1
    mix: number; // 0..0.8
  };
  delay: {
    enabled: boolean;
    timeMs: number; // 40..800 ms
    feedback: number; // 0..0.75
    tone: number; // 0..1
    mix: number; // 0..0.65
  };
  reverb: {
    enabled: boolean;
    room: ReverbRoom;
    decay: number; // 0.4..4.5 s
    mix: number; // 0..0.65
  };
  compressor: {
    enabled: boolean;
    threshold: number; // -40..0 dB
    ratio: number; // 1..12
    makeupGain: number; // 0..12 dB
  };
  percussion: {
    enabled: boolean;
    volume: number; // 0..1.5
    woodTone: number; // 0..1 (0 = warm rosewood, 1 = crisp flamenco cypress)
    enhanceDeadNotes: boolean;
  };
}

export interface AudioFxPreset {
  id: string;
  name: string;
  description: string;
  params: AudioEffectsParams;
}

export const AUDIO_FX_PRESETS: AudioFxPreset[] = [
  {
    id: 'nylon-concert',
    name: 'Nylon Concierto (Estudio)',
    description:
      'Resonancia de caja española, calidez en medios-graves, sala de madera y golpes percusivos naturales.',
    params: {
      bypass: false,
      body: {
        enabled: true,
        mode: 'nylon-concert',
        resonance: 0.55,
        presence: 0.45,
      },
      drive: {
        enabled: false,
        mode: 'tube-od',
        gain: 0.25,
        tone: 0.55,
        level: 0.8,
      },
      eq: {
        enabled: true,
        bands: [0, 1.5, 2, 1, -0.5, 0, 1.5, 2, 1.5, 0.5],
      },
      chorus: { enabled: false, rate: 0.7, depth: 0.35, mix: 0.2 },
      delay: { enabled: false, timeMs: 320, feedback: 0.25, tone: 0.5, mix: 0.15 },
      reverb: {
        enabled: true,
        room: 'wood-studio',
        decay: 1.55,
        mix: 0.24,
      },
      compressor: {
        enabled: true,
        threshold: -18,
        ratio: 2.5,
        makeupGain: 2.5,
      },
      percussion: {
        enabled: true,
        volume: 0.95,
        woodTone: 0.45,
        enhanceDeadNotes: true,
      },
    },
  },
  {
    id: 'flamenco-percussive',
    name: 'Flamenca / Percusiva',
    description:
      'Ataque rápido de ciprés, presencia en rasgueos y realce de golpe de pulgar y dedo en la tapa.',
    params: {
      bypass: false,
      body: {
        enabled: true,
        mode: 'flamenco',
        resonance: 0.65,
        presence: 0.72,
      },
      drive: {
        enabled: false,
        mode: 'tube-od',
        gain: 0.2,
        tone: 0.6,
        level: 0.8,
      },
      eq: {
        enabled: true,
        bands: [-1, 1, 2.5, 0, -1, 1.5, 3, 3.5, 2, 1],
      },
      chorus: { enabled: false, rate: 0.6, depth: 0.3, mix: 0.15 },
      delay: { enabled: false, timeMs: 240, feedback: 0.2, tone: 0.6, mix: 0.12 },
      reverb: {
        enabled: true,
        room: 'intimate-room',
        decay: 1.05,
        mix: 0.18,
      },
      compressor: {
        enabled: true,
        threshold: -16,
        ratio: 3.2,
        makeupGain: 3.5,
      },
      percussion: {
        enabled: true,
        volume: 1.2,
        woodTone: 0.72,
        enhanceDeadNotes: true,
      },
    },
  },
  {
    id: 'concert-hall-acoustic',
    name: 'Auditorio Clásico',
    description: 'Reverb amplia de auditorio de concierto con aire sedoso.',
    params: {
      bypass: false,
      body: {
        enabled: true,
        mode: 'warm-studio',
        resonance: 0.5,
        presence: 0.4,
      },
      drive: { enabled: false, mode: 'tube-od', gain: 0.2, tone: 0.5, level: 0.8 },
      eq: { enabled: true, bands: [0, 1, 1.5, 0.5, 0, 0.5, 1, 1.5, 2, 1.5] },
      chorus: { enabled: false, rate: 0.5, depth: 0.3, mix: 0.15 },
      delay: { enabled: false, timeMs: 360, feedback: 0.22, tone: 0.45, mix: 0.12 },
      reverb: {
        enabled: true,
        room: 'concert-hall',
        decay: 2.6,
        mix: 0.34,
      },
      compressor: { enabled: true, threshold: -20, ratio: 2.2, makeupGain: 2 },
      percussion: { enabled: true, volume: 0.85, woodTone: 0.4, enhanceDeadNotes: true },
    },
  },
  {
    id: 'blues-tube',
    name: 'Blues Tube Crunch',
    description: 'Saturación cálida de válvulas + plate reverb para eléctrica.',
    params: {
      bypass: false,
      body: { enabled: false, mode: 'warm-studio', resonance: 0.3, presence: 0.5 },
      drive: { enabled: true, mode: 'tube-od', gain: 0.48, tone: 0.6, level: 0.82 },
      eq: { enabled: true, bands: [-1, 1, 2, 1.5, 1, 2, 1.5, 0.5, -1, -2] },
      chorus: { enabled: false, rate: 0.9, depth: 0.35, mix: 0.2 },
      delay: { enabled: true, timeMs: 340, feedback: 0.26, tone: 0.45, mix: 0.16 },
      reverb: { enabled: true, room: 'plate', decay: 1.5, mix: 0.22 },
      compressor: { enabled: true, threshold: -18, ratio: 3.5, makeupGain: 2 },
      percussion: { enabled: true, volume: 0.8, woodTone: 0.5, enhanceDeadNotes: false },
    },
  },
  {
    id: 'rock-lead',
    name: 'Rock / Metal Lead',
    description: 'High-gain con simulador de pantalla, realce de medios y delay estéreo.',
    params: {
      bypass: false,
      body: { enabled: false, mode: 'warm-studio', resonance: 0.2, presence: 0.5 },
      drive: { enabled: true, mode: 'high-gain', gain: 0.78, tone: 0.65, level: 0.72 },
      eq: { enabled: true, bands: [1, 2.5, 1, -2, -1, 2, 3, 2, 0.5, -2] },
      chorus: { enabled: false, rate: 1.1, depth: 0.3, mix: 0.18 },
      delay: { enabled: true, timeMs: 380, feedback: 0.32, tone: 0.48, mix: 0.2 },
      reverb: { enabled: true, room: 'wood-studio', decay: 1.3, mix: 0.16 },
      compressor: { enabled: true, threshold: -16, ratio: 4, makeupGain: 1.5 },
      percussion: { enabled: true, volume: 0.7, woodTone: 0.5, enhanceDeadNotes: false },
    },
  },
  {
    id: 'ambient-chorus',
    name: 'Ambient Chorus & Delay',
    description: 'Limpio cristalino con chorus estéreo, delay largo y hall profundo.',
    params: {
      bypass: false,
      body: { enabled: true, mode: 'steel-dreadnought', resonance: 0.4, presence: 0.6 },
      drive: { enabled: false, mode: 'tube-od', gain: 0.15, tone: 0.6, level: 0.8 },
      eq: { enabled: true, bands: [0, 0.5, 0, -1, 0, 1, 2, 2.5, 3, 2] },
      chorus: { enabled: true, rate: 0.75, depth: 0.58, mix: 0.38 },
      delay: { enabled: true, timeMs: 420, feedback: 0.42, tone: 0.52, mix: 0.28 },
      reverb: { enabled: true, room: 'cathedral', decay: 3.4, mix: 0.36 },
      compressor: { enabled: true, threshold: -20, ratio: 2.5, makeupGain: 2 },
      percussion: { enabled: true, volume: 0.85, woodTone: 0.5, enhanceDeadNotes: true },
    },
  },
  {
    id: 'studio-clean',
    name: 'Directo (Sin Efectos)',
    description: 'Señal directa del SoundFont sin procesamiento adicional.',
    params: {
      bypass: true,
      body: { enabled: false, mode: 'nylon-concert', resonance: 0.4, presence: 0.4 },
      drive: { enabled: false, mode: 'tube-od', gain: 0.25, tone: 0.5, level: 0.8 },
      eq: { enabled: false, bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      chorus: { enabled: false, rate: 0.7, depth: 0.35, mix: 0.2 },
      delay: { enabled: false, timeMs: 320, feedback: 0.25, tone: 0.5, mix: 0.15 },
      reverb: { enabled: false, room: 'wood-studio', decay: 1.5, mix: 0.2 },
      compressor: { enabled: false, threshold: -18, ratio: 2.5, makeupGain: 0 },
      percussion: { enabled: true, volume: 0.9, woodTone: 0.5, enhanceDeadNotes: true },
    },
  },
];

const STORAGE_KEY = 'alphaguitar-audio-fx-v1';

function cloneParams(params: AudioEffectsParams): AudioEffectsParams {
  return {
    bypass: params.bypass,
    body: { ...params.body },
    drive: { ...params.drive },
    eq: { enabled: params.eq.enabled, bands: [...params.eq.bands] },
    chorus: { ...params.chorus },
    delay: { ...params.delay },
    reverb: { ...params.reverb },
    compressor: { ...params.compressor },
    percussion: { ...params.percussion },
  };
}

function loadInitialState(): { activePresetId: string; params: AudioEffectsParams } {
  const fallback = {
    activePresetId: AUDIO_FX_PRESETS[0].id,
    params: cloneParams(AUDIO_FX_PRESETS[0].params),
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<{
      activePresetId: string;
      params: Partial<AudioEffectsParams>;
    }>;
    if (!parsed.params) return fallback;
    const base = cloneParams(AUDIO_FX_PRESETS[0].params);
    const merged: AudioEffectsParams = {
      bypass: parsed.params.bypass ?? base.bypass,
      body: { ...base.body, ...parsed.params.body },
      drive: { ...base.drive, ...parsed.params.drive },
      eq: {
        enabled: parsed.params.eq?.enabled ?? base.eq.enabled,
        bands:
          Array.isArray(parsed.params.eq?.bands) &&
          parsed.params.eq.bands.length === 10
            ? parsed.params.eq.bands
            : base.eq.bands,
      },
      chorus: { ...base.chorus, ...parsed.params.chorus },
      delay: { ...base.delay, ...parsed.params.delay },
      reverb: { ...base.reverb, ...parsed.params.reverb },
      compressor: { ...base.compressor, ...parsed.params.compressor },
      percussion: { ...base.percussion, ...parsed.params.percussion },
    };
    return {
      activePresetId: parsed.activePresetId ?? 'custom',
      params: merged,
    };
  } catch {
    return fallback;
  }
}

function persistState(activePresetId: string, params: AudioEffectsParams) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ activePresetId, params }));
  } catch {
    // Ignore quota errors
  }
}

interface AudioEffectsState {
  activePresetId: string;
  params: AudioEffectsParams;
  isPedalboardOpen: boolean;

  setPedalboardOpen: (open: boolean) => void;
  togglePedalboard: () => void;
  applyPreset: (presetId: string) => void;
  setBypass: (bypass: boolean) => void;
  updateBody: (patch: Partial<AudioEffectsParams['body']>) => void;
  updateDrive: (patch: Partial<AudioEffectsParams['drive']>) => void;
  updateEqEnabled: (enabled: boolean) => void;
  setEqBand: (index: number, db: number) => void;
  resetEq: () => void;
  updateChorus: (patch: Partial<AudioEffectsParams['chorus']>) => void;
  updateDelay: (patch: Partial<AudioEffectsParams['delay']>) => void;
  updateReverb: (patch: Partial<AudioEffectsParams['reverb']>) => void;
  updateCompressor: (patch: Partial<AudioEffectsParams['compressor']>) => void;
  updatePercussion: (patch: Partial<AudioEffectsParams['percussion']>) => void;
}

const initial = loadInitialState();

export const useAudioEffectsStore = create<AudioEffectsState>((set, get) => ({
  activePresetId: initial.activePresetId,
  params: initial.params,
  isPedalboardOpen: false,

  setPedalboardOpen: (open) => set({ isPedalboardOpen: open }),
  togglePedalboard: () => set((s) => ({ isPedalboardOpen: !s.isPedalboardOpen })),

  applyPreset: (presetId) => {
    const preset = AUDIO_FX_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const params = cloneParams(preset.params);
    persistState(preset.id, params);
    set({ activePresetId: preset.id, params });
  },

  setBypass: (bypass) => {
    const next = { ...get().params, bypass };
    persistState(get().activePresetId, next);
    set({ params: next });
  },

  updateBody: (patch) => {
    const next = { ...get().params, body: { ...get().params.body, ...patch } };
    persistState('custom', next);
    set({ activePresetId: 'custom', params: next });
  },

  updateDrive: (patch) => {
    const next = { ...get().params, drive: { ...get().params.drive, ...patch } };
    persistState('custom', next);
    set({ activePresetId: 'custom', params: next });
  },

  updateEqEnabled: (enabled) => {
    const next = { ...get().params, eq: { ...get().params.eq, enabled } };
    persistState('custom', next);
    set({ activePresetId: 'custom', params: next });
  },

  setEqBand: (index, db) => {
    const bands = [...get().params.eq.bands];
    if (index < 0 || index >= bands.length) return;
    bands[index] = Math.max(-12, Math.min(12, db));
    const next = { ...get().params, eq: { ...get().params.eq, bands } };
    persistState('custom', next);
    set({ activePresetId: 'custom', params: next });
  },

  resetEq: () => {
    const next = {
      ...get().params,
      eq: { ...get().params.eq, bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    };
    persistState('custom', next);
    set({ activePresetId: 'custom', params: next });
  },

  updateChorus: (patch) => {
    const next = { ...get().params, chorus: { ...get().params.chorus, ...patch } };
    persistState('custom', next);
    set({ activePresetId: 'custom', params: next });
  },

  updateDelay: (patch) => {
    const next = { ...get().params, delay: { ...get().params.delay, ...patch } };
    persistState('custom', next);
    set({ activePresetId: 'custom', params: next });
  },

  updateReverb: (patch) => {
    const next = { ...get().params, reverb: { ...get().params.reverb, ...patch } };
    persistState('custom', next);
    set({ activePresetId: 'custom', params: next });
  },

  updateCompressor: (patch) => {
    const next = {
      ...get().params,
      compressor: { ...get().params.compressor, ...patch },
    };
    persistState('custom', next);
    set({ activePresetId: 'custom', params: next });
  },

  updatePercussion: (patch) => {
    const next = {
      ...get().params,
      percussion: { ...get().params.percussion, ...patch },
    };
    persistState('custom', next);
    set({ activePresetId: 'custom', params: next });
  },
}));

