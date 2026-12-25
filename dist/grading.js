// Used by the worker and by the offline verification suite.
export function pythonValue(v) {
 if(v === null)return 'None';
 if(typeof v==='boolean')return v?'True':'False';
 if(Array.isArray(v))return '['+v.map(pythonValue).join(', ')+']';
 if(typeof v==='object') {
  if(v.$tuple)return '('+v.$tuple.map(pythonValue).join(', ')+(v.$tuple.length===1?',':'')+')';
  return '{'+Object.entries(v).map(([k,v])=>pythonValue(k)+': '+pythonValue(v)).join(', ')+'}';
 }
 return JSON.stringify(v);
}
export function testsFor(card,code){
 const tests=card.cases.map(([args,expected])=>'('+pythonValue(args)+', '+pythonValue(expected)+')').join(',\n');
 return `import json as _json, io as _io, contextlib as _cl
_tests = [${tests}]
_stdout = _io.StringIO()
_ns = {"__name__": "main"}
_rows = []
def _same(a,b):
    if isinstance(b, bool) or isinstance(a, bool):
        return a is b
    if type(b) in (list,tuple):
        return type(a) == type(b) and len(a)==len(b) and all(_same(x,y) for x,y in zip(a,b))
    if type(b)==dict:
        return type(a)==dict and a.keys()==b.keys() and all(_same(a[k],v) for k,v in b.items())
    return a == b
with _cl.redirect_stdout(_stdout):
    exec(compile(${pythonValue(code)}, "main.py", "exec"), _ns)
    for _args,_expected in _tests:
        _inp = ", ".join(repr(a) for a in _args)
        try:
            _v = _ns["${card.name}"](*_args)
            _ok = bool(_same(_v,_expected))
            _actual = repr(_v)
        except BaseException as _e:
            _ok = False
            _actual = type(_e).__name__ + ": " + str(_e)
        _rows.append(dict(ok=_ok, given=_inp, expected=repr(_expected), actual=_actual[:400]))
_json.dumps(dict(rows=_rows, log=_stdout.getvalue()[:3000]))`;
}

// JSON arguments are data. The two functions receive separate copies.
export function experimentFor(card,raw,learner=''){
 if(raw.length>2500)throw Error('Use a small example under 2,500 characters.');
 let args;
 try{args=JSON.parse(raw)}catch{throw Error('Use a JSON array with double quotes, true, false or null.')}
 const arity=card.cases[0][0].length;
 if(!Array.isArray(args)||args.length!==arity)throw Error('Supply '+arity+' argument'+(arity===1?'':'s')+' in an outer JSON list.');
 const source='def '+card.name+'('+card.args+'):\n'+card.solution;
 return `import json as _json, io as _io, contextlib as _cl, sys as _sys
_source=${pythonValue(source)}
_lines=_source.splitlines()
_args=${pythonValue(raw)}
_steps=[]
def _trace(f,event,value):
    if f.f_code.co_filename=='reference.py' and len(_steps)<20 and event in ('line','return'):
        line=f.f_lineno
        local={k:repr(v)[:90] for k,v in f.f_locals.items() if not k.startswith('_') and isinstance(v,(int,float,str,tuple,list,dict,bool,type(None)))}
        desc='return → '+repr(value) if event=='return' else str(line)+'  '+_lines[line-1].strip()+'\\n    '+', '.join(k+'='+v for k,v in local.items())
        _steps.append(desc[:220])
    return _trace
def _run(code,ref=False):
    ns={}
    try:
        with _cl.redirect_stdout(_io.StringIO()):
            exec(compile(code,'reference.py' if ref else 'main.py','exec'),ns)
            if ref: _sys.settrace(_trace)
            return repr(ns[${pythonValue(card.name)}](*_json.loads(_args)))[:500]
    except BaseException as e:
        return type(e).__name__+': '+str(e)[:300]
    finally:
        _sys.settrace(None)
_result={'reference':_run(_source,True),'steps':_steps}
_mine=${pythonValue(learner)}
if _mine: _result['mine']=_run(_mine)
_json.dumps(_result)`;
}
