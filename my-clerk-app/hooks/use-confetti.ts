'use client'

import { useCallback } from 'react'

const COLORS = ['#00e5ff', '#00c48c', '#7b5ea7', '#f5c542', '#ff8c42']

export function useConfetti() {
  const fire = useCallback(() => {
    if (typeof window === 'undefined') return

    const canvas = document.createElement('canvas')
    canvas.style.cssText =
      'position:fixed;top:0;left:0;width:100vw;height:100vh;pointer-events:none;z-index:99999'
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight
    document.body.appendChild(canvas)

    const ctx = canvas.getContext('2d')
    if (!ctx) { document.body.removeChild(canvas); return }

    type Particle = {
      x: number; y: number; vx: number; vy: number
      r: number; color: string; angle: number; spin: number
    }

    const particles: Particle[] = Array.from({ length: 110 }, () => ({
      x: canvas.width * 0.3 + Math.random() * canvas.width * 0.4,
      y: canvas.height * 0.3 + Math.random() * canvas.height * 0.1,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.7) * 9,
      r: Math.random() * 5 + 3,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.25,
    }))

    const GRAVITY = 0.18
    const MAX = 120
    let frame = 0

    function draw() {
      ctx!.clearRect(0, 0, canvas.width, canvas.height)
      const alpha = Math.max(0, 1 - frame / MAX)
      particles.forEach((p) => {
        p.vy += GRAVITY
        p.x += p.vx
        p.y += p.vy
        p.angle += p.spin
        ctx!.save()
        ctx!.globalAlpha = alpha
        ctx!.fillStyle = p.color
        ctx!.translate(p.x, p.y)
        ctx!.rotate(p.angle)
        ctx!.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2)
        ctx!.restore()
      })
      frame++
      if (frame < MAX) {
        requestAnimationFrame(draw)
      } else {
        if (document.body.contains(canvas)) document.body.removeChild(canvas)
      }
    }
    requestAnimationFrame(draw)
  }, [])

  return { fire }
}
