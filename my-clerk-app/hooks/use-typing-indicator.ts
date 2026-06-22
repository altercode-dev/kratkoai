'use client'

import { useState, useEffect, useRef } from 'react'

export function useTypingIndicator(isActive: boolean) {
  const [frame, setFrame] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!isActive) {
      if (intervalRef.current) clearInterval(intervalRef.current)
      setFrame(0)
      return
    }
    intervalRef.current = setInterval(() => {
      setFrame((f) => (f + 1) % 4)
    }, 400)
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [isActive])

  const dots = ['', '•', '• •', '• • •'][frame]
  return dots
}
