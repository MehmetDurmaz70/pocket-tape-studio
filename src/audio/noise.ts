export function createWhiteNoiseBuffer(ctx: BaseAudioContext, seconds = 2): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function createVinylCrackleBuffer(ctx: BaseAudioContext, seconds = 6): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  let pink = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    pink = 0.96 * pink + 0.04 * white;
    let sample = pink * 0.14;

    const r = Math.random();
    if (r < 0.00038) {
      sample += (Math.random() * 2 - 1) * 0.95;
    } else if (r < 0.0022) {
      sample += (Math.random() * 2 - 1) * 0.28;
    }

    data[i] = Math.max(-1, Math.min(1, sample));
  }
  return buffer;
}

export function createRainBuffer(ctx: BaseAudioContext, seconds = 8): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;

      // Soft droplet modulation
      const drop = Math.random() < 0.0006 ? (Math.random() * 0.25) : 0;
      data[i] = Math.max(-1, Math.min(1, pink + drop));
    }
  }
  return buffer;
}

export function createReverbImpulse(
  ctx: BaseAudioContext,
  seconds = 2.4,
  decay = 2.6
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decay);
      const white = Math.random() * 2 - 1;
      // Gentle warm damping on the reverb tail
      lp = lp * 0.62 + white * 0.38;
      data[i] = lp * env;
    }
  }
  return buffer;
}
