class PCM extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const target = Number(options?.processorOptions?.targetRate) || sampleRate;
    this.ratio = sampleRate / target;
    // Send 20 ms mono PCM16 blocks at the provider's expected sample rate.
    this.chunk = new Int16Array(Math.round(target / 50));
    this.offset = 0;
    this.pos = 0;
  }
  pushSample(sample) {
    this.chunk[this.offset++] = Math.max(-1, Math.min(1, sample)) * 32767;
    if (this.offset === this.chunk.length) {
      this.port.postMessage(this.chunk.slice().buffer);
      this.offset = 0;
    }
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel?.length) return true;
    if (this.ratio === 1) {
      for (const sample of channel) this.pushSample(sample);
      return true;
    }
    while (this.pos < channel.length) {
      const idx = Math.floor(this.pos);
      const frac = this.pos - idx;
      const a = channel[idx];
      const b = idx + 1 < channel.length ? channel[idx + 1] : a;
      this.pushSample(a + (b - a) * frac);
      this.pos += this.ratio;
    }
    this.pos -= channel.length;
    return true;
  }
}
registerProcessor("pcm", PCM);
