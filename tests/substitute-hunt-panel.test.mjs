import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentModuleBuild = await build({entryPoints:['src/ui/SubstituteHuntPanel.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{
  name:'hunt-session-hooks',setup(currentBuildContext){
    currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportPath=>({path:currentImportPath.path,namespace:'hunt-session-test'}));
    currentBuildContext.onLoad({filter:/.*/,namespace:'hunt-session-test'},currentImportPath=>({loader:'js',contents:currentImportPath.path==='preact/hooks' ? `
      export const useState=(value)=>globalThis.huntSessionHarness.useState(value);
      export const useId=()=>"test-dialog";
      export const useRef=(value)=>globalThis.huntSessionHarness.useRef(value);
      export const useEffect=(callback)=>globalThis.huntSessionHarness.useEffect(callback);
    ` : `export const useTranslation=()=>({t:key=>key,locale:'ko'});`}));
  }
}]});
const {SubstituteHuntPanel} = await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);

function installHuntHooks(t){
 const previous=globalThis.huntSessionHarness;
 t.after(()=>{globalThis.huntSessionHarness=previous;});
 const slots=[],effects=[];
 let cursor;
 globalThis.huntSessionHarness={
  useState(value){
   const index=cursor++;
   if(!(index in slots)) slots[index]=value;
   return [slots[index],next=>{slots[index]=next;}];
  },
  useRef(value){return slots[cursor++]??={current:value};},
  useEffect(callback){effects.push(callback);},
 };
 return {
  begin(){cursor=0;effects.length=0;},
  effects,
  unmount(){slots.length=0;},
 };
}

for(const minimumPolicyEnabled of [false,true])test('구판 무료 대상 차단과 유료 영수증 반영 · 최소 비용 정책 '+minimumPolicyEnabled,async t=>{
 const hooks=installHuntHooks(t);
 const posts=[];
 const quote={policyVersion:minimumPolicyEnabled?2:1,encounterId:'paid',encounterCatalogVersion:1,speciesId:'sample',monsterReferenceVersion:2,csp:minimumPolicyEnabled?0:2,enemyCount:2,fpCost:minimumPolicyEnabled?1:4};
 const entry={...quote,skillVariantId:null,nameTranslations:{ko:'검사',en:'Sample'},eligible:true,available:true,unavailableReason:null};
 const client={
  tokens:{user_id:'owner'},state:{generation:1,me:{id:'player',version:1,fp:10}},
  async request(path,body){
   if(path.endsWith('/catalog?policyVersion=2'))return {playerVersion:this.state.me.version,fp:this.state.me.fp,
    encounters:[{...entry,encounterId:'zero',policyVersion:1,csp:0,fpCost:0},entry]};
   if(!body)return {generation:1,me:{id:'player',version:2,fp:10-quote.fpCost}};
   posts.push(body.encounterId);
   return {ok:true,kind:'substitute_hunt',requestId:body.requestId,substituteHunt:{...quote,dropCatalogVersion:1,
    dissectionPolicyVersion:1,materials:[],fpConsumed:quote.fpCost,fpRemaining:10-quote.fpCost,playerVersion:2}};
  },
  accept(state){this.state=state;},
 };
 function render(){
  hooks.begin();
  return SubstituteHuntPanel({gameSessionClient:client,actionsAreDisabled:false});
 }
 function buttons(tree){
  if(!tree?.props)return [];
  if(tree.props['data-hunt-encounter'])return [tree.props];
  return [tree.props.children].flat(Infinity).flatMap(buttons);
 }
 render();
 hooks.effects.forEach(effect=>effect());
 await new Promise(resolve=>setImmediate(resolve));
 const tree=render();
 assert.match(JSON.stringify(tree),/hunts\.costPending/);
 const [zero,paid]=buttons(tree);
 assert.equal(zero.disabled,true);
 zero.onClick();
 assert.equal(paid.disabled,false);
 paid.onClick();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(posts,['paid']);
 assert.equal(client.state.me.fp,10-quote.fpCost);
 assert.match(JSON.stringify(render()),/hunts\.completed/);
});

const huntControls={next:'hunts.next',refresh:'hunts.refreshTargets',retry:'hunts.retry'};
const huntFailures={lost:'lost',state:'state',catalog:'catalog'};
const catalogPath='/v1/game/substitute-hunts/catalog?policyVersion=2';
const encounterAttribute='data-hunt-encounter';

function huntButtons(node){
 if(!node?.props)return [];
 if(node.type==='button')return [node.props];
 return [node.props.children].flat(Infinity).flatMap(huntButtons);
}

