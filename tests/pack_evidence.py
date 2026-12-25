"""Convert synthetic, public fixture results to a small browser resource."""
import json,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def read(path,name):
    return json.loads((Path(path)/name).read_text())
def combine(left,right):
    assert len(left)==len(right)
    merged=[]
    for a,b in zip(left,right):
        assert {k:v for k,v in a.items() if k not in ('actual','ok')}=={
            k:v for k,v in b.items() if k not in ('actual','ok')}
        row={k:a[k] for k in ('kind','query','catalog','allowed','budget','expected') if k in a}
        for key,src in [('baseline',a),('revised',b)]:
            outcome=src['actual']
            assert set(outcome)=={'value','calls','status'}
            assert src.get('ok',outcome==src['expected'])==(outcome==src['expected'])
            row[key]=outcome
        merged.append(row)
    return merged

if __name__=='__main__':
    inputs=sys.argv[1:]
    assert len(inputs)==2
    core=combine(*(read(p,'results.json')['trials'] for p in inputs))
    extra=combine(*(read(p,'supplement.json') for p in inputs))
    assert len(core)==90 and len(extra)==9
    (root/'dist/evidence.js').write_text('export const evidence='+json.dumps(
        {'core':core,'extra':extra},separators=(',',':'))+';\n')
