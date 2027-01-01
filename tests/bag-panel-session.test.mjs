import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentModuleBuild = await build({entryPoints:['src/ui/BagPanel.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{
  name:'bag-session-hooks',setup(currentBuildContext){
    currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportPath=>({path:currentImportPath.path,namespace:'bag-session-test'}));
    currentBuildContext.onLoad({filter:/.*/,namespace:'bag-session-test'},currentImportPath=>({loader:'js',contents:currentImportPath.path==='preact/hooks' ? `
      export const useId=()=>'bag-test';
      export const useState=(value)=>globalThis.bagSessionHarness.useState(value);
      export const useRef=(value)=>globalThis.bagSessionHarness.useRef(value);
      export const useEffect=(callback)=>globalThis.bagSessionHarness.useEffect(callback);
    ` : `export const useTranslation=()=>({t:(key,values)=>['app.stackWeight','app.bagSupplyTotal','app.bagMatchedTotal'].includes(key)?key+JSON.stringify(values):key,locale:'ko'});`}));
  }
}]});
const {BagPanel} = await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);

async function inspectDelayedBagResponse(changeCurrentSession, rejectedRequestValue, invokePreviousRefresh = false, currentPlayerPatch = {}, currentInspectDisabled = false) {
  const savedHookValues=[];const queuedEffectCalls=[];const effectCleanupCalls=[];
  let currentConsumableCalls=0;let currentRequestCount=0;let currentHookIndex=0;let currentStateWrites=0;let completeCurrentRequest;let rejectCurrentRequest;
  const previousTestHarness=globalThis.bagSessionHarness;
  globalThis.bagSessionHarness={
    useState(initialHookValue){const currentHookSlot=currentHookIndex++;if(currentHookSlot===1 && invokePreviousRefresh==='consume') initialHookValue={items:[],nextCursor:null,bag:{items:[{id:'healing',kind:'consumable',nameTranslations:{ko:'회복약',en:'Potion'},quantity:1,weightG:1,valueP:null,useAction:{type:'RESTORE_HP',restorationHp:1,consumedOnSuccess:1}}],knownWeightG:1,capacityG:1000,unknownWeightQuantity:0}};savedHookValues[currentHookSlot]=initialHookValue;return [initialHookValue,updatedHookValue=>{currentStateWrites++;savedHookValues[currentHookSlot]=updatedHookValue;}];},
    useRef(initialHookValue){const currentHookSlot=currentHookIndex++;return savedHookValues[currentHookSlot]={current:initialHookValue};},
    useEffect(currentEffectCallback){queuedEffectCalls.push(currentEffectCallback);}
  };
  const currentPlayerState={id:'player-one',version:1,mode:'FIELD',hp:1,maxHp:10,fp:1,...currentPlayerPatch};
  const currentSessionClient={tokens:{user_id:'owner-one'},state:{generation:1,me:currentPlayerState},
    request:()=>{currentRequestCount++;return new Promise((resolveCurrentRequest,rejectPendingRequest)=>{completeCurrentRequest=resolveCurrentRequest;rejectCurrentRequest=rejectPendingRequest;});}};
  try {
    const currentPanelTree=BagPanel({me:currentPlayerState,gameSessionClient:currentSessionClient,actionsAreDisabled:false,submitConsumableUse:()=>{currentConsumableCalls++;}});
    for(const currentEffectCallback of queuedEffectCalls) effectCleanupCalls.push(currentEffectCallback());
    const previousStateWrites=currentStateWrites;
    changeCurrentSession(currentSessionClient,effectCleanupCalls);
    if(invokePreviousRefresh) {
      if(invokePreviousRefresh==='consume') {
        function findConsumableButton(currentNodeValue) {
          if(!currentNodeValue || typeof currentNodeValue!=='object') return null;
          if(currentNodeValue.type==='button' && currentNodeValue.props.children==='app.useHealingItem') return currentNodeValue;
          for(const currentChildNode of [currentNodeValue.props?.children].flat(Infinity)) {
            const currentMatchedNode=findConsumableButton(currentChildNode);
            if(currentMatchedNode) return currentMatchedNode;
          }
          return null;
        }
        if(currentInspectDisabled)return findConsumableButton(currentPanelTree).props.disabled;
        findConsumableButton(currentPanelTree).props.onClick();
        return currentConsumableCalls;
      }
      const previousRequestCount=currentRequestCount;
      currentPanelTree.props.children[0].props.children.find(child=>child?.type==='button').props.onClick();
      return currentRequestCount-previousRequestCount;
    }
    if(rejectedRequestValue) rejectCurrentRequest(new Error('이전 세션 오류'));
    else completeCurrentRequest({serverTime:100,playerVersion:1,items:[],slots:{},knownEquipmentWeightG:0,nextCursor:null,
      bag:{items:[],capacityG:1000,knownWeightG:0,unknownWeightQuantity:0}});
    await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
    return currentStateWrites-previousStateWrites;
  } finally {
    for(const currentEffectCleanup of effectCleanupCalls) currentEffectCleanup?.();
    globalThis.bagSessionHarness=previousTestHarness;
  }
}

