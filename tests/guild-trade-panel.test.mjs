import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {parsePack,formatMessage} from '../src/i18n/catalog.mjs';

const guildPacks = await Promise.all(['ko','en'].map(async locale =>
  parsePack(await readFile('src/i18n/locales/'+locale+'/guild.yaml','utf8'),locale)));
function formatPlan(key,values) {
  const messages = guildPacks.map(pack=>formatMessage(pack[key.slice('guild.'.length)],values));
  return messages.join(' / ');
}
const currentModuleBuild=await build({entryPoints:['src/ui/GuildTradePanel.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'guild-panel-hooks',setup(currentBuildContext){
  currentBuildContext.onResolve({filter:/\.css$/},currentImportValue=>({path:currentImportValue.path,namespace:'guild-css-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'guild-css-test'},()=>({contents:'',loader:'js'}));
  currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportValue=>({path:currentImportValue.path,namespace:'guild-panel-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'guild-panel-test'},currentImportValue=>({loader:'js',contents:currentImportValue.path==='preact/hooks'?`
    export const useState=value=>globalThis.guildPanelHarness.useState(value);
    export const useRef=value=>globalThis.guildPanelHarness.useRef(value);
    export const useEffect=callback=>globalThis.guildPanelHarness.useEffect(callback);
  `:`export const useTranslation=()=>({t:(key,values)=>['guild.goalMet','guild.planResult'].includes(key)?globalThis.guildPanelHarness.formatPlan(key,values):key==='guild.saleEstimateWithBalance'?key+values.value+'-'+values.after:key==='guild.saleBalance'?key+values.before+'-'+values.after:key==='guild.afterSale'?key+values.count:key,locale:'ko'});`}));
}}]});
const {GuildTradePanel}=await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
function findPanelButton(currentTreeNode,currentButtonLabel){
  if(!currentTreeNode||typeof currentTreeNode!=='object')return null;
  if(currentTreeNode.type==='button'&&currentTreeNode.props.children===currentButtonLabel)return currentTreeNode;
  for(const currentChildNode of [currentTreeNode.props?.children].flat(Infinity)){const currentButtonNode=findPanelButton(currentChildNode,currentButtonLabel);if(currentButtonNode)return currentButtonNode;}
  return null;
}
async function inspectGuildPanelSession(currentSessionMutation,embeddedPanelEnabled=false){
  const currentHookValues=[];const currentEffectCallbacks=[];let currentHookIndex=0;let currentStateWrites=0;let currentRequestCount=0;let resolvePendingRequest;
  const previousHarnessValue=globalThis.guildPanelHarness;
  globalThis.guildPanelHarness={useState(currentInitialValue){currentHookIndex++;return [currentInitialValue,()=>{currentStateWrites++;}];},useRef(currentInitialValue){const currentHookSlot=currentHookIndex++;return currentHookValues[currentHookSlot]={current:currentInitialValue};},useEffect(currentCallbackValue){currentEffectCallbacks.push(currentCallbackValue);}};
  const currentSessionClient={tokens:{user_id:'account'},state:{generation:1,epoch:1,location:{id:'source-channel'},me:{id:'owner',version:1,mode:'FIELD',battleId:null,position:{column:31,row:16}},map:{id:'moss-clearing'}},request:()=>{currentRequestCount++;return new Promise(currentResolveValue=>{resolvePendingRequest=currentResolveValue;});}};
  try{
    const currentPanelTree=GuildTradePanel({gameSessionClient:currentSessionClient,currentFacilityIdentifier:'iseulon-guild',actionsAreDisabled:false,embeddedPanelEnabled});
    const currentCleanupCallbacks=currentEffectCallbacks.map(currentCallbackValue=>currentCallbackValue());
    if(embeddedPanelEnabled)assert.equal(currentRequestCount,1);
    const currentQuoteButton=findPanelButton(currentPanelTree,embeddedPanelEnabled?'journal.refresh':'guild.title');
    currentQuoteButton.props.onClick();currentQuoteButton.props.onClick();assert.equal(currentRequestCount,1);
    currentSessionMutation(currentSessionClient,currentCleanupCallbacks);
    currentQuoteButton.props.onClick();assert.equal(currentRequestCount,1);
    const previousStateWrites=currentStateWrites;
    resolvePendingRequest({playerVersion:1,policyVersion:1,maximumQuantity:100,items:[]});
    await new Promise(currentResolveValue=>setImmediate(currentResolveValue));
    return currentStateWrites-previousStateWrites;
  }finally{globalThis.guildPanelHarness=previousHarnessValue;}
}
test('길드 판매창의 중복 조회와 세션·맵·조우 변경 뒤 늦은 목록 반영을 차단한다',async()=>{
  for(const embeddedPanelEnabled of [false,true]){
  for(const currentSessionMutation of [
    currentSessionClient=>{currentSessionClient.tokens.user_id='another';},
    currentSessionClient=>{currentSessionClient.state.generation++;},
    currentSessionClient=>{currentSessionClient.state.epoch++;},
    currentSessionClient=>{currentSessionClient.state.map.id='other-map';},
    currentSessionClient=>{currentSessionClient.state.reservation={id:'reserved'};},
    currentSessionClient=>{currentSessionClient.state.battle={id:'battle'};},
    currentSessionClient=>{currentSessionClient.state.location.id='other-channel';},
    currentSessionClient=>{currentSessionClient.state.me.id='another';},
    currentSessionClient=>{currentSessionClient.state.me.position={column:1,row:1};},
    currentSessionClient=>{currentSessionClient.state.me.battleId='battle';},
    (_,currentCleanupCallbacks)=>{currentCleanupCallbacks.forEach(currentCallbackValue=>currentCallbackValue?.());},
  ])assert.equal(await inspectGuildPanelSession(currentSessionMutation,embeddedPanelEnabled),0);
  assert.ok(await inspectGuildPanelSession(()=>{},embeddedPanelEnabled)>0);
  }
});

test('판매 영수증이 확인되면 이전 재료를 숨기고 새로고침으로 상태 조회부터 이어간다', async () => {
  const currentRequestPaths = [];
  const appliedPlayerStates = [];
  const materialCatalogPath = '/v1/game/guilds/iseulon-guild/materials';
  const materialSalesPath = '/v1/game/guilds/iseulon-guild/material-sales';
  const playerSnapshotPath = '/v1/game/state';
  let originalSaleRequest;
  let snapshotRequestCount = 0;
  const currentSessionClient = {
    tokens:{user_id:'owner'},state:{generation:1,epoch:1,map:{id:'iseulon'},me:{id:'hero',version:3,coins:30,mode:'FIELD',position:{column:1,row:1}}},
    async request(currentRequestPath, currentRequestBody) {
      currentRequestPaths.push(currentRequestPath);
      if (currentRequestPath === '/v1/game/main-events') return {serverTime:4,playerVersion:3,entries:[]};
      if (currentRequestPath === materialCatalogPath) return {playerVersion:this.state.me.version,policyVersion:1,maximumQuantity:5,
        items:[{materialId:'herb',quantity:3,unitPriceP:2,nameTranslations:{ko:'약초',en:'Herb'}}]};
      if (currentRequestPath.endsWith('/material-quote?materialId=herb&quantity=1')) return {
        playerVersion:3, policyVersion:1,maximumQuantity:5,materialId:'herb',quantity:1,unitPriceP:2,totalPriceP:2,
      };
      if (currentRequestPath === materialSalesPath) {
        originalSaleRequest = currentRequestBody;
        throw new TypeError('응답 유실');
      }
      if (currentRequestPath === '/v1/game/guild-sales/'+originalSaleRequest.requestId) {
        return {...originalSaleRequest,facilityId:'iseulon-guild',completedAt:100,totalPriceP:2,saleId:'11111111-1111-4111-8111-111111111111'};
      }
      assert.equal(currentRequestPath,playerSnapshotPath);
      snapshotRequestCount++;
      if (snapshotRequestCount === 1) throw new Error('상태 조회 실패');
      return {...this.state,me:{...this.state.me,version:snapshotRequestCount === 2 ? 3 : 4}};
    },
    accept(nextPlayerState) {this.state=nextPlayerState;appliedPlayerStates.push(nextPlayerState.me.version);},
  };
  const previousPanelHarness = globalThis.guildPanelHarness;
  const savedHookValues = [];
  const pendingPanelEffects = [];
  let currentHookIndex = 0;
  globalThis.guildPanelHarness = {
    useState(initialHookValue) {
      const currentHookSlot = currentHookIndex++;
      if (!(currentHookSlot in savedHookValues)) savedHookValues[currentHookSlot] = initialHookValue;
      return [savedHookValues[currentHookSlot], nextHookValue => {savedHookValues[currentHookSlot]=nextHookValue;}];
    },
    useRef(initialHookValue) {return savedHookValues[currentHookIndex++] ??= {current:initialHookValue};},
    useEffect(currentPanelEffect) {const currentHookSlot = currentHookIndex++; if (!(currentHookSlot in savedHookValues)) {savedHookValues[currentHookSlot]=true;pendingPanelEffects.push(currentPanelEffect);}},
  };
  function renderTradePanel() {
    currentHookIndex = 0;
    return GuildTradePanel({gameSessionClient:currentSessionClient,currentFacilityIdentifier:'iseulon-guild',actionsAreDisabled:false,embeddedPanelEnabled:true});
  }
  function findTradeSelection(currentTreeNode) {
    if (currentTreeNode?.type === 'select') return currentTreeNode;
    return [currentTreeNode?.props?.children].flat(Infinity).filter(currentChildNode=>currentChildNode?.props)
      .map(findTradeSelection).find(Boolean);
  }
  const finishPendingRequests = () => new Promise(resolvePendingRequests=>setImmediate(resolvePendingRequests));
  async function clickTradeButton(currentButtonLabel) {
    const selectedTradeButton = findPanelButton(renderTradePanel(), currentButtonLabel);
    assert.ok(selectedTradeButton && !selectedTradeButton.props.disabled,currentButtonLabel);
    selectedTradeButton.props.onClick();
    await finishPendingRequests();
  }
  try {
    renderTradePanel();
    for (const currentPanelEffect of pendingPanelEffects) currentPanelEffect();
    await finishPendingRequests();
    findTradeSelection(renderTradePanel()).props.onChange({currentTarget:{value:'herb'}});
    assert.match(JSON.stringify(renderTradePanel()), /guild.saleEstimateWithBalance2-32/);
    await clickTradeButton('guild.maximum');
    assert.match(JSON.stringify(renderTradePanel()), /guild.saleEstimateWithBalance6-36/);
    currentSessionClient.state.me.version++;
    assert.doesNotMatch(JSON.stringify(renderTradePanel()), /guild.saleEstimateWithBalance/);
    assert.match(JSON.stringify(renderTradePanel()), /guild.refreshBalance/);
    assert.match(JSON.stringify(renderTradePanel()), /guild.planSale/);
    currentSessionClient.state.me.version--;
    assert.doesNotMatch(JSON.stringify(renderTradePanel()), /guild.refreshBalance/);
    findTradeSelection(renderTradePanel()).props.onChange({currentTarget:{value:'herb'}});
    await clickTradeButton('guild.quote');
    assert.match(JSON.stringify(renderTradePanel()), /약초|Herb/);
    assert.match(JSON.stringify(renderTradePanel()), /guild.afterSale2/);
    assert.match(JSON.stringify(renderTradePanel()), /guild.saleBalance30-32/);
    assert.doesNotMatch(JSON.stringify(renderTradePanel()), /guild.saleEstimateWithBalance/);
    await clickTradeButton('journal.refresh');
    assert.equal(findTradeSelection(renderTradePanel()).props.value,'herb');
    assert.ok(!findPanelButton(renderTradePanel(),'guild.confirm'));
    assert.equal(currentRequestPaths.includes(materialSalesPath),false);
    await clickTradeButton('guild.quote');
    currentSessionClient.state.me.version++;
    assert.doesNotMatch(JSON.stringify(renderTradePanel()), /guild.saleBalance/);
    currentSessionClient.state.me.version--;
    await clickTradeButton('guild.closeQuote');
    assert.ok(!findPanelButton(renderTradePanel(),'guild.confirm'));
    assert.equal(currentRequestPaths.includes(materialSalesPath),false);
    await clickTradeButton('guild.quote');
    await clickTradeButton('guild.confirm');
    assert.ok(!findPanelButton(renderTradePanel(),'guild.closeQuote'));
    assert.doesNotMatch(JSON.stringify(renderTradePanel()), /guild.afterSale/);
    assert.doesNotMatch(JSON.stringify(renderTradePanel()), /guild.saleBalance/);
    await clickTradeButton('guild.retry');
    assert.equal(findTradeSelection(renderTradePanel()), undefined);
    await clickTradeButton('journal.refresh');
    assert.deepEqual(appliedPlayerStates, []);
    await clickTradeButton('journal.refresh');
    assert.deepEqual(appliedPlayerStates, [4]);
    assert.equal(currentRequestPaths.filter(currentRequestPath=>currentRequestPath===materialSalesPath).length,1);
    assert.deepEqual(currentRequestPaths.slice(-4),[playerSnapshotPath,playerSnapshotPath,playerSnapshotPath,materialCatalogPath]);
    assert.equal(findTradeSelection(renderTradePanel()).props.value,'');
  } finally {globalThis.guildPanelHarness=previousPanelHarness;}
});

const refreshedQuotes = ['sameStock','stockChanged','priceChanged','laterVersion'];
for (const variant of [...refreshedQuotes,'oldCatalog','short','last','reserved','enough','completed','legacy','offline','stale','story','storyLegacy','swap','quantity','cancel','generation','version','multiple','pending','mismatch','lateFailure']) {
 test('타 도시 의뢰 재료 매각과 응답 유실 복구 '+variant, async () => {
  const delayed = ['swap','quantity','cancel','generation','version','pending','lateFailure'].includes(variant);
  const reads = [];
  const available = variant==='last'?1:['enough','multiple'].includes(variant)?3:2;
  const currentRequestPaths = [];
  const appliedPlayerStates = [];
  const materialCatalogPath = '/v1/game/guilds/iseulon-guild/materials';
  const materialSalesPath = '/v1/game/guilds/iseulon-guild/material-sales';
  const playerSnapshotPath = '/v1/game/state';
  let originalSaleRequest;
  let snapshotRequestCount = 0;
  const currentSessionClient = {
    tokens:{user_id:'owner'},state:{generation:1,epoch:1,map:{id:'iseulon'},me:{coins:5,openWorldOnly:variant==='storyLegacy'?undefined:variant!=='story',id:'hero',version:3,mode:'FIELD',position:{column:1,row:1}}},
    async request(currentRequestPath, currentRequestBody) {
      currentRequestPaths.push(currentRequestPath);
      if (currentRequestPath === '/v1/game/main-events') {
        if (variant === 'offline') throw new Error('offline');
        if (variant === 'legacy') return {};
        const completed = variant === 'completed';
        const npc = {id:'npc',name:'NPC',cityId:'other',facilityId:'other-bookshop'};
        const entry = {eventId:'test',title:'Delivery',acceptedAt:1,completedAt:completed?2:null,
          moneyP:5,status:completed?'COMPLETED':'ACCEPTED',materialsSufficient:!completed && available>=2,
          giver:{...npc,id:'giver',cityId:'iseulon'},receiver:npc,
          items:[{itemId:'herb',required:2,owned:available,nameTranslations:{ko:'약초',en:'Herb'}}]};
        if (variant==='mismatch') entry.items[0].owned++;
        const entries = variant==='multiple' ? [entry,{...entry,eventId:'second'}] : [entry];
        const page = {serverTime:4,playerVersion:variant==='stale'?2:3,entries};
        if (delayed) return new Promise((resolve,reject)=>reads.push({finish:()=>resolve(page),reject}));
        return page;
      }
      if (variant==='oldCatalog' && currentRequestPath===materialCatalogPath &&
          currentRequestPaths.filter(path=>path===materialCatalogPath).length===1)
        return {playerVersion:2,policyVersion:1,maximumQuantity:5,items:[]};
      if (variant==='laterVersion' && currentRequestPath===materialCatalogPath && this.state.me.version===4) this.state.me.version++;
      if (currentRequestPath === materialCatalogPath) return {playerVersion:this.state.me.version,policyVersion:1,maximumQuantity:5,
        items:[{materialId:'ore',quantity:2,unitPriceP:2,nameTranslations:{ko:'광석',en:'Ore'}},{materialId:'herb',quantity:variant==='stockChanged' && this.state.me.version===4 ? 1 : available,
          unitPriceP:variant==='priceChanged' && this.state.me.version===4 ? 3 : 2,
          ...(variant==='reserved' ? {totalQuantity:5,rawBatches:[
            {batchId:'protected',source:'parcel',version:1,quantity:2,protected:true,reservedQuantity:0,availableQuantity:0},
            {batchId:'partial',source:'parcel',version:1,quantity:3,protected:false,reservedQuantity:1,availableQuantity:2},
          ]} : {}),nameTranslations:{ko:'약초',en:'Herb'}}]};
      if (currentRequestPath.includes('/material-quote?')) {
        const query = new URL(currentRequestPath,'https://example.org').searchParams;
        const quantity = Number(query.get('quantity'));
        const playerVersion=this.state.me.version;
        return {playerVersion,policyVersion:1,maximumQuantity:5,materialId:query.get('materialId'),
          quantity,unitPriceP:2,totalPriceP:2*quantity};
      }
      if (currentRequestPath === materialSalesPath) {
        originalSaleRequest = currentRequestBody;
        throw new TypeError('응답 유실');
      }
      if (currentRequestPath === '/v1/game/guild-sales/'+originalSaleRequest.requestId) {
        return {...originalSaleRequest,facilityId:'iseulon-guild',completedAt:100,totalPriceP:2,saleId:'11111111-1111-4111-8111-111111111111'};
      }
      assert.equal(currentRequestPath,playerSnapshotPath);
      snapshotRequestCount++;
      if (snapshotRequestCount === 1) throw new Error('상태 조회 실패');
      return {...this.state,me:{...this.state.me,version:snapshotRequestCount === 2 ? 3 : 4}};
    },
    accept(nextPlayerState) {this.state=nextPlayerState;appliedPlayerStates.push(nextPlayerState.me.version);},
  };
  const previousPanelHarness = globalThis.guildPanelHarness;
  const savedHookValues = [];
  const pendingPanelEffects = [];
  let currentHookIndex = 0;
  globalThis.guildPanelHarness = {
    formatPlan,
    useState(initialHookValue) {
      const currentHookSlot = currentHookIndex++;
      if (!(currentHookSlot in savedHookValues)) savedHookValues[currentHookSlot] = initialHookValue;
      return [savedHookValues[currentHookSlot], nextHookValue => {savedHookValues[currentHookSlot]=nextHookValue;}];
    },
    useRef(initialHookValue) {return savedHookValues[currentHookIndex++] ??= {current:initialHookValue};},
    useEffect(currentPanelEffect) {const currentHookSlot = currentHookIndex++; if (!(currentHookSlot in savedHookValues)) {savedHookValues[currentHookSlot]=true;pendingPanelEffects.push(currentPanelEffect);}},
  };
  function renderTradePanel() {
    currentHookIndex = 0;
    return GuildTradePanel({gameSessionClient:currentSessionClient,currentFacilityIdentifier:'iseulon-guild',actionsAreDisabled:false,embeddedPanelEnabled:true});
  }
  function findTradeSelection(currentTreeNode) {
    if (currentTreeNode?.type === 'select') return currentTreeNode;
    return [currentTreeNode?.props?.children].flat(Infinity).filter(currentChildNode=>currentChildNode?.props)
      .map(findTradeSelection).find(Boolean);
  }
  const finishPendingRequests = () => new Promise(resolvePendingRequests=>setImmediate(resolvePendingRequests));
  async function clickTradeButton(currentButtonLabel) {
    const selectedTradeButton = findPanelButton(renderTradePanel(), currentButtonLabel);
    assert.ok(selectedTradeButton && !selectedTradeButton.props.disabled,currentButtonLabel);
    selectedTradeButton.props.onClick();
    await finishPendingRequests();
  }
  try {
    renderTradePanel();
    for (const currentPanelEffect of pendingPanelEffects) currentPanelEffect();
    await finishPendingRequests();
    findTradeSelection(renderTradePanel()).props.onChange({currentTarget:{value:'herb'}});
    assert.equal(JSON.stringify(renderTradePanel()).includes('workshop.useHerb'),
      currentSessionClient.state.me.openWorldOnly === true);
    if (['enough','story','storyLegacy'].includes(variant)) {
      const beforeEdits=currentRequestPaths.length;
      input(renderTradePanel(),true).props.onInput({currentTarget:{value:String(5 + available * 2 + 1)}});
      assert.match(JSON.stringify(renderTradePanel()), /목표까지 1P 부족.*Shortfall 1 P/);
      input(renderTradePanel(),true).props.onInput({currentTarget:{value:'9'}});
      assert.match(JSON.stringify(renderTradePanel()), /2개 판매 시 예상 보유금 9P.*Target met/);
      assert.equal(input(renderTradePanel()).props.value,1);
      currentSessionClient.state.me.version++;
      assert.equal(input(renderTradePanel(),true).props.disabled,true);
      assert.equal(input(renderTradePanel(),true).props.value,'9');
      assert.equal(findPanelButton(renderTradePanel(),'guild.applyQuantity'),null);
      currentSessionClient.state.me.version--;
      await clickTradeButton('guild.applyQuantity');
      assert.equal(input(renderTradePanel()).props.value,2);
      await clickTradeButton('−');
      assert.equal(currentRequestPaths.length,beforeEdits);
    }
    if (refreshedQuotes.includes(variant)) currentSessionClient.state.me.version=4;
    await clickTradeButton('guild.quote');
    if (variant==='oldCatalog'){
      assert.equal(currentRequestPaths.filter(path=>path===materialCatalogPath).length,2);
      assert.ok(findPanelButton(renderTradePanel(),'guild.confirm'));
      return;
    }
    if (refreshedQuotes.includes(variant)) {
      assert.equal(currentRequestPaths.filter(path=>path===materialCatalogPath).length,2);
      assert.equal(currentRequestPaths.includes(materialSalesPath),false);
      assert.equal(!!findPanelButton(renderTradePanel(),'guild.confirm'),variant==='sameStock');
      return;
    }
    const visible = () => JSON.stringify(renderTradePanel(), (key,value)=>key==='__'?undefined:value);
    function input(node, targetBalanceInput=false) {
      if (node?.type==='input' && (node.props.max===undefined)===targetBalanceInput) return node;
      return [node?.props?.children].flat(Infinity).filter(child=>child?.props).map(child=>input(child,targetBalanceInput)).find(Boolean);
    }
    const shown = key=>visible().includes('guild.'+key);
    if (variant==='enough') {
      assert.ok(!shown('keepDelivery'));
      const beforeEdits = currentRequestPaths.length;
      assert.ok(findPanelButton(renderTradePanel(),'−').props.disabled);
      await clickTradeButton('+');
      assert.equal(input(renderTradePanel()).props.value,2);
      assert.ok(!shown('confirm'));
      await clickTradeButton('−');
      assert.equal(input(renderTradePanel()).props.value,1);
      await clickTradeButton('guild.maximum');
      assert.equal(input(renderTradePanel()).props.value,3);
      assert.ok(findPanelButton(renderTradePanel(),'+').props.disabled);
      assert.ok(findPanelButton(renderTradePanel(),'guild.maximum').props.disabled);
      assert.equal(currentRequestPaths.length,beforeEdits);
      await clickTradeButton('guild.quote');
      assert.ok(shown('deliveryRisk') && !shown('deliveryEnough'));
      const requestCount = currentRequestPaths.length;
      await clickTradeButton('guild.keepDelivery');
      assert.equal(input(renderTradePanel()).props.value,1);
      assert.equal(currentRequestPaths.length,requestCount);
      assert.ok(!shown('confirm') && !shown('keepDelivery'));
      await clickTradeButton('guild.quote');
      assert.ok(!shown('deliveryRisk') && shown('deliveryEnough'));
    } else {
      assert.ok(!shown('deliveryEnough'));
    }
    assert.ok(!shown('keepDelivery'));
    if (delayed) {
      assert.ok(shown('checkingDelivery') && !shown('checkDelivery') && !shown('deliveryRisk'));
      assert.equal(findPanelButton(renderTradePanel(),'guild.confirm').props.disabled,false);
      if (variant==='pending') {
        await clickTradeButton('guild.confirm');
        const requestId = originalSaleRequest.requestId;
        reads[0].finish();
        await finishPendingRequests();
        assert.ok(!shown('deliveryRisk') && !shown('checkingDelivery'));
        await clickTradeButton('guild.retry');
        assert.ok(requestId && currentRequestPaths.includes('/v1/game/guild-sales/'+requestId));
        assert.equal(currentRequestPaths.filter(path=>path===materialSalesPath).length,1);
        return;
      }
      if (variant==='version') currentSessionClient.state.me.version++;
      else if (variant==='generation') currentSessionClient.state.generation++;
      else if (variant==='quantity') {
        input(renderTradePanel()).props.onInput({currentTarget:{value:'2'}});
      } else findTradeSelection(renderTradePanel()).props.onChange({currentTarget:{value:variant==='swap'?'ore':variant==='cancel'?'':'herb'}});
      assert.ok(!shown('checkingDelivery') && !shown('deliveryRisk'));
      const renewed = ['swap','quantity','lateFailure'].includes(variant);
      if (renewed) {
        await clickTradeButton('guild.quote');
        reads[1].finish();
        await finishPendingRequests();
      }
      const expected = variant==='quantity'||variant==='lateFailure';
      assert.equal(shown('deliveryRisk'),expected);
      assert.ok(!shown('deliveryEnough'));
      if (variant==='lateFailure') reads[0].reject(new Error('late'));
      else reads[0].finish();
      await finishPendingRequests();
      assert.equal(shown('deliveryRisk'),expected);
      assert.ok(!shown('deliveryEnough'));
      assert.ok(!shown('checkingDelivery') && !shown('checkDelivery'));
      assert.ok(!currentRequestPaths.includes(materialSalesPath));
      return;
    }
    assert.equal(visible().includes('guild.deliveryRisk'),['short','last','reserved','multiple','story','storyLegacy'].includes(variant));
    assert.equal(visible().includes('guild.checkDelivery'),['offline','legacy','stale','mismatch'].includes(variant));
    findTradeSelection(renderTradePanel()).props.onChange({currentTarget:{value:''}});
    assert.ok(!shown('deliveryRisk') && !shown('deliveryEnough'));
    assert.equal(currentRequestPaths.includes(materialSalesPath),false);
    findTradeSelection(renderTradePanel()).props.onChange({currentTarget:{value:'herb'}});
    await clickTradeButton('guild.quote');
    await clickTradeButton('guild.confirm');
    assert.ok(!shown('deliveryRisk') && !shown('deliveryEnough'));
    await clickTradeButton('guild.retry');
    assert.equal(findTradeSelection(renderTradePanel()), undefined);
    await clickTradeButton('journal.refresh');
    assert.deepEqual(appliedPlayerStates, []);
    await clickTradeButton('journal.refresh');
    assert.deepEqual(appliedPlayerStates, [4]);
    assert.equal(currentRequestPaths.filter(currentRequestPath=>currentRequestPath===materialSalesPath).length,1);
    assert.deepEqual(currentRequestPaths.slice(-4),[playerSnapshotPath,playerSnapshotPath,playerSnapshotPath,materialCatalogPath]);
    assert.ok(findTradeSelection(renderTradePanel()));
  } finally {globalThis.guildPanelHarness=previousPanelHarness;}
});
}
