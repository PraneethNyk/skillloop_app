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
