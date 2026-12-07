// Subida a Supabase Storage. SOLO servidor: usa la service_role key.

export async function uploadPublicFile(bucket: string, path: string, body: Blob, contentType: string): Promise<string> {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Faltan las variables SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.')

  const objectPath = path.split('/').map(encodeURIComponent).join('/')
  const res = await fetch(`${url}/storage/v1/object/${bucket}/${objectPath}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': contentType, 'x-upsert': 'false' },
    body,
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`Supabase Storage respondió ${res.status}: ${await res.text()}`)
  return `${url}/storage/v1/object/public/${bucket}/${objectPath}`
}
