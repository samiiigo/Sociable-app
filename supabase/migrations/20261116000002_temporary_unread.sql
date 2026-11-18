CREATE TABLE public.messaging_unread_users (
  user_id UUID PRIMARY KEY,
  connected_since TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE public.messaging_unread_connections (
  session_id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.messaging_unread_users(user_id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_unread_connections_user ON public.messaging_unread_connections(user_id);
CREATE TABLE public.messaging_unread_resets (
  user_id UUID REFERENCES public.messaging_unread_users(user_id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  reset_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(user_id, conversation_id)
);
REVOKE ALL ON public.messaging_unread_users, public.messaging_unread_connections, public.messaging_unread_resets FROM PUBLIC, anon, authenticated;
ALTER TABLE public.messaging_unread_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messaging_unread_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messaging_unread_resets ENABLE ROW LEVEL SECURITY;
