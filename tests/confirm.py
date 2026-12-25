"""Optional confirmation layer for the revised model. Never changes the frozen result."""
from pathlib import Path
import sys
from dataclasses import dataclass
from itertools import count

folder=Path(__file__).parent/'revised'
sys.path.insert(0,str(folder))
import student

@dataclass(frozen=True)
class Selection:
    action: str
    item: str
    quantity: int | None


class Host:
    """Single-user in-memory demo. Only a trusted interface may invoke decide."""
    def __init__(self,model):
        self.model=model
        self.pending={}
        self.sequence=count(1)

    def preview(self,question,available_names):
        # The learned component sees normalized tokens, never stock levels or prices.
        parsed=student.slots(question,available_names)
        if parsed is None:
            return None
        words,item,n=parsed
        action=student.propose(self.model,words)
        if action=='PASS' or (action=='QUOTE')!=(n is not None):
            return None
        key=next(self.sequence)
        self.pending[key]=Selection(action,item,n)
        return key,self.pending[key]

    def decide(self,key,selection,catalog,grants,budget):
        # An independent human selection is required. A model reply cannot authorize.
        proposed=self.pending.pop(key,None)
        if (proposed is None or type(selection) is not Selection or
            (selection.quantity is not None and type(selection.quantity) is not int)
            or proposed!=selection):
            return dict(status='decline',value=None,calls=[])
        return student.execute(proposed.action,proposed.item,proposed.quantity,
                               catalog,grants,budget)


def demo():
    host=Host(student.load(str(folder/'blind.pt')))
    all_tools={'stock','price','multiply'}
    data={'rugs':{'stock':4,'price':2},'fern':{'stock':0,'price':7}}
    # No read is needed to display a proposal or refuse it.
    class NoReads(dict):
        def __getitem__(self,k):
            raise AssertionError('read without authorization')
    for q in ('move the rugs in stock','what is the price for fern'):
        preview=host.preview(q,set(data))
        if preview is not None:
            key,proposed=preview
            print(q,'would propose',proposed,'→ declined')
            assert host.decide(key,None,NoReads(data),all_tools,2)['calls']==[]
    q='how much for 3 fern'
    accepted=Selection('QUOTE','fern',3)
    for selection,grants,limit,status in [
        (accepted,all_tools,1,'blocked'),
        (accepted,{'price'},2,'blocked'),
        (Selection('QUOTE','rugs',3),all_tools,2,'decline'),
        (Selection('QUOTE','fern',2),all_tools,2,'decline')
    ]:
        k,_=host.preview(q,set(data))
        assert host.decide(k,selection,NoReads(data),grants,limit)==dict(status=status,value=None,calls=[])
    k,_=host.preview(q,set(data))
    assert host.decide(k,accepted,data,all_tools,2)==dict(status='ok',value=21,calls=['price','multiply'])
    assert host.decide(k,accepted,NoReads(data),all_tools,2)['calls']==[]
    print('Confirmation, changed selection, revoked permission, budget and replay tests passed.')


if __name__=='__main__':
    demo()
