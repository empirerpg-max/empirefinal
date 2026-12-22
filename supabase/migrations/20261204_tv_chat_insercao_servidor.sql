-- Chat da Empire TV: só o SERVIDOR grava mensagens (fase 1d.2, Task 5).
-- O app passa a enviar por POST /api/tv/chat/enviar, que exige a sessão e grava com a
-- chave de serviço e `user_id = id da sessão`. Esta migração fecha a gravação direta:
-- quem chamasse o Supabase na mão não consegue mais postar com o `user_id` de um admin
-- (o selo "equipe" vem do `user_id`).
--
-- ORDEM (importante): 1) publicar o app com a Task 5; 2) rodar este SQL; 3) conferir com a
-- consulta no fim. Rodar ANTES de publicar derruba o envio de mensagens do app antigo.
--
-- Idempotente: pode rodar de novo sem estragar nada. Leitura e tempo real não mudam.

-- 1) Derruba toda política de INSERT de tv_chat_messages (a original se chama
--    "Anyone can post chat"; o laço pega qualquer outra com outro nome).
DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'tv_chat_messages' AND cmd = 'INSERT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.tv_chat_messages', pol.policyname);
  END LOOP;
END $$;

-- 2) Tira o INSERT de quem usa a chave pública. A chave de serviço (service_role) continua com tudo.
REVOKE INSERT ON public.tv_chat_messages FROM anon, authenticated;

-- 3) Leitura (e o tempo real) continuam como estavam.
GRANT SELECT ON public.tv_chat_messages TO anon, authenticated;

-- CHECAGEM (rode depois; esperado: nenhuma linha com cmd = INSERT, e inserir = false, ler = true):
--   SELECT policyname, cmd FROM pg_policies WHERE schemaname = 'public' AND tablename = 'tv_chat_messages';
--   SELECT has_table_privilege('anon', 'public.tv_chat_messages', 'INSERT') AS anon_insere,
--          has_table_privilege('anon', 'public.tv_chat_messages', 'SELECT') AS anon_le;
--
-- DESFAZER (só se precisar voltar ao envio direto, junto com o app antigo):
--   GRANT INSERT ON public.tv_chat_messages TO anon, authenticated;
--   CREATE POLICY "Anyone can post chat" ON public.tv_chat_messages FOR INSERT TO anon, authenticated
--     WITH CHECK (length(user_name) BETWEEN 1 AND 60 AND length(text) BETWEEN 1 AND 500);
