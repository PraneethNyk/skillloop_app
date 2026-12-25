"""Travel model. Batch rows of different lengths, score full replies, replay in a child."""
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run

import torch
from torch.nn import functional as F
from torch.nn.utils.rnn import pad_sequence
from bridge import Decoder, pairs, prefix, vocab

# Each row starts with the same control tokens as in bridge.py.
def mini(records, assistant):
    inputs, targets = [], []
    for q, a in records:
        p = prefix(q)
        # Plain short documents for language modeling. Instructions for tuning.
        ids = p+[vocab[a],3] if assistant else p[:-1]+[3]
        x,y = torch.tensor(ids[:-1]), torch.tensor(ids[1:])
        if assistant:
            y[:len(p)-1] = -100
            assert y[len(p)-1].item()==vocab[a] and y[-1].item()==3
        inputs.append(x)
        targets.append(y)
    # Input padding uses ID 0. Target padding uses -100, excluded from the loss.
    return (pad_sequence(inputs,batch_first=True,padding_value=0),
            pad_sequence(targets,batch_first=True,padding_value=-100))


def train():
    model = Decoder(len(vocab))
    # Use the same order generator for repeatable shuffling, independent of model draws.
    order = torch.Generator().manual_seed(20)
    for assistant,lr in [(False,.006),(True,.003)]:
        opt = torch.optim.AdamW(model.parameters(),lr=lr)
        for epoch in range(40):
            indices = torch.randperm(len(pairs),generator=order).tolist()
            total = count = 0
            for i in range(0,len(indices),3):
                x,y = mini([pairs[j] for j in indices[i:i+3]],assistant)
                opt.zero_grad(set_to_none=True)
                loss_sum = F.cross_entropy(model(x).flatten(0,1), y.flatten(),
                                           ignore_index=-100, reduction='sum')
                tokens = (y!=-100).sum().item()
                (loss_sum/tokens).backward()
                torch.nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
                opt.step()
                total += loss_sum.item()
                count += tokens
            if epoch in (0,39):
                print("assistant" if assistant else "all", epoch, "nats/token", round(total/count,5))
    return model.eval()


@torch.inference_mode()
def rank(model, q):
    names = ['time','fare','decline']
    p = prefix(q)
    # Index p-1 predicts the first reply token. The next position predicts EOS.
    ids = torch.tensor([[vocab[name],3] for name in names])  # C,2
    prompts = torch.tensor([p]*len(names))
    x = torch.cat((prompts,ids[:,:-1]),dim=1)
    logp = model(x)[:,len(p)-1:,:].log_softmax(-1)          # C,2,V
    terms = logp.gather(2,ids.unsqueeze(-1)).squeeze(-1)      # C,2
    # Slow one-token-at-a-time oracle for catching slice and gather errors.
    for candidate in range(len(names)):
        history = p.copy()
        for j,tok in enumerate(ids[candidate].tolist()):
            one = model(torch.tensor([history]))[0,-1].log_softmax(0)[tok]
            torch.testing.assert_close(one,terms[candidate,j],atol=1e-5,rtol=1e-5)
            history.append(tok)
    scores = terms.sum(-1)
    return names[scores.argmax().item()], scores


def replay(path):
    saved = torch.load(path,weights_only=True,map_location='cpu')
    assert saved['vocab']==vocab
    model = Decoder(len(vocab))
    model.load_state_dict(saved['weights'])
    model.eval()
    for q, label in pairs:
        chosen, scores = rank(model,q)
        torch.testing.assert_close(scores,saved['scores'][q])
        assert chosen==label, (q,chosen,label)
    print("Replay passed for six memorized examples. Independent data still required.")


if __name__=='__main__':
    if len(sys.argv)>1:
        replay(sys.argv[1])
    else:
        model = train()
        with TemporaryDirectory() as d:
            path = Path(d)/'travel.pt'
            scores = {q:rank(model,q)[1] for q,_ in pairs}
            torch.save(dict(weights=model.state_dict(),scores=scores,vocab=vocab),path)
            sys.stdout.flush()
            run([sys.executable,__file__,str(path)],check=True)
