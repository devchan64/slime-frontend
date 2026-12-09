import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {build} from 'esbuild';
import {TextClient} from '../scripts/text-client-core.mjs';

test('실제 두 HTTP 서버에서 GUI와 텍스트의 게임 세션 요청이 기존 인증 주소로 전달되지 않는다',async()=>{
 const currentReceivedRequests=[];
 async function startTestService(currentServiceName){
  const currentHttpServer=createServer((currentRequest,currentResponse)=>{
   currentReceivedRequests.push({service:currentServiceName,path:currentRequest.url});
   currentRequest.resume();
   currentResponse.setHeader('content-type','application/json');
   if(currentRequest.url.endsWith('/fail/resolve')){
    currentResponse.statusCode=503;
    currentResponse.end(JSON.stringify({code:'STORAGE_UNAVAILABLE',message:'검증용 인증 장애'}));
   }else currentResponse.end(JSON.stringify({ok:true}));
  });
  await new Promise(currentResolveCallback=>currentHttpServer.listen(0,'127.0.0.1',currentResolveCallback));
  return {server:currentHttpServer,origin:`http://127.0.0.1:${currentHttpServer.address().port}`};
 }
 const currentGameService=await startTestService('game');
 const currentIdentityService=await startTestService('identity');
 try{
  const currentBrowserBundle=await build({entryPoints:['src/client/api.ts'],bundle:true,write:false,format:'esm',platform:'node',
   define:{'import.meta.env':JSON.stringify({VITE_API_BASE_URL:currentGameService.origin,VITE_IDENTITY_API_BASE_URL:currentIdentityService.origin})},
   plugins:[{name:'locale-test',setup(currentBuildContext){
    currentBuildContext.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'locale',namespace:'test'}));
    currentBuildContext.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const getLocale=()=>"ko";'}));
   }}]});
  const {Client}=await import(`data:text/javascript;base64,${Buffer.from(currentBrowserBundle.outputFiles[0].text).toString('base64')}`);
  for(const currentServiceClient of [new Client(),new TextClient(currentGameService.origin,{identityBaseUrl:currentIdentityService.origin})]){
   for(const currentAuthPath of ['session','me','logout']){
    await currentServiceClient.request('/v1/auth/'+currentAuthPath,{});
    assert.deepEqual(currentReceivedRequests.at(-1),{service:'game',path:'/v1/auth/'+currentAuthPath});
   }
   await currentServiceClient.request('/v1/characters/me',{});
   assert.deepEqual(currentReceivedRequests.at(-1),{service:'game',path:'/v1/characters/me'});
   await currentServiceClient.request('/v1/sessions/heartbeat',{});
   assert.deepEqual(currentReceivedRequests.at(-1),{service:'game',path:'/v1/sessions/heartbeat'});
   const currentRequestsBeforeFailure=currentReceivedRequests.length;
   await assert.rejects(currentServiceClient.request('/v1/auth/operations/fail/resolve',{}));
   assert.equal(currentReceivedRequests.length,currentRequestsBeforeFailure+1);
   assert.equal(currentReceivedRequests.at(-1).service,'game');
  }
 }finally{
  await Promise.all([currentGameService,currentIdentityService].map(currentServiceRecord=>new Promise(currentResolveCallback=>currentServiceRecord.server.close(currentResolveCallback))));
 }
});

test('기존 게임 API만 치환한 브라우저 번들도 별도 인증 설정 없이 초기화된다',async()=>{
 const currentBrowserBundle=await build({entryPoints:['src/client/api.ts'],bundle:true,write:false,format:'iife',platform:'browser',globalName:'TestClientModule',
  define:{'import.meta.env.VITE_API_BASE_URL':'""'},logLevel:'silent',plugins:[{name:'locale-test',setup(currentBuildContext){
   currentBuildContext.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'locale',namespace:'test'}));
   currentBuildContext.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const getLocale=()=>"ko";'}));
  }}]});
 const {runInNewContext}=await import('node:vm');
 const currentBrowserContext={};
 runInNewContext(currentBrowserBundle.outputFiles[0].text,currentBrowserContext);
 assert.equal(typeof currentBrowserContext.TestClientModule.Client,'function');
});