test('가방의 늦은 성공과 오류는 계정·세대·플레이어 전환 및 화면 종료 후 반영하지 않는다',async()=>{
  const changeSessionCases=[
    currentSessionClient=>{currentSessionClient.tokens={user_id:'owner-two'};},
    currentSessionClient=>{currentSessionClient.state.generation++;},
    currentSessionClient=>{currentSessionClient.state.me={id:'player-two',version:1};},
    currentSessionClient=>{currentSessionClient.tokens=null;currentSessionClient.state=null;},
    (currentSessionClient,currentCleanupCallbacks)=>{for(const currentCleanupCallback of currentCleanupCallbacks)currentCleanupCallback?.();},
  ];
  for(const changeCurrentSession of changeSessionCases)
    for(const rejectedRequestValue of [false,true])
      assert.equal(await inspectDelayedBagResponse(changeCurrentSession,rejectedRequestValue),0);
});

test('동일 세션의 성공과 오류는 정상적으로 화면 상태를 갱신한다',async()=>{
  for(const rejectedRequestValue of [false,true])
    assert.ok(await inspectDelayedBagResponse(()=>{},rejectedRequestValue)>0);
});


test('이전 가방 화면의 새로고침은 세션 변경과 종료 후 송신하지 않는다',async()=>{
  for(const changeCurrentSession of [
    currentSessionClient=>{currentSessionClient.tokens={user_id:'owner-two'};},
    currentSessionClient=>{currentSessionClient.state.generation++;},
    currentSessionClient=>{currentSessionClient.state.me={id:'player-two',version:1};},
    (currentSessionClient,currentCleanupCallbacks)=>{for(const currentCleanupCallback of currentCleanupCallbacks)currentCleanupCallback?.();},
  ]) assert.equal(await inspectDelayedBagResponse(changeCurrentSession,false,true),0);
});


test('소모품 사용은 화면을 연 세션에서만 실행한다',async()=>{
  assert.equal(await inspectDelayedBagResponse(()=>{},false,'consume'),1);
  assert.equal(await inspectDelayedBagResponse(currentSessionClient=>{currentSessionClient.state.generation++;},false,'consume'),0);
  assert.equal(await inspectDelayedBagResponse(currentSessionClient=>{currentSessionClient.tokens={user_id:'other'};},false,'consume'),0);
});


test('올림 표시 10/10에서도 실제 완충 전에는 가방 회복약을 사용할 수 있다',async()=>{
 assert.equal(await inspectDelayedBagResponse(()=>{},false,'consume',{hp:10,maxHp:10,healthFull:false},true),false);
 assert.equal(await inspectDelayedBagResponse(()=>{},false,'consume',{hp:10,maxHp:10,healthFull:true},true),true);
});

