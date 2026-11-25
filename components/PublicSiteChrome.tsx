'use client'

import { usePathname } from 'next/navigation'

// Footer y botón de WhatsApp son del sitio público: el CRM interno tiene su propio layout.
export default function PublicSiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (pathname?.startsWith('/crm')) return null
  return <>{children}</>
}
