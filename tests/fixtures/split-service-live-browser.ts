import {Client} from '../../src/client/api';
const currentTestContext=(globalThis as any).__SLIME_SPLIT_CONTEXT__;
const currentOriginalFetch=window.fetch.bind(window);
const currentRequestRecords:{origin:string;path:string}[]=[];
const currentGameClient=new Client();
let currentSocketConnected=false;
currentGameClient.onStatus=currentReadyStatus=>{currentSocketConnected=currentReadyStatus;};
window.fetch=async(currentRequestInput,currentRequestOptions)=>{
 const currentRequestAddress=new URL(String(currentRequestInput),location.href);
 if(currentRequestAddress.href==='https://fixture.invalid/oauth2/token'){
  const form=currentRequestOptions?.body;
  if(!(form instanceof URLSearchParams))throw new Error('토큰 요청 형식 오류');
  const grant=currentTestContext.grants.shift();
  assertBrowserCondition(form.get('grant_type')===grant.type && form.get('client_id')===currentTestContext.clientId,'발급 요청 불일치');
  if(grant.type==='authorization_code'){
   assertBrowserCondition(form.get('code')===grant.code && form.get('code_verifier')===grant.verifier,'인가 코드 불일치');
   assertBrowserCondition(form.get('redirect_uri')===location.origin+'/auth/callback','콜백 주소 불일치');
  }else assertBrowserCondition(form.get('refresh_token')==='test-refresh','갱신 토큰 불일치');
  return Response.json({access_token:grant.token,refresh_token:'test-refresh',expires_in:currentTestContext.grants.length===2?1:1800});
 }
 if(currentRequestAddress.pathname.startsWith('/v1/'))currentRequestRecords.push({origin:currentRequestAddress.origin,path:currentRequestAddress.pathname});
 return currentOriginalFetch(currentRequestInput,currentRequestOptions);
};
function assertBrowserCondition(currentCondition:unknown,currentFailureMessage:string){if(!currentCondition)throw new Error(currentFailureMessage);}
async function waitSocketConnection(){
 const currentDeadlineTime=performance.now()+10000;
 while(!currentSocketConnected&&performance.now()<currentDeadlineTime)await new Promise(currentResolveCallback=>setTimeout(currentResolveCallback,50));
 assertBrowserCondition(currentSocketConnected,'게임 WebSocket 연결 실패');
}
(async()=>{try{
 if(currentTestContext.rejectOrigin){
  let currentCorsRejected=false;
  try{await currentGameClient.request('/v1/auth/session',{},'POST',currentTestContext.grants[0].token);}catch(currentFailureError){currentCorsRejected=currentFailureError instanceof TypeError;}
  assertBrowserCondition(currentCorsRejected,'허용되지 않은 origin의 세션 시작 요청이 차단되지 않았습니다.');
 }else{
  assertBrowserCondition(await currentGameClient.loginWithCognito(currentTestContext.exchangeRequests.shift()),'로그인 실패');
  await waitSocketConnection();
  await currentGameClient.command('/v2/players/me',{nickname:'분리브라우저모험가'});
  await currentGameClient.command('/v1/world/enter');
  const currentPlayerBefore=structuredClone(currentGameClient.state!.me);
  const currentGenerationBefore=currentGameClient.state!.generation;
  assertBrowserCondition(currentPlayerBefore.guildMembership?.certificateStatus==='ISSUED','기본 길드 자격증 누락');
  await currentGameClient.request('/v1/sessions/heartbeat',{});
  const deadline=performance.now()+10000;
  while(currentTestContext.grants.length===2 && performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,50));
  assertBrowserCondition(currentTestContext.grants.length===1,'토큰 갱신 누락');
  await currentGameClient.request('/v1/sessions/heartbeat',{});
  const currentPreviousToken=currentGameClient.tokens!.access_token;
  assertBrowserCondition(await currentGameClient.logout(),'로그아웃 실패');
  const currentRevokedResponse=await fetch(currentTestContext.gameOrigin+'/v1/game/state',{headers:{Authorization:'Bearer '+currentPreviousToken},redirect:'error'});
  assertBrowserCondition(currentRevokedResponse.status===401,'로그아웃한 토큰 재사용');
  assertBrowserCondition(await currentGameClient.loginWithCognito(currentTestContext.exchangeRequests.shift()),'재로그인 실패');
  await waitSocketConnection();
  assertBrowserCondition(currentGameClient.state!.generation===currentGenerationBefore+2,'세대 전환 누락');
  for(const currentFieldName of ['id','name','coins','cp','sp','bag','skills','guildMembership'] as const)
   assertBrowserCondition(JSON.stringify(currentGameClient.state!.me[currentFieldName])===JSON.stringify(currentPlayerBefore[currentFieldName]),'플레이어 보존 실패: '+currentFieldName);
  assertBrowserCondition(!JSON.stringify(currentGameClient.state).includes('priceIndexBasisPoints'),'내부 물가지수 노출');
 }
 for(const currentRequestRecord of currentRequestRecords)
  assertBrowserCondition(currentRequestRecord.origin===currentTestContext.gameOrigin,'요청 대상 불일치');
 currentGameClient.disconnect();
 await currentOriginalFetch('/test-result',{method:'POST',body:JSON.stringify({status:'PASS',requestCount:currentRequestRecords.length})});
}catch(currentFailureError){currentGameClient.disconnect();await currentOriginalFetch('/test-result',{method:'POST',body:JSON.stringify({status:'FAIL',message:String(currentFailureError)})});}})();
