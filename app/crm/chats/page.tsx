import Link from 'next/link'
import { getLead } from '@/lib/leads/repository'
import { getConversations, getMessages } from '@/lib/crm/repository'
import { canSendFreeText } from '@/lib/crm/schedule'
import type { Conversation, Message } from '@/lib/crm/types'
import type { Lead } from '@/lib/leads/types'
import { ChatIcon, ClockIcon } from '../icons'
import { loadTemplates } from '../templates'
import { Avatar, Badge, ErrorBox, cardClass } from '../ui'
import AutoRefresh from './AutoRefresh'
import Composer from './Composer'
import ConversationList from './ConversationList'
import MessageThread from './MessageThread'

export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f-]{36}$/i

export default async function ChatsPage({ searchParams }: { searchParams: { lead?: string } }) {
  let conversations: Conversation[] = []
  let lead: Lead | null = null
  let messages: Message[] = []
  let error: string | null = null

  try {
    conversations = await getConversations()
    const leadId = UUID_RE.test(searchParams.lead ?? '') ? searchParams.lead! : conversations[0]?.lead_id
    if (leadId) [lead, messages] = await Promise.all([getLead(leadId), getMessages(leadId)])
  } catch (e) {
    console.error('CRM: no se pudieron cargar los chats', e)
    error = 'No se pudieron cargar los chats. ¿Corriste la migración del CRM en Supabase?'
  }

  if (error) return <ErrorBox message={error} />

  const freeText = lead ? canSendFreeText(lead.last_inbound_at, new Date()) : false
  const { templates, templatesError } = lead && !freeText ? await loadTemplates() : { templates: [], templatesError: null }

  return (
    <div
      className={`${cardClass} grid h-[calc(100vh-7rem)] min-h-[34rem] grid-cols-1 overflow-hidden md:h-[calc(100vh-4rem)] md:grid-cols-[22rem_1fr]`}
    >
      <AutoRefresh seconds={15} />
      <ConversationList conversations={conversations} selectedId={lead?.id ?? null} />

      <section className="flex min-h-0 flex-col">
        {lead ? (
          <>
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-5 py-3">
              <div className="flex items-center gap-3">
                <Avatar name={lead.customer_name || lead.phone_number} />
                <div>
                  <p className="font-semibold text-neutral-900">{lead.customer_name || 'Sin nombre'}</p>
                  <a
                    href={`https://wa.me/${lead.phone_number.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-neutral-500 hover:text-brand-600"
                  >
                    {lead.phone_number}
                  </a>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-neutral-50 capitalize text-neutral-700">{lead.status}</Badge>
                {lead.opted_out && <Badge className="bg-brand-50 text-brand-700">Pidió la baja</Badge>}
                <Badge className={freeText ? 'bg-neutral-900 text-white' : 'bg-white text-neutral-500 ring-neutral-200'}>
                  {freeText ? 'Ventana de 24 hs abierta' : 'Solo plantillas'}
                </Badge>
                <Link
                  href={`/crm/seguimientos?lead=${lead.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-neutral-600 ring-1 ring-inset ring-neutral-300 hover:bg-neutral-50"
                >
                  <ClockIcon className="h-3.5 w-3.5" />
                  Crear tarea
                </Link>
              </div>
            </header>
            <MessageThread messages={messages} />
            <Composer key={lead.id} leadId={lead.id} freeText={freeText} templates={templates} templatesError={templatesError} />
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
              <ChatIcon className="h-7 w-7" />
            </span>
            <p className="font-semibold text-neutral-900">Todavía no hay conversaciones</p>
            <p className="max-w-sm text-sm text-neutral-500">Aparecen acá a medida que los clientes escriben al WhatsApp.</p>
          </div>
        )}
      </section>
    </div>
  )
}
