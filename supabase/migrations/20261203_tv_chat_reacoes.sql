-- Reações do chat da Empire TV. Idempotente: pode rodar de novo sem estragar nada.
CREATE TABLE IF NOT EXISTS public.tv_chat_reacoes (
  mensagem_id UUID NOT NULL REFERENCES public.tv_chat_messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  emoji TEXT NOT NULL CHECK (emoji IN ('❤️','🔥','😂','😱','👏','🖤')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (mensagem_id, user_id, emoji)
);
GRANT SELECT, INSERT ON public.tv_chat_reacoes TO anon, authenticated;
GRANT ALL ON public.tv_chat_reacoes TO service_role;
ALTER TABLE public.tv_chat_reacoes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can read reactions" ON public.tv_chat_reacoes;
CREATE POLICY "Anyone can read reactions" ON public.tv_chat_reacoes FOR SELECT USING (true);
DROP POLICY IF EXISTS "Anyone can react" ON public.tv_chat_reacoes;
CREATE POLICY "Anyone can react" ON public.tv_chat_reacoes FOR INSERT WITH CHECK (true);
ALTER TABLE public.tv_chat_reacoes REPLICA IDENTITY FULL;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.tv_chat_reacoes;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
