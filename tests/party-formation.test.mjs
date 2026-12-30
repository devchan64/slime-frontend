import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentCompiledBundle=await build({stdin:{
  contents:"export * from './src/client/partyFormation'; export {ApiError} from './src/client/response';",
  resolveDir:process.cwd(),
},bundle:true,write:false,platform:'node',format:'esm'});
const {parsePartyCandidatePage,validatePartyFormationReceipt,submitPartyFormation,ApiError}=await import(`data:text/javascript;base64,${Buffer.from(currentCompiledBundle.outputFiles[0].text).toString('base64')}`);
test('후보 응답의 도시·중복·정원을 검증한다',()=>{
 const currentPageFixture={cityId:'iseulon',playerVersion:1,serverTime:10,nextCursor:null,entries:[{playerId:'hero',name:'모험가',source:'USER',status:'AVAILABLE',cpEligible:true,remainingBorrowerSlots:3}]};
 assert.equal(parsePartyCandidatePage(currentPageFixture,'iseulon').entries.length,1);
 assert.equal(parsePartyCandidatePage({...currentPageFixture,nextCursor:'hero'},'iseulon').nextCursor,'hero');
 const playerId='7e398740-4719-42af-b883-5a04aec26dec';
 const worldPage={...currentPageFixture,nextCursor:playerId,entries:[{...currentPageFixture.entries[0],playerId}]};
 assert.equal(parsePartyCandidatePage(worldPage,'iseulon').nextCursor,playerId);
 assert.throws(()=>parsePartyCandidatePage({...worldPage,entries:[{...worldPage.entries[0],playerId:'hero-2'}],nextCursor:null},'iseulon'));
 for(const invalidCandidateCursor of ['','guild:novice','other','hero/2']){
   assert.throws(()=>parsePartyCandidatePage({...currentPageFixture,nextCursor:invalidCandidateCursor},'iseulon'));
 }
 assert.throws(()=>parsePartyCandidatePage(currentPageFixture,'iseulon','hero'));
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

test('편성 복구는 같은 세션에서 결과가 없을 때만 최초 요청으로 다시 보낸다',async()=>{
  const originalFormationCommand={action:'REMOVE',loanId:'loan',path:'/v1/game/borrowed-party/loan/remove',
    body:{requestId:'request',expectedVersion:3}};
  const storedFormationReceipt={requestId:'request',action:'REMOVE',loanId:'loan',loanIds:[],completedAt:100};
  for (const recoveryScenarioName of ['missing','moved','unrelated','malformed','confirmed']) {
    const recordedPartyRequests=[];
    let currentSessionMatches=true;
    let receiptConfirmationCount=0;
    const currentFormationPromise=submitPartyFormation({
      originalFormationCommand,shouldRecoverReceipt:true,formationSessionMatches:()=>currentSessionMatches,
      onReceiptConfirmed:()=>receiptConfirmationCount++,
      onSubmissionFailure:()=>assert.fail('조회 실패로 편성 재전송 상태를 변경했습니다.'),
      gameSessionClient:{async request(currentRequestPath,currentRequestBody){
        recordedPartyRequests.push(currentRequestPath);
        if(currentRequestPath==='/v1/game/borrowed-party-results/request'){
          if(recoveryScenarioName==='confirmed')return storedFormationReceipt;
          if(recoveryScenarioName==='malformed')return {...storedFormationReceipt,requestId:'other'};
          if(recoveryScenarioName==='moved')currentSessionMatches=false;
          throw new ApiError(recoveryScenarioName==='unrelated'?'OTHER':'PARTY_FORMATION_NOT_FOUND','없음',404);
        }
        if(currentRequestPath==='/v1/game/state')throw new Error('상태 조회 실패');
        assert.equal(currentRequestPath,'/v1/game/borrowed-party/loan/remove');
        assert.deepEqual(currentRequestBody,{requestId:'request',expectedVersion:3});
        return {receipt:storedFormationReceipt,state:{cursor:4}};
      }},
    });
    if(recoveryScenarioName==='missing')assert.deepEqual(await currentFormationPromise,{cursor:4});
    else if(recoveryScenarioName==='moved')assert.equal(await currentFormationPromise,null);
    else await assert.rejects(currentFormationPromise,/없음|편성 결과|상태 조회 실패/);
    const expectedFollowupPaths=recoveryScenarioName==='confirmed'?['/v1/game/state']:
      recoveryScenarioName==='missing'?['/v1/game/borrowed-party/loan/remove']:[];
    assert.deepEqual(recordedPartyRequests,['/v1/game/borrowed-party-results/request',...expectedFollowupPaths]);
    assert.equal(receiptConfirmationCount,expectedFollowupPaths.length);
  }
});

test('화면을 다시 그리기 전이라도 이전 버전의 후보로 새 편성을 보내지 않는다',async()=>{
  const submittedPartyBodies=[];
  for (const currentPlayerVersion of [5,6]) {
    await submitPartyFormation({
      originalFormationCommand:{path:'/v2/game/guilds/city/party-members',action:'ADD',
        body:{requestId:'request',expectedVersion:5,playerId:'hero'}},
      shouldRecoverReceipt:false,formationSessionMatches:()=>true,
      onReceiptConfirmed:()=>{},onSubmissionFailure:()=>assert.fail('요청 실패'),
      gameSessionClient:{state:{me:{version:currentPlayerVersion}},async request(currentRequestPath,currentRequestBody){
        submittedPartyBodies.push(currentRequestBody);
        return {state:{cursor:1},receipt:{requestId:'request',action:'ADD',loanId:'loan',loanIds:['loan'],completedAt:100}};
      }},
    });
  }
  assert.deepEqual(submittedPartyBodies,[{requestId:'request',expectedVersion:5,playerId:'hero'}]);
});

test('편성 성공 응답이 잘린 경우 원래 요청을 보존하고 명시적 거절만 해제한다', async () => {
  for (const [receivedApiError, expectedUncertainResult] of [
    [new ApiError('INVALID_API_RESPONSE', '잘린 응답', 200), true],
    [new ApiError('STALE_STATE', '잘못된 버전', 409), false],
    [new ApiError('SERVER_ERROR', '서버 오류', 503), true],
    [new TypeError('연결 종료'), true],
  ]) {
    const observedFailureStates = [];
    await assert.rejects(submitPartyFormation({
      originalFormationCommand:{path:'/v1/game/borrowed-party/loan/remove',action:'REMOVE',loanId:'loan',
        body:{requestId:'request',expectedVersion:3}},
      shouldRecoverReceipt:false, formationSessionMatches:()=>true,
      onReceiptConfirmed:()=>assert.fail('영수증 누락'), onSubmissionFailure:currentFailureState=>observedFailureStates.push(currentFailureState),
      gameSessionClient:{state:{me:{version:3}}, async request(){throw receivedApiError;}},
    }), receivedApiError);
    assert.deepEqual(observedFailureStates,[expectedUncertainResult]);
  }
});

test('편성 동작과 영수증 시각·식별자를 확인한 뒤에만 완료로 판정한다',()=>{
 const validFormationReceipt={requestId:'r',action:'ADD',loanId:'loan',loanIds:['loan'],completedAt:0};
 for(const invalidReceiptFields of [
  {action:'UNKNOWN'},{completedAt:-1},{completedAt:1e20},{loanId:' ',loanIds:[' ']},
  {loanId:'loan\n',loanIds:['loan\n']},{requestId:''},
 ]){
  const receivedFormationReceipt={...validFormationReceipt,...invalidReceiptFields};
  assert.throws(()=>validatePartyFormationReceipt(receivedFormationReceipt,receivedFormationReceipt.requestId,receivedFormationReceipt.action));
 }
});