test('동일 배치 속성만 합산하고 한 번에 소비할 수 있는 실재 배치를 선택한다',async()=>{
  const {outputFiles}=await build({entryPoints:['src/client/bagStacks.ts'],bundle:true,write:false,format:'esm'});
  const {groupBagSupplies}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const ration={definitionId:'gel-ration',kind:'consumable',weightG:150,itemLevel:1,performanceVersion:1,
    useAction:{type:'RESTORE_HP',restorationHp:3,consumedOnSuccess:2}};
  const entries=[{...ration,id:'production-batch:a',quantity:1},{...ration,id:'production-batch:b',quantity:3},
    {...ration,id:'production-batch:c',quantity:1,itemLevel:2},{...ration,id:'production-batch:d',quantity:1,performanceVersion:2}];
  const stacks=groupBagSupplies(entries);
  assert.deepEqual(stacks.map(stack=>[stack.quantity,stack.usableItemId]),[[4,'production-batch:b'],[1,undefined],[1,undefined]]);
  assert.equal(entries[0].quantity,1);
});

function inspectBag(page, inspect, me = {}, openQuestJournal, initialMaterialView, consumableTestProps = {}) {
  const previousHarness = globalThis.bagSessionHarness;
  const state = new Map();
  let index;
  globalThis.bagSessionHarness = {
    useState(initial) {
      const slot = index++;
      if (!state.has(slot)) state.set(slot, slot === 1 ? page : initial);
      return [state.get(slot), value => state.set(slot, value)];
    },
    useRef: current => ({current}),
    useEffect() {},
  };
  function render() {
    index = 0;
    const nodes = [];
    function visit(node) {
      if (!node?.props) return;
      nodes.push(node);
      for (const child of [node.props.children].flat(Infinity)) visit(child);
    }
    visit(BagPanel({me:{id:'player',skills:{},...me}, gameSessionClient:{}, initialMaterialView, openQuestJournal, openEquipmentLoadout() {}, ...consumableTestProps}));
    return nodes;
  }
  try { inspect(render); }
  finally { globalThis.bagSessionHarness = previousHarness; }
}

test('장비 이력은 같은 탭에서 유지하고 다른 분류를 거치면 다시 열지 않는다',()=>{
  const sword = {instanceId:'sword',definitionId:'training-longsword',slot:'main_hand',nameTranslations:{ko:'연습용 롱소드'},
    currentDurability:0,maxDurability:30,weightG:900,statBonus:{attackFlat:1,defenseFlat:0}};
  inspectBag({items:[sword],slots:{},bag:{items:[],knownWeightG:900,capacityG:30000}},render=>{
    const tab = key => render().find(node=>node.key===key).props.onClick();
    const history = () => render().find(node=>node.props.equipmentInstanceIdentifier==='sword');
    render().find(node=>node.props.children==='equipment.history').props.onClick();
    tab('equipment');
    assert.ok(history());
    tab('materials');
    assert.equal(history(),undefined);
    tab('equipment');
    assert.equal(history(),undefined);
  });
});

test('장비만 있는 900g 가방은 장비와 장착 관리를 먼저 보여준다',()=>{
  const sword = {instanceId:'sword',definitionId:'training-longsword',slot:'main_hand',nameTranslations:{ko:'연습용 롱소드'},
    currentDurability:12,maxDurability:24,weightG:900,statBonus:{attackFlat:1,defenseFlat:0}};
  inspectBag({items:[sword],slots:{},bag:{items:[],knownWeightG:900,capacityG:30000}},render=>{
    const nodes=render();
    assert.equal(nodes.find(node=>node.props['aria-pressed'])?.key,'equipment');
    assert.ok(nodes.some(node=>node.props.children==='equipment.manageLoadout'));
    assert.ok(nodes.some(node=>node.type==='progress' && node.props.value===900 && node.props.max===30000));
    assert.ok(!nodes.some(node=>node.props.children==='app.bagCategoryEmpty'));
  });
});

