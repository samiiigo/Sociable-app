-- One current revision per user; shared by every messaging replica.
CREATE TABLE public.messaging_access_revocations (
  user_id UUID PRIMARY KEY,
  revision UUID NOT NULL DEFAULT gen_random_uuid()
);
REVOKE ALL ON public.messaging_access_revocations FROM PUBLIC, anon, authenticated;
ALTER TABLE public.messaging_access_revocations ENABLE ROW LEVEL SECURITY;

-- Run in the same transaction as membership removal, regardless of which API removed it.
CREATE FUNCTION public.record_chat_access_revocation() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.group_id IS NOT NULL THEN
    IF TG_OP = 'DELETE' OR NEW.group_id IS DISTINCT FROM OLD.group_id THEN
      INSERT INTO public.messaging_access_revocations(user_id, revision)
      VALUES (OLD.user_id, gen_random_uuid())
      ON CONFLICT (user_id) DO UPDATE SET revision = EXCLUDED.revision;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.record_chat_access_revocation() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER revoke_chat_on_membership_removal
AFTER UPDATE OF group_id OR DELETE ON public.event_rsvps
FOR EACH ROW EXECUTE FUNCTION public.record_chat_access_revocation();
