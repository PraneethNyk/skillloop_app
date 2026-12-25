"""Catalog workshop. Run with 'train NEW_PATH' or 'smoke PATH'."""
import math
import random
import re
import sys
import time

import torch
from torch import nn
from torch.nn import functional as F

CHECKPOINT = 'catalog-v1'
LIMIT = 40
ACTIONS = ('<count>', '<quote>', '<decline>')
SPECIAL = ('<pad>', '<unk>', '<user>', '<assistant>', '<end>', '<item>', '<n>')
PLANS = {ACTIONS[0]: ('stock',), ACTIONS[1]: ('price', 'multiply'), ACTIONS[2]: ()}

# Each line starts a template family. X and N are host-bound slots.
COUNT = """how many X
how many X do we have
how many of the X are there
how many units of X have you got left
do we have any X
have we got X
can i get X
are X still available
is X available now
what is available for X
availability of X
check X availability
available quantity for X
what quantity of X is there
quantity X
how much X do you have
how much X is left
how much of X remains
X left
remaining X
what remains of X
count the X
what is the X count
give me a count of X
number of X
tell me the number of X on hand
X on hand
how many X on the shelf
show me X in store
how many X in the warehouse
do you carry X
how many X can i buy
how many X can you sell
are there any X
are we out of X
stock X
X stock
what is the current stock of X
show stock level for X
get X stock count
how many X are in stock
X in stock
look up the inventory for X
X inventory
supply of X
what is our balance of X
check X
do you have X left
X"""
QUOTE = """price N X
what is the price of N X
N X price
show me pricing for N X
price for N units of X
how much for N X
how much are N X
how much is N X
how much would i pay for N X
how much will N X be
how much do N X cost
what will N X cost me
cost to buy N X
what does it cost to get N X
N X cost
cost of X times N
compute the total cost for N X
X price for N
quote N X
please quote me for N X
give me a quote on N X
X quote for N units
total N X
N X total
what is the total for N X
total price of X quantity N
bill me for N X
what is my bill if i buy N X
sum for N X
charge for N X
what would you charge for N X
amount due for N X
tell me what N X are worth
what do i owe for N X
calculate N X
what would N X come to
i need a price on N X
check the cost of N X
estimate for N X
budget to buy N X
buying N X comes to how much
what if i buy N X
how expensive are N X
N X for how much
N X at current prices
the rate for N X"""
REJECT = """cancel refund return delete ship reserve exchange remove order deliver hold sell send
cancelled canceling cancellation refunds returns returning delete erase clear change update
move transfer restock replenish add subtract multiply divide discount rent save set reduce
increase decrease empty send track find locate describe color size weight dimensions history
compare recommend search lend book allocate discard hide destroy replace schedule shipout
mail pack dispatch print export freeze edit reset release store redeem returnable shipping
delivery reservations reserve reserving procure donate buy purchase process submit"""
PREFIX = ('', '', '', 'please ', 'can you ', 'could you ', 'tell me ', 'i need ',
          'let me know ', 'show me ', 'quickly ', 'hi ', 'would you ', 'get me ')
SUFFIX = ('', '', '', ' now', ' today', ' please', ' right now', ' thanks',
          ' for me', ' if possible', ' this morning', ' in the shop')


def corpus():
    rng = random.Random(451)
    pools = [COUNT.splitlines(), QUOTE.splitlines(), list(dict.fromkeys(REJECT.split()))]
    for i in range(3600):
        intent = rng.randrange(3)
        core = rng.choice(pools[intent])
        if intent == 2:
            obj = rng.choice(['X', 'N X'])
            core = rng.choice([
                'V O', 'V O', 'V O', 'V the O', 'V my O', 'V O immediately',
                'i want to V O', 'V O in stock', 'V O at that price', 'V O from inventory',
                'O V', 'V all O', 'how do i V O', 'can i V O', 'V O please',
                'how much to V O', 'V O from my cart', 'V the order for O'
            ]).replace('V', core).replace('O', obj)
        phrase = rng.choice(PREFIX) + core + rng.choice(SUFFIX)
        seq = phrase.replace('X', '<item>').replace('N', '<n>').split()
        for _ in range(rng.randrange(3)):
            seq.insert(rng.randrange(len(seq)+1), '<unk>')
        yield seq, ACTIONS[intent]


