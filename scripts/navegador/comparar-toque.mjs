// Compara o toque da versão anterior ANTES × AGORA (peças antigas do Social, alvo de 44 px do `.toque-44`).
// Cada controle traz 5 pontos; cada ponto é 'EU' (o próprio controle recebe o toque), 'CTL:<outro>' (um OUTRO controle
// recebe), 'FORA' ou a chave de um elemento que não é controle. Devolve { problemas, ampliados }.
//
// `CTL:X` antes e `EU` agora NÃO é ganho: é o meu botão passando a receber o toque que era do vizinho (o `::after` de
// 44 px cobrindo a borda do irmão). Na versão que está no ar isso é regressão, então reprova como as outras.
export function compararToque(base, agora) {
  if (base.length !== agora.length) return { problemas: [`${base.length} controles na base × ${agora.length} agora`], ampliados: 0 };
  const problemas = []; let ampliados = 0;
  base.forEach(([k, pb], i) => {
    const [ka, pa] = agora[i];
    if (k !== ka) { problemas.push(`controle diferente: ${k} × ${ka}`); return; }
    pb.forEach((b, j) => {
      const a = pa[j];
      if (a === b) return;
      if (b === 'EU') problemas.push(`${k}: perdeu o toque (agora cai em ${a})`);
      else if (b.startsWith('CTL:') && a === 'EU') problemas.push(`${k}: roubou o toque do vizinho (${b.slice(4)} recebia, agora ${k} recebe)`);
      else if (a === 'EU' || a.startsWith('CTL:')) ampliados++;
      else problemas.push(`${k}: o toque que caía em ${b} agora cai em ${a} (não é controle)`);
    });
  });
  return { problemas, ampliados };
}
