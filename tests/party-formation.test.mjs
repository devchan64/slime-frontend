import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentCompiledBundle=await build({entryPoints:['src/client/partyFormation.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {parsePartyCandidatePage,validatePartyFormationReceipt}=await import(`data:text/javascript;base64,${Buffer.from(currentCompiledBundle.outputFiles[0].text).toString('base64')}`);
test('후보 응답의 도시·중복·정원을 검증한다',()=>{
 const currentPageFixture={cityId:'iseulon',playerVersion:1,serverTime:10,nextCursor:null,entries:[{playerId:'hero',name:'모험가',source:'USER',status:'AVAILABLE',cpEligible:true,remainingBorrowerSlots:3}]};
 assert.equal(parsePartyCandidatePage(currentPageFixture,'iseulon').entries.length,1);
 assert.throws(()=>parsePartyCandidatePage({...currentPageFixture,entries:[{...currentPageFixture.entries[0],candidateId:'other'}]},'iseulon'));
 assert.throws(()=>parsePartyCandidatePage(currentPageFixture,'other'));
 assert.throws(()=>parsePartyCandidatePage({...currentPageFixture,entries:[...currentPageFixture.entries,...currentPageFixture.entries]},'iseulon'));
 assert.throws(()=>parsePartyCandidatePage({...currentPageFixture,entries:[{...currentPageFixture.entries[0],remainingBorrowerSlots:4}]},'iseulon'));
});
test('편성 영수증은 요청·동작·최종 목록과 일치해야 한다',()=>{
 const currentReceiptFixture={requestId:'request',action:'ADD',loanId:'loan',loanIds:['loan'],completedAt:10};
 validatePartyFormationReceipt(currentReceiptFixture,'request','ADD');
 assert.throws(()=>validatePartyFormationReceipt(currentReceiptFixture,'other','ADD'));
 assert.throws(()=>validatePartyFormationReceipt({...currentReceiptFixture,loanIds:[]},'request','ADD'));
 validatePartyFormationReceipt({...currentReceiptFixture,action:'REMOVE',loanIds:[]},'request','REMOVE','loan');
 assert.throws(()=>validatePartyFormationReceipt({...currentReceiptFixture,action:'REMOVE'},'request','REMOVE','loan'));
});

test('길드 후보를 이전 유저 목록과 구분하고 잘못된 계약을 거절한다',()=>{
 const currentGuildCandidate={playerId:'guild:novice',name:'초보 길드원',source:'GUILD',status:'AVAILABLE',cpEligible:true,remainingBorrowerSlots:1,costP:0,contractDays:7};
 const currentPageFixture={cityId:'iseulon',playerVersion:1,serverTime:10,nextCursor:null,entries:[],guildEntries:[currentGuildCandidate]};
 assert.equal(parsePartyCandidatePage(currentPageFixture,'iseulon').entries[0].source,'GUILD');
 assert.equal(parsePartyCandidatePage(currentPageFixture,'iseulon').entries[0].candidateId,'guild:novice');
 assert.throws(()=>parsePartyCandidatePage({...currentPageFixture,guildEntries:[],entries:[{...currentGuildCandidate,source:'USER'}]},'iseulon'));
 assert.equal(currentPageFixture.entries.length,0);
 assert.throws(()=>parsePartyCandidatePage({...currentPageFixture,guildEntries:[{...currentGuildCandidate,costP:1}]},'iseulon'));
 assert.throws(()=>parsePartyCandidatePage({...currentPageFixture,guildEntries:[{...currentGuildCandidate,playerId:'guild:unknown'}]},'iseulon'));
 assert.throws(()=>parsePartyCandidatePage({...currentPageFixture,guildEntries:[currentGuildCandidate,currentGuildCandidate]},'iseulon'));
});

test('신규 후보 ID는 소문자 영숫자 40자 이내 또는 길드 예약 ID만 허용한다',async()=>{
 const {resolvePartyCandidateSource}=await import('../src/client/party-candidate-validation.mjs');
 for(const id of ['Hero','abc def','hero-1','a'.repeat(41),'story:mire','loan:123','abc\n'])assert.throws(()=>resolvePartyCandidateSource(id));
 assert.equal(resolvePartyCandidateSource('a'.repeat(40)),'USER');
 assert.equal(resolvePartyCandidateSource('guild:novice'),'GUILD');
});
