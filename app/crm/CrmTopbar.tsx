'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { TABS } from './CrmNav'
import { ExternalIcon } from './icons'

const today = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'America/Argentina/Buenos_Aires',
})

// Barra superior de escritorio. En mobile ya hay una barra con la marca y el menú (CrmNav).
export default function CrmTopbar() {
  const pathname = usePathname()
  const tab = TABS.find((t) => (t.exact ? pathname === t.href : pathname.startsWith(t.href)))

  return (
    <header className="sticky top-0 z-20 hidden h-14 items-center justify-between border-b border-neutral-200 bg-white/80 px-6 backdrop-blur md:flex lg:px-10">
      <nav aria-label="Ubicación" className="flex items-center gap-2 text-sm">
        <Link href="/crm/dashboard" className="text-neutral-400 hover:text-neutral-700">
          CRM
        </Link>
        {tab && (
          <>
            <span className="text-neutral-300">/</span>
            <span className="flex items-center gap-2 font-semibold text-neutral-900">
              <tab.Icon className="h-4 w-4 text-brand-600" />
              {tab.label}
            </span>
          </>
        )}
      </nav>

      <div className="flex items-center gap-4">
        <span suppressHydrationWarning className="text-xs capitalize text-neutral-500">{today.format(new Date())}</span>
        <span className="h-4 w-px bg-neutral-200" />
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900"
        >
          <ExternalIcon className="h-4 w-4" />
          Ver sitio web
        </a>
      </div>
    </header>
  )
}
