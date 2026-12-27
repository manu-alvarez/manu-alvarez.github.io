import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const model='deepseek/deepseek-v4.1-flash-1214';
const base='https://personal-ai-gateway.manuelalvarezdianez.workers.dev/v1';
const key='msb.personal.ai.session.v1';
const token='synthetic-session-no-real-credential';
const read=(name)=>fs.readFile(new URL('../release-v3/'+name,import.meta.url),'utf8');
const ok=(data,status=200)=>({ok:status>=200&&status<300,status,json:async()=>data});
const catalog=()=>ok({data:[{id:model}]});
const completion=(text='Texto sintético orientativo')=>ok({choices:[{finish_reason:'stop',message:{content:text}}]});
class Element{
 constructor(){this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.dataset={};this.handlers={};}
 addEventListener(name,fn){this.handlers[name]=fn;}
}
async function harness({session=token,origin='https://manuelalvarez.dev',onFetch}={}){
 const ids=['text-form','prompt','count','operation','submit','status','answer','result','personal-fields','text-provider','provider-notice','answer-source'];
 const el=Object.fromEntries(ids.map(id=>[id,new Element()]));
 el.operation.value='concept';el.prompt.value='Qué es una prueba';el['text-provider'].value='standard';
 const calls=[],publicCalls=[],storage=new Map(session?[[key,session]]:[]);
 const events={};
 const ctx=vm.createContext({document:{querySelector:s=>el[s.slice(1)]},window:{addEventListener:(name,fn)=>{events[name]=fn;}}, location:{origin},localStorage:{getItem:k=>storage.get(k)||null},AbortSignal,fetch:async(url,options)=>{calls.push({url,options});if(!onFetch)throw Error('Network forbidden');return onFetch(url,options);}});
 const personal=new vm.SourceTextModule(await read('personal-text.mjs'),{context:ctx});
 const pub=new vm.SyntheticModule(['gateway'],function(){this.setExport('gateway',async(action,body)=>{publicCalls.push({action,body});return {text:'Respuesta estándar sintética'};});},{context:ctx});
 const entry=new vm.SourceTextModule(await read('text-only.mjs'),{context:ctx});
 await entry.link(spec=>spec.includes('personal-text.mjs')?personal:pub);
 await entry.evaluate();
 return {el,calls,publicCalls,storage,events,choose:()=>{el['text-provider'].value='personal';el['text-provider'].handlers.change();},submit:()=>el['text-form'].handlers.submit({preventDefault(){}})};
}
test('Public users and paired users choosing standard still use the original prompt/gateway',async()=>{
 for(const session of [null,token]){
  const h=await harness({session});
  assert.equal(h.el['personal-fields'].hidden,!session);
  await h.submit();
  assert.equal(h.calls.length,0);
  assert.equal(h.publicCalls.length,1);
  assert.equal(h.publicCalls[0].action,'generate');
  assert.match(h.publicCalls[0].body.prompt,/SIN WEB/);
  assert.match(h.publicCalls[0].body.prompt,/Solicitud del usuario:\nQué es una prueba/);
  assert.equal(h.el.result.textContent,'Respuesta estándar sintética');
  assert.equal(h.el['answer-source'].textContent,'Sin fuentes web · contenido orientativo, no verificado');
 }
});
test('Explicit personal selection checks catalog, sends text only to fixed authenticated endpoint with original constraints',async()=>{
 const h=await harness({onFetch:url=>url.endsWith('/models')?catalog():completion()});
 h.choose();await h.submit();
 assert.equal(h.publicCalls.length,0);
 assert.deepEqual(h.calls.map(x=>x.url),[base+'/models',base+'/chat/completions']);
 assert.ok(h.calls.every(x=>x.options.headers.Authorization==='Bearer '+token&&x.options.redirect==='error'&&x.options.credentials==='omit'));
 const body=JSON.parse(h.calls[1].options.body);
 assert.equal(body.model,model);assert.equal(body.stream,false);
 assert.equal(body.messages[0].role,'system');assert.match(body.messages[0].content,/SIN WEB/);assert.match(body.messages[0].content,/no inventes enlaces, citas, precios/);
 assert.equal(body.messages[1].content,'Qué es una prueba');
 assert.equal(h.el.result.textContent,'Texto sintético orientativo');
 assert.match(h.el['answer-source'].textContent,/DeepSeek 1214.*sin fuentes web/);
});
test('No token, alternate origin, expired session or missing catalog never sends prompt and never falls back',async()=>{
 const cases=[{session:null},{origin:'https://manu-alvarez.github.io'},{onFetch:()=>ok({},401)},{onFetch:()=>ok({data:[]})}];
 for(const c of cases){const h=await harness(c);h.choose();await h.submit();assert.equal(h.publicCalls.length,0);assert.ok(h.calls.length<=1);assert.equal(h.el.status.dataset.error,'true');assert.equal(h.el.answer.hidden,true);}
});
test('Session removed after selection leaves choice explicit and blocks public fallback',async()=>{
 const h=await harness();h.choose();h.storage.delete(key);h.events.storage({key});
 assert.equal(h.el['text-provider'].value,'personal');assert.equal(h.el['personal-fields'].hidden,false);
 await h.submit();assert.equal(h.calls.length,0);assert.equal(h.publicCalls.length,0);assert.equal(h.el.status.dataset.error,'true');
});
test('Quota and malformed response errors stop without public fallback',async()=>{
 for(const resp of [ok({},429),ok({choices:[]}),ok({choices:[{finish_reason:'length',message:{content:'parcial'}}]})]){
  const h=await harness({onFetch:url=>url.endsWith('/models')?catalog():resp});
  h.choose();await h.submit();assert.equal(h.calls.length,2);assert.equal(h.publicCalls.length,0);assert.equal(h.el.status.dataset.error,'true');assert.equal(h.el.result.textContent,'');assert.equal(h.el.answer.hidden,true);
 }
});
