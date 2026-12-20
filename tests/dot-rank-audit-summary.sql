-- Read-only summary for a fresh experimental fixture after one approval and one rejection.
select count(*) as audit_events,
 count(*) filter (where a.decision='approved') as approved,
 count(*) filter (where a.decision='rejected') as rejected,
 coalesce(bool_and(exists(select 1 from public.biomedapp_security_settings s
   where s.setting_key='canonical_owner_id' and s.setting_value=a.actor_id::text)),false) as canonical_actor,
 coalesce(bool_and(a.actor_id<>a.target_id and exists(select 1 from auth.users u
   where u.id=a.target_id and u.email_confirmed_at is not null)),false) as confirmed_fixture_target,
 coalesce(bool_and(exists(select 1 from public.rank_requests r
   where r.id::text=a.request_id and r.status=a.decision
   and (a.decision='rejected' or r.requested_role=a.applied_role))),false) as final_state_matches
from public.biomedapp_rank_decision_audit a;
