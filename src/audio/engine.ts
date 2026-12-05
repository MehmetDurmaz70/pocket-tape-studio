import { SCALES, midiToFreq } from '../data/scales';
import type {
  MasterFxParams,
  PerformanceFxState,
  SynthVoiceId,
  TapeSnapshot,
} from '../types/studio';
import {
  createRainBuffer,
  createReverbImpulse,
  createVinylCrackleBuffer,
  createWhiteNoiseBuffer,
} from './noise';

type StepCallback = (step: number) => void;

export class TapeAudioEngine {
  private ctx: BaseAudioContext | null = null;
  private masterGain: GainNode | null = null;
  private busInput: GainNode | null = null;
  private melodicSend: GainNode | null = null;
  private echoDelay: DelayNode | null = null;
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
  private autoFx: PerformanceFxState = {
    tapeStop: false,
    radio: false,
    stutter: false,
  };
  private appliedRadio = false;
  private appliedTapeStop = false;
  private tapePitchMultiplier = 1;

  public ensureContext(): BaseAudioContext {
    if (this.ctx) {
      if ('resume' in this.ctx && this.ctx.state === 'suspended') {
        void (this.ctx as AudioContext).resume();
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.initGraph(ctx);
    return ctx;
  }

  private initGraph(ctx: BaseAudioContext): void {
    this.ctx = ctx;

    this.whiteNoiseBuffer = createWhiteNoiseBuffer(ctx, 2);

    this.busInput = ctx.createGain();
    this.busInput.gain.value = 0.9;

    // Melodic space send: Stereo Reverb + Dotted-8th Tape Echo (keeps kicks/bass tight & punchy)
    this.melodicSend = ctx.createGain();
    this.melodicSend.gain.value = 0.85;

    // 1) Warm Stereo Reverb
    const reverb = ctx.createConvolver();
    reverb.buffer = createReverbImpulse(ctx, 2.5, 2.7);
    const reverbLp = ctx.createBiquadFilter();
    reverbLp.type = 'lowpass';
    reverbLp.frequency.value = 3100;
    const reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.34;

    this.melodicSend.connect(reverb);
    reverb.connect(reverbLp);
    reverbLp.connect(reverbGain);
    reverbGain.connect(this.busInput);

    // 2) BPM-synced Dotted-8th Tape Echo
    this.echoDelay = ctx.createDelay(1.2);
    this.echoDelay.delayTime.value = 0.48;
    const echoLp = ctx.createBiquadFilter();
    echoLp.type = 'lowpass';
    echoLp.frequency.value = 2100;
    const echoFeedback = ctx.createGain();
    echoFeedback.gain.value = 0.34;
    const echoWet = ctx.createGain();
    echoWet.gain.value = 0.25;

    this.melodicSend.connect(this.echoDelay);
    this.echoDelay.connect(echoLp);
    echoLp.connect(echoFeedback);
    echoFeedback.connect(this.echoDelay);
    echoLp.connect(echoWet);
    echoWet.connect(this.busInput);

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
  }

  public syncState(snapshot: TapeSnapshot, perfFx: PerformanceFxState): void {
    this.snapshot = snapshot;
    this.perfFx = perfFx;

    if (!this.ctx) return;

    // Keep dotted-8th tape echo locked to current BPM
    if (this.echoDelay && snapshot.bpm > 0) {
      const dottedEighth = Math.max(0.16, Math.min(0.85, (60 / snapshot.bpm) * 0.75));
      this.echoDelay.delayTime.setTargetAtTime(dottedEighth, this.ctx.currentTime, 0.06);
    }

    this.applyMasterFx(snapshot.fx);
    this.applyPerformanceFilters();
  }

  private applyPerformanceFilters(): void {
    if (!this.ctx || !this.snapshot) return;
    const now = this.ctx.currentTime;

    const radioActive = this.perfFx.radio || this.autoFx.radio;
    if (radioActive !== this.appliedRadio && this.radioFilter) {
      this.appliedRadio = radioActive;
      this.radioFilter.type = radioActive ? 'bandpass' : 'allpass';
      this.radioFilter.frequency.setTargetAtTime(radioActive ? 1350 : 1400, now, 0.02);
      this.radioFilter.Q.setTargetAtTime(radioActive ? 2.6 : 0.7, now, 0.02);
    }

    const stopActive = this.perfFx.tapeStop || this.autoFx.tapeStop;
    if (stopActive !== this.appliedTapeStop && this.warmthFilter && this.wobbleDelay) {
      this.appliedTapeStop = stopActive;
      if (stopActive) {
        this.tapePitchMultiplier = 0.62;
        this.warmthFilter.frequency.cancelScheduledValues(now);
        this.warmthFilter.frequency.setTargetAtTime(340, now, 0.14);
        this.wobbleDelay.delayTime.setTargetAtTime(0.045, now, 0.12);
      } else {
        this.tapePitchMultiplier = 1;
        this.wobbleDelay.delayTime.setTargetAtTime(0.006, now, 0.08);
        this.applyMasterFx(this.snapshot.fx);
      }
    }
  }

  private applyMasterFx(fx: MasterFxParams): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    if (this.warmthFilter && !this.appliedTapeStop) {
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
    this.autoFx = { tapeStop: false, radio: false, stutter: false };
    this.applyPerformanceFilters();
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

    if (this.snapshot.bpm <= 0) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
      return;
    }

    const lookahead = 0.1;
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      const stepToSchedule = this.currentStep;
      const stepDuration = 60 / this.snapshot.bpm / 4;
      const isOffBeat = stepToSchedule % 2 === 1;
      const swingOffset = isOffBeat ? stepDuration * this.snapshot.swing : 0;
      const scheduledTime = this.nextStepTime + swingOffset;

      const recordedFx = this.snapshot.fxSteps?.[stepToSchedule] || null;
      this.autoFx = {
        tapeStop: recordedFx === 'tapeStop',
        radio: recordedFx === 'radio',
        stutter: recordedFx === 'stutter',
      };
      this.applyPerformanceFilters();

      this.scheduleStep(stepToSchedule, scheduledTime);

      const delayMs = Math.max(0, (scheduledTime - this.ctx.currentTime) * 1000);
      window.setTimeout(() => {
        if (this.isPlaying) {
          this.emitStep(stepToSchedule);
        }
      }, delayMs);

      if (this.perfFx.stutter || this.autoFx.stutter) {
        if (this.perfFx.stutter) {
          this.nextStepTime += stepDuration * 0.5;
        } else {
          // Recorded stutter triggers a crisp double-hit on that step then advances
          this.scheduleStep(stepToSchedule, scheduledTime + stepDuration * 0.5);
          this.nextStepTime += stepDuration;
          this.currentStep = (this.currentStep + 1) % 16;
        }
      } else {
        this.nextStepTime += stepDuration;
        this.currentStep = (this.currentStep + 1) % 16;
      }
    }
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.snapshot || !this.ctx || !this.busInput) return;

