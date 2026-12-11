-- Listas de contactos: grupos de leads armados a mano (ej: "Consultaron por revestimiento")
-- para inscribirlos de una en una campaña. Cada miembro guarda una nota (qué pidió, en qué quedó).
-- Correr en el SQL Editor del proyecto de Supabase de ArcoMob (ref dlgirojeovpunlnqsypq). Idempotente.

create table if not exists public.contact_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table if not exists public.contact_list_members (
  list_id uuid not null references public.contact_lists(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  note text,
  added_at timestamptz not null default now(),
  primary key (list_id, lead_id)
);
create index if not exists contact_list_members_lead_idx on public.contact_list_members (lead_id);

-- Igual que el resto del CRM: solo service_role (CRM y n8n). anon/authenticated sin acceso.
alter table public.contact_lists enable row level security;
alter table public.contact_list_members enable row level security;
grant select, insert, update, delete on public.contact_lists, public.contact_list_members to service_role;
