import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getList } from '@/lib/crm/lists'
import { getCampaignsWithStats } from '@/lib/crm/repository'
import { ArrowLeftIcon } from '../../icons'
import { PageTitle } from '../../ui'
import ListDetail from './ListDetail'

export const dynamic = 'force-dynamic'

export default async function ListPage({ params }: { params: { id: string } }) {
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound()
  const [data, campaigns] = await Promise.all([getList(params.id), getCampaignsWithStats().catch(() => [])])
  if (!data) notFound()

  return (
    <>
      <Link href="/crm/listas" className="mb-4 inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeftIcon className="h-4 w-4" />
        Listas
      </Link>
      <PageTitle title={data.list.name} subtitle={`${data.list.member_count} ${data.list.member_count === 1 ? 'contacto' : 'contactos'}`} />
      <ListDetail
        list={data.list}
        members={data.members}
        campaigns={campaigns.filter((c) => c.status !== 'finalizada').map((c) => ({ id: c.id, name: c.name, status: c.status }))}
      />
    </>
  )
}
