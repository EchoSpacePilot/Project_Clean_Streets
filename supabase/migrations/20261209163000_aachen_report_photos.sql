insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('aachen-report-photos', 'aachen-report-photos', false, 10485760, array['image/jpeg']);

create table public.aachen_report_photos (
  storage_path text primary key,
  report_key text not null check (report_key ~ '^[0-9a-f]{64}$'),
  latitude numeric(4,2) not null check (latitude between 50.6 and 51),
  longitude numeric(3,2) not null check (longitude between 5.9 and 6.4),
  topics text[] not null check (cardinality(topics) between 1 and 2 and topics <@ array['muell', 'verschmutzung']),
  description text not null check (
    description ~ '^Gemeldete(r Müll| Verschmutzung|r Müll und Verschmutzung) im öffentlichen Raum\.( Genannt: (Sperrmüll|Elektroschrott|Autoreifen|Müllsäcke|Glasscherben|Hundekot)(, (Sperrmüll|Elektroschrott|Autoreifen|Müllsäcke|Glasscherben|Hundekot)){0,5}\.)?$'
  ),
  byte_size integer not null check (byte_size between 1 and 10485760),
  imported_at timestamptz not null default now(),
  check (storage_path ~ ('^' || report_key || '/[0-9a-f]{64}\.jpg$'))
);

create index aachen_report_photos_report_key_idx on public.aachen_report_photos (report_key);

alter table public.aachen_report_photos enable row level security;
revoke all on public.aachen_report_photos from public, anon, authenticated;
grant select, insert, update on public.aachen_report_photos to service_role;
