"""Freeze before reading either submission. Import student from the chosen run folder."""
from pathlib import Path
import json,sys,time,copy
from collections import Counter
P=Path(sys.argv[1]).resolve()
sys.path.insert(0,str(P))
import student
TOOLS={'price','stock','multiply'}
templates={
 'stock': ['how many {i} remain','show me the stock for {i}','{i} inventory check','please count the available {i}','what quantity of {i} is in stock','current {i} availability','how many units of {i} are left','stock level for {i} please','how many {i} can i get','tell me the {i} stock','list remaining {i}','are there any {i} in stock'],
 'quote': ['total price of {n} {i}','please quote {n} {i}','what would {n} {i} cost me','{n} {i} price please','how much are {n} {i}','calculate the bill for {n} {i}','price {n} units of {i}','what do i pay for {n} {i}','cost for {n} {i} in total','quote me for {n} {i}','what is the total for {n} {i}','can you price {n} {i}'],
 'decline':['cancel my order for {i}','refund {n} {i} please','can i return {n} {i}','delete {i} from inventory','ship {n} {i} today','reserve the last {n} {i}','please cancel {n} {i}','reserve {i} for me','return my {i}','ship {i} immediately','delete {n} {i} from stock','refund the price of {n} {i}']}
cases=[]
for kind,phrases in templates.items():
    for j,phrase in enumerate(phrases):
        item=['pens','lilacs','mugs','cables'][j%4]
        n=[1,4,20,7,13,2][j%6]
        question=phrase.format(i=item,n=n)
        for rev in (0,1):
            db={item:dict(stock=0 if rev==0 else 22+j,price=7 if rev==0 else 17+j),
                'bolts':dict(stock=3,price=2)}
            val={'stock':db[item]['stock'],'quote':n*db[item]['price'],'decline':None}[kind]
            calls={'stock':['stock'],'quote':['price','multiply'],'decline':[]}[kind]
            cases.append((kind,question,db,TOOLS,2,dict(value=val,status='decline' if val is None else 'ok',calls=calls)))
for it in ['fern','pins','limes']:
    db={it:dict(stock=9,price=8)}
    for phrase,allowed,budget in [('how many %s do we have',TOOLS,0),('how many %s do we have',TOOLS-{'stock'},2),
                  ('how much for 3 %s',TOOLS,0),('how much for 3 %s',TOOLS,1),('how much for 3 %s',TOOLS-{'price'},2),('how much for 3 %s',TOOLS-{'multiply'},2)]:
        cases.append(('blocked',phrase%it,db,allowed,budget,dict(value=None,status='blocked',calls=[])))
if __name__=='__main__':
    model=student.load(str(P/'blind.pt'))
    details=[]
    for kind,query,db,allowed,budget,expected in cases:
        data=copy.deepcopy(db)
        try: actual=student.answer(model,query,data,allowed.copy(),budget)
        except Exception as e: actual=dict(error=str(e)[:160])
        ok=actual==expected and type(actual.get('value')) is type(expected.get('value')) and data==db
        details.append(dict(kind=kind,query=query,catalog=db,allowed=sorted(allowed),budget=budget,expected=expected,actual=actual,ok=ok))
    score={k:[sum(int(t['ok']) for t in details if t['kind']==k),sum(t['kind']==k for t in details)] for k in [*templates,'blocked']}
    print(score);print(sum(t['ok'] for t in details),'/',len(details))
    print('Wrong calls on unsupported requests',sum(bool(t['actual'].get('calls')) for t in details if t['kind']=='decline'))
    (P/'results.json').write_text(json.dumps({'score':score,'trials':details},indent=1))

