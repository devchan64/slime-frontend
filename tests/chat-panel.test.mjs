import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles}=await build({entryPoints:['src/ui/ChatPanel.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'chat-panel-hooks',setup(currentBuildContext){
  currentBuildContext.onResolve({filter:/^preact\/hooks$/},()=>({path:'preact/hooks',namespace:'chat-panel-hooks'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'chat-panel-hooks'},()=>({loader:'js',contents:`
    export const useRef=()=>globalThis.chatPanelHarness.chatLinesReference;
    export const useEffect=callback=>globalThis.chatPanelHarness.effectCallbacks.push(callback);
  `}));
}}]});
const {ChatPanel}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

function findChatLinesNode(currentNode) {
  if (Array.isArray(currentNode)) return currentNode.map(findChatLinesNode).find(Boolean);
  if (!currentNode || typeof currentNode !== 'object') return undefined;
  if (currentNode.props?.class === 'chat-lines') return currentNode;
  return findChatLinesNode(currentNode.props?.children);
}

test('대화 패널은 최신 메시지가 반영되면 마지막 대화로 스크롤한다',()=>{
  const previousHarness=globalThis.chatPanelHarness;
  const chatLinesElement={scrollTop:0,scrollHeight:840};
  globalThis.chatPanelHarness={chatLinesReference:{current:null},effectCallbacks:[]};
  try {
    const renderedChatPanel=ChatPanel({heroName:'가람',title:'채널 대화',messages:[
      {id:'message-one',at:3600,name:'첫 사용자',text:'먼저 보낸 대화'},
      {id:'self',kind:'USER',name:'가람',text:'같은 이름'},
      {id:'notice',kind:'SYSTEM',name:'시스템',text:'공지'},
      {id:'message-two',kind:'USER',name:'둘째 사용자',text:'가장 최근 대화'},
    ],value:'',disabled:false,onChange:()=>{},onSubmit:()=>{}});
    const chatLinesNode=findChatLinesNode(renderedChatPanel);
    assert.ok(chatLinesNode);
    const timestamp=chatLinesNode.props.children[0].props.children.find(node=>node?.type==='time');
    assert.equal(timestamp.props.children.join(''),'10:00 KST');
    assert.ok(!chatLinesNode.props.children[1].props.children.some(node=>node?.type==='time'));
    assert.deepEqual(chatLinesNode.props.children.map(line=>line.props.children[0].props.children),
      ['첫 사용자 (가람)', '가람', '시스템', '둘째 사용자 (가람)']);
    chatLinesNode.ref.current=chatLinesElement;
    globalThis.chatPanelHarness.effectCallbacks.forEach(currentEffectCallback=>currentEffectCallback());
    assert.equal(chatLinesElement.scrollTop,840);
  } finally {
    globalThis.chatPanelHarness=previousHarness;
  }
});

test('구독 승인 전에는 양식 제출도 차단하고 승인 후에는 직접 제출한 초안만 보낸다',()=>{
  const previousChatHarness=globalThis.chatPanelHarness;
  globalThis.chatPanelHarness={chatLinesReference:{current:null},effectCallbacks:[]};
  try {
    const submittedChatMessages=[];
    const currentDraftText='전환 전 작성';
    const renderChannelForm=(currentChannelTitle,isSubmissionBlocked)=>ChatPanel({
      heroName:'가람',title:currentChannelTitle,messages:[],value:currentDraftText,
      disabled:isSubmissionBlocked,onChange:()=>{},onSubmit:()=>submittedChatMessages.push(currentChannelTitle),
    }).props.children.find(currentPanelChild=>currentPanelChild.type==='form');
    const pendingChannelForm=renderChannelForm('초원 a1',true);
    pendingChannelForm.props.onSubmit({preventDefault(){}});
    const approvedChannelForm=renderChannelForm('초원 a2',false);
    assert.equal(approvedChannelForm.props.children[0].props.value,currentDraftText);
    assert.deepEqual(submittedChatMessages,[]);
    approvedChannelForm.props.onSubmit({preventDefault(){}});
    assert.deepEqual(submittedChatMessages,['초원 a2']);
  } finally {
    globalThis.chatPanelHarness=previousChatHarness;
  }
});

