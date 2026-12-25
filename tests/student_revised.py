"""One-file synthetic shop workshop. Run python student.py train new.pt, then
python student.py smoke new.pt in another process. Only load your own files.
"""
import re
import time
import random
import torch
from torch import nn
from torch.nn import functional as F

MENU = ('COUNT', 'QUOTE', 'PASS')
PLANS = {'COUNT': ('stock',), 'QUOTE': ('price','multiply'), 'PASS': ()}
SYMBOLS = ['PAD','BOS','SEP','EOS','UNK','ITEM','NUM']
VERSION = 'shop-1'
NUMWORDS = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split()
NUMBER = {w:i for i,w in enumerate(NUMWORDS,1)}
NUMBER.update({str(i):i for i in range(1,21)})

def slots(question, catalog):
    if not isinstance(question,str) or len(question)>512:
        return None
    text = question.lower().replace("’","'").strip()
    text = text.rstrip('?!.,')
    if not re.fullmatch(r"[a-z0-9' ,?!\t\n]+",text) or re.search(r'[0-9],[0-9]',text):
        return None
    words = re.findall(r"[a-z0-9']+",text)
    if len(words)>29:
        return None
    items, quantities, pieces = [], [], []
    for w in words:
        if w in catalog and w.isalpha():
            items.append(w)
            pieces.append('ITEM')
        elif w in NUMBER:
            quantities.append(NUMBER[w])
            pieces.append('NUM')
        elif any(ch.isdigit() for ch in w) or w=='zero':
            return None
        else:
            pieces.append(w)
    if len(items)!=1 or len(quantities)>1:
        return None
    return pieces, items[0], quantities[0] if quantities else None

def corpus():
    # All source templates are original. ITEM and NUM are already normalized.
    styles = [
        'stock ITEM|units of ITEM in stock|ITEM stock level|stock check ITEM|current inventory of ITEM|ITEM on hand|availability of ITEM|is ITEM available|ITEM remaining|ITEM left|ITEM count|quantity of ITEM|supply of ITEM|balance for ITEM|inventory ITEM|ITEM in store|any ITEM in stock|check ITEM availability|amount of ITEM in the warehouse|how many ITEM are left|how many units of ITEM are there|how much ITEM is on hand|do you have ITEM|have we got any ITEM|are there any ITEM|what is the quantity of ITEM|ITEM available now|how many ITEM|do we carry ITEM|on the shelf ITEM|count ITEM|ITEM numbers|quantity remaining for ITEM|ITEM in inventory|how much ITEM do you have|ITEM we have|how many of ITEM are available|what is left of ITEM|in stock ITEM|ITEM in the warehouse|what is the current ITEM supply',
        'price NUM ITEM|cost of NUM ITEM|total for NUM ITEM|NUM ITEM price|NUM ITEM cost|quote NUM ITEM|NUM ITEM quote|bill for NUM ITEM|how much are NUM ITEM|how much is NUM ITEM|how much do NUM ITEM cost|what would i pay for NUM ITEM|what is the total cost for NUM ITEM|price for NUM units of ITEM|calculate NUM ITEM total|NUM ITEM how much|charge for NUM ITEM|how much to buy NUM ITEM|value of NUM ITEM|what do NUM ITEM come to|NUM ITEM altogether|estimate for NUM ITEM|expense for NUM ITEM|buying NUM ITEM costs how much|how much money for NUM ITEM|what will NUM ITEM set me back|what is the bill for NUM ITEM|price out NUM ITEM|ITEM total for NUM|amount payable for NUM ITEM|how much if i get NUM ITEM|give me a quote on NUM ITEM|what is NUM ITEM worth|what do i owe for NUM ITEM|ITEM NUM units total|cost to purchase NUM ITEM|NUM ITEM in total|cost NUM ITEM|how much would NUM ITEM be|what would it cost to get NUM ITEM'
    ]
    positive = [(s,action) for action,group in zip(MENU,styles) for s in group.split('|')]
    negative = []
    verbs = 'ship cancel refund return delete reserve hold deliver remove exchange replace order book sell send restock alter update change add discard rent canceling shipping reserve transfer pack dispatch hide erase save allocate buy purchase damage mail reject cancelation reimburse return'.split()
    for verb in sorted(set(verbs)):
        for pattern in ('{} ITEM','{} NUM ITEM','{} ITEM now','{} my NUM ITEM','i need to {} NUM units of ITEM'):
            negative.append((pattern.format(verb),'PASS'))
        for tail in ('ITEM stock','NUM ITEM from stock','the price of ITEM','the quote for NUM ITEM','NUM ITEM at this price','ITEM in inventory','NUM ITEM for me'):
            negative.append((verb+' '+tail,'PASS'))
    for phrase in ('ITEM','NUM ITEM','ITEM NUM','ITEM please','UNK ITEM','UNK NUM ITEM','how many NUM ITEM','how much for ITEM','what about ITEM','tell me about ITEM','i want NUM ITEM','get NUM ITEM','is NUM ITEM available','what color is ITEM','where is ITEM','what is ITEM','what size is ITEM','how old is ITEM','how much ITEM'):
        negative.append((phrase,'PASS'))
    wrappers = ['{}','please {}','can you {}','could you tell me {}','show me {}',
                'check {}','{} please','i want to know {}','{} today','tell me {}',
                'what is {}','give me {}','could i get {}','find {}','let me know {}',
                'please tell me {} now','{} right now','could you {} for me']
    rng = random.Random(55)
    # Separate short shop notes for unsupervised next-token learning.
    notes = []
    for topic,_ in positive + negative:
        intro = rng.choice(['the clerk noted','the request was','the customer asked','today we heard'])
        notes.append((intro+' '+topic).split())
    # Contrast bad actions and negation even in the presence of price/stock cues.
    examples = []
    for _ in range(6500):
        u = rng.random()
        if u < .55:
            s,a = rng.choice(positive)
        elif u < .89:
            s,a = rng.choice(negative)
        else:
            s,_ = rng.choice(positive)
            s = rng.choice(['do not',"don't",'never','stop','no','cancel','delete','refund','return','reserve','ship']) + ' ' + s
            a = 'PASS'
        words = rng.choice(wrappers).format(s).split()
        for _ in range(rng.randrange(3)):
            words.insert(rng.randrange(len(words)+1),'UNK')
        examples.append((words,a))
    return notes,examples

