// Gentle Web Audio chime for celebratory check-offs (no external audio files required)
let audioCtx: AudioContext | null = null

export function playCompletionChime(enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    if (!audioCtx) {
      audioCtx = new Ctx()
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume()
    }

    const now = audioCtx.currentTime
    const notes = [523.25, 659.25, 783.99] // C5 -> E5 -> G5 bright chime
    notes.forEach((freq, idx) => {
      if (!audioCtx) return
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, now + idx * 0.065)

      gain.gain.setValueAtTime(0.001, now + idx * 0.065)
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.065 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.24)

      osc.connect(gain)
      gain.connect(audioCtx.destination)
      osc.start(now + idx * 0.065)
      osc.stop(now + idx * 0.065 + 0.26)
    })
  } catch {
    // Gracefully ignore audio errors in headless or restricted environments
  }
}