// 사냥은 서버에서 한 번 정산한다. 응답만 잃어버린 경우 같은 요청의 영수증을 돌려준다.
function createHuntSession(){
 const entries=Array.from({length:34},(_,index)=>{
  const cost=index===0?0:2;
  return {policyVersion:1,encounterId:'target-'+index,encounterCatalogVersion:1,
   speciesId:'sample',monsterReferenceVersion:2,csp:cost,enemyCount:1,fpCost:cost,
   skillVariantId:null,nameTranslations:{ko:'표적 '+index,en:'Target '+index},
   eligible:true,available:true,unavailableReason:null};
 });
 const posts=[],receipts=new Map();
 let version=1,fp=100;
 const state=()=>({generation:1,me:{id:'player',version,fp}});
 return {
  entries,posts,receipts,limit:entries.length,failure:null,
  tokens:{user_id:'owner'},state:state(),
  async request(path,body){
   if(path===catalogPath){
    if(this.failure===huntFailures.catalog)throw Error('목록 조회 실패');
    return {playerVersion:version,fp,encounters:entries.slice(0,this.limit)};
   }
   if(!body){
    if(this.failure===huntFailures.state)throw Error('상태 조회 실패');
    return state();
   }
   posts.push({...body});
   if(!receipts.has(body.requestId)){
    assert.equal(body.expectedVersion,version);
    const entry=entries.find(item=>item.encounterId===body.encounterId);
    assert.ok(entry.fpCost>0);
    fp-=entry.fpCost;
    version++;
    const materials=receipts.size?[]:[{materialId:'sample-drop',quantity:1}];
    receipts.set(body.requestId,{ok:true,kind:'substitute_hunt',requestId:body.requestId,
     substituteHunt:{...entry,dropCatalogVersion:1,dissectionPolicyVersion:1,materials,
      fpConsumed:entry.fpCost,fpRemaining:fp,playerVersion:version}});
   }
   if(this.failure===huntFailures.lost)throw Error('사냥 응답 유실');
   return receipts.get(body.requestId);
  },
  accept(snapshot){this.state=snapshot;},
 };
}

for(const page of [2,3,4])test(`대체 사냥 ${page}페이지에서 재조회·재시도 뒤에도 누른 행만 실행한다`,async t=>{
 const hooks=installHuntHooks(t);
 const client=createHuntSession();
 const {entries,posts}=client;
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 function render(active=true){
  hooks.begin();
  return SubstituteHuntPanel({gameSessionClient:client,actionsAreDisabled:false,isHuntPanelActive:active});
 }
 const rows=()=>huntButtons(render()).filter(button=>button[encounterAttribute]);
 async function changeTab(active){
  render(active);
  hooks.effects.at(-1)();
  await settle();
 }
 async function click(control){
  const button=control?huntButtons(render()).find(item=>item.children===control):rows()[1];
  assert.ok(button&&!button.disabled);
  button.onClick();
  if(!control||control===huntControls.retry)button.onClick();
  await settle();
 }
 render();
 const cleanup=hooks.effects[0]();
 await changeTab(true);
 assert.equal(rows()[0].disabled,true);
 rows()[0].onClick();
 await settle();
 assert.equal(posts.length,0);
 for(let i=1;i<page;i++)await click(huntControls.next);
 const selected=rows()[1][encounterAttribute];
 await click();
 assert.equal(posts.length,1);
 assert.equal(rows()[1]?.[encounterAttribute],selected);
 assert.match(JSON.stringify(render()),/sample-drop/);
 await click();
 assert.match(JSON.stringify(render()),/hunts\.emptyDrop/);
 await changeTab(false);
 await changeTab(true);
 assert.equal(rows()[1][encounterAttribute],selected);

 for(const failure of [huntFailures.lost,huntFailures.state,huntFailures.catalog]){
  client.failure=failure;
  await click();
  assert.equal(rows().length,0);
  client.failure=null;
  await click(failure===huntFailures.catalog?huntControls.refresh:huntControls.retry);
  assert.equal(rows()[1][encounterAttribute],selected);
 }
 assert.deepEqual(posts[2],posts[3]);
 assert.equal(posts.length,6);
 assert.ok(posts.every(post=>post.encounterId===selected));
 assert.equal(client.receipts.size,5);
 assert.equal(client.state.me.fp,90);

 const index=entries.findIndex(entry=>entry.encounterId===selected);
 const other=entries[index+1].encounterId;
 [entries[index],entries[index+1]]=[entries[index+1],entries[index]];
 await click(huntControls.refresh);
 assert.equal(posts.length,6);
 assert.equal(rows()[1][encounterAttribute],other);
 await click();
 assert.equal(posts.length,7);
 assert.equal(posts.at(-1).encounterId,other);

 client.limit=14;
 await click(huntControls.refresh);
 assert.equal(rows()[0][encounterAttribute],entries[10].encounterId);
 client.limit=entries.length;
 await click(huntControls.refresh);
 assert.equal(rows()[0][encounterAttribute],entries[10].encounterId);
 cleanup();
 hooks.unmount();
 await changeTab(true);
 assert.equal(rows()[0][encounterAttribute],entries[0].encounterId);
 assert.equal(posts.length,7);
});

