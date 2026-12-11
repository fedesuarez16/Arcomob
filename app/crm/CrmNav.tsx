'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ChartIcon, ChatIcon, ClockIcon, CloseIcon, ExternalIcon, ListIcon, MegaphoneIcon, MenuIcon, TemplateIcon, UsersIcon } from './icons'

export const TABS = [
  { href: '/crm/dashboard', label: 'Dashboard', Icon: ChartIcon },
  { href: '/crm', label: 'Leads', Icon: UsersIcon, exact: true },
  { href: '/crm/chats', label: 'Chats', Icon: ChatIcon },
  { href: '/crm/listas', label: 'Listas', Icon: ListIcon },
  { href: '/crm/campanas', label: 'Campañas', Icon: MegaphoneIcon },
  { href: '/crm/plantillas', label: 'Plantillas', Icon: TemplateIcon },
  { href: '/crm/seguimientos', label: 'Seguimientos', Icon: ClockIcon },
]

// Isotipo de ArcoMob (aro rojo con el techo adentro), redibujado en SVG: el logo.png
// tiene el texto en blanco y no se ve sobre fondo claro.
function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <circle cx="20" cy="20" r="16.5" fill="none" stroke="#e1141e" strokeWidth="5" />
      <path d="M10.5 27.5 20 15.5l9.5 12" fill="none" stroke="#e1141e" strokeWidth="5.5" strokeLinejoin="round" />
    </svg>
  )
}

function Brand() {
  return (
    <Link href="/crm" className="flex items-center gap-3 px-2">
      <LogoMark />
      <div className="leading-none">
        <p className="text-[15px] font-semibold tracking-[0.18em] text-neutral-900">ARCOMOB</p>
        <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-neutral-400">CRM</p>
      </div>
    </Link>
  )
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <nav className="flex flex-col gap-1">
      {TABS.map(({ href, label, Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
              active
                ? 'bg-neutral-100 font-semibold text-neutral-900'
                : 'font-medium text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900'
            }`}
          >
            {active && <span className="absolute -left-4 inset-y-1.5 w-1 rounded-r-full bg-brand-600" />}
            <Icon className={`h-5 w-5 ${active ? 'text-brand-600' : 'text-neutral-400 group-hover:text-neutral-600'}`} />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col px-4 py-6">
      <Brand />
      <div className="my-6 h-px bg-neutral-100" />
      <NavLinks onNavigate={onNavigate} />
      <a
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-auto flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-neutral-400 hover:bg-neutral-50 hover:text-neutral-700"
      >
        <ExternalIcon className="h-4 w-4" />
        Ver sitio web
      </a>
    </div>
  )
}

export default function CrmSidebar() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  useEffect(() => setOpen(false), [pathname])

  return (
    <>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-neutral-200 bg-white md:block">
        <SidebarBody />
      </aside>

      {/* Mobile: barra superior + drawer */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3 md:hidden">
        <Brand />
        <button onClick={() => setOpen(true)} aria-label="Abrir menú" className="rounded-lg p-2 text-neutral-600 hover:bg-neutral-100">
          <MenuIcon />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-neutral-900/30 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-2xl">
            <button
              onClick={() => setOpen(false)}
              aria-label="Cerrar menú"
              className="absolute right-3 top-6 rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100"
            >
              <CloseIcon />
            </button>
            <SidebarBody onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
    </>
  )
}
