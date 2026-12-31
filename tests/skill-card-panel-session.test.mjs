import {readFileSync} from "node:fs";
import {parse} from "yaml";
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentModuleBuild=await build({stdin:{contents:"export {SkillCardPanel} from './src/ui/SkillCardPanel';export {ApiError} from './src/client/response';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'skill-card-panel-hooks',setup(currentBuildContext){
  currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportValue=>({path:currentImportValue.path,namespace:'skill-card-panel-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'skill-card-panel-test'},currentImportValue=>({loader:'js',contents:currentImportValue.path==='preact/hooks'?`
    export const useState=value=>globalThis.skillCardPanelHarness.useState(value);
    export const useRef=value=>globalThis.skillCardPanelHarness.useRef(value);
    export const useEffect=callback=>globalThis.skillCardPanelHarness.useEffect(callback);
  `:`export const useTranslation=()=>({t:key=>key,locale:'ko'});`}));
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

async function mountCardShopPanel(t, storedCards) {
  const previous = globalThis.skillCardPanelHarness;
  t.after(() => { globalThis.skillCardPanelHarness = previous; });
  const slots = [], requests = [];
  let cursor, mount;
  globalThis.skillCardPanelHarness = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], value => { slots[index] = value; }];
    },
    useRef(initial) { return slots[cursor++] ??= {current: initial}; },
    useEffect(callback) { mount ??= callback; },
  };
  const card = {cardId:'monster-lore-card', grantsSkill:'monster_lore', definitionVersion:2,
    nameTranslations:{ko:'몬스터학', en:'Monster Lore'}, literacyRequired:3, priceP:100, learned:false, owned:false};
  const client = {
    tokens:{user_id:'account'},
    state:{generation:1, epoch:1, location:{id:'channel'}, map:{id:'iseulon'},
      me:{id:'owner', version:242, mode:'FIELD', coins:153, position:{column:23,row:15}}},
    async request(path, body) {
      if (!body) return {playerVersion:242, cards:storedCards ?? [], catalog:[card]};
      requests.push(structuredClone(body));
      throw new TypeError('응답 유실');
    },
  };
  function render(onShowGuild) {
    cursor = 0;
    return SkillCardPanel({gameSessionClient:client,onShowGuild, embeddedPanelEnabled:!storedCards, currentFacilityIdentifier:storedCards ? undefined : 'iseulon-bookshop', actionsAreDisabled:false});
  }
  render();
  mount();
  await new Promise(resolve => setImmediate(resolve));
  return {client, render, requests};
}

test('빈 보관함에서 현재 캐릭터의 0레벨 스킬도 확인하고 서점에는 표시하지 않는다', async t => {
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

for (const locale of ['ko','en']) test(`대체 사냥 비용과 귀환 안내 · ${locale}`, () => {
  const messages = parse(readFileSync(`src/i18n/locales/${locale}/cards.yaml`, 'utf8'));
  const hunts = parse(readFileSync(`src/i18n/locales/${locale}/hunts.yaml`, 'utf8'));
  const conditions = locale === 'ko'
    ? ['첫 처치', '최소 1 FP', '구버전 0 FP', '나오지 않아도', '귀환']
    : ['first kill', 'at least 1 FP', 'Older 0 FP', 'nothing drops', 'trip back'];
  for (const guide of [messages.incomeGuide, hunts.substituteHelp]) {
    for (const condition of conditions) assert.ok(guide.includes(condition));
  }
});