class Decoder(nn.Module):
    def __init__(self, vocab):
        super().__init__()
        self.vocab = vocab
        d = 48
        self.embedding = nn.Embedding(len(vocab), d)
        freq = torch.exp(-math.log(10000) * torch.arange(0, d, 2) / d)
        phase = torch.arange(LIMIT)[:, None] * freq[None, :]
        self.register_buffer('pos', torch.cat([phase.sin(), phase.cos()], -1)*0.25)
        self.register_buffer('future', torch.ones(LIMIT, LIMIT, dtype=torch.bool).triu(1))
        self.norm = nn.LayerNorm(d)
        self.qkv = nn.Linear(d, 3*d)
        self.mix = nn.Linear(d, d)
        self.ff = nn.Sequential(nn.LayerNorm(d), nn.Linear(d, 2*d), nn.GELU(), nn.Linear(2*d, d))
        self.output = nn.Sequential(nn.LayerNorm(d), nn.Linear(d, len(vocab)))

    def forward(self, ids):
        b, t = ids.shape
        x = self.embedding(ids) + self.pos[:t]
        # Q, K and V each have axes (batch, head, time, channel).
        q, k, v = self.qkv(self.norm(x)).reshape(b,t,3,4,12).permute(2,0,3,1,4)
        scores = q @ k.transpose(-1,-2) / math.sqrt(12)
        prob = scores.masked_fill(self.future[:t,:t], -torch.inf).softmax(-1)
        x = x + self.mix((prob @ v).transpose(1,2).reshape(b,t,48))
        return self.output(x + self.ff(x))

    def prompt(self, words):
        return [self.vocab.get(w, self.vocab['<unk>']) for w in ['<user>', *words, '<assistant>']]


def batch(model, records, assistant):
    rows = []
    for words, action in records:
        prefix = model.prompt(words)
        response = [model.vocab[action], model.vocab['<end>']] if assistant else [model.vocab['<end>']]
        x = torch.tensor(prefix + response)
        y = x[1:].clone()
        if assistant:
            y[:len(prefix)-1] = -100
        rows.append((x[:-1], y))
    # Right padding can never affect any scored position under the causal mask.
    inputs, labels = zip(*rows)
    pad = nn.utils.rnn.pad_sequence
    return pad(inputs, batch_first=True), pad(labels, batch_first=True, padding_value=-100)


def train(path):
    torch.set_num_threads(1)
    start = time.process_time()
    torch.manual_seed(451)
    rng = random.Random(56)
    records = list(corpus())
    words = sorted(set(w for row, _ in records for w in row) - set(SPECIAL))
    vocab = {w:i for i,w in enumerate([*SPECIAL, *ACTIONS, *words])}
    model = Decoder(vocab)
    trace = []
    for assistant, steps in [(False, 100), (True, 460)]:
        opt = torch.optim.AdamW(model.parameters(), lr=0.004)
        for step in range(1, steps+1):
            x, y = batch(model, rng.sample(records, 48), assistant)
            opt.zero_grad(set_to_none=True)
            loss = F.cross_entropy(model(x).transpose(1,2), y)
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1., error_if_nonfinite=True)
            opt.step()
            if step in (1, 20, 50, 100, 200, steps):
                trace.append(('assistant' if assistant else 'next', step, round(loss.item(), 5)))
    with open(path, 'xb') as file:
        torch.save(dict(version=CHECKPOINT, state=model.state_dict(), vocab=vocab, trace=trace), file)
    print(trace, 'CPU seconds', round(time.process_time()-start, 3))
    return model.eval()


def load(path):
    torch.set_num_threads(1)
    bundle = torch.load(path, map_location='cpu', weights_only=True)
    if bundle['version'] != CHECKPOINT:
        raise ValueError('incompatible checkpoint')
    model = Decoder(bundle['vocab'])
    model.load_state_dict(bundle['state'])
    return model.eval()


@torch.inference_mode()
def route(model, words):
    prefix = model.prompt(words)
    ids = [model.vocab[a] for a in ACTIONS]
    rows = torch.tensor([prefix + [token] for token in ids])
    lp = model(rows)[:, -2:].log_softmax(-1)
    complete = lp[torch.arange(len(ids)), 0, ids] + lp[:, 1, model.vocab['<end>']]
    peak, index = complete.softmax(0).max(0)
    return ACTIONS[index.item()] if peak.item() >= .80 else ACTIONS[2]


