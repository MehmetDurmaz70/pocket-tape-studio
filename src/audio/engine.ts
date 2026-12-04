import { SCALES, midiToFreq } from '../data/scales';
import type {
  MasterFxParams,
  PerformanceFxState,
  TapeSnapshot,
} from '../types/studio';
import {
  createRainBuffer,
  createVinylCrackleBuffer,
  createWhiteNoiseBuffer,
} from './noise';

type StepCallback = (step: number) => void;

export class TapeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private busInput: GainNode | null = null;
  private warmthFilter: BiquadFilterNode | null = null;
  private radioFilter: BiquadFilterNode | null = null;
  private wobbleDelay: DelayNode | null = null;
  private wobbleLfo: OscillatorNode | null = null;
  private wobbleGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;

  private dustGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;

  private isPlaying = false;
  private currentStep = 0;
  private nextStepTime = 0;
  private schedulerTimer: number | null = null;
  private stepListeners = new Set<StepCallback>();

  private snapshot: TapeSnapshot | null = null;
  private perfFx: PerformanceFxState = {
    tapeStop: false,
    radio: false,
    stutter: false,
  };
  private tapePitchMultiplier = 1;

  public ensureContext(): AudioContext {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.whiteNoiseBuffer = createWhiteNoiseBuffer(ctx, 2);

    this.busInput = ctx.createGain();
    this.busInput.gain.value = 0.9;

    // Tape wobble (subtle modulated short delay)
    this.wobbleDelay = ctx.createDelay(0.1);
    this.wobbleDelay.delayTime.value = 0.006;

    this.wobbleLfo = ctx.createOscillator();
    this.wobbleLfo.type = 'sine';
    this.wobbleLfo.frequency.value = 1.65;

    this.wobbleGain = ctx.createGain();
    this.wobbleGain.gain.value = 0.0008;

    this.wobbleLfo.connect(this.wobbleGain);
    this.wobbleGain.connect(this.wobbleDelay.delayTime);
    this.wobbleLfo.start();

    // Warmth lowpass filter
    this.warmthFilter = ctx.createBiquadFilter();
    this.warmthFilter.type = 'lowpass';
    this.warmthFilter.frequency.value = 6500;
    this.warmthFilter.Q.value = 0.9;

    // Radio bandpass/allpass toggleable filter
    this.radioFilter = ctx.createBiquadFilter();
    this.radioFilter.type = 'allpass';
    this.radioFilter.frequency.value = 1400;
    this.radioFilter.Q.value = 2.4;

    // Gentle glue compression
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 3.5;
    this.compressor.attack.value = 0.008;
    this.compressor.release.value = 0.14;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.8;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.78;

    // Chain: busInput -> wobbleDelay -> warmthFilter -> radioFilter -> compressor -> masterGain -> analyser -> destination
    this.busInput.connect(this.wobbleDelay);
    this.wobbleDelay.connect(this.warmthFilter);
    this.warmthFilter.connect(this.radioFilter);
    this.radioFilter.connect(this.compressor);
    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    // Ambient Vinyl Crackle loop
    const dustSource = ctx.createBufferSource();
    dustSource.buffer = createVinylCrackleBuffer(ctx, 6);
    dustSource.loop = true;

    const dustHp = ctx.createBiquadFilter();
    dustHp.type = 'highpass';
    dustHp.frequency.value = 900;

    this.dustGain = ctx.createGain();
    this.dustGain.gain.value = 0;

    dustSource.connect(dustHp);
    dustHp.connect(this.dustGain);
    this.dustGain.connect(this.compressor);
    dustSource.start();

    // Ambient Rain loop
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = createRainBuffer(ctx, 8);
    rainSource.loop = true;

    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 2600;

    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;

    rainSource.connect(rainLp);
    rainLp.connect(this.rainGain);
    this.rainGain.connect(this.compressor);
    rainSource.start();

    if (this.snapshot) {
      this.applyMasterFx(this.snapshot.fx);
    }

    return ctx;
  }

  public syncState(snapshot: TapeSnapshot, perfFx: PerformanceFxState): void {
    const prevStop = this.perfFx.tapeStop;
    const prevRadio = this.perfFx.radio;

    this.snapshot = snapshot;
    this.perfFx = perfFx;

    if (!this.ctx) return;

    this.applyMasterFx(snapshot.fx);

    if (perfFx.radio !== prevRadio && this.radioFilter) {
      const now = this.ctx.currentTime;
      this.radioFilter.type = perfFx.radio ? 'bandpass' : 'allpass';
      this.radioFilter.frequency.setTargetAtTime(perfFx.radio ? 1350 : 1400, now, 0.02);
      this.radioFilter.Q.setTargetAtTime(perfFx.radio ? 2.6 : 0.7, now, 0.02);
    }

    if (perfFx.tapeStop !== prevStop && this.warmthFilter && this.wobbleDelay) {
      const now = this.ctx.currentTime;
      if (perfFx.tapeStop) {
        this.tapePitchMultiplier = 0.62;
        this.warmthFilter.frequency.cancelScheduledValues(now);
        this.warmthFilter.frequency.setTargetAtTime(340, now, 0.14);
        this.wobbleDelay.delayTime.setTargetAtTime(0.045, now, 0.12);
      } else {
        this.tapePitchMultiplier = 1;
        this.wobbleDelay.delayTime.setTargetAtTime(0.006, now, 0.08);
        this.applyMasterFx(snapshot.fx);
      }
    }
  }

  private applyMasterFx(fx: MasterFxParams): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    if (this.warmthFilter && !this.perfFx.tapeStop) {
      // warmth 0 -> 14000 Hz, warmth 1 -> 1150 Hz
      const cutoff = 14000 * Math.pow(0.082, fx.warmth);
      this.warmthFilter.frequency.setTargetAtTime(cutoff, now, 0.03);
    }

    if (this.wobbleGain) {
      this.wobbleGain.gain.setTargetAtTime(fx.wobble * 0.0032, now, 0.04);
    }

    if (this.dustGain) {
      const activeDust = this.isPlaying ? fx.dust * 0.34 : 0;
      this.dustGain.gain.setTargetAtTime(activeDust, now, 0.06);
    }

    if (this.rainGain) {
      const activeRain = this.isPlaying ? fx.rain * 0.42 : 0;
      this.rainGain.gain.setTargetAtTime(activeRain, now, 0.06);
    }

    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(fx.volume * 0.92, now, 0.02);
    }
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public onStep(cb: StepCallback): () => void {
    this.stepListeners.add(cb);
    return () => this.stepListeners.delete(cb);
  }

  public start(): void {
    const ctx = this.ensureContext();
    if (this.isPlaying) return;

    this.isPlaying = true;
    this.currentStep = 0;
    this.nextStepTime = ctx.currentTime + 0.04;

    if (this.snapshot) {
      this.applyMasterFx(this.snapshot.fx);
    }

    this.schedulerTimer = window.setInterval(() => this.scheduler(), 25);
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.snapshot) {
      this.applyMasterFx(this.snapshot.fx);
    }
    this.emitStep(-1);
  }

  private emitStep(step: number): void {
    this.stepListeners.forEach((cb) => cb(step));
  }

  private scheduler(): void {
    if (!this.ctx || !this.snapshot || !this.isPlaying) return;

    const lookahead = 0.1;
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      const stepToSchedule = this.currentStep;
      const stepDuration = 60 / this.snapshot.bpm / 4;
      const isOffBeat = stepToSchedule % 2 === 1;
      const swingOffset = isOffBeat ? stepDuration * this.snapshot.swing : 0;
      const scheduledTime = this.nextStepTime + swingOffset;

      this.scheduleStep(stepToSchedule, scheduledTime);

      const delayMs = Math.max(0, (scheduledTime - this.ctx.currentTime) * 1000);
      window.setTimeout(() => {
        if (this.isPlaying) {
          this.emitStep(stepToSchedule);
        }
      }, delayMs);

      if (this.perfFx.stutter) {
        this.nextStepTime += stepDuration * 0.5;
      } else {
        this.nextStepTime += stepDuration;
        this.currentStep = (this.currentStep + 1) % 16;
      }
    }
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.snapshot || !this.ctx || !this.busInput) return;

    const { pattern, levels, mutes, scale } = this.snapshot;

    if (!mutes.kick && pattern.kick[step] > 0) {
      this.triggerKick(time, levels.kick * (pattern.kick[step] === 2 ? 1.15 : 0.92));
    }

    if (!mutes.snare && pattern.snare[step] > 0) {
      this.triggerSnare(time, levels.snare * (pattern.snare[step] === 2 ? 1.15 : 0.88));
    }

    if (!mutes.hat && pattern.hat[step] > 0) {
      this.triggerHat(time, levels.hat, pattern.hat[step] === 2);
    }

    if (!mutes.keys && pattern.keys[step] > 0) {
      const chordIndex = (pattern.keys[step] - 1) % 4;
      const scaleDef = SCALES[scale];
      const chordMidis = scaleDef.chords[chordIndex];
      this.triggerChord(time, chordMidis, levels.keys);
    }
  }

  private triggerKick(time: number, level: number): void {
    if (!this.ctx || !this.busInput) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    const pitch = this.tapePitchMultiplier;
    osc.frequency.setValueAtTime(142 * pitch, time);
    osc.frequency.exponentialRampToValueAtTime(44 * pitch, time + 0.085);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.95 * level, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.3);

    osc.connect(gain);
    gain.connect(this.busInput);
    osc.start(time);
    osc.stop(time + 0.32);
  }

  private triggerSnare(time: number, level: number): void {
    if (!this.ctx || !this.busInput || !this.whiteNoiseBuffer) return;

    // Noise burst
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.whiteNoiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1750 * this.tapePitchMultiplier;
    filter.Q.value = 0.9;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, time);
    noiseGain.gain.linearRampToValueAtTime(0.55 * level, time + 0.003);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.17);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.busInput);
    noise.start(time);
    noise.stop(time + 0.19);

    // Snare body
    const body = this.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195 * this.tapePitchMultiplier, time);
    body.frequency.exponentialRampToValueAtTime(112 * this.tapePitchMultiplier, time + 0.06);

    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.42 * level, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.085);

    body.connect(bodyGain);
    bodyGain.connect(this.busInput);
    body.start(time);
    body.stop(time + 0.095);
  }

  private triggerHat(time: number, level: number, isOpen: boolean): void {
    if (!this.ctx || !this.busInput || !this.whiteNoiseBuffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.whiteNoiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = isOpen ? 6200 : 7800;

    const gain = this.ctx.createGain();
    const duration = isOpen ? 0.2 : 0.05;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime((isOpen ? 0.24 : 0.18) * level, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.busInput);
    noise.start(time);
    noise.stop(time + duration + 0.02);
  }

  private triggerChord(time: number, midis: number[], level: number): void {
    if (!this.ctx || !this.busInput) return;

    const chordGain = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, time);
    lp.frequency.exponentialRampToValueAtTime(880, time + 0.65);

    chordGain.gain.setValueAtTime(0.001, time);
    chordGain.gain.linearRampToValueAtTime(0.24 * level, time + 0.02);
    chordGain.gain.exponentialRampToValueAtTime(0.001, time + 0.85);

    lp.connect(chordGain);
    chordGain.connect(this.busInput);

    midis.forEach((midi, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const detuneCents = (idx - 2) * 3.5;
      osc.frequency.setValueAtTime(midiToFreq(midi) * this.tapePitchMultiplier, time);
      osc.detune.setValueAtTime(detuneCents, time);

      const voiceGain = this.ctx.createGain();
      voiceGain.gain.value = 1 / midis.length;

      osc.connect(voiceGain);
      voiceGain.connect(lp);
      osc.start(time);
      osc.stop(time + 0.9);
    });
  }

  public playLiveNote(midi: number): void {
    const ctx = this.ensureContext();
    if (!this.busInput) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';

    const freq = midiToFreq(midi) * this.tapePitchMultiplier;
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc1.detune.setValueAtTime(-4, now);
    osc2.detune.setValueAtTime(5, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3200, now);
    lp.frequency.exponentialRampToValueAtTime(900, now + 0.45);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.22;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.28, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    osc1.connect(lp);
    osc2.connect(osc2Gain);
    osc2Gain.connect(lp);
    lp.connect(env);
    env.connect(this.busInput);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.68);
    osc2.stop(now + 0.68);
  }
}

export const audioEngine = new TapeAudioEngine();
