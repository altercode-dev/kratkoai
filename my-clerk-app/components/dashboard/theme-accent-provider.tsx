'use client'

import { useEffect } from 'react'
import { useStore } from '@/stores/ui'

export function ThemeAccentProvider() {
  const accentColor = useStore((s) => s.accentColor)

  useEffect(() => {
    document.documentElement.style.setProperty('--kr-accent', accentColor)
  }, [accentColor])

  return null
}
