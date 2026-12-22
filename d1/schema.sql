-- Empire Catálogo — schema D1 (SQLite)
-- Fase 0 da migração Google Sheets -> Cloudflare D1. Cobre só o Fórum/
-- Catálogo (Musicas/Music Videos/Albuns + seus comentários), que foi onde
-- os bugs de hoje aconteceram. Nada aqui está em produção ainda — é só o
-- schema alvo, validado contra o volume real medido (759+300+98 mídias,
-- ~2078 comentários, ~1.9MB no total).

-- Músicas, vídeos e álbuns compartilham uma única tabela de "mídia" com um
-- campo `tipo` — simplifica o join de comentários (uma tabela de comentário
-- só, com FK pra cá) e deixa o ID verdadeiramente único por design (coisa
-- que o Sheets nunca garantiu e foi causa raiz de pelo menos 2 bugs hoje).
CREATE TABLE midia (
  id TEXT PRIMARY KEY,                 -- ex: "musica_1790212898368_ixpgp6" (preserva o formato atual pra não quebrar links já compartilhados)
  tipo TEXT NOT NULL CHECK (tipo IN ('musica', 'video', 'album')),
  titulo TEXT NOT NULL,
  artista TEXT NOT NULL,
  feat_artistas TEXT,                  -- JSON array, ex: '["SA5M"]'
  album_id TEXT REFERENCES midia(id),  -- faixa -> álbum (só quando tipo='musica' e pertence a um álbum)
  capa_url TEXT,
  audio_url TEXT,
  video_url TEXT,
  video_source TEXT,
  letra TEXT,
  letra_sincronizada TEXT,
  data_lancamento TEXT,                -- formato BR (DD/MM/AAAA), como já é exibido
  data_lancamento_iso TEXT,            -- YYYY-MM-DD, pra ordenar/filtrar
  codigo_unico TEXT,                   -- chave de cruzamento com EDIÇÃO CHARTS (continua no Sheets por enquanto)
  metacritic_avg REAL,
  descricao TEXT,
  categoria TEXT,                      -- tipo de vídeo (Music Video, Live, etc.)
  genero TEXT,
  track_order INTEGER,
  pendente INTEGER NOT NULL DEFAULT 0, -- 0/1 — substitui "Pendente? Sim/Não"
  -- Colunas adicionadas 2026-10-06 (ALTER TABLE, aplicadas à meia-noite UTC
  -- junto com o reset da cota do D1) — cobrem o restante das colunas reais
  -- de Musicas/Music Videos/Albuns/Extra_Musicas/Extra_Albuns que a Fase 1
  -- não migrou.
  weeks INTEGER,                       -- WEEKS (músicas nos charts)
  weeks_video INTEGER,                 -- WEEKS VIDEO
  id_criador TEXT,                     -- ID do Criador (jogador que lançou)
  comentarios_para TEXT,               -- "Comentários para" (redireciona comentário pra outro tópico)
  metacritic_por_jogador TEXT,         -- JSON {jogadorId: nota}
  reportado_incorreto INTEGER NOT NULL DEFAULT 0,
  album_id_2 TEXT REFERENCES midia(id),-- música pode estar em até 5 álbuns (ALBUM 2-5)
  album_id_3 TEXT REFERENCES midia(id),
  album_id_4 TEXT REFERENCES midia(id),
  album_id_5 TEXT REFERENCES midia(id),
  likes_por_jogador TEXT,              -- JSON {jogadorId: likes} (Music Videos)
  media_likes REAL,                    -- Média Likes (Music Videos)
  nome_original_charts TEXT,           -- Nome original nos charts (Music Videos)
  thumb_url TEXT,                      -- Thumb (Music Videos)
  encarte_url TEXT,                    -- Encarte (Albuns)
  tipo_album TEXT,                     -- Tipo (Albuns: LP/EP/Single)
  shop_url TEXT,                       -- Extra_Musicas/Extra_Albuns: Shop
  loja_info TEXT,                      -- Extra_Musicas/Extra_Albuns: Info
  arte_extra_url TEXT,                 -- Extra_Musicas/Extra_Albuns: Arte
  -- Colunas adicionadas na reconciliação de 2026-10-13 (Tarefa 3, gap real
  -- confirmado comparando o CSV exportado da aba "Musicas" com esse schema:
  -- 2 colunas inteiras — "TIPO DE SINGLE" e "TIPO DE MÚSICA", 720/773 linhas
  -- preenchidas cada — nunca tinham sido migradas pro D1 nem lidas/gravadas
  -- em adminMigrarCatalogoD1Controller.ts/catalogoDbService.ts). Mesmo
  -- padrão da leva de 2026-10-06: ALTER TABLE direto no D1 de produção
  -- (sem recriar a tabela), só depois de aprovação explícita — ver endpoint
  -- admin em adminAlterCatalogoD1AddTiposController.ts.
  tipo_single TEXT,                    -- Musicas!I "TIPO DE SINGLE" (SOLO/DUETO/CONJUNTO/PARCERIA/LEAD SINGLE/...)
  tipo_musica TEXT,                    -- Musicas!J "TIPO DE MÚSICA" (SOLO/DUETO/CONJUNTO/PARCERIA)
  -- Coluna adicionada na reconciliação de 2026-10-13 (rodada vídeo, Gap 2):
  -- "Music Videos"!S "Reportado em" (índice 18) — timestamp/data de quando
  -- o vídeo foi reportado, nunca migrada antes. Semanticamente diferente de
  -- reportado_incorreto (booleano Sim/Não, já existente pra música).
  reportado_em TEXT,                   -- "Music Videos"!S "Reportado em"
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_midia_tipo ON midia(tipo);
CREATE INDEX idx_midia_album ON midia(album_id);
CREATE INDEX idx_midia_data ON midia(data_lancamento_iso);
CREATE INDEX idx_midia_codigo_unico ON midia(codigo_unico);

-- Comentário — uma tabela só pros 3 tipos (antes eram 3 abas com schema
-- ligeiramente diferente cada, causa raiz de boa parte da confusão de hoje:
-- "reações" e "replyTo" em colunas diferentes dependendo da aba).
CREATE TABLE comentario (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  midia_id TEXT NOT NULL REFERENCES midia(id) ON DELETE CASCADE,
  jogador_id TEXT NOT NULL,
  jogador_nome TEXT NOT NULL,
  texto TEXT NOT NULL,
  nota INTEGER,                        -- "nota rolada" (score aleatório no intervalo escolhido)
  reply_to INTEGER REFERENCES comentario(id) ON DELETE SET NULL,  -- coluna PRÓPRIA, nunca mais divide espaço com reações
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_comentario_midia ON comentario(midia_id);
CREATE INDEX idx_comentario_jogador ON comentario(jogador_id);
CREATE INDEX idx_comentario_reply_to ON comentario(reply_to);

-- Reação (emoji) a um comentário — antes era um JSON solto numa célula;
-- agora cada reação é uma linha, com UNIQUE garantindo que a mesma pessoa
-- nunca reage duas vezes com o mesmo emoji (constraint de verdade, não
-- lógica repetida em cada endpoint).
CREATE TABLE reacao (
  comentario_id INTEGER NOT NULL REFERENCES comentario(id) ON DELETE CASCADE,
  jogador_id TEXT NOT NULL,
  emoji TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (comentario_id, jogador_id, emoji)
);

CREATE INDEX idx_reacao_comentario ON reacao(comentario_id);

-- Catálogo "D1 primeiro" (2026-11-18): planilha virtual posicional (fonte de
-- verdade das abas ligadas) e fila de backup D1 -> planilha.
-- Ver backend/src/services/planilhaVirtualD1.ts.
CREATE TABLE IF NOT EXISTS planilha_virtual (
  planilha TEXT NOT NULL,
  aba TEXT NOT NULL,
  linha INTEGER NOT NULL,
  celulas_json TEXT NOT NULL,
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (planilha, aba, linha)
);
CREATE TABLE IF NOT EXISTS fila_backup_planilha (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  planilha TEXT NOT NULL,
  aba TEXT NOT NULL,
  operacao TEXT NOT NULL CHECK (operacao IN ('update','append','delete','clear')),
  intervalo TEXT,
  valores_json TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  tentativas INTEGER NOT NULL DEFAULT 0,
  ultimo_erro TEXT
);
CREATE INDEX IF NOT EXISTS idx_fila_backup_aba ON fila_backup_planilha(planilha, aba, id);
-- Revisão da Fase 1: conferência otimista de linha, estado das abas (no D1,
-- consistente — não no KV) e trava do despachante. Todas também são criadas
-- sob demanda pelo app (porteiroD1.garantirTabelas).
CREATE TABLE IF NOT EXISTS planilha_virtual_guarda (falhou INTEGER NOT NULL CHECK (falhou = 0));
CREATE TABLE IF NOT EXISTS catalogo_estado_aba (aba TEXT PRIMARY KEY, estado TEXT NOT NULL, atualizado_em_ms INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS despachante_lock (id INTEGER PRIMARY KEY CHECK (id = 1), ate_ms INTEGER NOT NULL);
-- Sino (fase D, Task 2): notificações lidas do D1 em vez da aba `Notificacoes`
-- INTEIRA a cada tela que o jogador abre. `linha` é a linha da aba, usada para
-- a cópia da célula "Lida" (J) pela fila de backup. Criada sob demanda pelo app
-- (notificacoesDbService.garantirTabelaNotificacao).
CREATE TABLE IF NOT EXISTS notificacao (
  id TEXT PRIMARY KEY,
  dono_id TEXT NOT NULL,
  dono_norm TEXT NOT NULL,
  autor_id TEXT NOT NULL DEFAULT '',
  autor_nome TEXT NOT NULL DEFAULT '',
  tipo_media TEXT NOT NULL DEFAULT '',
  titulo_media TEXT NOT NULL DEFAULT '',
  topico_id TEXT NOT NULL DEFAULT '',
  comentario TEXT NOT NULL DEFAULT '',
  data_br TEXT NOT NULL DEFAULT '',
  data_ms INTEGER NOT NULL DEFAULT 0,
  lida INTEGER NOT NULL DEFAULT 0,
  evento TEXT NOT NULL DEFAULT '',
  linha INTEGER NOT NULL
);
-- Cobre o WHERE e as DUAS colunas da ordem do sino (data, e empate pela posição
-- na aba de baixo para cima): a consulta nunca varre a tabela.
CREATE INDEX IF NOT EXISTS idx_notificacao_dono ON notificacao(dono_norm, data_ms DESC, linha DESC);
-- Empire TV: presença por minuto, uma linha por pessoa por segmento da transmissão.
CREATE TABLE IF NOT EXISTS tv_presenca (programa_id TEXT NOT NULL, jogador_id TEXT NOT NULL, nome TEXT, minutos TEXT NOT NULL, atualizado_em INTEGER NOT NULL, PRIMARY KEY (programa_id, jogador_id)) WITHOUT ROWID;
-- Empire TV: enquetes do chat e votos (só chave primária).
CREATE TABLE IF NOT EXISTS tv_enquete (programa_id TEXT NOT NULL, id TEXT NOT NULL, pergunta TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('unica','multipla','nota')), opcoes TEXT NOT NULL, secreto INTEGER NOT NULL, so_fim INTEGER NOT NULL, encerra_em INTEGER, aberta INTEGER NOT NULL, criada_em INTEGER NOT NULL, encerrada_em INTEGER, criada_por TEXT, contagem TEXT NOT NULL DEFAULT '', total INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (programa_id, id)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS tv_enquete_voto (enquete_id TEXT NOT NULL, jogador_id TEXT NOT NULL, nome TEXT, opcoes TEXT NOT NULL, votado_em INTEGER NOT NULL, PRIMARY KEY (enquete_id, jogador_id)) WITHOUT ROWID;
-- Medição de uso: contadores por dia (soma em lote) e jogadores distintos por dia / por tela por dia.
CREATE TABLE IF NOT EXISTS uso_diario (dia TEXT NOT NULL, versao TEXT NOT NULL, aparelho TEXT NOT NULL, evento TEXT NOT NULL, alvo TEXT NOT NULL, contagem INTEGER NOT NULL, PRIMARY KEY (dia, versao, aparelho, evento, alvo)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS uso_jogador_dia (dia TEXT NOT NULL, jogador TEXT NOT NULL, versao TEXT NOT NULL, PRIMARY KEY (dia, jogador)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS uso_jogador_tela_dia (dia TEXT NOT NULL, tela TEXT NOT NULL, jogador TEXT NOT NULL, PRIMARY KEY (dia, tela, jogador)) WITHOUT ROWID;
-- Beta test: escolha de versão por jogador e reportes (também criadas sob demanda pelo app: betaService).
CREATE TABLE IF NOT EXISTS beta_jogador (
  jogador_id TEXT PRIMARY KEY,
  versao TEXT,
  boas_vindas_em INTEGER,
  atualizado_em INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS beta_reporte (
  id TEXT PRIMARY KEY,
  jogador_id TEXT NOT NULL,
  usuario TEXT NOT NULL,
  versao TEXT NOT NULL,
  tela TEXT NOT NULL,
  rota TEXT NOT NULL,
  texto TEXT NOT NULL,
  motivo TEXT,
  print_url TEXT NOT NULL DEFAULT '',
  tecnico TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'novo',
  criado_em INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS beta_reporte_status_data ON beta_reporte (status, criado_em DESC);
CREATE INDEX IF NOT EXISTS beta_reporte_jogador_data ON beta_reporte (jogador_id, criado_em);
-- Resumo do Fórum (fase 2-3): uma linha JSON com total/último comentário por tópico, reconstruída no máximo a cada 10 min. Também criada sob demanda (services/forumResumo.ts).
CREATE TABLE IF NOT EXISTS forum_resumo (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL, gerado_em INTEGER NOT NULL, gerando_ate INTEGER NOT NULL DEFAULT 0);
-- Biblioteca do Catálogo no Beta (fase 2-3, P2): o que o jogador guardou com o ♡ (álbum, vídeo, playlist da comunidade, artista). Jogador pela sessão; no máximo 500 itens por jogador. Também criada sob demanda (services/bibliotecaService.ts).
CREATE TABLE IF NOT EXISTS biblioteca_item (jogador_id TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('album','video','playlist','artista')), ref TEXT NOT NULL, titulo TEXT NOT NULL, capa TEXT, em INTEGER NOT NULL, PRIMARY KEY (jogador_id, tipo, ref)) WITHOUT ROWID;
-- Teto de gravações da Biblioteca por jogador por dia (UTC): uma linha por jogador. Também criada sob demanda (services/bibliotecaService.ts).
CREATE TABLE IF NOT EXISTS biblioteca_gravacao_dia (jogador_id TEXT PRIMARY KEY, dia INTEGER NOT NULL, n INTEGER NOT NULL) WITHOUT ROWID;
-- Social no D1 (fase 4, E1): posts, perfis, comentários, curtidas, reposts, seguidas, contadores e matérias
-- lidos do D1 em vez de 5 abas INTEIRAS da planilha `usuarios`. `linha` é a linha da aba (cópia de
-- segurança e rowIndex da versão anterior). Criadas sob demanda pelo app (socialDbService.garantirTabelasSocial).
CREATE TABLE IF NOT EXISTS social_post (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL DEFAULT '',
  subtipo TEXT NOT NULL DEFAULT '',
  autor TEXT NOT NULL DEFAULT '',
  autor_norm TEXT NOT NULL DEFAULT '',
  texto TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL DEFAULT '',
  analytics_json TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '',
  telegram_id TEXT NOT NULL DEFAULT '',
  media_tipo TEXT NOT NULL DEFAULT '',
  material_json TEXT NOT NULL DEFAULT '',
  extra_media_json TEXT NOT NULL DEFAULT '',
  audio_json TEXT NOT NULL DEFAULT '',
  ultima_atividade_ms INTEGER NOT NULL DEFAULT 0,
  data_ms INTEGER NOT NULL DEFAULT 0,
  linha INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_social_post_atividade ON social_post(ultima_atividade_ms DESC, linha ASC);
CREATE INDEX IF NOT EXISTS idx_social_post_data ON social_post(data_ms DESC, linha ASC);
CREATE INDEX IF NOT EXISTS idx_social_post_rede_data ON social_post(lower(tipo), data_ms DESC, linha ASC);
CREATE INDEX IF NOT EXISTS idx_social_post_rede_atividade ON social_post(lower(tipo), ultima_atividade_ms DESC, linha ASC);
CREATE INDEX IF NOT EXISTS idx_social_post_autor ON social_post(autor_norm, data_ms DESC);
CREATE INDEX IF NOT EXISTS idx_social_post_linha ON social_post(linha);
CREATE INDEX IF NOT EXISTS idx_social_post_story ON social_post(data_ms) WHERE tipo = 'Instagram' AND subtipo = 'Story';
CREATE TABLE IF NOT EXISTS social_npc_post (
  post_id TEXT PRIMARY KEY,
  modo TEXT NOT NULL,
  artista TEXT NOT NULL,
  rede TEXT NOT NULL,
  curtidas_total INTEGER NOT NULL DEFAULT 0,
  comentarios_total INTEGER NOT NULL DEFAULT 0,
  impacto INTEGER NOT NULL DEFAULT 5,
  gerado_em_ms INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS social_post_trava (
  post_id TEXT PRIMARY KEY,
  criado_em_ms INTEGER NOT NULL
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS social_npc_impulso (
  post_id TEXT NOT NULL,
  jogador_id TEXT NOT NULL,
  PRIMARY KEY (post_id, jogador_id)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS npc_historico (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  data_ms INTEGER NOT NULL,
  npc_id TEXT NOT NULL,
  npc_nome TEXT NOT NULL DEFAULT '',
  npc_handle TEXT NOT NULL DEFAULT '',
  lado TEXT NOT NULL DEFAULT '',
  intensidade INTEGER NOT NULL DEFAULT 0,
  artista TEXT NOT NULL DEFAULT '',
  rede TEXT NOT NULL DEFAULT '',
  modo TEXT NOT NULL DEFAULT '',
  legenda TEXT NOT NULL DEFAULT '',
  texto TEXT NOT NULL DEFAULT '',
  resp_texto TEXT NOT NULL DEFAULT '',
  oculto INTEGER NOT NULL DEFAULT 0,
  denuncias INTEGER NOT NULL DEFAULT 0,
  curtidas INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_npc_historico_data ON npc_historico(data_ms);
CREATE TABLE IF NOT EXISTS npc_licao (
  id TEXT PRIMARY KEY,
  ruim TEXT NOT NULL,
  motivo TEXT NOT NULL,
  criado_em_ms INTEGER NOT NULL
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS social_comentario_resp (
  comentario_id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  resp_a TEXT NOT NULL
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS social_npc_agenda (
  post_id TEXT PRIMARY KEY,
  liberacoes TEXT NOT NULL
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS npc_perfil (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL DEFAULT '',
  handle TEXT NOT NULL DEFAULT '',
  foto_url TEXT NOT NULL DEFAULT '',
  estilo TEXT NOT NULL DEFAULT '',
  escrita INTEGER NOT NULL DEFAULT 3,
  humor TEXT NOT NULL DEFAULT '',
  verbosidade INTEGER NOT NULL DEFAULT 2,
  atividade REAL NOT NULL DEFAULT 1,
  gosto_generos TEXT NOT NULL DEFAULT '[]',
  ativo INTEGER NOT NULL DEFAULT 1,
  bio TEXT NOT NULL DEFAULT ''
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS npc_relacao (
  npc_id TEXT NOT NULL,
  artista TEXT NOT NULL,
  lado TEXT NOT NULL,
  intensidade INTEGER NOT NULL DEFAULT 1,
  gancho TEXT NOT NULL DEFAULT '',
  atualizado_em_ms INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (npc_id, artista)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_npc_relacao_artista ON npc_relacao(artista);
CREATE TABLE IF NOT EXISTS npc_memoria (
  npc_id TEXT NOT NULL,
  artista TEXT NOT NULL,
  memoria TEXT NOT NULL DEFAULT '[]',
  atualizado_em_ms INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (npc_id, artista)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_npc_memoria_atualizado ON npc_memoria(atualizado_em_ms);
CREATE TABLE IF NOT EXISTS ia_fila (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK(tipo IN ('post','treplica')),
  ref TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente',
  tentativas INTEGER NOT NULL DEFAULT 0,
  criado_em_ms INTEGER NOT NULL,
  processando_em_ms INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_ia_fila_status ON ia_fila(status, criado_em_ms);
CREATE INDEX IF NOT EXISTS idx_ia_fila_ref ON ia_fila(ref);
CREATE TABLE IF NOT EXISTS social_comentario_npc (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  npc_id TEXT NOT NULL,
  texto TEXT NOT NULL,
  resp_a TEXT,
  libera_em_ms INTEGER NOT NULL,
  curtidas_npc_total INTEGER NOT NULL DEFAULT 0,
  oculto INTEGER NOT NULL DEFAULT 0,
  denuncias INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_social_comentario_npc_post ON social_comentario_npc(post_id, libera_em_ms);
CREATE INDEX IF NOT EXISTS idx_social_comentario_npc_denuncias ON social_comentario_npc(denuncias) WHERE denuncias > 0;
CREATE TABLE IF NOT EXISTS social_npc_curtida (
  comentario_id TEXT PRIMARY KEY,
  data_ms INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_social_npc_post_artista ON social_npc_post(artista, gerado_em_ms DESC);
CREATE TABLE IF NOT EXISTS social_perfil (
  artista TEXT NOT NULL,
  rede TEXT NOT NULL,
  artista_norm TEXT NOT NULL DEFAULT '',
  rede_norm TEXT NOT NULL DEFAULT '',
  handle TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  telegram_id TEXT NOT NULL DEFAULT '',
  seguidores_fixo INTEGER NOT NULL DEFAULT 0,
  seguindo_digitado INTEGER NOT NULL DEFAULT 0,
  linha INTEGER NOT NULL,
  PRIMARY KEY (artista, rede)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_social_perfil_linha ON social_perfil(linha);
CREATE INDEX IF NOT EXISTS idx_social_perfil_norm ON social_perfil(artista_norm, rede_norm);
CREATE INDEX IF NOT EXISTS idx_social_perfil_jogador ON social_perfil(telegram_id, rede_norm, linha);
CREATE TABLE IF NOT EXISTS social_comentario (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  autor TEXT NOT NULL DEFAULT '',
  texto TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '',
  data_ms INTEGER NOT NULL DEFAULT 0,
  telegram_id TEXT NOT NULL DEFAULT '',
  linha INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_social_comentario_post ON social_comentario(post_id, data_ms, linha);
CREATE INDEX IF NOT EXISTS idx_social_comentario_linha ON social_comentario(linha);
CREATE INDEX IF NOT EXISTS idx_social_comentario_autor ON social_comentario(autor, data_ms DESC);
CREATE TABLE IF NOT EXISTS social_curtida (
  post_id TEXT NOT NULL,
  jogador_id TEXT NOT NULL,
  artista TEXT NOT NULL DEFAULT '',
  rede TEXT NOT NULL DEFAULT '',
  data_ms INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (post_id, jogador_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_social_curtida_artista ON social_curtida(artista, rede, data_ms DESC);
CREATE TABLE IF NOT EXISTS social_repost (
  post_id TEXT NOT NULL,
  artista TEXT NOT NULL,
  rede TEXT NOT NULL,
  data_ms INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (post_id, artista, rede)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_social_repost_post ON social_repost(post_id, data_ms DESC);
CREATE TABLE IF NOT EXISTS social_repost_marca (
  post_id TEXT NOT NULL,
  artista TEXT NOT NULL,
  rede TEXT NOT NULL,
  jogador_id TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (post_id, artista, rede)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_social_repost_marca_jogador ON social_repost_marca(post_id, jogador_id);
CREATE TABLE IF NOT EXISTS social_segue (
  artista TEXT NOT NULL,
  rede TEXT NOT NULL,
  artista_seguido TEXT NOT NULL,
  data_ms INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (artista, rede, artista_seguido)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_social_segue_seguido ON social_segue(artista_seguido, rede);
CREATE TABLE IF NOT EXISTS social_contador (
  artista TEXT NOT NULL,
  rede TEXT NOT NULL,
  posts INTEGER NOT NULL DEFAULT 0,
  curtidas INTEGER NOT NULL DEFAULT 0,
  comentarios INTEGER NOT NULL DEFAULT 0,
  reposts INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (artista, rede)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS social_news (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL DEFAULT '',
  conteudo TEXT NOT NULL DEFAULT '',
  autor TEXT NOT NULL DEFAULT '',
  imagem TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '',
  data_ms INTEGER NOT NULL DEFAULT 0,
  telegram_id TEXT NOT NULL DEFAULT '',
  origem_tipo TEXT NOT NULL DEFAULT '',
  origem_id TEXT NOT NULL DEFAULT '',
  origem_show TEXT NOT NULL DEFAULT '',
  linha INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_social_news_data ON social_news(data_ms DESC, linha);
CREATE INDEX IF NOT EXISTS idx_social_news_linha ON social_news(linha);
CREATE TABLE IF NOT EXISTS social_banner (
  id TEXT PRIMARY KEY,
  imagem_url TEXT NOT NULL DEFAULT '',
  link_destino TEXT NOT NULL DEFAULT '',
  ativo INTEGER NOT NULL DEFAULT 0,
  ordem REAL NOT NULL DEFAULT 0,
  data TEXT NOT NULL DEFAULT '',
  telegram_id TEXT NOT NULL DEFAULT '',
  legenda TEXT NOT NULL DEFAULT '',
  linha INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_social_banner_ordem ON social_banner(ativo, ordem, linha);
CREATE INDEX IF NOT EXISTS idx_social_banner_linha ON social_banner(linha);