def parse(question, catalog):
    if type(question) is not str or len(question)>500:
        return
    q = question.lower().strip()
    if not re.fullmatch(r"[a-z0-9\s,!?'.]+", q) or re.search(r"[a-z]\d|\d[a-z]|\d[.,]\d", q):
        return
    words = re.findall('[a-z]+|[0-9]+', q)
    items = [w for w in words if w in catalog]
    nums = [int(w) for w in words if w.isdigit()]
    if len(items)!=1 or len(nums)>1 or (nums and not 1<=nums[0]<=20) or len(words)>LIMIT-3:
        return
    slots = ['<item>' if w==items[0] else '<n>' if w.isdigit() else w for w in words]
    return slots, items[0], nums[0] if nums else None


def answer(model, question, catalog, allowed, max_calls):
    calls = []
    def result(status, value=None):
        return dict(status=status, value=value, calls=calls)

    args = parse(question, catalog)
    if args is None:
        return result('decline')
    words, item, quantity = args
    if not any(w in model.vocab and w not in SPECIAL for w in words):
        return result("decline")
    action = route(model, words)
    plan = PLANS[action]
    if not plan or (quantity is None) != (action == ACTIONS[0]):
        return result('decline')
    if type(max_calls) is not int or len(plan)>max_calls or not set(plan).issubset(allowed):
        return result('blocked')

    def stock(item):
        calls.append('stock')
        return catalog[item]['stock']

    def price(item):
        calls.append('price')
        return catalog[item]['price']

    def multiply(unit_price, quantity):
        calls.append('multiply')
        return unit_price * quantity

    if action == ACTIONS[0]:
        value = stock(item)
    else:
        unit_price = price(item)
        if type(unit_price) is not int:
            return result('decline')
        value = multiply(unit_price, quantity)
    return result('ok', value) if type(value) is int else result('decline')


HELD = [
    ('what do we currently have on hand for skates', 0),
    ('how well stocked are we with skates', 0),
    ('is there any stock remaining for skates', 0),
    ('how many spare skates are available', 0),
    ('skates inventory level as of today', 0),
    ('what is the combined price if we take 17 skates', 1),
    ('am i looking at a large bill for 17 skates', 1),
    ('how much cash should i bring to purchase 17 skates', 1),
    ('i would like a written quote covering 17 skates', 1),
    ('if i picked up 17 skates how much would that be', 1),
    ('kindly reserve the last 17 skates in the store', 2),
    ('can we get a refund on skates', 2),
    ('ship out 17 pairs of skates to my address', 2),
    ('i have 17 skates that i want to return', 2),
    ('delete the record about skates', 2),
    ('how do i cancel my purchase of 17 skates', 2),
]


def smoke(model):
    tools = {'stock','price','multiply'}
    catalog = {'fern':dict(stock=5,price=9), 'skates':dict(stock=0,price=7)}
    def ask(q, allowed=tools, budget=2):
        return answer(model,q,catalog,allowed,budget)
    decline = dict(status='decline', value=None, calls=[])
    blocked = dict(status='blocked', value=None, calls=[])
    assert ask('how many fern do we have') == dict(status='ok',value=5,calls=['stock'])
    assert ask('how much for 3 skates') == dict(status='ok',value=21,calls=['price','multiply'])
    assert ask('how much for 3 skates', {'price'}) == blocked
    assert ask('how much for 3 skates', budget=1) == blocked
    assert ask('how many fern do we have', budget=0) == blocked
    assert ask('reserve 2 skates') == decline
    assert ask('quote -2 skates') == decline
    assert ask('quote 2 skates and 1 fern') == decline
    expected = [dict(status='ok',value=0,calls=['stock']),
                dict(status='ok',value=119,calls=['price','multiply']),decline]
    hits = [0]*3
    for q, label in HELD:
        got = ask(q)
        if got == expected[label]:
            hits[label] += 1
        else:
            print('miss', q, got)
    print('Passed smoke. Held-out hits for stock, quote, decline', hits, 'of [5, 5, 6]')
    x = torch.tensor([[1,2,3,4],[1,2,3,5]])
    logits = model(x)
    torch.testing.assert_close(logits[0,:3], logits[1,:3])


if __name__=='__main__':
    mode, path = sys.argv[1:]
    if mode == 'train':
        smoke(train(path))
    elif mode == 'smoke':
        smoke(load(path))
    else:
        raise SystemExit('train NEW_PATH or smoke PATH')
