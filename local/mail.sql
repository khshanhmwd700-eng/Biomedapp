create table biomed_internal.sent(item uuid references public.bio_items on delete cascade,revision timestamptz,primary key(item,revision));
create table biomed_internal.local_stage_only(marker boolean);
alter table biomed_internal.sent enable row level security;
revoke all on biomed_internal.sent,biomed_internal.local_stage_only from public;
