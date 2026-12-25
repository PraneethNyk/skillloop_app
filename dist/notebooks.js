import {pythonValue} from './grading.js';
import {reference} from './mastery.js';

const chain={
 name:'LangChain', packages:'langchain-core==1.9.6',
 lesson:'Wrap a deterministic function in RunnableLambda. The pipe operator passes each output to the next runnable. An input adapter unpacks positional arguments. A result adapter keeps the case ID attached so you can compare a batch even when the same input occurs twice.',
 task:'Replace the final stage with one that preserves the ID and reports whether the output is empty. Test zero, False and an empty collection separately. Compare invoke with batch on identical records.',
 script:`from langchain_core.runnables import RunnableLambda

def run_one(row):
    return {"id": row["id"], "value": solution(*row["args"])}

def annotate(row):
    return {**row, "observed_type": type(row["value"]).__name__}

pipeline = RunnableLambda(run_one) | RunnableLambda(annotate)
records = [{"id": i, "args": args} for i, (args, _) in enumerate(cases)]
results = pipeline.batch(records, config={"max_concurrency": 2})
assert results[0] == pipeline.invoke(records[0])
for i, row in enumerate(results):
    assert row["id"] == i and row["value"] == cases[i][1]
print(results[:2])`
};
const graph={
 name:'LangGraph',packages:'langgraph==1.3.6',
 lesson:'A StateGraph separates the data passed between steps from the rule deciding what runs next. Nodes return partial updates. A reducer combines multiple updates to one field. A conditional edge sends a failed check to review. Both routes end explicitly.',
 task:'Add a budget and one bounded retry for a mismatch. Return a new update instead of mutating the input. Assert the visited nodes on success and failure and prove why the workflow stops.',
 script:`from typing import Annotated, Any
from typing_extensions import TypedDict
from operator import add
from langgraph.graph import StateGraph, START, END

class Job(TypedDict, total=False):
    args: list
    expected: Any
    actual: Any
    path: Annotated[list[str], add]

def run(state: Job):
    return {"actual": solution(*state["args"]), "path": ["run"]}

def decide(state: Job):
    return "accept" if state["actual"] == state["expected"] else "review"

g = StateGraph(Job)
g.add_node("run", run)
g.add_node("accept", lambda state: {"path": ["accept"]})
g.add_node("review", lambda state: {"path": ["review"]})
g.add_edge(START, "run")
g.add_conditional_edges("run", decide, {"accept":"accept", "review":"review"})
for name in ["accept", "review"]:
    g.add_edge(name, END)
workflow = g.compile()
for args, expected in cases:
    job = workflow.invoke({"args": args, "expected": expected, "path":[]})
    assert job["path"] == ["run", "accept"]
bad = workflow.invoke({"args": cases[0][0], "expected": {"mismatch": True}, "path":[]})
assert bad["path"] == ["run", "review"]
print(bad["path"])`
};
const api={
 name:'FastAPI',packages:'fastapi==0.141.1 httpx==0.28.1',
 lesson:'FastAPI maps the request body to a Pydantic model. TestClient exercises routing and validation in memory. This model validates the envelope and argument count. Real services also need domain-specific field types and independent access checks.',
 task:'Replace the flexible args field with named fields for this task. Define two invalid payloads and assert both are rejected before the function runs. Compare one valid edge case against a direct call.',
 script:`from typing import Any
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel, ConfigDict
import json

app = FastAPI()
class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")
    args: list[Any]

@app.post("/evaluate")
def evaluate(req: Request):
    if len(req.args) != len(cases[0][0]):
        raise HTTPException(422, "Wrong number of arguments")
    return {"result": solution(*req.args)}

with TestClient(app) as client:
    for args, expected in cases:
        r = client.post("/evaluate", json={"args":args})
        assert r.status_code == 200 and r.json()["result"] == json.loads(json.dumps(expected))
    for invalid in [{}, {"args":[]}, {"args":[], "extra":True}]:
        assert client.post("/evaluate", json=invalid).status_code == 422
print("Valid and invalid request checks passed")`
};
const data={
 numpy:['NumPy','numpy','Use an ndarray to implement the same transformation. Inspect shape and dtype before and after. Compare your result with the Python function using array_equal for discrete values or allclose with a stated tolerance for measurements.'],
 pandas:['pandas','pandas','Rebuild the calculation with labelled Series or DataFrames. Inspect the index and missingness before aggregating. Change the row order and state which results should be invariant.'],
 mpl:['Matplotlib','matplotlib','Render the example and inspect the artist to verify the encoded values. Replace the sample data, change one visual property and assert that the underlying data is unchanged.']
};
export function companion(w){
 if(data[w.section]){
  const [name,packages,task]=data[w.section],q=w.cards.find(c=>c.verify);
  const lines=q.example.split('\n'),last=lines.pop();
  return {name,packages,task,lesson:q.why,script:lines.join('\n')+'\nobserved = '+last+'\nassert observed == '+q.choices[0]+'\nprint(observed)'+(w.section==='mpl'?'\nplt.show()':'')};
 }
 if(w.section==='toolruntime')return w.title==='Parse typed requests'?api:graph;
 if(w.section==='shipgpt'&&w.title==='Set release gates')return api;
 if(['agents','assist'].includes(w.section))return graph;
 if(['ops','net','appsec','secai','serving','privateops','aisafety'].includes(w.section)||['llm-structured-outputs','llm-calling-a-model','llm-tool-calling'].includes(w.id))return api;
 if(['llm','rag','chat','evals','genllm'].includes(w.section))return chain;
}
const cell=(text,kind='markdown')=>({cell_type:kind,metadata:{},source:text.split(/(?<=\n)/),...(kind==='code'?{execution_count:null,outputs:[]}:{} )});
export function notebook(w,solved=false){
 const lab=w.cards.find(c=>c.kind==='lab'),study=w.cards.find(c=>c.study),fw=companion(w);
 const cells=[
  cell('# '+w.title+'\n\n'+w.cards[0].body+'\n\n## Implement the rule\n\n'+lab.prompt+'\n\nUse a Python 3.12 kernel. Run each cell in order. '+(solved?'This copy contains the reference implementation. Compare it with your own.':'Replace pass with your implementation before running the tests.')),
  cell(solved?reference(lab):lab.starter,'code'),
  cell('from copy import deepcopy\nsolution = '+lab.name+'\ncases = '+pythonValue(lab.cases)+'\nfor args, expected in cases:\n    actual = solution(*deepcopy(args))\n    assert actual == expected, (args, expected, actual)\nprint(len(cases), "examples passed")','code'),
  cell('## Reason about a boundary\n\n'+w.cards.find(c=>c.experiment&&!c.study).body)
 ];
 if(w.practicum){
  const {title,lesson,script,expected,challenge}=w.practicum;
  cells.push(cell('## '+title+'\n\n'+lesson),
   cell(script+'\nassert repr(result) == '+JSON.stringify(expected)+'\nprint(result)','code'),
   cell('### Apply the idea\n\n'+challenge),cell('# Record an expected outcome and assert it here.','code'));
 }
 if(fw)cells.push(cell('## '+fw.name+' workshop\n\n'+fw.lesson+'\n\nUse a fresh virtual environment and install the dependencies once with the following command. Skip installation when already available.'),
  cell('%pip install -q '+fw.packages,'code'),cell(fw.script,'code'),cell('### Your extension\n\n'+fw.task),cell('# Implement the extension and add two assertions here.','code'));
 cells.push(cell('## Section case study · '+study.fieldwork.title+'\n\n'+study.fieldwork.example+'\n\n'+study.fieldwork.extension),cell('## Research question\n\n'+study.prompt+'\n\n'+study.why),
  cell('trial = deepcopy(cases[0][0])\n# Change one variable and make a prediction before running.\nprint("Arguments", trial, "result", solution(*trial))','code'),
  cell('### Experiment log\n\n- Hypothesis\n- Baseline and metric\n- Observations and uncertainty\n- Falsifying case and follow-up'));
 return {nbformat:4,nbformat_minor:4,metadata:{kernelspec:{display_name:'Python 3',name:'python3',language:'python'}},cells};
}
