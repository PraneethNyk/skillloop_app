"""Execute each reference notebook and experiment trace with real packages."""
import ast, contextlib, io, json, os, subprocess
from collections import Counter
os.environ['MPLBACKEND']='Agg'
js = """
import {workouts} from './dist/catalog.js'
import {companion,notebook} from './dist/notebooks.js'
import {reference} from './dist/mastery.js'
import {experimentFor} from './dist/grading.js'
for(const w of workouts){
 const lab=w.cards.find(c=>c.kind==='lab');
 const input=JSON.stringify(lab.cases[0][0]);
 console.log(JSON.stringify([w.id,companion(w)?.name||'Python',notebook(w,true),
 experimentFor(lab,input,reference(lab))]))
}
"""
counts = Counter()
for line in subprocess.check_output(['node','--input-type=module','-e',js]).splitlines():
    key,name,book,bench = json.loads(line)
    ns={}
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            for cell in book['cells']:
                if cell['cell_type']!='code':
                    continue
                code=''.join(cell['source'])
                if not code.startswith('%pip'):
                    exec(compile(code,key,'exec'),ns)
            scope={}
            tree = ast.parse(bench)
            expr = tree.body.pop().value
            exec(compile(tree,'experiment','exec'),scope)
            item=json.loads(eval(compile(ast.Expression(expr),'experiment','eval'),scope))
            assert item['steps'] and item['mine']==item['reference'],item
            assert ast.literal_eval(item['reference']) == ns['cases'][0][1],item
            if name=='Matplotlib':
                ns['plt'].close('all')
        counts[name]+=1
    except Exception:
        print('Failed',key)
        raise
print('Checked notebooks and traces',dict(counts))