test('사냥 정산 후 목록 응답이 늦어도 같은 행이 잠긴 채 남고 두 번 결제되지 않는다', async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const currentHuntHooks=installHuntHooks(t);
 const currentHuntClient=createHuntSession();
 const originalHuntRequest=currentHuntClient.request.bind(currentHuntClient);
 let resumeCatalogRead;
 currentHuntClient.request=async (requestPath,requestBody)=>{
  if(requestPath===catalogPath && currentHuntClient.posts.length)
   await new Promise(resolve=>{resumeCatalogRead=resolve;});
  return originalHuntRequest(requestPath,requestBody);
 };
 let latestHuntPanel;
 function renderedHuntRows(){
  currentHuntHooks.begin();
  const panel=SubstituteHuntPanel({gameSessionClient:currentHuntClient,actionsAreDisabled:false});
  latestHuntPanel=panel;
  return huntButtons(panel).filter(button=>button[encounterAttribute]);
 }
 renderedHuntRows();
 for(const mountedEffect of currentHuntHooks.effects) mountedEffect();
 await new Promise(resolve=>setImmediate(resolve));
 const originalTargetRows=renderedHuntRows();
 originalTargetRows[1].onClick();
 await new Promise(resolve=>setImmediate(resolve));
 const lockedTargetRows=renderedHuntRows();
 const stopDelayedProgress=currentHuntHooks.effects.at(-2)();
 assert.doesNotMatch(JSON.stringify(latestHuntPanel),/hunts\.processing/);
 t.mock.timers.tick(300);
 renderedHuntRows();
 assert.match(JSON.stringify(latestHuntPanel),/hunts\.processing/);
 stopDelayedProgress();
 assert.deepEqual(lockedTargetRows.map(row=>row[encounterAttribute]),originalTargetRows.map(row=>row[encounterAttribute]));
 assert.ok(lockedTargetRows.every(row=>row.disabled));
 originalTargetRows[1].onClick();
 assert.equal(currentHuntClient.posts.length,1);
 resumeCatalogRead();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(renderedHuntRows()[1].disabled,false);
 assert.equal(currentHuntClient.state.me.fp,98);
});

for(const [cost, balance] of [[10,100],[1,1],[9,100]])test('실행 전 비용 확인 '+cost+'/'+balance,async t=>{
 const hooks=installHuntHooks(t);
 const client=createHuntSession();
 const request=client.request.bind(client);
 client.state.me.fp=balance;
 client.limit=2;
 client.request=async(path,body)=>{
  const result=await request(path,body);
  if(path===catalogPath){
   result.fp=balance;
   Object.assign(result.encounters[1],{csp:cost,fpCost:cost});
  }
  return result;
 };
 function render(){
  hooks.begin();
  return SubstituteHuntPanel({gameSessionClient:client,actionsAreDisabled:false});
 }
 render();
 hooks.effects.at(-1)();
 await new Promise(resolve=>setImmediate(resolve));
 const tree=render();
 const needsDialog=cost===10||balance===cost;
 assert.equal(JSON.stringify(tree).includes('hunts.confirmSpend'),needsDialog);
 assert.equal(huntButtons(tree).some(button=>button[encounterAttribute]==='target-1'),!needsDialog);
 assert.equal(client.posts.length,0);
});

test('고비용 확인창을 닫으면 요청 없이 돌아가고 확정 연속 입력은 한 번만 처리한다',async t=>{
 const hooks=installHuntHooks(t);
 const client=createHuntSession();
 Object.assign(client.entries[1],{csp:10,fpCost:10});
 function render(){
  hooks.begin();
  return SubstituteHuntPanel({gameSessionClient:client,actionsAreDisabled:false});
 }
 render();
 hooks.effects.at(-1)();
 await new Promise(resolve=>setImmediate(resolve));
 function findConfirmation(node){
  if(!node?.props)return;
  if(node.props.description==='hunts.confirmSpend')return node;
  return [node.props.children].flat(Infinity).map(findConfirmation).find(Boolean);
 }
 const confirmation=findConfirmation(render());
 const [trigger,dialog]=confirmation.type(confirmation.props).props.children;
 trigger.ref.current={matches:()=>false};
 dialog.ref.current={open:false,showModal(){this.open=true;},close(){this.open=false;}};
 const [cancel,confirm]=dialog.props.children.at(-1).props.children;
 trigger.props.onClick();
 cancel.props.onClick();
 assert.equal(client.posts.length,0);
 trigger.props.onClick();
 confirm.props.onClick();
 confirm.props.onClick();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(client.posts.length,1);
 assert.equal(client.state.me.fp,90);
});
