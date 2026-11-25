-- Temperatura comercial del lead (frío / tibio / caliente), la marca el equipo desde el CRM.
-- Correr en el SQL Editor del proyecto de Supabase de ArcoMob (ref dlgirojeovpunlnqsypq).
-- Todos arrancan en 'frio'. Idempotente.

alter table public.leads
  add column if not exists temperature text not null default 'frio'
    check (temperature in ('frio', 'tibio', 'caliente'));

-- Por si la columna ya existía como nullable (versión anterior de esta migración).
alter table public.leads alter column temperature set default 'frio';
update public.leads set temperature = 'frio' where temperature is null;
alter table public.leads alter column temperature set not null;

create index if not exists leads_temperature_idx on public.leads (temperature);
