create table public.records (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid(),
  lat double precision not null,
  lng double precision not null,
  district text not null default '',
  municipality text not null default '',
  ward text not null default '',
  locality text not null default '',
  address text not null default '',
  cadastral_sheet text not null default '',
  parcel_no text not null default '',
  road_type text not null default '',
  road_width_ft numeric,
  market_rate numeric not null default 0,
  rate_unit text not null default 'aana',
  remarks text not null default '',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index records_status_idx on public.records(status);
grant select, insert, update on public.records to authenticated;
grant all on public.records to service_role;
alter table public.records enable row level security;

create policy "Signed-in users read active records" on public.records for select to authenticated
  using (status = 'active' or created_by = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Valuators create own records" on public.records for insert to authenticated
  with check (created_by = auth.uid() and (public.has_role(auth.uid(), 'valuator') or public.has_role(auth.uid(), 'admin')));
create policy "Creators and admins update records" on public.records for update to authenticated
  using (created_by = auth.uid() or public.has_role(auth.uid(), 'admin'))
  with check (created_by = auth.uid() or public.has_role(auth.uid(), 'admin'));

create or replace function public.records_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  if new.status is distinct from old.status and not public.has_role(auth.uid(), 'admin') then
    new.status := old.status; -- only admins can remove/restore
  end if;
  return new;
end; $$;
create trigger records_guard before update on public.records
  for each row execute function public.records_guard();

create table public.record_reports (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.records(id) on delete cascade,
  reporter_id uuid not null default auth.uid(),
  description text not null check (char_length(btrim(description)) >= 10),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.record_reports to authenticated;
grant all on public.record_reports to service_role;
alter table public.record_reports enable row level security;

create policy "Non-creators report records" on public.record_reports for insert to authenticated
  with check (reporter_id = auth.uid()
    and exists (select 1 from public.records r where r.id = record_id and r.created_by <> auth.uid()));
create policy "Reporters and admins read reports" on public.record_reports for select to authenticated
  using (reporter_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Admins resolve reports" on public.record_reports for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));