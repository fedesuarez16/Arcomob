-- CRM ArcoMob: historial de conversaciones, campañas de WhatsApp, seguimientos automáticos y tareas.
-- Correr UNA vez en el SQL Editor del proyecto de Supabase de ArcoMob (ref dlgirojeovpunlnqsypq).
-- Es idempotente: se puede volver a correr sin romper nada.

create extension if not exists pgcrypto;

-- ─── Leads: marcas de actividad y baja ──────────────────────────────────────────
alter table public.leads
  add column if not exists last_inbound_at  timestamptz,  -- último mensaje del cliente
  add column if not exists last_outbound_at timestamptz,  -- último mensaje nuestro (bot, humano, campaña o seguimiento)
  add column if not exists opted_out boolean not null default false; -- pidió BAJA: no se le manda nada automático

-- ─── Campañas (antes que messages, porque messages la referencia) ──────────────
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'borrador'
    check (status in ('borrador', 'activa', 'pausada', 'finalizada')),
  daily_limit int not null default 50 check (daily_limit between 1 and 1000),
  send_days int[] not null default '{1,2,3,4,5}', -- 0 = domingo … 6 = sábado
  window_start time not null default '09:00',
  window_end time not null default '18:00',
  timezone text not null default 'America/Argentina/Buenos_Aires',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaign_steps (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  position int not null check (position >= 0),
  wait_days int not null default 0 check (wait_days >= 0), -- espera desde el paso anterior (se ignora en el paso 0)
  template_name text not null,
  template_language text not null default 'es',
  variables text[] not null default '{}', -- valores para {{1}}, {{2}}…; admiten {nombre}
  preview text,                            -- cuerpo de la plantilla, para mostrar y guardar en el historial
  unique (campaign_id, position)
);

create table if not exists public.campaign_contacts (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  status text not null default 'pendiente'
    check (status in ('pendiente', 'en_curso', 'respondio', 'completado', 'fallido', 'baja')),
  current_step int not null default 0, -- cantidad de pasos ya enviados
  next_send_at timestamptz default now(),
  last_sent_at timestamptz,
  replied_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  unique (campaign_id, lead_id)
);
create index if not exists campaign_contacts_due_idx on public.campaign_contacts (campaign_id, status, next_send_at);
create index if not exists campaign_contacts_lead_idx on public.campaign_contacts (lead_id, status);

-- ─── Seguimientos automáticos (A) ───────────────────────────────────────────────
create table if not exists public.followup_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default false,
  inactivity_hours int not null check (inactivity_hours >= 1),
  template_name text not null,
  template_language text not null default 'es',
  variables text[] not null default '{}',
  preview text,
  lead_statuses text[] not null default '{nuevo,contactado,presupuestado}',
  only_qualified boolean not null default true, -- solo leads calificados como pedido_nuevo
  send_days int[] not null default '{1,2,3,4,5,6}',
  window_start time not null default '09:00',
  window_end time not null default '20:00',
  timezone text not null default 'America/Argentina/Buenos_Aires',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─── Tareas (B) ─────────────────────────────────────────────────────────────────
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete cascade,
  title text not null,
  notes text,
  due_at timestamptz not null,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists tasks_pending_idx on public.tasks (done_at, due_at);

