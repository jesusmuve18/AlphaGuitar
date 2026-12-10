import {
  EQ_FREQUENCIES,
  useAudioEffectsStore,
  type AcousticBodyMode,
  type AudioEffectsParams,
  type DriveMode,
  type ReverbRoom,
} from '../../store/useAudioEffectsStore';

export type PercussiveHitType =
  | 'golpe-thumb'
  | 'golpe-finger'
  | 'dead-slap'
  | 'slap'
  | 'pop'
  | 'dead-note';

function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

/**
 * Generates an asymmetric warm tube / crunch / high-gain waveshaper transfer curve.
 */
function makeDriveCurve(amount: number, mode: DriveMode): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const multiplier =
    mode === 'high-gain' ? 45 : mode === 'crunch' ? 18 : 7.5;
  const k = 1 + amount * multiplier;

  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    // Slight asymmetry adds warm 2nd-order even harmonics like vacuum tubes
    const shifted = x + 0.08 * amount;
    const shaped = Math.tanh(k * shifted) / Math.tanh(k);
    curve[i] = Math.max(-1, Math.min(1, shaped));
  }
  return curve;
}

/**
 * Procedurally synthesizes a realistic stereo impulse response (early reflections +
 * frequency-damped diffuse stereo tail) so ConvolverNode sounds like a real wooden
 * guitar room, concert hall, or vintage plate without external WAV downloads.
 */
function buildStudioImpulseResponse(
  ctx: AudioContext,
  room: ReverbRoom,
  decaySeconds: number
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const duration = Math.max(0.35, Math.min(5.0, decaySeconds));
  const length = Math.floor(sampleRate * duration);
  const buffer = ctx.createBuffer(2, length, sampleRate);

  const presetConfig: Record<
    ReverbRoom,
    { preDelayMs: number; damping: number; earlyReflections: number[]; brightness: number }
  > = {
    'wood-studio': {
      preDelayMs: 11,
      damping: 3.2,
      earlyReflections: [0.008, 0.015, 0.023, 0.034, 0.049, 0.068],
      brightness: 0.62,
    },
    'intimate-room': {
      preDelayMs: 6,
      damping: 3.8,
      earlyReflections: [0.005, 0.011, 0.019, 0.029, 0.042],
      brightness: 0.55,
    },
    'concert-hall': {
      preDelayMs: 24,
      damping: 2.3,
      earlyReflections: [0.018, 0.031, 0.048, 0.067, 0.091, 0.122],
      brightness: 0.72,
    },
    plate: {
      preDelayMs: 4,
      damping: 2.6,
      earlyReflections: [0.004, 0.009, 0.014, 0.021],
      brightness: 0.82,
    },
    cathedral: {
      preDelayMs: 36,
      damping: 1.85,
      earlyReflections: [0.025, 0.048, 0.075, 0.11, 0.155, 0.21],
      brightness: 0.68,
    },
  };

  const cfg = presetConfig[room];
  const preDelaySamples = Math.floor((cfg.preDelayMs / 1000) * sampleRate);

  // Deterministic pseudo-random generator for stable, glitch-free IRs
  let seed = 0x51a7c3;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);

    // 1. Early reflections (slightly decorrelated between L and R for natural width)
    cfg.earlyReflections.forEach((timeSec, idx) => {
      const offsetSec = timeSec * (ch === 0 ? 1 : 1.07 + idx * 0.015);
      const sampleIdx = Math.floor(offsetSec * sampleRate);
      if (sampleIdx < length) {
        const sign = (idx + ch) % 2 === 0 ? 1 : -1;
        data[sampleIdx] += sign * (0.48 / (1 + idx * 0.55));
      }
    });

    // 2. Diffuse stereo tail with simple one-pole air absorption lowpass
    let lpState = 0;
    const alpha = 0.12 + cfg.brightness * 0.55;
    for (let i = preDelaySamples; i < length; i++) {
      const t = (i - preDelaySamples) / (length - preDelaySamples);
      const env = Math.pow(1 - t, cfg.damping);
      const white = nextRand();
      // Progressive high-frequency damping as the tail decays
      const dynamicAlpha = Math.max(0.05, alpha * (1 - t * 0.65));
      lpState = lpState + dynamicAlpha * (white - lpState);
      data[i] += lpState * env * 0.34;
    }
  }

  return buffer;
}

class AudioEffectsEngine {
  private ctx: AudioContext | null = null;
  private previewCtx: AudioContext | null = null;

  // Input / Routing
  private synthChokeGain: GainNode | null = null;
  private inputNode: GainNode | null = null;
  private bypassDryGain: GainNode | null = null;
  private chainInputGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;

