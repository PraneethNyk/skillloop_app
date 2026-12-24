"""Run from the project root with Python 3.12, numpy, pandas, matplotlib and Node 22+."""
import subprocess,json,ast,os
os.environ['MPLBACKEND']='Agg'
import matplotlib.pyplot as plt
js="""
import {cards} from './dist/catalog.js';
import {testsFor} from './dist/grading.js';
console.log(JSON.stringify(cards.filter(c=>c.kind==='lab'||c.verify).map(c=>
  c.verify ? [c.id,c.example,c.choices[0]] :
  [c.id,testsFor(c,'def '+c.name+'('+c.args+'):\\n'+c.solution),null,testsFor(c,c.starter)])));
"""
data=json.loads(subprocess.check_output(['node','--input-type=module','-e',js]))
total,examples,labs=0,0,0
def run(code):
    tree=ast.parse(code)
    ns={}
    last=tree.body.pop()
    exec(compile(tree,'<example>','exec'),ns)
    return eval(compile(ast.Expression(last.value),'<result>','eval'),ns)
for key,src,expected,*starter in data:
    try:
        result=run(src)
        if expected is None:
            rows=json.loads(result)['rows']
            assert all(x['ok'] for x in rows),rows
            assert not all(x['ok'] for x in json.loads(run(starter[0]))['rows']),key
            total+=len(rows)
            labs+=1
        else:
            assert result==ast.literal_eval(expected),(key,result,expected)
            examples+=1
            plt.close('all')
    except Exception:
        print('Failed:', key)
        raise
print(f'Passed {total} cases across {labs} Python labs, rejected every starter. Verified {examples} data examples.')

