import {enrich} from './practicum.js';
import {expand} from "./mastery.js";
import ai from './courses/ai.js';
import {cs,security} from './courses/computing.js';
import {gen} from './courses/generative.js';
import {python} from './courses/python.js';
import {dev} from './courses/dev.js';
import {training} from './courses/training.js';
import {finetune} from './courses/tuning.js';
import {defence} from './courses/defence.js';
import {systems} from './courses/systems.js';
import {infra} from './courses/infra.js';
import {builder} from './blueprint.js';
export const skills=[ai,builder,training,finetune,defence,systems,infra,cs,gen,python,security,dev];
// Content levels are kept separate from IDs so old backups remain compatible.
const levels={
 corpus:'Foundations',decoder:'Architecture',runscale:'Engineering',posttrain:'Post-training',toolruntime:'Developer',shipgpt:'Research',
 pre:'Foundations', pipeline:'Developer', scale:'Advanced', booklab:'Guided project',
 fullft:'Foundations', adapters:'Developer', quantft:'Advanced', evalft:'Research',
 secai:'Foundations', cyber:'Developer', seclab:'Research',
 memory:'Foundations', crypto:'Developer', sysres:'Research',
 serving:'Foundations', privateops:'Developer', infres:'Research'
};
export const sections=skills.flatMap(s=>s.sections);
export const workouts=sections.flatMap(s=>s.workouts);
export const byId=new Map();
for(const skill of skills) {
 for(const section of skill.sections){
  section.skill=skill.id;
  section.level=levels[section.id];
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
      if(section.level&&c.kind==='read')c.tag=section.level;
      if(c.kind==='read')context=c.example;
      if((c.kind==='check'||c.kind==='write')&&!c.example)c.example=context;
    });
  }
 }
}
expand(sections);
enrich(builder);
export const cards=workouts.flatMap(w=>w.cards);
export const cardById=new Map(cards.map(c=>[c.id,c]));
export const sources={
 astra:['OpenAI · GPT-6.3 Astra system card','deploymentsafety.openai.com/gpt-6-3-astra/safety-overview'],
 harness:['OpenAI · Agent and harness architecture','developers.openai.com/api/docs/guides/agents-api/architecture'],
 olmo:['AI2 · Open training with OLMo 2','arxiv.org/abs/2501.00656'],
 fineweb:['Penedo et al. · FineWeb data curation','arxiv.org/abs/2406.17557'],
 datadecide:['DataDecide · Predictions across scales','arxiv.org/abs/2504.11393'],
 cs336:['Stanford · Language Modeling from Scratch','cs336.stanford.edu/'],
 rmsro:['Su et al. · Rotary position embeddings','arxiv.org/abs/2104.09864'],
 llama:['Touvron et al. · LLaMA decoder architecture','arxiv.org/abs/2302.13971'],
 tulu:['AI2 · Tülu 3 post-training','arxiv.org/abs/2411.15124'],
 dpo:['Rafailov et al. · Direct preference optimization','arxiv.org/abs/2305.18290'],
 inspect:['Inspect · Agent tool loops','inspect.aisi.org.uk/agent-custom.html#tool-loop'],
 tau:['Yao et al. · Evaluating tool agents','arxiv.org/abs/2406.12045'],
 attn:['Vaswani et al. · Attention Is All You Need','arxiv.org/abs/1706.03762'],
 clm:['Hugging Face · Causal language modelling','huggingface.co/docs/transformers/en/tasks/language_modeling'],
 torchatt:['PyTorch · Scaled dot-product attention','docs.pytorch.org/docs/stable/generated/torch.nn.functional.scaled_dot_product_attention.html'],
 tokenlib:['Hugging Face · Tokenizers','huggingface.co/docs/tokenizers/quicktour'],
 unicode:['Unicode · Normalization forms','www.unicode.org/reports/tr15/'],
 opt:['PyTorch · AdamW','docs.pytorch.org/docs/stable/generated/torch.optim.AdamW.html'],
 ddp:['PyTorch · Distributed data parallel','docs.pytorch.org/tutorials/intermediate/ddp_tutorial.html'],
 ckpt:['PyTorch · Distributed checkpoints','docs.pytorch.org/tutorials/recipes/distributed_checkpoint_recipe.html'],
 fsdp:['PyTorch · Fully sharded data parallel','docs.pytorch.org/tutorials/intermediate/FSDP_tutorial.html'],
 mega:['NVIDIA · Parallelism strategies','docs.nvidia.com/megatron-core/developer-guide/latest/user-guide/parallelism-guide.html'],
 torchrun:['PyTorch · torchrun','docs.pytorch.org/docs/stable/elastic/run.html'],
 chinchilla:['Hoffmann et al. · Compute-optimal training','arxiv.org/abs/2203.15556'],
 bbt:['BBT · Permission to use works','bbt.info/information/permissions/'],
 vedabase:['Vedabase · Bhagavad-gītā As It Is','vedabase.io/en/library/bg/'],
 sft:['Hugging Face · Supervised fine-tuning','huggingface.co/docs/trl/en/sft_trainer'],
 lorap:['Hu et al. · LoRA','arxiv.org/abs/2106.09685'],
 qlorap:['Dettmers et al. · QLoRA','arxiv.org/abs/2305.14314'],
 peft:['Hugging Face · LoRA configuration','huggingface.co/docs/peft/en/package_reference/lora'],
 quant:['Hugging Face · Train quantised models','huggingface.co/docs/peft/main/en/developer_guides/quantization'],
 nistrisk:['NIST · AI Risk Management Framework','www.nist.gov/itl/ai-risk-management-framework'],
 ir:['NIST · Incident response','csrc.nist.gov/pubs/sp/800/61/r3/final'],
 inj:['OWASP · Prompt injection prevention','cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html'],
 supply:['SLSA · Build provenance','slsa.dev/spec/v1.0/provenance'],
 ci:['NIST · Binomial confidence intervals','www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm'],
 rust:['Rust · References and borrowing','doc.rust-lang.org/book/ch04-02-references-and-borrowing.html'],
 rustatom:['Rust · Atomics','doc.rust-lang.org/nomicon/atomics.html'],
 zero:['RustCrypto · Zeroize','docs.rs/zeroize/latest/zeroize/'],
 bytes:['Python · Binary data layouts','docs.python.org/3/library/struct.html'],
 aead:['Python cryptography · AEAD APIs','cryptography.io/en/latest/hazmat/primitives/aead/'],
 rfc8439:['IETF · ChaCha20-Poly1305 example vectors','www.rfc-editor.org/rfc/rfc8439'],
 keys:['OWASP · Key management','cheatsheetseries.owasp.org/cheatsheets/Key_Management_Cheat_Sheet.html'],
 kv:['Hugging Face · KV cache strategies','huggingface.co/docs/transformers/en/kv_cache'],
 paged:['Kwon et al. · PagedAttention','arxiv.org/abs/2309.06180'],
 flash:['Dao et al. · FlashAttention','arxiv.org/abs/2205.14135'],
 spec:['Leviathan et al. · Speculative decoding','arxiv.org/abs/2211.17192'],
 slo:['Google SRE · Service level objectives','sre.google/sre-book/service-level-objectives/'],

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
