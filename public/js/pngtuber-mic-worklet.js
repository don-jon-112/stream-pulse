// Mengukur keras suara di thread audio, supaya tetap jalan saat tab manager ada di belakang
// (timer dan requestAnimationFrame diperlambat browser di tab tersembunyi).
class MicLevel extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sum = 0;
    this.count = 0;
  }

  process(inputs) {
    const channel = inputs[0][0];
    if (channel) {
      for (const sample of channel) this.sum += sample * sample;
      this.count += channel.length;
      if (this.count >= sampleRate / 30) { // kirim sekitar 30 kali per detik
        this.port.postMessage(Math.sqrt(this.sum / this.count));
        this.sum = 0;
        this.count = 0;
      }
    }
    return true;
  }
}

registerProcessor('mic-level', MicLevel);