test('재료 설명 검색은 묶음 전체에 적용하고 분류를 전환하면 초기화한다',()=>{
  const items=Array.from({length:12},(_,i)=>({id:String(i),kind:'material',quantity:1,weightG:5,
    description:i===11?'바느질용':'목재',nameTranslations:{ko:'재료'+i}}));
  inspectBag({items:[],bag:{items,knownWeightG:60,capacityG:30000}},render=>{
    const search=()=>render().find(node=>node.type==='input');
    assert.ok(render().some(node=>node.props.children==='app.bagSupplyTotal{"stacks":12,"quantity":"12"} · 60g'));
    search().props.onInput({currentTarget:{value:'바느질'}});
    assert.ok(render().some(node=>node.props.children==='app.bagMatchedTotal{"stacks":1,"quantity":"1"} · 5g'));
    assert.equal(render().filter(node=>node.type==='li').length,1);
    search().props.onInput({currentTarget:{value:'없는물건'}});
    assert.ok(render().some(node=>node.props.children==='app.bagNoMatch'));
    const clearSearch=()=>render().find(node=>node.props['aria-label']==='app.bagClearSearch');
    clearSearch().props.onClick();
    assert.equal(search().props.value,'');
    assert.equal(clearSearch(),undefined);
    assert.ok(render().some(node=>node.props.children==='app.bagSupplyTotal{"stacks":12,"quantity":"12"} · 60g'));
    search().props.onInput({currentTarget:{value:'바느질'}});
    render().find(node=>node.key==='equipment').props.onClick();
    assert.equal(search(),undefined);
    render().find(node=>node.key==='materials').props.onClick();
    assert.equal(search().props.value,'');
  });
});

test('무게가 같은 재료는 합산 수량으로 총 무게를 표시하고 단일품과 미정 품목은 제외한다',()=>{
  const material={kind:'material',quantity:1,weightG:500,nameTranslations:{ko:'재료'},description:'재료'};
  const items=[{...material,id:'a',definitionId:'same'},{...material,id:'b',definitionId:'same'},
    {...material,id:'single'},{...material,id:'unknown',weightG:null,quantity:2}];
  inspectBag({items:[],bag:{items,knownWeightG:1500,capacityG:30000}},render=>{
    assert.ok(render().some(node=>node.props.children==='app.bagSupplyTotal{"stacks":3,"quantity":"5"}'));
    const weights=render().map(node=>node.props.children).filter(text=>typeof text==='string'&&/^app[.](stack|item)Weight/.test(text));
    assert.deepEqual(weights.sort(),['app.itemWeight','app.stackWeight{"weight":"500","total":"1,000"}']);
  });
});

test('재료가 여러 묶음이면 수량을 반영해 분류 전체 무게를 표시한다',()=>{
  const material={kind:'material',nameTranslations:{ko:'재료'},description:'재료'};
  const items=[{...material,id:'a',quantity:11,weightG:100},{...material,id:'b',quantity:2,weightG:50}];
  inspectBag({items:[],bag:{items,knownWeightG:2220,capacityG:30000}},render=>{
    assert.ok(render().some(node=>node.props.children==='app.bagSupplyTotal{"stacks":2,"quantity":"13"} · 1,200g'));
  });
});

test('재료에서만 의뢰 기록을 직접 열고 가방을 보는 동안은 요청하지 않는다',()=>{
  const items=[{id:'jelly',kind:'material',quantity:12,weightG:100,nameTranslations:{ko:'젤리'}}];
  let opened=0;
  inspectBag({items:[],bag:{items,knownWeightG:1200,capacityG:30000}},render=>{
    const journal=()=>render().find(node=>node.props.children==='journal.title');
    assert.equal(journal().props['aria-haspopup'],'dialog');
    assert.equal(opened,0);
    journal().props.onClick();
    assert.equal(opened,1);
    render().find(node=>node.key==='equipment').props.onClick();
    assert.equal(journal(),undefined);
  },{},()=>opened++);
});