    const { pattern, melody, synthLevel, subBass, levels, mutes, scale } = this.snapshot;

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
      if (subBass && chordMidis.length > 0) {
        this.triggerSubBass(time, chordMidis[0] - 12, levels.keys * 0.72);
      }
    }

    const stepNotes = melody?.[step];
    const sLevel = typeof synthLevel === 'number' ? synthLevel : 0.85;
    if (Array.isArray(stepNotes) && stepNotes.length > 0 && sLevel > 0.005) {
      const layerGain = (0.26 * sLevel) / Math.sqrt(stepNotes.length);
      stepNotes.forEach((note) => {
        this.triggerSynthVoice(time, note.midi, note.voice, layerGain);
      });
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
    lp.frequency.setValueAtTime(2600, time);
    lp.frequency.exponentialRampToValueAtTime(760, time + 1.15);

    // Lush breathing attack & longer atmospheric tail (Cold Smoke pad feel)
    chordGain.gain.setValueAtTime(0.001, time);
    chordGain.gain.linearRampToValueAtTime(0.24 * level, time + 0.045);
    chordGain.gain.exponentialRampToValueAtTime(0.001, time + 1.35);

    lp.connect(chordGain);
    chordGain.connect(this.busInput);
    if (this.melodicSend) {
      chordGain.connect(this.melodicSend);
    }

    midis.forEach((midi, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
      const detuneCents = (idx - 2) * 5.2;
      osc.frequency.setValueAtTime(midiToFreq(midi) * this.tapePitchMultiplier, time);
      osc.detune.setValueAtTime(detuneCents, time);

      const voiceGain = this.ctx.createGain();
      voiceGain.gain.value = (idx % 2 === 0 ? 1.0 : 0.45) / midis.length;

      osc.connect(voiceGain);
      voiceGain.connect(lp);
      osc.start(time);
      osc.stop(time + 1.4);
    });
  }

  private triggerSubBass(time: number, midi: number, level: number): void {
    if (!this.ctx || !this.busInput) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const freq = Math.max(36, midiToFreq(midi) * this.tapePitchMultiplier);
    osc.frequency.setValueAtTime(freq, time);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.38 * level, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.72);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.busInput);
    osc.start(time);
    osc.stop(time + 0.75);
  }

  private triggerSynthVoice(
    time: number,
    midi: number,
    voice: SynthVoiceId,
    gainScale: number
  ): void {
    if (!this.ctx || !this.busInput) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const freq = midiToFreq(midi) * this.tapePitchMultiplier;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';

    const osc2Gain = this.ctx.createGain();
    const env = this.ctx.createGain();

    if (voice === 'bell') {
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 3, time);
      osc2Gain.gain.value = 0.14;
      lp.frequency.setValueAtTime(4200, time);
      lp.frequency.exponentialRampToValueAtTime(1200, time + 0.55);
      env.gain.setValueAtTime(0.001, time);
      env.gain.linearRampToValueAtTime(gainScale * 0.95, time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.75);
    } else if (voice === 'lead') {
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 0.5, time);
      osc1.detune.setValueAtTime(-6, time);
      osc2.detune.setValueAtTime(6, time);
      osc2Gain.gain.value = 0.35;
      lp.frequency.setValueAtTime(2400, time);
      lp.frequency.exponentialRampToValueAtTime(680, time + 0.38);
      lp.Q.value = 2.2;
      env.gain.setValueAtTime(0.001, time);
      env.gain.linearRampToValueAtTime(gainScale * 0.85, time + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.52);
    } else if (voice === 'organ') {
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2, time);
      osc2Gain.gain.value = 0.55;
      lp.frequency.setValueAtTime(2900, time);
      env.gain.setValueAtTime(0.001, time);
      env.gain.linearRampToValueAtTime(gainScale * 0.9, time + 0.012);
      env.gain.setValueAtTime(gainScale * 0.82, time + 0.32);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.62);
    } else if (voice === 'pluck') {
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 1.005, time);
      osc2Gain.gain.value = 0.25;
      lp.frequency.setValueAtTime(4800, time);
      lp.frequency.exponentialRampToValueAtTime(420, time + 0.16);
      env.gain.setValueAtTime(0.001, time);
      env.gain.linearRampToValueAtTime(gainScale * 1.05, time + 0.004);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
    } else if (voice === '8bit') {
      osc1.type = 'square';
      osc2.type = 'square';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 0.5, time);
      osc2Gain.gain.value = 0.25;
      lp.frequency.setValueAtTime(4200, time);
      env.gain.setValueAtTime(0.001, time);
      env.gain.linearRampToValueAtTime(gainScale * 0.62, time + 0.003);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.34);
    } else {
      // rhodes
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2, time);
      osc1.detune.setValueAtTime(-4, time);
      osc2.detune.setValueAtTime(5, time);
      osc2Gain.gain.value = 0.22;
      lp.frequency.setValueAtTime(3200, time);
      lp.frequency.exponentialRampToValueAtTime(900, time + 0.45);
      env.gain.setValueAtTime(0.001, time);
      env.gain.linearRampToValueAtTime(gainScale, time + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.65);
    }

    osc1.connect(lp);
    osc2.connect(osc2Gain);
    osc2Gain.connect(lp);
    lp.connect(env);
    env.connect(this.busInput);
    if (this.melodicSend) {
      env.connect(this.melodicSend);
    }

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 0.78);
    osc2.stop(time + 0.78);
  }

  public playLiveNote(midi: number, voice?: SynthVoiceId): void {
    const ctx = this.ensureContext();
    const chosenVoice = voice || this.snapshot?.synthVoice || 'rhodes';
    const sLevel = typeof this.snapshot?.synthLevel === 'number' ? this.snapshot.synthLevel : 0.85;
    if (sLevel <= 0.005) return;
    this.triggerSynthVoice(ctx.currentTime, midi, chosenVoice, 0.28 * sLevel);
  }

  public async renderOfflineWav(snapshot: TapeSnapshot, loops = 4): Promise<Blob> {
    const sampleRate = 44100;
    const bpm = Math.max(40, snapshot.bpm || 84);
    const stepDuration = 60 / bpm / 4;
    const totalSteps = loops * 16;
    const musicDuration = totalSteps * stepDuration;
    const tailSeconds = 1.6;
    const totalDuration = musicDuration + tailSeconds;

    const offlineCtx = new OfflineAudioContext(
      2,
      Math.ceil(totalDuration * sampleRate),
      sampleRate
    );

    this.snapshot = snapshot;
    this.isPlaying = true;
    this.initGraph(offlineCtx);

    if (this.echoDelay) {
      const dottedEighth = Math.max(0.16, Math.min(0.85, (60 / bpm) * 0.75));
      this.echoDelay.delayTime.setValueAtTime(dottedEighth, 0);
    }
    if (this.warmthFilter) {
      const cutoff = 14000 * Math.pow(0.082, snapshot.fx.warmth);
      this.warmthFilter.frequency.setValueAtTime(cutoff, 0);
    }
    if (this.wobbleGain) {
      this.wobbleGain.gain.setValueAtTime(snapshot.fx.wobble * 0.0032, 0);
    }
    if (this.dustGain) {
      const dustVal = snapshot.fx.dust * 0.34;
      this.dustGain.gain.setValueAtTime(dustVal, 0);
      this.dustGain.gain.setValueAtTime(dustVal, musicDuration);
      this.dustGain.gain.linearRampToValueAtTime(0, musicDuration + 0.45);
    }
    if (this.rainGain) {
      const rainVal = snapshot.fx.rain * 0.42;
      this.rainGain.gain.setValueAtTime(rainVal, 0);
      this.rainGain.gain.setValueAtTime(rainVal, musicDuration);
      this.rainGain.gain.linearRampToValueAtTime(0, musicDuration + 0.55);
    }
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(snapshot.fx.volume * 0.92, 0);
    }

    for (let i = 0; i < totalSteps; i++) {
      const step = i % 16;
      const isOffBeat = step % 2 === 1;
      const swingOffset = isOffBeat ? stepDuration * snapshot.swing : 0;
      const time = 0.02 + i * stepDuration + swingOffset;

      const recordedFx = snapshot.fxSteps?.[step] || null;
      this.tapePitchMultiplier = recordedFx === 'tapeStop' ? 0.62 : 1;

      if (this.radioFilter) {
        if (recordedFx === 'radio') {
          this.radioFilter.type = 'bandpass';
          this.radioFilter.frequency.setValueAtTime(1350, time);
          this.radioFilter.Q.setValueAtTime(2.6, time);
        } else {
          this.radioFilter.type = 'allpass';
          this.radioFilter.frequency.setValueAtTime(1400, time);
          this.radioFilter.Q.setValueAtTime(0.7, time);
        }
      }

      this.scheduleStep(step, time);
      if (recordedFx === 'stutter') {
        this.scheduleStep(step, time + stepDuration * 0.5);
      }
    }

    const renderedBuffer = await offlineCtx.startRendering();
    return encodeAudioBufferToWav(renderedBuffer);
  }
}

function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // 16-bit
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function renderTapeToWav(snapshot: TapeSnapshot, loops = 4): Promise<Blob> {
  const offlineEngine = new TapeAudioEngine();
  return offlineEngine.renderOfflineWav(snapshot, loops);
}

export const audioEngine = new TapeAudioEngine();