  // Stage 1: Acoustic Body / Wood Resonator
  private bodyAirPeak: BiquadFilterNode | null = null;
  private bodyWoodPeak: BiquadFilterNode | null = null;
  private bodyBoxDip: BiquadFilterNode | null = null;
  private bodyPresencePeak: BiquadFilterNode | null = null;
  private bodyAirShelf: BiquadFilterNode | null = null;

  // Stage 2: Overdrive / Amp Sim
  private driveDryGain: GainNode | null = null;
  private driveWetGain: GainNode | null = null;
  private driveShaper: WaveShaperNode | null = null;
  private driveCabFilter: BiquadFilterNode | null = null;
  private driveLevelGain: GainNode | null = null;
  private lastDriveSignature = '';

  // Stage 3: 10-Band EQ
  private eqFilters: BiquadFilterNode[] = [];

  // Stage 4: Stereo Chorus
  private chorusDryGain: GainNode | null = null;
  private chorusWetGain: GainNode | null = null;
  private chorusLfoL: OscillatorNode | null = null;
  private chorusLfoR: OscillatorNode | null = null;
  private chorusDepthL: GainNode | null = null;
  private chorusDepthR: GainNode | null = null;

  // Stage 5: Stereo Delay
  private delayDryGain: GainNode | null = null;
  private delayWetGain: GainNode | null = null;
  private delayNodeL: DelayNode | null = null;
  private delayNodeR: DelayNode | null = null;
  private delayFeedbackL: GainNode | null = null;
  private delayFeedbackR: GainNode | null = null;
  private delayToneFilter: BiquadFilterNode | null = null;

  // Stage 6: Studio Convolution Reverb
  private reverbDryGain: GainNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private lastReverbSignature = '';

  // Stage 7: Mastering Compressor
  private compressorNode: DynamicsCompressorNode | null = null;
  private makeupGainNode: GainNode | null = null;

  // Shared noise buffer for realistic percussive guitar hits
  private noiseBuffer: AudioBuffer | null = null;
  private unsubscribeStore: (() => void) | null = null;

  constructor() {
    this.unsubscribeStore = useAudioEffectsStore.subscribe((state) => {
      this.applyParams(state.params);
    });
  }

  /**
   * Attaches (or reuses) the DSP graph on AlphaSynth's active AudioContext and returns
   * the choked synth GainNode that AlphaSynth's AudioWorkletNode should connect into.
   */
  attachToContext(ctx: AudioContext): AudioNode {
    if (this.ctx === ctx && this.synthChokeGain) {
      this.applyParams(useAudioEffectsStore.getState().params);
      return this.synthChokeGain;
    }

    this.teardownGraph();
    this.ctx = ctx;
    this.buildGraph(ctx);
    this.applyParams(useAudioEffectsStore.getState().params);
    return this.synthChokeGain!;
  }

  /**
   * Briefly ducks AlphaSynth's pitched SoundFont output without muting percussive hits,
   * eliminating residual string release tails on muted guitar strums / slaps.
   */
  triggerSynthChoke(holdMs = 28): void {
    if (!this.ctx || !this.synthChokeGain) return;
    const now = this.ctx.currentTime;
    const holdSec = Math.max(0.015, Math.min(0.06, holdMs / 1000));
    const gainParam = this.synthChokeGain.gain;

    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(Math.max(0.0001, gainParam.value), now);
    gainParam.linearRampToValueAtTime(0.0001, now + 0.004);
    gainParam.setValueAtTime(0.0001, now + holdSec);
    gainParam.linearRampToValueAtTime(1.0, now + holdSec + 0.012);
  }

