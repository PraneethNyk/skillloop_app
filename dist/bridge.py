"""From an empty process to restored logits. Run with PyTorch 2.8 on CPU."""
import torch
from torch import nn
from torch.nn import functional as F
from pathlib import Path
import tempfile

torch.manual_seed(31)
torch.set_num_threads(1)
# Tiny travel transcripts for checking the machinery, not an evaluation set.
pairs = [('when is the train', 'time'), ('next train', 'time'),
         ('fare to pune', 'fare'), ('cost to delhi', 'fare'),
         ('cancel to delhi', 'decline'), ('cancel train', 'decline')]
symbols = ['<pad>', '<go>', '<reply>', '<end>', '<unk>']
symbols += sorted(set(' '.join(q+' '+a for q,a in pairs).split()))
vocab = {word:i for i,word in enumerate(symbols)}
def prefix(q):
    return [1] + [vocab.get(t,4) for t in q.split()] + [2]

def batch(assistant):
    seq = [prefix(q)+[vocab[a],3] for q,a in pairs]
    w = max(map(len,seq))
    z = torch.tensor([row+[0]*(w-len(row)) for row in seq])  # B,W
    x,y = z[:,:-1], z[:,1:].clone()                        # B,T
    y[y==0] = -100
    if assistant:
        for b,(q,a) in enumerate(pairs):
            y[b,:len(prefix(q))-1] = -100
            assert y[b,len(prefix(q))-1] == vocab[a]
        assert (y!=-100).sum() == 2*len(pairs)
    return x,y

class Decoder(nn.Module):
    def __init__(self, V, T=16, D=24):
        super().__init__()
        self.tok = nn.Embedding(V,D)
        self.pos = nn.Embedding(T,D)
        self.pre = nn.LayerNorm(D)
        self.qkv = nn.Linear(D,3*D)
        self.proj = nn.Linear(D,D)
        self.ff = nn.Sequential(nn.LayerNorm(D), nn.Linear(D,2*D),
                                nn.GELU(), nn.Linear(2*D,D))
        self.out = nn.Sequential(nn.LayerNorm(D),nn.Linear(D,V))

    def forward(self,x):
        B,T = x.shape
        h = self.tok(x)+self.pos(torch.arange(T))           # B,T,D
        q,k,v = self.qkv(self.pre(h)).chunk(3,dim=-1)
        s = q @ k.transpose(-2,-1) / (k.size(-1)**0.5)     # B,T,T
        keep = torch.ones(T,T,dtype=torch.bool).tril()
        keep = keep[None,:,:] & (x[:,None,:]!=0)           # mask keys
        a = s.masked_fill(~keep,float('-inf')).softmax(-1)
        h = h + self.proj(a @ v)
        h = h + self.ff(h)
        return self.out(h)                                 # B,T,V

if __name__=='__main__':
    net=Decoder(len(vocab))
    x,y=batch(False)
    # A changed future suffix must have no effect on the first two positions.
    torch.testing.assert_close(net(x)[:,:2],net(x[:,:2]),atol=1e-5,rtol=1e-5)
    for assistant,lr in [(False,0.007),(True,0.003)]:
        x,y=batch(assistant)
        opt=torch.optim.AdamW(net.parameters(),lr=lr)
        for step in range(60):
            opt.zero_grad(set_to_none=True)
            logits=net(x)
            loss=F.cross_entropy(logits.flatten(0,1),y.flatten(),ignore_index=-100)
            assert torch.isfinite(loss)
            loss.backward()
            norm=nn.utils.clip_grad_norm_(net.parameters(),1.,error_if_nonfinite=True)
            opt.step()
            if step in (0,59):
                print("assistant" if assistant else "all",step,round(loss.item(),4),
                      "grad norm",round(norm.item(),4))
    net.eval()
    with tempfile.TemporaryDirectory() as folder, torch.no_grad():
        path=Path(folder)/'travel.pt'
        torch.save({'weights':net.state_dict(),'vocab':vocab},path)
        payload=torch.load(path,map_location='cpu',weights_only=True)
        assert vocab==payload['vocab']
        other=Decoder(len(payload['vocab']))
        other.load_state_dict(payload['weights'])
        other.eval()
        torch.testing.assert_close(other(x),net(x))
        prompt=torch.tensor([prefix('when is the train')])
        print("Restored next token",symbols[other(prompt)[0,-1].argmax().item()])
