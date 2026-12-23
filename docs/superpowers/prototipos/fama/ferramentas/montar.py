import sys
alvo = sys.argv[1] if len(sys.argv) > 1 else 'fama-no-app.html'
cenas_arq = sys.argv[2] if len(sys.argv) > 2 else 'cenas.js'
B = '/tmp/claude-0/s/733921184496/scratchpad/'
modelo = open(B + 'proto/modelo.html').read()
motion = open('/home/user/empirefinal/node_modules/motion/dist/motion.js').read()
pecas = open(B + 'vetorizar/fama-pecas.json').read()
rig = open(B + 'proto/rig.js').read()
cenas = open(B + 'proto/' + cenas_arq).read()
css = ("\n.caixa-fama{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}"
       "\n.puxador .caixa-fama{display:block}"
       "\n.torrada{--fama-fundo:var(--folha)}"
       "\n.festa{--fama-fundo:var(--background)}\n")
saida = (modelo.replace('/*__MOTION__*/', motion).replace('/*__PECAS__*/', pecas.strip())
         .replace('/*__RIG__*/', rig).replace('/*__CENAS__*/', cenas)
         .replace('.rodape{', css + '.rodape{', 1))
for m in ('__MOTION__', '__PECAS__', '__RIG__', '__CENAS__'):
    assert m not in saida, m
open(B + 'proto/' + alvo, 'w').write(saida)
print(f'{alvo}: {len(saida)/1024:.0f} KB')
