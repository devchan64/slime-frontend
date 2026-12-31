import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentModuleBuild=await build({entryPoints:['src/client/substituteHunt.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {parseSubstituteHuntCatalog,parseSubstituteHuntReceipt}=await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
const currentQuoteRecord={policyVersion:1,encounterId:'passive',encounterCatalogVersion:1,speciesId:'slime',monsterReferenceVersion:2,csp:8,enemyCount:2,fpCost:16};
const currentCatalogRecord={playerVersion:3,fp:50,encounters:[{...currentQuoteRecord,skillVariantId:null,nameTranslations:{ko:'슬라임',en:'Slime'},eligible:true,available:true,unavailableReason:null}]};
const currentReceiptRecord={ok:true,kind:'substitute_hunt',requestId:'request',substituteHunt:{...currentQuoteRecord,dropCatalogVersion:2,dissectionPolicyVersion:1,materials:[],fpConsumed:16,fpRemaining:34,playerVersion:4}};
test('비용·번역·빈 드롭 영수증을 검증한다',()=>{assert.deepEqual(parseSubstituteHuntCatalog(currentCatalogRecord),currentCatalogRecord);assert.deepEqual(parseSubstituteHuntReceipt(currentReceiptRecord,'request','passive'),currentReceiptRecord);});
test('중복 조우·비용 불일치·잘못된 실행 자격을 거절한다',()=>{for(const currentEntryPatch of [{fpCost:1},{eligible:false},{nameTranslations:{ko:'슬라임'}},{available:true,unavailableReason:'FIRST_HUNT_REQUIRED'}])assert.throws(()=>parseSubstituteHuntCatalog({...currentCatalogRecord,encounters:[{...currentCatalogRecord.encounters[0],...currentEntryPatch}]}));assert.throws(()=>parseSubstituteHuntCatalog({...currentCatalogRecord,encounters:[...currentCatalogRecord.encounters,...currentCatalogRecord.encounters]}));});
test('다른 요청·대상 및 잘못된 차감·재료 응답을 거절한다',()=>{assert.throws(()=>parseSubstituteHuntReceipt(currentReceiptRecord,'other','passive'));assert.throws(()=>parseSubstituteHuntReceipt(currentReceiptRecord,'request','aggro'));for(const currentResultPatch of [{fpConsumed:0},{fpRemaining:-1},{materials:[{materialId:'jelly',quantity:0}]}])assert.throws(()=>parseSubstituteHuntReceipt({...currentReceiptRecord,substituteHunt:{...currentReceiptRecord.substituteHunt,...currentResultPatch}},'request','passive'));});

test('목록의 0 CSP만 보류하고 원본·기존 유료 견적·영수증 검증을 보존한다',()=>{
 const entry=currentCatalogRecord.encounters[0];
 const zero={...entry,encounterId:'trial',csp:0,fpCost:0};
 const catalog=(...encounters)=>parseSubstituteHuntCatalog({...currentCatalogRecord,encounters});
 const parsed=catalog(zero,entry);
 assert.deepEqual(parsed.encounters[0],{...zero,available:false,unavailableReason:'HUNT_COST_PENDING'});
 assert.equal(zero.available,true);
 assert.deepEqual(parsed.encounters[1],entry);
 assert.throws(()=>catalog(zero,zero));
 for(const patch of [{csp:-1,fpCost:-2},{csp:1},{fpCost:1},{enemyCount:0},{eligible:false},{unavailableReason:'HUNT_COST_PENDING'}]){
  assert.throws(()=>catalog(entry,{...zero,...patch}));
 }
 const substituteHunt={...currentReceiptRecord.substituteHunt,csp:0,fpCost:0,fpConsumed:0};
 assert.throws(()=>parseSubstituteHuntReceipt({...currentReceiptRecord,substituteHunt},'request','passive'));
});

test('정책 2는 조우 전체에 최소 1 FP를 적용하며 구판의 곱셈식을 분리한다',()=>{
 const minimumHuntQuote={...currentCatalogRecord.encounters[0],policyVersion:2,csp:0,fpCost:1};
 for(const currentEnemyCount of [1,2,8]){
  const minimumHuntEntry={...minimumHuntQuote,enemyCount:currentEnemyCount};
  const minimumHuntCatalog={...currentCatalogRecord,fp:1,encounters:[minimumHuntEntry]};
  assert.equal(parseSubstituteHuntCatalog(minimumHuntCatalog).encounters[0].available,true);
  assert.throws(()=>parseSubstituteHuntCatalog({...minimumHuntCatalog,fp:0}));
  const minimumHuntReceipt={...currentReceiptRecord,substituteHunt:{...currentReceiptRecord.substituteHunt,...minimumHuntEntry,fpConsumed:1,fpRemaining:0}};
  assert.deepEqual(parseSubstituteHuntReceipt(minimumHuntReceipt,'request','passive'),minimumHuntReceipt);
  for(const invalidHuntPatch of [{csp:-1},{enemyCount:0},{fpCost:0},{fpCost:2},{policyVersion:1},{policyVersion:3}]){
   assert.throws(()=>parseSubstituteHuntCatalog({...minimumHuntCatalog,encounters:[{...minimumHuntEntry,...invalidHuntPatch}]}));
   assert.throws(()=>parseSubstituteHuntReceipt({...minimumHuntReceipt,substituteHunt:{...minimumHuntReceipt.substituteHunt,...invalidHuntPatch}},'request','passive'));
  }
 }
});
