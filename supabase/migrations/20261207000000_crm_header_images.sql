-- Imágenes de encabezado en plantillas de WhatsApp.
-- Correr en el SQL Editor del proyecto de Supabase de ArcoMob (ref dlgirojeovpunlnqsypq). Idempotente.

-- URL pública de la imagen que se manda en cada envío (Meta no la guarda). null = plantilla sin imagen.
alter table public.campaign_steps add column if not exists header_image_url text;
alter table public.followup_rules add column if not exists header_image_url text;

-- Bucket público para las imágenes: Meta/WhatsApp necesitan descargarlas por URL.
-- Solo se sube desde el servidor con la service_role (el CRM), por eso no hay policies de escritura.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('crm-media', 'crm-media', true, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
