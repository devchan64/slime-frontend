import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {parsePack,formatMessage} from '../src/i18n/catalog.mjs';

const currentModuleBuild=await build({
  entryPoints:['src/ui/WorkshopPanel.tsx'],bundle:true,write:false,format:'esm',platform:'node',
  jsx:'automatic',jsxImportSource:'preact',loader:{'.css':'empty'},
  plugins:[{name:'workshop-panel-hooks',setup(currentBuildContext){
    currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportValue=>({path:currentImportValue.path,namespace:'workshop-test'}));
    currentBuildContext.onLoad({filter:/.*/,namespace:'workshop-test'},currentImportValue=>({loader:'js',contents:currentImportValue.path==='preact/hooks'?`
      export const useState=value=>globalThis.workshopTestHooks.useState(value);
      export const useRef=value=>globalThis.workshopTestHooks.useRef(value);
      export const useEffect=callback=>globalThis.workshopTestHooks.useEffect(callback);
    `:`export const useTranslation=()=>({t:(key,values)=>globalThis.workshopTestHooks.translate(key,values),locale:'ko'});`}));
  }}],
});
const {WorkshopPanel}=await import('data:text/javascript;base64,'+Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64'));
const currentWorkshopPath='/v1/game/workshops/iseulon-workshop/';
const availableProductId='woven-cloth';
const requestedProductId='clean-bandage';
const consumableCatalogSuffix='catalog?kind=consumable';
const materialCatalogSuffix='catalog?kind=material';

test('부족한 직물 제작법은 현재 목록에서만 선택하며 견적과 결제를 전송하지 않는다',async()=>{
  const previousWorkshopHooks=globalThis.workshopTestHooks;
  const storedHookValues=[];
  const pendingWorkshopEffects=[];
  const recordedWorkshopRequests=[];
  let currentHookIndex=0;
  function preserveHookSlot(initialHookValue){
    const currentHookSlot=currentHookIndex++;
    if(!(currentHookSlot in storedHookValues)) storedHookValues[currentHookSlot]=initialHookValue;
    return currentHookSlot;
  }
  globalThis.workshopTestHooks={
    useState(initialHookValue){
      const currentHookSlot=preserveHookSlot(initialHookValue);
      return [storedHookValues[currentHookSlot],nextHookValue=>storedHookValues[currentHookSlot]=nextHookValue];
    },
    useRef(initialHookValue){return storedHookValues[preserveHookSlot({current:initialHookValue})];},
    useEffect(currentEffectCallback){pendingWorkshopEffects.push(currentEffectCallback);},
    translate(currentMessageKey,currentMessageValues){return currentMessageKey==='workshop.clothSource'?currentMessageKey+currentMessageValues.count:currentMessageKey;},
  };
  const currentGameClient={
    tokens:{user_id:'owner'},state:{generation:1,epoch:1,map:{id:'iseulon'},me:{id:'hero',version:1,mode:'FIELD',openWorldOnly:true,position:{column:1,row:1}}},
    async request(currentRequestPath,currentRequestBody){
      recordedWorkshopRequests.push([currentRequestPath,currentRequestBody]);
      const currentNameTranslations={ko:'직물',en:'Cloth'};
      if(currentRequestPath===currentWorkshopPath+consumableCatalogSuffix)
        return {items:[{id:requestedProductId,name:'붕대',englishName:'Bandage',
          materialSlots:[{slotId:'water',source:'inventory_material',requiredQuantity:1,defaultMaterialId:'clean-water',
            choices:[{materialId:'clean-water',grade:null,nameTranslations:currentNameTranslations,ownedQuantity:1}]}],
          batchSlots:[{materialId:availableProductId,requiredQuantity:1,nameTranslations:currentNameTranslations,choices:[]}]}]};
      if(currentRequestPath===currentWorkshopPath+materialCatalogSuffix)
        return {items:[{id:availableProductId,name:'직물',englishName:'Cloth'}]};
      return {playerVersion:1,serverTime:1,nextCursor:null,entries:[]};
    },
  };
  function renderWorkshopNodes(){
    currentHookIndex=0;
    const currentPanelNodes=[];
    function visitPanelNode(currentPanelNode){
      if(!currentPanelNode?.props)return;
      currentPanelNodes.push(currentPanelNode);
      for(const currentChildNode of [currentPanelNode.props.children].flat(Infinity))visitPanelNode(currentChildNode);
    }
    visitPanelNode(WorkshopPanel({gameSessionClient:currentGameClient,currentFacilityIdentifier:'iseulon-workshop',actionsAreDisabled:false,embeddedPanelEnabled:true}));
    return currentPanelNodes;
  }
  const finishWorkshopRequests=()=>new Promise(resolveWorkshopRequests=>setImmediate(resolveWorkshopRequests));
  try{
    renderWorkshopNodes();
    for(const currentWorkshopEffect of pendingWorkshopEffects)currentWorkshopEffect();
    await finishWorkshopRequests();
    renderWorkshopNodes().find(currentPanelNode=>currentPanelNode.props.children==='workshop.consumable').props.onClick();
    await finishWorkshopRequests();
    renderWorkshopNodes().find(currentPanelNode=>currentPanelNode.type==='select').props.onChange({currentTarget:{value:requestedProductId}});
    const currentRecipeNodes=renderWorkshopNodes();
    assert.ok(currentRecipeNodes.some(currentPanelNode=>currentPanelNode.props.children==='workshop.clothSource1'));
    const openRecipeButton=currentRecipeNodes.find(currentPanelNode=>currentPanelNode.props.children==='workshop.openClothRecipe');
    recordedWorkshopRequests.length=0;
    openRecipeButton.props.onClick();
    openRecipeButton.props.onClick();
    await finishWorkshopRequests();
    assert.equal(renderWorkshopNodes().find(currentPanelNode=>currentPanelNode.type==='select').props.value,availableProductId);
    assert.deepEqual(recordedWorkshopRequests,[[currentWorkshopPath+'contracts?kind=material',undefined],[currentWorkshopPath+materialCatalogSuffix,undefined]]);
  }finally{globalThis.workshopTestHooks=previousWorkshopHooks;}
});

test('한영 직물 수량과 젤리 의뢰별 원물 수량을 구별한다',async()=>{
  for(const currentLocaleCode of ['ko','en']){
    const currentMessagePack=parsePack(await readFile('src/i18n/locales/'+currentLocaleCode+'/workshop.yaml','utf8'),currentLocaleCode);
    assert.match(formatMessage(currentMessagePack.clothSource,{count:3}),/3.*2/);
    assert.match(currentMessagePack.useProteinJelly,/1.*2/);
    assert.match(currentMessagePack.useProteinJelly, /슬라임 푸딩.*몬스터 유인향|Slime Pudding.*Monster Incense/);
  }
});

test('여러 배치의 가용 수량만 합산하고 실과 직물을 구분한다',async()=>{
  const guideModuleBuild=await build({entryPoints:['src/client/materialUseGuide.ts'],bundle:true,write:false,format:'esm'});
  const {missingWorkshopBatchCount,materialUseMessage,hasGuildSaleGuide}=await import(
    'data:text/javascript;base64,'+Buffer.from(guideModuleBuild.outputFiles[0].text).toString('base64'));
  for(const [availableBatchCounts,expectedMissingCount] of [[[],3],[[1],2],[[1,1],1],[[1,2],0],[[4],0]]){
    const currentBatchSlot={requiredQuantity:1,choices:availableBatchCounts.map(ownedQuantity=>({ownedQuantity}))};
    assert.equal(missingWorkshopBatchCount(currentBatchSlot,3),expectedMissingCount);
  }
  for(const currentThreadId of ['reed-thread-low','rabbit-thread-low']){
    assert.equal(materialUseMessage(currentThreadId,true),'workshop.useThread');
    assert.equal(hasGuildSaleGuide(currentThreadId),false);
  }
  assert.equal(materialUseMessage('protein-jelly',false),undefined);
  assert.equal(materialUseMessage('missing-material',true),undefined);
});

test('공방 신규 품목 여섯 종은 견적 전에 한영 효과와 조건을 제공한다', async () => {
  const productEffectBundle = await build({
    entryPoints: ['src/client/inventoryDescription.ts'], bundle: true, write: false, format: 'esm',
  });
  const {workshopProductEffect} = await import('data:text/javascript;base64,' +
    Buffer.from(productEffectBundle.outputFiles[0].text).toString('base64'));
  for (const [productIdentifier, koreanEffectPattern, englishEffectPattern] of [
    ['dissection-knife', /획득률은 그대로/, /Drop rates are unchanged/],
    ['slime-pudding', /HP를 3/, /3 HP/],
    ['reed-boots', /갈대밭/, /reed beds/],
    ['camp-tarp', /분당 HP/, /per minute/],
    ['monster-incense', /선공 몬스터/, /aggressive monsters/],
    ['starlight-scope', /정찰 거리/, /scouting range/],
  ]) {
    assert.match(workshopProductEffect(productIdentifier, 'ko'), koreanEffectPattern);
    assert.match(workshopProductEffect(productIdentifier, 'en'), englishEffectPattern);
  }
  for(const id of ['clean-bandage','gel-ration','trail-biscuit','salt-broth','cooling-wrap','herb-poultice',
    'trail-chalk','scent-sachet','moth-lamp','slime-pudding','monster-incense']){
    for(const locale of ['ko','en']) assert.ok(workshopProductEffect(id,locale),id);
  }
  assert.equal(workshopProductEffect('unknown', 'en'), undefined);
});