  /**
   * Restores AlphaSynth's choke gain immediately to unity (e.g. when playback stops).
   */
  resetSynthChoke(): void {
    if (!this.ctx || !this.synthChokeGain) return;
    const now = this.ctx.currentTime;
    const gainParam = this.synthChokeGain.gain;
    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(1.0, now);
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private buildGraph(ctx: AudioContext): void {
    const synthChokeGain = ctx.createGain();
    synthChokeGain.gain.value = 1;
    const input = ctx.createGain();
    synthChokeGain.connect(input);
    const bypassDry = ctx.createGain();
    const chainInput = ctx.createGain();

    // --- Stage 1: Acoustic Body / Wood Resonator ---
    const bodyAirPeak = ctx.createBiquadFilter();
    bodyAirPeak.type = 'peaking';
    bodyAirPeak.frequency.value = 104; // Spanish guitar Helmholtz air cavity
    bodyAirPeak.Q.value = 2.4;

    const bodyWoodPeak = ctx.createBiquadFilter();
    bodyWoodPeak.type = 'peaking';
    bodyWoodPeak.frequency.value = 235; // Spruce/cedar top-plate resonance
    bodyWoodPeak.Q.value = 1.6;

    const bodyBoxDip = ctx.createBiquadFilter();
    bodyBoxDip.type = 'peaking';
    bodyBoxDip.frequency.value = 470; // Cleans MIDI boxiness
    bodyBoxDip.Q.value = 1.4;

    const bodyPresencePeak = ctx.createBiquadFilter();
    bodyPresencePeak.type = 'peaking';
    bodyPresencePeak.frequency.value = 2750; // Nail / finger-pluck definition
    bodyPresencePeak.Q.value = 1.1;

    const bodyAirShelf = ctx.createBiquadFilter();
    bodyAirShelf.type = 'highshelf';
    bodyAirShelf.frequency.value = 7800; // Studio condenser mic air

    chainInput.connect(bodyAirPeak);
    bodyAirPeak.connect(bodyWoodPeak);
    bodyWoodPeak.connect(bodyBoxDip);
    bodyBoxDip.connect(bodyPresencePeak);
    bodyPresencePeak.connect(bodyAirShelf);

    // --- Stage 2: Overdrive / Amp Sim ---
    const driveDry = ctx.createGain();
    const driveWet = ctx.createGain();
    const drivePreFilter = ctx.createBiquadFilter();
    drivePreFilter.type = 'highpass';
    drivePreFilter.frequency.value = 95;
    const driveShaper = ctx.createWaveShaper();
    driveShaper.oversample = '2x';
    const driveCabFilter = ctx.createBiquadFilter();
    driveCabFilter.type = 'lowpass';
    driveCabFilter.frequency.value = 4200;
    driveCabFilter.Q.value = 0.85;
    const driveLevel = ctx.createGain();
    const driveSum = ctx.createGain();

    bodyAirShelf.connect(driveDry);
    driveDry.connect(driveSum);

    bodyAirShelf.connect(driveWet);
    driveWet.connect(drivePreFilter);
    drivePreFilter.connect(driveShaper);
    driveShaper.connect(driveCabFilter);
    driveCabFilter.connect(driveLevel);
    driveLevel.connect(driveSum);

    // --- Stage 3: 10-Band Graphic EQ ---
    const eqFilters: BiquadFilterNode[] = EQ_FREQUENCIES.map((freq, idx) => {
      const f = ctx.createBiquadFilter();
      if (idx === 0) f.type = 'lowshelf';
      else if (idx === EQ_FREQUENCIES.length - 1) f.type = 'highshelf';
      else {
        f.type = 'peaking';
        f.Q.value = 1.41;
      }
      f.frequency.value = freq;
      f.gain.value = 0;
      return f;
    });

    let eqPrev: AudioNode = driveSum;
    for (const f of eqFilters) {
      eqPrev.connect(f);
      eqPrev = f;
    }

    // --- Stage 4: Stereo Chorus ---
    const chorusDry = ctx.createGain();
    const chorusWet = ctx.createGain();
    const chorusDelayL = ctx.createDelay(0.06);
    const chorusDelayR = ctx.createDelay(0.06);
    chorusDelayL.delayTime.value = 0.016;
    chorusDelayR.delayTime.value = 0.021;

    const chorusLfoL = ctx.createOscillator();
    const chorusLfoR = ctx.createOscillator();
    chorusLfoL.type = 'sine';
    chorusLfoR.type = 'sine';
    chorusLfoL.frequency.value = 0.7;
    chorusLfoR.frequency.value = 0.78;

    const chorusDepthL = ctx.createGain();
    const chorusDepthR = ctx.createGain();
    chorusDepthL.gain.value = 0.0025;
    chorusDepthR.gain.value = 0.0028;

    const chorusPanL = ctx.createStereoPanner();
    const chorusPanR = ctx.createStereoPanner();
    chorusPanL.pan.value = -0.65;
    chorusPanR.pan.value = 0.65;

    chorusLfoL.connect(chorusDepthL);
    chorusDepthL.connect(chorusDelayL.delayTime);
    chorusLfoR.connect(chorusDepthR);
    chorusDepthR.connect(chorusDelayR.delayTime);
    chorusLfoL.start();
    chorusLfoR.start();

    const chorusSum = ctx.createGain();
    eqPrev.connect(chorusDry);
    chorusDry.connect(chorusSum);

    eqPrev.connect(chorusWet);
    chorusWet.connect(chorusDelayL);
    chorusWet.connect(chorusDelayR);
    chorusDelayL.connect(chorusPanL);
    chorusDelayR.connect(chorusPanR);
    chorusPanL.connect(chorusSum);
    chorusPanR.connect(chorusSum);

    // --- Stage 5: Stereo Delay ---
    const delayDry = ctx.createGain();
    const delayWet = ctx.createGain();
    const delayNodeL = ctx.createDelay(1.2);
    const delayNodeR = ctx.createDelay(1.2);
    const delayFeedbackL = ctx.createGain();
    const delayFeedbackR = ctx.createGain();
    const delayTone = ctx.createBiquadFilter();
    delayTone.type = 'lowpass';
    delayTone.frequency.value = 3200;
    const delayPanL = ctx.createStereoPanner();
    const delayPanR = ctx.createStereoPanner();
    delayPanL.pan.value = -0.5;
    delayPanR.pan.value = 0.5;
    const delaySum = ctx.createGain();

    chorusSum.connect(delayDry);
    delayDry.connect(delaySum);

    chorusSum.connect(delayTone);
    delayTone.connect(delayNodeL);
    delayTone.connect(delayNodeR);
    delayNodeL.connect(delayFeedbackL);
    delayFeedbackL.connect(delayNodeR); // subtle stereo ping-pong
    delayNodeR.connect(delayFeedbackR);
    delayFeedbackR.connect(delayNodeL);
    delayNodeL.connect(delayPanL);
    delayNodeR.connect(delayPanR);
    delayPanL.connect(delayWet);
    delayPanR.connect(delayWet);
    delayWet.connect(delaySum);

    // --- Stage 6: Studio Convolution Reverb ---
    const reverbDry = ctx.createGain();
    const reverbWet = ctx.createGain();
    const reverbConvolver = ctx.createConvolver();
    const reverbSum = ctx.createGain();

    delaySum.connect(reverbDry);
    reverbDry.connect(reverbSum);

    delaySum.connect(reverbConvolver);
    reverbConvolver.connect(reverbWet);
    reverbWet.connect(reverbSum);

    // --- Stage 7: Mastering Compressor + Makeup Gain ---
    const compressor = ctx.createDynamicsCompressor();
    compressor.attack.value = 0.012;
    compressor.release.value = 0.16;
    compressor.knee.value = 8;
    const makeupGain = ctx.createGain();

    reverbSum.connect(compressor);
    compressor.connect(makeupGain);

    // --- Output Stage: Safety Limiter + Analyser ---
    const masterLimiter = ctx.createDynamicsCompressor();
    masterLimiter.threshold.value = -1.2;
    masterLimiter.knee.value = 2;
    masterLimiter.ratio.value = 18;
    masterLimiter.attack.value = 0.002;
    masterLimiter.release.value = 0.08;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.8;

    input.connect(bypassDry);
    input.connect(chainInput);
    bypassDry.connect(masterLimiter);
    makeupGain.connect(masterLimiter);
    masterLimiter.connect(analyser);
    analyser.connect(ctx.destination);

    // Store node references
    this.synthChokeGain = synthChokeGain;
    this.inputNode = input;
    this.bypassDryGain = bypassDry;
    this.chainInputGain = chainInput;
    this.masterLimiter = masterLimiter;
    this.analyser = analyser;

    this.bodyAirPeak = bodyAirPeak;
    this.bodyWoodPeak = bodyWoodPeak;
    this.bodyBoxDip = bodyBoxDip;
    this.bodyPresencePeak = bodyPresencePeak;
    this.bodyAirShelf = bodyAirShelf;

    this.driveDryGain = driveDry;
    this.driveWetGain = driveWet;
    this.driveShaper = driveShaper;
    this.driveCabFilter = driveCabFilter;
    this.driveLevelGain = driveLevel;

    this.eqFilters = eqFilters;

    this.chorusDryGain = chorusDry;
    this.chorusWetGain = chorusWet;
    this.chorusLfoL = chorusLfoL;
    this.chorusLfoR = chorusLfoR;
    this.chorusDepthL = chorusDepthL;
    this.chorusDepthR = chorusDepthR;

    this.delayDryGain = delayDry;
    this.delayWetGain = delayWet;
    this.delayNodeL = delayNodeL;
    this.delayNodeR = delayNodeR;
    this.delayFeedbackL = delayFeedbackL;
    this.delayFeedbackR = delayFeedbackR;
    this.delayToneFilter = delayTone;

    this.reverbDryGain = reverbDry;
    this.reverbWetGain = reverbWet;
    this.reverbConvolver = reverbConvolver;

    this.compressorNode = compressor;
    this.makeupGainNode = makeupGain;

    this.lastDriveSignature = '';
    this.lastReverbSignature = '';
  }

  private applyBodyMode(
    mode: AcousticBodyMode,
    enabled: boolean,
    resonance: number,
    presence: number,
    now: number
  ): void {
    if (
      !this.bodyAirPeak ||
      !this.bodyWoodPeak ||
      !this.bodyBoxDip ||
      !this.bodyPresencePeak ||
      !this.bodyAirShelf
    ) {
      return;
    }

    if (!enabled) {
      this.bodyAirPeak.gain.setTargetAtTime(0, now, 0.015);
      this.bodyWoodPeak.gain.setTargetAtTime(0, now, 0.015);
      this.bodyBoxDip.gain.setTargetAtTime(0, now, 0.015);
      this.bodyPresencePeak.gain.setTargetAtTime(0, now, 0.015);
      this.bodyAirShelf.gain.setTargetAtTime(0, now, 0.015);
      return;
    }

    const profiles: Record<
      AcousticBodyMode,
      { airHz: number; woodHz: number; boxDipDb: number; presHz: number; airDb: number }
    > = {
      'nylon-concert': {
        airHz: 102,
        woodHz: 230,
        boxDipDb: -2.2,
        presHz: 2650,
        airDb: 2.2,
      },
      flamenco: {
        airHz: 118,
        woodHz: 285,
        boxDipDb: -3.2,
        presHz: 3400,
        airDb: 3.4,
      },
      'steel-dreadnought': {
        airHz: 94,
        woodHz: 195,
        boxDipDb: -2.8,
        presHz: 4100,
        airDb: 3.0,
      },
      'warm-studio': {
        airHz: 98,
        woodHz: 215,
        boxDipDb: -1.5,
        presHz: 2200,
        airDb: 1.5,
      },
    };

    const p = profiles[mode];
    this.bodyAirPeak.frequency.setTargetAtTime(p.airHz, now, 0.02);
    this.bodyAirPeak.gain.setTargetAtTime(resonance * 5.2, now, 0.02);

    this.bodyWoodPeak.frequency.setTargetAtTime(p.woodHz, now, 0.02);
    this.bodyWoodPeak.gain.setTargetAtTime(resonance * 3.6, now, 0.02);

    this.bodyBoxDip.gain.setTargetAtTime(p.boxDipDb * (0.4 + resonance * 0.6), now, 0.02);

    this.bodyPresencePeak.frequency.setTargetAtTime(p.presHz, now, 0.02);
    this.bodyPresencePeak.gain.setTargetAtTime((presence - 0.15) * 5.5, now, 0.02);

    this.bodyAirShelf.gain.setTargetAtTime(p.airDb * presence, now, 0.02);
  }

  applyParams(params: AudioEffectsParams): void {
    if (!this.ctx || !this.bypassDryGain || !this.chainInputGain) return;
    const now = this.ctx.currentTime;

    // Master bypass
    this.bypassDryGain.gain.setTargetAtTime(params.bypass ? 1 : 0, now, 0.015);
    this.chainInputGain.gain.setTargetAtTime(params.bypass ? 0 : 1, now, 0.015);

    // 1. Acoustic Body Resonator
    this.applyBodyMode(
      params.body.mode,
      params.body.enabled,
      params.body.resonance,
      params.body.presence,
      now
    );

    // 2. Drive / Amp Sim
    if (
      this.driveDryGain &&
      this.driveWetGain &&
      this.driveShaper &&
      this.driveCabFilter &&
      this.driveLevelGain
    ) {
      const active = params.drive.enabled;
      this.driveDryGain.gain.setTargetAtTime(active ? 0 : 1, now, 0.015);
      this.driveWetGain.gain.setTargetAtTime(active ? 1 : 0, now, 0.015);

      const driveSig = `${params.drive.mode}:${params.drive.gain.toFixed(2)}`;
      if (driveSig !== this.lastDriveSignature) {
        this.lastDriveSignature = driveSig;
        this.driveShaper.curve = makeDriveCurve(params.drive.gain, params.drive.mode);
      }
      const cabHz = 1800 + params.drive.tone * 4800;
      this.driveCabFilter.frequency.setTargetAtTime(cabHz, now, 0.02);
      this.driveLevelGain.gain.setTargetAtTime(
        0.35 + params.drive.level * 0.85,
        now,
        0.015
      );
    }

    // 3. 10-Band EQ
    for (let i = 0; i < this.eqFilters.length; i++) {
      const gainDb = params.eq.enabled ? (params.eq.bands[i] ?? 0) : 0;
      this.eqFilters[i].gain.setTargetAtTime(gainDb, now, 0.015);
    }

    // 4. Stereo Chorus
    if (
      this.chorusDryGain &&
      this.chorusWetGain &&
      this.chorusLfoL &&
      this.chorusLfoR &&
      this.chorusDepthL &&
      this.chorusDepthR
    ) {
      const mix = params.chorus.enabled ? params.chorus.mix : 0;
      this.chorusDryGain.gain.setTargetAtTime(1 - mix * 0.35, now, 0.015);
      this.chorusWetGain.gain.setTargetAtTime(mix * 0.75, now, 0.015);
      this.chorusLfoL.frequency.setTargetAtTime(params.chorus.rate, now, 0.02);
      this.chorusLfoR.frequency.setTargetAtTime(
        params.chorus.rate * 1.13,
        now,
        0.02
      );
      const depthSec = 0.0005 + params.chorus.depth * 0.0045;
      this.chorusDepthL.gain.setTargetAtTime(depthSec, now, 0.02);
      this.chorusDepthR.gain.setTargetAtTime(depthSec * 1.08, now, 0.02);
    }

    // 5. Stereo Delay
    if (
      this.delayDryGain &&
      this.delayWetGain &&
      this.delayNodeL &&
      this.delayNodeR &&
      this.delayFeedbackL &&
      this.delayFeedbackR &&
      this.delayToneFilter
    ) {
      const enabled = params.delay.enabled;
      const timeSec = Math.max(0.04, Math.min(1.0, params.delay.timeMs / 1000));
      this.delayNodeL.delayTime.setTargetAtTime(timeSec, now, 0.03);
      this.delayNodeR.delayTime.setTargetAtTime(
        Math.min(1.15, timeSec * 1.04),
        now,
        0.03
      );
      const fb = enabled ? Math.min(0.72, params.delay.feedback) : 0;
      this.delayFeedbackL.gain.setTargetAtTime(fb, now, 0.02);
      this.delayFeedbackR.gain.setTargetAtTime(fb, now, 0.02);
      this.delayToneFilter.frequency.setTargetAtTime(
        900 + params.delay.tone * 5500,
        now,
        0.02
      );
      this.delayDryGain.gain.setTargetAtTime(1, now, 0.015);
      this.delayWetGain.gain.setTargetAtTime(enabled ? params.delay.mix : 0, now, 0.015);
    }

    // 6. Studio Convolution Reverb
    if (this.reverbDryGain && this.reverbWetGain && this.reverbConvolver) {
      const enabled = params.reverb.enabled;
      const reverbSig = `${params.reverb.room}:${params.reverb.decay.toFixed(2)}`;
      if (reverbSig !== this.lastReverbSignature) {
        this.lastReverbSignature = reverbSig;
        this.reverbConvolver.buffer = buildStudioImpulseResponse(
          this.ctx,
          params.reverb.room,
          params.reverb.decay
        );
      }
      const mix = enabled ? params.reverb.mix : 0;
      this.reverbDryGain.gain.setTargetAtTime(1 - mix * 0.25, now, 0.02);
      this.reverbWetGain.gain.setTargetAtTime(mix, now, 0.02);
    }

    // 7. Mastering Compressor
    if (this.compressorNode && this.makeupGainNode) {
      if (params.compressor.enabled) {
        this.compressorNode.threshold.setTargetAtTime(
          params.compressor.threshold,
          now,
          0.02
        );
        this.compressorNode.ratio.setTargetAtTime(
          params.compressor.ratio,
          now,
          0.02
        );
        this.makeupGainNode.gain.setTargetAtTime(
          dbToGain(params.compressor.makeupGain),
          now,
          0.02
        );
      } else {
        this.compressorNode.threshold.setTargetAtTime(0, now, 0.02);
        this.compressorNode.ratio.setTargetAtTime(1, now, 0.02);
        this.makeupGainNode.gain.setTargetAtTime(1, now, 0.02);
      }
    }
  }

  /**
   * Synthesizes a realistic acoustic/classical guitar percussive sound
   * (golpe de pulgar, golpe con dedo/uña, dead slap X, thumb slap, pop, muted string choke)
   * routed straight into the active Acoustic Body + Studio Reverb chain.
   */
  triggerPercussiveHit(
    type: PercussiveHitType,
    velocity = 0.85,
    options?: { stringCount?: number; hasGolpe?: boolean }
  ): void {
    const { percussion } = useAudioEffectsStore.getState().params;
    if (type !== 'dead-note' && (!percussion.enabled || percussion.volume <= 0.01)) {
      return;
    }

    let ctx = this.ctx;
    let destination: AudioNode | null = this.inputNode;

    // Allow auditioning hits from the Pedalboard/Palette even before hitting Play
    if (!ctx) {
      if (!this.previewCtx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        this.previewCtx = new AudioCtx();
      }
      ctx = this.previewCtx;
      this.attachToContext(ctx);
      destination = this.inputNode;
    }

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (!destination) return;

    const now = ctx.currentTime;
    const effectiveVol =
      type === 'dead-note'
        ? (percussion.enabled ? Math.max(0.45, percussion.volume) : 0.55) *
          (percussion.enhanceDeadNotes ? 1.0 : 0.72)
        : percussion.volume;
    const gainScale = Math.max(0.05, Math.min(1.8, velocity * effectiveVol));
    const tone = percussion.woodTone; // 0 = warm rosewood, 1 = crisp flamenco cypress
    const noiseBuf = this.getNoiseBuffer(ctx);

    if (type === 'golpe-thumb') {
      // 1. Hollow Spanish guitar air-cavity Helmholtz thump (115 Hz -> 56 Hz)
      const bodyOsc = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      bodyOsc.type = 'sine';
      const startFreq = 108 + tone * 26;
      const endFreq = 52 + tone * 14;
      bodyOsc.frequency.setValueAtTime(startFreq, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.042);

      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.linearRampToValueAtTime(0.68 * gainScale, now + 0.003);
      bodyGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.165);

      bodyOsc.connect(bodyGain);
      bodyGain.connect(destination);
      bodyOsc.start(now);
      bodyOsc.stop(now + 0.18);

      // 2. Spruce soundboard woody knock (~320 Hz resonant burst)
      const woodNoise = ctx.createBufferSource();
      woodNoise.buffer = noiseBuf;
      const woodBp = ctx.createBiquadFilter();
      woodBp.type = 'bandpass';
      woodBp.frequency.value = 270 + tone * 170;
      woodBp.Q.value = 3.2;
      const woodGain = ctx.createGain();
      woodGain.gain.setValueAtTime(0.55 * gainScale, now);
      woodGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

      woodNoise.connect(woodBp);
      woodBp.connect(woodGain);
      woodGain.connect(destination);
      woodNoise.start(now);
      woodNoise.stop(now + 0.055);

      // 3. Soft skin impact transient
      const skinNoise = ctx.createBufferSource();
      skinNoise.buffer = noiseBuf;
      const skinLp = ctx.createBiquadFilter();
      skinLp.type = 'lowpass';
      skinLp.frequency.value = 750 + tone * 650;
      const skinGain = ctx.createGain();
      skinGain.gain.setValueAtTime(0.28 * gainScale, now);
      skinGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

      skinNoise.connect(skinLp);
      skinLp.connect(skinGain);
      skinGain.connect(destination);
      skinNoise.start(now);
      skinNoise.stop(now + 0.02);
      return;
    }

    if (type === 'golpe-finger') {
      // Flamenco nail/finger tap on the golpeador plate
      const woodTap = ctx.createBufferSource();
      woodTap.buffer = noiseBuf;
      const tapBp = ctx.createBiquadFilter();
      tapBp.type = 'bandpass';
      tapBp.frequency.value = 580 + tone * 320;
      tapBp.Q.value = 3.6;
      const tapGain = ctx.createGain();
      tapGain.gain.setValueAtTime(0.65 * gainScale, now);
      tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);

      woodTap.connect(tapBp);
      tapBp.connect(tapGain);
      tapGain.connect(destination);
      woodTap.start(now);
      woodTap.stop(now + 0.045);

      // Crisp fingernail click (~1.8-2.6 kHz)
      const nailClick = ctx.createBufferSource();
      nailClick.buffer = noiseBuf;
      const nailBp = ctx.createBiquadFilter();
      nailBp.type = 'bandpass';
      nailBp.frequency.value = 1750 + tone * 950;
      nailBp.Q.value = 2.6;
      const nailGain = ctx.createGain();
      nailGain.gain.setValueAtTime(0.45 * gainScale, now);
      nailGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

      nailClick.connect(nailBp);
      nailBp.connect(nailGain);
      nailGain.connect(destination);
      nailClick.start(now);
      nailClick.stop(now + 0.024);

      // Subtle low body coupling
      const lowOsc = ctx.createOscillator();
      const lowGain = ctx.createGain();
      lowOsc.type = 'sine';
      lowOsc.frequency.setValueAtTime(145 + tone * 25, now);
      lowOsc.frequency.exponentialRampToValueAtTime(88, now + 0.032);
      lowGain.gain.setValueAtTime(0.24 * gainScale, now);
      lowGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

      lowOsc.connect(lowGain);
      lowGain.connect(destination);
      lowOsc.start(now);
      lowOsc.stop(now + 0.07);
      return;
    }

