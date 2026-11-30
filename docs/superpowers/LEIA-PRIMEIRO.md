# Reorganização do Empire Hub (Beta) — por onde começar

Tudo o que foi combinado está no repositório, branch `claude/nice-euler-1yslj3`.
Uma sessão nova deve ler, nesta ordem:

1. **Protótipo aprovado (v41) — a referência visual de TODA tela do Beta:**
   `docs/superpowers/prototipos/2026-11-25-nova-navegacao.html`
   (mesmo conteúdo do artifact https://claude.ai/artifact/XMEbpSJQP2xNnb1DJNjUGF).
   Regra do usuário: o Beta tem que ficar **exatamente igual** ao protótipo,
   **sem perder nenhuma função** da versão de hoje.
2. **Especificação (o que cada tela faz, onde cada coisa fica, fases):**
   `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`
   (seção 8 = fases e o que já foi feito).
3. **Levantamento visual protótipo × Beta (medidas, cores, o que falta em cada tela):**
   `docs/superpowers/specs/2026-11-30-visual-prototipo-x-beta.md`
   + imagens lado a lado em `docs/superpowers/capturas/visual/`.
4. **Plano em andamento — Fase V (visual do protótipo):**
   `docs/superpowers/plans/2026-11-30-fase-v-visual-do-prototipo.md`
   (inclui a tabela "Cobertura": cada tela do protótipo e em que fase entra).
5. **Manual técnico do Beta (peças, regras, limites):** `docs/beta-fundacoes.md`.
6. Regras permanentes do projeto: `CLAUDE.md`.

## Situação em 2026-11-30

| Fase | Estado |
|---|---|
| 0, 0a, 0b, 1a | feitas (1a em produção com a chave desligada) |
| 1b casca, 1c Início, 2 Charts | feitas na branch, só na prévia (não publicadas) |
| **V visual do protótipo** | **em andamento**: T1 tokens/comparador ✅, T2 topo/barra/mini player ✅, T3 folhas/Criar/Meu Império/Notificações ✅, **T4 Início › Para você em andamento**; faltam T5 Premiações, T6 Turnês, T7 Empire TV do Início, T8 Charts, T9 menu ⋯/Compartilhar, T10 conferência final |
| 3 Catálogo/Fórum, 4 Social, 1d Sala da TV | depois da V, já nascendo no visual do protótipo |
| 5 modo claro, 6 limpeza | por último |

## Como conferir uma tela

`node scripts/navegador/visual/comparar.mjs <tela>` gera o par protótipo × Beta
em `docs/superpowers/capturas/visual/`. `node scripts/navegador/beta-casca.mjs`
e `beta-charts.mjs` testam as funções e conferem, pixel a pixel, que a versão
anterior não mudou.

## Publicação

Nada da 1b em diante foi para produção. Publicar só com OK do usuário, fora da
transmissão das 21h (Brasília), com a chave do Beta desligada.
