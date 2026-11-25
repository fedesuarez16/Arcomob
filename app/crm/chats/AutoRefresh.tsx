'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

// Vuelve a pedir los datos del server component cada N segundos (sin websockets: alcanza para un CRM interno).
export default function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter()
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh()
    }, seconds * 1000)
    return () => clearInterval(id)
  }, [router, seconds])
  return null
}
