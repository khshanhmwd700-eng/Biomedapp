-- Pin the original owner identity and reserve the owner role at the database boundary.
-- For a dedicated test project, replace the email with the synthetic owner before applying.
BEGIN;
CREATE TABLE IF NOT EXISTS public.biomedapp_security_settings(setting_key text PRIMARY KEY, setting_value text NOT NULL);
ALTER TABLE public.biomedapp_security_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.biomedapp_security_settings FROM PUBLIC, anon, authenticated;
INSERT INTO public.biomedapp_security_settings(setting_key,setting_value) VALUES('canonical_owner_email','khshanhmwd700@gmail.com') ON CONFLICT(setting_key) DO NOTHING;
DO $$ DECLARE e text; discovered_id uuid; pinned_id uuid; BEGIN
 SELECT lower(setting_value) INTO e FROM public.biomedapp_security_settings WHERE setting_key='canonical_owner_email';
 SELECT id INTO discovered_id FROM auth.users WHERE lower(email)=e LIMIT 1;
 IF discovered_id IS NULL THEN RAISE EXCEPTION 'Configure canonical_owner_email for this project first'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=discovered_id AND role='owner' AND is_active IS TRUE AND is_suspended IS FALSE) THEN RAISE EXCEPTION 'Canonical owner must exist, be owner, active, and unsuspended'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE role='owner' AND id<>discovered_id) THEN RAISE EXCEPTION 'Review other owner profiles before applying'; END IF;
 SELECT nullif(setting_value,'')::uuid INTO pinned_id FROM public.biomedapp_security_settings WHERE setting_key='canonical_owner_id';
 IF pinned_id IS NOT NULL AND pinned_id<>discovered_id THEN RAISE EXCEPTION 'Pinned canonical owner ID does not match configured email'; END IF;
 INSERT INTO public.biomedapp_security_settings(setting_key,setting_value) VALUES('canonical_owner_id',discovered_id::text) ON CONFLICT(setting_key) DO NOTHING;
END $$;
CREATE OR REPLACE FUNCTION public.biomedapp_guard_canonical_owner_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE e text; i uuid;
BEGIN
 SELECT lower(setting_value) INTO e FROM public.biomedapp_security_settings WHERE setting_key='canonical_owner_email';
 SELECT nullif(setting_value,'')::uuid INTO i FROM public.biomedapp_security_settings WHERE setting_key='canonical_owner_id';
 IF e IS NULL OR i IS NULL THEN RAISE EXCEPTION 'Canonical owner is not configured'; END IF;
 IF TG_OP='DELETE' THEN
  IF OLD.id=i OR lower(coalesce(OLD.email,''))=e OR OLD.role='owner' THEN RAISE EXCEPTION 'Owner profile cannot be deleted'; END IF; RETURN OLD;
 END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.id=i OR lower(coalesce(NEW.email,''))=e THEN
   IF NEW.id IS DISTINCT FROM i OR lower(coalesce(NEW.email,''))<>e THEN RAISE EXCEPTION 'Canonical owner identity cannot be reassigned'; END IF;
   NEW.role:='owner'; NEW.is_active:=true; NEW.is_suspended:=false;
  ELSIF NEW.role='owner' THEN RAISE EXCEPTION 'Owner role is reserved'; END IF; RETURN NEW;
 END IF;
 IF OLD.id=i THEN
  IF lower(coalesce(NEW.email,'')) IS DISTINCT FROM e OR NEW.role IS DISTINCT FROM 'owner' OR NEW.is_active IS DISTINCT FROM true OR NEW.is_suspended IS DISTINCT FROM false THEN RAISE EXCEPTION 'Canonical owner identity, role, and status are immutable'; END IF; RETURN NEW;
 END IF;
 IF lower(coalesce(NEW.email,''))=e OR NEW.role='owner' THEN RAISE EXCEPTION 'Owner identity and role cannot be reassigned'; END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.biomedapp_guard_canonical_owner_profile() FROM PUBLIC;
DROP TRIGGER IF EXISTS biomedapp_guard_canonical_owner_profile ON public.profiles;
CREATE TRIGGER biomedapp_guard_canonical_owner_profile BEFORE INSERT OR UPDATE OR DELETE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.biomedapp_guard_canonical_owner_profile();
COMMIT;
