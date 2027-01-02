import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
import {build} from 'esbuild';
const currentModuleBuild=await build({stdin:{contents:"export {SkillCardPanel} from './src/ui/SkillCardPanel';export {ApiError} from './src/client/response';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'skill-card-panel-hooks',setup(currentBuildContext){
  currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportValue=>({path:currentImportValue.path,namespace:'skill-card-panel-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'skill-card-panel-test'},currentImportValue=>({loader:'js',contents:currentImportValue.path==='preact/hooks'?`
    export const useState=value=>globalThis.skillCardPanelHarness.useState(value);
    export const useRef=value=>globalThis.skillCardPanelHarness.useRef(value);
    export const useEffect=callback=>globalThis.skillCardPanelHarness.useEffect(callback);
  `:`export const useTranslation=()=>({t:globalThis.skillCardPanelHarness.translate ?? (key=>key),locale:'ko'});`}));
}}]});
const {SkillCardPanel,ApiError}=await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
function findPanelButton(currentTreeNode,currentButtonLabel){
  if(!currentTreeNode||typeof currentTreeNode!=='object')return null;
  if(currentTreeNode.type==='button'&&currentTreeNode.props.children===currentButtonLabel)return currentTreeNode;
  for(const currentChildNode of [currentTreeNode.props?.children].flat(Infinity)){const currentButtonNode=findPanelButton(currentChildNode,currentButtonLabel);if(currentButtonNode)return currentButtonNode;}
  return null;
}
async function inspectBookPanelSession(currentSessionMutation,currentFacilityIdentifier){
  const currentHookValues=[];const currentEffectCallbacks=[];let currentHookIndex=0;let currentStateWrites=0;let currentRequestCount=0;let resolvePendingRequest;
  const previousHarnessValue=globalThis.skillCardPanelHarness;
  globalThis.skillCardPanelHarness={useState(currentInitialValue){currentHookIndex++;return [currentInitialValue,()=>{currentStateWrites++;}];},useRef(currentInitialValue){const currentHookSlot=currentHookIndex++;return currentHookValues[currentHookSlot]={current:currentInitialValue};},useEffect(currentCallbackValue){currentEffectCallbacks.push(currentCallbackValue);}};
  const currentSessionClient={tokens:{user_id:'account'},state:{generation:1,epoch:1,location:{id:'source-channel'},me:{id:'owner',version:1,mode:'FIELD',battleId:null,position:{column:31,row:16}},map:{id:'moss-clearing'}},request:()=>{currentRequestCount++;return new Promise(currentResolveValue=>{resolvePendingRequest=currentResolveValue;});}};
  try{
    const currentPanelTree=SkillCardPanel({gameSessionClient:currentSessionClient,currentFacilityIdentifier,actionsAreDisabled:false});
    const currentCleanupCallbacks=currentEffectCallbacks.map(currentCallbackValue=>currentCallbackValue());
    const currentQuoteButton=findPanelButton(currentPanelTree,'cards.refresh');
    currentQuoteButton.props.onClick();currentQuoteButton.props.onClick();assert.equal(currentRequestCount,1);
    const previousStateWrites=currentStateWrites;
    currentSessionMutation(currentSessionClient,currentCleanupCallbacks);
    currentQuoteButton.props.onClick();assert.equal(currentRequestCount,1);
    resolvePendingRequest({playerVersion:1,cards:[],catalog:[]});
    await new Promise(currentResolveValue=>setImmediate(currentResolveValue));
    return currentStateWrites-previousStateWrites;
  }finally{globalThis.skillCardPanelHarness=previousHarnessValue;}
}

for(const currentFacilityIdentifier of [undefined,'iseulon-bookshop'])test('카드 늦은 응답의 계정·세대 경계 '+(currentFacilityIdentifier??'bag'),async()=>{
  for(const currentSessionMutation of [
    currentSessionClient=>{currentSessionClient.tokens.user_id='other';},
    currentSessionClient=>{currentSessionClient.state.generation++;},
    currentSessionClient=>{currentSessionClient.state.epoch++;},
    currentSessionClient=>{currentSessionClient.state.me.id='other';},
    (_,currentCleanupCallbacks)=>{currentCleanupCallbacks.forEach(currentCallbackValue=>currentCallbackValue?.());},
  ])assert.equal(await inspectBookPanelSession(currentSessionMutation,currentFacilityIdentifier),0);
  assert.ok(await inspectBookPanelSession(()=>{},currentFacilityIdentifier)>0);
});
test('현장 이탈은 서점 목록만 무효화하고 보관함 목록에는 장소 제한을 추가하지 않는다',async()=>{
  for(const currentSessionMutation of [
    currentSessionClient=>{currentSessionClient.state.me.position.column++;},
    currentSessionClient=>{currentSessionClient.state.map.id='other';},
    currentSessionClient=>{currentSessionClient.state.location.id='other';},
    currentSessionClient=>{currentSessionClient.state.reservation={id:'reservation'};},
    currentSessionClient=>{currentSessionClient.state.battle={id:'battle'};},
  ]){
    assert.equal(await inspectBookPanelSession(currentSessionMutation,'iseulon-bookshop'),0);
    assert.ok(await inspectBookPanelSession(currentSessionMutation,undefined)>0);
  }
});

async function mountCardShopPanel(t, storedCards, {facility='iseulon-bookshop', override={}, extraCards=[], translate, prepareShopState}={}) {
  const previous = globalThis.skillCardPanelHarness;
  t.after(() => { globalThis.skillCardPanelHarness = previous; });
  const slots = [], requests = [];
  let cursor, mount;
  globalThis.skillCardPanelHarness = {
    translate,
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], value => { slots[index] = value; }];
    },
    useRef(initial) { return slots[cursor++] ??= {current: initial}; },
    useEffect(callback) { mount ??= callback; },
  };
  const card = {cardId:'monster-lore-card', grantsSkill:'monster_lore', definitionVersion:2,
    nameTranslations:{ko:'몬스터 생태', en:'Monster Ecology'}, literacyRequired:3, priceP:100, learned:false, owned:false, ...override};
  const client = {
    tokens:{user_id:'account'},
    state:{generation:1, epoch:1, location:{id:'channel'}, map:{id:'iseulon'},
      me:{id:'owner', version:242, mode:'FIELD', coins:153, position:{column:23,row:15}}},
    async request(path, body) {
      if (!body) return {playerVersion:242, cards:storedCards ?? extraCards.filter(entry=>entry.owned), catalog:storedCards ? undefined : [card, ...extraCards.map(entry => ({...card,...entry}))]};
      requests.push(structuredClone(body));
      throw new TypeError('응답 유실');
    },
  };
  prepareShopState?.(client);
  function render(onShowGuild, onOpenCardStorage, previewBookshop, onViewSkills, pendingSkillReturn) {
    cursor = 0;
    return SkillCardPanel({gameSessionClient:client,onShowGuild,onOpenCardStorage,previewBookshop,onViewSkills,pendingSkillReturn, embeddedPanelEnabled:!storedCards, currentFacilityIdentifier:storedCards ? undefined : facility, actionsAreDisabled:false});
  }
  render();
  mount();
  await new Promise(resolve => setImmediate(resolve));
  return {client, render, requests};
}

test('서점에서만 보관함을 열고 구매나 새로고침을 요청하지 않는다', async t => {
  const {render, requests} = await mountCardShopPanel(t);
  let opened = 0;
  const open = () => { opened++; };
  const count = requests.length;
  const button = findPanelButton(render(undefined, open), 'rewards.title');
  assert.equal(button.props['aria-haspopup'], 'dialog');
  assert.equal(button.props.disabled, false);
  button.props.onClick();
  assert.equal(opened, 1);
  assert.equal(requests.length, count);
  const storage = await mountCardShopPanel(t, []);
  assert.equal(findPanelButton(storage.render(undefined, open), 'rewards.title'), null);
});

test('보관함의 지식 바로가기는 배운 지식이 있을 때만 표시하고 접속이 바뀌면 열지 않는다', async t=>{
  const {client,render,requests}=await mountCardShopPanel(t,[]);
  let opened=0;
  const shortcut=()=>findPanelButton(render(undefined,undefined,undefined,()=>opened++),'cards.viewSkills');
  assert.equal(shortcut(),null);
  client.state.me.skills={literacy:0};
  const button=shortcut();
  assert.equal(button.props.disabled,false);
  button.props.onClick();
  assert.equal(opened,1);
  client.state.epoch++;
  button.props.onClick();
  assert.equal(opened,1);
  assert.deepEqual(requests,[]);
});

test('지식 화면 복귀 시 같은 캐릭터의 습득 목록만 한 번 펼쳐 초점을 복원한다',async t=>{
  const {client,render}=await mountCardShopPanel(t,[]);
  client.state.me.skills={literacy:0};
  const pending={current:'other'};
  const trigger=()=>findPanelButton(render(undefined,undefined,undefined,()=>{},pending),'cards.viewSkills');
  const details={open:false};
  let focused=0;
  const button={closest:()=>details,focus:()=>focused++};
  trigger().ref(button);
  assert.equal(details.open,false);
  assert.equal(focused,0);
  pending.current=client.state.me.id;
  trigger().ref(button);
  assert.equal(details.open,true);
  assert.equal(focused,1);
  details.open=false;
  trigger().ref(button);
  assert.equal(details.open,false);
  assert.equal(focused,1);
});

test('빈 보관함에서 현재 캐릭터의 0레벨 지식도 확인하고 서점에는 표시하지 않는다', async t => {
  for (const stored of [[], undefined]) {
    const {client, render, requests} = await mountCardShopPanel(t, stored);
    client.state.me.skills = {literacy: 0};
    const view = JSON.stringify(render());
    assert.equal(view.includes('cards.learnedSummary'), !!stored);
    assert.equal(view.includes('문해'), !!stored);
    client.state.me.skills = {};
    assert.ok(!JSON.stringify(render()).includes('cards.learnedSummary'));
    assert.deepEqual(requests, []);
  }
});

test('서점 조회 뒤 자동 회복이 발생하면 첫 구매만 최신 버전을 사용하고 응답 유실 시 원 요청을 보존한다', async t => {
  const {client, render, requests} = await mountCardShopPanel(t);
  const buy = findPanelButton(render(), 'cards.buy');
  client.state.me.version = 243;
  buy.props.onClick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests[0].expectedVersion, 243);
  assert.equal(requests[0].priceP, 100);
  assert.equal(requests[0].definitionVersion, 2);
  client.state.me.version = 244;
  findPanelButton(render(), 'cards.retry').props.onClick();
  assert.deepEqual(requests[1], requests[0]);
});


function panelStatusMessage(panelRootNode) {
  return panelRootNode.props.children.flat(Infinity).find(child => child?.props?.role === 'status')?.props.children;
}

test('구매 확정 뒤 목록 유실과 오래된 응답에는 조회만 재시도한다', async t => {
  const {client, render, requests} = await mountCardShopPanel(t);
  const previousCardPage = await client.request();
  let inventoryReadCount = 0;
  client.accept = updatedPlayerState => { client.state = updatedPlayerState; };
  client.request = async (path, body) => {
    if (body) {
      requests.push(body);
      const {requestId, ...purchaseFields} = body;
      delete purchaseFields.expectedVersion;
      return {
        state:{...client.state, protocolVersion:2, cursor:5, me:{...client.state.me, version:243}},
        receipt:{requestId, command:{kind:'purchase', facilityId:'iseulon-bookshop', ...purchaseFields}, completedAt:10,
          result:{cardId:body.cardId, priceP:100, storage:'ACCOUNT', expiresAt:null}},
      };
    }
    inventoryReadCount++;
    if (inventoryReadCount === 1) throw new TypeError('조회 실패');
    if (inventoryReadCount === 2) return previousCardPage;
    return {playerVersion:243, cards:[], catalog:[]};
  };
  const originalPurchaseButton = findPanelButton(render(), 'cards.buy');
  originalPurchaseButton.props.onClick();
  for (const expectedReadCount of [1, 2]) {
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(inventoryReadCount, expectedReadCount);
    assert.equal(panelStatusMessage(render()), 'cards.refreshFailed');
    assert.equal(findPanelButton(render(), 'cards.retry'), null);
    assert.equal(findPanelButton(render(), 'cards.buy'), null);
    originalPurchaseButton.props.onClick();
    findPanelButton(render(), 'cards.refresh').props.onClick();
  }
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(panelStatusMessage(render()), 'cards.purchased');
  assert.equal(requests.length, 1);
  assert.equal(inventoryReadCount, 3);
});

test('보관함에서 문해가 부족하면 차단하고 습득 확인 전까지 카드를 보존한다', async t => {
  const card = {cardId:'monster-dissection-card', grantsSkill:'monster_dissection', definitionVersion:1,
    nameTranslations:{ko:'해부', en:'Dissection'}, literacyRequired:1, learned:false, source:'event',
    acquiredAt:10, storage:'ACCOUNT', expiresAt:null};
  const locked = await mountCardShopPanel(t, [{...card,currentLiteracy:0}]);
  assert.equal(findPanelButton(locked.render(),'cards.use').props.disabled,true);
  const ready = await mountCardShopPanel(t, [{...card,currentLiteracy:1}]);
  const use = findPanelButton(ready.render(),'cards.use');
  assert.equal(use.props.disabled,false);
  use.props.onClick({currentTarget:null});
  assert.ok(findPanelButton(ready.render(),'cards.confirmUse'));
  assert.equal(ready.requests.length,0);
});

test('서점은 문해 부족 시 보관 구매를 허용하고 잔액 부족 시에만 결제를 막는다', async t => {
  const {client,render,requests} = await mountCardShopPanel(t);
  client.state.me.skills = {literacy:1};
  const labels = tree => [tree?.props?.children].flat(Infinity)
    .flatMap(child => typeof child === 'string' ? [child] : child?.props ? labels(child) : []);
  assert.ok(labels(render()).includes('cards.storeOnly'));
  assert.ok(labels(render()).includes('cards.balance'));
  assert.equal(findPanelButton(render(),'cards.buy').props.disabled,false);
  client.state.me.skills.literacy = 3;
  client.state.me.coins = 99;
  assert.ok(labels(render()).includes('cards.literacyMet'));
  assert.ok(!labels(render()).includes('cards.ready'));
  assert.ok(labels(render()).includes('cards.shortfall'));
  assert.equal(findPanelButton(render(),'cards.buy').props.disabled,true);
  assert.equal(requests.length,0);
});

test('오픈월드 첫 수업은 문해 미습득 때만 안내하고 0레벨부터는 SP 경로만 남긴다', async t => {
  const {client,render} = await mountCardShopPanel(t);
  const me = client.state.me;
  assert.doesNotMatch(JSON.stringify(render()), /cards\.literacy(Start|Growth)/);
  Object.assign(me,{openWorldOnly:true,playMode:'WORLD_STORY',worldSeries:{serviceStatus:'OPEN'},skills:{}});
  assert.match(JSON.stringify(render()), /cards\.literacyStart/);
  assert.match(JSON.stringify(render()), /cards\.literacyGrowth/);
  assert.equal(findPanelButton(render(),'cards.buy').props.disabled,false);
  for (const level of [0,2,3]) {
    me.skills.literacy = level;
    const view = JSON.stringify(render());
    assert.doesNotMatch(view,/cards\.literacyStart/);
    assert.equal(view.includes('cards.literacyGrowth'),level < 3);
    assert.equal(view.includes('cards.literacyMet'),level === 3);
  }
});

test('문해가 필요 없는 이야기 카드는 첫 수업이나 SP 안내 없이 사용할 수 있다', async t => {
  const card = {cardId:'scouting-card',grantsSkill:'scouting',definitionVersion:1,
    nameTranslations:{ko:'정찰',en:'Scouting'},literacyRequired:0,currentLiteracy:0,learned:false,
    source:'trace_story',acquiredAt:10,storage:'ACCOUNT',expiresAt:null};
  const {client,render} = await mountCardShopPanel(t,[card]);
  Object.assign(client.state.me,{openWorldOnly:true,playMode:'WORLD_STORY',worldSeries:{serviceStatus:'OPEN'},skills:{}});
  assert.doesNotMatch(JSON.stringify(render()),/cards\.literacy(Start|Growth)|cards\.missing/);
  assert.equal(findPanelButton(render(),'cards.use').props.disabled,false);
});

for (const [locale,shortfall,terms] of [
  ['ko','76 P 부족',['재료 판매','매입가','FP 대체 사냥']],
  ['en','Short by 76 P',['Sell materials','prices','FP substitute hunt']],
]) test(`오픈월드 서점 부족액과 사냥 안내 분리 · ${locale}`, async t => {
  const messages = parse(readFileSync(`src/i18n/locales/${locale}/cards.yaml`, 'utf8'));
  const translate = (key, values={}) => (messages[key.split('.')[1]] ?? key)
    .replace(/\{(\w+)\}/g, (_, name) => String(values[name]));
  const hunts = parse(readFileSync(`src/i18n/locales/${locale}/hunts.yaml`, 'utf8'));
  const conditions = locale === 'ko'
    ? ['첫 처치', '최소 1 FP', '나오지 않아도', '귀환']
    : ['first kill', 'at least 1 FP', 'nothing drops', 'trip back'];
  assert.doesNotMatch(hunts.substituteHelp + hunts.help, /구버전|원장|이전 서버|Older|ledger/);
  assert.match(hunts.costPending, /0 FP/);
  for (const guide of [hunts.substituteHelp]) {
    for (const condition of conditions) assert.ok(guide.includes(condition), condition);
  }
  for (const facility of ['iseulon-bookshop','starwell-bookshop']) {
    const {client,render,requests} = await mountCardShopPanel(t,undefined,{facility,translate,override:{priceP:80}});
    const me = client.state.me;
    me.coins = 4;
    const view = () => JSON.stringify(render());
    assert.ok(view().includes(shortfall));
    Object.assign(me,{openWorldOnly:true,playMode:'WORLD_STORY',worldSeries:{serviceStatus:'OPEN'}});
    assert.ok(view().includes(shortfall));
    for (const term of terms) assert.ok(!view().includes(term),term);
    for (me.coins of [80,81]) assert.ok(!view().includes(shortfall));
    assert.equal(requests.length,0);
  }
});

test('보유하거나 이미 배운 카드에는 수입 안내가 없다', async t => {
  for (const override of [{owned:true},{learned:true}]) {
    const {client,render} = await mountCardShopPanel(t,undefined,{override});
    Object.assign(client.state.me,{coins:0,openWorldOnly:true,playMode:'WORLD_STORY',worldSeries:{serviceStatus:'OPEN'}});
    assert.doesNotMatch(JSON.stringify(render()),/cards\.(incomeGuide|shortfall)/);
  }
});

for (const purchase of [true,false]) test(`카드 ${purchase?'구매':'사용'} 재처리 후에는 상태와 목록만 다시 읽는다`,async t=>{
  const stored={cardId:'monster-lore-card',grantsSkill:'monster_lore',definitionVersion:2,
    nameTranslations:{ko:'몬스터 생태',en:'Monster Ecology'},literacyRequired:3,currentLiteracy:3,
    learned:false,source:'purchase',acquiredAt:10,storage:'ACCOUNT',expiresAt:null};
  const {client,render,requests}=await mountCardShopPanel(t,purchase?undefined:[stored]);
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  const original=client.state;
  original.cursor=1;
  const coins=purchase?53:153;
  const state=(version,balance)=>({...original,protocolVersion:2,cursor:version-241,
    me:{...original.me,version,coins:balance,skills:purchase?{}:{monster_lore:version-243}}});
  let listVersion=244;
  let reads=0;
  client.accept=value=>{client.state=value;};
  client.request=async(path,body)=>{
    if(body){
      requests.push(structuredClone(body));
      if(requests.length===1)throw new TypeError('응답 유실');
      const cardId=stored.cardId;
      const command=purchase?{kind:'purchase',facilityId:'iseulon-bookshop',cardId,priceP:100,definitionVersion:2}:{kind:'use',cardId};
      const result=purchase?{cardId,priceP:100,storage:'ACCOUNT',expiresAt:null}:{cardId,level:0,skillId:'monster_lore'};
      return {state:state(243,coins),receipt:{requestId:body.requestId,completedAt:10,command,result}};
    }
    if(path!=='/v1/game/state')return {playerVersion:listVersion,cards:purchase?[stored]:[],catalog:[]};
    reads++;
    if(reads===1)throw new TypeError('상태 유실');
    if(reads===2)return {...state(244,0),generation:2};
    if(reads===3){
      client.accept(state(245,coins+5));
      return state(244,coins);
    }
    return state(246,coins+6);
  };
  const start=findPanelButton(render(),purchase?'cards.buy':'cards.use');
  start.props.onClick({currentTarget:null});
  if(!purchase)findPanelButton(render(),'cards.confirmUse').props.onClick();
  await flush();
  findPanelButton(render(),'cards.retry').props.onClick();
  await flush();
  assert.equal(requests.length,2);
  assert.deepEqual(requests[1],requests[0]);
  assert.ok(requests[0].requestId);
  assert.equal(client.state.me.coins,coins);
  if(purchase)assert.equal(requests[0].priceP,100);
  for(let retry=0;retry<3;retry++){
    assert.equal(panelStatusMessage(render()),'cards.refreshFailed');
    assert.equal(findPanelButton(render(),'cards.retry'),null);
    findPanelButton(render(),'cards.refresh').props.onClick();
    await flush();
    assert.equal(client.state.generation,1);
    assert.equal(client.state.me.coins,retry===0?coins:coins+5);
  }
  assert.equal(reads,3);
  assert.equal(panelStatusMessage(render()),'cards.refreshFailed');
  listVersion=246;
  findPanelButton(render(),'cards.refresh').props.onClick();
  await flush();
  assert.equal(panelStatusMessage(render()),purchase?'cards.purchased':'cards.used');
  assert.equal(client.state.me.coins,coins+6);
  if(!purchase)assert.equal(client.state.me.skills.monster_lore,3);
  assert.equal(requests.length,2);
});

for (const locale of ['ko','en']) test('해부 카드 첫 투자 안내는 견적과 수령 가능 여부를 단정하지 않는다 · '+locale, async t => {
  const pack = name => parse(readFileSync(`src/i18n/locales/${locale}/${name}.yaml`, 'utf8'));
  const messages = pack('cards');
  const achievements = pack('achievements');
  const translate = key => messages[key.split('.')[1]] ?? key;
  assert.ok(messages.dissectionSp.includes(achievements.title+' → '+achievements.world));
  assert.doesNotMatch([messages.dissectionSp,messages.dissectionFirst,messages.dissectionNext].join(' '),/\d\s*SP/i);
  for (const [literacy, learned] of [[undefined,false],[0,false],[1,false],[1,true]]) {
    const card = {cardId:'monster-dissection-card',grantsSkill:'monster_dissection',definitionVersion:1,
      nameTranslations:{ko:'해부',en:'Dissection'},literacyRequired:1,currentLiteracy:literacy??0,
      learned,source:'event',acquiredAt:10,storage:'ACCOUNT',expiresAt:null};
    const {client,render,requests} = await mountCardShopPanel(t,[card],{translate});
    const {state} = client;
    const {me} = state;
    state.serverTime=10;
    Object.assign(me,{openWorldOnly:true,playMode:'WORLD_STORY',worldSeries:{serviceStatus:'OPEN'},
      worldSeason:{startsAt:10,endsAt:20},skills:{literacy}});
    for (const sp of [0,1,2]) {
      me.sp=sp;
      for (const cost of [undefined,'1','3']) {
        me.growthQuotes=cost ? {skills:{literacy:{cost,count:0}}} : undefined;
        const tree=render(), view=JSON.stringify(tree);
        assert.ok(view.includes(messages.recovery));
        assert.equal(view.includes(messages.literacyStart),literacy===undefined);
        assert.equal(view.includes(messages.dissectionFirst),!learned&&!literacy);
        assert.equal(view.includes(messages.dissectionNext),!learned&&!!literacy);
        assert.equal(view.includes(messages.dissectionSp),!learned);
        if (!learned) assert.equal(findPanelButton(tree,messages.use).props.disabled,!literacy);
        else assert.ok(view.includes(messages.learned));
      }
    }
    for (const change of [{battleId:'battle'},{borrowedPartyLoanIds:['loan']},{version:243},
      {worldSeason:undefined},{playMode:'SEASON'},{openWorldOnly:false},{worldSeries:{serviceStatus:'PREPARING'}}]) {
      state.me={...me,...change};
      if (change.openWorldOnly===false || change.playMode) assert.ok(!JSON.stringify(render()).includes(messages.recovery));
      assert.ok(!JSON.stringify(render()).includes(messages.dissectionSp));
    }
    state.me=me;
    state.serverTime=20;
    assert.ok(!JSON.stringify(render()).includes(messages.dissectionSp));
    assert.equal(requests.length,0);
  }
});

test('서점 시민권 거절 시 이전 구매 목록을 지우고 현재 길드 입구만 선택한다',async t=>{
 const {client,render,requests}=await mountCardShopPanel(t);
 const entrance={column:12,row:12};
 const guild={facilityKind:'guild',facilityId:'local',entrance};
 client.state.map.buildings=[guild];
 const selected=[];
 const view=()=>render(point=>selected.push(point));
 assert.equal(view().props['aria-label'],undefined);
 assert.match(JSON.stringify(view()),/cards\.policy/);
 assert.ok(findPanelButton(view(),'cards.buy'));
 const refresh=async code=>{
   client.request=async()=>{throw new ApiError(code,'notice',409);};
   findPanelButton(view(),'cards.refresh').props.onClick();
   await new Promise(resolve=>setImmediate(resolve));
 };
 await refresh('TRANSACTION_UNAVAILABLE');
 assert.equal(findPanelButton(view(),'city.showFacilityEntrance'),null);
 await refresh('BOOKSHOP_ACCESS_REQUIRED');
 assert.doesNotMatch(JSON.stringify(view()),/cards\.policy/);
 assert.match(JSON.stringify(view()),/cards\.shop/);
 assert.equal(findPanelButton(view(),'cards.buy'),null);
 const button=findPanelButton(view(),'city.showFacilityEntrance');
 assert.equal(button.props.disabled,false);
 assert.deepEqual(selected,[]);
 button.props.onClick();
 assert.deepEqual(selected,[entrance]);
 client.state.map.buildings=[guild,guild];
 assert.equal(findPanelButton(view(),'city.showFacilityEntrance'),null);
 client.state.epoch++;
 button.props.onClick();
 assert.equal(selected.length,1);
 assert.deepEqual(requests,[]);
});

test('이미 배운 카드만 숨기고 미습득 보관 카드와 구매 후보는 유지한다', async t => {
  const names = {ko:'정찰', en:'Scout'};
  const learned = {cardId:'scouting-card', grantsSkill:'scouting', learned:true, nameTranslations:names};
  const owned = {cardId:'healing-card', grantsSkill:'healing', learned:false, owned:true, literacyRequired:1, nameTranslations:names, definitionVersion:2, storage:"ACCOUNT", expiresAt:null, source:"purchase", acquiredAt:100, currentLiteracy:1};
  const {render,requests} = await mountCardShopPanel(t, undefined, {extraCards:[learned,owned]});
  const filter = () => render().props.children.find(child => child?.type === 'label').props.children[0];
  assert.equal(filter().props.checked,false);
  assert.match(JSON.stringify(render()), /cards\.learned"/);
  filter().props.onChange({currentTarget:{checked:true}});
  assert.doesNotMatch(JSON.stringify(render()), /cards\.learned"/);
  assert.match(JSON.stringify(render()), /cards\.owned/);
  assert.ok(findPanelButton(render(),'cards.buy'));
  filter().props.onChange({currentTarget:{checked:false}});
  assert.match(JSON.stringify(render()), /cards\.learned"/);
  assert.equal(requests.length,0);
  const allLearned = await mountCardShopPanel(t, undefined, {override:{learned:true}});
  assert.doesNotMatch(JSON.stringify(allLearned.render()), /cards\.hideLearned/);
});

test('이야기 서점 최저가는 미보유 미습득 카드만 비교하고 길드 선택은 이동을 요청하지 않는다', async t => {
 const translate = (key,values) => key === 'cards.savingGuide' ? [key,values.price,values.shortfall].join('/') : key;
 const {client,render,requests} = await mountCardShopPanel(t,undefined,{translate,extraCards:[
  {cardId:'scout',grantsSkill:'scouting',priceP:30,learned:true},
  {cardId:'fire',grantsSkill:'fire',priceP:80},
 ]});
 const entrance={column:12,row:12};
 client.state.map.buildings=[{facilityKind:'guild',facilityId:'local',entrance}];
 client.state.me.coins=5;
 const selected=[];
 const view=()=>render(point=>selected.push(point));
 assert.match(JSON.stringify(view()),/cards.savingGuide\/80\/75/);
 assert.deepEqual(selected,[]);
 findPanelButton(view(),'city.showFacilityEntrance').props.onClick();
 assert.deepEqual(selected,[entrance]);
 client.state.me.coins=80;
 assert.doesNotMatch(JSON.stringify(view()),/cards.savingGuide/);
 assert.equal(findPanelButton(view(),'city.showFacilityEntrance'),null);
 assert.deepEqual(requests,[]);
});

test('빈 지식 카드 보관함은 현지 서점 한 곳만 선택하고 카드 명령을 보내지 않는다', async t => {
  const {client,render,requests}=await mountCardShopPanel(t,[]);
  const entrance={column:17,row:12};
  const shop={facilityKind:'bookshop',facilityId:'books',entrance};
  const selected=[];
  const shortcut=()=>findPanelButton(render(undefined,undefined,point=>selected.push(point)),'city.showFacilityEntrance');
  const map=client.state.map;
  Object.assign(map,{columns:32,rows:32,buildings:[shop]});
  assert.equal(shortcut(),null);
  map.safeTown=true;
  map.buildings=[shop,shop];
  assert.equal(shortcut(),null);
  map.buildings=[shop];
  assert.deepEqual(selected,[]);
  const button=shortcut();
  button.props.onClick();
  assert.deepEqual(selected,[entrance]);
  client.state.epoch++;
  button.props.onClick();
  assert.equal(selected.length,1);
  assert.deepEqual(requests,[]);
});

test('빈 보관함은 서점 시민권이 없을 때만 길드를 안내하고 자동 이동하지 않는다', async t=>{
  const {client,render,requests}=await mountCardShopPanel(t,[]);
  const shop={facilityKind:'bookshop',facilityId:'books',entrance:{column:23,row:15}};
  const guild={facilityKind:'guild',facilityId:'guild',entrance:{column:3,row:5}};
  Object.assign(client.state.map,{safeTown:true,columns:32,rows:32,buildings:[shop,guild]});
  client.state.serverTime=50;
  client.state.me.citizenshipSummary={records:[]};
  const selected=[];
  const view=()=>render(undefined,undefined,point=>selected.push(point));
  const shortcut=()=>findPanelButton(view(),'city.showFacilityEntrance');
  assert.match(JSON.stringify(view()),/bookshopEntryRequirement/);
  assert.deepEqual(selected,[]);
  shortcut().props.onClick();
  client.state.map.buildings=[shop];
  assert.equal(shortcut(),null);
  client.state.me.citizenshipSummary.records=[{cityId:'iseulon',startsAt:1,expiresAt:51,status:'VALID'}];
  assert.doesNotMatch(JSON.stringify(view()),/bookshopEntryRequirement/);
  shortcut().props.onClick();
  assert.deepEqual(selected,[guild.entrance,shop.entrance]);
  assert.deepEqual(requests,[]);
});

test('카드 조회 실패 후에는 이전 0장과 빈 목록을 확정하지 않는다', async t=>{
  const {render,client}=await mountCardShopPanel(t,[]);
  const view=()=>JSON.stringify(render());
  assert.match(view(),/cards\.empty/);
  client.request=async()=>{throw new Error('조회 실패');};
  findPanelButton(render(),'cards.refresh').props.onClick();
  const busyButton=findPanelButton(render(),'cards.refresh');
  assert.equal(busyButton.props.disabled,false);
  assert.equal(busyButton.props['aria-disabled'],true);
  assert.equal(busyButton.props['aria-busy'],true);
  assert.doesNotMatch(view(),/cards\.(empty|count)/);
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(view(),/조회 실패/);
  assert.doesNotMatch(view(),/cards\.(empty|count)/);
});

test('새로고침 응답 대기 중 기존 버튼과 다시 그린 버튼의 중복 입력을 모두 막는다', async t=>{
  const {render,client}=await mountCardShopPanel(t,[]);
  let resolveListing;
  const listing=new Promise(resolve=>{resolveListing=resolve;});
  let requests=0;
  client.request=()=>{requests++;return listing;};
  const refresh=()=>findPanelButton(render(),'cards.refresh');
  const original=refresh();
  original.props.onClick();
  original.props.onClick();
  const pending=refresh();
  pending.props.onClick();
  assert.equal(requests,1);
  resolveListing({playerVersion:242,cards:[]});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(refresh().props['aria-busy'],false);
  pending.props.onClick();
  assert.equal(requests,1);
  refresh().props.onClick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(requests,2);
});

test('현지 시민권이 없는 월드 서점만 목록 사전 조회를 생략한다', async t => {
  for (const [status, expiresAt, expected] of [['VALID',51,1],['VALID',50,0],['EXPIRED',49,0],[null,0,1]]) {
    const catalogReadPaths = [];
    const {render} = await mountCardShopPanel(t, undefined, {facility:'starwell-bookshop',prepareShopState(client){
      Object.assign(client.state.map,{safeTown:true,id:'starwell'});
      client.state.serverTime=50;
      client.state.me.openWorldOnly=true;
      if (status) client.state.me.citizenshipSummary={records:[
        {cityId:'iseulon',startsAt:1,expiresAt:99,status:'VALID'},
        {cityId:'starwell',startsAt:1,expiresAt,status},
      ]};
      const request=client.request;
      client.request=async(path,body)=>{catalogReadPaths.push(path);return request(path,body);};
    }});
    assert.equal(catalogReadPaths.length, expected);
    assert.equal(JSON.stringify(render()).includes('bookshopEntryRequirement'), !expected);
  }
});
