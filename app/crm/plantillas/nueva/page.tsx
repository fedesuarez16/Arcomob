import Link from 'next/link'
import { ArrowLeftIcon } from '../../icons'
import { PageTitle } from '../../ui'
import TemplateForm from './TemplateForm'

export default function NewTemplatePage() {
  return (
    <>
      <Link href="/crm/plantillas" className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 hover:text-neutral-900">
        <ArrowLeftIcon className="h-4 w-4" />
        Plantillas
      </Link>
      <div className="mt-3">
        <PageTitle title="Nueva plantilla" subtitle="Se manda a revisión de Meta. Cuando la aprueben, aparece para elegir en tus campañas." />
      </div>
      <TemplateForm />
    </>
  )
}
