import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentModuleBuild=await build({entryPoints:['src/client/channels.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {gateChannels,channelSeatRestriction,normalizeChannelAddress,parseChannelListing,compareChannelAddresses,channelMovementRestriction,channelTargetRestriction}=await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
const currentChannelRecord={id:'channel-one',address:'a1',mapDefinitionId:'meadow',status:'OPEN',onlineUsers:2,reservedSeats:3,capacity:30};
const currentGameState={channel:{id:'meadow',address:'a2',mapDefinitionId:'meadow'},map:{id:'meadow'},me:{mode:'FIELD',battleId:null,partyId:null,hp:10,fp:1},battle:null,reservation:null};

test('채널 주소는 대소문자·선행 0을 통일하고 큰 행 번호를 보존한다',()=>{
  for(const [currentAddressInput,currentExpectedAddress] of [['A1','a1'],['AA0022','aa22'],['Ba234','ba234'],['Z900719925474099312345','z900719925474099312345']])assert.equal(normalizeChannelAddress(currentAddressInput),currentExpectedAddress);
  for(const currentAddressInput of ['','a0','0a','a1\n',' a1','a 1','a-1','가1','ａ1','a١','a1b','a'.repeat(100)+'1'])assert.throws(()=>normalizeChannelAddress(currentAddressInput));
});

test('채널 목록은 중복·추가 필드·비정규 주소·불완전 인원 정보를 거절한다',()=>{
  assert.deepEqual(parseChannelListing([currentChannelRecord]),[currentChannelRecord]);
  for(const currentInvalidPatch of [{id:1},{address:'A1'},{address:'a01'},{address:'a1\n'},{mapDefinitionId:''},{status:'UNKNOWN'},{extra:1},{onlineUsers:4},{reservedSeats:-1},{capacity:1},{capacity:true},{capacity:Infinity},{reservedSeats:1.5}])assert.throws(()=>parseChannelListing([{...currentChannelRecord,...currentInvalidPatch}]));
  for(const currentInvalidValue of [null,{},[null],[currentChannelRecord,currentChannelRecord],[currentChannelRecord,{...currentChannelRecord,id:'two'}]])assert.throws(()=>parseChannelListing(currentInvalidValue));
  const {onlineUsers,reservedSeats,capacity,...currentLegacyRecord}=currentChannelRecord;
  assert.deepEqual(parseChannelListing([currentLegacyRecord]),[currentLegacyRecord]);
  assert.throws(()=>parseChannelListing([{...currentLegacyRecord,capacity:30}]));
});

test('2차원 주소 순서는 z 다음 aa이며 숫자는 문자열 순서로 정렬하지 않는다',()=>{
  const currentSortedAddresses=['aa22','a10','ba234','a2','z1'].map(currentAddressText=>({...currentChannelRecord,address:currentAddressText})).sort(compareChannelAddresses).map(currentChannelEntry=>currentChannelEntry.address);
  assert.deepEqual(currentSortedAddresses,['a2','a10','z1','aa22','ba234']);
});

test('파티·전투·회복·FP 조건과 대상 만석·다른 맵·입장 중지를 구분한다',()=>{
  assert.equal(channelMovementRestriction(currentGameState),null);
  for(const [currentPlayerPatch,currentExpectedReason] of [[{partyId:'party'},'channels.leaveParty'],[{battleId:'battle'},'channels.fieldRequired'],[{mode:'AWAY'},'channels.fieldRequired'],[{hp:0},'channels.recoveryRequired'],[{healthRecoveryPending:true},'channels.recoveryRequired'],[{fp:-1},'channels.fpRequired']])assert.equal(channelMovementRestriction({...currentGameState,me:{...currentGameState.me,...currentPlayerPatch}}),currentExpectedReason);
  assert.equal(channelMovementRestriction({...currentGameState,channel:undefined}),'channels.stateRequired');
  assert.equal(channelTargetRestriction(currentGameState,currentChannelRecord),null);
  for(const [currentEntryPatch,currentExpectedReason] of [[{reservedSeats:30},'channels.full'],[{status:'DRAINING'},'channels.closed'],[{mapDefinitionId:'iseulon'},'channels.differentMap'],[{id:'meadow'},'channels.alreadyHere']])assert.equal(channelTargetRestriction(currentGameState,{...currentChannelRecord,...currentEntryPatch}),currentExpectedReason);
  assert.equal(channelTargetRestriction(currentGameState,{id:'legacy',address:'z1',mapDefinitionId:'meadow',status:'OPEN'}),null);
});

test('소수 HP 생존 상태는 채널 이동을 허용하되 회복 대기 잠금은 유지한다',()=>{
 const currentFractionalState={...currentGameState,me:{...currentGameState.me,hp:0,healthDepleted:false,healthRecoveryPending:false}};
 assert.equal(channelMovementRestriction(currentFractionalState),null);
 assert.equal(channelMovementRestriction({...currentFractionalState,me:{...currentFractionalState.me,healthRecoveryPending:true}}),'channels.recoveryRequired');
 assert.equal(channelMovementRestriction({...currentFractionalState,me:{...currentFractionalState.me,healthDepleted:true}}),'channels.recoveryRequired');
});

test('오픈월드 채널 범위는 채널 ID에만 허용한다',()=>{
  const channel={...currentChannelRecord,id:'ow:sample:first:meadow-2'};
  assert.deepEqual(parseChannelListing([channel]),[channel]);
  for(const id of ['ow:sample::meadow','ow:one:--:meadow','ow:first:field','ow:sample:first:meadow:other','ow:sample:first:../field']){
    assert.throws(()=>parseChannelListing([{...channel,id}]));
  }
  assert.throws(()=>parseChannelListing([{...channel,mapDefinitionId:channel.id}]));
});

test('목적 맵의 같은 시즌 채널만 표시하고 만석과 폐쇄를 구분한다',()=>{
  const state={...currentGameState,me:{...currentGameState.me,openWorldOnly:true},
    channel:{...currentGameState.channel,id:'ow:sample:first:town'}};
  const listing=['ow:sample:first:meadow','ow:sample:first:alternate','ow:other:first:meadow',
    'ow:sample:second:meadow','meadow','ow:sample:first:ridge','ow:sample:first:third']
    .map((id,index)=>({...currentChannelRecord,id,address:'b'+(index+1)}));
  listing[0].reservedSeats=30;
  listing[1].status='DRAINING';
  listing[5].mapDefinitionId='ridge';
  const choices=gateChannels(state,'meadow',listing);
  assert.deepEqual(choices.map(row=>row.address),['b1','b2','b7']);
  assert.deepEqual(choices.map(channelSeatRestriction),['channels.full','channels.closed',null]);
  assert.deepEqual(gateChannels(currentGameState,'meadow',listing),[]);
});

test('출구에서 채널을 조회해도 이동하지 않으며 이동 전에 캐릭터와 위치를 다시 확인한다', async()=>{
  const {outputFiles}=await build({
    entryPoints:['src/ui/GateChannels.tsx'],bundle:true,write:false,format:'esm',platform:'node',
    jsx:'automatic',jsxImportSource:'preact',
    plugins:[{name:'gate',setup(builder){
      builder.onResolve({filter:/^(preact\/hooks|\.\.\/i18n)$/},({path})=>({path,namespace:'gate'}));
      builder.onLoad({filter:/.*/,namespace:'gate'},()=>({contents:`
        export const useState=value=>globalThis.gateState(value);
        export const useTranslation=()=>({t:key=>key});
      `}));
    }}],
  });
  const {GateChannels}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
  const values=[], moves=[];
  let index;
  globalThis.gateState=initial=>{
    const i=index++;
    return [values[i]??initial,value=>{values[i]=value}];
  };
  const position={column:3,row:4};
  const state={...currentGameState,channel:{id:'ow:sample:first:town'},generation:1,epoch:2,
    me:{id:'hero',openWorldOnly:true,position}};
  const entry={...currentChannelRecord,id:'ow:sample:first:meadow'};
  const client={state,request:async()=>[entry]};
  const render=()=>{
    index=0;
    return GateChannels({client,state,gate:{...position,target:'meadow'},travel:id=>moves.push(id)});
  };
  function buttons(node){
    if (Array.isArray(node)) return node.flatMap(buttons);
    if (!node?.props) return [];
    return node.type==='button' ? [node.props] : buttons(node.props.children);
  }
  await buttons(render())[0].onClick();
  assert.deepEqual(moves,[]);
  const enter=buttons(render()).at(-1);
  assert.equal(enter.children,'channels.gateEnter');
  client.state={...state,generation:2};
  enter.onClick();
  client.state={...state,me:{...state.me,position:{column:3,row:5}}};
  enter.onClick();
  assert.deepEqual(moves,[]);
  client.state=state;
  enter.onClick();
  assert.deepEqual(moves,[entry.id]);
});
