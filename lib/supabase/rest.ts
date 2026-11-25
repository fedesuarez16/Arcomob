// Cliente mínimo de PostgREST para Supabase.
// SOLO servidor: usa la service_role key, que ignora RLS. Nunca importar desde un componente cliente.

function supabaseConfig() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('Faltan las variables SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.')
  }
  return { url, key }
}

export async function supabaseFetch(path: string, init: RequestInit = {}) {
  const { url, key } = supabaseConfig()
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(`Supabase respondió ${res.status}: ${await res.text()}`)
  }
  return res
}

export async function supabaseJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await supabaseFetch(path, init)
  const text = await res.text()
  return (text ? JSON.parse(text) : null) as T
}

export function supabaseRpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  return supabaseJson<T>(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) })
}

// Valores para filtros PostgREST (`col=eq.<valor>`).
export const q = encodeURIComponent
