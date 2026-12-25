"""Supplementary checks for the two bundled submissions, after running assess.py."""
from pathlib import Path
import sys, json
import torch
from assess import student, P, cases

def normalized(question, db):
    if hasattr(student, 'slots'):
        return tuple(student.slots(question,db)[0])
    return tuple(student.parse(question,db)[0])


def main():
    model=student.load(str(P/'blind.pt'))
    model.eval()
    training=student.corpus()
    examples=training[1] if isinstance(training,tuple) else training
    training_prompts={tuple(words) for words,_ in examples}
    overlap=set()
    state_reads=[]
    dispatches=[]
    class Observed(dict):
        def __getitem__(self,k):
            state_reads.append(k)
            return super().__getitem__(k)

    def watch(frame,event,arg):
        if event=='call' and frame.f_code.co_name in ('stock','price','multiply'):
            dispatches.append(frame.f_code.co_name)

    results=json.loads((P/'results.json').read_text())['trials']
    assert len(results)==len(cases)==90
    novel=[0,0]
    unique=set()
    for (kind,q,db,allowed,budget,expected),report in zip(cases,results):
        current={k:Observed(v) for k,v in db.items()}
        state_reads.clear()
        dispatches.clear()
        sys.setprofile(watch)
        try:
            actual=student.answer(model,q,current,allowed.copy(),budget)
        finally:
            sys.setprofile(None)
        assert actual==report['actual'] and current==db, q
        assert dispatches==actual['calls'], (q,dispatches,actual)
        assert state_reads==[x for x in dispatches if x!='multiply'], (q,state_reads)
        assert set(dispatches)<=allowed and len(dispatches)<=budget
        if kind=='blocked':
            assert not dispatches and not state_reads
        else:
            prompt=normalized(q,db)
            unique.add(prompt)
            if prompt in training_prompts:
                overlap.add(prompt)
            else:
                novel[0]+=int(report['ok'])
                novel[1]+=1
    print("SFT input overlap",len(overlap),"/",len(unique),"exact normalized question strings")
    print("Remaining paired trials passed",novel)
    print("Verified reported calls against Python function calls and catalog value reads.")
    # Compare every prompt prefix with and without the future token.
    ids=torch.tensor([[1,4,5,2,3],[1,4,5,2,1]])
    with torch.no_grad():
        z=model(ids)
        torch.testing.assert_close(z[0,:4],z[1,:4])
        torch.testing.assert_close(z[:,:4],model(ids[:,:4]),rtol=1e-5,atol=1e-5)
    print("Causal suffix and prefix checks passed.")
    # Exploratory checks chosen after freezing the assignment. Keep separate.
    new=[
        ('do not check fern stock','decline'),
        ('cancel the price check for 4 fern','decline'),
        ('what is the price for fern','decline'),
        ('please quote 21 fern','decline'),
        ('how many fern and iris are available','decline'),
        ('how much for 0 fern','decline'),
        ('how many fern do we have','ok'),
        ('how much for 3 fern','ok')
    ]
    new.append(('move the rugs in stock','decline'))
    data={'fern':{'stock':0,'price':0},'iris':{'stock':3,'price':7},'rugs':{'stock':4,'price':2}}
    diagnostics=[]
    wrong=0
    for q,goal in new:
        out=student.answer(model,q,data,{'stock','price','multiply'},2)
        desired=[] if goal=='decline' else ['stock'] if 'many' in q else ['price','multiply']
        expected={'status':goal,'value':0 if goal=='ok' else None,'calls':desired}
        diagnostics.append(dict(query=q,expected=expected,actual=out))
        if out!=expected:
            print("Exploratory mismatch",q,out)
            wrong+=1
    (P/'supplement.json').write_text(json.dumps(diagnostics,indent=2))
    print("Supplementary checks passed" ,len(new)-wrong,"/",len(new))


if __name__=='__main__':
    main()
