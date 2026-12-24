import ai from './courses/ai.js';
import {cs,security} from './courses/computing.js';
import {gen} from './courses/generative.js';
import {python} from './courses/python.js';
import {dev} from './courses/dev.js';
export const skills=[ai,cs,gen,python,security,dev];
export const sections=skills.flatMap(s=>s.sections);
export const workouts=sections.flatMap(s=>s.workouts);
export const byId=new Map();
for(const skill of skills) {
 for(const section of skill.sections){
  section.skill=skill.id;
  for (const w of section.workouts){
    w.section=section.id;
    w.id=section.id+'-'+w.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
    if(byId.has(w.id)) throw Error('Duplicate ID: '+w.id);
    byId.set(w.id,w);
    // Review questions also appear without their teaching slide. Preserve the input.
    let context='';
    w.cards.forEach((c,i)=>{
      c.id=w.id+'/'+i;
      c.workout=w.id;
      if(c.kind==='read')context=c.example;
      if((c.kind==='check'||c.kind==='write')&&!c.example)c.example=context;
    });
  }
 }
}
export const cards=workouts.flatMap(w=>w.cards);
export const cardById=new Map(cards.map(c=>[c.id,c]));
export const sources={
 llm:['Google · Large language models','developers.google.com/machine-learning/crash-course/llm'],
 ml:['Google · Machine learning glossary','developers.google.com/machine-learning/glossary'],
 embeddings:['Google · Embeddings','developers.google.com/machine-learning/crash-course/embeddings'],
 neural:['Google · Neural networks','developers.google.com/machine-learning/crash-course/neural-networks'],
 tools:['OpenAI · Function calling','developers.openai.com/api/docs/guides/function-calling'],
 schema:['OpenAI · Structured outputs','developers.openai.com/api/docs/guides/structured-outputs'],
 cache:['OpenAI · Prompt caching','developers.openai.com/api/docs/guides/prompt-caching'],
 latency:['OpenAI · Reducing latency','developers.openai.com/api/docs/guides/latency-optimization'],
 evals:['OpenAI · Evaluation best practices','developers.openai.com/api/docs/guides/evaluation-best-practices'],
 prompt:['OpenAI · Prompt engineering','help.openai.com/en/articles/10032626-prompt-engineering-best-practices-for-chatgpt'],
 bias:['Zheng et al. · Judging LLM-as-a-Judge','arxiv.org/abs/2306.05685'],
 rag:['Microsoft Learn · RAG overview','learn.microsoft.com/en-us/azure/search/retrieval-augmented-generation-overview'],
 agents:['Anthropic · Building effective agents','www.anthropic.com/research/building-effective-agents'],
 agentEval:['Anthropic · Evaluating agents','www.anthropic.com/research/demystifying-evals-for-ai-agents'],
 owasp:['OWASP · Security cheat sheets','cheatsheetseries.owasp.org/'],
 genai:['OWASP · Risks for LLM applications','genai.owasp.org/llm-top-10/'],
 auth:['OWASP · Authorization','cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html'],
 xss:['OWASP · XSS prevention','cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html'],
 xxe:['OWASP · XML parser safety','cheatsheetseries.owasp.org/cheatsheets/XML_External_Entity_Prevention_Cheat_Sheet.html'],
 sql:['OWASP · SQL injection prevention','cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html'],
 serial:['OWASP · Deserialisation','cheatsheetseries.owasp.org/cheatsheets/Deserialization_Cheat_Sheet.html'],
 monitor:['Google SRE · Monitoring','sre.google/sre-book/monitoring-distributed-systems/'],
 incident:['Google SRE · Managing incidents','sre.google/sre-book/managing-incidents/'],
 post:['Google SRE · Postmortems','sre.google/sre-book/postmortem-culture/'],
 ods:['Morin · Open Data Structures','opendatastructures.org/ods-python/'],
 algs:['Princeton Algorithms · Minimum spanning trees','algs4.cs.princeton.edu/43mst/'],
 tcp:['IETF · TCP specification','www.rfc-editor.org/rfc/rfc9293'],
 osi:['Cloudflare · OSI model','www.cloudflare.com/learning/ddos/glossary/open-systems-interconnection-model-osi/'],
 http:['MDN · Overview of HTTP','developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview'],
 status:['MDN · HTTP status codes','developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status'],
 pyt:['Python · Tutorial','docs.python.org/3/tutorial/'],
 std:['Python · Standard library','docs.python.org/3/library/'],
 func:['Python · Functional programming','docs.python.org/3/howto/functional.html'],
 itertools:['Python · Iterator tools','docs.python.org/3/library/itertools.html'],
 numpy:['NumPy · Fundamentals','numpy.org/doc/stable/user/basics.html'],
 npref:['NumPy · API reference','numpy.org/doc/stable/reference/'],
 pandas:['pandas · User guide','pandas.pydata.org/docs/user_guide/index.html'],
 mpl:['Matplotlib · Quick start','matplotlib.org/stable/users/explain/quick_start.html'],
 teams:['GitHub · Coding assistant practices','docs.github.com/en/copilot/get-started/best-practices'],
 responsible:['GitHub · Responsible use','docs.github.com/en/copilot/responsible-use']
};
