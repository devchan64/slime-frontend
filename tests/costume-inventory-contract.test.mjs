import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentBuildResult=await build({entryPoints:['src/client/costumeInventory.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {parseCostumeInventory,matchesCostumeEquipResult}=await import(`data:text/javascript;base64,${Buffer.from(currentBuildResult.outputFiles[0].text).toString('base64')}`);
const currentInventoryFixture={playerVersion:3,defaultCostumeId:'default',entries:[{costumeId:'default',version:1,designId:'default',designVersion:1,source:'shop',acquiredAt:100,nameTranslations:{ko:'기본',en:'Default'},descriptionTranslations:{ko:'획득 당시 설명',en:'Acquired description'}}]};
for(const currentSourceKind of ['shop','parcel'])test(`${currentSourceKind} 획득 기록과 당시 정의를 보존한다`,()=>{
 const currentInventoryData=structuredClone(currentInventoryFixture);currentInventoryData.entries[0].source=currentSourceKind;
 assert.deepEqual(parseCostumeInventory(currentInventoryData),currentInventoryData);
});
test('미등록 획득 경로와 내부 거래 ID 노출을 거절한다',()=>{
 for(const currentInvalidPatch of [{source:'drop'},{source:''},{source:null},{purchaseId:'private-id'},{parcelId:'private-id'}]){
  const currentInventoryData=structuredClone(currentInventoryFixture);Object.assign(currentInventoryData.entries[0],currentInvalidPatch);
  assert.throws(()=>parseCostumeInventory(currentInventoryData));
 }
});

test('착용 확정에는 원 요청과 같은 플레이어·세대·외형 및 한 번 증가한 버전이 필요하다',()=>{
 const originalEquipRequest={requestId:'request-1',expectedVersion:4,costumeId:'default'};
 const originalPlayerSession={playerId:'hero',generation:1,epoch:2,mode:'FIELD'};
 const acceptedEquipResult={
  ok:true,requestId:'request-1',playerId:'hero',kind:'costume',version:5,epoch:2,cursor:7,
  state:{generation:1,epoch:2,cursor:7,me:{mode:'FIELD',id:'hero',version:5,
   costumeAppearance:{costumeId:'default',costumeVersion:1,designId:'default',designVersion:1}}},
 };
 const matchesOriginalRequest=result=>matchesCostumeEquipResult(result,originalEquipRequest,originalPlayerSession);
 assert.equal(matchesOriginalRequest(acceptedEquipResult),true);
 assert.equal(matchesOriginalRequest({requestId:'request-1',state:acceptedEquipResult.state}),true);
 for(const conflictingResultFields of [{ok:false},{kind:'move'},{requestId:'other'},{playerId:'other'},{version:6},{cursor:8},{epoch:3}]){
  assert.equal(matchesOriginalRequest({...acceptedEquipResult,...conflictingResultFields}),false);
 }
 for(const alterReceivedState of [
  state=>state.generation++,state=>state.epoch++,state=>state.me.mode='LOBBY',state=>state.me.id='other',
  state=>state.me.version--,state=>state.me.version++,state=>state.me.costumeAppearance.costumeId='other',
  state=>state.me.costumeAppearance.designVersion++,state=>delete state.me.costumeAppearance,
 ]){
  const modifiedEquipResult=structuredClone(acceptedEquipResult);
  alterReceivedState(modifiedEquipResult.state);
  assert.equal(matchesOriginalRequest({requestId:'request-1',state:modifiedEquipResult.state}),false);
 }
});
