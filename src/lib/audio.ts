type Tone = {
  osc: OscillatorType
  from: number
  to: number
  gain: number
  attack: number
  release: number
  delay: number
}

function tone(ctx: AudioContext, toneSpec: Tone, destination: AudioNode) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const start = ctx.currentTime + toneSpec.delay
  osc.type = toneSpec.osc
  osc.frequency.setValueAtTime(toneSpec.from, start)
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, toneSpec.to), start + toneSpec.release)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(toneSpec.gain, start + toneSpec.attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + toneSpec.release)
  osc.connect(gain)
  gain.connect(destination)
  osc.start(start)
  osc.stop(start + toneSpec.release + 0.02)
}

export function createSfx() {
  let ctx: AudioContext | null = null

  const context = () => {
    if (!ctx) {
      const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null
      ctx = new AudioCtx()
    }
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }
    return ctx
  }

  return {
    playOpen() {
      const audio = context()
      if (!audio) return
      try {
        const master = audio.createGain()
        master.gain.value = 0.7
        master.connect(audio.destination)
        tone(audio, { osc: 'sine', from: 180, to: 540, gain: 0.08, attack: 0.015, release: 0.18, delay: 0 }, master)
        tone(audio, { osc: 'triangle', from: 660, to: 640, gain: 0.045, attack: 0.02, release: 0.42, delay: 0.08 }, master)
        tone(audio, { osc: 'sine', from: 990, to: 880, gain: 0.03, attack: 0.02, release: 0.5, delay: 0.16 }, master)
      } catch {
        // Autoplay or a missing audio device should never block unboxing.
      }
    },
    playToggle() {
      const audio = context()
      if (!audio) return
      try {
        tone(audio, { osc: 'sine', from: 520, to: 760, gain: 0.04, attack: 0.01, release: 0.16, delay: 0 }, audio.destination)
      } catch {
        // Ignore toggle chimes the browser refuses to play.
      }
    },
  }
}
