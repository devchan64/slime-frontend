import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles} = await build({entryPoints:['src/client/userActivity.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {watchUserActivity}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
test('실제 입력만 전송하고 연속 입력을 병합하며 정리 후 전송하지 않는다',()=>{
 const listeners=new Map(),timers=new Map();let now=0,count=0,id=0;
 const target={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)};
 const stop=watchUserActivity(target,()=>count++,()=>now,(fn,delay)=>{timers.set(++id,{fn,delay});return id;},id=>timers.delete(id));
 assert.equal(listeners.has('mousemove'),false);
 listeners.get('pointerdown')({isTrusted:false});assert.equal(count,0);
 listeners.get('pointerdown')({isTrusted:true});assert.equal(count,1);
 now=1000;listeners.get('keydown')({isTrusted:true});listeners.get('input')({isTrusted:true});
 assert.equal(timers.size,1);assert.equal([...timers.values()][0].delay,4000);
 const pending=[...timers.values()][0].fn;now=5000;timers.clear();pending();assert.equal(count,2);
 now=6000;listeners.get('input')({isTrusted:true});const late=[...timers.values()][0].fn;
 stop();late();assert.equal(count,2);assert.equal(timers.size,0);assert.equal(listeners.size,0);
});

const bundled=await build({stdin:{contents:"export * from './src/client/api';export {fieldTravel} from './src/ui/fieldTravel';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',define:{'import.meta.env':JSON.stringify({DEV:true,VITE_COGNITO_DOMAIN:'https://login.example',VITE_COGNITO_CLIENT_ID:'web-client'})},plugins:[{name:'locale-test',setup(b){b.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'locale',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const getLocale=()=>"ko";'}));}}]});
const {Client,ApiError,fieldTravel}=await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);
test('유휴 오류는 입력 감시·연결·생존 타이머를 정리하고 자동 재접속하지 않는다',async()=>{
 const originals=Object.fromEntries(['WebSocket','document','location','setInterval','clearInterval','setTimeout','clearTimeout'].map(k=>[k,globalThis[k]]));
 const intervals=new Set(),timeouts=new Set(),listeners=new Map(),statuses=[];let id=0,ws;
 class Socket {static OPEN=1;readyState=1;sent=[];constructor(){ws=this;}send(data){this.sent.push(JSON.parse(data));}close(){this.onclose?.();}}
 try {
  Object.assign(globalThis,{WebSocket:Socket,document:{addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)},location:{href:'http://localhost/'},setInterval:()=>{intervals.add(++id);return id;},clearInterval:id=>intervals.delete(id),setTimeout:()=>{timeouts.add(++id);return id;},clearTimeout:id=>timeouts.delete(id)});
  const client=new Client();client.stopped=false;client.request=async()=>({ticket:'test'});client.accept=()=>{};client.onStatus=(ready,msg)=>statuses.push([ready,msg]);
  await client.connect();ws.onopen();ws.onmessage({data:JSON.stringify({type:'snapshot',state:{}})});
  assert.equal(intervals.size,1);assert.equal(listeners.size,3);
  listeners.get('pointerdown')({isTrusted:true});assert.deepEqual(ws.sent.at(-1),{type:'activity'});
  ws.onmessage({data:JSON.stringify({type:'error',code:'IDLE_DISCONNECTED',message:'유휴 종료',messages:{ko:'유휴 종료',en:'Idle'}})});
  assert.equal(intervals.size,0);assert.equal(listeners.size,0);assert.equal(timeouts.size,0);assert.equal(client.stopped,true);
  assert.equal(statuses.at(-1)[1].code,'IDLE_DISCONNECTED');
  await client.connect();assert.equal(timeouts.size,0);
 } finally {for(const [key,value] of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});

test('재접속은 설치된 cursor를 요청하고 복구 승인 후 연속 이벤트만 적용한다',async()=>{
 const keys=['WebSocket','document','location','setInterval','clearInterval','setTimeout','clearTimeout'];
 const originals=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 let ws,id=0;const intervals=new Set(),listeners=new Map(),applied=[];
 class Socket {static OPEN=1;readyState=1;sent=[];closed=false;constructor(){ws=this;}send(data){this.sent.push(JSON.parse(data));}close(){this.closed=true;this.onclose?.();}}
 try {
  Object.assign(globalThis,{WebSocket:Socket,document:{addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)},location:{href:'http://localhost/'},setInterval:()=>{intervals.add(++id);return id;},clearInterval:id=>intervals.delete(id),setTimeout:()=>++id,clearTimeout:()=>{}});
  const state=cursor=>({protocolVersion:2,generation:3,epoch:4,cursor,serverTime:100,me:{id:'hero'},location:{id:'map:meadow'}});
  const client=new Client();client.stopped=false;client.state=state(8);client.request=async()=>({ticket:'test',resumeSupported:true});client.onState=s=>applied.push(s.cursor);
  await client.connect();ws.onopen();
  assert.deepEqual(ws.sent[0],{ticket:'test',protocolVersion:2,resume:{generation:3,epoch:4,cursor:8}});
  ws.onmessage({data:JSON.stringify({type:'resumed',generation:3,epoch:4,cursor:8})});
  assert.deepEqual(ws.sent[1],{type:"heartbeat"});
  assert.equal(intervals.size,1);assert.equal(listeners.size,3);assert.deepEqual(applied,[]);
  ws.onmessage({data:JSON.stringify({type:'state',state:state(9)})});assert.deepEqual(applied,[9]);
  ws.onmessage({data:JSON.stringify({type:'state',state:state(11)})});assert.equal(ws.closed,true);assert.equal(client.state.cursor,9);
  await client.connect();ws.onopen();assert.equal(ws.sent[0].resume.cursor,9);
  ws.onmessage({data:JSON.stringify({type:'snapshot',state:state(11)})});assert.equal(client.state.cursor,11);
  // 서버가 이전 순번으로 복구되면 첫 전체 상태에서만 기준을 다시 잡는다.
  const townState=cursor=>({...state(cursor),map:{id:'town'},location:{id:'map:town'},
    me:{id:'hero',mode:'FIELD',position:{column:cursor,row:2},version:cursor}});
  client.accept(townState(12));
  await client.connect();ws.onopen();
  assert.equal(ws.sent[0].resume.cursor,12);
  const frame=(type,cursor)=>ws.onmessage({data:JSON.stringify({type,state:townState(cursor)})});
  frame('snapshot',8);
  assert.deepEqual(client.state.me.position,{column:8,row:2});
  frame('state',9);
  frame('snapshot',7);
  assert.equal(client.state.cursor,9);
  assert.equal(client.state.me.version,9);
  // 서버가 오류 뒤 소켓을 닫지 않아도 입력이 잠긴 채 남지 않아야 한다.
  const statuses=[];
  client.onStatus=ready=>statuses.push(ready);
  ws.onmessage({data:JSON.stringify({type:'error',code:'TEMPORARY',messages:{ko:'일시 오류',en:'Temporary error'}})});
  assert.equal(ws.closed,true);
  assert.ok(client.reconnectTimer);
  await client.connect();ws.onopen();frame('snapshot',10);
  assert.deepEqual(statuses,[false,true]);
  client.disconnect();assert.equal(intervals.size,0);
  const old=new Client();old.stopped=false;old.state=state(8);old.request=async()=>({ticket:'old'});
  await old.connect();ws.onopen();assert.deepEqual(ws.sent[0],{ticket:'old',protocolVersion:2});
  ws.onmessage({data:JSON.stringify({type:'resumed',generation:3,epoch:4,cursor:8})});assert.equal(ws.closed,true);
  old.disconnect();
 } finally {for(const [key,value] of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});

test('마지막 이벤트 유실은 heartbeat head로 발견하고 정상 지연·옛 head·종료는 재연결하지 않는다',async()=>{
 const keys=['WebSocket','document','location','setInterval','clearInterval','setTimeout','clearTimeout'];
 const originals=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 const timers=new Map();let id=0,ws;
 class Socket {static OPEN=1;readyState=1;closed=false;constructor(){ws=this;}send(){}close(){this.closed=true;this.onclose?.();}}
 try {
  Object.assign(globalThis,{WebSocket:Socket,document:{addEventListener(){},removeEventListener(){}},location:{href:'http://localhost/'},setInterval:()=>++id,clearInterval:()=>{},setTimeout:(fn,delay)=>{timers.set(++id,{fn,delay});return id;},clearTimeout:key=>timers.delete(key)});
  const state=(epoch,cursor)=>({protocolVersion:2,generation:3,epoch,cursor,serverTime:100,me:{id:'hero'},location:{id:'map:meadow'}});
  const client=new Client();client.stopped=false;client.state=state(4,8);client.request=async()=>({ticket:'test'});
  const frame=msg=>ws.onmessage({data:JSON.stringify(msg)});
  await client.connect();ws.onopen();frame({type:'snapshot',state:state(4,8)});
  frame({type:'heartbeat',epoch:4,cursor:9});assert.equal(timers.size,1);
  assert.equal([...timers.values()][0].delay,5000);
  frame({type:'heartbeat',epoch:4,cursor:9});assert.equal(timers.size,1);
  frame({type:'state',state:state(4,9)});assert.equal(timers.size,0);assert.equal(ws.closed,false);
  frame({type:'heartbeat',epoch:3,cursor:999});assert.equal(timers.size,0);
  frame({type:'heartbeat',epoch:4,cursor:8});assert.equal(timers.size,0);
  frame({type:'heartbeat',epoch:4,cursor:10});
  const lost=[...timers.values()][0];timers.clear();lost.fn();assert.equal(ws.closed,true);
  assert.equal(client.state.cursor,9);assert.equal(timers.size,1); // 마지막 적용 순번으로 재연결 예약
  client.disconnect();timers.clear();client.stopped=false;
  await client.connect();ws.onopen();frame({type:'heartbeat',epoch:5,cursor:0});
  assert.equal(timers.size,1);client.accept(state(5,0));assert.equal(timers.size,0);
  frame({type:'heartbeat',epoch:5,cursor:1});const late=[...timers.values()][0].fn;
  client.disconnect();assert.equal(timers.size,0);late();assert.equal(timers.size,0);
 } finally {for(const [key,value] of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});

test('ACK는 적용한 서버 상태만 묶어 확인하고 HTTP의 더 큰 cursor나 종료 후 콜백은 보내지 않는다',async()=>{
 const keys=['WebSocket','document','location','setInterval','clearInterval','setTimeout','clearTimeout'];
 const originals=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));let id=0,ws;const timers=new Map();
 class Socket {static OPEN=1;readyState=1;sent=[];constructor(){ws=this;}send(data){this.sent.push(JSON.parse(data));}close(){this.onclose?.();}}
 try {
  Object.assign(globalThis,{WebSocket:Socket,document:{addEventListener(){},removeEventListener(){}},location:{href:'http://localhost/'},setInterval:()=>++id,clearInterval:()=>{},setTimeout:(fn,delay)=>{timers.set(++id,{fn,delay});return id;},clearTimeout:key=>timers.delete(key)});
  const state=cursor=>({protocolVersion:2,generation:3,epoch:4,cursor,serverTime:100,me:{id:'hero'},location:{id:'map:meadow'}});
  const client=new Client();client.stopped=false;client.state=state(8);client.request=async()=>({ticket:'test',resumeSupported:true,ackSupported:true});
  const frame=msg=>ws.onmessage({data:JSON.stringify(msg)});
  await client.connect();ws.onopen();frame({type:'resumed',generation:3,epoch:4,cursor:8});
  frame({type:'state',state:state(9)});frame({type:'state',state:state(10)});
  assert.equal(timers.size,1);assert.equal([...timers.values()][0].delay,250);
  client.accept(state(15)); // HTTP 응답의 순번은 소켓 전송 확인으로 부풀리지 않는다.
  const ack=[...timers.values()][0].fn;timers.clear();ack();
  assert.deepEqual(ws.sent.at(-1),{type:'ack',epoch:4,cursor:10});
  frame({type:'state',state:state(11)});
  const late=[...timers.values()][0].fn;const before=ws.sent.length;
  client.disconnect();assert.equal(timers.size,0);late();assert.equal(ws.sent.length,before);
 } finally {for(const [key,value] of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});

test('늦은 티켓 응답·실패가 재로그인한 새 연결을 교체하거나 종료하지 않는다',async()=>{
 const keys=['WebSocket','document','location','setInterval','clearInterval','setTimeout','clearTimeout'];
 const originals=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));const sockets=[],requests=[];let id=0;
 class Socket {static OPEN=1;readyState=1;closed=false;sent=[];constructor(){sockets.push(this);}send(data){this.sent.push(JSON.parse(data));}close(){this.closed=true;this.onclose?.();}}
 try {
  Object.assign(globalThis,{WebSocket:Socket,document:{addEventListener(){},removeEventListener(){}},location:{href:'http://localhost/'},setInterval:()=>++id,clearInterval:()=>{},setTimeout:()=>++id,clearTimeout:()=>{}});
  const client=new Client();client.stopped=false;
  client.request=()=>new Promise((resolve,reject)=>requests.push({resolve,reject}));
  const old=client.connect();client.disconnect();client.stopped=false;const current=client.connect();
  requests[1].resolve({ticket:'new'});await current;const active=sockets.at(-1);active.onopen();
  requests[0].resolve({ticket:'old'});await old;
  assert.equal(sockets.length,1);assert.equal(client.socket,active);assert.equal(active.closed,false);
  const failed=client.connect();client.disconnect();client.stopped=false;const newest=client.connect();
  requests[3].resolve({ticket:'latest'});await newest;const latest=sockets.at(-1);
  requests[2].reject(new ApiError('SESSION_EXPIRED','이전 세션 종료',401));await failed;
  assert.equal(client.socket,latest);assert.equal(latest.closed,false);assert.equal(client.stopped,false);
  client.disconnect();
 } finally {for(const [key,value] of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});


for (const sessionEndCode of ['SESSION_EXPIRED','IDLE_DISCONNECTED']) {
test(`일반 명령의 ${sessionEndCode}는 재전송 없이 재로그인을 한 번 알린다`,async currentTestContext=>{
 const activeGameClient=new Client();
 activeGameClient.stopped=false;
 activeGameClient.state={me:{version:3}};
 const receivedSessionNotices=[];
 activeGameClient.onStatus=(connectionIsReady,currentStatusMessage,requiresSessionLogin)=>receivedSessionNotices.push(
   [connectionIsReady,currentStatusMessage.code,requiresSessionLogin]);
 const mockedFetchRequest=currentTestContext.mock.method(globalThis,'fetch',async()=>Response.json(
   {code:sessionEndCode,message:'세션 종료'},{status:409}));
 await assert.rejects(activeGameClient.command('/v1/game/messages',{text:'보낼 메시지'}),currentApiError=>currentApiError.code===sessionEndCode);
 assert.equal(mockedFetchRequest.mock.callCount(),1);
 assert.equal(activeGameClient.stopped,true);
 assert.deepEqual(receivedSessionNotices,[[false,sessionEndCode,true]]);
});
test(`이전 세션의 늦은 HTTP ${sessionEndCode} 오류는 새 로그인 연결을 끊지 않는다`,async()=>{
 const previous=globalThis.fetch;let resolve;
 try {
  globalThis.fetch=()=>new Promise(done=>resolve=done);
  const client=new Client();client.stopped=false;
  const old=client.request('/v1/realtime/tickets',{});
  client.disconnect();client.stopped=false;
  resolve(new Response(JSON.stringify({code:sessionEndCode,message:'유휴 종료',messages:{ko:'유휴 종료',en:'Idle'}}),
    {status:409,headers:{'Content-Type':'application/json'}}));
  await assert.rejects(old,error=>error.code===sessionEndCode);
  assert.equal(client.stopped,false);
  client.disconnect();
 } finally {globalThis.fetch=previous;}
});
}

test('이전 세션에서 진행 중인 토큰 갱신의 성공·실패는 새 세션을 변경하지 않는다',async t=>{
 const oldSet=globalThis.setTimeout,oldClear=globalThis.clearTimeout;
 const timers=new Map();let id=0;
 try {
  globalThis.setTimeout=(fn,delay)=>{timers.set(++id,{fn,delay});return id;};globalThis.clearTimeout=key=>timers.delete(key);
  for(const fail of [false,true]){
   const client=new Client();client.stopped=false;client.tokens={access_token:'old',refresh_token:'old-refresh'};
   let resolve,reject;t.mock.method(globalThis,"fetch",()=>new Promise((yes,no)=>{resolve=yes;reject=no;}));
   client.scheduleRefresh();const callback=[...timers.values()][0].fn;timers.clear();const pending=callback();
   client.disconnect();client.stopped=false;const current={access_token:'new',refresh_token:'new-refresh'};client.tokens=current;
   client.scheduleRefresh();const scheduled=[...timers.keys()];
   if(fail)reject(new ApiError('SESSION_EXPIRED','이전 세션 만료',401));else resolve({access_token:'stale',refresh_token:'stale-refresh'});
   await pending;
   assert.equal(client.tokens,current);assert.equal(client.stopped,false);assert.deepEqual([...timers.keys()],scheduled);
   client.disconnect();assert.equal(timers.size,0);
  }
 } finally {globalThis.setTimeout=oldSet;globalThis.clearTimeout=oldClear;}
});

test('정상 토큰 갱신은 한 번 재예약하고 만료와 종료된 타이머는 정리한다',async t=>{
 const oldSet=globalThis.setTimeout,oldClear=globalThis.clearTimeout;
 const timers=new Map();let id=0,calls=0;
 try {
  globalThis.setTimeout=(fn,delay)=>{timers.set(++id,{fn,delay});return id;};globalThis.clearTimeout=key=>timers.delete(key);
  const client=new Client();client.stopped=false;client.tokens={access_token:'old',refresh_token:'refresh'};
  const providerFetch=t.mock.method(globalThis,'fetch',async()=>{calls++;return Response.json({access_token:'updated',expires_in:900});});
  client.scheduleRefresh();let callback=[...timers.values()][0].fn;assert.equal([...timers.values()][0].delay,720000);timers.clear();
  await callback();assert.equal(calls,1);assert.equal(client.tokens.access_token,'updated');assert.equal(timers.size,1);
  callback=[...timers.values()][0].fn;client.disconnect();await callback();assert.equal(calls,1);assert.equal(timers.size,0);
  client.stopped=false;providerFetch.mock.mockImplementation(async()=>new Response(null,{status:400}));
  client.scheduleRefresh();callback=[...timers.values()][0].fn;timers.clear();await callback();
  assert.equal(client.stopped,true);assert.equal(timers.size,0);
 } finally {globalThis.setTimeout=oldSet;globalThis.clearTimeout=oldClear;}
});

test('겹친 로그인과 늦은 초기 스냅샷은 마지막 로그인만 설치한다',async t=>{
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 const originalLocation=globalThis.location;
 t.after(()=>{if(originalLocation===undefined)delete globalThis.location;else globalThis.location=originalLocation;});
 globalThis.location={origin:'http://localhost'};
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.equal(url,'https://login.example/oauth2/token');
  return Response.json({access_token:options.body.get('code'),refresh_token:'refresh',expires_in:900});
 });
 for(const stage of ['login','snapshot']){
  const client=new Client(),requests=[],installed=[];let connected=0;
  client.request=path=>new Promise((resolve,reject)=>requests.push({path,resolve,reject}));
  client.scheduleRefresh=()=>{};client.connect=async()=>{connected++;};client.onState=s=>installed.push(s);
  const old=client.loginWithCognito({code:'old',code_verifier:'v'.repeat(43)});
  await tick();
  if(stage==='snapshot'){requests[0].resolve({access_token:'old'});await tick();}
  const oldRequest=requests.at(-1);
  const current=client.loginWithCognito({code:'new',code_verifier:'v'.repeat(43)});await tick();const newLogin=requests.at(-1);
  newLogin.resolve({user_id:'new',generation:2});await tick();
  const newState={generation:2,me:{id:'new'}};requests.at(-1).resolve(newState);
  assert.equal(await current,true);
  oldRequest.resolve(stage==='login'?{access_token:'old'}:{generation:1,me:{id:'old'}});
  assert.equal(await old,false);
  assert.equal(client.tokens.access_token,'new');assert.equal(client.state,newState);
  assert.deepEqual(installed,[newState]);assert.equal(connected,1);client.disconnect();
 }
});

test('늦은 로그아웃 결과는 새 세션을 지우지 않고 현재 로그아웃만 완료한다',async()=>{
 const client=new Client();client.tokens={access_token:'old'};client.state={generation:1};client.stopped=false;
 let finish;client.request=()=>new Promise(resolve=>finish=resolve);
 const old=client.logout();client.disconnect();client.stopped=false;
 const state={generation:2};client.state=state;client.tokens={access_token:'new'};
 finish({ok:true});assert.equal(await old,false);
 assert.equal(client.state,state);assert.equal(client.tokens.access_token,'new');assert.equal(client.stopped,false);
 client.request=async()=>({ok:true});assert.equal(await client.logout(),true);
 assert.equal(client.tokens,null);assert.equal(client.state,null);assert.equal(client.stopped,true);
});

test('세션 변경 뒤 이전 게임 명령을 재전송하거나 늦은 결과를 적용하지 않는다',async()=>{
 for(const result of ['success','network','conflict']){
  const client=new Client();client.state={me:{id:'old',version:2}};
  const calls=[];let resolve,reject;
  client.request=(path,body)=>{calls.push({path,body});return new Promise((yes,no)=>{resolve=yes;reject=no;});};
  let applied=0;client.accept=()=>applied++;
  const pending=client.command('/v1/game/moves',{position:{column:1,row:1}});
  client.disconnect();client.state={me:{id:'new',version:2}};
  if(result==='success')resolve({state:{me:{id:'old'}}});
  else reject(result==='network'?new Error('연결 유실'):new ApiError('VERSION_CONFLICT','갱신 필요',409));
  await assert.rejects(pending,error=>error.key==='network.sessionChanged');
  assert.equal(calls.length,1);assert.equal(applied,0);assert.equal(client.state.me.id,'new');
 }
});

test('동일 세션 재시도는 같은 요청 ID를 쓰고 충돌 조회 중 세션 변경도 거절한다',async()=>{
 const client=new Client();client.state={me:{id:'a',version:2}};let calls=[],applied=[];
 client.accept=s=>applied.push(s);client.request=async(path,body)=>{calls.push(body);if(calls.length===1)throw new Error('연결 유실');return {state:{me:{id:'a'}}};};
 await client.command('/v1/game/moves',{position:{column:1,row:1}});
 assert.equal(calls.length,2);assert.equal(calls[0],calls[1]);assert.equal(applied.length,1);
 let finish;client.request=async path=>{if(path==='/v1/game/state')return new Promise(resolve=>finish=resolve);throw new ApiError('VERSION_CONFLICT','갱신 필요',409);};
 const pending=client.command('/v1/game/moves',{position:{column:2,row:1}});
 await new Promise(resolve=>setImmediate(resolve));client.disconnect();finish({me:{id:'a'}});
 await assert.rejects(pending,error=>error.key==='network.sessionChanged');assert.equal(applied.length,1);
});

test('로그아웃으로 발생한 소켓 세션 만료가 HTTP 완료 처리를 취소하지 않는다',async()=>{
 const oldSocket=globalThis.WebSocket,oldLocation=globalThis.location;
 let socket,complete;
 class Socket {constructor(){socket=this;}close(){this.closed=true;this.onclose?.();}}
 try {
  globalThis.WebSocket=Socket;globalThis.location={href:'http://localhost/'};
  const client=new Client();client.stopped=false;client.tokens={access_token:'current'};client.state={generation:1};
  client.request=async()=>({ticket:'test'});await client.connect();
  client.request=()=>new Promise(resolve=>complete=resolve);
  const pending=client.logout();
  // 서버의 Game 세대 종료가 HTTP 로그아웃 응답보다 먼저 소켓으로 전달되는 순서다.
  socket.onmessage({data:JSON.stringify({type:'error',code:'SESSION_EXPIRED',message:'종료된 세션',messages:{ko:'종료된 세션',en:'Session expired'}})});
  complete({ok:true});
  assert.equal(await pending,true);
  assert.equal(socket.closed,true);assert.equal(client.stopped,true);
  assert.equal(client.tokens,null);assert.equal(client.state,null);
 } finally {
  if(oldSocket===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=oldSocket;
  if(oldLocation===undefined)delete globalThis.location;else globalThis.location=oldLocation;
 }
});

const resumeBundle=await build({entryPoints:['src/client/browserResume.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {watchBrowserResume}=await import(`data:text/javascript;base64,${Buffer.from(resumeBundle.outputFiles[0].text).toString('base64')}`);
test('탭 복귀·온라인·페이지 캐시 복원만 재검증하고 이벤트 감시를 정리한다',()=>{
 const page=new EventTarget(),browser=new EventTarget();page.visibilityState='visible';let calls=0;
 const stop=watchBrowserResume(page,browser,()=>calls++);
 page.dispatchEvent(new Event('visibilitychange'));browser.dispatchEvent(new Event('pageshow'));assert.equal(calls,0);
 page.visibilityState='hidden';page.dispatchEvent(new Event('visibilitychange'));browser.dispatchEvent(new Event('online'));assert.equal(calls,0);
 page.visibilityState='visible';page.dispatchEvent(new Event('visibilitychange'));page.dispatchEvent(new Event('visibilitychange'));assert.equal(calls,1);
 browser.dispatchEvent(new Event('online'));assert.equal(calls,2);
 const restored=new Event('pageshow');restored.persisted=true;browser.dispatchEvent(restored);assert.equal(calls,3);
 stop();browser.dispatchEvent(restored);browser.dispatchEvent(new Event('online'));assert.equal(calls,3);
});

test('복귀 검증은 진행 중 토큰 갱신을 공유하고 서버 복구 승인까지 입력을 잠근다',async t=>{
 const keys=['WebSocket','document','location','setInterval','clearInterval','setTimeout','clearTimeout'];
 const originals=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 let ws,finish,id=0;const timers=new Map(),statuses=[],requests=[];
 class Socket {static OPEN=1;readyState=1;sent=[];constructor(){ws=this;}send(data){this.sent.push(JSON.parse(data));}close(){this.closed=true;this.onclose?.();}}
 try {
  Object.assign(globalThis,{WebSocket:Socket,document:new EventTarget(),location:{href:'http://localhost/'},setInterval:()=>++id,clearInterval:()=>{},setTimeout:(fn,delay)=>{timers.set(++id,{fn,delay});return id;},clearTimeout:key=>timers.delete(key)});
  const client=new Client();client.stopped=false;client.tokens={access_token:'old',refresh_token:'refresh'};
  client.state={protocolVersion:2,generation:2,epoch:3,cursor:4,location:{id:'map:meadow'}};
  client.onStatus=(ready)=>statuses.push(ready);
  t.mock.method(globalThis,'fetch',async url=>{requests.push(url);return new Promise(resolve=>finish=resolve);});
  client.request=async path=>{requests.push(path);return {ticket:'test',resumeSupported:true};};
  await client.connect();ws.onopen();ws.onmessage({data:JSON.stringify({type:'snapshot',state:client.state})});
  const old=ws;client.scheduleRefresh();const timer=[...timers.values()].find(t=>t.delay===720000);const refresh=timer.fn();
  const resume=client.resumeSession();assert.equal(client.resumeSession(),resume);
  assert.equal(old.closed,true);assert.equal(statuses.at(-1),false);
  old.onmessage({data:JSON.stringify({type:'state',state:{...client.state,cursor:99}})});assert.equal(client.state.cursor,4);
  finish(Response.json({access_token:'new',expires_in:900}));await refresh;await resume;
  assert.equal(requests.filter(path=>path==='https://login.example/oauth2/token').length,1);
  assert.equal(statuses.at(-1),false);ws.onopen();
  assert.deepEqual(ws.sent,[{ticket:'test',protocolVersion:2,resume:{generation:2,epoch:3,cursor:4}}]);
  ws.onmessage({data:JSON.stringify({type:'resumed',generation:2,epoch:3,cursor:4})});assert.equal(statuses.at(-1),true);
  assert.equal(ws.sent.some(frame=>frame.type==='activity'),false);
  client.disconnect();const count=requests.length;await client.resumeSession();assert.equal(requests.length,count);
 } finally {for(const [key,value] of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});

test('복귀 중 세션 교체·갱신 만료는 이전 연결을 재개하지 않는다',async t=>{
 for(const fail of [false,true]){
  const client=new Client();client.stopped=false;client.tokens={access_token:'old',refresh_token:'refresh'};
  let finish,connects=0;const statuses=[];
  client.connect=async()=>{connects++;};client.onStatus=(ready,message)=>statuses.push([ready,message]);
  t.mock.method(globalThis,'fetch',()=>new Promise((resolve,reject)=>finish=fail?reject:resolve));
  const pending=client.resumeSession();
  if(!fail){client.disconnect();client.stopped=false;client.tokens={access_token:'new',refresh_token:'new-refresh'};}
  finish(fail?new ApiError('SESSION_EXPIRED','세션 만료',401):{access_token:'late',refresh_token:'late-refresh'});
  await pending;assert.equal(connects,0);
  if(fail){assert.equal(client.stopped,true);assert.equal(statuses.at(-1)[1].code,'SESSION_EXPIRED');}
  else {assert.equal(client.tokens.access_token,'new');assert.equal(client.stopped,false);}
  client.disconnect();
 }
});

test('응답 없는 소켓은 close 통지 없이도 30초에 해제하고 마지막 순번으로 복구한다',async()=>{
 const keys=['WebSocket','document','location','performance','setInterval','clearInterval','setTimeout','clearTimeout'];
 const originals=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 let ws,id=0,now=0;const intervals=new Map(),timers=new Map(),statuses=[];
 // 네트워크가 먹통이면 close() 이후에도 onclose가 오지 않을 수 있다.
 class Socket {static OPEN=1;readyState=1;sent=[];constructor(){ws=this;}send(data){this.sent.push(JSON.parse(data));}close(){this.closed=true;}}
 try {
  Object.assign(globalThis,{WebSocket:Socket,document:new EventTarget(),location:{href:'http://localhost/'},performance:{now:()=>now},setInterval:fn=>{intervals.set(++id,fn);return id;},clearInterval:key=>intervals.delete(key),setTimeout:(fn,delay)=>{timers.set(++id,{fn,delay});return id;},clearTimeout:key=>timers.delete(key)});
  const client=new Client();client.stopped=false;client.state={protocolVersion:2,generation:3,epoch:4,cursor:8,location:{id:'map:meadow'}};
  client.request=async()=>({ticket:'test',resumeSupported:true});client.onStatus=ready=>statuses.push(ready);
  await client.connect();ws.onopen();ws.onmessage({data:JSON.stringify({type:'resumed',generation:3,epoch:4,cursor:8})});
  const old=ws,check=[...intervals.values()][0];
  now=10000;check();assert.deepEqual(old.sent.at(-1),{type:'heartbeat'});assert.equal(old.closed,undefined);
  now=20000;old.onmessage({data:JSON.stringify({type:'heartbeat',epoch:4,cursor:8})});
  now=49999;check();assert.equal(old.closed,undefined);
  now=50000;check();assert.equal(old.closed,true);assert.equal(statuses.at(-1),false);assert.equal(intervals.size,0);assert.equal(timers.size,1);
  const retry=[...timers.values()][0].fn;timers.clear();await retry();
  const next=ws;assert.notEqual(next,old);next.onopen();assert.equal(next.sent[0].resume.cursor,8);
  old.onclose();check();assert.equal(next.closed,undefined);assert.equal(timers.size,0);
  next.onmessage({data:JSON.stringify({type:'resumed',generation:3,epoch:4,cursor:8})});assert.equal(statuses.at(-1),true);
  client.disconnect();assert.equal(intervals.size,0);assert.equal(timers.size,0);
 } finally {for(const [key,value] of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});

test('소켓 연결·초기 승인 대기에도 기한을 적용하며 종료 후 늦은 점검은 무효다',async()=>{
 const keys=['WebSocket','location','performance','setInterval','clearInterval','setTimeout','clearTimeout'];
 const originals=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 let ws,now=0,id=0;const intervals=new Map(),timers=new Map();
 class Socket {static OPEN=1;readyState=0;sent=[];constructor(){ws=this;}send(data){this.sent.push(JSON.parse(data));}close(){this.closed=true;}}
 try {
  Object.assign(globalThis,{WebSocket:Socket,location:{href:'http://localhost/'},performance:{now:()=>now},setInterval:fn=>{intervals.set(++id,fn);return id;},clearInterval:key=>intervals.delete(key),setTimeout:fn=>{timers.set(++id,fn);return id;},clearTimeout:key=>timers.delete(key)});
  for(const open of [false,true]){
   now=0;const client=new Client();client.stopped=false;client.request=async()=>({ticket:'test'});
   await client.connect();const check=[...intervals.values()][0];
   if(open){ws.readyState=1;ws.onopen();}
   now=4999;check();assert.equal(ws.closed,undefined);assert.equal(ws.sent.some(frame=>frame.type==='heartbeat'),false);
   // 초기 승인 없는 heartbeat만으로 준비 대기를 무기한 연장하지 않는다.
   if(open)ws.onmessage({data:JSON.stringify({type:'heartbeat',epoch:0,cursor:0})});
   now=5000;check();assert.equal(ws.closed,true);assert.equal(timers.size,1);
   client.disconnect();assert.equal(timers.size,0);check();assert.equal(timers.size,0);
  }
 } finally {for(const [key,value] of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});

test('HTTP 헤더·본문 무응답을 중단하고 결과 미확정 안내와 타이머 정리를 보장한다',async()=>{
 const keys=['fetch','setTimeout','clearTimeout'];const originals=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 const timers=new Map();let id=0,signal;
 try {
  globalThis.setTimeout=(fn,delay)=>{timers.set(++id,{fn,delay});return id;};globalThis.clearTimeout=key=>timers.delete(key);
  for(const phase of ['headers','body']){
   const blocked=current=>new Promise((resolve,reject)=>current.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError')),{once:true}));
   globalThis.fetch=async(_,options)=>{signal=options.signal;return phase==='headers'?blocked(signal):{text:()=>blocked(signal)};};
   const client=new Client();const pending=client.request('/v1/test');
   const rejected=assert.rejects(pending,error=>error.key==='network.requestTimeout');
   await new Promise(resolve=>setImmediate(resolve));
   assert.equal(timers.size,1);assert.equal([...timers.values()][0].delay,30000);
   [...timers.values()][0].fn();await rejected;
   assert.equal(signal.aborted,true);assert.equal(timers.size,0);
  }
  globalThis.fetch=async()=>new Response(JSON.stringify({ok:true}),{headers:{'Content-Type':'application/json'}});
  assert.deepEqual(await new Client().request('/v1/test'),{ok:true});assert.equal(timers.size,0);
  globalThis.fetch=async()=>{throw new TypeError('network unavailable');};
  await assert.rejects(new Client().request('/v1/test',{}),{code:'DEV_API_INTERRUPTED',status:0});assert.equal(timers.size,0);
 } finally {for(const [key,value] of Object.entries(originals))globalThis[key]=value;}
});

test('HTTP 시간 초과 후 명령은 동일 본문으로 한 번만 재확인하며 성공 상태만 적용한다',async()=>{
 const keys=['fetch','setTimeout','clearTimeout'];const originals=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 const timers=new Map(),bodies=[];let id=0;
 try {
  globalThis.setTimeout=(fn,delay)=>{timers.set(++id,{fn,delay});return id;};globalThis.clearTimeout=key=>timers.delete(key);
  for(const retrySucceeds of [true,false]){
   bodies.length=0;let applied=0;
   const client=new Client();client.state={me:{version:7}};client.accept=()=>applied++;
   globalThis.fetch=async(_,options)=>{
    bodies.push(options.body);
    if(retrySucceeds&&bodies.length===2)return new Response(JSON.stringify({state:{me:{version:8}}}),{headers:{'Content-Type':'application/json'}});
    return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError')),{once:true}));
   };
   const pending=client.command('/v1/game/moves',{position:{column:3,row:4}});
   const outcome=retrySucceeds?pending:assert.rejects(pending,error=>error.key==='network.requestTimeout');
   [...timers.values()][0].fn();await new Promise(resolve=>setImmediate(resolve));
   if(!retrySucceeds)[...timers.values()][0].fn();
   await outcome;
   assert.equal(bodies.length,2);assert.equal(bodies[0],bodies[1]);assert.equal(JSON.parse(bodies[0]).expectedVersion,7);
   assert.equal(applied,retrySucceeds?1:0);assert.equal(timers.size,0);
  }
 } finally {for(const [key,value] of Object.entries(originals))globalThis[key]=value;}
});

test('겹친 채팅 연결 요청과 승인 후 재요청은 소켓 하나를 공유한다', async()=>{
 const originalSocketClass=globalThis.WebSocket, originalLocationValue=globalThis.location;
 const createdSocketEntries=[];let finishTicketRequest, issuedTicketCount=0;
 class ChatSocketDouble {static OPEN=1;readyState=1;closed=false;constructor(){createdSocketEntries.push(this);}send(){}close(){this.closed=true;this.onclose?.();}}
 const activeGameClient=new Client();
 try {
  globalThis.WebSocket=ChatSocketDouble;globalThis.location={href:'http://localhost/'};
  activeGameClient.stopped=false;activeGameClient.state={me:{id:'review-player'},generation:1,epoch:2,location:{id:'map:meadow',chatRoomId:'map:meadow'}};
  activeGameClient.request=()=>{issuedTicketCount++;return new Promise(resolveTicketRequest=>finishTicketRequest=resolveTicketRequest);};
  const firstConnectionRequest=activeGameClient.connectChat();
  const secondConnectionRequest=activeGameClient.connectChat();
  assert.equal(firstConnectionRequest,secondConnectionRequest);
  assert.equal(issuedTicketCount,1);
  finishTicketRequest({ticket:'test-ticket'});await Promise.resolve();
  assert.equal(createdSocketEntries.length,1);
  createdSocketEntries[0].onmessage({data:JSON.stringify({type:'chat',generation:1,epoch:2,room:'map:meadow',messages:[]})});
  await firstConnectionRequest;
  await activeGameClient.connectChat();
  assert.equal(createdSocketEntries.length,1);assert.equal(issuedTicketCount,1);assert.equal(createdSocketEntries[0].closed,false);
  const published=[];
  activeGameClient.onChat=messages=>published.push(messages);
  const state={...activeGameClient.state,protocolVersion:2,cursor:1,serverTime:101,me:{id:'review-player',name:'가람',version:1}};
  activeGameClient.accept(state);
  const frame=messages=>createdSocketEntries[0].onmessage({data:JSON.stringify({type:'chat',generation:1,epoch:2,room:'map:meadow',messages})});
  const send=()=>activeGameClient.command('/v1/game/messages',{text:'안녕'});
  const message={id:'one',name:'가람',text:'안녕',at:100};
  activeGameClient.request=async()=>({ok:true,messageId:'one',state});
  await send();
  assert.deepEqual(published.at(-1),[{...message,at:101}]);
  frame([]);
  assert.equal(published.at(-1).length,1);
  frame([message]);
  assert.deepEqual(published.at(-1),[message]);
  activeGameClient.request=async()=>{
    frame([message,{...message,id:'two'}]);
    return {ok:true,messageId:'two',state};
  };
  await send();
  assert.deepEqual(published.at(-1).map(entry=>entry.id),['one','two']);
  const receivedSessionNotices=[];
  activeGameClient.onStatus=(connectionIsReady,currentStatusMessage,requiresSessionLogin)=>receivedSessionNotices.push(
    [connectionIsReady,currentStatusMessage.code,requiresSessionLogin]);
  createdSocketEntries[0].onmessage({data:JSON.stringify({type:'error',code:'SESSION_EXPIRED',message:'세션 종료'})});
  assert.deepEqual(receivedSessionNotices,[[false,'SESSION_EXPIRED',true]]);
  assert.equal(createdSocketEntries[0].closed,true);
  assert.deepEqual(published.at(-1),[]);
  assert.equal(activeGameClient.stopped,true);
 } finally {activeGameClient.disconnect();globalThis.WebSocket=originalSocketClass;globalThis.location=originalLocationValue;}
});

test('연결 취소 이후 늦게 도착한 채팅 티켓으로 소켓을 만들지 않는다', async()=>{
 const originalSocketClass=globalThis.WebSocket, originalLocationValue=globalThis.location;
 let finishTicketRequest, createdSocketCount=0;
 class ChatSocketDouble {static OPEN=1;constructor(){createdSocketCount++;}close(){}}
 const activeGameClient=new Client();
 try {
  globalThis.WebSocket=ChatSocketDouble;globalThis.location={href:'http://localhost/'};
  activeGameClient.stopped=false;activeGameClient.state={me:{id:'review-player'},generation:1,epoch:2,location:{id:'map:meadow',chatRoomId:'map:meadow'}};
  activeGameClient.request=()=>new Promise(resolveTicketRequest=>finishTicketRequest=resolveTicketRequest);
  const pendingChatRequest=activeGameClient.connectChat();
  activeGameClient.disconnectChat();
  finishTicketRequest({ticket:'stale-ticket'});
  await assert.rejects(pendingChatRequest,/맵이 변경/);
  assert.equal(createdSocketCount,0);
 } finally {activeGameClient.disconnect();globalThis.WebSocket=originalSocketClass;globalThis.location=originalLocationValue;}
});

test('주소 이동 명령 뒤 이전 채널 메시지를 버리고 새 채널에 연결한다', async()=>{
 const originalSocketClass=globalThis.WebSocket, originalLocationValue=globalThis.location;
 const createdSocketEntries=[],receivedChatEntries=[],issuedCommandEntries=[];
 class ChannelSocketDouble {static OPEN=1;readyState=1;closed=false;constructor(){createdSocketEntries.push(this);}send(){}close(){this.closed=true;this.onclose?.();}}
 const activeGameClient=new Client();
 const initialChannelState={protocolVersion:2,generation:1,epoch:2,cursor:8,me:{version:7},map:{id:'meadow'},channel:{id:'channel-one',address:'a1',mapDefinitionId:'meadow'},location:{id:'channel-one',chatRoomId:'channel-one'}};
 const movedChannelState={...initialChannelState,epoch:3,cursor:1,me:{version:8},channel:{id:'channel-two',address:'aa22',mapDefinitionId:'meadow'},location:{id:'channel-two',chatRoomId:'channel-two'}};
 const deliverChannelMessages=(currentSocketEntry,currentGameSnapshot,currentMessageText)=>currentSocketEntry.onmessage({data:JSON.stringify({type:'chat',generation:currentGameSnapshot.generation,epoch:currentGameSnapshot.epoch,room:currentGameSnapshot.location.chatRoomId,messages:[{text:currentMessageText}]})});
 try {
  globalThis.WebSocket=ChannelSocketDouble;globalThis.location={href:'http://localhost/'};
  activeGameClient.stopped=false;activeGameClient.accept(initialChannelState);
  activeGameClient.onChat=currentChatMessages=>receivedChatEntries.push(currentChatMessages);
  activeGameClient.request=async(currentRequestPath,currentRequestBody)=>{
   if(currentRequestPath==='/v1/chat/tickets')return {ticket:'test-ticket'};
   assert.equal(currentRequestPath,'/v1/channels/joins');issuedCommandEntries.push(currentRequestBody);
   return {state:movedChannelState};
  };
  const initialChatConnection=activeGameClient.connectChat();await Promise.resolve();
  deliverChannelMessages(createdSocketEntries[0],initialChannelState,'이전 방');await initialChatConnection;
  await activeGameClient.command('/v1/channels/joins',{address:'aa22'});
  assert.equal(issuedCommandEntries[0].address,'aa22');assert.equal(issuedCommandEntries[0].expectedVersion,7);assert.ok(issuedCommandEntries[0].requestId);
  assert.equal(createdSocketEntries[0].closed,true);assert.deepEqual(receivedChatEntries.at(-1),[]);
  const currentChatEntryCount=receivedChatEntries.length;
  deliverChannelMessages(createdSocketEntries[0],initialChannelState,'늦은 이전 방 메시지');
  assert.equal(receivedChatEntries.length,currentChatEntryCount);
  activeGameClient.accept({...initialChannelState,cursor:999});
  assert.equal(activeGameClient.state.channel.id,'channel-two');
  const movedChatConnection=activeGameClient.connectChat();await Promise.resolve();
  deliverChannelMessages(createdSocketEntries[1],movedChannelState,'새 방');await movedChatConnection;
  assert.deepEqual(receivedChatEntries.at(-1),[{text:'새 방'}]);
  createdSocketEntries[0].onclose();
  assert.equal(createdSocketEntries[1].closed,false);
  assert.equal(activeGameClient.state.map.id,'meadow');
 } finally {activeGameClient.disconnect();globalThis.WebSocket=originalSocketClass;globalThis.location=originalLocationValue;}
});

test('채널 이동 전에 발급 중이던 채팅 티켓은 이동 후 사용할 수 없다', async()=>{
 const originalSocketClass=globalThis.WebSocket, originalLocationValue=globalThis.location;
 let finishTicketRequest,createdSocketCount=0;
 class ChannelSocketDouble {static OPEN=1;constructor(){createdSocketCount++;}close(){}}
 const activeGameClient=new Client();
 const initialChannelState={protocolVersion:2,generation:1,epoch:2,cursor:8,me:{version:7},location:{id:'channel-one',chatRoomId:'channel-one'}};
 try {
  globalThis.WebSocket=ChannelSocketDouble;globalThis.location={href:'http://localhost/'};
  activeGameClient.stopped=false;activeGameClient.accept(initialChannelState);
  activeGameClient.request=()=>new Promise(resolveTicketRequest=>finishTicketRequest=resolveTicketRequest);
  const pendingChatConnection=activeGameClient.connectChat();
  const rejectedChatConnection=assert.rejects(pendingChatConnection,/맵이 변경/);
  activeGameClient.accept({...initialChannelState,epoch:3,cursor:1,location:{id:'channel-two',chatRoomId:'channel-two'}});
  finishTicketRequest({ticket:'previous-channel-ticket'});await rejectedChatConnection;
  assert.equal(createdSocketCount,0);assert.equal(activeGameClient.state.location.id,'channel-two');
 } finally {activeGameClient.disconnect();globalThis.WebSocket=originalSocketClass;globalThis.location=originalLocationValue;}
});


test('서버 시계는 HTTP 왕복 시간을 반영하고 오래된 상태로 뒤로 이동하지 않는다',async(currentTestContext)=>{
 let currentMonotonicTime=0;
 currentTestContext.mock.method(performance,'now',()=>currentMonotonicTime);
 const currentServerState={messages:[],protocolVersion:2,generation:3,epoch:4,cursor:1,serverTime:100,me:{id:'hero'},location:{id:'map:meadow'}};
 currentTestContext.mock.method(globalThis,'fetch',async()=>{currentMonotonicTime=200;return Response.json(currentServerState);});
 const currentGameClient=new Client();
 assert.throws(()=>currentGameClient.readServerTimestamp());
 currentGameClient.accept(await currentGameClient.request('/v1/game/state'));
 assert.equal(currentGameClient.readServerTimestamp(),100.2);
 currentMonotonicTime=400;
 currentGameClient.accept({...currentServerState,cursor:2,serverTime:100.1});
 assert.ok(Math.abs(currentGameClient.readServerTimestamp()-100.4)<1e-10);
 currentGameClient.accept({...currentServerState,cursor:1,serverTime:500});
 assert.ok(Math.abs(currentGameClient.readServerTimestamp()-100.4)<1e-10);
 currentGameClient.accept({...currentServerState,generation:4,serverTime:99});
 assert.equal(currentGameClient.readServerTimestamp(),99);
 currentGameClient.state=null;
 assert.throws(()=>currentGameClient.readServerTimestamp());
});


test('서버 재시작 종료 1012는 세션과 cursor를 유지해 새 티켓으로 자동 복구한다',async(currentTestContext)=>{
 const currentCreatedSockets=[];
 const currentScheduledRetries=[];
 const recordedConnectionEvents=[];
 currentTestContext.mock.method(console,'info',(label,entry)=>recordedConnectionEvents.push(entry));
 const currentUserListeners=new Map();
 class RestartTestSocket {
  static OPEN=1;
  readyState=1;
  sent=[];
  constructor(){currentCreatedSockets.push(this);}
  send(currentFrameText){this.sent.push(JSON.parse(currentFrameText));}
  close(){this.readyState=3;this.onclose?.({code:1000});}
 }
 const currentOriginalGlobals=Object.fromEntries(['WebSocket','document','location'].map(currentGlobalName=>[currentGlobalName,globalThis[currentGlobalName]]));
 Object.assign(globalThis,{WebSocket:RestartTestSocket,location:{href:'http://localhost/'},document:{
  addEventListener:(currentEventName,currentEventHandler)=>currentUserListeners.set(currentEventName,currentEventHandler),
  removeEventListener:currentEventName=>currentUserListeners.delete(currentEventName)}});
 currentTestContext.mock.method(globalThis,'setInterval',()=>1);
 currentTestContext.mock.method(globalThis,'clearInterval',()=>{});
 currentTestContext.mock.method(globalThis,'setTimeout',(currentCallbackFunction,currentDelayMilliseconds)=>{
  currentScheduledRetries.push({callback:currentCallbackFunction,delay:currentDelayMilliseconds});return currentScheduledRetries.length;
 });
 currentTestContext.mock.method(globalThis,'clearTimeout',()=>{});
 const currentGameClient=new Client();
 try {
  currentGameClient.stopped=false;
  currentGameClient.tokens={user_id:'hero',access_token:'original-session'};
  currentGameClient.state={protocolVersion:2,generation:3,epoch:4,cursor:8,serverTime:100,me:{id:'hero'},location:{id:'meadow'}};
  let currentTicketCount=0;
  currentGameClient.request=async currentRequestPath=>{
   assert.equal(currentRequestPath,'/v1/realtime/tickets');
   return {ticket:'ticket-'+(++currentTicketCount),resumeSupported:true};
  };
  await currentGameClient.connect();
  const currentPreviousSocket=currentCreatedSockets[0];
  currentPreviousSocket.onopen();
  currentPreviousSocket.onmessage({data:JSON.stringify({type:'resumed',generation:3,epoch:4,cursor:8})});
  const recoveryStatuses=[];
  currentGameClient.onStatus=(ready,notice)=>recoveryStatuses.push([ready,notice.key]);
  currentPreviousSocket.onclose({code:1012});
  assert.deepEqual(recoveryStatuses,[[false,'network.serverRestarting']]);
  assert.equal(currentScheduledRetries.length,1);
  assert.ok(currentScheduledRetries[0].delay>=500&&currentScheduledRetries[0].delay<800);
  const successfulTicketRequest=currentGameClient.request;
  currentGameClient.request=async()=>{throw new TypeError('offline');};
  currentScheduledRetries[0].callback();
  await Promise.resolve();
  assert.deepEqual(recoveryStatuses.at(-1),[false,'network.serverRestarting']);
  currentGameClient.request=successfulTicketRequest;
  currentScheduledRetries[1].callback();
  await Promise.resolve();
  assert.equal(currentCreatedSockets.length,2);
  const currentReplacementSocket=currentCreatedSockets[1];
  currentReplacementSocket.onopen();
  assert.deepEqual(currentReplacementSocket.sent[0],{ticket:'ticket-2',protocolVersion:2,resume:{generation:3,epoch:4,cursor:8}});
  currentReplacementSocket.onmessage({data:JSON.stringify({type:'resumed',generation:3,epoch:4,cursor:8})});
  assert.deepEqual(recoveryStatuses.at(-1),[true,'network.connected']);
  currentGameClient.recordInputRecoveryComplete();
  assert.equal(recordedConnectionEvents.find(entry=>entry.stage==='interrupted').closeCode,1012);
  assert.deepEqual(recordedConnectionEvents.slice(-6).map(entry=>entry.stage),
   ['ticket-failed','ticket','socket-open','socket-approved','state-synced','input-unlocked']);
  assert.ok(recordedConnectionEvents.at(-1).recoveryMs>=0);
  assert.doesNotMatch(JSON.stringify(recordedConnectionEvents),/original-session|ticket-2|hero/);
  currentPreviousSocket.onmessage({data:JSON.stringify({type:'state',state:{...currentGameClient.state,cursor:99}})});
  assert.equal(currentGameClient.state.cursor,8);
  assert.equal(currentGameClient.tokens.access_token,'original-session');
  assert.equal(currentGameClient.stopped,false);
 }finally{
  currentGameClient.disconnect();
  for(const [currentGlobalName,currentOriginalValue] of Object.entries(currentOriginalGlobals)){
   if(currentOriginalValue===undefined)delete globalThis[currentGlobalName];else globalThis[currentGlobalName]=currentOriginalValue;
  }
 }
});


for(const currentTransitionKind of ['channel','session','disconnect']){
 test(`채팅 연결 대기 중 ${currentTransitionKind} 변경 뒤 늦은 open은 이전 티켓을 보내지 않는다`,async()=>{
  const currentOriginalSocket=globalThis.WebSocket,currentOriginalLocation=globalThis.location;
  const currentSocketEntries=[];
  class PendingChatSocket {
   static OPEN=1;
   readyState=0;
   sent=[];
   constructor(){currentSocketEntries.push(this);}
   send(currentFrameText){this.sent.push(JSON.parse(currentFrameText));}
   close(){this.readyState=3;this.onclose?.();}
  }
  const currentGameClient=new Client();
  const currentInitialState={protocolVersion:2,generation:1,epoch:2,cursor:0,me:{id:'hero',version:1},location:{id:'first',chatRoomId:'first'}};
  try{
   globalThis.WebSocket=PendingChatSocket;globalThis.location={href:'http://localhost/'};
   currentGameClient.stopped=false;currentGameClient.accept(currentInitialState);
   currentGameClient.request=async()=>({ticket:'previous-ticket'});
   const currentPendingConnection=currentGameClient.connectChat();
   const currentExpectedRejection=assert.rejects(currentPendingConnection);
   await Promise.resolve();
   const currentPreviousSocket=currentSocketEntries[0];
   assert.ok(currentPreviousSocket);
   if(currentTransitionKind==='channel')currentGameClient.accept({...currentInitialState,epoch:3,location:{id:'second',chatRoomId:'second'}});
   else if(currentTransitionKind==='session')currentGameClient.accept({...currentInitialState,generation:2});
   else currentGameClient.disconnect();
   await currentExpectedRejection;
   currentPreviousSocket.onopen();
   assert.deepEqual(currentPreviousSocket.sent,[]);
   assert.equal(currentPreviousSocket.readyState,3);
  }finally{
   currentGameClient.disconnect();globalThis.WebSocket=currentOriginalSocket;globalThis.location=currentOriginalLocation;
  }
 });
}


for(const currentFailureKind of ['timeout','error','invalid-frame']){
 test(`채팅 ${currentFailureKind} 이후 close 이벤트가 없어도 대기와 소켓을 즉시 정리한다`,async(currentTestContext)=>{
  const currentOriginalSocket=globalThis.WebSocket,currentOriginalLocation=globalThis.location;
  const currentSocketEntries=[],currentTimeoutCallbacks=[],currentMessages=[];
  class SilentCloseSocket {
   static OPEN=1;
   readyState=1;
   constructor(){currentSocketEntries.push(this);}
   send(){}
   close(){this.readyState=3;}
  }
  currentTestContext.mock.method(globalThis,'setTimeout',currentCallbackFunction=>{currentTimeoutCallbacks.push(currentCallbackFunction);return currentTimeoutCallbacks.length;});
  currentTestContext.mock.method(globalThis,'clearTimeout',()=>{});
  const currentGameClient=new Client();
  try{
   globalThis.WebSocket=SilentCloseSocket;globalThis.location={href:'http://localhost/'};
   currentGameClient.stopped=false;
   currentGameClient.state={me:{id:'review-player'},generation:1,epoch:2,location:{id:'room',chatRoomId:'room'}};
   currentGameClient.request=async()=>({ticket:'ticket'});
   currentGameClient.onChat=currentChatMessages=>currentMessages.push(currentChatMessages);
   const currentPendingConnection=currentGameClient.connectChat();
   const currentRejectedConnection=assert.rejects(currentPendingConnection);
   await Promise.resolve();
   const currentFailedSocket=currentSocketEntries[0];
   if(currentFailureKind==='timeout')currentTimeoutCallbacks[0]();
   else if(currentFailureKind==='error')currentFailedSocket.onerror();
   else currentFailedSocket.onmessage({data:'invalid-json'});
   await currentRejectedConnection;
   assert.equal(currentGameClient.chatSocket,null);
   assert.equal(currentGameClient.chatConnectionRequest,null);
   const currentMessageCount=currentMessages.length;
   currentFailedSocket.onmessage({data:JSON.stringify({type:'chat',generation:1,epoch:2,room:'room',messages:[{text:'late'}]})});
   assert.equal(currentMessages.length,currentMessageCount);
   const currentRetryConnection=currentGameClient.connectChat();
   const currentRejectedRetry=assert.rejects(currentRetryConnection);
   await Promise.resolve();
   assert.equal(currentSocketEntries.length,2);
   currentSocketEntries[1].onerror();
   await currentRejectedRetry;
  }finally{
   currentGameClient.disconnect();globalThis.WebSocket=currentOriginalSocket;globalThis.location=currentOriginalLocation;
  }
 });
}

test('접속 티켓의 서버 오류는 재시도하고 인증 종료 시에만 재로그인을 안내한다', async () => {
  for (const [currentHttpStatus, requiresSessionLogin] of [[500, false], [401, true]]) {
    const currentGameClient = new Client();
    currentGameClient.stopped = false;
    const currentTicketError = new ApiError('REQUEST_FAILED', '티켓 발급 실패', currentHttpStatus);
    currentGameClient.request = async () => { throw currentTicketError; };
    const observedConnectionUpdates = [];
    currentGameClient.onStatus = (...args) => observedConnectionUpdates.push(args);
    try {
      await currentGameClient.connect();
      assert.deepEqual(observedConnectionUpdates, [[false, currentTicketError, requiresSessionLogin]]);
      assert.equal(currentGameClient.stopped, requiresSessionLogin);
      assert.equal(currentGameClient.reconnectTimer !== null, !requiresSessionLogin);
    } finally {
      currentGameClient.disconnect();
    }
  }
});

test('전투 명령 500과 티켓 장애가 이어져도 공격을 반복하지 않고 같은 전투를 복원한다', async t => {
  const client = new Client();
  const timers = new Map();
  let timerId = 0;
  t.mock.method(globalThis, 'setTimeout', callback => { timers.set(++timerId, callback); return timerId; });
  t.mock.method(globalThis, 'clearTimeout', id => timers.delete(id));
  const original = {location:globalThis.location, document:globalThis.document, WebSocket:globalThis.WebSocket};
  let socket;
  const sent = [], paths = [], statuses = [];
  Object.assign(globalThis, {location:{href:'http://localhost/'}, document:new EventTarget(), WebSocket:class {
    constructor() { socket=this; }
    send(data) { sent.push(JSON.parse(data)); }
    close() {}
  }});
  try {
    client.stopped=false;
    client.tokens={access_token:'access',refresh_token:'refresh'};
    client.state={protocolVersion:2,generation:2,epoch:3,cursor:4,location:{id:'map'},me:{id:'hero'},battle:{id:'quarry',version:1}};
    client.onStatus=(ready,notice,relogin)=>statuses.push([ready,!!relogin]);
    const actionPath='/v1/game/battle/commands';
    const ticketPath='/v1/realtime/tickets';
    t.mock.method(globalThis,'fetch',async path=>{
      paths.push(path);
      return paths.length<=2 ? new Response('',{status:500}) : Response.json({ticket:'new',resumeSupported:true});
    });
    await assert.rejects(client.command(actionPath,{action:{type:'ATTACK'}}),{status:500});
    for (let attempt=0;attempt<2;attempt++) {
      assert.equal(timers.size,1);
      const [id,retry]=timers.entries().next().value;
      timers.delete(id);
      retry();
      await new Promise(resolve=>setImmediate(resolve));
    }
    socket.onopen();
    assert.deepEqual(sent[0].resume,{generation:2,epoch:3,cursor:4});
    socket.onmessage({data:JSON.stringify({type:'snapshot',state:{...client.state,cursor:5,battle:{id:'quarry',version:2}}})});
    assert.deepEqual(client.state.battle,{id:'quarry',version:2});
    assert.deepEqual(paths,[actionPath,ticketPath,ticketPath]);
    assert.deepEqual(statuses,[[false,false],[false,false],[true,false]]);
  } finally {
    client.disconnect();
    Object.assign(globalThis,original);
  }
});

test('토큰 서버 503은 갱신을 재시도하고 갱신 후 티켓 인증이 반복 거절되면 중단한다',async t=>{
  const client=new Client();
  client.stopped=false;
  client.tokens={access_token:'old',refresh_token:'refresh'};
  const statuses=[];
  client.onStatus=(ready,notice,relogin)=>statuses.push(!!relogin);
  let calls=0;
  t.mock.method(globalThis,'fetch',async()=>++calls===1 ? new Response('',{status:503}) :
    Response.json({access_token:'new',expires_in:900}));
  client.request=async()=>{throw new ApiError('INVALID_LOGIN','인증 거절',401);};
  try {
    await client.connect();
    await client.connect();
    assert.equal(client.stopped,false);
    assert.ok(client.reconnectTimer);
    await client.connect();
    assert.equal(client.tokens.access_token,'new');
    assert.equal(client.stopped,true);
    assert.deepEqual(statuses,[false,false,true]);
    assert.equal(calls,2);
  } finally { client.disconnect(); }
});

test('캐릭터 전환 결과를 서버에서 다시 읽고 새 세대로 연결한다', async () => {
  for (const denied of [false, true]) {
    const client = new Client();
    const before = {me:{id:'first'}, generation:4, serverTime:100};
    const after = denied ? before : {me:{id:'second'}, generation:6, serverTime:101};
    client.stopped=false;
    client.tokens={user_id:'first',access_token:'token'};
    client.state=before;
    const connected=[];
    client.request=async (path,body)=>{
      if (path==='/v1/auth/me') return {user_id:'first',generation:4};
      if (path==='/v1/game/state') return after;
      assert.equal(path,'/v2/players/me/story-characters');
      assert.deepEqual(body,{fromPlayerId:'first',generation:4,seasonId:'second',mode:'SEASON'});
      if (denied) throw new Error('locked');
      return {user_id:'second',generation:6};
    };
    client.scheduleRefresh=()=>{};
    client.connect=async ()=>connected.push(client.state.me.id);
    const result=client.switchStoryCharacter('second','SEASON');
    if (denied) await assert.rejects(result,/locked/);
    else await result;
    assert.deepEqual(connected,[after.me.id]);
    assert.equal(client.tokens.user_id,after.me.id);
    assert.equal(client.state.generation,after.generation);
    client.disconnect();
  }
});

test('오픈월드 삭제 요청은 확인한 대상 ID와 현재 세대를 전달하고 스토리에 재연결한다', async () => {
  const client=new Client();
  client.stopped=false;
  client.tokens={user_id:'world',access_token:'token'};
  client.state={me:{id:'world'},generation:8,serverTime:100};
  client.request=async (path,body,method)=>{
    if (path==='/v1/game/state') return {me:{id:'story'},generation:10,serverTime:101};
    assert.equal(path,'/v2/players/me/story-characters/open-world/delete');
    assert.equal(method,'POST');
    assert.deepEqual(body,{fromPlayerId:'world',generation:8,characterId:'world',confirmation:'가람'});
    return {user_id:'story',generation:10};
  };
  client.scheduleRefresh=()=>{};
  client.connect=async ()=>{};
  await client.deleteWorldCharacter('world','가람');
  assert.equal(client.tokens.user_id,'story');
  assert.equal(client.state.generation,10);
  client.disconnect();
});

test('개발 API 재시작 시 연결이 거부된 로그인과 조회만 다시 요청한다', async t => {
 const client = new Client();
 let count = 0;
 let code = 'DEV_API_REFUSED';
 t.mock.method(globalThis, 'fetch', async () => ++count === 1
   ? Response.json({code, message:'unavailable'}, {status:503})
   : Response.json({ok:true}));
 for (const [path,body] of [['/v1/auth/session',{}],['/v2/probe',undefined]]) {
   count = 0;
   assert.equal((await client.request(path,body)).ok,true);
   assert.equal(count,2);
 }
 count = 0;
 await assert.rejects(client.request('/v1/game/command',{}),{code});
 assert.equal(count,1);
 count = 0;
 code = 'DEV_API_INTERRUPTED';
 await assert.rejects(client.request('/v1/auth/session',{}),{code});
 assert.equal(count,1);
 count = 0;
 code = 'DEV_API_REFUSED';
 const pending = client.request('/v1/auth/session',{});
 client.disconnect();
 await assert.rejects(pending,{key:'network.sessionChanged'});
 assert.equal(count,1);
});

test('재기동 중 로그아웃 전송 실패 후 만료 응답을 받으면 로컬 세션도 종료한다', async()=>{
 const client=new Client();client.tokens={access_token:'old'};client.state={generation:1};client.stopped=false;
 client.request=async()=>{throw new TypeError('Failed to fetch')};
 await assert.rejects(client.logout(),TypeError);
 assert.equal(client.stopped,true);
 client.request=async()=>{throw new ApiError('SESSION_EXPIRED','만료',401)};
 assert.equal(await client.logout(),true);
 assert.equal(client.tokens,null);assert.equal(client.state,null);
});

test('재기동 중 티켓 전송 실패는 복구 안내를 유지하고 인증 만료는 구분한다', async()=>{
 const client=new Client(), notices=[];
 client.stopped=false;
 client.onStatus=(...args)=>notices.push(args);
 try {
  for (const error of [new TypeError('Failed to fetch'), new ApiError('DEV_API_REFUSED','중단',503),
                       new ApiError('WORKER_UNAVAILABLE','준비 중',503), new ApiError('INVALID_API_RESPONSE','프록시 오류',500)]) {
   client.request=async()=>{throw error};
   await client.connect();
   assert.deepEqual(notices.at(-1),[false,{key:'network.reconnecting'},false]);
   assert.ok(client.reconnectTimer);
  }
  const expired=new ApiError('SESSION_EXPIRED','만료',401);
  client.request=async()=>{throw expired};
  await client.connect();
  assert.deepEqual(notices.at(-1),[false,expired,true]);
  assert.equal(client.stopped,true);
 } finally {client.disconnect()}
});

test('프런트 재시작 중 응답을 잃은 조회만 복구하고 명령과 로그인은 반복하지 않는다',async t=>{
 const client=new Client();client.stopped=false;
 let calls=0;
 const fetchMock=t.mock.method(globalThis,'fetch',async()=>{
  if(++calls===1) throw new TypeError('Failed to fetch');
  return Response.json({ok:true});
 });
 assert.equal((await client.request('/v2/accounts/me/parcels/notice')).ok,true);
 assert.equal(calls,2);
 calls=0;
 await assert.rejects(client.request('/v1/auth/session',{}),{code:'DEV_API_INTERRUPTED',status:0});
 assert.equal(calls,1);
 calls=0;
 client.stopped=false;
 client.state={me:{version:1}};
 let recoveries=0;
 client.recoverConnection=()=>recoveries++;
 await assert.rejects(client.command('/v1/game/moves',{}),{code:'DEV_API_INTERRUPTED'});
 assert.equal(calls,1);
 assert.equal(recoveries,1);
 fetchMock.mock.mockImplementation(async()=>{throw new TypeError('Failed to fetch')});
 const notices=[];
 client.onStatus=(...args)=>notices.push(args);
 try {
  await client.connect();
  assert.deepEqual(notices.at(-1),[false,{key:'network.reconnecting'},false]);
  assert.ok(client.reconnectTimer);
 } finally {client.disconnect()}
});

test('개발 서버가 계속 중단되면 조회 대기를 제한하고 실제 서버 500은 그대로 전달한다',async t=>{
 const client=new Client();
 const waits=[];
 const original=setTimeout;
 t.mock.method(globalThis,'setTimeout',(fn,delay)=>{
  if(delay===30000)return original(fn,delay);
  waits.push(delay);
  queueMicrotask(fn);
 });
 const transport=t.mock.method(globalThis,'fetch',async()=>{throw new TypeError('Failed to fetch')});
 await assert.rejects(client.request('/v1/game/state'),{status:0,code:'DEV_API_INTERRUPTED'});
 assert.equal(transport.mock.callCount(),9);
 assert.deepEqual(waits,[250,500,1000,2000,2000,2000,2000,2000]);
 transport.mock.mockImplementation(async()=>Response.json({code:'SERVER_ERROR',message:'error'},{status:500}));
 await assert.rejects(client.request('/v1/game/state'),{status:500,code:'SERVER_ERROR'});
 assert.equal(transport.mock.callCount(),10);
});

test('마을 이동 복구 조회는 지연 응답과 구분해 서버의 낮아진 순번과 좌표를 함께 복원한다',()=>{
 const client=new Client();
 const state=(cursor,column)=>({protocolVersion:2,generation:1,epoch:2,cursor,serverTime:100,
   me:{id:'hero',mode:'FIELD',version:cursor,position:{column,row:29}},location:{id:'town'},map:{id:'town'}});
 client.onState=()=>{};
 const before=state(15,13);
 client.state=before;
 const saved=state(9,14);
 client.accept(saved);
 assert.equal(client.state,before);
 client.acceptTravelSnapshot(saved,before);
 assert.equal(client.state,saved);
 const newer=state(10,15);
 client.accept(newer);
 client.acceptTravelSnapshot(state(8,12),saved);
 client.acceptTravelSnapshot(state(10,12),saved);
 assert.equal(client.state,newer);
});

function travelClient() {
 const client=new Client();
 client.onState=()=>{};
 client.state={protocolVersion:2,generation:1,epoch:2,cursor:15,serverTime:100,
   me:{id:'hero',mode:'FIELD',version:5,position:{column:1,row:1}},location:{id:'town'},map:{id:'town'}};
 const connection={revision:1,online:true,ready:true};
 return {client,connection,travel:fieldTravel(client.state,client,connection,()=>false)};
}

test('맵 이동 거절 시 상태 충돌만 다시 조회하며 출구 선택을 자동 반복하지 않는다',async()=>{
 for(const code of ['STALE_STATE','INVALID_CONNECTION']){
  const {client}=travelClient();
  const calls=[];
  const latest={...client.state,cursor:16,me:{...client.state.me,version:6}};
  const rejection=new ApiError(code,'거절',409);
  client.request=async path=>{
   calls.push(path);
   if(path==='/v1/game/state')return latest;
   throw rejection;
  };
  await assert.rejects(client.command('/v1/maps/transitions',{connectionId:'exit'}),error=>
   code==='STALE_STATE' ? error.code===code && error.messages.ko.includes('현재 위치') &&
    error.messages.en.includes('try again') : error===rejection);
  assert.deepEqual(calls,code==='STALE_STATE'?['/v1/maps/transitions','/v1/game/state']:['/v1/maps/transitions']);
  assert.equal(client.state.me.version,code==='STALE_STATE'?6:5);
 }
});

test('이동 충돌은 실제 Client에서 한 번만 조회하고 새 버전으로 미완료 칸만 이동한다',async()=>{
 for(const code of ['VERSION_CONFLICT','STALE_STATE']){
  const {client,travel}=travelClient();
  const requests=[];
  const target={column:2,row:1};
  client.request=async(path,body)=>{
   requests.push([path,body?.expectedVersion]);
   if(path==='/v1/game/state')return {...client.state,cursor:8,me:{...client.state.me,version:6}};
   if(body.expectedVersion===5)throw new ApiError(code,'stale',409);
   return {state:{...client.state,cursor:9,me:{...client.state.me,position:target,version:7}}};
  };
  assert.equal(await travel.move(target),false);
  assert.deepEqual((await travel.move(target)).me.position,target);
  assert.deepEqual(requests,[['/v1/game/moves',5],['/v1/game/state',undefined],['/v1/game/moves',6]]);
 }
});

test('이동 재조회에서 전투나 맵 전환을 반영하고 이전 경로를 종료한다',async()=>{
 for(const change of [{map:{id:'next'},location:{id:'next'}},{battle:{id:'battle'}}]){
  const {client,travel,connection}=travelClient();
  const snapshot={...client.state,cursor:16,...change};
  connection.revision++;
  client.request=async()=>snapshot;
  assert.equal(await travel.sync(),null);
  assert.equal(client.state,snapshot);
  assert.equal(await travel.move({column:2,row:1}),null);
 }
});

test('순번 복원은 대기 ACK와 진행 감시를 지우고 복원 이전 조회 응답을 무시한다',()=>{
 const {client}=travelClient();
 const before=client.state;
 client.queueAcknowledgement(before,{});
 client.observeHead(before.epoch,20,{});
 const restored={...before,cursor:8};
 client.acceptTravelSnapshot(restored,before);
 assert.equal(client.pendingAck,null);
 assert.equal(client.ackTimer,null);
 assert.equal(client.progressHead,null);
 assert.equal(client.progressTimer,null);
 client.acceptTravelSnapshot({...before,cursor:16},before);
 assert.equal(client.state,restored);
});

test('자동 회복으로 버전이 바뀌면 입장과 동일한 이야기 선택만 한 번 더 시도한다',async()=>{
 const storyPath='/v1/game/story/prologue';
 const enterPath='/v1/world/enter';
 for(const scenario of ['enter','choice','changed','repeat','moved','newSession','battle']){
  const client=new Client();
  const step={requestId:'step-a',sceneId:'scene',stepId:'choice',status:'WAIT_CHOICE',options:[{id:'route'}]};
  const before={generation:1,epoch:1,location:{id:'city'},me:{id:'a',mode:'FIELD',version:2,storyPrologue:step,position:{column:12,row:15}}};
  const latest=structuredClone(before);
  latest.me.version++;
  if(scenario==='changed')latest.me.storyPrologue.requestId='step-b';
  if(scenario==='moved')latest.me.position.row++;
  if(scenario==='battle')latest.battle={id:'b'};
  client.state=before;
  client.accept=state=>{client.state=state;};
  const calls=[];
  client.request=async(path,body)=>{
   if(path==='/v1/game/state'){
    if(scenario==='newSession')client.disconnect();
    return latest;
   }
   calls.push(body);
   if(calls.length===1||scenario==='repeat')throw new ApiError('STALE_STATE','갱신 필요',409);
   return {state:latest};
  };
  const pending=scenario==='enter'?client.command(enterPath):client.command(storyPath,{stepRequestId:'step-a',action:'route'});
  if(['enter','choice'].includes(scenario))await pending;
  else await assert.rejects(pending,e=>scenario==='newSession'?e.key==='network.sessionChanged':e.code==='STALE_STATE'&&e.messages?.ko.includes('다시 선택'));
  assert.equal(calls.length,['enter','choice','repeat'].includes(scenario)?2:1,scenario);
  if(calls.length===2)assert.deepEqual(calls[1],{...calls[0],expectedVersion:3});
 }
});

test('첫 생존 응답이 앞서면 자동 회복 이후 버전으로 월드 입장을 한 번만 요청한다',async()=>{
 const client=new Client();
 const before={protocolVersion:2,generation:1,epoch:1,cursor:5,location:{id:'city'},me:{id:'a',mode:'FIELD',version:2}};
 const latest={...before,cursor:6,me:{...before.me,version:3}};
 client.state=before;
 client.progressHead={generation:1,epoch:1,cursor:6};
 const calls=[];
 client.request=async(path,body)=>{
  calls.push([path,body?.expectedVersion]);
  return body?{state:latest}:latest;
 };
 await client.command('/v1/world/enter');
 assert.deepEqual(calls,[['/v1/game/state',undefined],['/v1/world/enter',3]]);
});

test('로그아웃은 소포 조회를 먼저 취소하고 늦은 타이머의 추가 조회를 막는다',async t=>{
 const client=new Client();
 client.stopped=false;
 client.tokens={access_token:'session'};
 const path='/v2/accounts/me/parcels/notice';
 const calls=[];
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  calls.push(url);
  if(url===path)return new Promise((resolve,reject)=>{
   options.signal.addEventListener('abort',()=>{calls.push('cancel');reject(options.signal.reason)});
  });
  return new Response(null,{status:204});
 });
 const cancelled=assert.rejects(client.request(path),{key:'network.sessionChanged'});
 const loggedOut=client.logout();
 await assert.rejects(client.request(path),{key:'network.sessionChanged'});
 await cancelled;
 assert.equal(await loggedOut,true);
 assert.deepEqual(calls,[path,'cancel','/v1/auth/logout']);
});

test('개발 프록시에서는 실시간 티켓만 짧게 기다리고 일반 명령의 기한은 유지한다',async t=>{
 const client=new Client();
 const deadlines=[];
 t.mock.method(globalThis,'setTimeout',(_callback,ms)=>{deadlines.push(ms);return 0});
 t.mock.method(globalThis,'clearTimeout',()=>{});
 t.mock.method(globalThis,'fetch',async()=>Response.json({ok:true}));
 await client.request('/v1/realtime/tickets',{});
 await client.request('/v1/world/enter',{});
 assert.deepEqual(deadlines,[5000,30000]);
});

test('장면 마무리 중 상태가 갱신돼도 같은 완료 요청만 한 번 다시 보낸다', async () => {
 const path = '/v1/game/story/prologue';
 const step = {sceneId:'CS-GARAM-SC0070',stepId:'end',op:'complete',status:'WAIT_EVENT',requestId:'end-70',action:'CONFIRM'};
 for (const change of [{}, {requestId:'other'}, {op:'battle'}, {action:'OTHER'}, {status:'COMPLETED'}]) {
  const client = new Client();
  const before = {generation:1,epoch:1,location:{id:'city'},me:{id:'a',mode:'FIELD',version:2,storyPrologue:step,position:{column:17,row:17}}};
  const latest = structuredClone(before);
  latest.me.version++;
  Object.assign(latest.me.storyPrologue,change);
  client.state=before;
  client.accept=state=>{client.state=state;};
  const calls=[];
  client.request=async(url,body)=>{
   if(url==='/v1/game/state')return latest;
   calls.push(body);
   if(calls.length===1)throw new ApiError('STALE_STATE','갱신 필요',409);
   return {state:latest};
  };
  const pending=client.command(path,{stepRequestId:step.requestId,action:step.action});
  if(Object.keys(change).length){
   await assert.rejects(pending,e=>e.code==='STALE_STATE');
   assert.equal(calls.length,1);
  }else{
   await pending;
   assert.deepEqual(calls,[calls[0],{...calls[0],expectedVersion:3}]);
  }
 }
});

test('Cognito 계정과 다른 캐릭터는 선택 프로필과 세대가 일치할 때만 연결한다',async t=>{
 const originalLocationValue=globalThis.location;
 t.after(()=>{if(originalLocationValue===undefined)delete globalThis.location;else globalThis.location=originalLocationValue;});
 globalThis.location={origin:'http://localhost'};
 t.mock.method(globalThis,'fetch',async()=>Response.json({access_token:'login',refresh_token:'refresh',expires_in:900}));
 for(const selectedPlayerProfile of [{user_id:'hero',generation:2},{user_id:'other',generation:2},{user_id:'hero',generation:3}]){
  const currentGameClient=new Client();
  const installedPlayerStates=[];
  currentGameClient.scheduleRefresh=()=>{};
  currentGameClient.connect=async()=>{};
  currentGameClient.onState=receivedPlayerState=>installedPlayerStates.push(receivedPlayerState);
  currentGameClient.request=async(requestPath,requestBody,requestMethod,requestToken)=>{
   assert.equal(requestToken,'login');
   if(requestPath==='/v1/auth/session')return {user_id:'account',generation:2};
   if(requestPath==='/v1/game/state')return {me:{id:'hero'},generation:2};
   assert.equal(requestPath,'/v1/auth/me');
   return {ok:true,...selectedPlayerProfile};
  };
  const pendingLoginResult=currentGameClient.loginWithCognito({code:'new',code_verifier:'v'.repeat(43)});
  if(selectedPlayerProfile.user_id==='hero' && selectedPlayerProfile.generation===2){
   assert.equal(await pendingLoginResult,true);
   assert.equal(currentGameClient.tokens.user_id,'hero');
   assert.equal(installedPlayerStates.length,1);
  }else{
   await assert.rejects(pendingLoginResult,/로그인 세션/);
   assert.equal(installedPlayerStates.length,0);
  }
  currentGameClient.disconnect();
 }
});

test('전환 응답 유실 시 프로필과 다른 캐릭터 또는 이전 세대로 재연결하지 않는다',async()=>{
 for(const recoveredPlayerState of [
  {generation:5,me:{id:'other'}},{generation:4,me:{id:'second'}},{generation:5,me:{id:'second'}},
 ]){
  const currentGameClient=new Client();
  currentGameClient.stopped=false;
  currentGameClient.tokens={user_id:'first',access_token:'token'};
  currentGameClient.state={me:{id:'first'},generation:4};
  const connectedPlayerIds=[];
  const receivedRequestPaths=[];
  currentGameClient.request=async currentRequestPath=>{
   receivedRequestPaths.push(currentRequestPath);
   if(currentRequestPath==='/v1/game/state')return recoveredPlayerState;
   if(currentRequestPath==='/v1/auth/me')return {ok:true,user_id:'second',generation:5};
   throw new Error('응답 유실');
  };
  currentGameClient.scheduleRefresh=()=>{};
  currentGameClient.connect=async()=>connectedPlayerIds.push(currentGameClient.state.me.id);
  await assert.rejects(currentGameClient.switchStoryCharacter('second','SEASON'));
  const confirmedSelection=recoveredPlayerState.generation===5 && recoveredPlayerState.me.id==='second';
  assert.deepEqual(connectedPlayerIds,confirmedSelection?['second']:[]);
  assert.deepEqual(receivedRequestPaths,['/v2/players/me/story-characters','/v1/auth/me','/v1/game/state']);
  currentGameClient.disconnect();
 }
});

test('이동·전투 응답을 잃고 소켓이 교체되면 이전 명령을 재전송하지 않는다', async()=>{
 for(const commandApiPath of ['/v1/game/moves','/v1/game/battle/commands']){
  const currentGameClient=new Client();
  currentGameClient.state={me:{version:7},battle:{version:3}};
  currentGameClient.socket={};
  let submittedCommandCount=0;
  currentGameClient.request=async()=>{
   submittedCommandCount++;
   currentGameClient.socket=null;
   throw new TypeError('offline');
  };
  await assert.rejects(currentGameClient.command(commandApiPath),/offline/);
  assert.equal(submittedCommandCount,1);
 }
});

test('휴식 상태 충돌 시 최신 상태를 한 번만 조회하고 명령은 다시 보내지 않는다',async()=>{
 for(const path of ['/v1/game/rest/start','/v1/game/rest/stop']){
  const {client}=travelClient();
  const requests=[];
  const latest={...client.state,cursor:16,me:{...client.state.me,version:6,fieldRest:{active:true}}};
  client.request=async url=>{
   requests.push(url);
   if(url==='/v1/game/state')return latest;
   throw new ApiError('STALE_STATE','HTTP 409',409);
  };
  await assert.rejects(client.command(path),error=>error.messages?.ko.includes('다시 선택'));
  assert.deepEqual(requests,[path,'/v1/game/state']);
  assert.equal(client.state.me.version,6);
 }
});

test('스토리 인계는 최신 단계에서 한 번만 보내고 충돌 뒤에는 직접 재선택한다', async () => {
  for (const scenario of ['same','recovered','completed','otherAction','movement','reconnect','conflict','lost']) {
    const client = new Client();
    const step = {op:'interact', status:'WAIT_EVENT', sceneId:'CS-GARAM-SC0277', stepId:'terms',
      action:'terms', requestId:'terms-16'};
    client.state = {generation:1,epoch:1,location:{id:'stonewarm'},me:{id:'a',mode:'FIELD',version:2,
      position:{column:17,row:14},storyPrologue:step}};
    const latest = structuredClone(client.state);
    if (scenario !== 'same') latest.me.version++;
    if (scenario === 'completed') latest.me.storyPrologue = {...step,op:'say',requestId:'next'};
    if (scenario === 'otherAction') latest.me.storyPrologue.action = 'other';
    if (scenario === 'movement') latest.me.position.row++;
    const sent = [];
    client.accept = state => {client.state = state;};
    client.recoverConnection = () => {};
    client.request = async (path, body) => {
      if (path === '/v1/game/state') {
        if (scenario === 'reconnect') client.connectionAttempt++;
        return latest;
      }
      sent.push(body);
      if (scenario === 'lost') throw new Error('response lost');
      if (scenario === 'conflict' && sent.length === 1) throw new ApiError('STALE_STATE','갱신 필요',409);
      return {state:latest};
    };
    const submit = () => client.command('/v1/game/story/prologue',{action:step.action,stepRequestId:step.requestId});
    if (['same','recovered'].includes(scenario)) await submit();
    else await assert.rejects(submit(), error => scenario === 'lost' ? error.message === 'response lost' : error.code === 'STALE_STATE');
    assert.equal(sent.length,['same','recovered','lost','conflict'].includes(scenario) ? 1 : 0,scenario);
    if (sent.length) assert.equal(sent[0].expectedVersion,latest.me.version);
    if (scenario === 'conflict') {
      latest.me.version++;
      await submit();
      assert.equal(sent.length,2);
      assert.notEqual(sent[1].requestId,sent[0].requestId);
      assert.equal(sent[1].expectedVersion,latest.me.version);
    }
    assert.equal(client.state.me.storyPrologue.requestId,latest.me.storyPrologue.requestId);
  }
});

test('오픈월드 도시 재접속은 같은 순번에서도 새 지도를 받고 입장 명령을 자동 전송하지 않는다',async()=>{
 const originals={WebSocket:globalThis.WebSocket,document:globalThis.document,location:globalThis.location};
 const requests=[];
 let ws;
 class Socket {
  static OPEN=1;readyState=1;sent=[];
  constructor(){ws=this;}
  send(data){this.sent.push(JSON.parse(data));}
  close(){}
 }
 const client=new Client();
 try{
  Object.assign(globalThis,{WebSocket:Socket,document:{addEventListener(){},removeEventListener(){}},location:{href:'http://localhost/'}});
  const pos={column:1,row:1};
  const state={protocolVersion:2,generation:3,epoch:4,cursor:8,serverTime:100,location:{id:'room'},
    map:{id:'town',safeTown:true,blocked:[]},me:{id:'hero',openWorldOnly:true,mode:'FIELD',position:pos,fp:7}};
  client.stopped=false;
  client.state=state;
  client.request=async path=>{requests.push(path);return {ticket:'ticket',resumeSupported:true};};
  const latest={...state,map:{...state.map,blocked:[pos]}};
  for(let i=0;i<2;i++){
   await client.connect();
   ws.onopen();
   assert.equal(ws.sent[0].resume,undefined);
   ws.onmessage({data:JSON.stringify({type:'snapshot',state:latest})});
   assert.deepEqual(client.state.map.blocked,[pos]);
   assert.equal(client.state.me.fp,7);
  }
  assert.deepEqual(requests,['/v1/realtime/tickets','/v1/realtime/tickets']);
  client.state={...state,me:{...state.me,regionReviewActive:true}};
  await client.connect();
  ws.onopen();
  assert.equal(ws.sent[0].resume.cursor,8);
 } finally {
  client.disconnect();
  for(const [key,value] of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
 }
});

test('야외 재연결은 같은 순번과 중간 이벤트 이후 새 지도를 받아도 자동 입장하지 않는다',async()=>{
 const originals={WebSocket:globalThis.WebSocket,document:globalThis.document,location:globalThis.location};
 const requests=[];
 let ws;
 class Socket {
  static OPEN=1;readyState=1;sent=[];
  constructor(){ws=this;}
  send(data){this.sent.push(JSON.parse(data));}
  close(){}
 }
 const client=new Client();
 try{
  Object.assign(globalThis,{WebSocket:Socket,document:{addEventListener(){},removeEventListener(){}},location:{href:'http://localhost/'}});
  const state={protocolVersion:2,generation:3,epoch:4,cursor:8,serverTime:100,location:{id:'room'},
    map:{id:'field',safeTown:false,columns:3,rows:3,connections:[],blocked:[],contentGeneration:1},
    me:{id:'hero',openWorldOnly:true,playMode:'WORLD_STORY',mode:'FIELD',position:{column:1,row:1},fp:7}};
  client.stopped=false;
  client.state=state;
  client.request=async path=>{requests.push(path);return {ticket:'ticket',resumeSupported:true};};
  const send=frame=>ws.onmessage({data:JSON.stringify(frame)});
  await client.connect();
  ws.onopen();
  send({type:'resumed',...ws.sent[0].resume});
  send({type:'state',state:{...state,cursor:9}});
  assert.equal(client.state.cursor,9);
  await client.connect();
  ws.onopen();
  assert.equal(ws.sent[0].resume.cursor,9);
  const blocked=[{column:1,row:0},{column:0,row:1},{column:2,row:1},{column:1,row:2}];
  send({type:'snapshot',state:{...state,cursor:9,map:{...state.map,blocked,contentGeneration:2}}});
  assert.deepEqual(client.state.map.blocked,blocked);
  assert.equal(client.state.map.contentGeneration,2);
  assert.deepEqual(requests,['/v1/realtime/tickets','/v1/realtime/tickets']);
 }finally{
  client.disconnect();
  for(const [key,value] of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
 }
});

test('세션 연장 중에는 티켓 요청을 기다리고 갱신 실패 시 이전 토큰을 보내지 않는다', async () => {
  for (const renewalSucceeded of [true, false]) {
    const currentGameClient = new Client();
    currentGameClient.stopped = false;
    const pendingTokenRefresh = Promise.withResolvers();
    currentGameClient.refreshRequest = pendingTokenRefresh.promise;
    const requestedTicketPaths = [];
    currentGameClient.request = async path => {
      requestedTicketPaths.push(path);
      throw new ApiError('SESSION_EXPIRED','expired',401);
    };
    currentGameClient.onStatus = () => {};
    const pendingGameConnection = currentGameClient.connect();
    assert.deepEqual(requestedTicketPaths, []);
    pendingTokenRefresh.resolve(renewalSucceeded);
    await pendingGameConnection;
    assert.deepEqual(requestedTicketPaths, renewalSucceeded ? ['/v1/realtime/tickets'] : []);
  }
});

test('전투 채팅의 다른 방 프레임은 버리고 같은 세션에서만 한 번 다시 승인한다', async()=>{
 const originalSocketClass=globalThis.WebSocket, originalLocationValue=globalThis.location;
 const createdSocketEntries=[];
 class BattleChatSocket {
  static OPEN=1;
  readyState=1;
  constructor(){createdSocketEntries.push(this);}
  close(){this.readyState=3;}
 }
 try {
  globalThis.WebSocket=BattleChatSocket;
  globalThis.location={href:'http://localhost/'};
  for(const approvalScenario of ['recover','changed','again','expired']){
   const activeGameClient=new Client();
   try {
    activeGameClient.stopped=false;
    activeGameClient.state={me:{id:'player'},generation:1,epoch:2,location:{id:'battle',chatRoomId:'battle:1'}};
    const receivedChatMessages=[];
    let issuedTicketCount=0, refreshedStateCount=0;
    activeGameClient.onChat=messages=>receivedChatMessages.push(...messages);
    activeGameClient.request=async()=>({ticket:String(++issuedTicketCount)});
    activeGameClient.refreshFieldPoints=async()=>{
     refreshedStateCount++;
     if(approvalScenario==='changed') activeGameClient.state={...activeGameClient.state,epoch:3};
    };
    const pendingChatApproval=activeGameClient.connectCurrentChatRoom(()=>true);
    const approvalOutcome=approvalScenario==='recover'?pendingChatApproval:assert.rejects(pendingChatApproval);
    await Promise.resolve();
    const deliverChatFrame=(room,generation=1)=>createdSocketEntries.at(-1).onmessage({
     data:JSON.stringify({type:'chat',generation,epoch:2,room,messages:[room]})
    });
    deliverChatFrame('map:old',approvalScenario==='expired'?0:1);
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(receivedChatMessages,[]);
    assert.equal(refreshedStateCount,approvalScenario==='expired'?0:1);
    const expectsSecondTicket=['recover','again'].includes(approvalScenario);
    assert.equal(issuedTicketCount,expectsSecondTicket?2:1);
    if(expectsSecondTicket) deliverChatFrame(approvalScenario==='recover'?'battle:1':'map:old');
    await approvalOutcome;
    assert.deepEqual(receivedChatMessages,approvalScenario==='recover'?['battle:1']:[]);
   } finally {activeGameClient.disconnect();}
  }
 } finally {globalThis.WebSocket=originalSocketClass;globalThis.location=originalLocationValue;}
});
