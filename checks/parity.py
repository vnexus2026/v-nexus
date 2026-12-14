#!/usr/bin/env python3
"""Read-only AST parity audit. Run python3 checks/parity.py [--base f883282] [--all].
Uses the local Rollup parser already installed with Vite. Never executes the app.
Static results flag leads for a click test. They do not prove conditional reachability.
"""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PARSER = r"""
const {parseAst}=require('rollup/parseAst'), fs=require('node:fs');
const files=JSON.parse(fs.readFileSync(0,'utf8'));
const output={};
for(const [file,source] of Object.entries(files)){
  let tree;
  try{ tree=parseAst(source,{jsx:true}); }
  catch(e){throw Error(file+' '+e.message+' at '+source.slice(0,e.pos).split('\n').length)}
  const pos=[0]; for(const m of source.matchAll(/\n/g))pos.push(m.index+1);
  let i=0;
  output[file]=JSON.parse(JSON.stringify(tree,(key,v)=>{
    if(['raw','end'].includes(key))return;
    if(key!=='start'||typeof v!=='number')return v;
    while(pos[i]>v)i--;
    while(i+1<pos.length&&pos[i+1]<=v)i++;
    return i+1;
  }));
}
process.stdout.write(JSON.stringify(output));
"""
HANDLER = re.compile(r"^handle[A-Z]")
EVENT = re.compile(r"^on[A-Z]")
CONTROL = {"input", "select", "textarea", "form"}
CATEGORIES = [
    "handler definitions", "handler bodies", "handler references", "handler UI bindings",
    "event prop names", "event expressions", "custom callbacks", "callback consumers", "Firebase APIs",
    "Firebase call expressions", "Firebase arguments", "Callable function endpoints", "Callable payloads", "data paths",
    "view render branches", "navigate targets", "form element types", "field bindings",
    "field contracts", "field changes", "submit callbacks", "form property reads", "form names and IDs"
]


def load(files):
    result = subprocess.run(["node", "-e", PARSER], cwd=ROOT, input=json.dumps(files),
                            text=True, capture_output=True)
    if result.returncode:
        raise SystemExit(result.stderr[:1000])
    return json.loads(result.stdout)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True)


def children(ast):
    for k, v in ast.items():
        if isinstance(v, list):
            for item in v:
                if isinstance(item,dict) and 'type' in item:
                    yield k, item
        elif isinstance(v,dict) and 'type' in v:
            yield k,v


def walk(ast):
    yield ast
    for _, c in children(ast):
        yield from walk(c)


def references(n):
    """Find identifier uses, excluding React prop names and object keys."""
    for k,c in children(n):
        if c['type']=='Identifier':
            if k not in ('key','id','property'):
                yield c['name']
        else:
            yield from references(c)


def name(ast):
    if not ast:
        return ""
    kind=ast["type"]
    if kind in ("Identifier","JSXIdentifier"):
        return ast["name"]
    if kind=="Literal":
        return str(ast.get("value"))
    if kind in ("MemberExpression","JSXMemberExpression"):
        return name(ast["object"])+"."+name(ast["property"])
    if kind in ("JSXExpressionContainer","ChainExpression"):
        return name(ast["expression"])
    return ""


def fingerprint(node):
    def clean(v):
        if isinstance(v,list):
            return [clean(i) for i in v]
        if isinstance(v,dict):
            return {k:clean(c) for k,c in v.items() if k!="start"}
        return v
    signature=json.dumps(clean(node),ensure_ascii=False,sort_keys=True,separators=(',',':'))
    return sha256(signature.encode()).hexdigest()[:14]


def describe(node):
    if not node:
        return "-"
    if name(node):
        return name(node)[:62]
    return ",".join(dict.fromkeys(n['name'] for n in walk(node) if n["type"]=="Identifier"))[:62] or node['type']


def literal(node):
    return node.get("value") if node and node["type"]=="Literal" else None


def element(n):
    if n["type"]=="CallExpression" and name(n["callee"]) in ("React.createElement","createElement"):
        args=n["arguments"]
        if not args:
            return None
        props=args[1].get("properties",[]) if len(args)>1 else []
        return name(args[0]), {name(p["key"]):p["value"] for p in props if p["type"]=="Property"}
    if n["type"]=="JSXOpeningElement":
        props={}
        for p in n["attributes"]:
            if p["type"]=="JSXSpreadAttribute" and p["argument"]["type"]=="ObjectExpression":
                props.update({name(q["key"]):q["value"] for q in p["argument"]["properties"] if q["type"]=="Property"})
                continue
            if p["type"]!="JSXAttribute":
                continue
            val=p["value"] or {"type":"Literal","value":True,"start":p["start"]}
            props[name(p["name"])]=val["expression"] if val["type"]=="JSXExpressionContainer" else val
        return name(n["name"]),props
    return None


