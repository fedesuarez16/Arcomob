import type { Metadata } from 'next'
import CrmSidebar from './CrmNav'
import CrmTopbar from './CrmTopbar'

export const metadata: Metadata = {
  title: 'CRM · ArcoMob',
  robots: { index: false, follow: false },
}

export default function CrmLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 antialiased md:flex">
      <CrmSidebar />
      <main className="min-w-0 flex-1">
        <CrmTopbar />
        <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</div>
      </main>
    </div>
  )
}
