import json,sys
o=dict(prep={},secoes=[])
for f in sys.argv[2:]:
    d=json.load(open(f)); o['prep']|=d['prep']; o['secoes']+=d['secoes']
json.dump(o,open(sys.argv[1],'w'),indent=1)