-- ─── Historial de mensajes ──────────────────────────────────────────────────────
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete set null,
  phone_number text not null,
  direction text not null check (direction in ('in', 'out')),
  sender text not null check (sender in ('cliente', 'bot', 'humano', 'campana', 'seguimiento')),
  body text not null default '',
  message_type text not null default 'text',
  wamid text,
  status text not null default 'enviado' check (status in ('recibido', 'enviado', 'fallido')),
  error text,
  campaign_id uuid references public.campaigns(id) on delete set null,
  followup_rule_id uuid references public.followup_rules(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists messages_lead_idx on public.messages (lead_id, created_at desc);
create index if not exists messages_phone_idx on public.messages (phone_number, created_at desc);
create index if not exists messages_campaign_idx on public.messages (campaign_id, created_at) where campaign_id is not null;
create index if not exists messages_followup_idx on public.messages (followup_rule_id, lead_id) where followup_rule_id is not null;
-- YCloud reintenta webhooks: el wamid evita guardar dos veces el mismo mensaje.
create unique index if not exists messages_wamid_key on public.messages (wamid) where wamid is not null;

-- ─── RLS: sin policies → solo la service_role (CRM y n8n) accede ────────────────
alter table public.messages          enable row level security;
alter table public.campaigns         enable row level security;
alter table public.campaign_steps    enable row level security;
alter table public.campaign_contacts enable row level security;
alter table public.followup_rules    enable row level security;
alter table public.tasks             enable row level security;

-- ─── log_message: punto ÚNICO de escritura del historial (n8n y CRM) ────────────
create or replace function public.log_message(
  p_phone text,
  p_direction text,
  p_sender text,
  p_body text,
  p_wamid text default null,
  p_message_type text default 'text',
  p_status text default null,
  p_error text default null,
  p_campaign_id uuid default null,
  p_followup_rule_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lead uuid;
  v_id uuid;
  v_status text := coalesce(p_status, case when p_direction = 'in' then 'recibido' else 'enviado' end);
begin
  select id into v_lead from leads where phone_number = p_phone limit 1;

  insert into messages (lead_id, phone_number, direction, sender, body, message_type, wamid, status, error, campaign_id, followup_rule_id)
  values (v_lead, p_phone, p_direction, p_sender, coalesce(p_body, ''), coalesce(nullif(p_message_type, ''), 'text'),
          nullif(p_wamid, ''), v_status, p_error, p_campaign_id, p_followup_rule_id)
  on conflict (wamid) where wamid is not null do nothing
  returning id into v_id;

  if v_id is null or v_lead is null then
    return v_id; -- duplicado, o lead todavía no creado (el trigger de leads lo vincula después)
  end if;

  if p_direction = 'in' then
    update leads
       set last_inbound_at = now(),
           opted_out = opted_out or coalesce(p_body, '') ~* '^\s*(baja|stop)\s*[.!]?\s*$'
     where id = v_lead;
    -- Como Instantly: si responde, se corta la secuencia de campaña.
    update campaign_contacts
       set status = 'respondio', replied_at = now(), next_send_at = null
     where lead_id = v_lead and status in ('pendiente', 'en_curso');
  elsif v_status <> 'fallido' then
    update leads set last_outbound_at = now() where id = v_lead;
  end if;

  return v_id;
end $$;

-- El bot crea el lead DESPUÉS de recibir el primer mensaje: vincular lo que quedó huérfano.
create or replace function public.link_orphan_messages() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update messages set lead_id = new.id where phone_number = new.phone_number and lead_id is null;
  update leads l
     set last_inbound_at  = (select max(created_at) from messages where lead_id = new.id and direction = 'in'),
         last_outbound_at = (select max(created_at) from messages where lead_id = new.id and direction = 'out' and status <> 'fallido')
   where l.id = new.id;
  return null;
end $$;

drop trigger if exists leads_link_orphan_messages on public.leads;
create trigger leads_link_orphan_messages
  after insert on public.leads
  for each row execute function public.link_orphan_messages();

-- ─── Vistas para el CRM ─────────────────────────────────────────────────────────
create or replace view public.crm_conversations with (security_invoker = true) as
select l.id as lead_id,
       l.phone_number,
       l.customer_name,
       l.status,
       l.qualification,
       l.opted_out,
       l.last_inbound_at,
       lm.body as last_body,
       lm.message_type as last_message_type,
       lm.direction as last_direction,
       lm.sender as last_sender,
       lm.created_at as last_at
  from public.leads l
  join lateral (
    select m.body, m.message_type, m.direction, m.sender, m.created_at
      from public.messages m
     where m.lead_id = l.id
     order by m.created_at desc
     limit 1
  ) lm on true
 where l.phone_number not like 'test-%';

create or replace view public.campaign_stats with (security_invoker = true) as
select c.id as campaign_id,
       count(cc.id) as total,
       count(cc.id) filter (where cc.status in ('pendiente', 'en_curso')) as activos,
       count(cc.id) filter (where cc.status = 'respondio') as respondieron,
       count(cc.id) filter (where cc.status = 'completado') as completados,
       count(cc.id) filter (where cc.status in ('fallido', 'baja')) as fallidos,
       (select count(*) from public.messages m where m.campaign_id = c.id and m.status = 'enviado') as enviados
  from public.campaigns c
  left join public.campaign_contacts cc on cc.campaign_id = c.id
 group by c.id;

-- ─── Inscribir leads en una campaña (filtros opcionales; null = todos) ──────────
create or replace function public.enroll_leads(
  p_campaign_id uuid,
  p_qualification text default null,
  p_status text default null,
  p_category text default null
) returns int
language plpgsql
security definer
set search_path = public
as $$
declare v_count int;
begin
  insert into campaign_contacts (campaign_id, lead_id)
  select p_campaign_id, l.id
    from leads l
   where not l.opted_out
     and l.phone_number not like 'test-%'
     and (p_qualification is null or l.qualification::text = p_qualification)
     and (p_status is null or l.status::text = p_status)
     and (p_category is null or l.category::text = p_category)
  on conflict (campaign_id, lead_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ─── Candidatos a seguimiento automático ────────────────────────────────────────
-- Un lead califica si: el cliente escribió alguna vez (desde que existe el historial),
-- nosotros hablamos último, pasaron N horas de silencio, esta regla no le escribió desde
-- su último mensaje, no está en una campaña activa y no pidió la baja.
create or replace function public.followup_candidates(p_rule_id uuid, p_limit int default 20)
returns table (lead_id uuid, phone_number text, customer_name text)
language sql
stable
security definer
set search_path = public
as $$
  select l.id, l.phone_number, l.customer_name
    from leads l
    join followup_rules r on r.id = p_rule_id and r.active
   where not l.opted_out
     and l.phone_number not like 'test-%'
     and l.status::text = any (r.lead_statuses)
     and (not r.only_qualified or l.qualification::text = 'pedido_nuevo')
     and l.last_inbound_at is not null
     and l.last_outbound_at >= l.last_inbound_at
     and l.last_outbound_at < now() - make_interval(hours => r.inactivity_hours)
     and not exists (
       select 1 from messages m
        where m.lead_id = l.id and m.followup_rule_id = r.id and m.created_at > l.last_inbound_at
     )
     and not exists (
       select 1 from campaign_contacts cc
        where cc.lead_id = l.id and cc.status in ('pendiente', 'en_curso')
     )
   order by l.last_outbound_at
   limit p_limit
$$;

-- Las funciones solo las llama la service_role.
revoke all on function public.log_message(text, text, text, text, text, text, text, text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.enroll_leads(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.followup_candidates(uuid, int) from public, anon, authenticated;