    if (type === 'dead-slap' || type === 'slap') {
      const isHeavy = type === 'dead-slap';
      // Thumb hitting bass strings against the fretboard
      const thumpOsc = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thumpOsc.type = 'triangle';
      thumpOsc.frequency.setValueAtTime(isHeavy ? 125 : 155, now);
      thumpOsc.frequency.exponentialRampToValueAtTime(54, now + 0.035);
      thumpGain.gain.setValueAtTime((isHeavy ? 0.52 : 0.34) * gainScale, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

      thumpOsc.connect(thumpGain);
      thumpGain.connect(destination);
      thumpOsc.start(now);
      thumpOsc.stop(now + 0.11);

      // String-on-fret percussive clack
      const fretNoise = ctx.createBufferSource();
      fretNoise.buffer = noiseBuf;
      const fretBp = ctx.createBiquadFilter();
      fretBp.type = 'bandpass';
      fretBp.frequency.value = 1450 + tone * 900;
      fretBp.Q.value = 1.7;
      const fretGain = ctx.createGain();
      fretGain.gain.setValueAtTime((isHeavy ? 0.58 : 0.38) * gainScale, now);
      fretGain.gain.exponentialRampToValueAtTime(0.001, now + 0.034);

      fretNoise.connect(fretBp);
      fretBp.connect(fretGain);
      fretGain.connect(destination);
      fretNoise.start(now);
      fretNoise.stop(now + 0.04);

      // High string-choke air click
      const highNoise = ctx.createBufferSource();
      highNoise.buffer = noiseBuf;
      const highHp = ctx.createBiquadFilter();
      highHp.type = 'highpass';
      highHp.frequency.value = 3200;
      const highGain = ctx.createGain();
      highGain.gain.setValueAtTime((isHeavy ? 0.28 : 0.18) * gainScale, now);
      highGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

      highNoise.connect(highHp);
      highHp.connect(highGain);
      highGain.connect(destination);
      highNoise.start(now);
      highNoise.stop(now + 0.022);
      return;
    }

    if (type === 'pop') {
      const popNoise = ctx.createBufferSource();
      popNoise.buffer = noiseBuf;
      const popBp = ctx.createBiquadFilter();
      popBp.type = 'bandpass';
      popBp.frequency.value = 2600 + tone * 1100;
      popBp.Q.value = 1.9;
      const popGain = ctx.createGain();
      popGain.gain.setValueAtTime(0.42 * gainScale, now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);

      popNoise.connect(popBp);
      popBp.connect(popGain);
      popGain.connect(destination);
      popNoise.start(now);
      popNoise.stop(now + 0.03);
      return;
    }

    if (type === 'dead-note') {
      const stringCount = Math.max(1, options?.stringCount ?? 1);
      const hasGolpe = Boolean(options?.hasGolpe);
      const isMultiString = stringCount >= 3;
      const chordBoost = Math.min(1.35, 0.78 + stringCount * 0.12);

      // 1. Damped string-on-fretboard clack (scaled by number of muted strings)
      const clackNoise = ctx.createBufferSource();
      clackNoise.buffer = noiseBuf;
      const clackBp = ctx.createBiquadFilter();
      clackBp.type = 'bandpass';
      clackBp.frequency.value = 1150 + tone * 650;
      clackBp.Q.value = 1.6;
      const clackGain = ctx.createGain();
      clackGain.gain.setValueAtTime(0.42 * gainScale * chordBoost, now);
      clackGain.gain.exponentialRampToValueAtTime(
        0.001,
        now + (isMultiString ? 0.038 : 0.028)
      );

      clackNoise.connect(clackBp);
      clackBp.connect(clackGain);
      clackGain.connect(destination);
      clackNoise.start(now);
      clackNoise.stop(now + 0.045);

      // 2. Acoustic body thump (multi-string slap) or tight single-string muted pluck
      const thumpOsc = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      if (isMultiString) {
        thumpOsc.type = 'triangle';
        thumpOsc.frequency.setValueAtTime(118, now);
        thumpOsc.frequency.exponentialRampToValueAtTime(54, now + 0.032);
        thumpGain.gain.setValueAtTime((hasGolpe ? 0.18 : 0.44) * gainScale, now);
        thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
        thumpOsc.connect(thumpGain);
        thumpGain.connect(destination);
        thumpOsc.start(now);
        thumpOsc.stop(now + 0.07);
      } else {
        thumpOsc.type = 'sine';
        thumpOsc.frequency.setValueAtTime(155, now);
        thumpOsc.frequency.exponentialRampToValueAtTime(82, now + 0.02);
        thumpGain.gain.setValueAtTime(0.18 * gainScale, now);
        thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
        thumpOsc.connect(thumpGain);
        thumpGain.connect(destination);
        thumpOsc.start(now);
        thumpOsc.stop(now + 0.04);
      }

      // 3. Crisp string-brush snap on 2+ muted strings
      if (stringCount >= 2) {
        const snapNoise = ctx.createBufferSource();
        snapNoise.buffer = noiseBuf;
        const snapHp = ctx.createBiquadFilter();
        snapHp.type = 'highpass';
        snapHp.frequency.value = 2800;
        const snapGain = ctx.createGain();
        snapGain.gain.setValueAtTime(0.22 * gainScale * chordBoost, now);
        snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

        snapNoise.connect(snapHp);
        snapHp.connect(snapGain);
        snapGain.connect(destination);
        snapNoise.start(now);
        snapNoise.stop(now + 0.024);
      }
    }
  }

  private teardownGraph(): void {
    try {
      this.chorusLfoL?.stop();
      this.chorusLfoR?.stop();
    } catch {
      // Ignore already stopped oscillators
    }
    this.synthChokeGain?.disconnect();
    this.inputNode?.disconnect();
    this.masterLimiter?.disconnect();
    this.analyser?.disconnect();
    this.synthChokeGain = null;
    this.inputNode = null;
    this.analyser = null;
    this.ctx = null;
  }

  dispose(): void {
    this.unsubscribeStore?.();
    this.teardownGraph();
    void this.previewCtx?.close();
    this.previewCtx = null;
  }
}

export const audioEffectsEngine = new AudioEffectsEngine();
