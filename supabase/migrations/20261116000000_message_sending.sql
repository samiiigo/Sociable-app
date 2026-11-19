-- Messaging owns writes. Apply once through Supabase, never at application startup.
ALTER TABLE public.messages ADD COLUMN client_message_id UUID;
-- Stable idempotency scope survives the sender profile being deleted (sender_id becomes NULL).
ALTER TABLE public.messages ADD COLUMN idempotency_user_id UUID;
ALTER TABLE public.messages ADD CONSTRAINT uq_messages_client_retry
  UNIQUE (conversation_id, idempotency_user_id, client_message_id);
ALTER TABLE public.messages ADD CONSTRAINT chk_messages_retry_pair CHECK (
  (client_message_id IS NULL AND idempotency_user_id IS NULL)
  OR (client_message_id IS NOT NULL AND idempotency_user_id IS NOT NULL));
ALTER TABLE public.messages ADD CONSTRAINT chk_messages_text_length
  CHECK (message_type <> 'text' OR char_length(body) BETWEEN 1 AND 2000) NOT VALID;

CREATE TABLE public.messaging_send_buckets (
  user_id UUID PRIMARY KEY,
  tokens DOUBLE PRECISION NOT NULL CHECK (tokens BETWEEN 0 AND 5),
  refilled_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);


REVOKE ALL ON public.messaging_send_buckets FROM PUBLIC, anon, authenticated;
ALTER TABLE public.messaging_send_buckets ENABLE ROW LEVEL SECURITY;
