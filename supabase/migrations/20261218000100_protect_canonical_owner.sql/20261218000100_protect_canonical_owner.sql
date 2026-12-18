-- Protect BIOMEDAPP's canonical owner at the database boundary.
-- For a dedicated Supabase test project only, replace the email below with its synthetic owner.
-- Do not apply this migration to production from the local test workflow.
BEGIN;
CREATE TABLE IF NOT EXISTS public.biomedapp_security_settings (
  setting_key text PRIMARY KEY,
  setting_value text NOT NULL
);
ALTER TABLE public.biomedapp_security_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.biomedapp_security_settings FROM PUBLIC, anon, authenticated;
INSERT INTO public.biomedapp_security_settings(setting_key, setting_value)
VALUES ('canonical_owner_email', 'khshanhmwd700@gmail.com')
ON CONFLICT (setting_key) DO NOTHING;
DO $$
DECLARE canonical_email text; canonical_id uuid;
BEGIN
  SELECT lower(setting_value) INTO canonical_email FROM public.biomedapp_security_settings WHERE setting_key = 'canonical_owner_email';
  SELECT id INTO canonical_id FROM auth.users WHERE lower(email) = canonical_email LIMIT 1;
  IF canonical_id IS NULL THEN RAISE EXCEPTION 'No auth.users account matches canonical_owner_email; configure the dedicated test owner first'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = canonical_id AND role = 'owner' AND is_active IS TRUE AND is_suspended IS FALSE) THEN RAISE EXCEPTION 'Canonical owner profile must already be owner, active, and unsuspended'; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE role = 'owner' AND id <> canonical_id) THEN RAISE EXCEPTION 'Another profile already has owner role; review it before installing protection'; END IF;
END;
$$;
CREATE OR REPLACE FUNCTION public.biomedapp_guard_canonical_owner_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE canonical_email text; canonical_id uuid;
BEGIN
  SELECT lower(setting_value) INTO canonical_email FROM public.biomedapp_security_settings WHERE setting_key = 'canonical_owner_email';
  SELECT id INTO canonical_id FROM auth.users WHERE lower(email) = canonical_email LIMIT 1;
  IF canonical_id IS NULL THEN RAISE EXCEPTION 'Canonical owner identity is not configured'; END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.id = canonical_id OR lower(coalesce(OLD.email, '')) = canonical_email OR OLD.role = 'owner' THEN RAISE EXCEPTION 'The canonical owner profile cannot be deleted'; END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.id = canonical_id OR lower(coalesce(NEW.email, '')) = canonical_email THEN
      IF NEW.id IS DISTINCT FROM canonical_id OR lower(coalesce(NEW.email, '')) <> canonical_email THEN RAISE EXCEPTION 'The canonical owner identity cannot be reassigned'; END IF;
      NEW.role := 'owner'; NEW.is_active := true; NEW.is_suspended := false;
    ELSIF NEW.role = 'owner' THEN RAISE EXCEPTION 'The owner role cannot be granted to another account';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.id = canonical_id THEN
    IF lower(coalesce(NEW.email, '')) IS DISTINCT FROM canonical_email OR NEW.role IS DISTINCT FROM 'owner' OR NEW.is_active IS DISTINCT FROM true OR NEW.is_suspended IS DISTINCT FROM false THEN RAISE EXCEPTION 'The canonical owner identity, role, and active status are immutable'; END IF;
    RETURN NEW;
  END IF;
  IF lower(coalesce(NEW.email, '')) = canonical_email THEN RAISE EXCEPTION 'The canonical owner email cannot be assigned to another profile'; END IF;
  IF NEW.role = 'owner' THEN RAISE EXCEPTION 'The owner role cannot be granted to another account'; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.biomedapp_guard_canonical_owner_profile() FROM PUBLIC;
DROP TRIGGER IF EXISTS biomedapp_guard_canonical_owner_profile ON public.profiles;
CREATE TRIGGER biomedapp_guard_canonical_owner_profile BEFORE INSERT OR UPDATE OR DELETE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.biomedapp_guard_canonical_owner_profile();
COMMIT;
