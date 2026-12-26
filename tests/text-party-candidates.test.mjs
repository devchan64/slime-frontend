import test from 'node:test';
import assert from 'node:assert/strict';
import {TextClient} from '../scripts/text-client-core.mjs';
function createCandidateFixture(){
 const currentCandidate={playerId:'guild:novice',name:'초보 길드원',source:'GUILD',status:'AVAILABLE',cpEligible:true,remainingBorrowerSlots:1,costP:0,contractDays:7};
 const currentPage={cityId:'iseulon',playerVersion:1,serverTime:100,nextCursor:null,entries:[],guildEntries:[currentCandidate]};
 const currentTextClient=new TextClient('http://localhost');
 currentTextClient.tokens={user_id:'owner',access_token:'token'};
 currentTextClient.accept({protocolVersion:2,generation:1,epoch:1,cursor:0,location:{id:'iseulon'},
  map:{id:'iseulon',buildings:[{facilityId:'iseulon-guild',facilityKind:'guild',entrance:{column:1,row:1}}]},
  me:{id:'owner',version:1,mode:'FIELD',position:{column:1,row:1}}});
 currentTextClient.request=async()=>structuredClone(currentPage);
 return {currentTextClient,currentPage,currentCandidate};
}
test('길드 후보 조회 뒤 추가는 공용 명령과 영수증 검증으로 연결한다',async()=>{
 const {currentTextClient}=createCandidateFixture();
 assert.match(await currentTextClient.execute('loans candidates iseulon-guild'),/guild:novice.*무료 7일.*길드 NPC/);
 currentTextClient.request=async(currentRequestPath,currentRequestBody)=>{
  assert.equal(currentRequestPath,'/v2/game/guilds/iseulon-guild/party-members');
  assert.equal(currentRequestBody.playerId,'guild:novice');
  return {receipt:{requestId:currentRequestBody.requestId,action:'ADD',loanId:'loan',loanIds:['loan'],completedAt:100},
   state:{...currentTextClient.state,cursor:1,me:{...currentTextClient.state.me,version:2}}};
 };
 assert.match(await currentTextClient.execute('loans add iseulon-guild guild:novice'),/대여 편성 추가/);
 assert.equal(currentTextClient.partyCandidatePage,null);
});
test('미조회·오래된 조회·원격·조건 미달 후보는 전송하지 않는다',async()=>{
 const {currentTextClient,currentCandidate}=createCandidateFixture();
 await assert.rejects(currentTextClient.execute('loans add iseulon-guild guild:novice'),/먼저 조회/);
 await currentTextClient.execute('loans candidates iseulon-guild');
 currentTextClient.state.me.version++;
 await assert.rejects(currentTextClient.execute('loans add iseulon-guild guild:novice'),/먼저 조회/);
 currentTextClient.state.me.version--;
 currentTextClient.state.me.position.column=2;
 await assert.rejects(currentTextClient.execute('loans candidates iseulon-guild'),/입구/);
 currentTextClient.state.me.position.column=1;
 currentCandidate.cpEligible=false;currentCandidate.status='CP_OUT_OF_RANGE';
 await currentTextClient.execute('loans candidates iseulon-guild');
 await assert.rejects(currentTextClient.execute('loans add iseulon-guild guild:novice'),/조건/);
});
test('조회 중 변경과 잘못된 커서를 거절하고 미확정 명령 중 추가를 차단한다',async()=>{
 const {currentTextClient,currentPage}=createCandidateFixture();
 await assert.rejects(currentTextClient.execute('loans candidates iseulon-guild ../bad'));
 currentTextClient.request=async()=>{currentTextClient.state.me.version++;return currentPage;};
 await assert.rejects(currentTextClient.execute('loans candidates iseulon-guild'),/상태가 변경/);
 assert.equal(currentTextClient.partyCandidatePage,null);
 currentTextClient.pendingCommandRequest={};
 await assert.rejects(currentTextClient.execute('loans add iseulon-guild guild:novice'),/retry/);
});

test('같은 입구에서 먼저 요청한 후보 목록이 늦게 도착해도 최신 선택을 유지한다',async()=>{
 const {currentTextClient,currentPage,currentCandidate}=createCandidateFixture();
 const pendingCandidatePages=[];
 currentTextClient.request=()=>new Promise(resolve=>pendingCandidatePages.push(resolve));
 const previousCandidateList=currentTextClient.execute('loans candidates iseulon-guild');
 const latestCandidateList=currentTextClient.execute('loans candidates iseulon-guild');
 pendingCandidatePages[1](currentPage);
 await latestCandidateList;
 pendingCandidatePages[0]({...currentPage,guildEntries:[{...currentCandidate,cpEligible:false,status:'CP_OUT_OF_RANGE'}]});
 await assert.rejects(previousCandidateList,/최근/);
 assert.equal(currentTextClient.partyCandidatePage.data.entries[0].cpEligible,true);
});

test('길드 후보는 좌표 필드 순서가 바뀌어도 유지하고 전투 시작과 토큰 교체에는 폐기한다',async()=>{
 const {currentTextClient,currentPage}=createCandidateFixture();
 currentTextClient.request=async()=>{
  currentTextClient.state.me.position={row:1,column:1};
  return currentPage;
 };
 await currentTextClient.execute('loans candidates iseulon-guild');
 currentTextClient.setTokens({access_token:'new',refresh_token:'new',user_id:'owner'});
 assert.equal(currentTextClient.partyCandidatePage,null);
 currentTextClient.request=async()=>{
  currentTextClient.state.me.battleId='battle';
  return currentPage;
 };
 await assert.rejects(currentTextClient.execute('loans candidates iseulon-guild'),/상태가 변경/);
 assert.equal(currentTextClient.partyCandidatePage,null);
});

test('전투 ID가 남아 있으면 전투 본문이 없어도 후보 조회와 해제를 전송하지 않는다',async()=>{
 const {currentTextClient}=createCandidateFixture();
 currentTextClient.state.me.battleId='active';
 let receivedRequestCount=0;
 currentTextClient.request=async()=>{receivedRequestCount++;};
 await assert.rejects(currentTextClient.execute('loans candidates iseulon-guild'),/전투/);
 await assert.rejects(currentTextClient.execute('loans remove 11111111-1111-4111-8111-111111111111'),/전투/);
 assert.equal(receivedRequestCount,0);
});

test('편성 영수증이 맞아도 이전 버전이나 다른 채널 세대는 보류하고 같은 요청의 최신 상태를 적용한다',async()=>{
 const {currentTextClient}=createCandidateFixture();
 await currentTextClient.execute('loans candidates iseulon-guild');
 const submittedFormationRequests=[];
 const originalPartyState=currentTextClient.state;
 currentTextClient.request=async(currentRequestPath,currentRequestBody)=>{
  submittedFormationRequests.push(currentRequestBody);
  const currentAttemptNumber=submittedFormationRequests.length;
  return {
   receipt:{requestId:currentRequestBody.requestId,action:'ADD',loanId:'loan',loanIds:['loan'],completedAt:100},
   state:{...originalPartyState,cursor:4,epoch:currentAttemptNumber===2?99:1,
    me:{...originalPartyState.me,version:currentAttemptNumber===1?1:4}},
  };
 };
 await assert.rejects(currentTextClient.execute('loans add iseulon-guild guild:novice'),/retry/);
 assert.equal(currentTextClient.state,originalPartyState);
 await currentTextClient.execute('retry');
 assert.equal(currentTextClient.state.me.version,4);
 assert.equal(submittedFormationRequests.length,3);
 assert.deepEqual(submittedFormationRequests[2],submittedFormationRequests[0]);
});
