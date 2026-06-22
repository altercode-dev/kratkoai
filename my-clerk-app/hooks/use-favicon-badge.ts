'use client'

import { useEffect, useRef } from 'react'

export function useFaviconBadge(hasUnread: boolean) {
  const originalHrefRef = useRef<string | null>(null)

  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
      ?? (() => {
        const el = document.createElement('link')
        el.rel = 'icon'
        document.head.appendChild(el)
        return el
      })()

    if (!originalHrefRef.current) {
      originalHrefRef.current = link.href || '/favicon.ico'
    }

    if (!hasUnread) {
      link.href = originalHrefRef.current
      return
    }

    // Draw a 32x32 favicon with a red dot badge
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      ctx.drawImage(img, 0, 0, 32, 32)
      // Red dot in top-right
      ctx.beginPath()
      ctx.arc(26, 6, 7, 0, Math.PI * 2)
      ctx.fillStyle = '#ff4d6a'
      ctx.fill()
      ctx.strokeStyle = '#0a0c10'
      ctx.lineWidth = 2
      ctx.stroke()
      link.href = canvas.toDataURL('image/png')
    }
    img.onerror = () => {
      // Fallback: draw a plain red circle favicon
      ctx.fillStyle = '#0a0c10'
      ctx.fillRect(0, 0, 32, 32)
      ctx.beginPath()
      ctx.arc(26, 6, 7, 0, Math.PI * 2)
      ctx.fillStyle = '#ff4d6a'
      ctx.fill()
      link.href = canvas.toDataURL('image/png')
    }
    img.src = originalHrefRef.current

    return () => {
      if (originalHrefRef.current) link.href = originalHrefRef.current
    }
  }, [hasUnread])
}
