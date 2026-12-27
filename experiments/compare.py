"""Compares versions on the same listeners: python3 experiments/compare.py GROUP NAME1 NAME2 ... The first name is the reference. In brackets: the difference and its uncertainty."""
import json,statistics as S,sys,os
D0=os.path.dirname(os.path.abspath(__file__))
g=sys.argv[1];names=sys.argv[2:];D={v:{(o:=json.loads(l))['id']:o for l in open(f'{D0}/results/{v}_{g}.jsonl')} for v in names}
K=[k for k in D[names[0]] if all(k in D[v] for v in names)];b=D[names[0]];n=min(len(D[v][K[0]]['fin']) for v in names)
CK=[10,20,30,45,60,80,100][:n]
def line(t,sel,key,j):
    if not sel:return
    o=[]
    for v in names:
        x=[D[v][k][key][j] for k in sel];e=[a-b[k][key][j] for a,k in zip(x,sel)];o.append(f"{v} {S.mean(x):.3f}"+(f" ({S.mean(e):+.3f} +-{(S.stdev(e) if len(e)>1 else 0)/max(1,len(e))**.5:.3f})" if v!=names[0] else ''))
    print(f'{t:24s}{len(sel):4d} ',' | '.join(o))
for j,q in enumerate(CK): line(f'final after {q}',K,'fin',j)
line('swipe fit, last block',K,'shown',n-1)
for j,q in enumerate(CK):
    if q in(30,100) and b[K[0]].get('dim'): line(f'right first, {q}',[k for k in K if b[k]['dim']],'dim',j)
J=min(2,n-1)
if g=='random':
    for k in(1,2,3): line(f'{k} char., after {CK[J]}',[q for q in K if b[q]['k']==k],'fin',J)
    line('niche <5%',[q for q in K if b[q]['share']<.05],'fin',J);line('two favourites',[q for q in K if b[q]['two']==2],'fin',J)
else:
    for t in dict.fromkeys(k.split('#')[0] for k in K): line(t,[k for k in K if k.split('#')[0]==t],'fin',J)
print('ms per step',{v:round(S.mean(D[v][k]['ms'] for k in K)) for v in names})