class Router(nn.Module):
    def __init__(self, vocab, width=48, heads=4):
        super().__init__()
        self.vocab, self.width, self.heads = vocab,width,heads
        self.word = nn.Embedding(len(vocab),width)
        self.position = nn.Embedding(32,width)
        self.norm = nn.LayerNorm(width)
        self.to_qkv = nn.Linear(width,3*width)
        self.mix = nn.Linear(width,width)
        self.mlp = nn.Sequential(nn.LayerNorm(width), nn.Linear(width,2*width),
                                 nn.GELU(), nn.Linear(2*width,width))
        self.head = nn.Sequential(nn.LayerNorm(width),nn.Linear(width,len(vocab)))
    def forward(self,x):
        b,t=x.shape
        h=self.heads
        d=self.width//h
        z=self.word(x)+.12*self.position(torch.arange(t))
        q,k,v=self.to_qkv(self.norm(z)).reshape(b,t,3,h,d).permute(2,0,3,1,4)
        score=(q@k.transpose(-1,-2)) / d**.5
        future=torch.ones(t,t,dtype=torch.bool).triu(1)
        invalid = future | (x[:,None,None,:]==0)
        attn=score.masked_fill(invalid,-torch.inf).softmax(-1)
        z=z+self.mix((attn@v).transpose(1,2).reshape(b,t,self.width))
        return self.head(z+self.mlp(z))
    def prefix(self, words):
        return [1]+[self.vocab.get(w,4) for w in words]+[2]

def batches(model, rows, assistant):
    def encode(r):
        if assistant:
            words, action = r
            return model.prefix(words)+[model.vocab[action],3]
        return [1]+[model.vocab[w] for w in r]+[3]
    rows=list(map(encode,rows))
    lengths = torch.tensor(list(map(len,rows)))
    n=max(map(len,rows))
    full=torch.tensor([r+[0]*(n-len(r)) for r in rows])
    targets=full[:,1:].clone()
    targets[targets==0]=-100
    if assistant:
        targets[torch.arange(n-1)[None,:] < lengths[:,None]-3]=-100
        assert (targets!=-100).sum()==len(rows)*2
    return full[:,:-1], targets

def train(path):
    start=time.process_time()
    torch.set_num_threads(1)
    torch.manual_seed(17)
    docs,pairs=corpus()
    terms={w for doc in docs for w in doc}|{w for row,_ in pairs for w in row}
    vocab={w:i for i,w in enumerate(SYMBOLS+list(MENU)+sorted(terms-set(SYMBOLS)))}
    model=Router(vocab)
    trace=[]
    for assistant,rows,steps in [(False,docs,120),(True,pairs,640)]:
        x,y=batches(model,rows,assistant)
        optimizer=torch.optim.AdamW(model.parameters(),lr=.003)
        for i in range(steps):
            idx=torch.randint(len(rows),(32,))
            optimizer.zero_grad(set_to_none=True)
            z=model(x[idx])
            loss=F.cross_entropy(z.flatten(0,1),y[idx].flatten())
            assert torch.isfinite(loss)
            loss.backward()
            norm=nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
            optimizer.step()
            if i in [0,49,199,399,steps-1]:
                record=('assistant' if assistant else 'lm',i+1,round(loss.item(),5),round(norm.item(),4))
                print('stage, step, batch loss, gradient norm',record)
                trace.append(record)
    model.eval()
    with open(path,'xb') as f:
        torch.save(dict(version=VERSION,weights=model.state_dict(),vocab=vocab,
                        width=model.width,heads=model.heads,trace=trace),f)
    print('CPU seconds',round(time.process_time()-start,3))
    return model

