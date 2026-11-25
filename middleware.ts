import { NextResponse, type NextRequest } from 'next/server'

// Basic Auth para el CRM (/crm y sus server actions, que hacen POST a /crm).
// Si faltan las credenciales, el CRM queda CERRADO (fail closed), nunca abierto.
export function middleware(req: NextRequest) {
  const user = process.env.CRM_USER
  const pass = process.env.CRM_PASSWORD
  if (!user || !pass) {
    return new NextResponse('CRM no configurado.', { status: 503 })
  }

  const header = req.headers.get('authorization')
  if (header?.startsWith('Basic ')) {
    try {
      const [u, ...rest] = atob(header.slice(6)).split(':')
      if (safeEqual(u, user) && safeEqual(rest.join(':'), pass)) {
        return NextResponse.next()
      }
    } catch {
      // header mal formado → 401
    }
  }

  return new NextResponse('Autenticación requerida.', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="CRM ArcoMob", charset="UTF-8"' },
  })
}

// Comparación en tiempo constante para no filtrar info por timing.
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export const config = {
  matcher: ['/crm/:path*'],
}
