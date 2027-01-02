import {test} from 'node:test';
import assert from 'node:assert/strict';

test('지식 카드 보관과 영수증의 소유자·결제·소비 계약을 검증한다',async()=>{
 const {parseSkillCardInventory,validateSkillCardCommandResponse}=await import('../src/client/skill-card-validation.mjs');
 const currentCardEntry={cardId:'monster-dissection-card',definitionVersion:1,literacyRequired:1,grantsSkill:'monster_dissection',nameTranslations:{ko:'몬스터 해부 지식 카드',en:'Monster Dissection Skill Card'},learned:false,
  storage:'ACCOUNT',expiresAt:null,source:'purchase',acquiredAt:100,currentLiteracy:1};
 const currentCardResponse={playerVersion:2,cards:[currentCardEntry],catalog:[{...currentCardEntry,priceP:100,owned:true}]};
 assert.equal(parseSkillCardInventory(currentCardResponse),currentCardResponse);
 assert.equal(parseSkillCardInventory({...currentCardResponse,cards:[{...currentCardEntry,source:'developer'}]}).cards[0].source,'developer');
 const migratedCard={...currentCardEntry,source:'legacy_book',learned:true};
 assert.deepEqual(parseSkillCardInventory({playerVersion:3,cards:[migratedCard]}).cards,[migratedCard]);
 for(const currentInvalidPatch of [{expiresAt:200},{source:'unknown'},{currentLiteracy:-1},{learned:0},{cardId:12}]){
  assert.throws(()=>parseSkillCardInventory({...currentCardResponse,cards:[{...currentCardEntry,...currentInvalidPatch}]}));
 }
 const currentCommandIdentity={kind:'purchase',cardId:currentCardEntry.cardId,facilityId:'iseulon-bookshop',definitionVersion:1,priceP:100};
 const currentExpectedCommand={playerId:'hero',generation:1,epoch:1,expectedVersion:2,requestId:'00000000-0000-4000-8000-000000000001',command:currentCommandIdentity};
 const currentCommandResponse={state:{protocolVersion:2,generation:1,epoch:1,cursor:2,me:{id:'hero',version:3}},receipt:{requestId:currentExpectedCommand.requestId,command:currentCommandIdentity,
  completedAt:100,result:{cardId:currentCardEntry.cardId,priceP:100,storage:'ACCOUNT',expiresAt:null}}};
 validateSkillCardCommandResponse(currentCommandResponse,currentExpectedCommand);
 for(const conflictingResponseFields of [{ok:false},{requestId:'wrong'},{cursor:3},{version:4}]){
  assert.throws(()=>validateSkillCardCommandResponse({...currentCommandResponse,...conflictingResponseFields},currentExpectedCommand));
 }
 for(const currentMutationAction of [
  currentResponseValue=>currentResponseValue.state.epoch=99,
  currentResponseValue=>currentResponseValue.state.epoch=0,
  currentResponseValue=>currentResponseValue.state.me.version=2,
  currentResponseValue=>currentResponseValue.state.me.version=4,
  currentResponseValue=>currentResponseValue.receipt.result.priceP=99,currentResponseValue=>currentResponseValue.state.me.id='other',
  currentResponseValue=>currentResponseValue.receipt.requestId='wrong',currentResponseValue=>currentResponseValue.receipt.command.cardId='wrong']){
  const currentInvalidResponse=structuredClone(currentCommandResponse);currentMutationAction(currentInvalidResponse);
  assert.throws(()=>validateSkillCardCommandResponse(currentInvalidResponse,currentExpectedCommand));
 }
 assert.throws(()=>parseSkillCardInventory({playerVersion:2,cards:[]},{requireShopCatalog:true}));
 const currentUseIdentity={kind:'use',cardId:currentCardEntry.cardId};
 currentCommandResponse.receipt.command=currentUseIdentity;
 currentCommandResponse.receipt.result={cardId:currentCardEntry.cardId,skillId:'monster_dissection',level:0};
 currentCommandResponse.state.me.skills={monster_dissection:0};
 validateSkillCardCommandResponse(currentCommandResponse,{...currentExpectedCommand,command:currentUseIdentity,grantsSkill:'monster_dissection'});
 delete currentCommandResponse.state.me.skills.monster_dissection;
 assert.throws(()=>validateSkillCardCommandResponse(currentCommandResponse,{...currentExpectedCommand,command:currentUseIdentity,grantsSkill:'monster_dissection'}));

 const literacy = {...currentCardEntry,cardId:'literacy-card',grantsSkill:'literacy',literacyRequired:0};
 assert.equal(parseSkillCardInventory({playerVersion:3,cards:[literacy]}).cards[0].literacyRequired,0);
 assert.throws(()=>parseSkillCardInventory({playerVersion:3,cards:[{...currentCardEntry,literacyRequired:0}]}));
 const useWave={kind:'use',cardId:'flow-studies-card'};
 currentCommandResponse.receipt.command=useWave;
 currentCommandResponse.receipt.result={cardId:useWave.cardId,skillId:'flow_studies',level:0};
 const expectedWave={...currentExpectedCommand,command:useWave,grantsSkill:'flow_studies'};
 currentCommandResponse.state.me.studyChoices=[{knowledgeId:'flow_studies',targetLevel:1}];
 validateSkillCardCommandResponse(currentCommandResponse,expectedWave);
 currentCommandResponse.state.me.studyChoices[0].targetLevel=0;
 assert.throws(()=>validateSkillCardCommandResponse(currentCommandResponse,expectedWave));
});
