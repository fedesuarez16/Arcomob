// Carga las plantillas aprobadas de YCloud sin tirar la página si YCloud falla:
// en ese caso los formularios permiten escribir el nombre de la plantilla a mano.
import { listApprovedTemplates } from '@/lib/crm/ycloud'
import type { WhatsAppTemplate } from '@/lib/crm/types'

export async function loadTemplates(): Promise<{ templates: WhatsAppTemplate[]; templatesError: string | null }> {
  try {
    return { templates: await listApprovedTemplates(), templatesError: null }
  } catch (e) {
    console.error('CRM: no se pudieron cargar las plantillas de YCloud', e)
    return { templates: [], templatesError: 'No se pudieron cargar las plantillas de YCloud. Podés escribir el nombre a mano.' }
  }
}