test('의뢰 기록에서 돌아오면 재료 검색과 페이지를 복원하고 줄어든 목록에 맞춘다',()=>{
  const items=Array.from({length:12},(_,i)=>({id:String(i),kind:'material',quantity:1,weightG:5,nameTranslations:{ko:'재료'+i}}));
  const page={items:[],bag:{items,knownWeightG:60,capacityG:30000}};
  let saved;
  inspectBag(page,render=>{
    render().find(node=>node.type==='input').props.onInput({currentTarget:{value:'재료'}});
    render().find(node=>node.props.children==='app.bagNextPage').props.onClick();
    render().find(node=>node.key==='materials').props.onClick();
    assert.equal(render().find(node=>node.type==='input').props.value,'재료');
    assert.equal(render().filter(node=>node.type==='li').length,2);
    render().find(node=>node.props.children==='journal.title').props.onClick();
  },{},view=>{saved=view;});
  assert.deepEqual(saved,{search:'재료',page:1,restoreJournalFocus:true});
  for(const count of [12,6]){
    inspectBag({...page,bag:{...page.bag,items:items.slice(0,count)}},render=>{
      assert.equal(render().find(node=>node.type==='input').props.value,'재료');
      assert.equal(render().filter(node=>node.type==='li').length,count===12?2:6);
    },{},undefined,saved);
  }
});

test('최근 전투로 연 가방만 다음 페이지의 개인 전리품을 첫 페이지로 옮긴다',()=>{
  const items=Array.from({length:12},(_,i)=>({id:String(i),kind:'material',quantity:1,weightG:5,nameTranslations:{ko:'재료'+i}}));
  const lastResult={result:'WIN',materials:[{materialId:'11',quantity:1}]};
  const page={items:[],bag:{items,knownWeightG:60,capacityG:30000}};
  for(const recentFirst of [false,true]){
    const initial={search:'',page:0,recentFirst};
    let saved;
    inspectBag(page,render=>{
      const rows=render().filter(node=>node.type==='li');
      assert.equal(rows.length,10);
      assert.equal(render().some(node=>node.props.children==='battle.lastBattleReceived'),recentFirst);
      render().find(node=>node.props.children==='journal.title').props.onClick();
    },{lastResult},view=>{saved=view;},initial);
    assert.deepEqual(saved,{...initial,restoreJournalFocus:true});
    assert.equal(items[0].id,'0');
  }
});

test('최근 승리의 재료만 표시하고 보유량이나 파티 전체 드롭과 혼동하지 않는다', async () => {
  const {outputFiles}=await build({entryPoints:['src/client/bagStacks.ts'],bundle:true,write:false,format:'esm'});
  const {recentLootByStack}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const item = {id:'protein-jelly',kind:'collection',nameTranslations:{ko:'단백질젤리'},description:'젤리',quantity:28,weightG:100};
  const stacks = [{item,quantity:28}];
  const drop = {materialId:item.id,quantity:1};
  const lastResult = {result:'WIN',materials:[drop,drop]};
  assert.equal(recentLootByStack(lastResult,stacks).get(item.id),2);
  for (const mineQuantity of [undefined,0,1]) {
    const rewardDistribution={materials:[{...drop,quantity:5,mineQuantity}]};
    assert.equal(recentLootByStack({...lastResult,rewardDistribution},stacks).get(item.id),mineQuantity || undefined);
  }
  assert.equal(recentLootByStack({...lastResult,result:'LOSE'},stacks).size,0);
  assert.equal(recentLootByStack(null,stacks).size,0);
  assert.equal(recentLootByStack(lastResult,[...stacks,...stacks]).size,0);
  inspectBag({items:[],slots:{},bag:{items:[item],knownWeightG:2800,capacityG:30000}},render=>{
    const nodes=render();
    assert.ok(nodes.some(node=>node.props.children==='battle.lastBattleReceived'));
    assert.ok(nodes.some(node=>node.type==='span' && [node.props.children].flat().join('')==='×28'));
  },{lastResult});
});

test('파손 장비는 슬롯 차이 대신 적용되지 않는 기본 성능을 보여 준다',()=>{
  const sword={instanceId:'sword',definitionId:'training-longsword',slot:'main_hand',nameTranslations:{ko:'연습용 롱소드'},
    maxDurability:30,weightG:900,statBonus:{attackFlat:3,defenseFlat:0}};
  for(const currentDurability of [0,1]){
    inspectBag({items:[{...sword,currentDurability}],slots:{},bag:{items:[],knownWeightG:900,capacityG:30000}},render=>{
      const labels=render().map(node=>node.props.children);
      assert.equal(labels.includes('equipment.brokenStats'),currentDurability===0);
      assert.equal(labels.includes('equipment.comparison'),currentDurability>0);
    });
  }
});

