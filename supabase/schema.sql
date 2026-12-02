-- Grama: cloud copy of each person's diary.
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to run again: every statement replaces or skips what already exists.

create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  data jsonb check (data is null or pg_column_size(data) <= 262144),
  client_updated bigint not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists records_user_updated on public.records (user_id, updated_at);

alter table public.records enable row level security;

-- Each person reads and writes only their own rows.
drop policy if exists "own records: read" on public.records;
create policy "own records: read" on public.records for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "own records: insert" on public.records;
create policy "own records: insert" on public.records for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "own records: update" on public.records;
create policy "own records: update" on public.records for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own records: delete" on public.records;
create policy "own records: delete" on public.records for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.records from anon;
grant select, insert, update, delete on public.records to authenticated;

-- The server stamps updated_at itself so a phone with a wrong clock cannot hide a change from others.
create or replace function public.records_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
for each row execute function public.records_touch();

-- Saves a batch of records. A row is replaced only by a newer change, so an old phone never undoes a recent edit.
create or replace function public.push_records(rows jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.records (user_id, id, data, client_updated)
  select auth.uid(), row->>'id', row->'data', (row->>'client_updated')::bigint
  from jsonb_array_elements(rows) as row
  where auth.uid() is not null
  on conflict (user_id, id) do update
    set data = excluded.data, client_updated = excluded.client_updated
    where public.records.client_updated <= excluded.client_updated;
$$;

revoke all on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;

-- Deletes the signed-in person's account and, through the cascade, every record they saved.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
