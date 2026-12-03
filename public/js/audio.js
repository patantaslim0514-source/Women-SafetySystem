(function () {
  'use strict';

  class SafetyAudio {
    constructor() {
      this.ctx = null;
      this.sirenInterval = null;
      this.sirenOsc = null;
      this.sirenGain = null;
      this.ringInterval = null;
      this.isSirenPlaying = false;
      this.isRinging = false;
    }

    ensureContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    startSiren() {
      if (this.isSirenPlaying) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(780, ctx.currentTime);
      gain.gain.setValueAtTime(0.32, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      let high = true;
      this.sirenInterval = setInterval(() => {
        if (!this.ctx || !this.sirenOsc) return;
        const targetFreq = high ? 1240 : 720;
        this.sirenOsc.frequency.exponentialRampToValueAtTime(targetFreq, this.ctx.currentTime + 0.28);
        high = !high;
      }, 320);

      this.sirenOsc = osc;
      this.sirenGain = gain;
      this.isSirenPlaying = true;
    }

    stopSiren() {
      if (this.sirenInterval) {
        clearInterval(this.sirenInterval);
        this.sirenInterval = null;
      }
      if (this.sirenOsc) {
        try {
          this.sirenOsc.stop();
          this.sirenOsc.disconnect();
        } catch (_err) {}
        this.sirenOsc = null;
      }
      if (this.sirenGain) {
        try {
          this.sirenGain.disconnect();
        } catch (_err) {}
        this.sirenGain = null;
      }
      this.isSirenPlaying = false;
    }

    startRingtone() {
      if (this.isRinging) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.isRinging = true;

      const playChime = () => {
        if (!this.isRinging || !this.ctx) return;
        const now = this.ctx.currentTime;
        const notes = [880, 1108.73, 880, 1108.73];
        notes.forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.14);
          gain.gain.setValueAtTime(0.001, now + idx * 0.14);
          gain.gain.exponentialRampToValueAtTime(0.2, now + idx * 0.14 + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.12);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now + idx * 0.14);
          osc.stop(now + idx * 0.14 + 0.13);
        });
        if (navigator.vibrate) {
          navigator.vibrate([250, 150, 250]);
        }
      };

      playChime();
      this.ringInterval = setInterval(playChime, 2000);
    }

    stopRingtone() {
      this.isRinging = false;
      if (this.ringInterval) {
        clearInterval(this.ringInterval);
        this.ringInterval = null;
      }
      if (navigator.vibrate) {
        navigator.vibrate(0);
      }
    }
  }

  window.SafetyAudio = new SafetyAudio();
})();
