// Cria o elenco de NPCs chamando o "gerar lote" do admin até chegar à meta (custo único; o mesmo que tocar
// no botão da tela /admin/npcs várias vezes). Cada lote gasta 3 chamadas do orçamento diário.
// Os NPCs nascem inativos: depois de revisar, toque em "Ativar todos" na tela.
//   BASE=https://<endereço do app> TOKEN=<token de sessão de um admin> node scripts/npc-criar-elenco.mjs [meta=400]
const BASE = (process.env.BASE || '').replace(/\/+$/, '');
const TOKEN = process.env.TOKEN || '';
const META = Number(process.argv[2]) || 400;
if (!BASE || !TOKEN) {
  console.error('Defina BASE e TOKEN (veja o comentário no topo do arquivo).');
  process.exit(2);
}

async function pedir(corpo) {
  const r = await fetch(`${BASE}/api/admin/npc/elenco`, {
    method: corpo ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.erro || `Falha (${r.status}).`);
  return j;
}

let total = (await pedir()).npcs.length;
let semNada = 0;
while (total < META && semNada < 3) {
  const r = await pedir({ acao: 'gerar' });
  total += r.criados;
  semNada = r.criados ? 0 : semNada + 1;
  console.log(`+${r.criados} (${r.rejeitados} recusados) → ${total}/${META}`);
}
console.log(total >= META ? 'Elenco completo. Revise na tela /admin/npcs e toque em "Ativar todos".' : 'Parei: três lotes seguidos sem ninguém novo.');
