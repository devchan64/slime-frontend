globalThis.document={documentElement:{}}
globalThis.localStorage={getItem:()=>null}
import {createRequire} from 'node:module'; globalThis.require=createRequire(import.meta.url)
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
const source=readFileSync('src/ui/App.tsx','utf8')
function part(a,b){const start=source.indexOf(a);assert.ok(start>=0);const end=source.indexOf(b,start);assert.ok(end>start);return source.slice(start,end)}
const walk=part('  async function walk(','  async function approachEncounter(')
const selection=part('  function discardWalk(','  const readyRequest')
const observe=part('      const guided=guidedWalk.current;', '      // 이동 응답')
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'ts',contents:`
import {Client} from './src/client/api'; export {Client}
import {fieldRoute,sameCell as same} from './src/ui/fieldNavigation'
import {fieldTravel,followFieldRoute} from './src/ui/fieldTravel'
import {trackWorldWalk,guidedSteps} from './src/ui/worldWalkResume'
import {createWorldWalkDisplay} from './src/ui/worldWalkDisplay'
import {isFieldStepFpError} from './src/ui/fieldStep'
import {ApiError} from './src/client/response'
import {LocalizedError} from './src/client/notice'
export {ApiError};export {fieldMovementEstimate} from './src/ui/terrainMovementCost'
const FIELD_ROUTE_UNAVAILABLE='app.noRouteError',WALK_FP_SHORTAGE='INSUFFICIENT_FP'
export function create(state,client,selected,change){
 const clearFieldCandidates=()=>{},setStoryMoveFailure=()=>{},updateSelection=x=>selected=x,renderer={},selectedStoryDestination=null,walkingTarget={},setWalking=()=>{}
 const travelConnection={current:{revision:0,online:true,ready:true}},stopWalking={current:false},guidedWalk={},stoppedDestination={}
 let walking
 const createFieldMovementPause=()=>async()=>change(cancelWalking)
 ${selection}
 ${walk}
 return {walk,select:setSelected,connection:travelConnection.current,steps:()=>guidedSteps(guidedWalk.current,state,selected),
 observe(receivedGameState){state=client.state=receivedGameState;${observe}}}
}`},bundle:true,write:false,format:'esm',platform:'node'})
const {Client,create,fieldMovementEstimate,ApiError}=await import('data:text/javascript;base64,'+Buffer.from('import.meta.glob=()=>({});import.meta.env={};'+bundle.outputFiles[0].text).toString('base64'))
function setup(map,points,stopAt,openWorldOnly=true){
 const sent=[]
 const exit=map.connections.find(p=>p.column===points.at(-1).column&&p.row===points.at(-1).row)
 const client={tokens:{user_id:'owner'},state:{generation:1,epoch:1,monsters:[],map:{startPoint:points[0],safeRadius:0,...map,name:map.id},channel:{id:'c'},location:{id:map.id},
  me:{id:'test',mode:'FIELD',hp:10,version:1,fp:400,openWorldOnly,position:points[0],worldDestination:{mapId:'reedhaven',revision:1}}},
  async command(path,{position}){
   sent.push(position)
   if(client.shortage)throw new ApiError('INSUFFICIENT_FP','FP',409)
   if(client.fail)throw new TypeError('offline')
   app.observe({...client.state,me:{...client.state.me,position}})
  }}
 const app=create(client.state,client,exit,cancel=>{
  if(sent.length===stopAt){cancel();stopAt=-1}
  client.pause?.(cancel)
 })
 return {sent,exit,app,client,begin:()=>app.walk(exit,points.slice(1),exit)}
}

