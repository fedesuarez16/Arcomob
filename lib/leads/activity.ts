// Lógica pura de "actividad" de un lead. Sin dependencias de servidor.

type WithActivity = { created_at: string; last_message_at: string | null }

export function lastActivity(lead: WithActivity): string {
  return lead.last_message_at ?? lead.created_at
}

// Arriba el que habló más recientemente, aunque el lead se haya creado hace meses.
export function sortByActivity<T extends WithActivity>(leads: T[]): T[] {
  return [...leads].sort((a, b) => (lastActivity(a) < lastActivity(b) ? 1 : lastActivity(a) > lastActivity(b) ? -1 : 0))
}

// "Entró en el período": se creó dentro del rango (to es exclusivo). Es lo que miden los gráficos.
export function createdWithin(lead: WithActivity, range: { from: Date | null; to: Date }): boolean {
  const at = new Date(lead.created_at).getTime()
  return (!range.from || at >= range.from.getTime()) && at < range.to.getTime()
}
