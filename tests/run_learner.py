"""Run inside a trusted local copy of the project kit. No network required."""
from pathlib import Path
from subprocess import run
import sys
import os

here=Path(__file__).resolve().parent
if len(sys.argv)!=2:
    raise SystemExit("Usage: python run.py mine  (or baseline, revised, or a new submission folder)")
folder=Path(sys.argv[1]).resolve()
if not (folder/'student.py').is_file():
    raise SystemExit('Create student.py in your submission folder first. Read assignment.md.')
for name in ('blind.pt','results.json','supplement.json','train.log'):
    if (folder/name).exists():
        raise SystemExit(f'{name} already exists. Copy student.py into a fresh folder before a new run.')
env=dict(os.environ,OMP_NUM_THREADS='1',MKL_NUM_THREADS='1',PYTHONDONTWRITEBYTECODE='1')
def call(*args,cwd=here,log=None):
    run([sys.executable,*args],env=env,cwd=cwd,check=True,stdout=log)

with (folder/'train.log').open('x') as log:
    call('-c',"import student; student.train('blind.pt')",cwd=folder,log=log)
print((folder/'train.log').read_text(),flush=True)
call('assess.py',str(folder))
if folder in (here/'baseline',here/'revised'):
    call('recheck.py',str(folder))
print('Review',folder/'results.json')
