-- Publish each newly saved message once per logical send, with retry after broker failure.
CREATE TABLE public.message_outbox (
  message_id UUID PRIMARY KEY REFERENCES public.messages(id) ON DELETE CASCADE,
  available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  attempts INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_message_outbox_pending ON public.message_outbox (available_at, message_id);
REVOKE ALL ON public.message_outbox FROM PUBLIC, anon, authenticated;
ALTER TABLE public.message_outbox ENABLE ROW LEVEL SECURITY;