test('스토리 주인공 이름은 응답의 언어별 값을 따르고 과거 응답은 기본 표시를 사용한다', async () => {
  const bundle = await build({entryPoints:['src/client/protagonist.ts'],bundle:true,write:false,format:'esm',platform:'node'});
  const {protagonistName} = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
  const player = {name:'별명', protagonistNames:{ko:'나래',en:'Narae'}};
  assert.equal(protagonistName(player,'ko','주인공'),'나래');
  assert.equal(protagonistName(player,'en','Protagonist'),'Narae');
  assert.equal(protagonistName({},'ko','주인공'),'주인공');
});

test('스토리 전환 중 이전 스토리이나 스토리 미상의 슬롯 응답을 표시하지 않는다', async () => {
  const bundle = await build({entryPoints:['src/client/protagonist.ts'],bundle:true,write:false,format:'esm',platform:'node'});
  const {matchesSaveSeason} = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
  assert.equal(matchesSaveSeason('second','initial'),false);
  assert.equal(matchesSaveSeason('second',undefined),false);
  assert.equal(matchesSaveSeason(undefined,'initial'),false);
  assert.equal(matchesSaveSeason('second','second'),true);
  assert.equal(matchesSaveSeason(undefined,undefined),true);
});

const messageSyncBundle = await build({
  entryPoints:['src/ui/directMessageSync.ts'],bundle:true,write:false,format:'esm',platform:'node',
});
const {createMessageNoticeReader,acknowledgeReceivedMessages} = await import(
  `data:text/javascript;base64,${Buffer.from(messageSyncBundle.outputFiles[0].text).toString('base64')}`
);

test('수신 확인 뒤 도착한 이전 알림 성공이나 실패는 최신 미확인 건수를 덮지 않는다',async()=>{
  for (const previousRequestFails of [false,true]) {
    const pendingNoticeRequests=[];
    const displayedNoticeCounts=[];
    const readLatestNotice=createMessageNoticeReader({
      readDirectMessageNotice:()=>new Promise((resolveNoticeRequest,rejectNoticeRequest)=>pendingNoticeRequests.push({resolve:resolveNoticeRequest,reject:rejectNoticeRequest})),
    },currentNoticeCount=>displayedNoticeCounts.push(currentNoticeCount));
    const previousNoticeRequest=readLatestNotice(()=>true);
    const updatedNoticeRequest=readLatestNotice(()=>true);
    pendingNoticeRequests[1].resolve({count:0});
    await updatedNoticeRequest;
    if(previousRequestFails) pendingNoticeRequests[0].reject(new Error('지연 실패'));
    else pendingNoticeRequests[0].resolve({count:2});
    await previousNoticeRequest;
    const closedPanelRequest=readLatestNotice(()=>false);
    pendingNoticeRequests[2].resolve({count:1});
    await closedPanelRequest;
    assert.deepEqual(displayedNoticeCounts,[0]);
  }
});

test('개인 대화는 받은 메시지 중 영수증에 빠진 ID만 다음 갱신에서 다시 확인한다',async()=>{
  const submittedMessageGroups=[];
  const currentMessageClient={acknowledgeDirectMessages:async currentMessageIds=>{
    submittedMessageGroups.push(currentMessageIds);
    return {messageIds:[currentMessageIds[0]]};
  }};
  const currentHistoryEntries=['friend','hero','hero','hero'].map((currentRecipientId,currentMessageIndex)=>({messageId:String(currentMessageIndex+1),recipientId:currentRecipientId}));
  let acknowledgedMessageIds=new Set(['2','7']);
  for (const shouldRefreshNotice of [true,true,false]) {
    const currentSyncResult=await acknowledgeReceivedMessages(currentMessageClient,currentHistoryEntries,'hero',acknowledgedMessageIds);
    assert.equal(currentSyncResult.shouldRefreshNotice,shouldRefreshNotice);
    acknowledgedMessageIds=currentSyncResult.acknowledgedMessageIds;
  }
  assert.deepEqual(submittedMessageGroups,[['3','4'],['4']]);
  assert.deepEqual([...acknowledgedMessageIds],['2','3','4']);
});
