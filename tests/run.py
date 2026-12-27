"""Runs the tests one after another:  python3 tests/run.py  [names, for example: swipe map]"""
import subprocess,sys,os,glob,time
D=os.path.dirname(os.path.abspath(__file__));names=sys.argv[1:] or sorted(os.path.basename(p)[5:-3] for p in glob.glob(D+'/test_*.py'));bad=0
for n in names:
    t=time.time()
    try:r=subprocess.run([sys.executable,f'{D}/test_{n}.py'],capture_output=True,text=True,timeout=400);out=r.stdout+r.stderr;code=r.returncode
    except subprocess.TimeoutExpired as e:out,code='FAIL more than 400 seconds',1
    L=out.splitlines();fail=[l for l in L if l.startswith('FAIL')]+(L[-3:] if code else []);bad+=bool(fail)
    print(f"{'FAIL' if fail else 'ok  '} {n:16s}{sum(l.startswith('ok') for l in L):3d} checks {time.time()-t:4.0f} s",flush=True)
    for l in fail:print('      ',l[:300])
sys.exit(bad>0)
