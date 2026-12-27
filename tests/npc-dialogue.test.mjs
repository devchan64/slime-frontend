import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentCompiledBundle=await build({entryPoints:['src/client/npcDialogue.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {parseNpcDialogue}=await import(`data:text/javascript;base64,${Buffer.from(currentCompiledBundle.outputFiles[0].text).toString('base64')}`);
const currentDialogueFixture={serverTime:30,playerVersion:2,npc:{id:'npc',name:'모라',cityId:'iseulon',facilityId:'iseulon-market'},acceptedCount:0,maximumAcceptedCount:5,
 entries:[{eventId:'first',title:'첫 납품',status:'AVAILABLE',dialogue:'재료를 부탁합니다.',items:[{itemId:'protein-jelly',required:2,owned:3,nameTranslations:{ko:'단백질젤리',en:'Protein jelly'}}],moneyP:4,action:'accept',canExecute:true,blockedReasons:[],giverNpcId:'npc',receiverNpcId:'npc'}]};
test('NPC 대화의 수령·전달·완료 계약을 검증한다',()=>{
 assert.deepEqual(parseNpcDialogue(currentDialogueFixture),currentDialogueFixture);
 for(const currentStatusName of ['ACCEPTED','COMPLETED','LOCKED']){
  const currentStateFixture=structuredClone(currentDialogueFixture);
  Object.assign(currentStateFixture.entries[0],{status:currentStatusName,action:currentStatusName==='COMPLETED'?null:currentStatusName==='ACCEPTED'?'complete':'accept',
   canExecute:currentStatusName==='ACCEPTED',blockedReasons:currentStatusName==='LOCKED'?['CITIZENSHIP_REQUIRED']:[]});
  assert.equal(parseNpcDialogue(currentStateFixture).entries[0].status,currentStatusName);
 }
});
test('알 수 없는 조건·중복 항목·실행 가능 불일치·잘못된 재료는 거절한다',()=>{
 for(const mutateDialogueFixture of [
  currentFixture=>currentFixture.entries[0].blockedReasons.push('UNKNOWN'),
  currentFixture=>currentFixture.entries[0].canExecute=false,
  currentFixture=>currentFixture.entries[0].action='cancel',
  currentFixture=>currentFixture.entries.push(structuredClone(currentFixture.entries[0])),
  currentFixture=>currentFixture.entries[0].items[0].owned=-1,
  currentFixture=>currentFixture.entries[0].moneyP=true,
  currentFixture=>currentFixture.maximumAcceptedCount=0,
  currentFixture=>currentFixture.npc.expiresAt=42,
 ]){const currentInvalidFixture=structuredClone(currentDialogueFixture);mutateDialogueFixture(currentInvalidFixture);assert.throws(()=>parseNpcDialogue(currentInvalidFixture));}
});

test('선택 전달처는 수신 NPC와 일치하고 두 언어 도시명이 있어야 한다',()=>{
 const currentDetailedFixture=structuredClone(currentDialogueFixture);
 currentDetailedFixture.entries[0].destination={npcId:'npc',name:'모라',cityId:'iseulon',facilityId:'iseulon-market',cityNameTranslations:{ko:'이슬온',en:'Iseulon'}};
 assert.deepEqual(parseNpcDialogue(currentDetailedFixture),currentDetailedFixture);
 for(const mutateDestinationData of [currentDestinationData=>{currentDestinationData.npcId='other';},currentDestinationData=>{delete currentDestinationData.cityNameTranslations.en;},currentDestinationData=>{currentDestinationData.name=' ';},currentDestinationData=>{currentDestinationData.extra=true;}]){
  const currentInvalidFixture=structuredClone(currentDetailedFixture);mutateDestinationData(currentInvalidFixture.entries[0].destination);assert.throws(()=>parseNpcDialogue(currentInvalidFixture));
 }
});

test('기간 의뢰는 동일 콘텐츠의 날짜별 원장과 만료 상태를 구분한다',async()=>{
 const {parseTimedEventPage}=await import('../src/client/timed-event-validation.mjs');
 const currentTimedPage={...structuredClone(currentDialogueFixture),nextOffset:null};
 Object.assign(currentTimedPage.entries[0],{offerId:'random:2026-10-03:first',type:'random',periodId:'2026-10-03',acceptanceEndsAt:100,
  deliveryDeadline:86430,acceptedAt:null,completedAt:null,destination:{npcId:'npc',name:'모라',cityId:'iseulon',facilityId:'iseulon-market',cityNameTranslations:{ko:'이슬온',en:'Iseulon'}}});
 assert.deepEqual(parseTimedEventPage(currentTimedPage),currentTimedPage);
 const currentExpiredPage=structuredClone(currentTimedPage);currentExpiredPage.serverTime=86440;
 Object.assign(currentExpiredPage.entries[0],{acceptedAt:20,deliveryDeadline:86420,status:'EXPIRED',canExecute:false,action:null});
 assert.equal(parseTimedEventPage(currentExpiredPage).entries[0].status,'EXPIRED');
 for(const currentMutatePage of [currentPage=>currentPage.entries.push(structuredClone(currentPage.entries[0])),currentPage=>currentPage.entries[0].offerId='random:another:first',currentPage=>currentPage.entries[0].deliveryDeadline++,currentPage=>currentPage.entries[0].canExecute=true,currentPage=>currentPage.entries[0].completedAt=86421]){
  const currentInvalidPage=structuredClone(currentExpiredPage);currentMutatePage(currentInvalidPage);assert.throws(()=>parseTimedEventPage(currentInvalidPage));
 }
});

test('일반 의뢰는 만료 상태와 알려지지 않은 명령 조합을 거절한다',()=>{
 for(const status of ['EXPIRED','UNKNOWN','toString']){
  const page=structuredClone(currentDialogueFixture);
  Object.assign(page.entries[0],{status,action:null,canExecute:false});
  assert.throws(()=>parseNpcDialogue(page),/NPC 대화/);
 }
});
