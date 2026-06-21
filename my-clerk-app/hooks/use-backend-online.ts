'use client'

import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

export function useBackendOnline() {
  const qc = useQueryClient()
  const [online, setOnline] = useState(true)

  useEffect(() => {
    const cache = qc.getQueryCache()

    function check() {
      const queries = cache.findAll({ queryKey: ['chats'] })
      const hasError = queries.some((q) => q.state.status === 'error')
      setOnline(!hasError)
    }

    const unsub = cache.subscribe(check)
    check()
    return unsub
  }, [qc])

  return online
}