const points=[{column:0,row:0},{column:1,row:0},{column:2,row:0}]
const map={id:'field',width:3,height:1,connections:[{...points[2],id:'east',target:'other'}],blocked:[],terrain:[],tiles:[]}
for(const mode of ['409','lost','miss','failed','generation','destination','newer','stop','regular']) test('이동 상태 재조회와 전송 순서 / '+mode,async()=>{
 const c=new Client()
 const {client,exit}=setup(map,points,-1)
 c.tokens=client.tokens
 c.state={...client.state,protocolVersion:2,cursor:1,serverTime:1}
 const app=create(c.state,c,exit,()=>{})
 c.onState=s=>app.observe(s)
 const requests=[]
 const snapshot=(position,fp,version=2)=>({...c.state,cursor:version,me:{...c.state.me,position,fp,version}})
 c.request=async(path,body)=>{
   requests.push([path,body?.position,body?.expectedVersion,body?.requestId])
   if(body){
     assert.equal(path,'/v1/game/moves')
     if(mode==='regular'&&requests.length>1)return {state:snapshot(body.position,398,3)}
     if(mode==='stop')app.select(null)
     if(mode==='409'||mode==='regular')throw new ApiError('VERSION_CONFLICT','conflict',409)
     throw new TypeError('lost')
   }
   assert.equal(path,'/v1/game/state')
   if(mode==='failed')throw new TypeError('unavailable')
   const s=snapshot(points[1],399)
   if(mode==='generation')s.generation++
   if(mode==='destination')s.me.worldDestination={mapId:null,revision:2}
   if(mode==='newer')c.accept(snapshot(points[1],397,3))
   return ['409','miss','regular'].includes(mode)?snapshot(points[0],400):s
 }
 let failure
 try{
  if(mode==='regular')await app.walk(points[1],[points[1]])
  else await app.walk(exit,points.slice(1),exit)
 }catch(e){failure=e}
 const order=requests.map(r=>r[1]?'MOVE':'GET')
 assert.deepEqual(order,mode==='regular'?['MOVE','GET','MOVE']:['MOVE','GET'])
 const original=['409','miss','failed','generation'].includes(mode)
 assert.deepEqual(c.state.me.position,points[original?0:1])
 assert.equal(c.state.me.fp,original?400:mode==='newer'?397:mode==='regular'?398:399)
 assert.equal(c.state.generation,1)
 if(mode==='destination')assert.equal(c.state.me.worldDestination.revision,2)
 assert.ok(!app.steps())
 if(mode==='regular'){
  assert.equal(requests[2][2],2)
  assert.notEqual(requests[0][3],requests[2][3])
  assert.ok(!failure)
 }else assert.ok(failure)
})
test('일반 이동은 응답 유실 시 같은 ID와 버전으로 재시도한다',async()=>{
 const c=new Client()
 const {client,exit}=setup(map,points,-1)
 c.tokens=client.tokens
 c.state={...client.state,protocolVersion:2,cursor:1,serverTime:1}
 const app=create(c.state,c,exit,()=>{})
 c.onState=s=>app.observe(s)
 const payloads=[]
 c.request=async(path,body)=>{
  assert.equal(path,'/v1/game/moves')
  payloads.push(structuredClone(body))
  if(payloads.length===1)throw new TypeError('lost')
  return {state:{...c.state,cursor:2,me:{...c.state.me,position:points[1],version:2,fp:399}}}
 }
 await app.walk(points[1],[points[1]])
 assert.equal(payloads.length,2)
 assert.ok(payloads[0].requestId)
 assert.deepEqual(payloads[0],payloads[1])
 assert.equal(c.state.me.fp,399)
})

// 첫 칸과 출구는 같지만 정지 이후의 첫 방향과 남은 비용이 다르다.
const cell=(column,row)=>({column,row})
const fork={id:'fork',columns:4,rows:2,blocked:[],connections:[{...cell(3,0),id:'east',target:'next'}]}
const routes={
 protected:[cell(0,0),cell(1,0),cell(1,1),cell(2,1),cell(3,1),cell(3,0)],
 economy:[cell(0,0),cell(1,0),cell(2,0),cell(3,0)],
}
for(const [kind,route] of Object.entries(routes)){
 for(const pause of ['stop','localFP','serverFP']){
  test(kind+' / '+pause+' 이후 같은 출구의 잔여 비용과 전송 칸이 일치한다',async()=>{
   const h=setup(fork,route,1)
   await h.begin()
   h.app.select({...h.exit})
   if(pause!=='stop'){
    h.client.shortage=pause==='serverFP'
    h.client.state.me.fp=h.client.shortage?400:0
    await assert.rejects(h.app.walk())
    assert.deepEqual(h.sent,h.client.shortage?route.slice(1,3):route.slice(1,2))
    h.client.shortage=false
    h.client.state.me.fp=400
   }
   const remaining=h.app.steps()
   assert.deepEqual(remaining,route.slice(2))
   assert.equal(fieldMovementEstimate(fork,remaining).expected,kind==='protected'?4:2)
   const start=h.sent.length
   await h.app.walk()
   assert.deepEqual(h.sent.slice(start),remaining)
  })
 }
}
test('같은 출구의 절약 경로를 명시적으로 다시 고르면 보호 경로를 교체한다',async()=>{
 const h=setup(fork,routes.protected,1)
 await h.begin()
 await h.app.walk(h.exit,routes.economy.slice(2),h.exit)
 assert.deepEqual(h.sent,routes.economy.slice(1))
})
const changes={
 player:s=>s.me.id='other',generation:s=>s.generation++,content:s=>s.map.contentGeneration=2,
 revision:s=>s.me.worldDestination.revision++,cancel:s=>s.me.worldDestination.mapId=null,
 battle:s=>s.me.battleId='encounter',selection:(_,h)=>h.app.select(null),
 session:(_,h)=>h.client.tokens={...h.client.tokens},connection:(_,h)=>h.app.connection.revision++,
}
for(const [name,change] of Object.entries(changes)){
 test('재개 도중 무효화되면 다음 이동을 보내지 않는다 / '+name,async()=>{
  const h=setup(fork,routes.protected,1)
  await h.begin()
  h.client.pause=()=>{
   const state=structuredClone(h.client.state)
   change(state,h)
   h.app.observe(state)
  }
  await h.app.walk()
  assert.deepEqual(h.sent,routes.protected.slice(1,3))
  assert.ok(!h.app.steps())
 })
}
