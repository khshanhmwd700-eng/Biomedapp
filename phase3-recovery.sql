-- Staging only, after phase3-staging.sql. In-database versions, not disaster recovery.
begin;
create schema if not exists biomed_internal;
revoke all on schema biomed_internal from public, anon, authenticated;
create table biomed_internal.versions(
 seq bigint generated always as identity primary key,
 item uuid not null references public.bio_items on delete cascade,
 author uuid not null references auth.users on delete cascade,
 saved timestamptz not null default clock_timestamp(), payload jsonb not null
);
create index versions_by_item on biomed_internal.versions(item,seq desc);
alter table biomed_internal.versions enable row level security;
revoke all on biomed_internal.versions from public,anon,authenticated;
create function biomed_internal.capture_version() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.state in ('private','published','hidden') then
  insert into biomed_internal.versions(item,author,payload) values(old.id,old.author,to_jsonb(old));
  delete from biomed_internal.versions where item=old.id and seq in
   (select seq from biomed_internal.versions where item=old.id order by seq desc offset 20);
 end if;
 return new;
end$$;
revoke all on function biomed_internal.capture_version() from public,anon,authenticated;
create trigger remember_version before update on public.bio_items for each row execute function biomed_internal.capture_version();

create function public.bio_versions(target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('seq',v.seq::text,'saved',v.saved,'title',v.payload->>'title','body',v.payload->>'body') order by v.seq desc),'[]'::jsonb)
 from biomed_internal.versions v join public.bio_items b on b.id=v.item
 where b.id=target and public.bio_rank() is not null and
 ((b.state='private' and b.author=auth.uid() and v.author=auth.uid() and v.payload->>'state'='private')
 or (public.bio_rank()='owner' and b.state in ('published','hidden','trash') and v.payload->>'state' in ('published','hidden')))
$$;
create function public.bio_restore(target uuid,version_id bigint,expected timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
declare live public.bio_items; v jsonb;
begin
 select * into strict live from public.bio_items where id=target for update;
 if expected is distinct from live.updated then raise exception 'stale version'; end if;
 if not exists(select from jsonb_array_elements(public.bio_versions(target)) e where e->>'seq'=version_id::text) then raise exception 'unavailable'; end if;
 select payload into strict v from biomed_internal.versions where item=target and seq=version_id;
 return public.bio_save(v||jsonb_build_object('updated',live.updated));
end$$;
revoke all on function public.bio_versions(uuid),public.bio_restore(uuid,bigint,timestamptz) from public,anon;
grant execute on function public.bio_versions(uuid),public.bio_restore(uuid,bigint,timestamptz) to authenticated;
commit;
