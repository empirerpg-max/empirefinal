# Casca nova do Beta — conferência no navegador

Gerado por `node scripts/navegador/casca-beta.mjs` contra http://localhost:8799. Login e `/api/*` simulados, hosts de fora bloqueados.

**864/912 ok** — 48 falha(s); prints em `saida/falhas/`.

| Parte | ok | falha |
|---|---|---|
| Versão anterior | 70 | 0 |
| Medidas do Beta | 111 | 0 |
| Abas | 174 | 0 |
| Criar | 197 | 36 |
| Meu Império | 158 | 0 |
| Barra lateral | 22 | 0 |
| Topo e fileiras | 34 | 0 |
| Links diretos | 33 | 12 |
| Vendo como | 24 | 0 |
| Sino | 8 | 0 |
| Troca de versão | 12 | 0 |
| Mini player | 14 | 0 |
| Puxar para atualizar | 7 | 0 |

| # | Parte | Passo | Resultado |
|---|---|---|---|
| 1 | Versão anterior | jogador comum (chave desligada) 320px: ☰ e barra de hoje, nada do Beta | ok |
| 2 | Versão anterior | jogador comum (chave desligada) 320px: sem rolagem lateral e sem erro | ok |
| 3 | Versão anterior | jogador comum (chave desligada) 320px: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 4 | Versão anterior | jogador comum (chave desligada) 360px: ☰ e barra de hoje, nada do Beta | ok |
| 5 | Versão anterior | jogador comum (chave desligada) 360px: sem rolagem lateral e sem erro | ok |
| 6 | Versão anterior | jogador comum (chave desligada) 360px: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 7 | Versão anterior | jogador comum (chave desligada) 390px: ☰ e barra de hoje, nada do Beta | ok |
| 8 | Versão anterior | jogador comum (chave desligada) 390px: sem rolagem lateral e sem erro | ok |
| 9 | Versão anterior | jogador comum (chave desligada) 390px: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 10 | Versão anterior | jogador comum (chave desligada) 768px: ☰ e barra de hoje, nada do Beta | ok |
| 11 | Versão anterior | jogador comum (chave desligada) 768px: sem rolagem lateral e sem erro | ok |
| 12 | Versão anterior | jogador comum (chave desligada) 768px: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 13 | Versão anterior | jogador comum (chave desligada) 1300px: ☰ e barra de hoje, nada do Beta | ok |
| 14 | Versão anterior | jogador comum (chave desligada) 1300px: sem rolagem lateral e sem erro | ok |
| 15 | Versão anterior | jogador comum (chave desligada) 1300px: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 16 | Versão anterior | jogador comum (chave desligada) 390px texto 130%: ☰ e barra de hoje, nada do Beta | ok |
| 17 | Versão anterior | jogador comum (chave desligada) 390px 130%: sem rolagem lateral e sem erro | ok |
| 18 | Versão anterior | jogador comum (chave desligada) 390px 130%: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 19 | Versão anterior | admin na versão anterior 320px: ☰ e barra de hoje, nada do Beta | ok |
| 20 | Versão anterior | admin na versão anterior 320px: sem rolagem lateral e sem erro | ok |
| 21 | Versão anterior | admin na versão anterior 320px: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 22 | Versão anterior | admin na versão anterior 360px: ☰ e barra de hoje, nada do Beta | ok |
| 23 | Versão anterior | admin na versão anterior 360px: sem rolagem lateral e sem erro | ok |
| 24 | Versão anterior | admin na versão anterior 360px: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 25 | Versão anterior | admin na versão anterior 390px: ☰ e barra de hoje, nada do Beta | ok |
| 26 | Versão anterior | admin na versão anterior 390px: sem rolagem lateral e sem erro | ok |
| 27 | Versão anterior | admin na versão anterior 390px: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 28 | Versão anterior | admin na versão anterior 768px: ☰ e barra de hoje, nada do Beta | ok |
| 29 | Versão anterior | admin na versão anterior 768px: sem rolagem lateral e sem erro | ok |
| 30 | Versão anterior | admin na versão anterior 768px: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 31 | Versão anterior | admin na versão anterior 1300px: ☰ e barra de hoje, nada do Beta | ok |
| 32 | Versão anterior | admin na versão anterior 1300px: sem rolagem lateral e sem erro | ok |
| 33 | Versão anterior | admin na versão anterior 1300px: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 34 | Versão anterior | admin na versão anterior 390px texto 130%: ☰ e barra de hoje, nada do Beta | ok |
| 35 | Versão anterior | admin na versão anterior 390px 130%: sem rolagem lateral e sem erro | ok |
| 36 | Versão anterior | admin na versão anterior 390px 130%: não baixa os pedaços do Beta (CascaBeta/MeuImperio) | ok |
| 37 | Versão anterior | ☰ Acesso Rápido → /acesso-rapido | ok |
| 38 | Versão anterior | ☰ Acesso Rápido: menu fechou | ok |
| 39 | Versão anterior | ☰ Empire Artists → /artistas?filter=all | ok |
| 40 | Versão anterior | ☰ Empire Artists: menu fechou | ok |
| 41 | Versão anterior | ☰ Discografia → /empire-play/albuns | ok |
| 42 | Versão anterior | ☰ Discografia: menu fechou | ok |
| 43 | Versão anterior | ☰ Playlists → /empire-play/playlists | ok |
| 44 | Versão anterior | ☰ Playlists: menu fechou | ok |
| 45 | Versão anterior | ☰ Market → /market | ok |
| 46 | Versão anterior | ☰ Market: menu fechou | ok |
| 47 | Versão anterior | ☰ Guia de Sobrevivência → /tutorial | ok |
| 48 | Versão anterior | ☰ Guia de Sobrevivência: menu fechou | ok |
| 49 | Versão anterior | ☰ Guia de Sobrevivência: página de hoje (Aprenda a dominar) | ok |
| 50 | Versão anterior | ☰ Sair: limpa o login e recarrega | ok |
| 51 | Versão anterior | barra de hoje: Início → URL esperada | ok |
| 52 | Versão anterior | barra de hoje: Catálogo → URL esperada | ok |
| 53 | Versão anterior | barra de hoje: Tour → URL esperada | ok |
| 54 | Versão anterior | barra de hoje: Empire TV → URL esperada | ok |
| 55 | Versão anterior | barra de hoje: Charts → URL esperada | ok |
| 56 | Versão anterior | barra de hoje: Ponto → URL esperada | ok |
| 57 | Versão anterior | barra de hoje: Social → URL esperada | ok |
| 58 | Versão anterior | barra de hoje: Acervo → URL esperada | ok |
| 59 | Versão anterior | barra de hoje: Perfil → URL esperada | ok |
| 60 | Versão anterior | barra de hoje: Criar → URL esperada | ok |
| 61 | Versão anterior | anterior /: sem fileira/Meu Império/Geist/topo do Beta | ok |
| 62 | Versão anterior | anterior / abre → URL esperada | ok |
| 63 | Versão anterior | anterior /perfil: sem fileira/Meu Império/Geist/topo do Beta | ok |
| 64 | Versão anterior | anterior /perfil abre → URL esperada | ok |
| 65 | Versão anterior | anterior /social: sem fileira/Meu Império/Geist/topo do Beta | ok |
| 66 | Versão anterior | anterior /social abre → URL esperada | ok |
| 67 | Versão anterior | anterior /acervo: sem fileira/Meu Império/Geist/topo do Beta | ok |
| 68 | Versão anterior | anterior /acervo abre → URL esperada | ok |
| 69 | Versão anterior | anterior /charts: sem fileira/Meu Império/Geist/topo do Beta | ok |
| 70 | Versão anterior | anterior /charts abre → URL esperada | ok |
| 71 | Medidas do Beta | 320px /: sem rolagem horizontal | ok |
| 72 | Medidas do Beta | 320px: topo sem botões sobrepostos e dentro da tela (6 botões) | ok |
| 73 | Medidas do Beta | 320px: barra/trilho/lateral sem itens sobrepostos (5 itens) | ok |
| 74 | Medidas do Beta | 320px: todo botão do topo/barra/lateral ≥ 44×44 | ok |
| 75 | Medidas do Beta | 320px: rótulos da barra/trilho inteiros e ≤ 11,5 px | ok |
| 76 | Medidas do Beta | 320px: "EMPIRE HUB" só com topo ≥ 420 px | ok |
| 77 | Medidas do Beta | 320px: botões do topo/lateral com cursor de mãozinha | ok |
| 78 | Medidas do Beta | 320px: navegação de celular | ok |
| 79 | Medidas do Beta | 320px /: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 80 | Medidas do Beta | 320px /: sem erro no console | ok |
| 81 | Medidas do Beta | 320px /acervo: sem rolagem horizontal | ok |
| 82 | Medidas do Beta | 320px /acervo: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 83 | Medidas do Beta | 320px /acervo: sem erro no console | ok |
| 84 | Medidas do Beta | 320px /perfil: sem rolagem horizontal | ok |
| 85 | Medidas do Beta | 320px /perfil: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 86 | Medidas do Beta | 320px /perfil: sem erro no console | ok |
| 87 | Medidas do Beta | 360px /: sem rolagem horizontal | ok |
| 88 | Medidas do Beta | 360px: topo sem botões sobrepostos e dentro da tela (6 botões) | ok |
| 89 | Medidas do Beta | 360px: barra/trilho/lateral sem itens sobrepostos (5 itens) | ok |
| 90 | Medidas do Beta | 360px: todo botão do topo/barra/lateral ≥ 44×44 | ok |
| 91 | Medidas do Beta | 360px: rótulos da barra/trilho inteiros e ≤ 11,5 px | ok |
| 92 | Medidas do Beta | 360px: "EMPIRE HUB" só com topo ≥ 420 px | ok |
| 93 | Medidas do Beta | 360px: botões do topo/lateral com cursor de mãozinha | ok |
| 94 | Medidas do Beta | 360px: navegação de celular | ok |
| 95 | Medidas do Beta | 360px /: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 96 | Medidas do Beta | 360px /: sem erro no console | ok |
| 97 | Medidas do Beta | 360px /acervo: sem rolagem horizontal | ok |
| 98 | Medidas do Beta | 360px /acervo: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 99 | Medidas do Beta | 360px /acervo: sem erro no console | ok |
| 100 | Medidas do Beta | 360px /perfil: sem rolagem horizontal | ok |
| 101 | Medidas do Beta | 360px /perfil: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 102 | Medidas do Beta | 360px /perfil: sem erro no console | ok |
| 103 | Medidas do Beta | 390px /: sem rolagem horizontal | ok |
| 104 | Medidas do Beta | 390px: topo sem botões sobrepostos e dentro da tela (6 botões) | ok |
| 105 | Medidas do Beta | 390px: barra/trilho/lateral sem itens sobrepostos (5 itens) | ok |
| 106 | Medidas do Beta | 390px: todo botão do topo/barra/lateral ≥ 44×44 | ok |
| 107 | Medidas do Beta | 390px: rótulos da barra/trilho inteiros e ≤ 11,5 px | ok |
| 108 | Medidas do Beta | 390px: "EMPIRE HUB" só com topo ≥ 420 px | ok |
| 109 | Medidas do Beta | 390px: botões do topo/lateral com cursor de mãozinha | ok |
| 110 | Medidas do Beta | 390px: navegação de celular | ok |
| 111 | Medidas do Beta | 390px /: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 112 | Medidas do Beta | 390px /: sem erro no console | ok |
| 113 | Medidas do Beta | 390px /acervo: sem rolagem horizontal | ok |
| 114 | Medidas do Beta | 390px /acervo: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 115 | Medidas do Beta | 390px /acervo: sem erro no console | ok |
| 116 | Medidas do Beta | 390px /perfil: sem rolagem horizontal | ok |
| 117 | Medidas do Beta | 390px /perfil: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 118 | Medidas do Beta | 390px /perfil: sem erro no console | ok |
| 119 | Medidas do Beta | 768px /: sem rolagem horizontal | ok |
| 120 | Medidas do Beta | 768px: topo sem botões sobrepostos e dentro da tela (6 botões) | ok |
| 121 | Medidas do Beta | 768px: barra/trilho/lateral sem itens sobrepostos (5 itens) | ok |
| 122 | Medidas do Beta | 768px: todo botão do topo/barra/lateral ≥ 44×44 | ok |
| 123 | Medidas do Beta | 768px: rótulos da barra/trilho inteiros e ≤ 11,5 px | ok |
| 124 | Medidas do Beta | 768px: "EMPIRE HUB" só com topo ≥ 420 px | ok |
| 125 | Medidas do Beta | 768px: botões do topo/lateral com cursor de mãozinha | ok |
| 126 | Medidas do Beta | 768px: navegação de tablet | ok |
| 127 | Medidas do Beta | 768px /: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 128 | Medidas do Beta | 768px /: sem erro no console | ok |
| 129 | Medidas do Beta | 768px /acervo: sem rolagem horizontal | ok |
| 130 | Medidas do Beta | 768px /acervo: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 131 | Medidas do Beta | 768px /acervo: sem erro no console | ok |
| 132 | Medidas do Beta | 768px /perfil: sem rolagem horizontal | ok |
| 133 | Medidas do Beta | 768px /perfil: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 134 | Medidas do Beta | 768px /perfil: sem erro no console | ok |
| 135 | Medidas do Beta | 1300px /: sem rolagem horizontal | ok |
| 136 | Medidas do Beta | 1300px: topo sem botões sobrepostos e dentro da tela (4 botões) | ok |
| 137 | Medidas do Beta | 1300px: barra/trilho/lateral sem itens sobrepostos (12 itens) | ok |
| 138 | Medidas do Beta | 1300px: todo botão do topo/barra/lateral ≥ 44×44 | ok |
| 139 | Medidas do Beta | 1300px: botões do topo/lateral com cursor de mãozinha | ok |
| 140 | Medidas do Beta | 1300px: navegação de computador | ok |
| 141 | Medidas do Beta | 1300px: conteúdo ≤ ~1100 px | ok |
| 142 | Medidas do Beta | 1300px /: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 143 | Medidas do Beta | 1300px /: sem erro no console | ok |
| 144 | Medidas do Beta | 1300px /acervo: sem rolagem horizontal | ok |
| 145 | Medidas do Beta | 1300px /acervo: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 146 | Medidas do Beta | 1300px /acervo: sem erro no console | ok |
| 147 | Medidas do Beta | 1300px /perfil: sem rolagem horizontal | ok |
| 148 | Medidas do Beta | 1300px /perfil: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 149 | Medidas do Beta | 1300px /perfil: sem erro no console | ok |
| 150 | Medidas do Beta | 390px texto 130% /: sem rolagem horizontal | ok |
| 151 | Medidas do Beta | 390px texto 130%: topo sem botões sobrepostos e dentro da tela (6 botões) | ok |
| 152 | Medidas do Beta | 390px texto 130%: barra/trilho/lateral sem itens sobrepostos (5 itens) | ok |
| 153 | Medidas do Beta | 390px texto 130%: todo botão do topo/barra/lateral ≥ 44×44 | ok |
| 154 | Medidas do Beta | 390px texto 130%: rótulos da barra/trilho inteiros e ≤ 11,5 px | ok |
| 155 | Medidas do Beta | 390px texto 130%: "EMPIRE HUB" só com topo ≥ 420 px | ok |
| 156 | Medidas do Beta | 390px texto 130%: botões do topo/lateral com cursor de mãozinha | ok |
| 157 | Medidas do Beta | 390px texto 130%: navegação de celular | ok |
| 158 | Medidas do Beta | 390px texto 130% /: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 159 | Medidas do Beta | 390px texto 130% /: sem erro no console | ok |
| 160 | Medidas do Beta | 390px texto 130% /acervo: sem rolagem horizontal | ok |
| 161 | Medidas do Beta | 390px texto 130% /acervo: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 162 | Medidas do Beta | 390px texto 130% /acervo: sem erro no console | ok |
| 163 | Medidas do Beta | 390px texto 130% /perfil: sem rolagem horizontal | ok |
| 164 | Medidas do Beta | 390px texto 130% /perfil: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 165 | Medidas do Beta | 390px texto 130% /perfil: sem erro no console | ok |
| 166 | Medidas do Beta | 320px texto 130% /: sem rolagem horizontal | ok |
| 167 | Medidas do Beta | 320px texto 130%: topo sem botões sobrepostos e dentro da tela (6 botões) | ok |
| 168 | Medidas do Beta | 320px texto 130%: barra/trilho/lateral sem itens sobrepostos (5 itens) | ok |
| 169 | Medidas do Beta | 320px texto 130%: todo botão do topo/barra/lateral ≥ 44×44 | ok |
| 170 | Medidas do Beta | 320px texto 130%: rótulos da barra/trilho inteiros e ≤ 11,5 px | ok |
| 171 | Medidas do Beta | 320px texto 130%: "EMPIRE HUB" só com topo ≥ 420 px | ok |
| 172 | Medidas do Beta | 320px texto 130%: botões do topo/lateral com cursor de mãozinha | ok |
| 173 | Medidas do Beta | 320px texto 130%: navegação de celular | ok |
| 174 | Medidas do Beta | 320px texto 130% /: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 175 | Medidas do Beta | 320px texto 130% /: sem erro no console | ok |
| 176 | Medidas do Beta | 320px texto 130% /acervo: sem rolagem horizontal | ok |
| 177 | Medidas do Beta | 320px texto 130% /acervo: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 178 | Medidas do Beta | 320px texto 130% /acervo: sem erro no console | ok |
| 179 | Medidas do Beta | 320px texto 130% /perfil: sem rolagem horizontal | ok |
| 180 | Medidas do Beta | 320px texto 130% /perfil: nenhum texto cortado nas fileiras (ScrollRow) | ok |
| 181 | Medidas do Beta | 320px texto 130% /perfil: sem erro no console | ok |
| 182 | Abas | 390px / marca Início | ok |
| 183 | Abas | 390px / abre → URL esperada | ok |
| 184 | Abas | 390px /tv marca Início | ok |
| 185 | Abas | 390px /tv abre → URL esperada | ok |
| 186 | Abas | 390px /tours marca Início | ok |
| 187 | Abas | 390px /tours abre → URL esperada | ok |
| 188 | Abas | 390px /empire-play marca Catálogo | ok |
| 189 | Abas | 390px /empire-play abre → URL esperada | ok |
| 190 | Abas | 390px /empire-play/playlists/pl1 marca Catálogo | ok |
| 191 | Abas | 390px /empire-play/playlists/pl1 abre → URL esperada | ok |
| 192 | Abas | 390px /artistas/Artista Teste marca Catálogo | ok |
| 193 | Abas | 390px /artistas/Artista Teste abre → URL esperada | ok |
| 194 | Abas | 390px /empire-play/forum marca Fórum | ok |
| 195 | Abas | 390px /empire-play/forum abre → URL esperada | ok |
| 196 | Abas | 390px /charts marca Charts | ok |
| 197 | Abas | 390px /charts abre → URL esperada | ok |
| 198 | Abas | 390px /social marca Social | ok |
| 199 | Abas | 390px /social abre → URL esperada | ok |
| 200 | Abas | 390px /acervo marca Social | ok |
| 201 | Abas | 390px /acervo abre → URL esperada | ok |
| 202 | Abas | 390px /perfil marca nenhuma aba | ok |
| 203 | Abas | 390px /perfil abre → URL esperada | ok |
| 204 | Abas | 390px /empire-play/gestao marca nenhuma aba | ok |
| 205 | Abas | 390px /empire-play/gestao abre → URL esperada | ok |
| 206 | Abas | 390px /empire-play/gestao-presave marca nenhuma aba | ok |
| 207 | Abas | 390px /empire-play/gestao-presave abre → URL esperada | ok |
| 208 | Abas | 390px /ponto marca nenhuma aba | ok |
| 209 | Abas | 390px /ponto abre → URL esperada | ok |
| 210 | Abas | 390px /market marca nenhuma aba | ok |
| 211 | Abas | 390px /market abre → URL esperada | ok |
| 212 | Abas | 390px /market/leilao marca nenhuma aba | ok |
| 213 | Abas | 390px /market/leilao abre → URL esperada | ok |
| 214 | Abas | 390px /premiacoes/votacao marca nenhuma aba | ok |
| 215 | Abas | 390px /premiacoes/votacao abre → URL esperada | ok |
| 216 | Abas | 390px /premiacoes/indicar marca nenhuma aba | ok |
| 217 | Abas | 390px /premiacoes/indicar abre → URL esperada | ok |
| 218 | Abas | 390px /beta-admin marca nenhuma aba | ok |
| 219 | Abas | 390px /beta-admin abre → URL esperada | ok |
| 220 | Abas | 390px /tutorial marca nenhuma aba | ok |
| 221 | Abas | 390px /tutorial abre → URL esperada | ok |
| 222 | Abas | 390px /acoes/tour marca nenhuma aba | ok |
| 223 | Abas | 390px /acoes/tour abre → URL esperada | ok |
| 224 | Abas | 768px / marca Início | ok |
| 225 | Abas | 768px / abre → URL esperada | ok |
| 226 | Abas | 768px /tv marca Início | ok |
| 227 | Abas | 768px /tv abre → URL esperada | ok |
| 228 | Abas | 768px /tours marca Início | ok |
| 229 | Abas | 768px /tours abre → URL esperada | ok |
| 230 | Abas | 768px /empire-play marca Catálogo | ok |
| 231 | Abas | 768px /empire-play abre → URL esperada | ok |
| 232 | Abas | 768px /empire-play/playlists/pl1 marca Catálogo | ok |
| 233 | Abas | 768px /empire-play/playlists/pl1 abre → URL esperada | ok |
| 234 | Abas | 768px /artistas/Artista Teste marca Catálogo | ok |
| 235 | Abas | 768px /artistas/Artista Teste abre → URL esperada | ok |
| 236 | Abas | 768px /empire-play/forum marca Fórum | ok |
| 237 | Abas | 768px /empire-play/forum abre → URL esperada | ok |
| 238 | Abas | 768px /charts marca Charts | ok |
| 239 | Abas | 768px /charts abre → URL esperada | ok |
| 240 | Abas | 768px /social marca Social | ok |
| 241 | Abas | 768px /social abre → URL esperada | ok |
| 242 | Abas | 768px /acervo marca Social | ok |
| 243 | Abas | 768px /acervo abre → URL esperada | ok |
| 244 | Abas | 768px /perfil marca Início | ok |
| 245 | Abas | 768px /perfil abre → URL esperada | ok |
| 246 | Abas | 768px /empire-play/gestao marca nenhuma aba | ok |
| 247 | Abas | 768px /empire-play/gestao abre → URL esperada | ok |
| 248 | Abas | 768px /empire-play/gestao-presave marca nenhuma aba | ok |
| 249 | Abas | 768px /empire-play/gestao-presave abre → URL esperada | ok |
| 250 | Abas | 768px /ponto marca Início | ok |
| 251 | Abas | 768px /ponto abre → URL esperada | ok |
| 252 | Abas | 768px /market marca nenhuma aba | ok |
| 253 | Abas | 768px /market abre → URL esperada | ok |
| 254 | Abas | 768px /market/leilao marca nenhuma aba | ok |
| 255 | Abas | 768px /market/leilao abre → URL esperada | ok |
| 256 | Abas | 768px /premiacoes/votacao marca nenhuma aba | ok |
| 257 | Abas | 768px /premiacoes/votacao abre → URL esperada | ok |
| 258 | Abas | 768px /premiacoes/indicar marca nenhuma aba | ok |
| 259 | Abas | 768px /premiacoes/indicar abre → URL esperada | ok |
| 260 | Abas | 768px /beta-admin marca nenhuma aba | ok |
| 261 | Abas | 768px /beta-admin abre → URL esperada | ok |
| 262 | Abas | 768px /tutorial marca Início | ok |
| 263 | Abas | 768px /tutorial abre → URL esperada | ok |
| 264 | Abas | 768px /acoes/tour marca nenhuma aba | ok |
| 265 | Abas | 768px /acoes/tour abre → URL esperada | ok |
| 266 | Abas | 1300px / marca Início | ok |
| 267 | Abas | 1300px / abre → URL esperada | ok |
| 268 | Abas | 1300px /tv marca Início | ok |
| 269 | Abas | 1300px /tv abre → URL esperada | ok |
| 270 | Abas | 1300px /tours marca Início | ok |
| 271 | Abas | 1300px /tours abre → URL esperada | ok |
| 272 | Abas | 1300px /empire-play marca Catálogo | ok |
| 273 | Abas | 1300px /empire-play abre → URL esperada | ok |
| 274 | Abas | 1300px /empire-play/playlists/pl1 marca Catálogo | ok |
| 275 | Abas | 1300px /empire-play/playlists/pl1 abre → URL esperada | ok |
| 276 | Abas | 1300px /artistas/Artista Teste marca Catálogo | ok |
| 277 | Abas | 1300px /artistas/Artista Teste abre → URL esperada | ok |
| 278 | Abas | 1300px /empire-play/forum marca Fórum | ok |
| 279 | Abas | 1300px /empire-play/forum abre → URL esperada | ok |
| 280 | Abas | 1300px /charts marca Charts | ok |
| 281 | Abas | 1300px /charts abre → URL esperada | ok |
| 282 | Abas | 1300px /social marca Social | ok |
| 283 | Abas | 1300px /social abre → URL esperada | ok |
| 284 | Abas | 1300px /acervo marca Social | ok |
| 285 | Abas | 1300px /acervo abre → URL esperada | ok |
| 286 | Abas | 1300px /perfil marca Início | ok |
| 287 | Abas | 1300px /perfil abre → URL esperada | ok |
| 288 | Abas | 1300px /empire-play/gestao marca nenhuma aba | ok |
| 289 | Abas | 1300px /empire-play/gestao abre → URL esperada | ok |
| 290 | Abas | 1300px /empire-play/gestao-presave marca nenhuma aba | ok |
| 291 | Abas | 1300px /empire-play/gestao-presave abre → URL esperada | ok |
| 292 | Abas | 1300px /ponto marca Início | ok |
| 293 | Abas | 1300px /ponto abre → URL esperada | ok |
| 294 | Abas | 1300px /market marca nenhuma aba | ok |
| 295 | Abas | 1300px /market abre → URL esperada | ok |
| 296 | Abas | 1300px /market/leilao marca nenhuma aba | ok |
| 297 | Abas | 1300px /market/leilao abre → URL esperada | ok |
| 298 | Abas | 1300px /premiacoes/votacao marca nenhuma aba | ok |
| 299 | Abas | 1300px /premiacoes/votacao abre → URL esperada | ok |
| 300 | Abas | 1300px /premiacoes/indicar marca nenhuma aba | ok |
| 301 | Abas | 1300px /premiacoes/indicar abre → URL esperada | ok |
| 302 | Abas | 1300px /beta-admin marca nenhuma aba | ok |
| 303 | Abas | 1300px /beta-admin abre → URL esperada | ok |
| 304 | Abas | 1300px /tutorial marca Início | ok |
| 305 | Abas | 1300px /tutorial abre → URL esperada | ok |
| 306 | Abas | 1300px /acoes/tour marca nenhuma aba | ok |
| 307 | Abas | 1300px /acoes/tour abre → URL esperada | ok |
| 308 | Abas | 320px toque em Início → URL esperada | ok |
| 309 | Abas | 320px Início fica marcada | ok |
| 310 | Abas | 320px toque em Catálogo → URL esperada | ok |
| 311 | Abas | 320px Catálogo fica marcada | ok |
| 312 | Abas | 320px toque em Fórum → URL esperada | ok |
| 313 | Abas | 320px Fórum fica marcada | ok |
| 314 | Abas | 320px toque em Charts → URL esperada | ok |
| 315 | Abas | 320px Charts fica marcada | ok |
| 316 | Abas | 320px toque em Social → URL esperada | ok |
| 317 | Abas | 320px Social fica marcada | ok |
| 318 | Abas | 320px tocar a aba ativa leva o #app-scroll ao topo | ok |
| 319 | Abas | 320px Catálogo → playlist, Início, Catálogo volta à playlist | ok |
| 320 | Abas | 390px toque em Início → URL esperada | ok |
| 321 | Abas | 390px Início fica marcada | ok |
| 322 | Abas | 390px toque em Catálogo → URL esperada | ok |
| 323 | Abas | 390px Catálogo fica marcada | ok |
| 324 | Abas | 390px toque em Fórum → URL esperada | ok |
| 325 | Abas | 390px Fórum fica marcada | ok |
| 326 | Abas | 390px toque em Charts → URL esperada | ok |
| 327 | Abas | 390px Charts fica marcada | ok |
| 328 | Abas | 390px toque em Social → URL esperada | ok |
| 329 | Abas | 390px Social fica marcada | ok |
| 330 | Abas | 390px tocar a aba ativa leva o #app-scroll ao topo | ok |
| 331 | Abas | 390px Catálogo → playlist, Início, Catálogo volta à playlist | ok |
| 332 | Abas | 768px toque em Início → URL esperada | ok |
| 333 | Abas | 768px Início fica marcada | ok |
| 334 | Abas | 768px toque em Catálogo → URL esperada | ok |
| 335 | Abas | 768px Catálogo fica marcada | ok |
| 336 | Abas | 768px toque em Fórum → URL esperada | ok |
| 337 | Abas | 768px Fórum fica marcada | ok |
| 338 | Abas | 768px toque em Charts → URL esperada | ok |
| 339 | Abas | 768px Charts fica marcada | ok |
| 340 | Abas | 768px toque em Social → URL esperada | ok |
| 341 | Abas | 768px Social fica marcada | ok |
| 342 | Abas | 768px tocar a aba ativa leva o #app-scroll ao topo | ok |
| 343 | Abas | 768px Catálogo → playlist, Início, Catálogo volta à playlist | ok |
| 344 | Abas | 1300px toque em Início → URL esperada | ok |
| 345 | Abas | 1300px Início fica marcada | ok |
| 346 | Abas | 1300px toque em Catálogo → URL esperada | ok |
| 347 | Abas | 1300px Catálogo fica marcada | ok |
| 348 | Abas | 1300px toque em Fórum → URL esperada | ok |
| 349 | Abas | 1300px Fórum fica marcada | ok |
| 350 | Abas | 1300px toque em Charts → URL esperada | ok |
| 351 | Abas | 1300px Charts fica marcada | ok |
| 352 | Abas | 1300px toque em Social → URL esperada | ok |
| 353 | Abas | 1300px Social fica marcada | ok |
| 354 | Abas | 1300px tocar a aba ativa leva o #app-scroll ao topo | ok |
| 355 | Abas | 1300px Catálogo → playlist, Início, Catálogo volta à playlist | ok |
| 356 | Criar | 390px musica: URL /empire-play/gestao?tab=musica, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=musica","okTela":false,"semFolhaCriar":true} ([print](falhas/001-390px-musica-URL-empire-play-gestao-tab-musica-tela-certa-folha-fechad.png)) |
| 357 | Criar | 390px musica: 1 voltar → tela de origem sem folha | ok |
| 358 | Criar | 390px musica: sem erro no console | ok |
| 359 | Criar | 390px video: URL /empire-play/gestao?tab=video, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=video","okTela":false,"semFolhaCriar":true} ([print](falhas/002-390px-video-URL-empire-play-gestao-tab-video-tela-certa-folha-fechada.png)) |
| 360 | Criar | 390px video: 1 voltar → tela de origem sem folha | ok |
| 361 | Criar | 390px video: sem erro no console | ok |
| 362 | Criar | 390px album › album-registrar: URL /empire-play/gestao?tab=album, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=album","okTela":false,"semFolhaCriar":true} ([print](falhas/003-390px-album-album-registrar-URL-empire-play-gestao-tab-album-tela-cert.png)) |
| 363 | Criar | 390px album-registrar: 1 voltar → tela de origem sem folha | ok |
| 364 | Criar | 390px album-registrar: sem erro no console | **FALHA** ["console: Erro ao carregar músicas em chart: Error: resposta inesperada\n    at http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js:1:64377 (http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js)"] ([print](falhas/004-390px-album-registrar-sem-erro-no-console.png)) |
| 365 | Criar | 390px album › album-substituir: URL /empire-play/gestao?tab=album&acao=substituir, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=album","okTela":false,"semFolhaCriar":true} ([print](falhas/005-390px-album-album-substituir-URL-empire-play-gestao-tab-album-acao-sub.png)) |
| 366 | Criar | 390px album-substituir: 1 voltar → tela de origem sem folha | ok |
| 367 | Criar | 390px album-substituir: sem erro no console | **FALHA** ["console: Erro ao carregar álbuns: Error: resposta inesperada\n    at http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js:1:82349 (http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js)","console: Erro ao carregar perfil: Error: resposta inesperada\n    at http://localhost ([print](falhas/006-390px-album-substituir-sem-erro-no-console.png)) |
| 368 | Criar | 390px album › album-retroativo: URL /empire-play/gestao?tab=album&acao=retroativo, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=album","okTela":false,"semFolhaCriar":true} ([print](falhas/007-390px-album-album-retroativo-URL-empire-play-gestao-tab-album-acao-ret.png)) |
| 369 | Criar | 390px album-retroativo: 1 voltar → tela de origem sem folha | ok |
| 370 | Criar | 390px album-retroativo: sem erro no console | **FALHA** ["console: Erro ao carregar músicas em chart: Error: resposta inesperada\n    at http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js:1:64377 (http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js)"] ([print](falhas/008-390px-album-retroativo-sem-erro-no-console.png)) |
| 371 | Criar | 390px presave › presave-nova: URL /empire-play/gestao-presave?aba=nova, tela certa, folha fechada | ok |
| 372 | Criar | 390px presave-nova: 1 voltar → tela de origem sem folha | **FALHA** {"url":"/empire-play/gestao-presave?aba=nova","over":null,"folha":false,"len":4} ([print](falhas/009-390px-presave-nova-1-voltar-tela-de-origem-sem-folha.png)) |
| 373 | Criar | 390px presave-nova: sem erro no console | ok |
| 374 | Criar | 390px presave › presave-minhas: URL /empire-play/gestao-presave?aba=minhas, tela certa, folha fechada | ok |
| 375 | Criar | 390px presave-minhas: 1 voltar → tela de origem sem folha | ok |
| 376 | Criar | 390px presave-minhas: sem erro no console | ok |
| 377 | Criar | 390px post: URL /social?novo=1, tela certa, folha fechada | ok |
| 378 | Criar | 390px post: 1 voltar → tela de origem sem folha | **FALHA** {"url":"/social?novo=1","over":null,"folha":false,"len":4} ([print](falhas/010-390px-post-1-voltar-tela-de-origem-sem-folha.png)) |
| 379 | Criar | 390px post: sem erro no console | ok |
| 380 | Criar | 390px faixa-album: URL /empire-play/gestao?acao=faixa-album, tela certa, folha fechada | ok |
| 381 | Criar | 390px faixa-album: 1 voltar → tela de origem sem folha | ok |
| 382 | Criar | 390px faixa-album: sem erro no console | ok |
| 383 | Criar | 390px editar: URL /meus-lancamentos, tela certa, folha fechada | ok |
| 384 | Criar | 390px editar: 1 voltar → tela de origem sem folha | ok |
| 385 | Criar | 390px editar: sem erro no console | ok |
| 386 | Criar | 390px Mais › antigo: URL /empire-play/gestao/album-antigo, tela certa, folha fechada | ok |
| 387 | Criar | 390px antigo: 1 voltar → tela de origem sem folha | ok |
| 388 | Criar | 390px antigo: sem erro no console | ok |
| 389 | Criar | 390px Mais › letra: URL /empire-play/gestao?acao=editar, tela certa, folha fechada | ok |
| 390 | Criar | 390px letra: 2 voltar → tela de origem sem folha | ok |
| 391 | Criar | 390px letra: sem erro no console | ok |
| 392 | Criar | 390px Mais › performance: URL /empire-play/gestao?acao=performance, tela certa, folha fechada | ok |
| 393 | Criar | 390px performance: 1 voltar → tela de origem sem folha | ok |
| 394 | Criar | 390px performance: sem erro no console | ok |
| 395 | Criar | 390px Mais › noticia: URL /social?aba=News, tela certa, folha fechada | **FALHA** {"url":"/acervo?aba=News","okTela":true,"semFolhaCriar":true} ([print](falhas/011-390px-Mais-noticia-URL-social-aba-News-tela-certa-folha-fechada.png)) |
| 396 | Criar | 390px noticia: 1 voltar → tela de origem sem folha | ok |
| 397 | Criar | 390px noticia: sem erro no console | ok |
| 398 | Criar | 390px Mais › revista: URL /acervo?aba=revistas, tela certa, folha fechada | **FALHA** {"url":"/acervo","okTela":false,"semFolhaCriar":true} ([print](falhas/012-390px-Mais-revista-URL-acervo-aba-revistas-tela-certa-folha-fechada.png)) |
| 399 | Criar | 390px revista: 1 voltar → tela de origem sem folha | ok |
| 400 | Criar | 390px revista: sem erro no console | ok |
| 401 | Criar | 390px Mais › entrevista: URL /acervo?aba=entrevistas, tela certa, folha fechada | ok |
| 402 | Criar | 390px entrevista: 1 voltar → tela de origem sem folha | ok |
| 403 | Criar | 390px entrevista: sem erro no console | ok |
| 404 | Criar | 390px Mais › turne: URL /acoes/tour?nome=, tela certa, folha fechada | ok |
| 405 | Criar | 390px turne: 1 voltar → tela de origem sem folha | ok |
| 406 | Criar | 390px turne: sem erro no console | ok |
| 407 | Criar | 390px Mais › playlist: URL /empire-play/playlists/nova, tela certa, folha fechada | ok |
| 408 | Criar | 390px playlist: 1 voltar → tela de origem sem folha | ok |
| 409 | Criar | 390px playlist: sem erro no console | ok |
| 410 | Criar | 390px Mais › artista: URL /, tela certa, folha fechada | ok |
| 411 | Criar | 390px artista: voltar fecha só o modal (fica em /) | ok |
| 412 | Criar | 390px artista: sem erro no console | ok |
| 413 | Criar | 390px Mais › banners: URL /empire-play/gestao?acao=banners, tela certa, folha fechada | ok |
| 414 | Criar | 390px banners: 1 voltar → tela de origem sem folha | ok |
| 415 | Criar | 390px banners: sem erro no console | ok |
| 416 | Criar | 390px Mais › grade-tv: URL /empire-play/gestao?acao=empiretv, tela certa, folha fechada | ok |
| 417 | Criar | 390px grade-tv: 1 voltar → tela de origem sem folha | ok |
| 418 | Criar | 390px grade-tv: sem erro no console | ok |
| 419 | Criar | 390px Mais › painel: URL /empire-play/gestao?acao=empiretv, tela certa, folha fechada | ok |
| 420 | Criar | 390px painel: 1 voltar → tela de origem sem folha | ok |
| 421 | Criar | 390px painel: sem erro no console | ok |
| 422 | Criar | 390px "Cinema (em breve)" (protótipo) não navega nem fecha a folha | ok |
| 423 | Criar | 390px rótulos do protótipo e sem "›" nos blocos | ok |
| 424 | Criar | 390px admin: Mais opções (13) com "Só admin" | ok |
| 425 | Criar | 390px folha na largura da tela | ok |
| 426 | Criar | 390px ✕ fecha sem entrada sobrando | ok |
| 427 | Criar | 390px Esc fecha sem entrada sobrando | ok |
| 428 | Criar | 390px subfolha Novo álbum (Registrar, Substituir, Retroativo) com ‹ Criar | ok |
| 429 | Criar | 390px ‹ Criar volta à raiz | ok |
| 430 | Criar | 390px subfolha Pre-save com 2 itens | ok |
| 431 | Criar | 390px voltar com subfolha aberta fecha a folha e fica em / | ok |
| 432 | Criar | 390px ✕/Esc/subfolhas sem erro no console | ok |
| 433 | Criar | 768px musica: URL /empire-play/gestao?tab=musica, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=musica","okTela":false,"semFolhaCriar":true} ([print](falhas/013-768px-musica-URL-empire-play-gestao-tab-musica-tela-certa-folha-fechad.png)) |
| 434 | Criar | 768px musica: 1 voltar → tela de origem sem folha | ok |
| 435 | Criar | 768px musica: sem erro no console | ok |
| 436 | Criar | 768px video: URL /empire-play/gestao?tab=video, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=video","okTela":false,"semFolhaCriar":true} ([print](falhas/014-768px-video-URL-empire-play-gestao-tab-video-tela-certa-folha-fechada.png)) |
| 437 | Criar | 768px video: 1 voltar → tela de origem sem folha | ok |
| 438 | Criar | 768px video: sem erro no console | ok |
| 439 | Criar | 768px album › album-registrar: URL /empire-play/gestao?tab=album, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=album","okTela":false,"semFolhaCriar":true} ([print](falhas/015-768px-album-album-registrar-URL-empire-play-gestao-tab-album-tela-cert.png)) |
| 440 | Criar | 768px album-registrar: 1 voltar → tela de origem sem folha | ok |
| 441 | Criar | 768px album-registrar: sem erro no console | **FALHA** ["console: Erro ao carregar músicas em chart: Error: resposta inesperada\n    at http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js:1:64377 (http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js)"] ([print](falhas/016-768px-album-registrar-sem-erro-no-console.png)) |
| 442 | Criar | 768px album › album-substituir: URL /empire-play/gestao?tab=album&acao=substituir, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=album","okTela":false,"semFolhaCriar":true} ([print](falhas/017-768px-album-album-substituir-URL-empire-play-gestao-tab-album-acao-sub.png)) |
| 443 | Criar | 768px album-substituir: 1 voltar → tela de origem sem folha | ok |
| 444 | Criar | 768px album-substituir: sem erro no console | **FALHA** ["console: Erro ao carregar álbuns: Error: resposta inesperada\n    at http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js:1:82349 (http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js)","console: Erro ao carregar perfil: Error: resposta inesperada\n    at http://localhost ([print](falhas/018-768px-album-substituir-sem-erro-no-console.png)) |
| 445 | Criar | 768px album › album-retroativo: URL /empire-play/gestao?tab=album&acao=retroativo, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=album","okTela":false,"semFolhaCriar":true} ([print](falhas/019-768px-album-album-retroativo-URL-empire-play-gestao-tab-album-acao-ret.png)) |
| 446 | Criar | 768px album-retroativo: 1 voltar → tela de origem sem folha | ok |
| 447 | Criar | 768px album-retroativo: sem erro no console | **FALHA** ["console: Erro ao carregar músicas em chart: Error: resposta inesperada\n    at http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js:1:64377 (http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js)"] ([print](falhas/020-768px-album-retroativo-sem-erro-no-console.png)) |
| 448 | Criar | 768px presave › presave-nova: URL /empire-play/gestao-presave?aba=nova, tela certa, folha fechada | ok |
| 449 | Criar | 768px presave-nova: 1 voltar → tela de origem sem folha | **FALHA** {"url":"/empire-play/gestao-presave?aba=nova","over":null,"folha":false,"len":4} ([print](falhas/021-768px-presave-nova-1-voltar-tela-de-origem-sem-folha.png)) |
| 450 | Criar | 768px presave-nova: sem erro no console | ok |
| 451 | Criar | 768px presave › presave-minhas: URL /empire-play/gestao-presave?aba=minhas, tela certa, folha fechada | ok |
| 452 | Criar | 768px presave-minhas: 1 voltar → tela de origem sem folha | ok |
| 453 | Criar | 768px presave-minhas: sem erro no console | ok |
| 454 | Criar | 768px post: URL /social?novo=1, tela certa, folha fechada | ok |
| 455 | Criar | 768px post: 1 voltar → tela de origem sem folha | **FALHA** {"url":"/social?novo=1","over":null,"folha":false,"len":4} ([print](falhas/022-768px-post-1-voltar-tela-de-origem-sem-folha.png)) |
| 456 | Criar | 768px post: sem erro no console | ok |
| 457 | Criar | 768px faixa-album: URL /empire-play/gestao?acao=faixa-album, tela certa, folha fechada | ok |
| 458 | Criar | 768px faixa-album: 1 voltar → tela de origem sem folha | ok |
| 459 | Criar | 768px faixa-album: sem erro no console | ok |
| 460 | Criar | 768px editar: URL /meus-lancamentos, tela certa, folha fechada | ok |
| 461 | Criar | 768px editar: 1 voltar → tela de origem sem folha | ok |
| 462 | Criar | 768px editar: sem erro no console | ok |
| 463 | Criar | 768px Mais › antigo: URL /empire-play/gestao/album-antigo, tela certa, folha fechada | ok |
| 464 | Criar | 768px antigo: 1 voltar → tela de origem sem folha | ok |
| 465 | Criar | 768px antigo: sem erro no console | ok |
| 466 | Criar | 768px Mais › letra: URL /empire-play/gestao?acao=editar, tela certa, folha fechada | ok |
| 467 | Criar | 768px letra: 2 voltar → tela de origem sem folha | ok |
| 468 | Criar | 768px letra: sem erro no console | ok |
| 469 | Criar | 768px Mais › performance: URL /empire-play/gestao?acao=performance, tela certa, folha fechada | ok |
| 470 | Criar | 768px performance: 1 voltar → tela de origem sem folha | ok |
| 471 | Criar | 768px performance: sem erro no console | ok |
| 472 | Criar | 768px Mais › noticia: URL /social?aba=News, tela certa, folha fechada | **FALHA** {"url":"/acervo?aba=News","okTela":true,"semFolhaCriar":true} ([print](falhas/023-768px-Mais-noticia-URL-social-aba-News-tela-certa-folha-fechada.png)) |
| 473 | Criar | 768px noticia: 1 voltar → tela de origem sem folha | ok |
| 474 | Criar | 768px noticia: sem erro no console | ok |
| 475 | Criar | 768px Mais › revista: URL /acervo?aba=revistas, tela certa, folha fechada | **FALHA** {"url":"/acervo","okTela":false,"semFolhaCriar":true} ([print](falhas/024-768px-Mais-revista-URL-acervo-aba-revistas-tela-certa-folha-fechada.png)) |
| 476 | Criar | 768px revista: 1 voltar → tela de origem sem folha | ok |
| 477 | Criar | 768px revista: sem erro no console | ok |
| 478 | Criar | 768px Mais › entrevista: URL /acervo?aba=entrevistas, tela certa, folha fechada | ok |
| 479 | Criar | 768px entrevista: 1 voltar → tela de origem sem folha | ok |
| 480 | Criar | 768px entrevista: sem erro no console | ok |
| 481 | Criar | 768px Mais › turne: URL /acoes/tour?nome=, tela certa, folha fechada | ok |
| 482 | Criar | 768px turne: 1 voltar → tela de origem sem folha | ok |
| 483 | Criar | 768px turne: sem erro no console | ok |
| 484 | Criar | 768px Mais › playlist: URL /empire-play/playlists/nova, tela certa, folha fechada | ok |
| 485 | Criar | 768px playlist: 1 voltar → tela de origem sem folha | ok |
| 486 | Criar | 768px playlist: sem erro no console | ok |
| 487 | Criar | 768px Mais › artista: URL /, tela certa, folha fechada | ok |
| 488 | Criar | 768px artista: voltar fecha só o modal (fica em /) | ok |
| 489 | Criar | 768px artista: sem erro no console | ok |
| 490 | Criar | 768px Mais › banners: URL /empire-play/gestao?acao=banners, tela certa, folha fechada | ok |
| 491 | Criar | 768px banners: 1 voltar → tela de origem sem folha | ok |
| 492 | Criar | 768px banners: sem erro no console | ok |
| 493 | Criar | 768px Mais › grade-tv: URL /empire-play/gestao?acao=empiretv, tela certa, folha fechada | ok |
| 494 | Criar | 768px grade-tv: 1 voltar → tela de origem sem folha | ok |
| 495 | Criar | 768px grade-tv: sem erro no console | ok |
| 496 | Criar | 768px Mais › painel: URL /empire-play/gestao?acao=empiretv, tela certa, folha fechada | ok |
| 497 | Criar | 768px painel: 1 voltar → tela de origem sem folha | ok |
| 498 | Criar | 768px painel: sem erro no console | ok |
| 499 | Criar | 768px "Cinema (em breve)" (protótipo) não navega nem fecha a folha | ok |
| 500 | Criar | 768px rótulos do protótipo e sem "›" nos blocos | ok |
| 501 | Criar | 768px admin: Mais opções (13) com "Só admin" | ok |
| 502 | Criar | 768px folha centralizada ≤ 560 px | ok |
| 503 | Criar | 768px ✕ fecha sem entrada sobrando | ok |
| 504 | Criar | 768px Esc fecha sem entrada sobrando | ok |
| 505 | Criar | 768px subfolha Novo álbum (Registrar, Substituir, Retroativo) com ‹ Criar | ok |
| 506 | Criar | 768px ‹ Criar volta à raiz | ok |
| 507 | Criar | 768px subfolha Pre-save com 2 itens | ok |
| 508 | Criar | 768px voltar com subfolha aberta fecha a folha e fica em / | ok |
| 509 | Criar | 768px ✕/Esc/subfolhas sem erro no console | ok |
| 510 | Criar | 1300px musica: URL /empire-play/gestao?tab=musica, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=musica","okTela":false,"semFolhaCriar":true} ([print](falhas/025-1300px-musica-URL-empire-play-gestao-tab-musica-tela-certa-folha-fecha.png)) |
| 511 | Criar | 1300px musica: 1 voltar → tela de origem sem folha | ok |
| 512 | Criar | 1300px musica: sem erro no console | ok |
| 513 | Criar | 1300px video: URL /empire-play/gestao?tab=video, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=video","okTela":false,"semFolhaCriar":true} ([print](falhas/026-1300px-video-URL-empire-play-gestao-tab-video-tela-certa-folha-fechada.png)) |
| 514 | Criar | 1300px video: 1 voltar → tela de origem sem folha | ok |
| 515 | Criar | 1300px video: sem erro no console | ok |
| 516 | Criar | 1300px album › album-registrar: URL /empire-play/gestao?tab=album, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=album","okTela":false,"semFolhaCriar":true} ([print](falhas/027-1300px-album-album-registrar-URL-empire-play-gestao-tab-album-tela-cer.png)) |
| 517 | Criar | 1300px album-registrar: 1 voltar → tela de origem sem folha | ok |
| 518 | Criar | 1300px album-registrar: sem erro no console | **FALHA** ["console: Erro ao carregar músicas em chart: Error: resposta inesperada\n    at http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js:1:64377 (http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js)"] ([print](falhas/028-1300px-album-registrar-sem-erro-no-console.png)) |
| 519 | Criar | 1300px album › album-substituir: URL /empire-play/gestao?tab=album&acao=substituir, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=album","okTela":false,"semFolhaCriar":true} ([print](falhas/029-1300px-album-album-substituir-URL-empire-play-gestao-tab-album-acao-su.png)) |
| 520 | Criar | 1300px album-substituir: 1 voltar → tela de origem sem folha | ok |
| 521 | Criar | 1300px album-substituir: sem erro no console | **FALHA** ["console: Erro ao carregar álbuns: Error: resposta inesperada\n    at http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js:1:82349 (http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js)","console: Erro ao carregar perfil: Error: resposta inesperada\n    at http://localhost ([print](falhas/030-1300px-album-substituir-sem-erro-no-console.png)) |
| 522 | Criar | 1300px album › album-retroativo: URL /empire-play/gestao?tab=album&acao=retroativo, tela certa, folha fechada | **FALHA** {"url":"/empire-play/gestao?tab=album","okTela":false,"semFolhaCriar":true} ([print](falhas/031-1300px-album-album-retroativo-URL-empire-play-gestao-tab-album-acao-re.png)) |
| 523 | Criar | 1300px album-retroativo: 1 voltar → tela de origem sem folha | ok |
| 524 | Criar | 1300px album-retroativo: sem erro no console | **FALHA** ["console: Erro ao carregar músicas em chart: Error: resposta inesperada\n    at http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js:1:64377 (http://localhost:8799/assets/empire-play.gestao.index-Cu4m8IPR.js)"] ([print](falhas/032-1300px-album-retroativo-sem-erro-no-console.png)) |
| 525 | Criar | 1300px presave › presave-nova: URL /empire-play/gestao-presave?aba=nova, tela certa, folha fechada | ok |
| 526 | Criar | 1300px presave-nova: 1 voltar → tela de origem sem folha | **FALHA** {"url":"/empire-play/gestao-presave?aba=nova","over":null,"folha":false,"len":4} ([print](falhas/033-1300px-presave-nova-1-voltar-tela-de-origem-sem-folha.png)) |
| 527 | Criar | 1300px presave-nova: sem erro no console | ok |
| 528 | Criar | 1300px presave › presave-minhas: URL /empire-play/gestao-presave?aba=minhas, tela certa, folha fechada | ok |
| 529 | Criar | 1300px presave-minhas: 1 voltar → tela de origem sem folha | ok |
| 530 | Criar | 1300px presave-minhas: sem erro no console | ok |
| 531 | Criar | 1300px post: URL /social?novo=1, tela certa, folha fechada | ok |
| 532 | Criar | 1300px post: 1 voltar → tela de origem sem folha | **FALHA** {"url":"/social?novo=1","over":null,"folha":false,"len":4} ([print](falhas/034-1300px-post-1-voltar-tela-de-origem-sem-folha.png)) |
| 533 | Criar | 1300px post: sem erro no console | ok |
| 534 | Criar | 1300px faixa-album: URL /empire-play/gestao?acao=faixa-album, tela certa, folha fechada | ok |
| 535 | Criar | 1300px faixa-album: 1 voltar → tela de origem sem folha | ok |
| 536 | Criar | 1300px faixa-album: sem erro no console | ok |
| 537 | Criar | 1300px editar: URL /meus-lancamentos, tela certa, folha fechada | ok |
| 538 | Criar | 1300px editar: 1 voltar → tela de origem sem folha | ok |
| 539 | Criar | 1300px editar: sem erro no console | ok |
| 540 | Criar | 1300px Mais › antigo: URL /empire-play/gestao/album-antigo, tela certa, folha fechada | ok |
| 541 | Criar | 1300px antigo: 1 voltar → tela de origem sem folha | ok |
| 542 | Criar | 1300px antigo: sem erro no console | ok |
| 543 | Criar | 1300px Mais › letra: URL /empire-play/gestao?acao=editar, tela certa, folha fechada | ok |
| 544 | Criar | 1300px letra: 2 voltar → tela de origem sem folha | ok |
| 545 | Criar | 1300px letra: sem erro no console | ok |
| 546 | Criar | 1300px Mais › performance: URL /empire-play/gestao?acao=performance, tela certa, folha fechada | ok |
| 547 | Criar | 1300px performance: 1 voltar → tela de origem sem folha | ok |
| 548 | Criar | 1300px performance: sem erro no console | ok |
| 549 | Criar | 1300px Mais › noticia: URL /social?aba=News, tela certa, folha fechada | **FALHA** {"url":"/acervo?aba=News","okTela":true,"semFolhaCriar":true} ([print](falhas/035-1300px-Mais-noticia-URL-social-aba-News-tela-certa-folha-fechada.png)) |
| 550 | Criar | 1300px noticia: 1 voltar → tela de origem sem folha | ok |
| 551 | Criar | 1300px noticia: sem erro no console | ok |
| 552 | Criar | 1300px Mais › revista: URL /acervo?aba=revistas, tela certa, folha fechada | **FALHA** {"url":"/acervo","okTela":false,"semFolhaCriar":true} ([print](falhas/036-1300px-Mais-revista-URL-acervo-aba-revistas-tela-certa-folha-fechada.png)) |
| 553 | Criar | 1300px revista: 1 voltar → tela de origem sem folha | ok |
| 554 | Criar | 1300px revista: sem erro no console | ok |
| 555 | Criar | 1300px Mais › entrevista: URL /acervo?aba=entrevistas, tela certa, folha fechada | ok |
| 556 | Criar | 1300px entrevista: 1 voltar → tela de origem sem folha | ok |
| 557 | Criar | 1300px entrevista: sem erro no console | ok |
| 558 | Criar | 1300px Mais › turne: URL /acoes/tour?nome=, tela certa, folha fechada | ok |
| 559 | Criar | 1300px turne: 1 voltar → tela de origem sem folha | ok |
| 560 | Criar | 1300px turne: sem erro no console | ok |
| 561 | Criar | 1300px Mais › playlist: URL /empire-play/playlists/nova, tela certa, folha fechada | ok |
| 562 | Criar | 1300px playlist: 1 voltar → tela de origem sem folha | ok |
| 563 | Criar | 1300px playlist: sem erro no console | ok |
| 564 | Criar | 1300px Mais › artista: URL /, tela certa, folha fechada | ok |
| 565 | Criar | 1300px artista: voltar fecha só o modal (fica em /) | ok |
| 566 | Criar | 1300px artista: sem erro no console | ok |
| 567 | Criar | 1300px Mais › banners: URL /empire-play/gestao?acao=banners, tela certa, folha fechada | ok |
| 568 | Criar | 1300px banners: 1 voltar → tela de origem sem folha | ok |
| 569 | Criar | 1300px banners: sem erro no console | ok |
| 570 | Criar | 1300px Mais › grade-tv: URL /empire-play/gestao?acao=empiretv, tela certa, folha fechada | ok |
| 571 | Criar | 1300px grade-tv: 1 voltar → tela de origem sem folha | ok |
| 572 | Criar | 1300px grade-tv: sem erro no console | ok |
| 573 | Criar | 1300px Mais › painel: URL /empire-play/gestao?acao=empiretv, tela certa, folha fechada | ok |
| 574 | Criar | 1300px painel: 1 voltar → tela de origem sem folha | ok |
| 575 | Criar | 1300px painel: sem erro no console | ok |
| 576 | Criar | 1300px "Cinema (em breve)" (protótipo) não navega nem fecha a folha | ok |
| 577 | Criar | 1300px rótulos do protótipo e sem "›" nos blocos | ok |
| 578 | Criar | 1300px computador: painel alto, "Só admin" e o último item à vista sem rolar | ok |
| 579 | Criar | 1300px admin: Mais opções (13) com "Só admin" | ok |
| 580 | Criar | 1300px folha centralizada ≤ 560 px | ok |
| 581 | Criar | 1300px ✕ fecha sem entrada sobrando | ok |
| 582 | Criar | 1300px Esc fecha sem entrada sobrando | ok |
| 583 | Criar | 1300px subfolha Novo álbum (Registrar, Substituir, Retroativo) com ‹ Criar | ok |
| 584 | Criar | 1300px ‹ Criar volta à raiz | ok |
| 585 | Criar | 1300px subfolha Pre-save com 2 itens | ok |
| 586 | Criar | 1300px voltar com subfolha aberta fecha a folha e fica em / | ok |
| 587 | Criar | 1300px ✕/Esc/subfolhas sem erro no console | ok |
| 588 | Criar | jogador comum: Mais opções (10), sem Banners/Grade da TV/Painel | ok |
| 589 | Meu Império | 390px linha "Ponto" → /ponto | ok |
| 590 | Meu Império | 390px linha "Ponto" mostra a tela dela (Distribuir pontos) | ok |
| 591 | Meu Império | 390px "Ponto": voltar → /perfil | ok |
| 592 | Meu Império | 390px linha "Market" → /market | ok |
| 593 | Meu Império | 390px linha "Market" mostra a tela dela (EMPIRE MARKET) | ok |
| 594 | Meu Império | 390px "Market": voltar → /perfil | ok |
| 595 | Meu Império | 390px linha "Leilão" → /market/leilao | ok |
| 596 | Meu Império | 390px linha "Leilão" mostra a tela dela (LEILÃO) | ok |
| 597 | Meu Império | 390px "Leilão": voltar → /perfil | ok |
| 598 | Meu Império | 390px linha "Como ganhar prestígio" → /market/regras | ok |
| 599 | Meu Império | 390px linha "Como ganhar prestígio" mostra a tela dela (COMO GANHAR PRESTÍGIO) | ok |
| 600 | Meu Império | 390px "Como ganhar prestígio": voltar → /perfil | ok |
| 601 | Meu Império | 390px linha "Meus lançamentos" → /meus-lancamentos | ok |
| 602 | Meu Império | 390px linha "Meus lançamentos" mostra a tela dela (MEUS LANÇAMENTOS) | ok |
| 603 | Meu Império | 390px "Meus lançamentos": voltar → /perfil | ok |
| 604 | Meu Império | 390px linha "Meus Spotlight Banners" → /empire-play/gestao | ok |
| 605 | Meu Império | 390px linha "Meus Spotlight Banners" mostra a tela dela (Cadastre músicas, vídeos) | ok |
| 606 | Meu Império | 390px "Meus Spotlight Banners": voltar → /perfil | ok |
| 607 | Meu Império | 390px linha "Indicar" → /premiacoes/indicar | ok |
| 608 | Meu Império | 390px linha "Indicar" mostra a tela dela (Indique seus materiais) | ok |
| 609 | Meu Império | 390px "Indicar": voltar → /perfil | ok |
| 610 | Meu Império | 390px linha "Votação" → /premiacoes/votacao | ok |
| 611 | Meu Império | 390px linha "Votação" mostra a tela dela (VOTAÇÃO) | ok |
| 612 | Meu Império | 390px "Votação": voltar → /perfil | ok |
| 613 | Meu Império | 390px linha "Prêmios já ganhos" → /premiacoes | ok |
| 614 | Meu Império | 390px linha "Prêmios já ganhos" mostra a tela dela (Preencha as categorias) | ok |
| 615 | Meu Império | 390px "Prêmios já ganhos": voltar → /perfil | ok |
| 616 | Meu Império | 390px linha "Inscrição em festival" → /festivais/inscricao | ok |
| 617 | Meu Império | 390px linha "Inscrição em festival" mostra a tela dela (INSCRIÇÃO — FESTIVAIS) | ok |
| 618 | Meu Império | 390px "Inscrição em festival": voltar → /perfil | ok |
| 619 | Meu Império | 390px linha "Gestão de usuários" → /gestao-usuarios | ok |
| 620 | Meu Império | 390px linha "Gestão de usuários" mostra a tela dela (DESLOGAR, BLOQUEAR) | ok |
| 621 | Meu Império | 390px "Gestão de usuários": voltar → /perfil | ok |
| 622 | Meu Império | 390px linha "Uso do app" → /uso-do-app | ok |
| 623 | Meu Império | 390px linha "Uso do app" mostra a tela dela (USO DO APP) | ok |
| 624 | Meu Império | 390px "Uso do app": voltar → /perfil | ok |
| 625 | Meu Império | 390px linha "Beta test" → /beta-admin | ok |
| 626 | Meu Império | 390px linha "Beta test" mostra a tela dela (Beta test \(admin\)) | ok |
| 627 | Meu Império | 390px "Beta test": voltar → /perfil | ok |
| 628 | Meu Império | 390px linha "Banners" → /empire-play/gestao | ok |
| 629 | Meu Império | 390px linha "Banners" mostra a tela dela (Banners do Catálogo) | ok |
| 630 | Meu Império | 390px "Banners": voltar → /perfil | ok |
| 631 | Meu Império | 390px linha "Programação da Empire TV" → /empire-play/gestao | ok |
| 632 | Meu Império | 390px linha "Programação da Empire TV" mostra a tela dela (Gestão Empire TV) | ok |
| 633 | Meu Império | 390px "Programação da Empire TV": voltar → /perfil | ok |
| 634 | Meu Império | 390px linha "Painel do catálogo" → /empire-play/gestao | ok |
| 635 | Meu Império | 390px linha "Painel do catálogo" mostra a tela dela (Gestão Empire TV) | ok |
| 636 | Meu Império | 390px "Painel do catálogo": voltar → /perfil | ok |
| 637 | Meu Império | 390px linha "Canais oficiais" → /acesso-rapido | ok |
| 638 | Meu Império | 390px linha "Canais oficiais" mostra a tela dela (CANAIS OFICIAIS) | ok |
| 639 | Meu Império | 390px "Canais oficiais": voltar → /perfil | ok |
| 640 | Meu Império | 390px linha "Como usar" → /tutorial | ok |
| 641 | Meu Império | 390px linha "Como usar" mostra a tela dela (Toque num tema para abrir) | ok |
| 642 | Meu Império | 390px "Como usar": voltar → /perfil | ok |
| 643 | Meu Império | 390px linha "Todos os Artistas do Empire" → /artistas?filter=all | ok |
| 644 | Meu Império | 390px linha "Todos os Artistas do Empire" mostra a tela dela (EMPIRE ARTISTS) | ok |
| 645 | Meu Império | 390px "Todos os Artistas do Empire": voltar → /perfil | ok |
| 646 | Meu Império | 390px foto do artista → URL esperada | ok |
| 647 | Meu Império | 390px "Gerenciar" abre o modal Gerenciar Artistas | ok |
| 648 | Meu Império | 390px "Gerenciar": voltar fecha só o modal (fica em /perfil, sem entrada sobrando) | ok |
| 649 | Meu Império | 390px "Adicionar" abre o modal Gerenciar Artistas | ok |
| 650 | Meu Império | 390px "Adicionar": voltar fecha só o modal (fica em /perfil, sem entrada sobrando) | ok |
| 651 | Meu Império | 390px "Editar" abre a edição do perfil | ok |
| 652 | Meu Império | 390px Biblioteca: uma linha "Biblioteca" | ok |
| 653 | Meu Império | 390px Meu Império › Biblioteca → /empire-play/biblioteca | ok |
| 654 | Meu Império | 390px 1 voltar da Biblioteca → Meu Império | ok |
| 655 | Meu Império | 390px "Entrar como usuário" abre os campos | ok |
| 656 | Meu Império | 390px "Notificações" abre a tela /notificacoes | ok |
| 657 | Meu Império | 390px voltar da tela Notificações volta ao Meu Império (/perfil) | ok |
| 658 | Meu Império | 390px "Sair" limpa o login | ok |
| 659 | Meu Império | 1300px linha "Ponto" → /ponto | ok |
| 660 | Meu Império | 1300px linha "Ponto" mostra a tela dela (Distribuir pontos) | ok |
| 661 | Meu Império | 1300px "Ponto": voltar → /perfil | ok |
| 662 | Meu Império | 1300px linha "Market" → /market | ok |
| 663 | Meu Império | 1300px linha "Market" mostra a tela dela (EMPIRE MARKET) | ok |
| 664 | Meu Império | 1300px "Market": voltar → /perfil | ok |
| 665 | Meu Império | 1300px linha "Leilão" → /market/leilao | ok |
| 666 | Meu Império | 1300px linha "Leilão" mostra a tela dela (LEILÃO) | ok |
| 667 | Meu Império | 1300px "Leilão": voltar → /perfil | ok |
| 668 | Meu Império | 1300px linha "Como ganhar prestígio" → /market/regras | ok |
| 669 | Meu Império | 1300px linha "Como ganhar prestígio" mostra a tela dela (COMO GANHAR PRESTÍGIO) | ok |
| 670 | Meu Império | 1300px "Como ganhar prestígio": voltar → /perfil | ok |
| 671 | Meu Império | 1300px linha "Meus lançamentos" → /meus-lancamentos | ok |
| 672 | Meu Império | 1300px linha "Meus lançamentos" mostra a tela dela (MEUS LANÇAMENTOS) | ok |
| 673 | Meu Império | 1300px "Meus lançamentos": voltar → /perfil | ok |
| 674 | Meu Império | 1300px linha "Meus Spotlight Banners" → /empire-play/gestao | ok |
| 675 | Meu Império | 1300px linha "Meus Spotlight Banners" mostra a tela dela (Cadastre músicas, vídeos) | ok |
| 676 | Meu Império | 1300px "Meus Spotlight Banners": voltar → /perfil | ok |
| 677 | Meu Império | 1300px linha "Indicar" → /premiacoes/indicar | ok |
| 678 | Meu Império | 1300px linha "Indicar" mostra a tela dela (Indique seus materiais) | ok |
| 679 | Meu Império | 1300px "Indicar": voltar → /perfil | ok |
| 680 | Meu Império | 1300px linha "Votação" → /premiacoes/votacao | ok |
| 681 | Meu Império | 1300px linha "Votação" mostra a tela dela (VOTAÇÃO) | ok |
| 682 | Meu Império | 1300px "Votação": voltar → /perfil | ok |
| 683 | Meu Império | 1300px linha "Prêmios já ganhos" → /premiacoes | ok |
| 684 | Meu Império | 1300px linha "Prêmios já ganhos" mostra a tela dela (Preencha as categorias) | ok |
| 685 | Meu Império | 1300px "Prêmios já ganhos": voltar → /perfil | ok |
| 686 | Meu Império | 1300px linha "Inscrição em festival" → /festivais/inscricao | ok |
| 687 | Meu Império | 1300px linha "Inscrição em festival" mostra a tela dela (INSCRIÇÃO — FESTIVAIS) | ok |
| 688 | Meu Império | 1300px "Inscrição em festival": voltar → /perfil | ok |
| 689 | Meu Império | 1300px linha "Gestão de usuários" → /gestao-usuarios | ok |
| 690 | Meu Império | 1300px linha "Gestão de usuários" mostra a tela dela (DESLOGAR, BLOQUEAR) | ok |
| 691 | Meu Império | 1300px "Gestão de usuários": voltar → /perfil | ok |
| 692 | Meu Império | 1300px linha "Uso do app" → /uso-do-app | ok |
| 693 | Meu Império | 1300px linha "Uso do app" mostra a tela dela (USO DO APP) | ok |
| 694 | Meu Império | 1300px "Uso do app": voltar → /perfil | ok |
| 695 | Meu Império | 1300px linha "Beta test" → /beta-admin | ok |
| 696 | Meu Império | 1300px linha "Beta test" mostra a tela dela (Beta test \(admin\)) | ok |
| 697 | Meu Império | 1300px "Beta test": voltar → /perfil | ok |
| 698 | Meu Império | 1300px linha "Banners" → /empire-play/gestao | ok |
| 699 | Meu Império | 1300px linha "Banners" mostra a tela dela (Banners do Catálogo) | ok |
| 700 | Meu Império | 1300px "Banners": voltar → /perfil | ok |
| 701 | Meu Império | 1300px linha "Programação da Empire TV" → /empire-play/gestao | ok |
| 702 | Meu Império | 1300px linha "Programação da Empire TV" mostra a tela dela (Gestão Empire TV) | ok |
| 703 | Meu Império | 1300px "Programação da Empire TV": voltar → /perfil | ok |
| 704 | Meu Império | 1300px linha "Painel do catálogo" → /empire-play/gestao | ok |
| 705 | Meu Império | 1300px linha "Painel do catálogo" mostra a tela dela (Gestão Empire TV) | ok |
| 706 | Meu Império | 1300px "Painel do catálogo": voltar → /perfil | ok |
| 707 | Meu Império | 1300px linha "Canais oficiais" → /acesso-rapido | ok |
| 708 | Meu Império | 1300px linha "Canais oficiais" mostra a tela dela (CANAIS OFICIAIS) | ok |
| 709 | Meu Império | 1300px "Canais oficiais": voltar → /perfil | ok |
| 710 | Meu Império | 1300px linha "Como usar" → /tutorial | ok |
| 711 | Meu Império | 1300px linha "Como usar" mostra a tela dela (Toque num tema para abrir) | ok |
| 712 | Meu Império | 1300px "Como usar": voltar → /perfil | ok |
| 713 | Meu Império | 1300px linha "Todos os Artistas do Empire" → /artistas?filter=all | ok |
| 714 | Meu Império | 1300px linha "Todos os Artistas do Empire" mostra a tela dela (EMPIRE ARTISTS) | ok |
| 715 | Meu Império | 1300px "Todos os Artistas do Empire": voltar → /perfil | ok |
| 716 | Meu Império | 1300px foto do artista → URL esperada | ok |
| 717 | Meu Império | 1300px "Gerenciar" abre o modal Gerenciar Artistas | ok |
| 718 | Meu Império | 1300px "Gerenciar": voltar fecha só o modal (fica em /perfil, sem entrada sobrando) | ok |
| 719 | Meu Império | 1300px "Adicionar" abre o modal Gerenciar Artistas | ok |
| 720 | Meu Império | 1300px "Adicionar": voltar fecha só o modal (fica em /perfil, sem entrada sobrando) | ok |
| 721 | Meu Império | 1300px "Editar" abre a edição do perfil | ok |
| 722 | Meu Império | 1300px Biblioteca: uma linha "Biblioteca" | ok |
| 723 | Meu Império | 1300px Meu Império › Biblioteca → /empire-play/biblioteca | ok |
| 724 | Meu Império | 1300px 1 voltar da Biblioteca → Meu Império | ok |
| 725 | Meu Império | 1300px "Entrar como usuário" abre os campos | ok |
| 726 | Meu Império | 1300px "Notificações" abre a tela /notificacoes | ok |
| 727 | Meu Império | 1300px voltar da tela Notificações volta ao Meu Império (/perfil) | ok |
| 728 | Meu Império | 1300px "Sair" limpa o login | ok |
| 729 | Meu Império | 390px /perfil: cabeçalho "‹ Início \| Meu Império", sem o topo do app, sem a barra de baixo | ok |
| 730 | Meu Império | 390px /perfil aberto direto: "‹ Início" leva ao Início | ok |
| 731 | Meu Império | 390px Fórum → foto → "‹ Fórum" volta ao Fórum | ok |
| 732 | Meu Império | 390px Início → Meu Império → Gestão → voltar: "‹ Início" e ele volta ao Início | ok |
| 733 | Meu Império | 390px "‹" com padding ≥ 4 px dos dois lados | ok |
| 734 | Meu Império | 390px de volta ao Fórum: navegação de baixo/trilho de volta | ok |
| 735 | Meu Império | 768px /perfil: cabeçalho "‹ Início \| Meu Império", sem o topo do app, com o trilho | ok |
| 736 | Meu Império | 768px /perfil aberto direto: "‹ Início" leva ao Início | ok |
| 737 | Meu Império | 768px Fórum → foto → "‹ Fórum" volta ao Fórum | ok |
| 738 | Meu Império | 768px Início → Meu Império → Gestão → voltar: "‹ Início" e ele volta ao Início | ok |
| 739 | Meu Império | 768px "‹" com padding ≥ 4 px dos dois lados | ok |
| 740 | Meu Império | 768px de volta ao Fórum: navegação de baixo/trilho de volta | ok |
| 741 | Meu Império | 1300px /perfil: cabeçalho "‹ Início \| Meu Império", sem o topo do app, com a barra lateral | ok |
| 742 | Meu Império | 1300px /perfil aberto direto: "‹ Início" leva ao Início | ok |
| 743 | Meu Império | 1300px Fórum → foto → "‹ Fórum" volta ao Fórum | ok |
| 744 | Meu Império | 1300px Início → Meu Império → Gestão → voltar: "‹ Início" e ele volta ao Início | ok |
| 745 | Meu Império | 1300px "‹" com padding ≥ 4 px dos dois lados | ok |
| 746 | Meu Império | jogador comum: Meu Império sem o grupo Admin | ok |
| 747 | Barra lateral | atalho "Minhas playlists" → /empire-play/biblioteca | ok |
| 748 | Barra lateral | "Minhas playlists" abre a lista dele na folha da Biblioteca | ok |
| 749 | Barra lateral | "Minhas playlists": voltar fecha só a folha | ok |
| 750 | Barra lateral | atalho "Salvos" → /empire-play/biblioteca | ok |
| 751 | Barra lateral | "Salvos" abre a lista dele na folha da Biblioteca | ok |
| 752 | Barra lateral | "Salvos": voltar fecha só a folha | ok |
| 753 | Barra lateral | atalho "Ponto" → /ponto | ok |
| 754 | Barra lateral | atalho "Ponto" marcado | ok |
| 755 | Barra lateral | atalho "Perfil e economia" → /perfil | ok |
| 756 | Barra lateral | atalho "Perfil e economia" marcado | ok |
| 757 | Barra lateral | atalho "Meus lançamentos" → /empire-play/gestao | ok |
| 758 | Barra lateral | atalho "Meus lançamentos" marcado | ok |
| 759 | Barra lateral | atalho "Meus lançamentos" abre o editor | ok |
| 760 | Barra lateral | lateral: aba Início → URL esperada | ok |
| 761 | Barra lateral | lateral: aba Catálogo → URL esperada | ok |
| 762 | Barra lateral | lateral: aba Fórum → URL esperada | ok |
| 763 | Barra lateral | lateral: aba Charts → URL esperada | ok |
| 764 | Barra lateral | lateral: aba Social → URL esperada | ok |
| 765 | Barra lateral | lateral: logo → Início → / | ok |
| 766 | Barra lateral | lateral: Criar abre a folha | ok |
| 767 | Barra lateral | computador: campo de busca abre a busca | ok |
| 768 | Barra lateral | computador: foto → Meu Império → /perfil | ok |
| 769 | Topo e fileiras | 390px logo → Início → / | ok |
| 770 | Topo e fileiras | 390px lupa abre a busca | ok |
| 771 | Topo e fileiras | 390px selo BETA abre a folha do Beta | ok |
| 772 | Topo e fileiras | 390px foto → Meu Império → /perfil | ok |
| 773 | Topo e fileiras | 390px Início › Empire TV → /tv | ok |
| 774 | Topo e fileiras | 390px Início › Empire TV selecionada | ok |
| 775 | Topo e fileiras | 390px Início › Turnês → /tours | ok |
| 776 | Topo e fileiras | 390px Início › Turnês selecionada | ok |
| 777 | Topo e fileiras | 390px Início › Para você → / | ok |
| 778 | Topo e fileiras | 390px Início › Para você selecionada | ok |
| 779 | Topo e fileiras | 390px fileira do Social: Feed · Vídeos · Tá na Mídia · Imprensa · Perfis | ok |
| 780 | Topo e fileiras | 390px Social › Feed → /social?aba=Feed | ok |
| 781 | Topo e fileiras | 390px Social › Vídeos → /social?aba=Videos | ok |
| 782 | Topo e fileiras | 390px Social › Tá na Mídia → /social?aba=Midia | ok |
| 783 | Topo e fileiras | 390px Social › Imprensa → /acervo | ok |
| 784 | Topo e fileiras | 390px Social › Perfis → /social?aba=Perfis | ok |
| 785 | Topo e fileiras | 390px /social › Imprensa → /acervo | ok |
| 786 | Topo e fileiras | 768px logo → Início → / | ok |
| 787 | Topo e fileiras | 768px lupa abre a busca | ok |
| 788 | Topo e fileiras | 768px selo BETA abre a folha do Beta | ok |
| 789 | Topo e fileiras | 768px foto → Meu Império → /perfil | ok |
| 790 | Topo e fileiras | 768px Início › Empire TV → /tv | ok |
| 791 | Topo e fileiras | 768px Início › Empire TV selecionada | ok |
| 792 | Topo e fileiras | 768px Início › Turnês → /tours | ok |
| 793 | Topo e fileiras | 768px Início › Turnês selecionada | ok |
| 794 | Topo e fileiras | 768px Início › Para você → / | ok |
| 795 | Topo e fileiras | 768px Início › Para você selecionada | ok |
| 796 | Topo e fileiras | 768px fileira do Social: Feed · Vídeos · Tá na Mídia · Imprensa · Perfis | ok |
| 797 | Topo e fileiras | 768px Social › Feed → /social?aba=Feed | ok |
| 798 | Topo e fileiras | 768px Social › Vídeos → /social?aba=Videos | ok |
| 799 | Topo e fileiras | 768px Social › Tá na Mídia → /social?aba=Midia | ok |
| 800 | Topo e fileiras | 768px Social › Imprensa → /acervo | ok |
| 801 | Topo e fileiras | 768px Social › Perfis → /social?aba=Perfis | ok |
| 802 | Topo e fileiras | 768px /social › Imprensa → /acervo | ok |
| 803 | Links diretos | 390px /empire-play/forum?tab=musicas&id=abc abre a tela esperada | **FALHA** "" ([print](falhas/037-390px-empire-play-forum-tab-musicas-id-abc-abre-a-tela-esperada.png)) |
| 804 | Links diretos | 390px /empire-play/forum?tab=musicas&id=abc → /empire-play/forum?tab=musicas&id=abc | ok |
| 805 | Links diretos | 390px /social?postId=p1 abre a tela esperada | **FALHA** "" ([print](falhas/038-390px-social-postId-p1-abre-a-tela-esperada.png)) |
| 806 | Links diretos | 390px /social?postId=p1 → /social?postId=p1 | ok |
| 807 | Links diretos | 390px /empire-play/gestao?tab=album&nome=Teste abre a tela esperada | **FALHA** "" ([print](falhas/039-390px-empire-play-gestao-tab-album-nome-Teste-abre-a-tela-esperada.png)) |
| 808 | Links diretos | 390px /empire-play/gestao?tab=album&nome=Teste → /empire-play/gestao?tab=album&nome=Teste | **FALHA** {"url":"/empire-play/gestao?tab=album&nome=Teste","erro":false,"tam":1400,"inicio":"NOVO ÁLBUM O QUE VOCÊ QUER FAZER? Registrar Cadastra um álbum novo com suas faix","erros":["console: Erro ao carregar músicas em chart: Error: resposta inesperada\n    at http://localhost:8799/assets/empire-play.gest ([print](falhas/040-390px-empire-play-gestao-tab-album-nome-Teste-empire-play-gestao-tab-a.png)) |
| 809 | Links diretos | 390px /empire-play/gestao?acao=xyz abre a tela esperada | ok |
| 810 | Links diretos | 390px /empire-play/gestao?acao=xyz → URL esperada | ok |
| 811 | Links diretos | 390px /empire-play/gestao?acao=editar abre a tela esperada | ok |
| 812 | Links diretos | 390px /empire-play/gestao?acao=editar → /empire-play/gestao | ok |
| 813 | Links diretos | 390px /empire-play/gestao?tab=musica abre a tela esperada | **FALHA** "" ([print](falhas/041-390px-empire-play-gestao-tab-musica-abre-a-tela-esperada.png)) |
| 814 | Links diretos | 390px /empire-play/gestao?tab=musica → /empire-play/gestao?tab=musica | ok |
| 815 | Links diretos | 390px /empire-play/gestao-presave?aba=nova abre a tela esperada | ok |
| 816 | Links diretos | 390px /empire-play/gestao-presave?aba=nova → /empire-play/gestao-presave?aba=nova | ok |
| 817 | Links diretos | 390px /social?aba=News abre a tela esperada | ok |
| 818 | Links diretos | 390px /social?aba=News → /social?aba=News | **FALHA** {"url":"/acervo?aba=News","erro":false,"tam":221,"inicio":"Feed Vídeos Tá na Mídia Imprensa Perfis IMPRENSA Entrevistas e edições de revist","erros":[]} ([print](falhas/042-390px-social-aba-News-social-aba-News.png)) |
| 819 | Links diretos | 390px /acervo?aba=entrevistas abre a tela esperada | ok |
| 820 | Links diretos | 390px /acervo?aba=entrevistas → /acervo?aba=entrevistas | ok |
| 821 | Links diretos | 390px /perfil?biblioteca=salvos abre a tela esperada | ok |
| 822 | Links diretos | 390px /perfil?biblioteca=salvos → /empire-play/biblioteca | ok |
| 823 | Links diretos | 390px /tv?sala=x abre a tela esperada | ok |
| 824 | Links diretos | 390px /tv?sala=x → /tv | ok |
| 825 | Links diretos | 1300px /empire-play/forum?tab=musicas&id=abc abre a tela esperada | **FALHA** "" ([print](falhas/043-1300px-empire-play-forum-tab-musicas-id-abc-abre-a-tela-esperada.png)) |
| 826 | Links diretos | 1300px /empire-play/forum?tab=musicas&id=abc → /empire-play/forum?tab=musicas&id=abc | ok |
| 827 | Links diretos | 1300px /social?postId=p1 abre a tela esperada | **FALHA** "" ([print](falhas/044-1300px-social-postId-p1-abre-a-tela-esperada.png)) |
| 828 | Links diretos | 1300px /social?postId=p1 → /social?postId=p1 | ok |
| 829 | Links diretos | 1300px /empire-play/gestao?tab=album&nome=Teste abre a tela esperada | **FALHA** "" ([print](falhas/045-1300px-empire-play-gestao-tab-album-nome-Teste-abre-a-tela-esperada.png)) |
| 830 | Links diretos | 1300px /empire-play/gestao?tab=album&nome=Teste → /empire-play/gestao?tab=album&nome=Teste | **FALHA** {"url":"/empire-play/gestao?tab=album&nome=Teste","erro":false,"tam":1400,"inicio":"NOVO ÁLBUM O QUE VOCÊ QUER FAZER? Registrar Cadastra um álbum novo com suas faix","erros":["console: Erro ao carregar músicas em chart: Error: resposta inesperada\n    at http://localhost:8799/assets/empire-play.gest ([print](falhas/046-1300px-empire-play-gestao-tab-album-nome-Teste-empire-play-gestao-tab-.png)) |
| 831 | Links diretos | 1300px /empire-play/gestao?acao=xyz abre a tela esperada | ok |
| 832 | Links diretos | 1300px /empire-play/gestao?acao=xyz → URL esperada | ok |
| 833 | Links diretos | 1300px /empire-play/gestao?acao=editar abre a tela esperada | ok |
| 834 | Links diretos | 1300px /empire-play/gestao?acao=editar → /empire-play/gestao | ok |
| 835 | Links diretos | 1300px /empire-play/gestao?tab=musica abre a tela esperada | **FALHA** "" ([print](falhas/047-1300px-empire-play-gestao-tab-musica-abre-a-tela-esperada.png)) |
| 836 | Links diretos | 1300px /empire-play/gestao?tab=musica → /empire-play/gestao?tab=musica | ok |
| 837 | Links diretos | 1300px /empire-play/gestao-presave?aba=nova abre a tela esperada | ok |
| 838 | Links diretos | 1300px /empire-play/gestao-presave?aba=nova → /empire-play/gestao-presave?aba=nova | ok |
| 839 | Links diretos | 1300px /social?aba=News abre a tela esperada | ok |
| 840 | Links diretos | 1300px /social?aba=News → /social?aba=News | **FALHA** {"url":"/acervo?aba=News","erro":false,"tam":221,"inicio":"Feed Vídeos Tá na Mídia Imprensa Perfis IMPRENSA Entrevistas e edições de revist","erros":[]} ([print](falhas/048-1300px-social-aba-News-social-aba-News.png)) |
| 841 | Links diretos | 1300px /acervo?aba=entrevistas abre a tela esperada | ok |
| 842 | Links diretos | 1300px /acervo?aba=entrevistas → /acervo?aba=entrevistas | ok |
| 843 | Links diretos | 1300px /perfil?biblioteca=salvos abre a tela esperada | ok |
| 844 | Links diretos | 1300px /perfil?biblioteca=salvos → /empire-play/biblioteca | ok |
| 845 | Links diretos | 1300px /tv?sala=x abre a tela esperada | ok |
| 846 | Links diretos | 1300px /tv?sala=x → /tv | ok |
| 847 | Links diretos | 404 em português com "Voltar ao Início" | ok |
| 848 | Vendo como | 320px com backup: faixa "Vendo como" aparece | ok |
| 849 | Vendo como | 320px "Voltar a ser admin" ≥ 44 px de alto e na tela | ok |
| 850 | Vendo como | 320px sem rolagem lateral com a faixa | ok |
| 851 | Vendo como | 320px faixa em /perfil | ok |
| 852 | Vendo como | 320px faixa em /charts | ok |
| 853 | Vendo como | 320px faixa em /social | ok |
| 854 | Vendo como | 390px com backup: faixa "Vendo como" aparece | ok |
| 855 | Vendo como | 390px "Voltar a ser admin" ≥ 44 px de alto e na tela | ok |
| 856 | Vendo como | 390px sem rolagem lateral com a faixa | ok |
| 857 | Vendo como | 390px faixa em /perfil | ok |
| 858 | Vendo como | 390px faixa em /charts | ok |
| 859 | Vendo como | 390px faixa em /social | ok |
| 860 | Vendo como | 1300px com backup: faixa "Vendo como" aparece | ok |
| 861 | Vendo como | 1300px "Voltar a ser admin" ≥ 44 px de alto e na tela | ok |
| 862 | Vendo como | 1300px sem rolagem lateral com a faixa | ok |
| 863 | Vendo como | 1300px faixa em /perfil | ok |
| 864 | Vendo como | 1300px faixa em /charts | ok |
| 865 | Vendo como | 1300px faixa em /social | ok |
| 866 | Vendo como | 390px "Voltar a ser admin": recarrega como admin, sem faixa | ok |
| 867 | Vendo como | 1300px "Voltar a ser admin": recarrega como admin, sem faixa | ok |
| 868 | Vendo como | "Voltar a ser admin" com a cópia do login ilegível: a faixa some, o topo sobe e aparece o aviso | ok |
| 869 | Vendo como | Beta sem backup: sem faixa "Vendo como" | ok |
| 870 | Vendo como | jogador comum: sem faixa "Vendo como" | ok |
| 871 | Vendo como | versão anterior com backup: sem faixa "Vendo como" | ok |
| 872 | Sino | sino com 3 não lidas mostra 3 | ok |
| 873 | Sino | tocar no sino abre a tela /notificacoes (sem painel) | ok |
| 874 | Sino | voltar da tela Notificações volta ao Início (/), sem camada sobrando | ok |
| 875 | Sino | tocar numa notificação abre o tópico | ok |
| 876 | Sino | voltar do tópico → lista do Fórum → Notificações → Início | ok |
| 877 | Sino | toque seguinte em Charts vai para Charts | ok |
| 878 | Sino | sino com 12 não lidas mostra 9+ | ok |
| 879 | Sino | sino com 0 não lidas mostra nada | ok |
| 880 | Troca de versão | 390px faixa tocando | ok |
| 881 | Troca de versão | 390px Beta → anterior: na versão anterior (☰), áudio tocando (mesmo <audio>), URL igual, "rascunho" no campo | ok |
| 882 | Troca de versão | 390px anterior → Beta: áudio tocando, URL igual, "rascunho" no campo | ok |
| 883 | Troca de versão | 390px Fórum no Beta: lista nova (campo "Pesquisar tópicos"), no mesmo caminho /empire-play/forum | ok |
| 884 | Troca de versão | 390px troca sem recarregar a página | ok |
| 885 | Troca de versão | 390px troca sem erro no console | ok |
| 886 | Troca de versão | 1300px faixa tocando | ok |
| 887 | Troca de versão | 1300px Beta → anterior: na versão anterior (☰), áudio tocando (mesmo <audio>), URL igual, "rascunho" no campo | ok |
| 888 | Troca de versão | 1300px anterior → Beta: áudio tocando, URL igual, "rascunho" no campo | ok |
| 889 | Troca de versão | 1300px Fórum no Beta: lista nova (campo "Pesquisar tópicos"), no mesmo caminho /empire-play/forum | ok |
| 890 | Troca de versão | 1300px troca sem recarregar a página | ok |
| 891 | Troca de versão | 1300px troca sem erro no console | ok |
| 892 | Mini player | 390px /empire-play/playlists/pl1 com faixa tocando: o último item fica todo acima do player e da barra | ok |
| 893 | Mini player | 390px /ponto com faixa tocando: o último item fica todo acima do player | ok |
| 894 | Mini player | 390px /perfil com faixa tocando: o último item fica todo acima do player | ok |
| 895 | Mini player | 390px mini player sem erro no console | ok |
| 896 | Mini player | 768px /empire-play/playlists/pl1 com faixa tocando: o último item fica todo acima do player | ok |
| 897 | Mini player | 768px /ponto com faixa tocando: o último item fica todo acima do player | ok |
| 898 | Mini player | 768px /perfil com faixa tocando: o último item fica todo acima do player | ok |
| 899 | Mini player | 768px mini player 12 px acima da borda de baixo | ok |
| 900 | Mini player | 768px mini player sem erro no console | ok |
| 901 | Mini player | 1300px /empire-play/playlists/pl1 com faixa tocando: o último item fica todo acima do player | ok |
| 902 | Mini player | 1300px /ponto com faixa tocando: o último item fica todo acima do player | ok |
| 903 | Mini player | 1300px /perfil com faixa tocando: o último item fica todo acima do player | ok |
| 904 | Mini player | 1300px barra do player colada embaixo (84 px) e a barra lateral termina em cima dela | ok |
| 905 | Mini player | 1300px mini player sem erro no console | ok |
| 906 | Puxar para atualizar | celular, Início: "Solte para atualizar" | ok |
| 907 | Puxar para atualizar | tablet, Início: "Solte para atualizar" | ok |
| 908 | Puxar para atualizar | tablet, Charts (rolagem interna no topo): "Solte para atualizar" | ok |
| 909 | Puxar para atualizar | celular, Charts (rolagem interna no topo): "Solte para atualizar" | ok |
| 910 | Puxar para atualizar | computador: não puxa: nenhum indicador | ok |
| 911 | Puxar para atualizar | tablet: soltar depois de 70 px recarrega a página | ok |
| 912 | Puxar para atualizar | toque que começa num item da fileira não puxa | ok |
