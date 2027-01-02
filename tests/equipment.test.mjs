import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const equipmentModuleBuild = await build({entryPoints:['src/client/equipment.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {brokenEquipmentHint,equipmentMaximum,LOADOUT_SLOT_NAMES,ACCESSORY_SLOTS,preferredEquipmentSlot,fitsEquipmentSlot,compareEquipment,loadRepairCandidates,refreshEquipmentSnapshot,parseEquipmentInventory,mergeEquipmentInventoryPages,formatEquipmentItemName} = await import(`data:text/javascript;base64,${Buffer.from(equipmentModuleBuild.outputFiles[0].text).toString('base64')}`);
function createEquipmentResponse() {
  return {serverTime:100,playerVersion:2,knownEquipmentWeightG:1400,nextCursor:null,slots:{},items:[{
    instanceId:'00000000-0000-0000-0000-000000000001',definitionId:'iron-longsword',definitionVersion:1,stateVersion:1,
    nameTranslations:{ko:'철 롱소드',en:'Iron Longsword'},description:'철 롱소드 설명',slot:'main_hand',equippedSlot:null,reserved:false,
    currentDurability:80,maxDurability:80,weightG:1400,statBonus:{attackFlat:2,defenseFlat:0},
  }]};
}
test('장착 목록과 내구도 0을 그대로 보존한다',()=>{
  const currentInventoryPage = createEquipmentResponse();
  currentInventoryPage.items[0].currentDurability=0;
  currentInventoryPage.items[0].equippedSlot='main_hand';
  currentInventoryPage.slots.main_hand=structuredClone(currentInventoryPage.items[0]);
  assert.deepEqual(parseEquipmentInventory(currentInventoryPage),currentInventoryPage);
});
test('잘못된 내구도·버전·무게·번역·슬롯·예약을 거절한다',()=>{
  for(const invalidInstancePatch of [{currentDurability:81},{maxDurability:-1},{weightG:true},{stateVersion:0},
    {definitionVersion:1.5},{nameTranslations:{ko:'철 롱소드'}},{equippedSlot:'feet'},
    {reserved:true,equippedSlot:'main_hand'},{statBonus:{attackFlat:-1,defenseFlat:0}},{slot:'unknown'}]) {
    const currentInventoryPage=createEquipmentResponse();
    Object.assign(currentInventoryPage.items[0],invalidInstancePatch);
    assert.throws(()=>parseEquipmentInventory(currentInventoryPage),/장비/);
  }
});
test('중복 ID와 잘못된 페이지·슬롯 참조를 거절한다',()=>{
  const currentInventoryPage=createEquipmentResponse();
  currentInventoryPage.items.push(structuredClone(currentInventoryPage.items[0]));
  assert.throws(()=>parseEquipmentInventory(currentInventoryPage),/중복/);
  for(const invalidPagePatch of [{serverTime:NaN},{playerVersion:true},{knownEquipmentWeightG:-1},{nextCursor:'bad'},
    {slots:[]},{items:null},{slots:{feet:createEquipmentResponse().items[0]}}]) {
    assert.throws(()=>parseEquipmentInventory({...createEquipmentResponse(),...invalidPagePatch}),/장비|장착/);
  }
});

test('장비 페이지는 같은 버전과 요청 커서에서만 합치고 원본을 보존한다', () => {
  const previousInventoryPage = createEquipmentResponse();
  previousInventoryPage.nextCursor = previousInventoryPage.items[0].instanceId;
  const receivedInventoryPage = createEquipmentResponse();
  receivedInventoryPage.items[0].instanceId = '00000000-0000-0000-0000-000000000002';
  const mergedInventoryPage = mergeEquipmentInventoryPages(previousInventoryPage, receivedInventoryPage, previousInventoryPage.nextCursor);
  assert.equal(mergedInventoryPage.items.length, 2);
  assert.equal(mergedInventoryPage.nextCursor, null);
  assert.equal(previousInventoryPage.items.length, 1);
  assert.equal(receivedInventoryPage.items.length, 1);
  assert.equal(mergeEquipmentInventoryPages(previousInventoryPage, receivedInventoryPage), receivedInventoryPage);
});

test('페이지 간 상태 변경·중복·잘못된 커서·첫 페이지 누락은 합치지 않는다', () => {
  const previousInventoryPage = createEquipmentResponse();
  previousInventoryPage.nextCursor = previousInventoryPage.items[0].instanceId;
  const receivedInventoryPage = createEquipmentResponse();
  const requestedPageCursor = previousInventoryPage.nextCursor;
  assert.throws(() => mergeEquipmentInventoryPages(previousInventoryPage, receivedInventoryPage, requestedPageCursor), {key:'equipment.inventoryChanged'});
  receivedInventoryPage.items[0].instanceId = '00000000-0000-0000-0000-000000000002';
  receivedInventoryPage.playerVersion++;
  assert.throws(() => mergeEquipmentInventoryPages(previousInventoryPage, receivedInventoryPage, requestedPageCursor), {key:'equipment.inventoryChanged'});
  receivedInventoryPage.playerVersion--;
  assert.throws(() => mergeEquipmentInventoryPages(previousInventoryPage, receivedInventoryPage, receivedInventoryPage.items[0].instanceId), {key:'equipment.inventoryChanged'});
  assert.throws(() => mergeEquipmentInventoryPages(null, receivedInventoryPage, requestedPageCursor), {key:'equipment.inventoryChanged'});
});

test('중량 AP 하한 0과 서버 미리보기를 검증하고 잘못된 응답을 거절한다',()=>{
 const currentInventoryPage=createEquipmentResponse();
 const currentApSummary={policyVersion:1,totalWeightG:40000,baseMaxAp:4,penaltyAp:4,effectiveMaxAp:0};
 Object.assign(currentInventoryPage,{actionPoints:currentApSummary,equipActionPoints:{[currentInventoryPage.items[0].instanceId]:currentApSummary},unequipActionPoints:{}});
 assert.equal(parseEquipmentInventory(currentInventoryPage).actionPoints.effectiveMaxAp,0);
 for(const currentInvalidPatch of [{effectiveMaxAp:1},{penaltyAp:-1},{totalWeightG:true},{policyVersion:2}])assert.throws(()=>parseEquipmentInventory({...currentInventoryPage,actionPoints:{...currentApSummary,...currentInvalidPatch}}),/AP/);
 assert.throws(()=>parseEquipmentInventory({...currentInventoryPage,equipActionPoints:null}),/AP/);
 assert.throws(()=>parseEquipmentInventory({...currentInventoryPage,equipActionPoints:{other:currentApSummary}}),/AP/);
});

test('신규 장비 레벨과 성능 버전은 함께 검증하고 구형 이름은 보존한다',()=>{
 const currentPage=createEquipmentResponse();
 assert.equal(formatEquipmentItemName(currentPage.items[0],'ko'),'철 롱소드');
 for(const currentPatch of [{itemLevel:0,performanceVersion:1},{itemLevel:3,performanceVersion:1},{itemLevel:true,performanceVersion:1},{itemLevel:2},{performanceVersion:1},{itemLevel:2,performanceVersion:0}]){
  const currentInvalidPage=createEquipmentResponse();Object.assign(currentInvalidPage.items[0],currentPatch);assert.throws(()=>parseEquipmentInventory(currentInvalidPage),/레벨/);
 }
 Object.assign(currentPage.items[0],{itemLevel:2,performanceVersion:1});
 parseEquipmentInventory(currentPage);
 assert.equal(formatEquipmentItemName(currentPage.items[0],'ko'),'철 롱소드 · Lv.2');
 assert.equal(formatEquipmentItemName(currentPage.items[0],'en'),'Iron Longsword · Lv.2');
});

test('이전 장비와 새 롱소드가 각각 같은 등록 아이콘을 사용한다', async () => {
  const currentIconModule = await build({
    entryPoints: ['src/ui/BagItemIcon.tsx'], bundle: true, write: false, format: 'esm',
    platform: 'node', jsx: 'automatic', jsxImportSource: 'preact',
    define: {'import.meta.url': JSON.stringify(new URL('../src/ui/BagItemIcon.tsx', import.meta.url).href)},
  });
  const {BagItemIcon} = await import(`data:text/javascript;base64,${Buffer.from(currentIconModule.outputFiles[0].text).toString('base64')}`);
  for (const [currentWeaponIdentifier, previousWeaponIdentifier] of [
    ['training-longsword', 'training-sword'], ['iron-longsword', 'iron-sword'],
  ]) {
    const currentIconSource = BagItemIcon({itemId: currentWeaponIdentifier, kind: 'equipment'}).props.src;
    assert.equal(currentIconSource, BagItemIcon({itemId: previousWeaponIdentifier, kind: 'equipment'}).props.src);
    assert.ok(currentIconSource.endsWith('/bag-icons/active/' + previousWeaponIdentifier + '-v1.png'));
  }
});

test('확정된 장비 변경은 같은 플레이어의 확정 버전 이상만 반영하고 조회 실패 시 상태만 재요청한다',async()=>{
  const currentCharacterState={generation:1,me:{id:'player',version:2}};
  const currentStateResponses=[
    {generation:1,me:{id:'player',version:2}},
    {generation:1,me:{id:'other',version:3}},
    {generation:2,me:{id:'player',version:3}},
    {generation:1,me:{id:'player',version:4}},
  ];
  const currentRequestPaths=[],acceptedPlayerVersions=[];
  const gameSessionClient={state:currentCharacterState,request:async currentRequestPath=>{
    currentRequestPaths.push(currentRequestPath);
    return currentStateResponses.shift();
  },accept:currentPlayerState=>acceptedPlayerVersions.push(currentPlayerState.me.version)};
  for(let currentAttemptNumber=0;currentAttemptNumber<3;currentAttemptNumber++){
    await assert.rejects(refreshEquipmentSnapshot(gameSessionClient,3,()=>true),/equipment.syncFailed/);
  }
  assert.equal(await refreshEquipmentSnapshot(gameSessionClient,3,()=>true),true);
  assert.equal(await refreshEquipmentSnapshot(gameSessionClient,3,()=>false),false);
  assert.deepEqual(acceptedPlayerVersions,[4]);
  assert.deepEqual(currentRequestPaths,Array(4).fill('/v1/game/state'));
});

test('공방 수리 목록은 같은 버전의 서로 다른 개체만 모으고 위치 변경 시 다음 요청을 멈춘다',async()=>{
  const firstInventoryPage=createEquipmentResponse();
  firstInventoryPage.nextCursor=firstInventoryPage.items[0].instanceId;
  firstInventoryPage.items[0].currentDurability=50;
  const secondInventoryPage=createEquipmentResponse();
  secondInventoryPage.items[0].instanceId='00000000-0000-0000-0000-000000000002';
  for(const currentPageCase of ['valid','duplicate','version','moved']){
    const currentRequestPaths=[];
    let currentSessionMatches=true;
    const currentRepairRequest=loadRepairCandidates({request:async currentRequestPath=>{
      currentRequestPaths.push(currentRequestPath);
      if(currentPageCase==='moved')currentSessionMatches=false;
      if(currentRequestPaths.length===1)return firstInventoryPage;
      if(currentPageCase==='duplicate')return {...firstInventoryPage,nextCursor:null};
      if(currentPageCase==='version')return {...secondInventoryPage,playerVersion:3};
      return secondInventoryPage;
    }},()=>currentSessionMatches,2);
    if (currentPageCase === 'valid') {
      const candidates = await currentRepairRequest;
      assert.deepEqual(candidates.map(item => item.id), [firstInventoryPage.nextCursor]);
      assert.equal(candidates[0].repairItem.instanceId, candidates[0].id);
      assert.equal(candidates[0].repairItem.currentDurability, 50);
      assert.equal(candidates[0].repairItem.maxDurability, firstInventoryPage.items[0].maxDurability);
    }
    else if(currentPageCase==='moved')assert.deepEqual(await currentRepairRequest,[]);
    else await assert.rejects(currentRepairRequest,/inventoryChanged/);
    assert.deepEqual(currentRequestPaths,currentPageCase==='moved'?['/v1/game/equipment']:
      ['/v1/game/equipment','/v1/game/equipment?after=00000000-0000-0000-0000-000000000001']);
  }
});

test('내구도 소진 장비는 교체 전후 공격과 방어 보너스에서 제외한다',()=>{
  const old={currentDurability:0,statBonus:{attackFlat:5,defenseFlat:1}};
  const next={currentDurability:1,statBonus:{attackFlat:7,defenseFlat:2}};
  assert.deepEqual(compareEquipment(next,old),{attack:'+7',defense:'+2'});
  assert.deepEqual(compareEquipment(old,next),{attack:'-7',defense:'-2'});
  assert.deepEqual(compareEquipment(next,{...old,currentDurability:1}),{attack:'+2',defense:'+1'});
});

test('중량 감점 후 최소 AP를 적용하고 잘못된 하한을 거부한다',()=>{
  const summary={policyVersion:1,totalWeightG:2000,baseMaxAp:3,penaltyAp:4,minimumEffectiveAp:1,effectiveMaxAp:1};
  const page={...createEquipmentResponse(),actionPoints:summary,equipActionPoints:{},unequipActionPoints:{}};
  assert.equal(parseEquipmentInventory(page).actionPoints.effectiveMaxAp,1);
  assert.throws(()=>parseEquipmentInventory({...page,actionPoints:{...summary,minimumEffectiveAp:-1}}),/AP/);
});

test('장비 목록이 요청 커서를 그대로 돌려주면 원본을 보존하고 재요청을 막는다', () => {
  const previousInventoryPage = createEquipmentResponse();
  const requestedPageCursor = previousInventoryPage.items[0].instanceId;
  previousInventoryPage.nextCursor = requestedPageCursor;
  const receivedInventoryPage = createEquipmentResponse();
  receivedInventoryPage.items[0].instanceId = '00000000-0000-0000-0000-000000000002';
  receivedInventoryPage.nextCursor = requestedPageCursor;
  assert.throws(() => mergeEquipmentInventoryPages(previousInventoryPage, receivedInventoryPage, requestedPageCursor),
    {key:'equipment.inventoryChanged'});
  assert.equal(previousInventoryPage.items.length, 1);
});

test('망토, 장화, 지식 도구는 네 액세서리 칸 어디에나 장착할 수 있다',()=>{
  assert.deepEqual(LOADOUT_SLOT_NAMES,['main_hand','body','accessory_1','accessory_2','accessory_3','accessory_4']);
  for(const slot of ACCESSORY_SLOTS) {
    assert.equal(fitsEquipmentSlot('body',slot),false);
    assert.equal(fitsEquipmentSlot('main_hand',slot),false);
    for(const category of ['back','feet','tool','accessory']) {
      const page=createEquipmentResponse();
      const item=Object.assign(page.items[0],{slot:category,equippedSlot:slot});
      page.slots[slot]=item;
      assert.deepEqual(parseEquipmentInventory(page),page);
      assert.equal(preferredEquipmentSlot(item,page.slots),slot);
      assert.equal(preferredEquipmentSlot({...item,equippedSlot:null},{accessory_1:item}),'accessory_2');
    }
  }
});

test('장비 페이지 병합 후에도 네 칸의 교체 AP를 보존하고 누락된 응답은 거절한다',()=>{
  const first=createEquipmentResponse();
  first.items[0].slot='tool';
  first.nextCursor=first.items[0].instanceId;
  const id=first.items[0].instanceId;
  const preview={policyVersion:1,totalWeightG:100,baseMaxAp:10,penaltyAp:1,effectiveMaxAp:9};
  first.accessoryActionPoints={[id]:Object.fromEntries(ACCESSORY_SLOTS.map(slot=>[slot,preview]))};
  const next={...createEquipmentResponse(), items:[],accessoryActionPoints:{}};
  const merged=mergeEquipmentInventoryPages(parseEquipmentInventory(first),next,first.nextCursor);
  assert.deepEqual(merged.accessoryActionPoints,first.accessoryActionPoints);
  delete first.accessoryActionPoints[id].accessory_4;
  assert.throws(()=>parseEquipmentInventory(first));
});

test('월드 장비는 소수 AP와 필요 감량을 보존하고 감량으로 해결되지 않는 경우를 구분한다', () => {
  const page = createEquipmentResponse();
  const basic = {cost:3, missingBaseHundredths:0, maximumWeightG:19999, reduceWeightG:0};
  const preserve = {cost:4, missingBaseHundredths:0, maximumWeightG:9999, reduceWeightG:5000};
  const budget = {gramsPerAp:10000, baseHundredths:450, effectiveHundredths:350, basic, preserve};
  page.actionPoints = {policyVersion:1,totalWeightG:14999,baseMaxAp:4,penaltyAp:1,effectiveMaxAp:3,worldAttackBudget:budget};
  page.equipActionPoints = {};
  page.unequipActionPoints = {};
  assert.equal(equipmentMaximum(parseEquipmentInventory(page).actionPoints), 3.5);
  preserve.reduceWeightG = 4999;
  assert.throws(() => parseEquipmentInventory(page), /AP/);
  Object.assign(page.actionPoints, {baseMaxAp:3,effectiveMaxAp:2});
  Object.assign(budget, {baseHundredths:399,effectiveHundredths:299,
    basic:{cost:3,missingBaseHundredths:0,maximumWeightG:9999,reduceWeightG:5000},
    preserve:{cost:4,missingBaseHundredths:1}});
  assert.equal(equipmentMaximum(parseEquipmentInventory(page).actionPoints), 2.99);
  budget.preserve.maximumWeightG = 0;
  assert.throws(() => parseEquipmentInventory(page), /AP/);
});

test('소진 장비는 공방 수리 가능 여부에 따라 해제와 교체를 구분한다', () => {
  const sword = {...createEquipmentResponse().items[0], currentDurability: 0};
  assert.equal(brokenEquipmentHint(sword), 'equipment.repairWorkshop');
  assert.equal(brokenEquipmentHint({...sword, equippedSlot:'main_hand'}), 'equipment.repairUnequip');
  assert.equal(brokenEquipmentHint({...sword, equippedSlot:'main_hand', maxDurability:1}), 'equipment.repairWornOut');
  assert.equal(brokenEquipmentHint({...sword, maxDurability:1}), 'equipment.repairWornOut');
  assert.equal(brokenEquipmentHint({...sword, reserved:true}), undefined);
  assert.equal(brokenEquipmentHint({...sword, currentDurability:1}), undefined);
});

test('수리 후 내구도가 늘어나는 장비만 공방에 표시한다', async()=>{
  for (const currentDurability of [18,19,20]) {
    const inventoryResponse = createEquipmentResponse();
    Object.assign(inventoryResponse.items[0], {currentDurability,maxDurability:20});
    const repairCandidates = await loadRepairCandidates({request:async()=>inventoryResponse},()=>true,2);
    assert.equal(repairCandidates.length,currentDurability===18?1:0);
  }
});