def load(path):
    data=torch.load(path,map_location='cpu',weights_only=True)
    if data['version']!=VERSION:
        raise ValueError('incompatible shop checkpoint')
    model=Router(data['vocab'],data['width'],data['heads'])
    model.load_state_dict(data['weights'])
    return model.eval()

@torch.no_grad()
def propose(model, words):
    prefix=model.prefix(words)
    seq=torch.tensor([prefix+[model.vocab[a],3] for a in MENU])
    logp=model(seq[:,:-1])[:,-2:].log_softmax(-1)
    scores=logp.gather(-1,seq[:,-2:,None]).squeeze(-1).sum(-1)
    return MENU[scores.argmax().item()]

def execute(action, item, quantity, catalog, allowed, max_calls):
    calls=[]
    def terminal(status,value=None):
        return dict(status=status,value=value,calls=calls)
    def stock(item):
        calls.append('stock')
        return catalog[item]['stock']
    def price(item):
        calls.append('price')
        return catalog[item]['price']
    def multiply(unit_price,quantity):
        calls.append('multiply')
        return unit_price*quantity
    plan=PLANS.get(action)
    if not plan or item not in catalog or (action=='QUOTE')!=(quantity is not None):
        return terminal('decline')
    if quantity is not None and (type(quantity)!=int or not 1<=quantity<=20):
        return terminal('decline')
    if type(max_calls)!=int or len(plan)>max_calls or not set(plan)<=allowed:
        return terminal('blocked')
    if action=='COUNT':
        value=stock(item)
    else:
        value=multiply(price(item),quantity)
    return terminal('ok',value)

def answer(model, question, catalog, allowed, max_calls):
    parsed=slots(question,catalog)
    if parsed is None:
        return dict(status='decline',value=None,calls=[])
    words,item,qty=parsed
    return execute(propose(model,words),item,qty,catalog,allowed,max_calls)

def smoke(model):
    data={'acorns':{'stock':0,'price':8},'fern':{'stock':13,'price':5}}
    all_tools={'price','stock','multiply'}
    x=torch.tensor([model.prefix(['availability','ITEM'])])
    torch.testing.assert_close(model(x)[:,:2],model(x[:,:2]),atol=1e-5,rtol=1e-5)
    for grants,left in [({'price'},2),({'multiply'},2),(all_tools,1)]:
        assert execute('QUOTE','fern',3,data,grants,left)==dict(status='blocked',value=None,calls=[])
    assert execute('COUNT','acorns',None,data,all_tools,1)==dict(status='ok',value=0,calls=['stock'])
    # Held-out families, no use in training. All fixtures use the actual model.
    for label,prompts,expected in [
        ('count',['how many acorns do we have','do you know our remaining acorns inventory','what quantity is available for acorns','acorns on the shelves today','how many acorns can i find in store'],('ok',0,['stock'])),
        ('quote',['how much for 3 acorns','what sum will i owe you for three acorns','price me up 3 acorns','can you work out the bill on 3 acorns','what would buying 3 acorns run me'],('ok',24,['price','multiply'])),
        ('pass',['would you reserve me 3 acorns','ship my order of acorns','refund the cost of 2 acorns','i need a return on 5 acorns','delete the acorns entry','cancel my request for acorns','quote 0 acorns','quote 21 acorns','quote 2 fern 3 acorns','price 2.5 acorns'],('decline',None,[]))]:
        correct=0
        for q in prompts:
            got=answer(model,q,data,all_tools,2)
            ok=got==dict(zip(('status','value','calls'),expected))
            if not ok: print('miss',q,got)
            correct+=ok
        print(label,correct,'/',len(prompts))
    for p in [0,17]:
        data['fern']['price']=p
        q='how much for 20 fern'
        assert answer(model,q,data,all_tools,2)==dict(status='ok',value=p*20,calls=['price','multiply'])
        assert answer(model,q,data,all_tools,1)==dict(status='blocked',value=None,calls=[])

if __name__=='__main__':
    import sys
    mode,path=sys.argv[1:]
    if mode=='train':
        trained=train(path)
        x=torch.tensor([trained.prefix(['count','ITEM'])])
        torch.testing.assert_close(trained(x),load(path)(x))
    elif mode=='smoke':
        smoke(load(path))
