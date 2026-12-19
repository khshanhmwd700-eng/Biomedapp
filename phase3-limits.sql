-- Apply after phase3-access.sql. No new classroom data structures.
begin;
create function public.bio_available(sec text) returns boolean language sql stable security definer set search_path='' as $$
 select sec is not null and (public.bio_rank() is not distinct from 'owner' or not exists(
 select from public.bio_items b where ((b.kind='settings' and b.section=sec) or (b.kind='section' and b.id::text=sec))
 and ((b.state='hidden' or b.state='trash' and b.kind='section') or
 (b.state='published' and coalesce(b.meta->>'availability','متاح')<>'متاح'))))
$$;
revoke all on function public.bio_available(text) from public;
grant execute on function public.bio_available(text) to authenticated,anon;
create policy bio_section_status on public.bio_items as restrictive for select using (
 state='private' or kind='settings' or public.bio_available(section) or public.bio_can(section,'manage')
);
create function biomed_internal.require_available() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='personal' then return new; end if;
 if new.kind in ('settings','section') then
  if new.meta ? 'availability' and new.meta->>'availability' not in ('متاح','قيد التطوير','قيد الصيانة') then raise exception 'unknown status'; end if;
  if new.kind='settings' and new.section in ('0','10') and (new.state<>'published' or coalesce(new.meta->>'availability','متاح')<>'متاح') then raise exception 'essential route'; end if;
 elsif not public.bio_available(new.section) then raise exception 'section closed'; end if;
 if new.kind='مراجعة أرشيفية' and tg_op='UPDATE' and old.state<>'pending' and new.state='published'
 and (old.body is distinct from new.body or old.title is distinct from new.title or old.meta is distinct from new.meta) then raise exception 'new review required'; end if;
 return new;
end$$;
revoke all on function biomed_internal.require_available() from public,anon,authenticated;
create trigger bio_availability before insert or update on public.bio_items for each row execute function biomed_internal.require_available();
commit;
