import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const script=fs.readFileSync(new URL('../site/translator/index.html',import.meta.url),'utf8').match(/<script id=\"translatorStartupRecovery\">([\s\S]*?)<\/script>/)?.[1];assert(script);
function fixture({draft='',storage=new Map(),state={other:'preserve me'},blockStorage=false,blockHistory=false,path='/translator/'}={}){
 const nodes={sourceInput:{value:draft},retryEngine:{hidden:true,onclick:null},serviceStatus:{textContent:'Checking engine'}};
 let listener,reloads=0;
 const history={state,replaceState(value){if(blockHistory)throw Error('Denied');this.state=value;}};
 const context=vm.createContext({document:{getElementById:id=>nodes[id]},window:{addEventListener(type,fn,capture){assert.equal(type,'error');assert(capture);listener=fn;}},location:{pathname:path,reload(){reloads++;}},history,
  sessionStorage:{getItem(key){if(blockStorage)throw Error('Denied');return storage.get(key)??null;},setItem(key,value){if(blockStorage)throw Error('Denied');storage.set(key,value);},removeItem(key){if(blockStorage)throw Error('Denied');storage.delete(key);}}});
 vm.runInContext(script,context);
 return {nodes,history,storage,fail(id='translatorModule'){listener({target:{id}});},retry(){nodes.retryEngine.onclick();},reloads:()=>reloads};
}
const text='Nora is angry. Keep <this> & "that" unchanged. [2]';
const first=fixture({draft:text});first.fail('unrelatedImage');assert(first.nodes.retryEngine.hidden);
first.fail();assert(!first.nodes.retryEngine.hidden);assert.equal(first.nodes.sourceInput.value,text);first.retry();assert.equal(first.reloads(),1);
const restored=fixture({storage:first.storage});assert.equal(restored.nodes.sourceInput.value,text);assert.equal(first.storage.size,0);
assert.equal(fixture({storage:first.storage}).nodes.sourceInput.value,'','Restore only once.');
const historyOnly=fixture({draft:text,blockStorage:true});historyOnly.fail();historyOnly.retry();assert.equal(historyOnly.reloads(),1);assert.equal(historyOnly.history.state.other,'preserve me');
const recovered=fixture({blockStorage:true,state:historyOnly.history.state});assert.equal(recovered.nodes.sourceInput.value,text);assert.equal(recovered.history.state.other,'preserve me');assert(!('eraZeroStartupDraft'in recovered.history.state));
const different=fixture({blockStorage:true,state:historyOnly.history.state,path:'/another/'});assert.equal(different.nodes.sourceInput.value,'');
const blocked=fixture({draft:text,blockStorage:true,blockHistory:true});blocked.fail();blocked.retry();assert.equal(blocked.reloads(),0);assert.equal(blocked.nodes.sourceInput.value,text);assert.match(blocked.nodes.serviceStatus.textContent,/Copy your sentence/);
const empty=fixture({blockStorage:true,blockHistory:true});empty.fail();empty.retry();assert.equal(empty.reloads(),1);
const current=fixture({draft:'A newer draft',storage:new Map([['era-zero-startup-draft:/translator/',text]])});assert.equal(current.nodes.sourceInput.value,'A newer draft');
const html=fs.readFileSync(new URL('../site/translator/index.html',import.meta.url),'utf8');assert(html.includes(script.trim()));assert(html.indexOf(script.trim())<html.indexOf('id="translatorModule"'));assert.match(html,/id="translatorModule" type="module"/);
console.log('PASS module-failure recovery, exact one-time draft restoration, history fallback, unrelated state preservation, path isolation, and no reload when draft retention fails.');