test('월드 가방은 원물과 생산 배치의 용도와 매각 가능 품목을 구분한다',()=>{
  for(const [currentMaterialIdentifier,usageMessageKey,guildSaleExpected] of [
    ['protein-jelly','workshop.useProteinJelly',true],['reed-fiber','workshop.useReedFiber',true],
    ['clean-water','workshop.useWater',true],['woven-cloth','workshop.useCloth',false],
    ['unknown',undefined,false],
  ]) for(const openWorldOnly of [true,false]){
    const currentMaterialEntry={id:currentMaterialIdentifier,kind:'collection',nameTranslations:{ko:'재료'},description:'재료',quantity:1,weightG:50};
    if(currentMaterialIdentifier==='woven-cloth') Object.assign(currentMaterialEntry,{kind:'material',id:'production-batch:a',definitionId:currentMaterialIdentifier});
    inspectBag({items:[],slots:{},bag:{items:[currentMaterialEntry],knownWeightG:50,capacityG:30000}},renderCurrentBag=>{
      const visibleMessageKeys=renderCurrentBag().map(currentBagNode=>currentBagNode.props.children);
      assert.equal(visibleMessageKeys.includes(guildSaleExpected ? 'workshop.compareUses' : 'workshop.materialUse'),openWorldOnly && !!usageMessageKey);
      if(usageMessageKey)assert.equal(visibleMessageKeys.includes(usageMessageKey),openWorldOnly);
      assert.equal(visibleMessageKeys.includes('workshop.saleAtGuild'),openWorldOnly && guildSaleExpected);
    },{openWorldOnly});
  }
});

test('의뢰 기록 복귀 시에만 재료 목록의 의뢰 버튼에 한 번 초점을 준다',()=>{
  const items=[{id:'jelly',kind:'material',quantity:2,weightG:100,nameTranslations:{ko:'젤리'}}];
  for(const restoreJournalFocus of [false,true]){
    inspectBag({items:[],bag:{items,knownWeightG:200,capacityG:30000}},render=>{
      const journal=render().find(node=>node.props.children==='journal.title');
      let focused=0;
      const button={focus:()=>focused++};
      journal.ref(null);
      journal.ref(button);
      journal.ref(button);
      assert.equal(focused,restoreJournalFocus?1:0);
    },{},()=>{},{search:'',page:0,recentFirst:true,restoreJournalFocus});
  }
});

test('마을에서는 유인향만 제한하고 푸딩은 서버의 HP 완충 판정을 따른다', () => {
  for (const safeTown of [true, false]) {
    const currentBagPlayer = {id:'player', mode:'FIELD', fp:5, hp:15, maxHp:15, healthFull:safeTown};
    const currentBagClient = {state:{map:{safeTown}, me:currentBagPlayer}};
    const currentBagItems = ['monster-incense','trail-chalk','slime-pudding'].map((definitionId,index)=>({
      id:'batch-'+index,definitionId,kind:'consumable',quantity:1,weightG:1,nameTranslations:{ko:definitionId},
      useAction:index===2 ? {type:'RESTORE_HP',restorationHp:3,consumedOnSuccess:1}
        : {type:'PLACE_MARKER',markerKind:'ROUTE',validSeconds:180,consumedOnSuccess:1},
    }));
    inspectBag({items:[],bag:{items:currentBagItems,knownWeightG:3,capacityG:1000}},render=>{
      const renderedBagNodes=render();
      const bagUseButtons=renderedBagNodes.filter(node=>node.type==='button' && ['app.useMarkerItem','app.useHealingItem'].includes(node.props.children));
      assert.deepEqual(bagUseButtons.map(node=>node.props.disabled),[safeTown,false,safeTown]);
      for(const messageKey of ['app.incenseNeedsOutdoors','app.healingAlreadyFull'])
        assert.equal(renderedBagNodes.some(node=>node.props.children===messageKey),safeTown);
    },currentBagPlayer,undefined,undefined,{gameSessionClient:currentBagClient,actionsAreDisabled:false,submitConsumableUse(){}});
  }
});