def always_false(n):
    return (n["type"]=="Literal" and not n["value"]) or (
        n["type"]=="LogicalExpression" and n['operator']=='&&' and
        (always_false(n["left"]) or always_false(n["right"])))


def modules(trees):
    seen=set()
    todo=['script.js']
    while todo:
        file=todo.pop()
        if file in seen or file not in trees:
            continue
        seen.add(file)
        for item in walk(trees[file]):
            if item['type'] not in ('ImportDeclaration','ExportNamedDeclaration','ImportExpression','ExportAllDeclaration'):
                continue
            path=literal(item.get('source'))
            if not path or not path.startswith(('.', '/')):
                continue
            start=ROOT if path.startswith('/') else ROOT/Path(file).parent
            joined=(start/path.lstrip('/').split('?')[0]).resolve()
            if joined.is_relative_to(ROOT):
                key=str(joined.relative_to(ROOT))
                todo.extend([key,key+'.js',key+'.jsx',key+'/index.js',key+'/index.jsx'])
    return seen


class Audit:
    def __init__(self,trees):
        self.data=defaultdict(lambda:defaultdict(list))
        self.firebase={}
        self.wrapper={}
        self.menu_targets=set()
        self.callbacks={}
        self.supplied=defaultdict(set)
        self.components=set()
        self.unread=[]
        self.dead=[]
        self.files=modules(trees)
        self.disconnected=sorted(set(trees)-self.files)
        for file in sorted(self.files):
            for n in trees[file]['body']:
                if n['type']=='ImportDeclaration' and str(literal(n['source'])).startswith('firebase/'):
                    for spec in n['specifiers']:
                        self.firebase[name(spec['local'])]=name(spec.get('imported')) or name(spec['local'])
        for file in sorted(self.files):
            self.file=file
            self.visit(trees[file])

    def record(self,category,key,node,info=''):
        self.data[category][key].append(f"{self.file}:{node['start']}"+(' '+info if info else ''))

    def visit(self,n,parent='',edge='',dead=False):
        t=n['type']
        enclosing=self.wrapper
        if t in ("Program","BlockStatement"):
            self.wrapper=enclosing.copy()
        if t in ('FunctionDeclaration','VariableDeclarator'):
            fn=name(n.get('id'))
            init=n.get("init") or {}
            if name(init.get("callee"))=="httpsCallable" and len(init.get("arguments",[]))>1:
                endpoint=literal(init["arguments"][1])
                if endpoint and fn:
                    self.wrapper[fn]=endpoint
            if fn in ("routes","moreLinks") and init.get("type")=="ArrayExpression":
                for row in init['elements']:
                    if row and row['type']=='ArrayExpression' and row['elements']:
                        value=literal(row['elements'][0])
                        if isinstance(value,str):
                            self.menu_targets.add(value)
            if fn and fn[0].isupper():
                body=n if t=='FunctionDeclaration' else n.get('init') or {}
                if name(body.get('callee')) in ('React.memo','memo') and body.get('arguments'):
                    body=body['arguments'][0]
                if body.get('params') and body['params'][0]['type']=='ObjectPattern':
                    args=body['params'][0]['properties']
                    params={name(p.get('key')) for p in args if p['type']=='Property'}
                    events={k for k in params if EVENT.match(k)}
                    if events:
                        refs=set(references(body['body']))
                        self.callbacks[fn]=(events,f"{self.file}:{n['start']}")
                        for prop in sorted(events):
                            if prop not in refs:
                                self.unread.append(f"{fn}.{prop} {self.file}:{n['start']}")
                            else:
                                self.record('callback consumers',fn+'.'+prop,n)
            if HANDLER.match(fn):
                self.record('handler definitions',fn,n)
                self.record('handler bodies',fn+' '+fingerprint(n.get('init') or n),n)
        if t=='Identifier' and HANDLER.match(n['name']):
            if not (edge=='id' or (parent in ('Property','MethodDefinition') and edge=='key')):
                self.record('handler references',n['name'],n)
        if t=='MemberExpression' and re.fullmatch(r'(?i)(?:.*Form(?:State)?|form|formState)',name(n['object'])):
            self.record('form property reads',name(n),n)
        if t in ('CallExpression','NewExpression'):
            fn=name(n['callee'])
            args=n.get("arguments",[])
            arg=literal(args[0]) if args else None
            if fn in self.firebase or fn in self.wrapper or fn in ('batch.commit','batch.set','batch.update','batch.delete'):
                api=self.firebase.get(fn,fn)
                if fn in self.wrapper:
                    api='call:'+self.wrapper[fn]
                self.record('Firebase APIs',api,n)
                self.record('Firebase call expressions',api+' '+fingerprint(n),n)
                # Compare observer targets independently from the implementation of their callbacks.
                binding=[v['type'] if v['type'] in ('ArrowFunctionExpression','FunctionExpression') else v for v in args]
                self.record('Firebase arguments',api+' '+fingerprint(binding),n)
                if api=='httpsCallable' and len(args)>1:
                    self.record('Callable function endpoints',name(args[1]),n)
                if fn in self.wrapper:
                    self.record('Callable payloads',api+' '+fingerprint(args),n)
            elif name(n['callee'].get('callee'))=='httpsCallable':
                target=n['callee']['arguments']
                if len(target)>1:
                    self.record('Callable payloads','call:'+name(target[1])+' '+fingerprint(args),n)
            if fn in ('getPath','getMsgPath','getRoomPath'):
                self.record('data paths',fn+'('+(str(arg) if arg else describe(args[0]) if args else '')+')',n)
            if fn in ('navigate','setCurrentView') and isinstance(arg,str):
                self.record('navigate targets',arg,n)
            if fn=='go' and isinstance(arg,str):
                self.menu_targets.add(arg)
        if (t=='LogicalExpression' and n['operator']=='&&' and
              (element(n["right"]) or n['right']['type'] in ('JSXElement','JSXFragment') or
               (n['right']['type']=='CallExpression' and n['right']['callee']['type'] in
                ('ArrowFunctionExpression','FunctionExpression')))):
            for test in walk(n['left']):
                if test['type']=='BinaryExpression' and test['operator'] in ('==','===') and name(test['left'])=='currentView':
                    view=literal(test['right'])
                    if view:
                        self.record('view render branches',view,test)
        component=element(n)
        if component:
            tag,props=component
            if tag and tag[0].isupper():
                self.components.add(tag)
                self.supplied[tag].update(props)
            for prop,expr in props.items():
                if not EVENT.match(prop):
                    # A named handler passed to a custom component may be bound to onClick there.
                    if tag and tag[0].isupper() and expr['type']=='Identifier' and HANDLER.match(name(expr)):
                        self.record('handler UI bindings',name(expr),expr,tag+'.'+prop)
                    continue
                desc=describe(expr)
                self.record('event prop names',prop,expr,tag)
                self.record('event expressions',prop+' '+fingerprint(expr),expr,tag+' '+desc)
                if tag and tag[0].isupper():
                    self.record('custom callbacks',prop,expr,tag)
                for ident in walk(expr):
                    if ident['type']=='Identifier' and HANDLER.match(ident['name']):
                        self.record('handler UI bindings',ident['name'],ident,prop)
                if dead:
                    self.dead.append(f"{self.file}:{n['start']} {tag} {prop} {desc}")
            if tag in CONTROL:
                typ=tag+':'+(name(props.get('type')) or '-')
                self.record('form element types',typ,n)
                keys=('name','id','value','checked','defaultValue','defaultChecked','required','readOnly','accept','multiple','min','max','maxLength')
                fields={k:props[k] for k in keys if k in props}
                info=', '.join(k+'='+describe(v) for k,v in fields.items())
                self.record('field bindings',typ+' '+fingerprint(fields),n,info)
                contract=fields.copy()
                if ('name' in contract or 'id' in contract) and typ not in ('input:radio','input:checkbox'):
                    # A named field can become controlled while preserving its identity and validation.
                    contract.pop('value',None)
                    contract.pop('defaultValue',None)
                self.record('field contracts',typ+' '+fingerprint(contract),n,info)
                for k in ('id','name'):
                    if k in props:
                        self.record('form names and IDs',k+'='+describe(props[k]),n)
                for prop in ('onChange','onInput','onSubmit'):
                    if prop in props:
                        self.record('field changes',typ+' '+prop+' '+fingerprint(props[prop]),n,describe(props[prop]))
                if tag=='form' and 'onSubmit' in props:
                    submit=props['onSubmit']
                    for target in walk(submit):
                        value=name(target.get('callee')) if target['type']=='CallExpression' else name(target) if target is submit else ''
                        if HANDLER.match(value) or EVENT.match(value):
                            self.record('submit callbacks',value,target)
        for k,c in children(n):
            guarded=(k=='right' and t=='LogicalExpression' and n['operator']=='&&' and always_false(n['left'])) or (
              k=='consequent' and t in ('IfStatement','ConditionalExpression') and always_false(n['test']))
            self.visit(c,t,k,dead or guarded)
        self.wrapper=enclosing

    def stats(self,key):
        return Counter({k:len(v) for k,v in self.data[key].items()})

    def unused(self):
        return {k:self.data['handler definitions'][k][0] for k in
                sorted(self.data['handler definitions'].keys()-self.data['handler references'].keys())}

    def dangling(self):
        return [f'{comp}.{prop} {loc}' for comp,(events,loc) in self.callbacks.items()
                if comp in self.components for prop in sorted(events-self.supplied[comp])]

    def routes_without_entry(self):
        return self.data['view render branches'].keys()-self.data['navigate targets'].keys()-self.menu_targets


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--base',default='f8832823d3f65a8a67522e091312a4a618baf545',help='Original revision, default f883282')
    cli.add_argument('--all',action='store_true',help='List all changed expressions, no truncation')
    cli.add_argument('--text',action='append',default=[],help='Check an exact token or a literal (repeatable)')
    opts=cli.parse_args()
    base=git('rev-parse','--verify',opts.base+'^{commit}').strip()
    original=git('show',base+':script.js')
    files={'script.js':(ROOT/'script.js').read_text()}
    for path in sorted((ROOT/'nexus').rglob('*')):
        if path.suffix in ('.jsx','.js','.mjs') and path.is_file():
            files[str(path.relative_to(ROOT))]=path.read_text()
    before=Audit(load({'script.js':original}))
    after=Audit(load(files))
    print('Baseline:',base,'script.js  =>  worktree:',', '.join(sorted(after.files)))
    if after.disconnected:
        print('Excluded files not statically imported by script.js:',', '.join(after.disconnected))
    print('Baseline orphan handlers:',before.unused())
    print('Current orphan handlers:',after.unused())
    print('Baseline false-guarded controls:',before.dead)
    print('Current false-guarded controls:',after.dead)
    for label,audit in [('Baseline',before),('Current',after)]:
        print(label,'callback components without a direct mount:',sorted(audit.callbacks.keys()-audit.components))
        print(label,'destructured callbacks without a direct caller (check spreads):',audit.dangling())
        print(label,'destructured callbacks unused inside the component:',audit.unread)
    print('Rendered views:',', '.join(sorted(after.data['view render branches'])))
    print('Views without direct literal navigate(...) in baseline:',
          sorted(before.data['view render branches'].keys()-before.data['navigate targets'].keys()))
    print('Views without direct literal navigate(...) now:',
          sorted(after.data['view render branches'].keys()-after.data['navigate targets'].keys()))
    print('Views without a literal or menu target now:',sorted(after.routes_without_entry()))
    print('Fields and call bodies are compared as normalized ASTs, irrespective of whitespace.')
    print(f"{'Check':31} {'baseline':>9} {'current':>9} {'missing':>9} {'extra':>9} {'lost keys':>10}")
    diffs=[]
    critical=[]
    for cat in CATEGORIES:
        a,b=before.stats(cat),after.stats(cat)
        removed=a-b
        gone=a.keys()-b.keys()
        print(f'{cat:31} {sum(a.values()):9} {sum(b.values()):9} {sum(removed.values()):9} {sum((b-a).values()):9} {len(gone):10}')
        if removed:
            diffs.append((cat,removed,gone))
        if (gone and cat in ('handler definitions','handler references','handler UI bindings','view render branches','event prop names','Firebase APIs','Callable function endpoints','data paths','form names and IDs')) or (removed and cat in ('Firebase arguments','Callable payloads','field contracts','submit callbacks')):
            critical.append(cat)
    for cat, removed, gone in diffs:
        print('\n'+cat+' — original sites requiring review (* absent entirely)')
        keys=sorted(removed,key=lambda k:(k not in gone,k))
        for k in (keys if opts.all else keys[:12]):
            where=before.data[cat][k]
            print(' *' if k in gone else '  ',k,'-',removed[k],';',', '.join(where if opts.all else where[:2]))
        if len(keys)>12 and not opts.all:
            print(f'  {len(keys)-12} more; use --all')
    current='\n'.join(files[k] for k in after.files)
    for needle in opts.text:
        counts=(original.count(needle),current.count(needle))
        print('Exact substring:',repr(needle),counts)
        if counts[0] and not counts[1]:
            critical.append('substring '+needle)
    if after.unused().keys()-before.unused().keys():
        critical.append('new orphan handlers')
    if after.routes_without_entry()-before.routes_without_entry():
        critical.append('new views without entry')
    if after.disconnected:
        critical.append('unconnected nexus files')
    print('\nStatic audit only. Counts include duplicate controls and conditional code; verify changed wrappers, role gates and each screen interactively.')
    if critical:
        print('Review required:',', '.join(critical))
        raise SystemExit(1)


if __name__=='__main__':
    main()
