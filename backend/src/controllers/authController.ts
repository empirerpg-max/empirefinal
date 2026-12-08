import { invalidarFotos } from "../services/fotoPerfilPorId";
import {
  googleSheetsService,
  normalizeHeader,
  normalizeText,
  normalizeComparison,
  dedupeHeaders,
} from "../services/googleSheetsService";
import { somarPrestigio } from "../services/prestigioService";
import {
  ADMIN_TG_ID,
  extractBearerToken,
  issueSessionToken,
  requestProvesAdmin,
  verifySessionToken,
  verifySessionTokenParaRenovar,
} from "../services/sessionService";
import {
  estaBloqueado,
  lerControleAcesso,
  mesmoJogador,
  salvarControleAcesso,
} from "../services/acessoRevogadoService";
import { registrarLogSistema } from "../services/logSistemaService";

const USUARIOS_SHEET = "Usuários";

// Senha nunca é gravada em texto puro na planilha — só o hash SHA-256
// (com um pepper fixo do app, já que a planilha não tem coluna própria pra
// salt por usuário). Suficiente pro nível de sensibilidade daqui (RPG entre
// amigos), mas ainda assim nunca expõe a senha real em texto plano.
const PASSWORD_PEPPER = "empire-hub-rpg-2026";

async function hashPassword(senha: string): Promise<string> {
  const data = new TextEncoder().encode(`${PASSWORD_PEPPER}:${senha}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Um hash SHA-256 é sempre 64 caracteres hex — usado pra distinguir "já é
// hash" de "senha inicial em texto puro digitada pelo admin na planilha".
const HASH_RE = /^[0-9a-f]{64}$/;
function looksLikeHash(v: string): boolean {
  return HASH_RE.test(v);
}

interface UsuariosRow {
  rec: Record<string, string>;
  rowIndex: number;
}

async function readUsuariosWithRowIndex(): Promise<UsuariosRow[]> {
  const rawRows = await googleSheetsService.usuarios.readValues(USUARIOS_SHEET).catch(() => []);
  if (!rawRows || rawRows.length < 2) return [];
  const headers = dedupeHeaders(
    USUARIOS_SHEET,
    rawRows[0].map((h, i) => normalizeHeader(h) || `coluna_${i + 1}`),
  );
  const out: UsuariosRow[] = [];
  rawRows.slice(1).forEach((row, i) => {
    if (!row.some((cell) => normalizeText(cell))) return;
    const rec: Record<string, string> = {};
    headers.forEach((h, hi) => {
      rec[h] = normalizeText(row[hi]);
    });
    out.push({ rec, rowIndex: i + 2 });
  });
  return out;
}

/**
 * Acha a linha "certa" de um jogador na aba Usuários quando existe mais de
 * uma linha batendo (duplicata — linha antiga esquecida ao lado da atual,
 * o mesmo problema recorrente já visto em ARTISTAS). Critério único,
 * reaproveitado em TODO lugar que precisa da foto/dados do jogador —
 * login, heartbeat, atualização de perfil, fórum, Pitchfork, Empire Play.
 *
 * Antes cada um desses escolhia a linha de um jeito diferente quando
 * havia duplicata (login/atualização de perfil pegavam a PRIMEIRA linha
 * que batia; heartbeat pegava a ÚLTIMA com foto preenchida; fórum/
 * Pitchfork/Empire Play também ficavam com a última foto não-vazia, mas
 * indexando por telegram_id em vez de usuário). Resultado: a pessoa
 * trocava a foto (gravada na linha que login/perfil escolhiam), mas o
 * heartbeat — que roda toda vez que o app reabre — buscava numa OUTRA
 * linha (a última com foto preenchida) e sobrescrevia a sessão local de
 * volta pra foto antiga, desfazendo o upload sem erro nenhum aparecer.
 * Repetia-se a cada reabertura do app, por isso "nunca refletia".
 *
 * Critério: entre as linhas que batem por id OU por usuário, prefere a
 * ÚLTIMA com foto_do_perfil preenchida (mais chance de ser a edição mais
 * recente); se nenhuma tiver foto, cai pra última linha que bateu.
 */
function resolverLinhaUsuario(
  rows: UsuariosRow[],
  params: { telegramId?: string; usuario?: string },
): UsuariosRow | undefined {
  const normId = normalizeComparison(params.telegramId || "");
  const normUsuario = normalizeComparison(params.usuario || "");
  const candidatos = rows.filter((r) => {
    const matchId = !!normId && normalizeComparison(r.rec["id"] || "") === normId;
    const matchUsuario = !!normUsuario && normalizeComparison(r.rec["usuario"] || "") === normUsuario;
    return matchId || matchUsuario;
  });
  return (
    [...candidatos].reverse().find((r) => (r.rec["foto_do_perfil"] || "").trim()) ?? candidatos[candidatos.length - 1]
  );
}

function colIndexToA1Letter(colIndex: number): string {
  let temp = colIndex;
  let letter = "";
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

/**
 * Concede o prestígio de "login_diario" no máximo 1x por dia por usuário.
 * Usa a coluna "Último login prestígio" (se existir na aba Usuários) pra
 * guardar a data (YYYY-MM-DD) do último crédito — se a coluna ainda não
 * existir, não credita (fail-safe: melhor não gamificar do que gamificar
 * sem controle de repetição).
 */
async function concederPrestigioLoginDiario(match: UsuariosRow, usuarioFallback: string): Promise<void> {
  const colKeys = Object.keys(match.rec);
  const ultimoLoginColIndex = colKeys.indexOf("ultimo_login_prestigio");
  if (ultimoLoginColIndex === -1) return;

  // Horário de Brasília (UTC-3), não UTC puro — sem esse ajuste, depois das
  // 21h (Brasília) o "hoje" em UTC já vira o dia seguinte, e um jogador que
  // já tinha logado mais cedo no MESMO dia local ganhava um segundo crédito
  // de login_diario só por reabrir o app à noite (prestígio "subindo do
  // nada"). Mesmo ajuste usado no cálculo de horário da Empire TV.
  const hoje = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const ultimoRegistrado = match.rec["ultimo_login_prestigio"] || "";
  if (ultimoRegistrado === hoje) return;

  const colLetter = colIndexToA1Letter(ultimoLoginColIndex);
  await googleSheetsService.usuarios.updateValues(USUARIOS_SHEET, `${colLetter}${match.rowIndex}`, [
    [hoje],
  ]);
  await somarPrestigio(
    { telegramId: match.rec["id"] || undefined, usuario: match.rec["usuario"] || usuarioFallback },
    "login_diario",
  );
}

/**
 * POST /api/auth/heartbeat
 * O login por usuário/senha só roda uma vez — depois disso a sessão fica
 * salva no localStorage do navegador e o app nunca mais chama
 * /api/auth/login de novo, então o prestígio de "login_diario" (que só era
 * concedido ali) nunca era creditado em dias seguintes, a não ser que o
 * jogador saísse e entrasse de novo manualmente. Este endpoint é chamado
 * pelo AuthGate toda vez que o app abre com uma sessão já salva — mesma
 * proteção de "no máximo 1x por dia" de concederPrestigioLoginDiario, só
 * não exige senha: exige o Bearer da sessão salva (assinatura válida, do
 * mesmo jogador; vencido há até 60 dias ainda renova). Sem essa prova
 * responde 200 sem token e sem data.
 */
export async function authHeartbeatController(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as { telegramId?: string; usuario?: string };
    const telegramId = (body.telegramId || "").trim();
    const usuario = (body.usuario || "").trim();
    if (!telegramId && !usuario) {
      return new Response(JSON.stringify({ success: false, error: "telegramId ou usuario obrigatório." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Prova de quem é: um Bearer com ASSINATURA válida (vencido há até 60 dias vale, para renovar).
    // Sem isso não há token novo, prestígio nem perfil — antes qualquer um mandava o id de outro
    // jogador (ou do admin) no corpo e recebia um token dele. O app ignora a ausência de token.
    const prova = await verifySessionTokenParaRenovar(extractBearerToken(request));
    const semProva = () =>
      new Response(JSON.stringify({ success: true }), { status: 200, headers: { "Content-Type": "application/json" } });
    if (!prova) return semProva();

    const rows = await readUsuariosWithRowIndex();
    const match = resolverLinhaUsuario(rows, { telegramId, usuario });
    // O token tem de ser DESSE jogador (mesmo id; sem id na linha, mesmo usuário).
    const idLinha = normalizeComparison(match?.rec["id"] || "");
    const donoDoToken = !!match && (idLinha
      ? normalizeComparison(prova.id) === idLinha
      : !!prova.usuario && normalizeComparison(prova.usuario) === normalizeComparison(match.rec["usuario"] || ""));
    if (!match || !donoDoToken) return semProva();
    await concederPrestigioLoginDiario(match, usuario);

    // Reemite o token de sessão a cada heartbeat, renovando a expiração —
    // assim uma sessão que continua sendo usada nunca "vence" no meio do uso
    // (o app abre com uma sessão salva e chama isso toda vez, ver comentário
    // acima).
    const token = await issueSessionToken(match.rec["usuario"] || usuario, match.rec["id"] || "");

    // Devolve o perfil atualizado (nome/foto/tipo/prestígio) igual o login
    // devolve — sem isso, o app só via edições manuais na planilha (foto de
    // perfil, principalmente) depois de sair e entrar de novo, porque a
    // sessão salva no localStorage nunca era atualizada de novo depois do
    // login inicial. O heartbeat já roda toda vez que o app abre, então é o
    // lugar natural pra also refrescar esses dados.
    const data = {
      id: match.rec["id"] || "",
      nome: match.rec["usuario"] || usuario,
      usuario: match.rec["usuario"] || usuario,
      tipoPerfil: match.rec["tipo_de_perfil"] || "Usuário",
      fotoPerfil: match.rec["foto_do_perfil"] || "",
      prestigio: match.rec["prestigio"] || "",
      aniversario: match.rec["aniversario"] || "",
    };

    return new Response(JSON.stringify({ success: true, token, data }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[authHeartbeatController] Erro:", error);
    return new Response(JSON.stringify({ success: false, error: error.message || "Erro no heartbeat." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

export interface LoginBody {
  usuario: string;
  senha: string;
}

/**
 * POST /api/auth/login
 * Login por usuário/senha contra a aba "Usuários" (colunas: Nome, ID,
 * Usuário, Senha, Notificações?, Foto do perfil, Tipo de perfil, Nível,
 * Badge, Prestígio). A coluna ID é o telegram_id histórico — usado só pra
 * relacionar com tudo que já existe no app (comentários, cadastros), nunca
 * pro login em si.
 *
 * Contas pré-cadastradas só entram depois que um admin define uma senha
 * inicial na coluna "Senha" da planilha (texto puro, digitado à mão — sem
 * isso, NINGUÉM entra, nem "reivindicando" a conta com qualquer senha,
 * como funcionava antes: isso permitia sequestro de conta por quem soubesse
 * o nome de usuário). No primeiro login com a senha inicial, o jogador é
 * obrigado a trocar por uma senha própria (`precisaTrocarSenha: true` na
 * resposta) via POST /api/auth/trocar-senha — só depois disso a senha vira
 * hash de verdade na planilha.
 */
export async function loginController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as LoginBody;
    const usuario = (body.usuario || "").trim();
    const senha = body.senha || "";

    if (!usuario || !senha) {
      return new Response(
        JSON.stringify({ success: false, error: "Preencha usuário e senha." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const rows = await readUsuariosWithRowIndex();
    const match = resolverLinhaUsuario(rows, { usuario });

    if (!match) {
      return new Response(
        JSON.stringify({ success: false, error: "Usuário não encontrado." }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      );
    }

    if (await estaBloqueado({ id: match.rec["id"] || "", usuario: match.rec["usuario"] || usuario })) {
      return new Response(
        JSON.stringify({ success: false, acessoRevogado: true, error: "Essa conta foi bloqueada por um admin." }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    const storedRaw = (match.rec["senha"] || "").trim();
    const incomingHash = await hashPassword(senha);

    if (!storedRaw) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Essa conta ainda não tem uma senha inicial definida. Peça a um admin para configurar.",
        }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    let precisaTrocarSenha = false;
    if (looksLikeHash(storedRaw)) {
      if (storedRaw !== incomingHash) {
        return new Response(JSON.stringify({ success: false, error: "Senha incorreta." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
    } else {
      // Senha inicial em texto puro, digitada pelo admin na planilha.
      const initialHash = await hashPassword(storedRaw);
      if (initialHash !== incomingHash) {
        return new Response(JSON.stringify({ success: false, error: "Senha incorreta." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      precisaTrocarSenha = true;
    }

    await concederPrestigioLoginDiario(match, usuario);

    const token = await issueSessionToken(match.rec["usuario"] || usuario, match.rec["id"] || "");

    return new Response(
      JSON.stringify({
        success: true,
        token,
        data: {
          id: match.rec["id"] || "",
          // Nome exibido no app vem da coluna "Usuário" (C), não da coluna
          // "Nome" (A) — decisão explícita: a coluna C é a fonte única de
          // verdade tanto pro login quanto pro nome mostrado.
          nome: match.rec["usuario"] || usuario,
          usuario: match.rec["usuario"] || usuario,
          tipoPerfil: match.rec["tipo_de_perfil"] || "Usuário",
          fotoPerfil: match.rec["foto_do_perfil"] || "",
          prestigio: match.rec["prestigio"] || "",
          aniversario: match.rec["aniversario"] || "",
          precisaTrocarSenha,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error: any) {
    console.error("[loginController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao processar login." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

/**
 * POST /api/auth/admin-impersonar
 * Admin pedir "poder acessar tudo na visão do usuário, pra simular daqui o
 * que ocorre" — em vez de uma senha mestra nova (superfície de ataque a
 * mais, compartilhável, difícil de revogar), reaproveita a MESMA sessão de
 * admin que o app já confia em todo canto (requestProvesAdmin/ADMIN_TG_ID,
 * ver sessionService.ts) pra emitir um token de sessão válido PRO USUÁRIO
 * ALVO — o navegador do admin passa a estar logado como esse jogador,
 * igual se tivesse feito login com a senha dele, sem nunca ver/saber a
 * senha real. Exige Authorization: Bearer <token de admin válido> (o front
 * guarda isso automaticamente desde o login do próprio admin).
 */
export async function adminImpersonarController(request: Request): Promise<Response> {
  try {
    if (!(await requestProvesAdmin(request))) {
      return new Response(
        JSON.stringify({ success: false, error: "Acesso restrito ao admin." }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    const body = (await request.json().catch(() => ({}))) as { usuario?: string };
    const usuarioAlvo = (body.usuario || "").trim();
    if (!usuarioAlvo) {
      return new Response(
        JSON.stringify({ success: false, error: "Informe o nome de usuário do jogador." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const rows = await readUsuariosWithRowIndex();
    const match = resolverLinhaUsuario(rows, { usuario: usuarioAlvo });
    if (!match) {
      return new Response(
        JSON.stringify({ success: false, error: `Usuário "${usuarioAlvo}" não encontrado.` }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      );
    }

    const token = await issueSessionToken(match.rec["usuario"] || usuarioAlvo, match.rec["id"] || "");

    registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Admin entrou como o usuário "${match.rec["usuario"] || usuarioAlvo}" (simulação/diagnóstico).`,
      onde: "adminImpersonarController",
    }).catch(() => {});

    return new Response(
      JSON.stringify({
        success: true,
        token,
        data: {
          id: match.rec["id"] || "",
          nome: match.rec["usuario"] || usuarioAlvo,
          usuario: match.rec["usuario"] || usuarioAlvo,
          tipoPerfil: match.rec["tipo_de_perfil"] || "Usuário",
          fotoPerfil: match.rec["foto_do_perfil"] || "",
          prestigio: match.rec["prestigio"] || "",
          aniversario: match.rec["aniversario"] || "",
          precisaTrocarSenha: false,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error: any) {
    console.error("[adminImpersonarController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao entrar como usuário." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

export interface TrocarSenhaBody {
  usuario: string;
  senhaAtual: string;
  novaSenha: string;
}

/**
 * POST /api/auth/trocar-senha
 * Exige a senha atual (bate contra o hash já salvo, ou contra a senha
 * inicial em texto puro que o admin ainda não trocou) pra gravar uma nova —
 * usado tanto pra forçar a troca no primeiro acesso quanto pra qualquer
 * jogador trocar a própria senha depois.
 */
export async function trocarSenhaController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as TrocarSenhaBody;
    const usuario = (body.usuario || "").trim();
    const senhaAtual = body.senhaAtual || "";
    const novaSenha = body.novaSenha || "";

    if (!usuario || !senhaAtual || !novaSenha) {
      return new Response(
        JSON.stringify({ success: false, error: "Preencha usuário, senha atual e nova senha." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }
    if (novaSenha.length < 4) {
      return new Response(
        JSON.stringify({ success: false, error: "A nova senha precisa ter pelo menos 4 caracteres." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const rows = await readUsuariosWithRowIndex();
    const match = resolverLinhaUsuario(rows, { usuario });
    if (!match) {
      return new Response(JSON.stringify({ success: false, error: "Usuário não encontrado." }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    const storedRaw = (match.rec["senha"] || "").trim();
    if (!storedRaw) {
      return new Response(
        JSON.stringify({ success: false, error: "Essa conta ainda não tem uma senha inicial definida." }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    const validHash = looksLikeHash(storedRaw) ? storedRaw : await hashPassword(storedRaw);
    const incomingHash = await hashPassword(senhaAtual);
    if (validHash !== incomingHash) {
      return new Response(JSON.stringify({ success: false, error: "Senha atual incorreta." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const senhaColIndex = Object.keys(match.rec).indexOf("senha");
    if (senhaColIndex === -1) {
      return new Response(
        JSON.stringify({ success: false, error: "Coluna 'Senha' não encontrada na aba Usuários." }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
    const colLetter = colIndexToA1Letter(senhaColIndex);
    const novoHash = await hashPassword(novaSenha);
    await googleSheetsService.usuarios.updateValues(USUARIOS_SHEET, `${colLetter}${match.rowIndex}`, [
      [novoHash],
    ]);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[trocarSenhaController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao trocar senha." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

export interface UpdateProfileBody {
  usuario: string;
  nome?: string;
  fotoPerfil?: string;
  aniversario?: string;
}

/**
 * POST /api/auth/perfil
 * Atualiza nome e/ou foto de perfil do jogador logado, casando pela coluna
 * "Usuário" (a mesma chave usada no login) — nunca a senha.
 */
export async function updateProfileController(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as UpdateProfileBody;
    const usuario = (body.usuario || "").trim();

    if (!usuario) {
      return new Response(JSON.stringify({ success: false, error: "Usuário não informado." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const rows = await readUsuariosWithRowIndex();
    const match = resolverLinhaUsuario(rows, { usuario });

    if (!match) {
      return new Response(JSON.stringify({ success: false, error: "Usuário não encontrado." }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    const columnKeys = Object.keys(match.rec);
    const novoNome = body.nome?.trim();

    // O nome exibido no app é a coluna "Usuário" (C) — a mesma usada pro
    // login. Editar o "nome" aqui, portanto, renomeia o próprio usuário de
    // login (efeito esperado: a partir daqui, é esse novo valor que deve
    // ser digitado pra entrar).
    if (novoNome) {
      const usuarioColIndex = columnKeys.indexOf("usuario");
      if (usuarioColIndex !== -1) {
        const colLetter = colIndexToA1Letter(usuarioColIndex);
        await googleSheetsService.usuarios.updateValues(USUARIOS_SHEET, `${colLetter}${match.rowIndex}`, [
          [novoNome],
        ]);
      }
    }

    if (body.fotoPerfil !== undefined) {
      const fotoColIndex = columnKeys.indexOf("foto_do_perfil");
      if (fotoColIndex !== -1) {
        const colLetter = colIndexToA1Letter(fotoColIndex);
        await googleSheetsService.usuarios.updateValues(USUARIOS_SHEET, `${colLetter}${match.rowIndex}`, [
          [body.fotoPerfil],
        ]);
      }
    }

    // Aniversário só pode ser preenchido UMA VEZ pelo próprio jogador —
    // nunca sobrescrito depois de já preenchido (senão dava pra "mover" o
    // aniversário toda semana e liberar o item Aniversário do Market
    // sempre). Mudança depois disso só na mão, direto na planilha.
    //
    // Formato gravado é "DD/MM" (sem ano) — o padrão que a coluna já usava
    // antes de qualquer código mexer nela (confirmado ao vivo: "26/04",
    // "17/9" etc, nunca AAAA-MM-DD). O front manda AAAA-MM-DD (saída
    // natural de um <input type="date">) só porque é o formato de input
    // mais usável — convertido aqui pro formato real da planilha.
    let aniversarioAtualizado = match.rec["aniversario"] || "";
    if (body.aniversario !== undefined && !aniversarioAtualizado.trim()) {
      const novoAniversarioIso = body.aniversario.trim();
      const m = novoAniversarioIso.match(/^\d{4}-(\d{2})-(\d{2})$/);
      if (novoAniversarioIso && !m) {
        return new Response(JSON.stringify({ success: false, error: "Data de aniversário inválida." }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (m) {
        const novoAniversario = `${m[2]}/${m[1]}`;
        const aniversarioColIndex = columnKeys.indexOf("aniversario");
        if (aniversarioColIndex !== -1) {
          const colLetter = colIndexToA1Letter(aniversarioColIndex);
          await googleSheetsService.usuarios.updateValues(USUARIOS_SHEET, `${colLetter}${match.rowIndex}`, [
            [novoAniversario],
          ]);
          aniversarioAtualizado = novoAniversario;
        }
      }
    }

    const nomeAtualizado = novoNome || match.rec["usuario"] || usuario;

    // Fase D: o mapa id -> foto do perfil fica em cache compartilhado (KV, 30
    // min) para nenhuma tela reler a aba `Usuários` inteira. Quem acabou de
    // trocar a própria foto não pode ver a antiga até o TTL vencer (Global
    // Constraint 5 do plano: ação do jogador invalida o cache dela).
    await invalidarFotos();

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          id: match.rec["id"] || "",
          nome: nomeAtualizado,
          usuario: nomeAtualizado,
          tipoPerfil: match.rec["tipo_de_perfil"] || "Usuário",
          fotoPerfil: body.fotoPerfil !== undefined ? body.fotoPerfil : match.rec["foto_do_perfil"] || "",
          prestigio: match.rec["prestigio"] || "",
          aniversario: aniversarioAtualizado,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error: any) {
    console.error("[updateProfileController] Erro:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Erro ao atualizar perfil." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

function jsonResp(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/**
 * GET /api/auth/admin/usuarios — tela "Gestão de usuários" (admin): lista
 * todos os jogadores da aba Usuários com o status de acesso (1 leitura da
 * planilha, só quando o admin abre a tela). Inclui também quem está
 * bloqueado mas já não existe mais na planilha.
 */
export async function adminListarUsuariosController(request: Request): Promise<Response> {
  try {
    if (!(await requestProvesAdmin(request))) {
      return jsonResp({ success: false, error: "Acesso restrito ao admin." }, 403);
    }
    const [rows, controle] = await Promise.all([readUsuariosWithRowIndex(), lerControleAcesso(true)]);
    const vistos = new Set<string>();
    const lista = rows
      .filter((r) => (r.rec["usuario"] || "").trim() || (r.rec["id"] || "").trim())
      .map((r) => {
        const quem = { id: r.rec["id"] || "", usuario: r.rec["usuario"] || "" };
        const chave = `${normalizeComparison(quem.id)}|${normalizeComparison(quem.usuario)}`;
        if (vistos.has(chave)) return null;
        vistos.add(chave);
        const bloqueio = controle.bloqueados.find((b) => mesmoJogador(b, quem));
        const logout = controle.logouts.find((l) => mesmoJogador(l, quem));
        return {
          ...quem,
          tipoPerfil: r.rec["tipo_de_perfil"] || "Usuário",
          fotoPerfil: r.rec["foto_do_perfil"] || "",
          bloqueado: !!bloqueio,
          bloqueadoEm: bloqueio?.em || "",
          deslogadoEm: logout?.em || "",
          naPlanilha: true,
        };
      })
      .filter((x): x is NonNullable<typeof x> => !!x);
    for (const b of controle.bloqueados) {
      if (lista.some((u) => mesmoJogador(b, u))) continue;
      lista.push({
        id: b.id,
        usuario: b.usuario,
        tipoPerfil: "",
        fotoPerfil: "",
        bloqueado: true,
        bloqueadoEm: b.em,
        deslogadoEm: "",
        naPlanilha: false,
      });
    }
    return jsonResp({ success: true, data: lista });
  } catch (error: any) {
    console.error("[adminListarUsuariosController] Erro:", error);
    return jsonResp({ success: false, error: error.message || "Erro ao listar usuários." }, 500);
  }
}

/**
 * POST /api/auth/admin/acao { acao: "deslogar" | "bloquear" | "desbloquear", id, usuario }
 * Não lê a planilha — o admin já manda id/usuário vindos da lista. Grava só
 * no KV (ver acessoRevogadoService.ts).
 */
export async function adminAcaoUsuarioController(request: Request): Promise<Response> {
  try {
    if (!(await requestProvesAdmin(request))) {
      return jsonResp({ success: false, error: "Acesso restrito ao admin." }, 403);
    }
    const body = (await request.json().catch(() => ({}))) as { acao?: string; id?: string; usuario?: string };
    const acao = body.acao;
    const id = (body.id || "").trim();
    const usuario = (body.usuario || "").trim();
    if (!id && !usuario) return jsonResp({ success: false, error: "Jogador não informado." }, 400);
    if (acao !== "deslogar" && acao !== "bloquear" && acao !== "desbloquear") {
      return jsonResp({ success: false, error: "Ação inválida." }, 400);
    }
    const quem = { id, usuario };
    if (acao !== "desbloquear") {
      if (id === ADMIN_TG_ID) return jsonResp({ success: false, error: "Não dá pra fazer isso com o admin principal." }, 400);
      const payload = await verifySessionToken(extractBearerToken(request));
      if (payload && mesmoJogador(quem, { id: payload.id, usuario: payload.usuario })) {
        return jsonResp({ success: false, error: "Você não pode fazer isso com a sua própria conta." }, 400);
      }
    }

    const controle = await lerControleAcesso(true);
    const agora = new Date().toISOString();
    const registro = { id, usuario, em: agora };
    const semEle = (lista: typeof controle.bloqueados) => lista.filter((r) => !mesmoJogador(r, quem));

    let novo = controle;
    if (acao === "deslogar") {
      novo = { ...controle, logouts: [...semEle(controle.logouts), registro] };
    } else if (acao === "bloquear") {
      // Bloquear também desloga na hora.
      novo = {
        bloqueados: [...semEle(controle.bloqueados), registro],
        logouts: [...semEle(controle.logouts), registro],
      };
    } else {
      novo = { ...controle, bloqueados: semEle(controle.bloqueados) };
    }
    await salvarControleAcesso(novo);

    const textos = { deslogar: "deslogou", bloquear: "bloqueou", desbloquear: "desbloqueou" } as const;
    registrarLogSistema({
      categoria: "Ação concluída",
      oQueAconteceu: `Admin ${textos[acao]} o jogador "${usuario || id}".`,
      onde: "adminAcaoUsuarioController",
    }).catch(() => {});

    return jsonResp({ success: true });
  } catch (error: any) {
    console.error("[adminAcaoUsuarioController] Erro:", error);
    return jsonResp({ success: false, error: error.message || "Erro ao executar ação." }, 500);
  }
}
