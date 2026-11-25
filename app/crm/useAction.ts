'use client'

import { useState, useTransition } from 'react'
import type { ActionResult } from '@/lib/crm/action-result'

// Corre un server action que devuelve ActionResult, con estado "pendiente", error y aviso.
export function useAction() {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function run<T>(action: () => Promise<ActionResult<T>>, onSuccess?: (data: T) => void) {
    setError(null)
    setNotice(null)
    startTransition(async () => {
      try {
        const result = await action()
        if (result.ok) onSuccess?.(result.data)
        else setError(result.error)
      } catch {
        setError('No se pudo conectar con el servidor.')
      }
    })
  }

  return { run, isPending, error, notice, setNotice }
}
