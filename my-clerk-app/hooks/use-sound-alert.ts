'use client'

import { useCallback } from 'react'

export function useSoundAlert() {
  const play = useCallback(() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const AudioCtx = (window as any).AudioContext ?? (window as any).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx() as AudioContext
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.18, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + 0.35)
      osc.onended = () => ctx.close()
    } catch {
      // autoplay blocked or AudioContext not available — silent fail
    }
  }, [])

  return { play }
}
