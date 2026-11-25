import { NextResponse, type NextRequest } from 'next/server'
import { runCampaigns, runFollowups } from '@/lib/crm/engine'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Lo llama un Schedule de n8n (o Vercel Cron) cada ~10 min con `Authorization: Bearer <CRON_SECRET>`.
// Fuera de /crm, así que no pasa por el Basic Auth del middleware: el secreto es la única puerta.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    return NextResponse.json({ error: 'CRON_SECRET no configurado.' }, { status: 503 })
  }
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  try {
    const now = new Date()
    const campaigns = await runCampaigns(now)
    const followups = await runFollowups(now)
    return NextResponse.json({ ok: true, ranAt: now.toISOString(), campaigns, followups })
  } catch (e) {
    console.error('cron/crm: falló la corrida', e)
    return NextResponse.json({ error: 'Falló la corrida del CRM.' }, { status: 500 })
  }
}
