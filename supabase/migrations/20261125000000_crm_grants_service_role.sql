-- Permisos para el CRM. Correr DESPUÉS de 20261124000000_crm_chats_campanas_seguimientos.sql.
-- Por qué: los proyectos nuevos de Supabase no otorgan permisos automáticos sobre tablas nuevas
-- de `public` a los roles de la API, y el `revoke all ... from public` de las funciones también
-- le sacaba el EXECUTE a service_role. Solo se otorga a service_role (CRM y n8n);
-- anon y authenticated siguen SIN acceso. Idempotente.

grant usage on schema public to service_role;

grant select, insert, update, delete on
  public.messages,
  public.campaigns,
  public.campaign_steps,
  public.campaign_contacts,
  public.followup_rules,
  public.tasks
to service_role;

grant select on public.crm_conversations, public.campaign_stats to service_role;

grant execute on function
  public.log_message(text, text, text, text, text, text, text, text, uuid, uuid),
  public.enroll_leads(uuid, text, text, text),
  public.followup_candidates(uuid, int)
to service_role;
