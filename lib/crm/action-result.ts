// Resultado de los server actions del CRM. En producción Next oculta el mensaje de cualquier
// error lanzado en un server action, así que los errores pensados para el usuario se DEVUELVEN.

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string }

// Error con mensaje apto para mostrar (validaciones, reglas de negocio).
export class UserError extends Error {}

export async function toResult<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() }
  } catch (e) {
    // redirect()/notFound() de Next se implementan con un throw: hay que dejarlos pasar.
    const digest = (e as { digest?: unknown } | null)?.digest
    if (typeof digest === 'string' && (digest.startsWith('NEXT_REDIRECT') || digest === 'NEXT_NOT_FOUND')) throw e
    if (e instanceof UserError) return { ok: false, error: e.message }
    console.error('CRM: falló un server action', e)
    return { ok: false, error: 'Algo falló del lado del servidor. Probá de nuevo.' }
  }
}
