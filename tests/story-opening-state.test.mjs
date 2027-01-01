import {formatMessage} from '../src/i18n/catalog.mjs';
import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const currentModuleBuild=await build({stdin:{contents:"export {WorldUnavailableError} from '../client/response'; export * from './OpeningImage'; export * from './StoryProloguePanel'; export {useStoryPresentation} from './storyPresentation'; export * from './WorldDrawer'; export * from './journalRecords'; export * from './StoryScreenPlayer'; export {playbackHooks} from 'preact/hooks';",resolveDir:process.cwd()+'/src/ui'},bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',define:{'import.meta.url':JSON.stringify(import.meta.url),'import.meta.env':'{}'},plugins:[{name:'story-opening-dependencies',setup(currentBuildContext){
  currentBuildContext.onLoad({filter:/scenery[.]asset-list[.]yaml$/}, ({path}) => ({loader:"json", contents:JSON.stringify(parse(readFileSync(path,"utf8")))}));
  currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportValue=>({path:currentImportValue.path,namespace:'story-opening-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'story-opening-test'},currentImportValue=>({loader:'js',contents:currentImportValue.path==='preact/hooks'?`
    export const playbackHooks={};
    export const useState=value=>playbackHooks.state?.(value)??[value,()=>{}];
    let nextId=0;
    export const useId=()=>String(++nextId);
    export const useRef=value=>playbackHooks.ref?.(value)??({current:value});
    export const useEffect=(effect,deps)=>playbackHooks.effect?.(effect,deps);
    export const useLayoutEffect=useEffect;
    export const useContext=()=>null;
    export const useMemo=make=>make();
  `:`import {playbackHooks} from 'preact/hooks'; export const useTranslation=()=>({t:(key,values)=>values?.requiredHp ? [key,values.requiredHp,values.remainingHp].join('/') : key==='journal.inspectionProgress' ? [key,values.completed,values.remaining].join('/') : key,locale:playbackHooks.storyLocale ?? 'ko'});`}));
}}]});
const {WorldUnavailableError,openingCounter,OpeningImage,useStoryPresentation,StoryProloguePanel,requiresStoryAction,lockStoryDrawer,storyDefeatId,storyRetryGuide,WorldDrawer,renderJournalRecords,renderStoryRecords,StoryScreenPlayer,storySpeakerLabel,playbackHooks}=await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
function findStoryNode(currentTreeNode,currentPredicate){
 if(!currentTreeNode||typeof currentTreeNode!=='object')return null;
 if(currentPredicate(currentTreeNode))return currentTreeNode;
 if(typeof currentTreeNode.type==="function" && currentTreeNode.props?.imageSourceUrl) return findStoryNode(currentTreeNode.type(currentTreeNode.props),currentPredicate);
 for(const currentChildNode of [currentTreeNode.props?.children].flat(Infinity)){const currentMatch=findStoryNode(currentChildNode,currentPredicate);if(currentMatch)return currentMatch;}
 return null;
}
function renderOpeningPanel(currentStoryState,currentAdvanceScene=async()=>{},brokenLongsword=false){
 return StoryProloguePanel({brokenLongsword,currentPlayerData:{mode:'FIELD',position:{column:1,row:1},storyScriptVersion:2,...currentStoryState},
  currentFieldMap:{id:'meadow'},actionsAreDisabled:false,advanceStoryScene:currentAdvanceScene,openQuestJournal:()=>{}});
}

test('시작 대기 상태는 이야기 상태가 생략되거나 null이어도 시작 화면을 표시한다',()=>{
 for(const currentStoryState of [{storyProloguePending:true},{storyProloguePending:true,storyPrologue:null}]){
  const currentPanel=renderOpeningPanel(currentStoryState);
  assert.equal(currentPanel.props.class,'story-opening');
  assert.ok(findStoryNode(currentPanel,currentNode=>currentNode.type==='button' && currentNode.props.children==='journal.skipOpening'));
 }
 const currentPendingPanel=renderOpeningPanel({storyProloguePending:false});
 assert.ok(findStoryNode(currentPendingPanel,currentNode=>currentNode.type==='p' && currentNode.props.children==='journal.storyPending'));
});

test('진행 상태가 생략된 시작 화면의 버튼은 스토리 시작 명령을 보낸다',async()=>{
 const currentActions=[];
 const currentPanel=renderOpeningPanel({storyProloguePending:true},async currentAction=>currentActions.push(currentAction));
 const currentStartButton=findStoryNode(currentPanel,currentNode=>currentNode.type==='button' && currentNode.props.children==='journal.skipOpening');
 currentStartButton.props.onClick();
 await Promise.resolve();
 assert.deepEqual(currentActions,['START_SCRIPT']);
});

test('첫 대사 현장 밖에서는 도착 목표와 경로 확인을 표시한다',()=>{
 const panel=renderOpeningPanel({storyPrologue:{contentVersion:2,sceneId:'CS-GARAM-SC0027',stage:'PLAY',
  fixedCompanion:'raon',optionalCompanions:[],objectiveAction:'RETURN_TO_OBJECTIVE',
  objectiveLabel:'장면 현장까지 경로 확인',destination:{mapId:'stonewarm',column:12,row:15},
  currentRequirement:{kind:'arrival',label:'보호 면담 현장에 도착한다'}}});
 assert.ok(findStoryNode(panel,node=>node.type==='p' && node.props.children==='journal.storyRequirementArrival'));
 assert.ok(findStoryNode(panel,node=>node.type==='p' && node.props.children==='보호 면담 현장에 도착한다'));
 assert.equal(findStoryNode(panel,node=>node.type==='p' && node.props.children==='journal.storyRequirementReturnAction'),null);
});

test('다시 열린 도착 목표는 기존 보상이 지급 대기 중임을 안내한다',()=>{
 const panel=renderOpeningPanel({storyPrologue:{contentVersion:2,sceneId:'CS-GARAM-SC0018',stage:'PLAY',
  optionalCompanions:[],objectiveAction:'ARRIVE',destination:{mapId:'reed-crossing',column:20,row:16},
  arrivalReward:{moneyP:3,alreadyClaimed:false,status:'PENDING'}}});
 assert.ok(findStoryNode(panel,node=>node.type==='p' && node.props.children==='journal.storyArrivalRewardAlreadyPending'));
 assert.equal(findStoryNode(panel,node=>node.type==='p' && node.props.children==='journal.storyArrivalReward'),null);
});

test('확인한 현장 자료만 이전 장면 이후에도 열람할 수 있다',()=>{
 const currentPanel=renderOpeningPanel({storyProloguePending:false,storyPrologue:{contentVersion:2,sceneId:'CS-GARAM-SC0022',stage:'PLAY',title:'남은 문',optionalCompanions:[],fixedCompanion:null,confirmedRecords:{'CS-GARAM-SC0021':{'2':[['구출자 다미','발목 부상'],['찾는 동료 이든','미확인']]}}}});
 assert.ok(findStoryNode(currentPanel,currentNode=>currentNode.type==='summary' && currentNode.props.children==='journal.confirmedStoryRecords'));
 assert.ok(findStoryNode(currentPanel,currentNode=>currentNode.type==='dt' && currentNode.props.children==='구출자 다미'));
 assert.ok(findStoryNode(currentPanel,currentNode=>currentNode.type==='dd' && currentNode.props.children==='미확인'));
});

test('완료한 조사 내용은 이후 장면에서 읽고 이전 형식 기록과 중복하지 않는다',()=>{
 const progress={contentVersion:2,sceneId:'CS-GARAM-SC0035',stage:'PLAY',optionalCompanions:[],fixedCompanion:null,
  inspectionFindings:{'CS-GARAM-SC0034':{'1':{A:'종이 안쪽은 마르다',B:'최근 수레 자국'}}},
  sceneFindings:{'CS-GARAM-SC0034':{A:'중복된 옛 기록'},'CS-GARAM-SC0008':{C:'끈이 끊어졌다'}}};
 const panel=renderOpeningPanel({storyPrologue:progress});
 assert.ok(findStoryNode(panel,node=>node.type==='summary' && node.props.children==='journal.storyInspectionRecords'));
 for(const text of ['종이 안쪽은 마르다','최근 수레 자국','끈이 끊어졌다'])
  assert.ok(findStoryNode(panel,node=>node.type==='li' && node.props.children===text));
 assert.equal(findStoryNode(panel,node=>node.type==='li' && node.props.children==='중복된 옛 기록'),null);
});

test('후속 장면의 선행 기록이 누락되면 준비 중 안내 대신 확인할 항목을 표시한다',()=>{
 const currentBaseScene={contentVersion:2,sceneId:'CS-GARAM-SC0035',stage:'COMPLETE',title:'드러난 포위',optionalCompanions:[],fixedCompanion:null};
 const currentBlockedPanel=renderOpeningPanel({storyPrologue:{...currentBaseScene,continuationMissing:['cargo','battle']}});
 assert.ok(findStoryNode(currentBlockedPanel,currentNode=>currentNode.type==='p' && currentNode.props.children==='journal.storyContinuationMissing'));
 for(const currentKey of ['journal.storyMissingCargo','journal.storyMissingBattle'])
  assert.ok(findStoryNode(currentBlockedPanel,currentNode=>currentNode.type==='li' && currentNode.props.children===currentKey));
 assert.equal(findStoryNode(currentBlockedPanel,currentNode=>currentNode.type==='p' && currentNode.props.children==='journal.storyNextScenePending'),null);
 const currentCompletePanel=renderOpeningPanel({storyPrologue:currentBaseScene});
 assert.ok(findStoryNode(currentCompletePanel,currentNode=>currentNode.type==='p' && currentNode.props.children==='journal.storyNextScenePending'));
});

test('행동 단계에서는 구체적인 행동명을 달성 조건으로 바로 보여 준다',()=>{
 const currentScenePanel=renderOpeningPanel({storyPrologue:{contentVersion:2,sceneId:'CS-GARAM-SC0029',stage:'PLAY',
  fixedCompanion:'raon',optionalCompanions:[],currentRequirement:{kind:'interaction',label:'증언·가공 흔적과 연결한다'}}});
 assert.ok(findStoryNode(currentScenePanel,currentNode=>currentNode.type==='p' && currentNode.props.children==='증언·가공 흔적과 연결한다'));
 assert.equal(findStoryNode(currentScenePanel,currentNode=>currentNode.type==='p' && currentNode.props.children==='journal.storyRequirementInteraction'),null);
});

function renderCurrentStoryScreen(storyScreenFields, submitStoryCommand) {
 const renderedStoryPanel=renderOpeningPanel({storyPrologue:{stage:'PLAY',sceneId:'sample',contentVersion:2,
  optionalCompanions:[],...storyScreenFields}},submitStoryCommand);
 const currentPlayerNode=findStoryNode(renderedStoryPanel,currentNode=>currentNode.props?.currentStoryScreen);
 assert.ok(currentPlayerNode);
 return currentPlayerNode.type(currentPlayerNode.props);
}

test('페인 글 전용 발화만 초상화를 비우고 다음 발화의 초상화를 복원한다',()=>{
  const actor='아이';
  const first={actor,text:'첫 줄'};
  const hidden={actor,text:'글 전용 줄',textOnly:true};
  const last={actor,text:'마지막 줄'};
  function read(characterStory,traceLines,page,textOnly=false){
    const step={sceneId:'01.02',stepId:'watermark',requestId:'read',status:'WAIT_INPUT',
      characterStory,traceChapter:1,traceLines,textOnly,options:[{id:'CONTINUE'}]};
    const panel=StoryProloguePanel({currentFieldMap:{id:'meadow'},
      currentPlayerData:{id:'hero',mode:'FIELD',position:{column:1,row:1},
        achievementSeasonId:characterStory,storyPrologue:step},
      actionsAreDisabled:false,advanceStoryScene:async()=>assert.fail(),openQuestJournal:()=>{}});
    const reader=findStoryNode(panel,node=>node.props?.readingKey);
    const player=reader.type(reader.props);
    return player.type({...player.props,initialReadingPage:page});
  }
  const portrait=view=>findStoryNode(view,node=>node.props?.class==='story-speaker-portrait');
  const lines=[first,hidden,last];
  assert.ok(portrait(read('feinn',lines,0)));
  const middle=read('feinn',lines,1);
  assert.equal(portrait(middle),null);
  assert.ok(findStoryNode(middle,node=>node.props?.children===hidden.text));
  assert.ok(findStoryNode(middle,node=>node.props?.children==='journal.nextLine'));
  assert.ok(portrait(read('feinn',lines,2)));
  assert.equal(portrait(read('feinn',[first,hidden],1)),null);
  assert.equal(portrait(read('feinn',[first],0,true)),null);
  for(const story of ['saenyeok','trace']) assert.ok(portrait(read(story,lines,1)));
  assert.ok(portrait(StoryScreenPlayer({currentStoryScreen:{sceneId:'sample',beatIndex:1,
    speaker:'미레',line:'글 전용 줄',speakerPortrait:'/face',textOnly:true},
    actionsAreDisabled:false,onStoryAction:()=>assert.fail()})));
});

test('익명 화자는 공통 그림자 초상화를 쓰고 지문과 전용 초상화 오류는 제외한다',()=>{
 const anonymousStoryScreen=renderCurrentStoryScreen({speaker:'구출자',line:'여기 있어요.'});
 assert.equal(findStoryNode(anonymousStoryScreen,currentNode=>currentNode.type==='svg'),null);
 const portrait=findStoryNode(anonymousStoryScreen,currentNode=>currentNode.type==='img');
 assert.ok(portrait.props.src.endsWith('/assets/story/anonymous-main.png'));
 assert.equal(readFileSync(new URL('../src/assets/story/anonymous-main.png',import.meta.url)).toString('ascii',1,4),'PNG');
 const narrationStoryScreen=renderCurrentStoryScreen({speaker:'지문',line:'문이 열린다.'});
 assert.equal(findStoryNode(narrationStoryScreen,currentNode=>currentNode.type==='img'),null);
 const illustratedStoryScreen=renderCurrentStoryScreen({speaker:'미레',speakerPortrait:'/face',line:'여기예요.',
  propImage:{url:'/scene',alt:'열린 문',kind:'scene'}});
 assert.ok(findStoryNode(illustratedStoryScreen,currentNode=>currentNode.props?.alt==='열린 문'));
 const currentPortraitNode=findStoryNode(illustratedStoryScreen,currentNode=>currentNode.props?.src==='/face');
 const failedPortraitElement={hidden:false};
 currentPortraitNode.props.onError({currentTarget:failedPortraitElement});
 assert.equal(failedPortraitElement.hidden,true);
 assert.equal(findStoryNode(illustratedStoryScreen,currentNode=>currentNode.type==='svg'),null);
});

test('대사 중복 진행을 막고 서버가 보낸 순서와 선택 ID를 유지한다',()=>{
 const submittedStoryCommands=[];
 const submitStoryCommand=async currentStoryCommand=>submittedStoryCommands.push(currentStoryCommand);
 const currentDialogueScreen=renderCurrentStoryScreen({speaker:'주인공',line:'먼저 가자.'},submitStoryCommand);
 const nextDialogueButton=findStoryNode(currentDialogueScreen,currentNode=>currentNode.props?.children==='journal.nextLine');
 nextDialogueButton.props.onClick();
 nextDialogueButton.props.onClick();
 assert.deepEqual(submittedStoryCommands,['CONTINUE']);
 const currentChoiceScreen=renderCurrentStoryScreen({options:{A:'기다린다',B:'돌아간다'},optionOrder:['B','A']},submitStoryCommand);
 const firstChoiceButton=findStoryNode(currentChoiceScreen,currentNode=>currentNode.type==='button');
 assert.equal(firstChoiceButton.props.children,'돌아간다');
 firstChoiceButton.props.onClick();
 assert.deepEqual(submittedStoryCommands,['CONTINUE','B']);
});

test('필드 오프닝과 미완료 캐릭터 스토리는 명시적인 행동이 필요하다',()=>{
 for(const stage of ['PLAY','CHOICE','RESULT']){
  assert.equal(requiresStoryAction({mode:'FIELD',storyPrologue:{stage}}),true);
 }
 assert.equal(requiresStoryAction({mode:'FIELD',storyProloguePending:true}),true);
 assert.equal(requiresStoryAction({mode:'FIELD',storyPrologue:{stage:'COMPLETE'}}),false);
 assert.equal(requiresStoryAction({mode:'FIELD'}),false);
 assert.equal(requiresStoryAction({mode:'BATTLE',storyPrologue:{stage:'PLAY'}}),false);
});

test('가람편 연속 대사는 요청이 바뀌어도 수동으로 연 다음 장면까지 재생 설정을 이어받는다', context=>{
  const refs=[];
  context.after(()=>{delete playbackHooks.ref;});
  function render(requestId, op='say', sceneId='CS-GARAM-SC0123', id='hero'){
    let index=0;
    playbackHooks.ref=value=>refs[index++]??={current:value};
    const panel=renderOpeningPanel({id,achievementSeasonId:'initial',
      storyPrologue:{sceneId,stepId:requestId,requestId,status:'WAIT_INPUT',op,text:'식량',action:'CONTINUE'}});
    delete playbackHooks.ref;
    const step=findStoryNode(panel,node=>node.props?.step?.requestId===requestId);
    return step.props.readingPlayback;
  }
  const first=render('one');
  assert.ok(first);
  first.cycleSpeed();
  first.cycleSpeed();
  first.setAutomatic(true);
  const next=render('two');
  assert.equal(next.speed,2);
  assert.equal(next.automatic,true);
  assert.equal(render('end','complete'),undefined);
  const continued=render('three','say','CS-GARAM-SC0124');
  assert.equal(continued.automatic,true);
  assert.equal(continued.speed,2);
  render('four').setAutomatic(true);
  assert.equal(render('five','say','CS-GARAM-SC0123','other').automatic,false);
  const reading=render('reading');
  reading.cycleSpeed();reading.cycleSpeed();reading.setAutomatic(true);
  for(const op of ['interact','choice','inspect','battle','arrive']){
    assert.equal(render('pause',op),undefined);
    const restored=render('continue');
    assert.equal(restored.automatic,true);
    assert.equal(restored.speed,2);
  }
});

test('저장소가 없으면 가람편 설정은 현재 세션에만 유지한다',context=>{
  let refs=[];
  context.after(()=>{delete playbackHooks.ref;});
  const sessionPlayback={current:undefined};
  const sessionDialogue={current:null};
  function render(sceneId,stepId,column){
    let index=0;
    playbackHooks.ref=value=>refs[index++]??={current:value};
    const panel=StoryProloguePanel({sessionPlayback,sessionDialogue,currentFieldMap:{id:'meadow'},resumeFieldMovement:()=>{},
      currentPlayerData:{id:'hero',mode:'FIELD',position:{column,row:1},storyScriptVersion:2,
        storyPrologue:{sceneId,stepId,requestId:stepId,status:'WAIT_INPUT',op:'say',text:'회합',action:'CONTINUE',
          region:{position:{mapId:'meadow',column:2,row:1}}}},actionsAreDisabled:false});
    return findStoryNode(panel,node=>node.props?.step?.requestId===stepId).props;
  }
  const previous=render('CS-GARAM-SC0172','s22',2).readingPlayback;
  previous.cycleSpeed();previous.cycleSpeed();previous.setAutomatic(true);
  const away=render('CS-GARAM-SC0173','s01',1);
  assert.equal(away.readingPlayback,undefined);
  away.resume();
  refs=[];
  const arrived=render('CS-GARAM-SC0173','s01',2).readingPlayback;
  assert.equal(arrived.speed,2);
  assert.equal(arrived.automatic,true);
  refs=[];
  const next=render('CS-GARAM-SC0174','s02',2).readingPlayback;
  assert.equal(next.automatic,true);
  assert.equal(next.speed,2);
  refs=[];
  sessionPlayback.current=undefined;
  assert.equal(render('CS-GARAM-SC0174','s02',2).readingPlayback.automatic,false);
});

test('가람편 재로그인 시 같은 플레이어만 설정을 복원한다',context=>{
  const values=new Map();
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>values.get(key), setItem:(key,value)=>values.set(key,value)
  }});
  context.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;});
  let refs=[];
  context.after(()=>{delete playbackHooks.ref;});
  const sessionPlayback={current:undefined};
  const sessionDialogue={current:null};
  function render(sceneId,stepId,column,id='hero'){
    let index=0;
    playbackHooks.ref=value=>refs[index++]??={current:value};
    const panel=StoryProloguePanel({sessionPlayback,sessionDialogue,currentFieldMap:{id:'meadow'},resumeFieldMovement:()=>{},
      currentPlayerData:{id,mode:'FIELD',position:{column,row:1},storyScriptVersion:2,
        storyPrologue:{sceneId,stepId,requestId:stepId,status:'WAIT_INPUT',op:'say',text:'회합',action:'CONTINUE',
          region:{position:{mapId:'meadow',column:2,row:1}}}},actionsAreDisabled:false});
    return findStoryNode(panel,node=>node.props?.step?.requestId===stepId).props;
  }
  function newSession(id) {
    refs=[];
    sessionPlayback.current=undefined;
    return render('CS-GARAM-SC0174','s02',2,id).readingPlayback;
  }
  const first=newSession('hero');
  first.cycleSpeed();
  first.cycleSpeed();
  first.setAutomatic(true);
  const restored=newSession('hero');
  assert.equal(restored.automatic,true);
  assert.equal(restored.speed,2);
  const other=newSession('other');
  assert.equal(other.automatic,false);
  assert.equal(other.speed,1);
  values.set([...values.keys()][0],'{');
  assert.equal(newSession('hero').automatic,false);
});

test('자동 재생은 순수 대사에서만 제공한다',()=>{
 const dialogue={line:'여기예요.',currentRequirement:{kind:'dialogue'}};
 const autoButton=node=>node.props?.children==='journal.autoPlay';
 const screen=renderCurrentStoryScreen(dialogue);
 const controls=findStoryNode(screen, node=>node.props?.class?.includes('story-playback-controls'));
 assert.ok(findStoryNode(controls,autoButton));
 const line=findStoryNode(screen,node=>node.props?.class==='story-dialogue-turn');
 const actions=screen.props.children[0];
 assert.ok(actions.props.children.includes(controls));
 assert.ok(findStoryNode(actions,node=>node.props?.children==='journal.nextLine'));
 assert.ok(screen.props.children.indexOf(line)>0);
 for(const extra of [{options:{A:'확인'}},{objectiveAction:'ARRIVE'},{currentRequirement:{kind:'inspection'}},{currentRequirement:{kind:'battle'}}]){
  assert.equal(findStoryNode(renderCurrentStoryScreen({...dialogue,...extra}),autoButton),null);
 }
});

test('스토리 잠금 중 닫기와 Esc를 차단하고 해제 후 기존 조작을 복원한다',()=>{
 for(const preventDismissal of [true,false]){
  let closes=0, prevented=false;
  const drawer=WorldDrawer({preventDismissal,onClose:()=>closes++});
  const button=findStoryNode(drawer,node=>node.type==='button');
  assert.equal(!!button,!preventDismissal);
  drawer.props.onCancel({preventDefault:()=>{prevented=true;}});
  assert.equal(prevented,true);
  assert.equal(closes,preventDismissal?0:1);
  button?.props.onClick();
  assert.equal(closes,preventDismissal?0:2);
 }
});

test('완료·만료 기록을 접고 수령 중인 의뢰와 활성 임무를 앞에 둔다',()=>{
 const records=renderJournalRecords(['COMPLETED','ACCEPTED','EXPIRED','ACTIVE'].map(status=>({status})),'종료',item=>item.status);
 assert.deepEqual(findStoryNode(records,node=>node.type==='ul').props.children,['ACCEPTED','ACTIVE']);
 const history=findStoryNode(records,node=>node.type==='details');
 assert.ok(!history.props.open);
 assert.deepEqual(findStoryNode(history,node=>node.type==='ul').props.children,['COMPLETED','EXPIRED']);
});

// 플레이어와 URL로 교체되는 그림 버튼의 상태·효과 수명을 독립적으로 재현한다.
function storyPlaybackMount() {
  const savedHookValues = [];
  const activeHookEffects = [];
  return {
    render(renderCurrentComponent) {
      let currentHookIndex = 0;
      playbackHooks.state = initialHookValue => {
        const savedHookIndex = currentHookIndex++;
        if (!(savedHookIndex in savedHookValues)) savedHookValues[savedHookIndex] = initialHookValue;
        return [savedHookValues[savedHookIndex], nextHookValue => {
          savedHookValues[savedHookIndex] = typeof nextHookValue === 'function'
            ? nextHookValue(savedHookValues[savedHookIndex]) : nextHookValue;
        }];
      };
      playbackHooks.ref = initialHookValue => savedHookValues[currentHookIndex++] ??= {current:initialHookValue};
      playbackHooks.effect = (runHookEffect, effectInputValues) => {
        const savedHookIndex = currentHookIndex++;
        const previousHookEffect = activeHookEffects[savedHookIndex];
        if (previousHookEffect && effectInputValues?.every((inputValue, inputIndex) =>
          Object.is(inputValue, previousHookEffect.inputs[inputIndex]))) return;
        previousHookEffect?.cleanup?.();
        activeHookEffects[savedHookIndex] = {inputs:effectInputValues, cleanup:runHookEffect()};
      };
      try { return renderCurrentComponent(); }
      finally { delete playbackHooks.state; delete playbackHooks.ref; delete playbackHooks.effect; }
    },
    close() { activeHookEffects.forEach(currentHookEffect => currentHookEffect.cleanup?.()); },
  };
}

test('새녘은 현재 삽화가 보인 뒤 발화 시간을 보장하고 이전 그림 이벤트를 무시한다', testContext => {
  const savedBrowserGlobals = {window:globalThis.window, document:globalThis.document};
  const scheduledReadingTimers = new Map();
  globalThis.window = {
    setTimeout(callback, delay) { scheduledReadingTimers.set(callback, delay); return callback; },
    clearTimeout(callback) { scheduledReadingTimers.delete(callback); },
  };
  globalThis.document = Object.assign(new EventTarget(), {hidden:false});
  testContext.after(() => Object.assign(globalThis, savedBrowserGlobals));
  for (const currentReadingSpeed of [1,2]) {
    const playerHookMount = storyPlaybackMount();
    const submittedStoryActions = [];
    const currentReadingPlayback = {automatic:true, speed:currentReadingSpeed,
      setAutomatic(nextAutomaticValue) { this.automatic=nextAutomaticValue; return this.automatic; }};
    const renderStoryPage = (url, line, overrides={}) => playerHookMount.render(() => StoryScreenPlayer({
      currentStoryScreen:{sceneId:'63.11',line,propImage:url && {url,alt:'미소'}},
      readingPlayback:currentReadingPlayback, waitForIllustration:true, allowAutomaticPlayback:true,
      actionsAreDisabled:false, onStoryAction:action=>submittedStoryActions.push(action), ...overrides,
    }));
    function mountStoryImage(currentStoryTree) {
      const currentImageButton = findStoryNode(currentStoryTree, node=>node.props?.imageSourceUrl);
      const imageHookMount = storyPlaybackMount();
      const currentImageTree = imageHookMount.render(()=>currentImageButton.type(currentImageButton.props));
      return {events:findStoryNode(currentImageTree,node=>node.type==='img').props,close:imageHookMount.close};
    }
    // 기존 작품은 그림 로드를 기다리지 않는다.
    renderStoryPage('기본','기본 발화',{waitForIllustration:undefined});
    assert.equal(scheduledReadingTimers.size,1);
    const firstImageMount = mountStoryImage(renderStoryPage('A','첫 줄'));
    assert.equal(scheduledReadingTimers.size,0);
    firstImageMount.events.onLoad();
    renderStoryPage('A','첫 줄');
    assert.equal(scheduledReadingTimers.size,1);
    renderStoryPage('A','둘째 줄');
    assert.equal(scheduledReadingTimers.size,1);
    firstImageMount.close();
    const secondImageMount = mountStoryImage(renderStoryPage('B','셋째 줄'));
    assert.equal(scheduledReadingTimers.size,0);
    secondImageMount.close();
    const finalImageMount = mountStoryImage(renderStoryPage('A','미소'));
    firstImageMount.events.onLoad();
    secondImageMount.events.onError();
    renderStoryPage('A','미소');
    assert.equal(currentReadingPlayback.automatic,true);
    assert.equal(scheduledReadingTimers.size,0);
    finalImageMount.events.onLoad();
    renderStoryPage('A','미소');
    assert.deepEqual([...scheduledReadingTimers.values()],[(1800+2*85)/currentReadingSpeed]);
    scheduledReadingTimers.keys().next().value();
    finalImageMount.events.onLoad();
    renderStoryPage('A','미소');
    assert.deepEqual(submittedStoryActions,['CONTINUE']);
    finalImageMount.close();
    renderStoryPage(null,'글만');
    assert.equal(scheduledReadingTimers.size,1);
    const pendingReadingTimer = [...scheduledReadingTimers.keys()][0];
    document.hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    document.hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    pendingReadingTimer();
    assert.equal(currentReadingPlayback.automatic,false);
    assert.deepEqual(submittedStoryActions,['CONTINUE']);
    const pausedReadingTree = renderStoryPage(null,'글만');
    findStoryNode(pausedReadingTree,node=>node.props?.children==='journal.autoPlay').props.onClick();
    renderStoryPage(null,'글만');
    pendingReadingTimer();
    assert.equal(scheduledReadingTimers.size,1);
    assert.deepEqual(submittedStoryActions,['CONTINUE']);
    const failedImageMount = mountStoryImage(renderStoryPage('실패','로드 실패'));
    failedImageMount.events.onError();
    const pausedStoryTree = renderStoryPage('실패','로드 실패');
    assert.equal(currentReadingPlayback.automatic,false);
    assert.equal(scheduledReadingTimers.size,0);
    const findPlaybackToggle = storyTree => findStoryNode(storyTree,node=>node.props?.children==='journal.autoPlay');
    findPlaybackToggle(pausedStoryTree).props.onClick();
    failedImageMount.close();
    const stalledStoryTree = renderStoryPage('지연','응답 없음');
    assert.equal(scheduledReadingTimers.size,0);
    findPlaybackToggle(stalledStoryTree).props.onClick();
    assert.equal(currentReadingPlayback.automatic,false);
    findStoryNode(stalledStoryTree,node=>node.props?.children==='journal.nextLine').props.onClick();
    assert.deepEqual(submittedStoryActions.splice(1),['CONTINUE']);
    findPlaybackToggle(renderStoryPage('지연','응답 없음')).props.onClick();
    for (const pendingActionId of ['select:0','battle']) {
      const pendingStoryTree = renderStoryPage(null,null,{currentStoryScreen:{sceneId:'대기',options:{[pendingActionId]:'대기'}}});
      assert.ok(findStoryNode(pendingStoryTree,node=>node.props?.children==='대기'));
      assert.equal(scheduledReadingTimers.size,0);
      assert.equal(currentReadingPlayback.automatic,true);
      renderStoryPage(null,pendingActionId + ' 이후 대사');
      assert.equal(currentReadingPlayback.speed,currentReadingSpeed);
      assert.equal(scheduledReadingTimers.size,1);
      const [resumeReading] = scheduledReadingTimers.keys();
      resumeReading();
      assert.deepEqual(submittedStoryActions.splice(1),['CONTINUE']);
    }
    assert.deepEqual(submittedStoryActions,['CONTINUE']);
    playerHookMount.close();
  }
});

test('새녘 확대와 복귀를 반복한 뒤 이전 예약은 새 장면이나 닫힌 창을 진행하지 않는다', testContext => {
  const savedBrowserGlobals = {window:globalThis.window,document:globalThis.document};
  const pendingReadingTimers = new Set();
  const visibilityChangeHandlers = new Set();
  globalThis.window = {
    setTimeout(callback) { pendingReadingTimers.add(callback); return callback; },
    clearTimeout(callback) { pendingReadingTimers.delete(callback); },
  };
  globalThis.document = {
    hidden:false,
    addEventListener(eventName, handler) { visibilityChangeHandlers.add(handler); },
    removeEventListener(eventName, handler) { visibilityChangeHandlers.delete(handler); },
  };
  testContext.after(()=>Object.assign(globalThis,savedBrowserGlobals));
  const playerHookMount = storyPlaybackMount();
  const submittedStoryCommands = [];
  const currentReadingPlayback = {automatic:true,speed:2,
    setAutomatic(nextAutomaticValue) { this.automatic=nextAutomaticValue; return this.automatic; }};
  const renderReadingPage = (currentSceneId='63.11') => playerHookMount.render(()=>StoryScreenPlayer({
    currentStoryScreen:{sceneId:currentSceneId,line:'마지막 발화',propImage:{url:'미소',alt:'마지막 삽화'}},
    readingPlayback:currentReadingPlayback, waitForIllustration:true,allowAutomaticPlayback:true,
    actionsAreDisabled:false,onStoryAction:action=>submittedStoryCommands.push(action),
  }));
  const currentImageButton = findStoryNode(renderReadingPage(),node=>node.props?.imageSourceUrl);
  currentImageButton.props.onIllustrationReady();
  for (const closeWithEscape of [true,false,true]) {
    const currentStoryTree = renderReadingPage();
    assert.equal(visibilityChangeHandlers.size,1);
    assert.equal(pendingReadingTimers.size,1);
    const previousReadingTimer = [...pendingReadingTimers][0];
    findStoryNode(currentStoryTree,node=>node.props?.imageSourceUrl).props.handleImageClick();
    assert.equal(pendingReadingTimers.size,0);
    previousReadingTimer();
    const expandedStoryTree = renderReadingPage();
    assert.equal(visibilityChangeHandlers.size,0);
    const expandedStoryDialog = findStoryNode(expandedStoryTree,node=>node.type==='dialog');
    if (closeWithEscape) expandedStoryDialog.props.onCancel({preventDefault(){},stopPropagation(){}});
    else findStoryNode(expandedStoryDialog,node=>node.props?.children==='journal.returnStory').props.onClick();
    const reopenedStoryTree = renderReadingPage();
    assert.equal(pendingReadingTimers.size,0);
    findStoryNode(reopenedStoryTree,node=>node.props?.children==='journal.autoPlay').props.onClick();
    renderReadingPage();
    previousReadingTimer();
    assert.equal(pendingReadingTimers.size,1);
    assert.deepEqual(submittedStoryCommands,[]);
  }
  const previousSceneTimer = [...pendingReadingTimers][0];
  renderReadingPage('다음 장면');
  previousSceneTimer();
  assert.equal(pendingReadingTimers.size,1);
  const closedSceneTimer = [...pendingReadingTimers][0];
  playerHookMount.close();
  closedSceneTimer();
  assert.equal(visibilityChangeHandlers.size,0);
  assert.equal(pendingReadingTimers.size,0);
  assert.deepEqual(submittedStoryCommands,[]);
});

test('자동 재생은 대사당 한 번 예약하고 정지 조건과 닫기에서 예약을 해제한다',()=>{
 const commands=[], timers=new Map(), cleanups=[];
 const oldWindow=globalThis.window, oldDocument=globalThis.document;
 try {
  globalThis.window={setTimeout:callback=>{timers.set(callback,callback);return callback;},clearTimeout:key=>timers.delete(key)};
  globalThis.document={hidden:false};
  playbackHooks.state=value=>[value===false?true:value,()=>{}];
  playbackHooks.effect=effect=>{const cleanup=effect();if(cleanup)cleanups.push(cleanup);};
  const props={currentStoryScreen:{sceneId:'sample',line:'문이 열렸다.'},allowAutomaticPlayback:true,
   actionsAreDisabled:false,onStoryAction:action=>commands.push(action)};
  for(const stop of [{pauseAutomaticPlayback:true},{allowAutomaticPlayback:false},{actionsAreDisabled:true},{primaryStoryAction:{id:'ARRIVE'}},
   {currentStoryScreen:{...props.currentStoryScreen,options:{A:'선택'}}}]){
   StoryScreenPlayer({...props,...stop});
   assert.equal(timers.size,0);
  }
  StoryScreenPlayer(props);
  assert.equal(timers.size,1);
  cleanups.splice(0).forEach(cleanup=>cleanup());
  assert.equal(timers.size,0);
  StoryScreenPlayer(props);
  for(const callback of timers.values()) callback();
  assert.deepEqual(commands,['CONTINUE']);
  cleanups.splice(0).forEach(cleanup=>cleanup());
  globalThis.document.hidden=true;
  StoryScreenPlayer(props);
  for(const callback of timers.values()) callback();
  assert.deepEqual(commands,['CONTINUE']);
 } finally {
  delete playbackHooks.state;
  delete playbackHooks.effect;
  if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;
  if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;
 }
});

test('22장면은 대사 없는 행동 화면에도 서버가 지정한 삽화와 행동을 함께 표시한다',()=>{
 for(const [action,asset] of [['CHECK_LOADING_DOOR','barred-room-v1'],['BEGIN_ENCOUNTER','rear-passage-v1'],['GUIDE_SURVIVORS','mire-listens-v1']]){
  const url='/v1/game/story/illustrations/'+asset;
  const screen=renderCurrentStoryScreen({sceneId:'CS-GARAM-SC0022',objectiveAction:action,objectiveLabel:action,
   propImage:{url,kind:'scene',alt:asset}});
  assert.ok(findStoryNode(screen,node=>node.type==='img'&&node.props.src===url));
  assert.ok(findStoryNode(screen,node=>node.type==='button'&&node.props.children===action));
  assert.equal(findStoryNode(screen,node=>node.props?.children==='journal.nextLine'),null);
 }
});

test('행동 서술을 삽화 아래에 표시하고 같은 목표와 진행 설명은 반복하지 않는다',()=>{
 const progress={stage:'PLAY',sceneId:'CS-GARAM-SC0022',optionalCompanions:[],beatIndex:0,
  currentRequirement:{kind:'interaction',label:'문 확인'},objective:'아직 확인하지 않은 문을 본다.',
  propImage:{url:'/door',alt:'닫힌 문',kind:'scene'},narration:'다미가 이든을 불렀다.',
  objectiveAction:'CHECK_LOADING_DOOR',objectiveLabel:'문 확인'};
 const panel=renderOpeningPanel({storyPrologue:progress,storyPendingRewards:[{moneyP:1}]});
 assert.equal(findStoryNode(panel,node=>node.props?.class==='story-requirement'),null);
 assert.ok(findStoryNode(panel,node=>node.type==='details'&&findStoryNode(node,child=>child.props?.children==='journal.pendingRewardCount')&&!node.props.open));
 const screen=renderCurrentStoryScreen(progress);
 assert.ok(findStoryNode(screen,node=>node.props?.children===progress.narration));
 assert.equal(findStoryNode(screen,node=>node.props?.children===progress.objective),null);
 assert.ok(findStoryNode(screen,node=>node.type==='button'&&node.props.children===progress.objectiveLabel));
 assert.equal(findStoryNode(screen,node=>node.props?.children==='journal.nextLine'),null);
});

test('접근·조사·선택·출발 화면과 도입부에 그림을 표시하고 다른 화면의 그림을 이어 쓰지 않는다',()=>{
 for(const fields of [{objectiveAction:'RETURN_TO_OBJECTIVE'},{options:{A:'조사'}},{options:{B:'선택'}},{objectiveAction:'LEAVE_CAMP'}]){
  const screen=renderCurrentStoryScreen({...fields,propImage:{url:'/here',alt:'현장'}});
  assert.ok(findStoryNode(screen,node=>node.props?.src==='/here'));
 }
 assert.ok(findStoryNode(renderCurrentStoryScreen({illustration:'/cart'}),node=>node.props?.src==='/cart'));
 assert.equal(findStoryNode(renderCurrentStoryScreen({}),node=>node.type==='img'),null);
});

test('저장 슬롯의 지문과 대사를 모두 읽은 뒤에만 원래 선택을 전송한다',()=>{
 let cursor;
 const commands=[];
 const screen={sceneId:'sample',beatIndex:1,narration:'legacy',
  readingTurns:[{speaker:'지문',line:'발소리가 멎었다.',propImage:{url:'/before',alt:'닫힌 문'}},
    {speaker:'동료',line:'준비됐어?',speakerPortrait:'/face'}],
  propImage:{url:'/image',alt:'짐'},options:{A:'출발'}};
 const render=(fields={})=>StoryScreenPlayer({currentStoryScreen:{...screen,...fields},
  actionsAreDisabled:false,onStoryAction:value=>commands.push(value)});
 const text=(node,label)=>findStoryNode(node,item=>item.props?.children===label);
 try {
  playbackHooks.state=initial=>initial?.slot ? [cursor??initial,next=>{cursor=next;}] : [initial,()=>{}];
  let view=render();
  assert.ok(text(view,'발소리가 멎었다.'));
  assert.ok(findStoryNode(view,node=>node.props?.src==='/before'));
  assert.ok(!findStoryNode(view,node=>node.props?.src==='/image'));
  assert.ok(!text(view,'legacy')&&!text(view,'출발'));
  text(view,'journal.nextLine').props.onClick();
  view=render();
  assert.ok(text(view,'준비됐어?'));
  assert.ok(findStoryNode(view,node=>node.props?.src==='/face'));
  assert.ok(findStoryNode(view,node=>node.props?.src==='/image'));
  assert.ok(!text(view,'출발'));
  text(view,'journal.nextLine').props.onClick();
  assert.deepEqual(commands,[]);
  view=render();
  assert.ok(!text(view,'legacy'));
  text(view,'출발').props.onClick();
  assert.deepEqual(commands,['A']);
  assert.ok(text(render({beatIndex:2}),'발소리가 멎었다.'));
 } finally { delete playbackHooks.state; }
});

test('삽화 오류 정보를 복사하고 대사 진행 없이 같은 그림을 다시 요청한다',async()=>{
 const currentStoryCommands=[];
 const currentImageUrl='/v1/game/story/illustrations/example?sha256=abc';
 const currentStoryView=renderCurrentStoryScreen({propImage:{url:currentImageUrl,alt:'나루'}},
  command=>currentStoryCommands.push(command));
 const currentImageButton=findStoryNode(currentStoryView,node=>node.props?.imageSourceUrl===currentImageUrl);
 const originalNavigatorDescriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 let copiedImageDetails='';
 const mockImageClipboard={writeText:async text=>{copiedImageDetails=text;}};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{clipboard:mockImageClipboard}});
 const currentImageStates=[];
 function renderImageButton(){
  let currentStateIndex=0;
  playbackHooks.state=initial=>{
   const currentHookIndex=currentStateIndex++;
   return [currentImageStates[currentHookIndex]??initial,next=>{
    currentImageStates[currentHookIndex]=typeof next==='function'?next(currentImageStates[currentHookIndex]??initial):next;
   }];
  };
  return currentImageButton.type(currentImageButton.props);
 }
 try {
  findStoryNode(renderImageButton(),node=>node.type==='img').props.onError();
  const currentFailureView=renderImageButton();
  assert.equal(findStoryNode(currentFailureView,node=>node.type==='code').props.children,currentImageUrl);
  const findCopyButton=view=>findStoryNode(view,node=>node.props?.children==='journal.copyImageError');
  assert.equal(findCopyButton(currentFailureView).props.disabled,true);
  currentImageStates[1]='HTTP 422 · application/json · 등록되지 않은 스토리 이미지입니다.';
  const currentCopyButton=findCopyButton(renderImageButton());
  assert.equal(currentCopyButton.props.disabled,false);
  await currentCopyButton.props.onClick();
  assert.equal(copiedImageDetails,['journal.imageLoadFailed','나루','sample · example',
   'journal.imageRecheck · HTTP 422 · application/json · 등록되지 않은 스토리 이미지입니다.',currentImageUrl].join('\n'));
  assert.ok(findStoryNode(renderImageButton(),node=>node.props?.children==='journal.imageErrorCopied'));
  mockImageClipboard.writeText=async()=>{throw new Error('denied');};
  await currentCopyButton.props.onClick();
  assert.ok(findStoryNode(renderImageButton(),node=>node.props?.children==='journal.imageCopyFailed'));
  findStoryNode(currentFailureView,node=>node.props?.children==='journal.retryImage').props.onClick();
  assert.equal(findStoryNode(renderImageButton(),node=>node.type==='img').props.src,currentImageUrl);
  assert.deepEqual(currentStoryCommands,[]);
 } finally {
  delete playbackHooks.state;
  if(originalNavigatorDescriptor) Object.defineProperty(globalThis,'navigator',originalNavigatorDescriptor);
  else delete globalThis.navigator;
 }
});

test('새 삽화는 로드 후 표시하고 이전 대사의 확대 화면을 이어 쓰지 않는다',()=>{
 const currentPlayerStates=[];
 function renderWithState(renderComponent,componentStates){
  let currentHookIndex=0;
  playbackHooks.state=initial=>{
   const currentStateIndex=currentHookIndex++;
   return [componentStates[currentStateIndex]??initial,next=>{componentStates[currentStateIndex]=next;}];
  };
  return renderComponent();
 }
 const renderStoryImage=url=>renderWithState(()=>StoryScreenPlayer({
  currentStoryScreen:{sceneId:'sample',line:'대사',propImage:{url,alt:'현장'}},
  actionsAreDisabled:false,onStoryAction:()=>{}
 }),currentPlayerStates);
 try {
  const firstImageButton=findStoryNode(renderStoryImage('/first'),node=>node.props?.imageSourceUrl==='/first');
  firstImageButton.props.handleImageClick();
  assert.ok(findStoryNode(renderStoryImage('/first'),node=>node.type==='dialog'));
  const nextStoryView=renderStoryImage('/next');
  assert.equal(findStoryNode(nextStoryView,node=>node.type==='dialog'),null);
  const nextImageButton=findStoryNode(nextStoryView,node=>node.props?.imageSourceUrl==='/next');
  const nextImageStates=[];
  const renderNextImage=()=>renderWithState(()=>nextImageButton.type(nextImageButton.props),nextImageStates).props.children;
  assert.equal(renderNextImage().props.style.visibility,'hidden');
  renderNextImage().props.onLoad();
  assert.equal(renderNextImage().props.style.visibility,'visible');
 } finally {delete playbackHooks.state;}
});

test('조우 직전 내 전투력이 빠져도 권장치는 남고 부족분은 추정하지 않는다',()=>{
 for(const currentPlayerPower of [97,undefined,153]){
  const currentStoryPanel=renderOpeningPanel({storyPrologue:{contentVersion:2,sceneId:'CS-GARAM-SC0030',stage:'PLAY',
   optionalCompanions:[],objectiveAction:'BEGIN_ENCOUNTER',recommendedPower:153,playerPower:currentPlayerPower}});
  const currentScreenPlayer=findStoryNode(currentStoryPanel,currentNode=>currentNode.type===StoryScreenPlayer);
  const currentPowerNotice=currentScreenPlayer.props.beforePrimaryAction;
  const currentPowerLabel=findStoryNode(currentPowerNotice,currentNode=>currentNode.type==='strong');
  assert.equal(currentPowerLabel.props.children,currentPlayerPower===undefined?'journal.storyRecommendedPower':'journal.storyPower');
  assert.equal(!!findStoryNode(currentPowerNotice,currentNode=>currentNode.props?.children==='journal.storyPowerHint'),currentPlayerPower===97);
 }
});

test('미로는 높은 벽과 평지에 놓인 파티션을 따로 그린다', () => {
  const eventMaze = {rows:['#S#'], elevations:[[2,0,0]], partitions:[[2,0]],
    target:'D', x:1, y:0, moves:{S:'MAZE_DEPOT_0_S'}};
  const panel = renderOpeningPanel({storyPrologue:{stage:'PLAY', eventMaze}});
  const component = findStoryNode(panel, node => node.props?.maze === eventMaze);
  const map = component.type(component.props);
  const fence = findStoryNode(map, node => node.type === 'image');
  assert.equal(fence.props.href, 'assets/billboards/town-low-fence-v1.png');
  assert.equal(fence.props.x, 48);
  assert.ok(findStoryNode(map, node => node.props?.transform === 'translate(0 -6)'));
  assert.equal(findStoryNode(map, node => node.props?.['aria-label'] === 'journal.mazeEast').props.disabled, true);
});

test('창고는 탐색한 칸과 가람을 표시하고 허용된 칸의 이동 명령만 보낸다', async () => {
  const commands = [];
  const eventMaze = {instance:'DEPOT',rows:['S.G?'],elevations:[[0,0,0,0]],revision:4,
    target:'G',x:0,y:0,moves:{E:'MAZE_DEPOT_4_E'}};
  const panel = renderOpeningPanel({storyPrologue:{stage:'PLAY',eventMaze}}, async action=>commands.push(action));
  const component = findStoryNode(panel,node=>node.props?.maze===eventMaze);
  const field = component.type(component.props);
  const map = field.type(field.props);
  const hero = findStoryNode(map,node=>node.props?.kind==='hero');
  const layers = kind=>hero.type({...hero.props,kind}).props.children.map(layer=>{
    const image=findStoryNode(layer,node=>node.type==='image');
    return [layer.key,layer.props.visibility,image.props.href,image.props.width,image.props.height];
  });
  const idle=layers('hero'), walking=layers('walking');
  assert.deepEqual(idle.map(layer=>layer.slice(0,2)),[['hero','visible'],['walking','hidden']]);
  assert.deepEqual(walking.map(layer=>layer.slice(0,2)),[['hero','hidden'],['walking','visible']]);
  assert.deepEqual(idle.map(layer=>layer.slice(2)),walking.map(layer=>layer.slice(2)));
  assert.ok(findStoryNode(map,node=>node.props?.kind==='guard'));
  assert.equal(findStoryNode(map,node=>node.props?.style?.transform==='translate(144px, 72px)'),null);
  assert.equal(findStoryNode(map,node=>node.props?.['aria-label']==='journal.mazeWest').props.disabled,true);
  findStoryNode(map,node=>node.props?.style?.transform==='translate(48px, 24px)').props.onClick();
  assert.deepEqual(commands,['MAZE_DEPOT_4_E']);
});

test('조사 수첩은 반론과 근거를 표시하고 대조 요청을 한 번만 보낸다', async () => {
 const sent = [];
 const label = '서명 끝 획 대조하기';
 const storyPrologue = {
  optionalCompanions:[], contentVersion:2, sceneId:'CS-GARAM-SC0019', stage:'PLAY', beatIndex:2,
  currentRequirement:{kind:'choice'}, options:{COMPARE_HAND:label}, optionOrder:['COMPARE_HAND'],
  question:'자료를 다시 대조하세요.', canSkip:false,
  investigation:{phase:'objection',title:'인수표 B',materials:[['이름','두 장의 이름이 같다.']],
   claim:'두 번 받았다', proof:'이름', focus:'이름', feedback:'두 번 서명했나요?'}
 };
 const panel = renderOpeningPanel({storyPrologue}, async action=>sent.push(action));
 const player = findStoryNode(panel,node=>node.type===StoryScreenPlayer);
 const screen = StoryScreenPlayer(player.props);
 assert.ok(findStoryNode(screen,node=>node.props?.class==='selected-evidence'));
 assert.equal(findStoryNode(screen,node=>node.type==='blockquote').props.children,storyPrologue.investigation.feedback);
 assert.equal(findStoryNode(screen,node=>node.props?.children==='journal.skipDialogue'),null);
 const button = findStoryNode(screen,node=>node.type==='button' && node.props.children===label);
 button.props.onClick();
 button.props.onClick();
 await Promise.resolve();
 assert.deepEqual(sent,['COMPARE_HAND']);
});

test('창고 목표 쪽이 막힌 경우에만 우회를 안내하고 닫힌 감금실의 포로를 숨긴다',()=>{
  for(const open of [false,true]){
    const eventMaze={instance:'DEPOT',rows:['S.C'],target:'C',cellOpen:open,
      x:0,y:0,bearing:'E',moves:open?{E:'MAZE_DEPOT_4_E'}:{N:'MAZE_DEPOT_4_N'},revision:4};
    const panel=renderOpeningPanel({storyPrologue:{stage:'PLAY',eventMaze}});
    const component=findStoryNode(panel,node=>node.props?.maze===eventMaze);
    const field=component.type(component.props);
    const map=field.type(field.props);
    const header=findStoryNode(map,node=>node.type==='header');
    assert.equal(findStoryNode(map,node=>node.type==='svg').props['aria-label'],'journal.depotKey');
    const stage={camera:[0,0],history:[],current:null};
    const scene=field.type({...field.props,maze:{...eventMaze,moves:{},stage}});
    assert.equal(findStoryNode(scene,node=>node.type==='svg').props['aria-label'],'journal.fieldDirection');
    assert.equal(findStoryNode(scene,node=>node.type==='button'),null);
    assert.equal(JSON.stringify(header.props.children).includes('journal.depotDetour'),!open);
    assert.equal(Boolean(findStoryNode(map,node=>node.props?.kind==='prisoner')),open);
  }
});

test('창고 문 앞에 서도 문틀이 남고 목표 안내와 문 상태가 일치한다',()=>{
  for(const [tile,cellOpen,label] of [
    ['I',false,'Interview'],['A',false,'Loading'],['C',false,'Cell'],
    ['C',true,'CellOpen'],['E',true,'Exit'],
  ]){
    for(const occupied of [false,true]){
      const eventMaze={instance:'DEPOT',rows:[occupied?tile+'.':'.'+tile],target:occupied?'G':tile,cellOpen,
        x:0,y:0,moves:{E:'MAZE_DEPOT_5_E'},revision:5};
      const panel=renderOpeningPanel({storyPrologue:{stage:'PLAY',eventMaze}});
      const component=findStoryNode(panel,node=>node.props?.maze===eventMaze);
      const field=component.type(component.props);
      const map=field.type(field.props);
      const door=findStoryNode(map,node=>node.props?.tile===tile);
      assert.equal(door.props.occupied,occupied);
      assert.equal(door.props.open,label==='CellOpen'||label==='Exit');
      const drawing=door.type(door.props);
      assert.equal(findStoryNode(drawing,node=>node.type==='title').props.children,'journal.depot'+label);
      if(!occupied) assert.ok(JSON.stringify(findStoryNode(map,node=>node.type==='header').props.children).includes('journal.depot'+label));
    }
  }
});

test('창고 등불과 화물은 벽체 없이 바닥에 놓이고 차단 칸은 이동할 수 없다',()=>{
  const eventMaze={instance:'DEPOT',rows:['???','?.?','#.#'],elevations:[[0,0,0],[0,0,0],[2,0,2]],
    target:'I',x:1,y:2,moves:{N:'MAZE_DEPOT_5_N'},revision:5};
  const sent=[];
  const panel=renderOpeningPanel({storyPrologue:{stage:'PLAY',eventMaze}},async command=>sent.push(command));
  const component=findStoryNode(panel,node=>node.props?.maze===eventMaze);
  const field=component.type(component.props);
  const map=field.type(field.props);
  for(const [x,y,asset] of [[-96,48,'ground-lantern'],[0,96,'grain-sacks']]){
    const tile=findStoryNode(map,node=>node.props?.style?.transform===`translate(${x}px, ${y}px)`);
    const layer=findStoryNode(map,node=>node.props?.style?.transform===tile.props.style.transform && node.props['pointer-events']==='none');
    assert.equal(layer.props.opacity,undefined);
    const sprite=findStoryNode(layer,node=>node.type==='image' && node.props.href.includes(asset));
    assert.equal(sprite.props.preserveAspectRatio,'xMidYMax meet');
    assert.ok(Number(sprite.props.y)+Number(sprite.props.height)>=0);
    assert.equal(findStoryNode(tile,node=>node.props?.fill==='#524346'),null);
    tile.props.onClick();
  }
  assert.deepEqual(sent,[]);
});

test('같은 장면에서 패배한 경우만 자동 스토리 대신 성장 안내를 선택한다',()=>{
  const sceneId='CS-GARAM-SC0011';
  const player={mode:'FIELD',storyPrologue:{sceneId,stage:'PLAY'},hp:0};
  const defeat={result:'LOSE',storySceneId:sceneId,battleId:'pursuit'};
  assert.equal(storyDefeatId({...player,lastResult:defeat}),'pursuit');
  assert.equal(storyDefeatId({...player,hp:10,lastResult:defeat}),'pursuit');
  for(const change of [{result:'SURRENDER'},{result:'WIN'},{storySceneId:undefined},{storySceneId:'CS-GARAM-SC0009'}]){
    assert.equal(storyDefeatId({...player,lastResult:{...defeat,...change}}),undefined);
  }
  assert.equal(storyDefeatId({...player,mode:'BATTLE',lastResult:defeat}),undefined);
});

test('가람 패배 후 대화부터 재전투까지 회복 안내를 유지하고 종료·중단 상태는 제외한다',()=>{
  const sceneId='CS-GARAM-SC0005';
  const lastResult={result:'LOSE',storySceneId:sceneId,battleId:'checkpoint'};
  const player={mode:'FIELD',hp:0,healthRecoveryPending:true,lastResult};
  for(const status of ['WAIT_INPUT','WAIT_ANIMATION','WAIT_BATTLE','WAIT_EVENT','WAIT_CHOICE']){
    const storyPrologue={sceneId,stepId:'retry',status};
    assert.equal(storyDefeatId({...player,storyPrologue}),'checkpoint');
    assert.equal(storyDefeatId({...player,storyPrologue,hp:10,healthRecoveryPending:false}),'checkpoint');
    assert.equal(storyDefeatId({...player,storyPrologue,mode:'IN_BATTLE'}),undefined);
    assert.equal(storyDefeatId({...player,storyPrologue,lastResult:{...lastResult,result:'WIN'}}),undefined);
    assert.equal(storyDefeatId({...player,storyPrologue:{...storyPrologue,sceneId:'CS-GARAM-SC0006'}}),undefined);
  }
  for(const status of ['COMPLETED','PAUSED','CHECKPOINT_MISMATCH']){
    assert.equal(storyDefeatId({...player,storyPrologue:{sceneId,status}}),undefined);
  }
});

test('수리대 도착 시 이동 버튼 대신 큰 망치 획득 명령을 표시한다',async()=>{
  const sent=[];
  const eventMaze={instance:'DEPOT',rows:['H'],target:'H',x:0,y:0,revision:10,moves:{},
    pickupAction:'MAZE_DEPOT_10_TAKE',hint:'큰 망치를 발견했다.'};
  const panel=renderOpeningPanel({storyPrologue:{stage:'PLAY',eventMaze}},async action=>sent.push(action));
  const component=findStoryNode(panel,node=>node.props?.maze===eventMaze);
  const field=component.type(component.props);
  const map=field.type(field.props);
  assert.equal(findStoryNode(map,node=>node.type==='svg').props['aria-label'],'journal.depotHammer');
  const pickup=findStoryNode(map,node=>node.type==='button' && node.props.children==='journal.depotTakeHammer');
  assert.equal(findStoryNode(map,node=>node.props?.class==='depot-directions'),null);
  pickup.props.onClick();
  await Promise.resolve();
  assert.deepEqual(sent,[eventMaze.pickupAction]);
});

test('동료 목록이 없는 필드 응답도 스토리 패널을 표시한다',()=>{
 assert.doesNotThrow(()=>renderOpeningPanel({storyProloguePending:false,storyPrologue:{fixedCompanion:'raon'}}));
});

test('같은 맵의 필드 연출은 비어 있는 다음 버튼 대신 진행 상태를 표시한다',()=>{
  const step={sceneId:'CS-GARAM-SC0009',stepId:'walk',requestId:'story:3',status:'WAIT_ANIMATION',
    op:'moveVisual',action:'SHOWN',durationMs:1500,fieldStage:{mapId:'meadow',pendingDirection:true}};
  const panel=renderOpeningPanel({storyPrologue:step});
  const component=findStoryNode(panel,node=>node.props?.step===step);
  const cue=component.type(component.props);
  assert.equal(cue.props.role,'status');
  assert.equal(cue.props.children,'journal.fieldDirection');
  for(const props of [{failed:true},{step:{...step,readingTurns:[{speaker:'가람',line:'대사'}]}}]){
    const fallback=component.type({...component.props,...props});
    assert.ok(findStoryNode(fallback,node=>node.type===StoryScreenPlayer));
  }
});

test('두 길드 회합의 두 조사 순서 모두 선택부터 제출까지 기록을 표시한다',()=>{
  for(const stepId of ['s03','proof','s05','s06','s16','submit','s18']){
    const panel=renderOpeningPanel({achievementSeasonId:'initial',storyProloguePending:true,
      storyPrologue:{sceneId:'CS-GARAM-SC0173',stepId,requestId:'meeting',status:'WAIT_INPUT',
        op:stepId==='proof'?'choice':stepId==='submit'?'interact':'say',action:'CONTINUE',text:'회합'}});
    const projected=findStoryNode(panel,node=>node.props?.step?.requestId==='meeting');
    const content=projected.type(projected.props);
    for(const label of ['meetingDate','meetingObservation','meetingMessenger']){
      assert.equal(!!findStoryNode(content,node=>node.props?.children==='journal.'+label),!['s03','s18'].includes(stepId));
    }
  }
});

test('공개 정정 회합에서 발언이 끝나고 기록할 때만 관측과 정정, 다음 확인 사항을 보여 준다',()=>{
  for(const stepId of ['s12','note','s14']){
    const panel=renderOpeningPanel({storyPrologue:{sceneId:'CS-GARAM-SC0188',stepId,requestId:'correction',
      status:'WAIT_INPUT',op:stepId==='note'?'interact':'say',action:stepId,text:'회합'}});
    const step=findStoryNode(panel,node=>node.props?.step?.requestId==='correction');
    const content=step.type(step.props);
    for(const key of ['observedSignal','correctedReport','pendingHandover']){
      assert.equal(!!findStoryNode(content,node=>node.props?.children==='journal.'+key),stepId==='note');
    }
  }
});

test('수레 조사 순서와 관계없이 기록할 때만 식별 근거와 날짜를 보여 준다',()=>{
  for(const stepId of ['s06','s07','s19','note','s21']){
    const panel=renderOpeningPanel({storyPrologue:{sceneId:'CS-GARAM-SC0198',stepId,requestId:'cart',
      status:'WAIT_INPUT',op:stepId==='note'?'interact':'say',action:stepId,text:'수레'}});
    const step=findStoryNode(panel,node=>node.props?.step?.requestId==='cart');
    const content=step.type(step.props);
    for(const key of ['cartIdentity','cartDate']){
      assert.equal(!!findStoryNode(content,node=>node.props?.children==='journal.'+key),stepId==='note');
    }
  }
});

test('잭의 대화가 끝난 뒤에만 순서표가 나타나며 재진입해도 기존 조사 행동을 유지한다',()=>{
  for(const stepId of ['s17','signal','signal','end']){
    const panel=renderOpeningPanel({achievementSeasonId:'initial',storyProloguePending:true,
      storyPrologue:{sceneId:'CS-GARAM-SC0171',stepId,requestId:'record',status:'WAIT_INPUT',
        op:stepId==='signal'?'interact':stepId==='end'?'complete':'say',action:'signal',objective:'조사'}});
    const projected=findStoryNode(panel,node=>node.props?.step?.requestId==='record');
    const screen=findStoryNode(projected.type(projected.props),node=>node.type===StoryScreenPlayer);
    const timeline=findStoryNode(screen.props.beforePrimaryAction,node=>node.type==='ol');
    assert.equal(!!timeline,stepId==='signal');
    if(timeline){
      assert.deepEqual(timeline.props.children.map(row=>row.props.children),
        ['journal.signalShutdown','journal.signalWithdrawal','journal.signalObservation']);
      assert.equal(screen.props.primaryStoryAction.id,'signal');
    }
  }
});

test('신호대 담당 설명 뒤 두 조사 순서와 이동 후 기록에서만 표지 설명을 제공한다',()=>{
  for(const stepId of ['post','s04','look','s06','s07','walk','s09','note','end']){
    const panel=renderOpeningPanel({achievementSeasonId:'initial',storyProloguePending:true,
      storyPrologue:{sceneId:'CS-GARAM-SC0168',stepId,requestId:'signal',status:'WAIT_INPUT',
        op:stepId==='end'?'complete':'say',text:'신호',action:'CONTINUE'}});
    const projected=findStoryNode(panel,node=>node.props?.step?.requestId==='signal');
    const content=projected.type(projected.props);
    const guide=findStoryNode(content,node=>node.type==='summary' && node.props.children==='journal.signalGuide');
    assert.equal(!!guide,!['post','s04','end'].includes(stepId),stepId);
  }
});

test('공개 가람편의 현재 화면은 대사, 인물, 장면 삽화와 선택 순서를 유지한다', async () => {
  const actions=[];
  const render = (step, brokenLongsword=false, overrides={}) => {
    const panel=renderOpeningPanel({achievementSeasonId:'initial', storyProloguePending:true,
      storyPrologue:{sceneId:'CS-GARAM-SC0001',stepId:'step',requestId:'scene:1',...step}},
      async action=>actions.push(action),brokenLongsword);
    assert.equal(panel.props.class,'story-scene garam-reader');
    assert.ok(findStoryNode(panel,node=>node.props?.class==='story-scene-heading'));
    assert.ok(findStoryNode(panel,node=>node.props?.class==='story-resources'));
    const projected=findStoryNode(panel,node=>node.props?.step?.requestId==='scene:1');
    const content=projected.type({...projected.props,...overrides});
    return findStoryNode(content,node=>node.type===StoryScreenPlayer);
  };
  const image={url:'/v1/game/story/illustrations/sample',alt:'상자'};
  const readingTurns=[{speaker:'지문',line:'첫 줄'}];
  const dialogue=render({status:'WAIT_INPUT',op:'say',actor:'주인공',text:'다음 줄',
    speakerPortrait:'/portrait',illustration:image,readingTurns,action:'CONTINUE'});
  assert.equal(dialogue.props.heroName,'가람');
  assert.equal(dialogue.props.currentStoryScreen.line,'다음 줄');
  assert.equal(dialogue.props.currentStoryScreen.speakerPortrait,'/portrait');
  assert.deepEqual(dialogue.props.currentStoryScreen.propImage,{...image,kind:'scene'});
  assert.deepEqual(dialogue.props.currentStoryScreen.readingTurns,readingTurns);
  const interaction={status:'WAIT_EVENT',op:'interact',action:'CONFIRM',objective:'고정점을 분리한다'};
  const single=render(interaction);
  assert.equal(single.props.primaryStoryAction.label,interaction.objective);
  assert.doesNotMatch(JSON.stringify(single.props.children),/고정점을 분리한다/);
  for(const extra of [{label:'고정점을 분리한다',readingTurns},{label:'장치 확인'}]){
    assert.match(JSON.stringify(render({...interaction,...extra}).props.children),/고정점을 분리한다/);
  }
  for(const [sceneId,key] of [
    ['CS-GARAM-SC0298','journal.inspectExitRoute'],
    ['CS-GARAM-SC0307','journal.agreeReturnPoint'],
    ['CS-GARAM-SC0311','journal.checkCartRoute'],
    ['CS-GARAM-SC0326','journal.checkDoorRoute'],
    ['CS-GARAM-SC0327','journal.keepPartyInSight'],
    ['CS-GARAM-SC0328','journal.escortToRock'],
    ['CS-GARAM-SC0330','journal.compareVoiceSpots'],
    ['CS-GARAM-SC0331','journal.disconnectVoiceDevice'],
    ['CS-GARAM-SC0332','journal.walkWithRaon'],
    ['CS-GARAM-SC0335','journal.cutFlashingLine'],
    ['CS-GARAM-SC0340','journal.regroupAfterRaon'],
    ['CS-GARAM-SC0375','journal.surveyExpeditionValley'],
    ['CS-GARAM-SC0395','journal.departForFork'],
    ['CS-GARAM-SC0396','journal.confirmHighRoadArrival'],
    ['CS-GARAM-SC0401','journal.confirmCenterArrival'],
    ['CS-GARAM-SC0410','journal.readReturnToIseulon'],
    ['CS-GARAM-SC0394','journal.confirmPartyRally'],
    ['CS-GARAM-SC0379','journal.partyDescendsAlone'],
  ]){
    const closing=render({...interaction,sceneId,op:'complete'});
    assert.equal(findStoryNode(closing,node=>node.type==='dd').props.children,key);
  }
  const meetingStep={status:'WAIT_EVENT',op:'complete',action:'CONFIRM',sceneId:'CS-GARAM-SC0363'};
  const meetingSummary=render(meetingStep);
  assert.match(JSON.stringify(meetingSummary),/journal.meetingNoteSummary/);
  assert.equal(findStoryNode(meetingSummary,node=>node.type==='dd'),null);
  assert.doesNotMatch(JSON.stringify(render({...meetingStep,objective:'새 목표'})),/journal.meetingNoteSummary/);
  assert.doesNotMatch(JSON.stringify(render({...meetingStep,sceneId:'CS-GARAM-SC0364'})),/journal.meetingNoteSummary/);
  const completeScenePanel=render({status:'WAIT_EVENT',op:'complete',action:'CONFIRM',objective:'일행 합류'});
  assert.equal(completeScenePanel.props.primaryStoryAction.label,'journal.garamNextScene');
  const summary=findStoryNode(completeScenePanel,node=>node.props?.class==='garam-summary');
  assert.equal(findStoryNode(summary,node=>node.type==='dd').props.children,'일행 합류');
  assert.match(JSON.stringify(summary),/journal.garamContinueHint/);
  assert.equal(JSON.stringify(completeScenePanel.props.children).match(/일행 합류/g).length,1);
  const choice={status:'WAIT_CHOICE',op:'choice',options:[{id:'first',label:'먼저 받을 몫'},{id:'last',label:'남겨 둘 몫'}]};
  const pendingChoice=render(choice,false,{disabled:true,commandPending:true});
  assert.equal(pendingChoice.props.currentStoryScreen.question,'app.commandBusy');
  assert.equal(pendingChoice.props.showCommandProgress,false);
  assert.equal(render(interaction,false,{disabled:true,commandPending:true}).props.showCommandProgress,true);
  assert.equal(render(interaction,false,{disabled:true}).props.showCommandProgress,false);
  assert.notEqual(render(choice,false,{disabled:true}).props.currentStoryScreen.question,'app.commandBusy');
  const closingStep={status:'WAIT_EVENT',op:'complete',action:'CONFIRM'};
  const pendingSummary=render(closingStep,false,{disabled:true,commandPending:true});
  assert.ok(findStoryNode(pendingSummary,node=>node.props?.role==='status' && node.props.children==='app.commandBusy'));
  assert.doesNotMatch(JSON.stringify(pendingSummary.props.children),/garamContinueHint/);
  assert.match(JSON.stringify(render(closingStep,false,{disabled:true}).props.children),/garamContinueHint/);
  const finalScenePanel=render({status:'WAIT_EVENT',op:'complete',action:'CONFIRM',releaseEnd:true});
  assert.equal(finalScenePanel.props.primaryStoryAction.label,'journal.garamFinishStory');
  const endingImage = node=>node.props?.class==='story-ending-art';
  assert.equal(findStoryNode(summary,node=>node.type==='svg'),null);
  assert.equal(findStoryNode(finalScenePanel,endingImage),null);
  const epilogue=render({sceneId:'CS-GARAM-SC0413',status:'WAIT_EVENT',op:'complete',action:'CONFIRM',releaseEnd:true});
  assert.match(findStoryNode(epilogue,endingImage).props.src,/garam-ending-main[.]webp$/);
  assert.equal(findStoryNode(epilogue,node=>node.type==='svg'),null);
  assert.match(JSON.stringify(finalScenePanel.props.children),/journal.garamFinishHint/);
  assert.ok(!findStoryNode(finalScenePanel,node=>node.type==='dl'));
  const battleScenePanel=render({status:'WAIT_BATTLE',op:'battle',action:'BATTLE',objective:'수레 통과',recommendedPower:45});
  const gate={position:{mapId:'reed-crossing',column:19,row:18}};
  const localized=render({status:'WAIT_BATTLE',op:'battle',action:'BATTLE',
    region:{...gate,mapNameTranslations:{ko:'갈대 여울',en:'Reed Crossing'}},
    companions:[{id:'raon',nameTranslations:{ko:'라온',en:'Raon'},role:'defender'}]});
  const notice=JSON.stringify(localized.props.children);
  assert.match(notice,/갈대 여울/);
  assert.doesNotMatch(notice,/reed-crossing/);
  assert.match(notice,/라온 .*journal.escortRole/);
  assert.match(JSON.stringify(render({status:'WAIT_BATTLE',op:'battle',region:gate}).props.children),/reed-crossing/);
  assert.equal(battleScenePanel.props.primaryStoryAction.label,'journal.garamBattle');
  assert.match(JSON.stringify(battleScenePanel.props.children),/storyRecommendedPower/);
  assert.match(JSON.stringify(battleScenePanel.props.children),/수레 통과/);
  const duel = {status:'WAIT_BATTLE',op:'battle',action:'BATTLE',recommendedPower:239,playerPower:259};
  const stored = render(duel,false,{needsRepair:true});
  const repairDetails = findStoryNode(stored, node => node.type === 'details' &&
    node.props.children?.[0]?.props?.children === 'journal.storyRepairSummary');
  assert.ok(repairDetails);
  assert.ok(!repairDetails.props.open);
  assert.equal(repairDetails.props.children[0].type, 'summary');
  assert.match(JSON.stringify(repairDetails.props.children),/journal.storyRepairRoute/);
  assert.doesNotMatch(JSON.stringify(render(duel).props.children),/journal.storyRepairRoute/);
  const broken = render(duel,true);
  assert.match(JSON.stringify(broken.props.beforePrimaryAction),/journal.storyBrokenLongsword/);
  assert.equal(broken.props.primaryStoryAction.label,battleScenePanel.props.primaryStoryAction.label);
  assert.doesNotMatch(JSON.stringify(render(duel).props.beforePrimaryAction ?? null),/journal.storyBrokenLongsword/);
  for (const playerPower of [71,85,90]) {
    const panel=render({status:'WAIT_BATTLE',op:'battle',action:'BATTLE',recommendedPower:85,playerPower});
    const content=JSON.stringify(panel.props.children);
    assert.match(content,/journal.storyPower"/);
    assert.equal(content.includes('journal.storyPowerHint'),playerPower<85);
  }
  const choices=render({status:'WAIT_CHOICE',op:'choice',options:[{id:'B',label:'잡기'},{id:'A',label:'묶기'}]});
  assert.doesNotMatch(JSON.stringify(choices.props.children),/journal.garamChoiceHere/);
  assert.ok(findStoryNode(StoryScreenPlayer(choices.props),node=>node.props?.children==='journal.chooseAction'));
  const order={sceneId:'CS-GARAM-SC0261',stepId:'order',status:'WAIT_CHOICE',op:'choice',
    options:[{id:'low',label:'낮은 구획'},{id:'high',label:'높은 발판'}]};
  const orderPanel=render(order);
  assert.ok(findStoryNode(StoryScreenPlayer(orderPanel.props),node=>node.props?.children==='journal.chooseSluiceOrder'));
  for (const other of [{sceneId:'sample'},{stepId:'other'},{objective:'별도 목표'},{options:order.options.slice(0,1)}]) {
    assert.equal(render({...order,...other}).props.currentStoryScreen.question,undefined);
  }
  for (const [sceneId,stepId,key] of [
    ['CS-GARAM-SC0266','first','journal.chooseReflectorOrder'],
    ['CS-GARAM-SC0267','route','journal.chooseCargoRoute'],
  ]) {
    const panel=render({...order,sceneId,stepId});
    assert.ok(findStoryNode(StoryScreenPlayer(panel.props),node=>node.props?.children===key));
    assert.equal(render({...order,sceneId,stepId,objective:'별도 목표'}).props.currentStoryScreen.question,undefined);
  }
  const choiceStep={status:'WAIT_CHOICE',op:'choice',options:[{id:'A',label:'이동'}]};
  for (const [stepId, column, key] of [
    ['s04',14,'journal.garamHighRock'], ['s06',11,'journal.garamSplitRock'],
    ['s07',11,'journal.garamSplitRock'], ['s09',14,'journal.garamHighRock'],
  ]) {
    const lookout = {sceneId:'CS-GARAM-SC0043',stepId,status:'WAIT_EVENT',op:'say',
      region:{position:{mapId:'broken-quarry',column,row:15}}};
    assert.ok(JSON.stringify(render(lookout).props.children).includes(key));
    assert.ok(!JSON.stringify(render({...lookout,objective:'원장 목표'}).props.children).includes(key));
  }
  for (const [sceneId,stepId,expected] of [
    ['CS-GARAM-SC0178','route',true], ['CS-GARAM-SC0228','stop',true],
    ['CS-GARAM-SC0267','route',true], ['CS-GARAM-SC0266','first',false],
    ['CS-GARAM-SC0228','route',false], ['CS-GARAM-SC0178','stop',false],
  ]) {
    assert.equal(render({...choiceStep,sceneId,stepId}).props.currentStoryScreen.compareRoutes,expected);
  }
  const stopPanel=render({...choiceStep,sceneId:'CS-GARAM-SC0228',stepId:'stop',options:[
    {id:'upper',label:'상부 연결을 분리한다 — 큰 조립 면 일시 폐쇄'},
    {id:'lower',label:'Keep the lower route open'},
  ]});
  const cards=findStoryNode(StoryScreenPlayer(stopPanel.props),node=>node.props?.['data-compare-routes']);
  assert.equal(findStoryNode(cards,node=>node.type==='strong').props.children,'상부 연결을 분리한다');
  assert.equal(findStoryNode(cards,node=>node.type==='span').props.children,'큰 조립 면 일시 폐쇄');
  assert.equal(cards.props.children[1].props.children,'Keep the lower route open');
  const awayChoice=render({...choiceStep,region:{position:{mapId:'other-town',column:12,row:12}}});
  assert.match(JSON.stringify(awayChoice.props.children),/journal.garamChoiceTravel/);
  assert.deepEqual(awayChoice.props.currentStoryScreen.options,{});
  const explicitGoal=JSON.stringify(render({...choiceStep,objective:'단서를 비교한다'}).props.children);
  assert.match(explicitGoal,/단서를 비교한다/);
  assert.doesNotMatch(explicitGoal,/garamChoiceHere/);
  assert.deepEqual(choices.props.currentStoryScreen.options,{B:'잡기',A:'묶기'});
  assert.deepEqual(choices.props.currentStoryScreen.optionOrder,['B','A']);
  await choices.props.onStoryAction('B');
  assert.deepEqual(actions,['B']);
  assert.equal(requiresStoryAction({mode:'FIELD',storyProloguePending:true,storyPrologue:{status:'COMPLETED'}}),false);
});

test('가람편 이동 전 읽은 대사는 현장에 도착해도 반복하지 않고 플레이어와 요청이 바뀌면 초기화한다',()=>{
 const storyReadingBookmark={current:null};
 const submittedStoryActions=[];
 const currentTowerPosition={mapId:'meadow',column:16,row:17};
 const renderCurrentStep=(position,playerId='hero',requestId='request')=>{
   const currentStoryPanel=StoryProloguePanel({storyReadingBookmark,currentFieldMap:{id:'meadow'},
     currentPlayerData:{id:playerId,position,mode:'FIELD',achievementSeasonId:'initial',storyScriptVersion:2,
       storyPrologue:{sceneId:'CS-GARAM-SC0003',stepId:'step-06',requestId,status:'WAIT_EVENT',op:'arrive',
         region:{position:currentTowerPosition,label:'결계탑 휴식처로 간다'},action:'CONFIRM',
         readingTurns:[{speaker:'카일',line:'탑까지 누가 먼저 가나 볼까?'},{speaker:'가람',line:'이러다 꼴찌 하겠는데요?'}]}},
     actionsAreDisabled:false,resumeFieldMovement:()=>submittedStoryActions.push('preview'),
     advanceStoryScene:async action=>submittedStoryActions.push(action),openQuestJournal:()=>{}});
   const currentStepNode=findStoryNode(currentStoryPanel,node=>node.props?.step?.requestId===requestId);
   const currentScreenNode=findStoryNode(currentStepNode.type(currentStepNode.props),node=>node.type===StoryScreenPlayer);
   return StoryScreenPlayer(currentScreenNode.props);
 };
 const findStoryText=(view,text)=>findStoryNode(view,node=>node.props?.children===text);
 const currentStartPosition={column:17,row:9};
 for(const currentStoryLine of ['탑까지 누가 먼저 가나 볼까?','이러다 꼴찌 하겠는데요?']){
   const currentStoryView=renderCurrentStep(currentStartPosition);
   assert.ok(findStoryText(currentStoryView,currentStoryLine));
   findStoryText(currentStoryView,'journal.nextLine').props.onClick();
 }
 findStoryText(renderCurrentStep(currentStartPosition),'journal.storyShowArrival').props.onClick();
 const currentArrivalView=renderCurrentStep(currentTowerPosition);
 assert.ok(findStoryText(currentArrivalView,'결계탑 휴식처로 간다'));
 assert.deepEqual(submittedStoryActions,['preview']);
 assert.ok(findStoryText(renderCurrentStep(currentTowerPosition,'other'),'탑까지 누가 먼저 가나 볼까?'));
 assert.ok(findStoryText(renderCurrentStep(currentTowerPosition,'hero','next'),'탑까지 누가 먼저 가나 볼까?'));
});

test('창고 출구 앞에서 동쪽 화살표와 원래 출구 칸 모두 같은 이동을 요청한다',()=>{
  const eventMaze={instance:'DEPOT',rows:['...','..E'],target:'E',x:1,y:1,moves:{E:'MAZE_DEPOT_7_E'},revision:7};
  const sent=[];
  const panel=renderOpeningPanel({storyPrologue:{stage:'PLAY',eventMaze}});
  const component=findStoryNode(panel,node=>node.props?.maze===eventMaze);
  const field=component.type(component.props);
  const map=field.type({...field.props,move:async action=>sent.push(action)});
  const tile=findStoryNode(map,node=>node.props?.style?.transform==='translate(48px, 72px)');
  const arrow=findStoryNode(map,node=>node.props?.transform==='translate(86 59)');
  arrow.props.onClick();
  tile.props.onClick();
  assert.equal(sent.length,2);
  assert.deepEqual(sent,[eventMaze.moves.E,eventMaze.moves.E]);
});

test('창고 안개가 걷힐 때 기존 칸을 고정하고 같은 카메라 안에서 새 칸을 표시한다',()=>{
  function camera(x,row){
    const eventMaze={instance:'DEPOT',rows:[row],target:'G',x,y:0,moves:{E:'MAZE_DEPOT_1_E'},revision:x};
    const panel=renderOpeningPanel({storyPrologue:{stage:'PLAY',eventMaze}});
    const component=findStoryNode(panel,node=>node.props?.maze===eventMaze);
    const field=component.type(component.props);
    return findStoryNode(field.type(field.props),node=>node.props?.class==='depot-camera');
  }
  const before=camera(0,'S.??');
  const after=camera(1,'S.G?');
  assert.equal(after.props.style.transform,'translate(-48px, -24px)');
  const tile=(tree,position)=>findStoryNode(tree,node=>node.props?.style?.transform===position);
  const known='translate(48px, 24px)';
  assert.equal(tile(before,known).key,tile(after,known).key);
  const revealed='translate(96px, 48px)';
  assert.equal(tile(before,revealed),null);
  assert.equal(tile(after,revealed).props.class,'depot-reveal');
  assert.ok(findStoryNode(after,node=>node.props?.kind==='guard'));
});

test('전투 지점의 수동 휴식은 필드로 돌려보내고 자동 회복은 전투를 허용한다', () => {
  for (const active of [true,false]) {
    const calls=[];
    const panel=renderOpeningPanel({fieldRest:{active,automatic:!active},
      storyPrologue:{op:'battle',status:'WAIT_BATTLE',sceneId:'scene',stepId:'guard',requestId:'req',action:'BATTLE'}});
    const step=findStoryNode(panel,node=>node.props?.step?.requestId==='req');
    const content=step.type({...step.props,resume:()=>calls.push('field'),submit:action=>calls.push(action)});
    const screen=findStoryNode(content,node=>node.type===StoryScreenPlayer);
    const primary=screen.props.primaryStoryAction;
    assert.equal(primary.label,active?'journal.returnToRest':'journal.garamBattle');
    screen.props.onStoryAction(primary.id);
    assert.deepEqual(calls,active?['field']:['BATTLE']);
  }
});

test('미로 심문은 같은 탭에서 다시 접속한 동일 캐릭터와 요청에만 읽던 문장을 복원한다',t=>{
  let saved=null;
  const original=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:()=>saved,setItem:(_,value)=>{saved=value}
  }});
  t.after(()=>{
    if(original) Object.defineProperty(globalThis,'sessionStorage',original);
    else delete globalThis.sessionStorage;
  });
  function reopen(id='hero',requestId='one'){
    const panel=StoryProloguePanel({storyReadingBookmark:{current:null},currentFieldMap:{id:'meadow'},
      currentPlayerData:{id,position:{column:23,row:15},mode:'FIELD',achievementSeasonId:'initial',storyScriptVersion:2,
        storyPrologue:{sceneId:'CS-GARAM-SC0009',stepId:'step-06',requestId,status:'WAIT_INPUT',op:'say',
          eventMaze:{instance:'DEPOT',moves:{},stage:{current:null}},action:'CONTINUE',
          readingTurns:[{speaker:'카일',line:'첫 문장'},{speaker:'카일',line:'다음 문장'}]}},
      actionsAreDisabled:false});
    const step=findStoryNode(panel,node=>node.props?.step?.requestId===requestId);
    return findStoryNode(step.type(step.props),node=>node.type===StoryScreenPlayer).props;
  }
  const first=reopen();
  first.readingPlayback.cycleSpeed();
  first.readingPlayback.setAutomatic(true);
  first.onReadingPageChange(1);
  const restored=reopen();
  assert.equal(restored.initialReadingPage,1);
  assert.equal(restored.readingPlayback.speed,1.5);
  assert.equal(restored.readingPlayback.automatic,true);
  assert.equal(reopen('other').readingPlayback.automatic,false);
  assert.equal(reopen('hero','two').readingPlayback.speed,1);
  restored.readingPlayback.setAutomatic(false);
  restored.onPlaybackChange(1);
  assert.equal(reopen().readingPlayback.automatic,false);
  assert.equal(reopen().readingPlayback.speed,1.5);
  assert.equal(reopen('other').initialReadingPage,0);
  assert.equal(reopen('hero','two').initialReadingPage,0);
  saved='{';
  assert.equal(reopen().initialReadingPage,0);
});

test('전투 준비에서 휴식과 성장은 스토리 명령 없이 열리고 휴식 응답 전 중복 입력을 막는다', async()=>{
  for(const active of [false,true]){
    const calls=[];
    let finish;
    const panel=StoryProloguePanel({
      currentPlayerData:{mode:'FIELD',hp:1,maxHp:30,fieldRest:{active},position:{column:1,row:1},
        storyPrologue:{op:'battle',status:'WAIT_BATTLE',sceneId:'scene',stepId:'guard',requestId:'req',action:'BATTLE'}},
      currentFieldMap:{id:'meadow'},actionsAreDisabled:false,
      openBattleGrowth:()=>calls.push('growth'),
      changeBattleRest:path=>{calls.push(path);return new Promise(resolve=>{finish=resolve})},
      advanceStoryScene:async action=>calls.push(action),
    });
    const step=findStoryNode(panel,node=>node.props?.step?.requestId==='req');
    const screen=findStoryNode(step.type(step.props),node=>node.type===StoryScreenPlayer);
    const actions=screen.type(screen.props).props.children[0];
    assert.equal(actions.props.class,'story-main-actions');
    assert.ok(actions.props.children.includes(screen.props.beforePrimaryAction));
    assert.ok(findStoryNode(actions,node=>node.props?.children===screen.props.primaryStoryAction.label));
    const controls=screen.props.beforePrimaryAction;
    assert.ok(controls);
    const grow=findStoryNode(controls,node=>node.props?.children==='journal.storyGrow');
    grow.props.onClick();
    const rest=findStoryNode(controls,node=>node.props?.submitRestCommand);
    const toggle=rest.type(rest.props);
    assert.equal(toggle.props.checked,active);
    const pending=toggle.props.onToggle();
    await step.props.submit('BATTLE');
    assert.deepEqual(calls,['growth',active?'/v1/game/rest/stop':'/v1/game/rest/start']);
    finish();
    await pending;
    await step.props.submit('BATTLE');
    assert.equal(calls.at(-1),'BATTLE');
  }
});

test('전투불능과 회복 대기는 전투 진입만 제한하고 일반 대화에는 준비 UI를 노출하지 않는다',()=>{
  for(const health of [{hp:0},{hp:8,healthRecoveryPending:true},{hp:0,healthDepleted:false}]){
    const panel=renderOpeningPanel({...health,storyPrologue:{status:'WAIT_BATTLE',op:'battle',sceneId:'scene',requestId:'guard',action:'BATTLE'}});
    const step=findStoryNode(panel,node=>node.props?.step?.requestId==='guard');
    const calls=[];
    const screen=findStoryNode(step.type({...step.props,submit:id=>calls.push(id)}),node=>node.type===StoryScreenPlayer);
    assert.equal(screen.props.actionsAreDisabled,false);
    assert.equal(screen.props.primaryStoryAction.disabled,health.healthDepleted!==false);
    screen.props.onStoryAction('BATTLE');
    assert.deepEqual(calls,health.healthDepleted===false?['BATTLE']:[]);
    assert.equal(step.props.preparationControls.props.class,'story-battle-preparation');
  }
  const talk=renderOpeningPanel({storyPrologue:{status:'WAIT_INPUT',op:'say',sceneId:'scene'}});
  assert.equal(findStoryNode(talk,node=>node.props?.step?.sceneId==='scene').props.preparationControls,false);
});

test('전투불능 회복 중에는 남은 HP를 안내하고 회복 후에만 휴식 해제를 권한다',()=>{
  for(const [currentPlayerHp,maximumPlayerHp,fieldRestActive,healthRecoveryPending,expectedRecoveryHint] of [
    [0,40,false,true,'journal.startBattleRecovery/20/20'],
    [7,40,true,true,'journal.continueBattleRecovery/20/13'],
    [12,25,true,true,'journal.continueBattleRecovery/13/1'],
    [20,40,true,false,'journal.stopRestBeforeBattle'],
  ]){
    const currentStoryPanel=renderOpeningPanel({hp:currentPlayerHp,maxHp:maximumPlayerHp,
      healthRecoveryPending,fieldRest:{active:fieldRestActive},
      storyPrologue:{status:'WAIT_BATTLE',op:'battle',sceneId:'scene',requestId:'guard',action:'BATTLE'}});
    const currentStoryStep=findStoryNode(currentStoryPanel,node=>node.props?.step?.requestId==='guard');
    const currentStoryScreen=currentStoryStep.type(currentStoryStep.props);
    const currentStatusMessages=[];
    for(const currentStoryPart of [currentStoryScreen,currentStoryStep.props.preparationControls]){
      findStoryNode(currentStoryPart,node=>{
        if(node.props?.role==='status') currentStatusMessages.push(node.props.children);
        return false;
      });
    }
    assert.deepEqual(currentStatusMessages,[expectedRecoveryHint]);
  }
});

test('전장 로딩 거절 안내는 실패한 장면 번호를 함께 표시한다',async context=>{
 let error='';
 playbackHooks.state=initial=>initial===''?[error,next=>{error=next;}]:[initial,()=>{}];
 context.after(()=>{delete playbackHooks.state;});
 const player={hp:26,maxHp:70,storyPrologue:{status:'WAIT_BATTLE',op:'battle',
  sceneId:'CS-GARAM-SC0334',requestId:'guard',action:'BATTLE'}};
 const panel=renderOpeningPanel(player,async()=>{throw new WorldUnavailableError(409,'ko');});
 const step=findStoryNode(panel,node=>node.props?.step?.requestId==='guard');
 await step.props.submit('BATTLE');
 const alert=findStoryNode(renderOpeningPanel(player),node=>node.props?.role==='alert');
 assert.equal(alert.props.children,'1-334 · journal.battleStartUnavailable');
});

test('1-30 전투불능 상태의 도입 대사에서도 휴식·성장·다음은 열리고 전투 시작은 숨긴다',()=>{
  const panel=StoryProloguePanel({
    currentPlayerData:{mode:'FIELD',hp:0,maxHp:30,fieldRest:{active:false},position:{column:20,row:16},
      storyPrologue:{op:'battle',status:'WAIT_BATTLE',sceneId:'CS-GARAM-SC0030',stepId:'guard',requestId:'req',
        action:'BATTLE',readingTurns:[{speaker:'지문',line:'발소리가 가까워졌다.'}]}},
    currentFieldMap:{id:'broken-quarry'},actionsAreDisabled:false,openBattleGrowth:()=>{},
    changeBattleRest:async()=>{},advanceStoryScene:async()=>assert.fail('전투 요청 금지'),
  });
  const step=findStoryNode(panel,node=>node.props?.step?.requestId==='req');
  const screen=findStoryNode(step.type(step.props),node=>node.type===StoryScreenPlayer);
  const page=StoryScreenPlayer(screen.props);
  assert.equal(findStoryNode(page,node=>node.props?.children==='journal.nextLine').props.disabled,false);
  assert.equal(findStoryNode(page,node=>node.props?.children==='journal.storyGrow').props.disabled,false);
  assert.equal(findStoryNode(page,node=>node.props?.submitRestCommand).props.actionsAreDisabled,false);
  assert.equal(findStoryNode(page,node=>node.props?.children==='journal.garamBattle'),null);
});

test('확인 기록은 장면 제목과 단서 본문을 구분하고 빈 목록은 숨긴다',()=>{
  assert.equal(renderStoryRecords(undefined,'확인 기록','장면 당시'),null);
  assert.equal(renderStoryRecords([],'확인 기록','장면 당시'),null);
  const scene={sceneId:'CS-GARAM-SC0033',title:'새 요청이 도착한 자리',
    records:[{id:'step-03-1',title:'확인됨',text:'구조 요청 접수'}]};
  const panel=renderStoryRecords([scene],'확인 기록','장면 당시');
  assert.equal(findStoryNode(panel,node=>node.type==='summary').props.children.join(''),'1-33 · 새 요청이 도착한 자리 (1)');
  assert.equal(findStoryNode(panel,node=>node.type==='p').props.children,'장면 당시');
  const other=renderStoryRecords([{...scene,sceneId:'other'}],'확인 기록','장면 당시');
  assert.equal(findStoryNode(other,node=>node.type==='summary').props.children.join(''),'새 요청이 도착한 자리 (1)');
  assert.equal(findStoryNode(panel,node=>node.type==='dt').props.children,'확인됨');
  assert.equal(findStoryNode(panel,node=>node.type==='dd').props.children,'구조 요청 접수');
});

test('본편 회상 컷은 오프닝 제목 대신 해당 삽화 설명을 읽는다',()=>{
 const url='/v1/game/story/illustrations/compass';
 const panel=renderOpeningPanel({storyPrologue:{sceneId:'CS-GARAM-SC0332',stepId:'s16',
  requestId:'flashback',status:'WAIT_EVENT',op:'show',url,illustration:{url,alt:'나침반 뚜껑이 열려 있다.'}}});
 assert.ok(findStoryNode(panel,node=>node.props?.class==='story-scene-header'));
 const step=findStoryNode(panel,node=>node.props?.step?.requestId==='flashback');
 const frame=findStoryNode(step.type(step.props),node=>node.type===OpeningImage);
 assert.equal(frame.props.description,'나침반 뚜껑이 열려 있다.');
 assert.equal(step.props.counter,undefined);
});

test('두 조사 결과를 원장 순서로 비교한 뒤 서버가 허용한 완료 명령만 보낸다',()=>{
  const submittedStoryActions=[];
  const currentInspectionStep={
    sceneId:'sample',stepId:'inspect',requestId:'sample:1',status:'WAIT_EVENT',op:'inspect',
    targets:[{id:'paper',label:'종이 조사'},{id:'tracks',label:'자국 조사'}],
    finishLabel:'두 단서 비교',region:{position:{mapId:'meadow',column:1,row:1},label:'현장으로 이동'},
  };
  function renderInspectionPage(currentStepPatch){
    const currentStoryPanel=renderOpeningPanel({storyPrologue:{...currentInspectionStep,...currentStepPatch}});
    const currentStepNode=findStoryNode(currentStoryPanel,node=>node.props?.step?.requestId==='sample:1');
    const currentScreenNode=findStoryNode(currentStepNode.type({...currentStepNode.props,
      submit:action=>submittedStoryActions.push(action)}),node=>node.type===StoryScreenPlayer);
    return StoryScreenPlayer(currentScreenNode.props);
  }
  const findActionButton=(page,label)=>findStoryNode(page,node=>node.type==='button' && node.props.children===label);
  const oneTarget={objective:'종이 조사', targets:[currentInspectionStep.targets[0]]};
  const exitRoute = renderInspectionPage({sceneId:'CS-GARAM-SC0298',stepId:'split',
    objective:'구역 구분',targets:[{id:'split',label:'구역 구분'}]});
  const handoverPage=renderInspectionPage({sceneId:'CS-GARAM-SC0369',stepId:'check',
    objective:'인수 담당 확인',targets:[{id:'check',label:'인수 담당 확인'}]});
  assert.ok(findActionButton(handoverPage,'journal.checkHandoverRoles'));
  assert.ok(findActionButton(exitRoute,'journal.inspectExitRoute'));
  for(const [stepId,prompt] of [['compare','journal.compareApproachRecords'],['door','journal.checkDoorRoute']]){
    const page=renderInspectionPage({sceneId:'CS-GARAM-SC0326',stepId,targets:[{id:stepId,label:'조사'}]});
    assert.ok(findActionButton(page,prompt));
  }
  for(const [sceneId,stepId,prompt] of [
    ['CS-GARAM-SC0328','match','journal.matchTrialRoute'],
    ['CS-GARAM-SC0329','compare','journal.compareTwoVoices'],
    ['CS-GARAM-SC0330','compare','journal.compareVoiceSpots'],
    ['CS-GARAM-SC0335','compare','journal.compareSupplySignal'],
  ]){
    const page=renderInspectionPage({sceneId,stepId,targets:[{id:stepId,label:'조사'}]});
    assert.ok(findActionButton(page,prompt));
  }
  const footholds = renderInspectionPage({sceneId:'CS-GARAM-SC0309',stepId:'rock',
    objective:'암반 조사',targets:[{id:'rock',label:'암반 조사'}]});
  assert.ok(findActionButton(footholds,'journal.inspectRockFootholds'));
  const telescope = renderInspectionPage({sceneId:'CS-GARAM-SC0304',stepId:'base',
    objective:'관측',targets:[{id:'base',label:'관측'}]});
  assert.ok(findActionButton(telescope,'journal.alignTelescope'));
  const singleInspection=renderInspectionPage(oneTarget);
  const goalLine=page=>findStoryNode(page,node=>node.props?.class==='garam-objective');
  assert.ok(findActionButton(singleInspection,'종이 조사'));
  assert.equal(goalLine(singleInspection),null);
  assert.ok(goalLine(renderInspectionPage({...oneTarget,objective:'필체를 확인한다'})));
  assert.ok(goalLine(renderInspectionPage({objective:'종이 조사'})));
  const singleSummary=renderInspectionPage({...oneTarget,findings:{paper:'종이 조사 · 확인 완료'},action:'FINISH_INSPECTION'});
  assert.equal(goalLine(singleSummary),null);
  assert.equal(findStoryNode(singleSummary,node=>node.type==='li').props.children,'종이 조사 · 확인 완료');
  assert.ok(findActionButton(singleSummary,'두 단서 비교'));
  for (const paper of ['종이 조사','종이 조사 · 확인 완료','종이 조사 결과 원문']) {
    const summary=renderInspectionPage({...oneTarget,findings:{paper},finishLabel:'확인 완료',action:'FINISH_INSPECTION'});
    const heading=findStoryNode(summary,node=>node.type==='h4' && node.props.autoFocus);
    assert.equal(heading.props.children,paper==='종이 조사 결과 원문' ? 'journal.storyInspectionRecords' : 'journal.completedInspection');
  }
  const ledge={sceneId:'CS-GARAM-SC0212',stepId:'ledge',targets:[{id:'ledge',label:'인수 공간 조사'}],
    objective:'인수 공간 조사',finishLabel:'확인 완료',action:'FINISH_INSPECTION'};
  const ledgeSummary=renderInspectionPage({...ledge,findings:{ledge:'인수 공간 조사 · 확인 완료'}});
  assert.equal(findStoryNode(ledgeSummary,node=>node.type==='li').props.children,'journal.cartFootingFinding');
  const reported=renderInspectionPage({...ledge,findings:{ledge:'인수 공간 조사 결과 원문'}});
  assert.equal(findStoryNode(reported,node=>node.type==='li').props.children,'인수 공간 조사 결과 원문');
  const handle={sceneId:'CS-GARAM-SC0224',stepId:'handle',targets:[{id:'handle',label:'개방부 조사'}],
    objective:'개방부 조사',finishLabel:'확인 완료',action:'FINISH_INSPECTION'};
  for (const [result,expected] of [['개방부 조사 · 확인 완료','journal.loadingDoorInspected'],['개방부 조사 결과 원문','개방부 조사 결과 원문']]) {
    const summary=renderInspectionPage({...handle,findings:{handle:result}});
    assert.equal(findStoryNode(summary,node=>node.type==='li').props.children,expected);
  }
  const comparison={sceneId:'CS-GARAM-SC0225',stepId:'compare',targets:[{id:'compare',label:'해제부 대조'}],
    objective:'해제부 대조',finishLabel:'확인 완료',action:'FINISH_INSPECTION'};
  for (const [result,expected] of [['해제부 대조 · 확인 완료','journal.handleComparisonFinding'],['해제부 대조 원문','해제부 대조 원문']]) {
    const summary=renderInspectionPage({...comparison,findings:{compare:result}});
    assert.equal(findStoryNode(summary,node=>node.type==='li').props.children,expected);
  }
  for (const [sceneId,stepId,message,resumeStory] of [
    ['CS-GARAM-SC0253','work','journal.repairQueueFinding'],
    ['CS-GARAM-SC0254','trace','journal.grassTracksFinding'],
    ['CS-GARAM-SC0254','water','journal.blockedDrainFinding'],
    ['CS-GARAM-SC0255','level','journal.deepToeFinding'],
    ['CS-GARAM-SC0256','observe','journal.ledgeViewFinding'],
    ['CS-GARAM-SC0257','flow','journal.herdFlowFinding'],
    ['CS-GARAM-SC0258','gate','journal.lowerWorkshopFinding'],
    ['CS-GARAM-SC0259','maps','journal.warningForkFinding'],
    ['CS-GARAM-SC0260','people','journal.returningWorkersFinding'],
    ['CS-GARAM-SC0261','handle','journal.sluiceHandleFinding'],
    ['CS-GARAM-SC0263','trace','journal.boxDustFinding'],
    ['CS-GARAM-SC0264','direction','journal.landingStairsFinding'],
    ['CS-GARAM-SC0264','back','journal.returnRockFinding'],
    ['CS-GARAM-SC0265','feet','journal.ledgeEndFinding'],
    ['CS-GARAM-SC0266','frame','journal.reflectorBeamFinding'],
    ['CS-GARAM-SC0271','mark','journal.handoffMarkFinding'],
    ['CS-GARAM-SC0272','sign','journal.floodedPassageFinding'],
    ['CS-GARAM-SC0273','terms','journal.trialLoadFinding'],
    ['CS-GARAM-SC0275','compare','journal.mapCopyFinding'],
    ['CS-GARAM-SC0278','path','journal.cartReturnFinding'],
    ['CS-GARAM-SC0278','match','journal.shelterRouteFinding'],
    ['CS-GARAM-SC0279','sign','journal.hoistSupportFinding'],
    ['CS-GARAM-SC0281','wear','journal.metalEdgeFinding'],
    ['CS-GARAM-SC0281','watch','journal.guardRouteFinding'],
    ['CS-GARAM-SC0281','match','journal.fittingSiteFinding'],
    ['CS-GARAM-SC0283','compare','journal.blankLineFinding'],
    ['CS-GARAM-SC0284','compare','journal.observationSourceFinding'],
    ['CS-GARAM-SC0298','split','journal.exitRouteFinding'],
    ['CS-GARAM-SC0301','check','journal.repairHandoverFinding'],
    ['CS-GARAM-SC0302','compare','journal.ridgeMarkerFinding'],
    ['CS-GARAM-SC0304','base','journal.firstMarkerFinding'],
    ['CS-GARAM-SC0304','range','journal.sightRangeFinding'],
    ['CS-GARAM-SC0306','westFirst','journal.branchOffsetFinding'],
    ['CS-GARAM-SC0306','westLast','journal.branchOffsetFinding'],
    ['CS-GARAM-SC0306','eastFirst','journal.trunkOffsetFinding'],
    ['CS-GARAM-SC0306','eastLast','journal.trunkOffsetFinding'],
    ['CS-GARAM-SC0306','map','journal.kiranRockFinding'],
    ['CS-GARAM-SC0316','base','journal.whiteStoneEdge',true],
    ['CS-GARAM-SC0316','stay','journal.whiteStoneCrossing',true],
    ['CS-GARAM-SC0318','tool','journal.platformShavings',true],
    ['CS-GARAM-SC0318','cover','journal.coveredDevice',true],
    ['CS-GARAM-SC0321','far','journal.distantRockView',true],
    ['CS-GARAM-SC0321','width','journal.corridorClearance',true],
    ['CS-GARAM-SC0321','match','journal.evacuationCandidate',true],
    ['CS-GARAM-SC0323','check','journal.rearFlagSignal',true],
    ['CS-GARAM-SC0326','compare','journal.approachRecordFinding',true],
    ['CS-GARAM-SC0326','door','journal.doorRouteFinding',true],
    ['CS-GARAM-SC0328','match','journal.trialRouteFinding',true],
    ['CS-GARAM-SC0329','compare','journal.twoVoicesFinding',true],
    ['CS-GARAM-SC0335','compare','journal.supplySignalFinding',true],
    ['CS-GARAM-SC0337','otherFirst','journal.cellReply',true],
    ['CS-GARAM-SC0337','otherLast','journal.cellReply',true],
    ['CS-GARAM-SC0337','listedFirst','journal.listedCells',true],
    ['CS-GARAM-SC0337','listedLast','journal.listedCells',true],
    ['CS-GARAM-SC0337','extra','journal.unlistedCaptive',true],
    ['CS-GARAM-SC0352','match','journal.supplyMarkFinding',true],
    ['CS-GARAM-SC0354','check','journal.missingReceiptFinding',true],
    ['CS-GARAM-SC0356','compare','journal.supplyDetourFinding',true],
    ['CS-GARAM-SC0357','cart','journal.guardedCartFinding',true],
    ['CS-GARAM-SC0358','check','journal.handoverDutiesFinding',true],
    ['CS-GARAM-SC0358','support','journal.overlappingRostersFinding',true],
    ['CS-GARAM-SC0359','compare','journal.proposalEvidenceFinding',true],
    ['CS-GARAM-SC0359','scope','journal.proposalRecipientsFinding',true],
    ['CS-GARAM-SC0360','compare','journal.conflictingTermsFinding',true],
    ['CS-GARAM-SC0361','watch','journal.cartWidthFinding',true],
    ['CS-GARAM-SC0361','line','journal.waitingLineFinding',true],
    ['CS-GARAM-SC0365','plan','journal.narrowApproachFinding',true],
    ['CS-GARAM-SC0366','goods','journal.returnedCargoFinding',true],
    ['CS-GARAM-SC0367','watch','journal.divergingSupplyRoutes',true],
    ['CS-GARAM-SC0369','check','journal.handoverLookoutFinding',true],
    ['CS-GARAM-SC0372','compare','journal.valleyCartDirectionFinding',true],
    ['CS-GARAM-SC0372','mark','journal.bridgeEvacuationFinding',true],
    ['CS-GARAM-SC0375','check','journal.expeditionHandoverFinding',true],
    ['CS-GARAM-SC0376','bridge','journal.bridgeTrafficFinding',true],
    ['CS-GARAM-SC0376','path','journal.cliffPassageFinding',true],
    ['CS-GARAM-SC0377','track','journal.lowerExitTracksFinding',true],
    ['CS-GARAM-SC0378','look','journal.singleFileFinding',true],
    ['CS-GARAM-SC0378','test','journal.frameWidthFinding',true],
    ['CS-GARAM-SC0378','mark','journal.frameDropoffFinding',true],
    ['CS-GARAM-SC0379','record','journal.highObservationRecord',true],
    ['CS-GARAM-SC0380','width','journal.handoffFrameClearance',true],
    ['CS-GARAM-SC0381','compare','journal.repeatedRescueCall',true],
    ['CS-GARAM-SC0382','check','journal.workerAcrossRoad',true],
    ['CS-GARAM-SC0383','watch','journal.upperGuardRoute',true],
    ['CS-GARAM-SC0383','empty','journal.cartClearToMove',true],
    ['CS-GARAM-SC0385','match','journal.lookoutStaffShortage',true],
    ['CS-GARAM-SC0386','check','journal.evacuationPassage',true],
    ['CS-GARAM-SC0387','compare','journal.turningWheelTracks',true],
    ['CS-GARAM-SC0387','gate','journal.civilianExitClear',true],
    ['CS-GARAM-SC0388','compare','journal.convoyLoadingGap',true],
    ['CS-GARAM-SC0390','compare','journal.centralResponseUncertainty',true],
    ['CS-GARAM-SC0390','scout','journal.coveredRetreatPath',true],
    ['CS-GARAM-SC0391','list','journal.missingCargoReceiver',true],
    ['CS-GARAM-SC0393','mark','journal.crossingSingleTeam',true],
    ['CS-GARAM-SC0394','cover','journal.openFlankPath',true],
    ['CS-GARAM-SC0394','compare','journal.visibleLightLimit',true],
    ['CS-GARAM-SC0395','change','journal.returnTeamStopSignal',true],
    ['CS-GARAM-SC0395','ready','journal.evacuationClothRaised',true],
    ['CS-GARAM-SC0396','compare','journal.convoyEscortPassword',true],
    ['CS-GARAM-SC0397','exit','journal.openReturnExit',true],
    ['CS-GARAM-SC0400','record','journal.rescueLedgerEnd',true],
    ['CS-GARAM-SC0400','compare','journal.residualReaction',true],
    ['CS-GARAM-SC0401','watch','journal.rescuePathPebbles',true],
    ['CS-GARAM-SC0402','look','journal.centralLinkGap',true],
    ['CS-GARAM-SC0402','center','journal.stablePathToCenter',true],
    ['CS-GARAM-SC0403','back','journal.brightStoneRetreat',true],
    ['CS-GARAM-SC0403','check','journal.sharedReturnRoute',true],
    ['CS-GARAM-SC0405','reaction','journal.swarmPassageClosed',true],
    ['CS-GARAM-SC0406','scope','journal.archiveConsentChecked',true],
    ['CS-GARAM-SC0349','check','journal.workRosterFinding',true],
    ['CS-GARAM-SC0350','floor','journal.sharedStairFinding',true],
    ['CS-GARAM-SC0348','compare','journal.attendanceConsentFinding',true],
    ['CS-GARAM-SC0346','watch','journal.loadingSiteFinding',true],
    ['CS-GARAM-SC0346','parts','journal.cargoToolsFinding',true],
    ['CS-GARAM-SC0345','compare','journal.cargoRecipientFinding',true],
    ['CS-GARAM-SC0345','route','journal.unreportedRouteFinding',true],
    ['CS-GARAM-SC0344','plan','journal.returnEscortFinding',true],
    ['CS-GARAM-SC0342','compare','journal.basinReceiptFinding',true],
    ['CS-GARAM-SC0342','last','journal.finalShipmentFinding',true],
    ['CS-GARAM-SC0340','compare','journal.simultaneousSignalFinding',true],
    ['CS-GARAM-SC0339','compare','journal.supportLineFinding',true],
    ['CS-GARAM-SC0339','path','journal.arrayPathFinding',true],
    ['CS-GARAM-SC0336','compare','journal.residualLightFinding',true],
    ['CS-GARAM-SC0330','compare','journal.voiceBoundaryFinding',true],
    ['CS-GARAM-SC0324','test','journal.stretcherTurn',true],
    ['CS-GARAM-SC0319','compare','journal.deviceDirectionFinding',true],
    ['CS-GARAM-SC0314','base','journal.lookoutReferenceRock'],
    ['CS-GARAM-SC0312','compare','journal.sunlightReports'],
    ['CS-GARAM-SC0311','marks','journal.cartTracksFinding',true],
    ['CS-GARAM-SC0309','rock','journal.rockFootholdsFinding'],
    ['CS-GARAM-SC0308','ground','journal.rootGroundFinding',true],
    ['CS-GARAM-SC0308','compare','journal.rootCarvingFinding',true],
    ['CS-GARAM-SC0307','mark','journal.slopeBearingFinding'],
    ['CS-GARAM-SC0305','compare','journal.forestPathFinding'],
    ['CS-GARAM-SC0303','check','journal.custodyDeskFinding'],
  ]) {
    const inspection={...comparison,sceneId,stepId,targets:[{id:stepId,label:'조사'}],objective:'조사'};
    for (const [result,expected] of [['조사 · 확인 완료',message],['조사 원문','조사 원문']]) {
      const page=renderInspectionPage({...inspection,findings:{[stepId]:result}});
      if (expected===message && sceneId==='CS-GARAM-SC0311') assert.equal(goalLine(page),null);
      if (resumeStory) {
        assert.ok(findActionButton(page,expected===message?'journal.garamResumeHere':'확인 완료'));
      }
      assert.equal(findStoryNode(page,node=>node.type==='li').props.children,expected);
    }
  }
  const watch={sceneId:'CS-GARAM-SC0312',stepId:'depth',finishLabel:'확인 완료',
    targets:[{id:'depth',label:'깊이'},{id:'stone',label:'돌'},{id:'water',label:'물길'}]};
  const partialWatch=renderInspectionPage({...watch,findings:{water:'물길 · 확인 완료',stone:'돌'}});
  assert.match(JSON.stringify(partialWatch),/journal.remainingStream/);
  assert.match(JSON.stringify(partialWatch),/journal.displacedStone/);
  assert.doesNotMatch(JSON.stringify(partialWatch),/journal.deepFootprint/);
  const completeWatch=renderInspectionPage({...watch,action:'FINISH_INSPECTION',
    findings:{water:'물길 원문',stone:'돌',depth:'깊이'}});
  assert.match(JSON.stringify(completeWatch),/journal.deepFootprint/);
  assert.match(JSON.stringify(completeWatch),/물길 원문/);
  assert.doesNotMatch(JSON.stringify(completeWatch),/journal.remainingStream/);
  const stairs={sceneId:'CS-GARAM-SC0314',stepId:'below',finishLabel:'확인 완료',
    targets:[{id:'below',label:'아래'},{id:'above',label:'위'}]};
  const upperFirst=renderInspectionPage({...stairs,findings:{above:'위 · 확인 완료'}});
  assert.match(JSON.stringify(upperFirst),/journal.upperLanding/);
  assert.doesNotMatch(JSON.stringify(upperFirst),/journal.blockedLowerSteps/);
  const bothStairs=renderInspectionPage({...stairs,action:'FINISH_INSPECTION',findings:{below:'아래',above:'별도 관찰문'}});
  assert.match(JSON.stringify(bothStairs),/journal.blockedLowerSteps/);
  assert.match(JSON.stringify(bothStairs),/별도 관찰문/);
  assert.doesNotMatch(JSON.stringify(bothStairs),/journal.upperLanding/);
  const cargo={sceneId:'CS-GARAM-SC0347',stepId:'lock',finishLabel:'확인 완료',
    targets:[{id:'lock',label:'공동 잠금'},{id:'check',label:'개별 확인'},{id:'exit',label:'비상 통과 자리'}]};
  const exitFirst=renderInspectionPage({...cargo,findings:{exit:'비상 통과 자리 · 확인 완료'}});
  assert.match(JSON.stringify(exitFirst),/journal.emergencyCargoLane/);
  assert.doesNotMatch(JSON.stringify(exitFirst),/journal.sharedCargoLock|journal.ownerCargoCheck/);
  const allCargo=renderInspectionPage({...cargo,action:'FINISH_INSPECTION',
    findings:{exit:'비상 통과 자리',lock:'공동 잠금',check:'개별 확인'}});
  assert.match(JSON.stringify(allCargo),/journal.sharedCargoLock.*journal.ownerCargoCheck.*journal.emergencyCargoLane/);
  const authoredCargo=renderInspectionPage({...cargo,findings:{check:'짐표와 대조했습니다.'}});
  assert.match(JSON.stringify(authoredCargo),/짐표와 대조했습니다/);
  assert.doesNotMatch(JSON.stringify(authoredCargo),/journal.ownerCargoCheck/);
  const gates={sceneId:'CS-GARAM-SC0320',stepId:'highGate',finishLabel:'확인 완료',
    targets:[{id:'highGate',label:'높은 입구'},{id:'lowGate',label:'낮은 입구'}]};
  const lowFirst=renderInspectionPage({...gates,findings:{lowGate:'낮은 입구 · 확인 완료'}});
  assert.match(JSON.stringify(lowFirst),/journal.lowGateView/);
  assert.doesNotMatch(JSON.stringify(lowFirst),/journal.highGateView/);
  const bothGates=renderInspectionPage({...gates,action:'FINISH_INSPECTION',findings:{lowGate:'낮은 입구',highGate:'높은 입구'}});
  assert.match(JSON.stringify(bothGates),/journal.highGateView/);
  assert.match(JSON.stringify(bothGates),/journal.lowGateView/);
  const glint={sceneId:'CS-GARAM-SC0315',stepId:'rock',finishLabel:'확인 완료',
    targets:[{id:'rock',label:'암반'},{id:'ridge',label:'능선'},{id:'gap',label:'골짜기 틈'},{id:'light',label:'반사광'}]};
  const glintFirst=renderInspectionPage({...glint,findings:{light:'반사광 · 확인 완료',gap:'골짜기 틈'}});
  assert.match(JSON.stringify(glintFirst),/journal.glintLight/);
  assert.match(JSON.stringify(glintFirst),/journal.glintGap/);
  assert.doesNotMatch(JSON.stringify(glintFirst),/journal.glintRock|journal.glintRidge/);
  const glintDone=renderInspectionPage({...glint,action:'FINISH_INSPECTION',
    findings:{light:'반사광',gap:'골짜기 틈',rock:'암반',ridge:'능선'}});
  assert.match(JSON.stringify(glintDone),/journal.glintRock/);
  assert.match(JSON.stringify(glintDone),/journal.glintRidge/);
  assert.ok(findActionButton(glintDone,'확인 완료'));
  const firstPath=renderInspectionPage({findings:{paper:'종이 조사 · 확인 완료'},finishLabel:'확인 완료'});
  assert.equal(findStoryNode(firstPath,node=>node.type==='li').props.children,'종이 조사');
  assert.ok(findActionButton(firstPath,'자국 조사'));
  assert.equal(findActionButton(firstPath,'확인 완료'),null);
  const completedPaths=renderInspectionPage({
    findings:{paper:'종이 조사 · 확인 완료',tracks:'자국 조사 · 수레가 지나갔다'},
    action:'FINISH_INSPECTION',finishLabel:'확인 완료',
  });
  const completedRows=findStoryNode(completedPaths,node=>node.type==='ul').props.children;
  assert.deepEqual(completedRows.map(row=>row.props.children),['종이 조사','자국 조사 · 수레가 지나갔다']);
  assert.ok(findActionButton(completedPaths,'확인 완료'));
  const partialInspectionPage=renderInspectionPage({findings:{tracks:'바퀴 자국'}});
  assert.ok(findStoryNode(renderInspectionPage({}),node=>node.props?.children==='journal.inspectionProgress/0/2'));
  const progressHeading=findStoryNode(partialInspectionPage,node=>node.props?.children==='journal.inspectionProgress/1/1');
  assert.equal(progressHeading.props.autoFocus,true);
  const inspectionOrder=[];
  findStoryNode(partialInspectionPage,node=>{
    if(node.props?.class==='story-screen-choices' || node.props?.class==='story-inspection') inspectionOrder.push(node.props.class);
    if(node.props?.children==='journal.garamObjective') inspectionOrder.push('objective');
    return false;
  });
  assert.deepEqual(inspectionOrder.slice(0,2),['story-screen-choices','story-inspection']);
  assert.equal(inspectionOrder.filter(item=>item==='story-inspection').length,1);
  assert.ok(findActionButton(partialInspectionPage,'종이 조사'));
  assert.equal(findActionButton(partialInspectionPage,'두 단서 비교'),null);
  const collectedInspectionFindings={tracks:'바퀴 자국',paper:'마른 종이'};
  const comparisonStoryPage=renderInspectionPage({findings:collectedInspectionFindings,action:'FINISH_INSPECTION'});
  const summaryActions=findStoryNode(comparisonStoryPage,node=>node.props?.class==='story-main-actions');
  assert.ok(findStoryNode(summaryActions,node=>node.props?.class==='story-inspection'));
  assert.equal(findStoryNode(comparisonStoryPage,node=>node.props?.children==='journal.storyInspectionRecords').props.autoFocus,true);
  const currentFindingList=findStoryNode(comparisonStoryPage,node=>node.type==='ul');
  const rows=currentFindingList.props.children.map(item=>item.props.children.props.children);
  assert.deepEqual(rows.map(([name,,finding])=>[name.props.children,finding]),[
    ['종이 조사','마른 종이'],['자국 조사','바퀴 자국'],
  ]);
  assert.ok(findStoryNode(partialInspectionPage,node=>node.props?.class==='story-finding-label' && node.props.children==='자국 조사'));
  assert.equal(findActionButton(comparisonStoryPage,'자국 조사'),null);
  findActionButton(comparisonStoryPage,'두 단서 비교').props.onClick();
  assert.deepEqual(submittedStoryActions,['FINISH_INSPECTION']);
  const reportStoryPage=renderInspectionPage({op:'interact',targets:undefined,findings:collectedInspectionFindings,
    action:'REPORT',label:'위치 보고',finishLabel:undefined});
  assert.ok(findStoryNode(reportStoryPage,node=>node.type==='li' && node.props.children==='바퀴 자국'));
  assert.ok(findActionButton(reportStoryPage,'위치 보고'));
});

test('길드 원본 요청은 대상과 순서를 구분하고 실제 요청과 다음 기록 행동을 유지한다',()=>{
  for(const [stepId,key] of [['reed','journal.requestReedRecords'],['wheel','journal.requestWheelRecords'],['record','기록']]){
    const panel=renderOpeningPanel({storyPrologue:{sceneId:'CS-GARAM-SC0203',stepId,requestId:'guild',
      status:'WAIT_INPUT',op:'interact',action:stepId,label:'기록'}});
    const step=findStoryNode(panel,node=>node.props?.step?.requestId==='guild');
    const content=step.type(step.props);
    const action=findStoryNode(content,node=>node.type===StoryScreenPlayer).props.primaryStoryAction;
    assert.equal(action.id,stepId);
    assert.equal(action.label,key);
    assert.equal(!!findStoryNode(content,node=>node.props?.children==='journal.guildRecordFields'),stepId!=='record');
  }
});

test('경로 도착 후 이동 목표는 본문에 남고 확인 버튼은 기존 행동을 전송한다',()=>{
  const region={position:{mapId:'meadow',column:1,row:1}};
  const label='관측 지점까지 이동한다';
  const screen=(column,action,sceneId='sample',stepId='route',actionLabel=label)=>{
    const panel=renderOpeningPanel({position:{column,row:1},storyPrologue:{
      sceneId,stepId,requestId:'test-route',status:'WAIT_EVENT',
      op:'interact',action,region,objective:label,label:actionLabel}});
    const node=findStoryNode(panel,n=>n.props?.step?.requestId==='test-route');
    return findStoryNode(node.type(node.props),n=>n.type===StoryScreenPlayer).props;
  };
  for(const [scene,step] of [
    ['CS-GARAM-SC0177','return'],['CS-GARAM-SC0168','post'],
    ['CS-GARAM-SC0179','near'],['CS-GARAM-SC0179','next'],['CS-GARAM-SC0179','far'],
    ['CS-GARAM-SC0194','reed'],['CS-GARAM-SC0194','wheel'],
    ['CS-GARAM-SC0200','travel'],
    ['CS-GARAM-SC0204','road'],['CS-GARAM-SC0209','road'],
    ['CS-GARAM-SC0212','road'],['CS-GARAM-SC0213','road'],
    ['CS-GARAM-SC0218','return'],['CS-GARAM-SC0220','road'],['CS-GARAM-SC0221','return'],
    ['CS-GARAM-SC0229','walkHigh'],['CS-GARAM-SC0229','walkLow'],
    ['CS-GARAM-SC0230','meetup'],
    ['CS-GARAM-SC0233','wide'],['CS-GARAM-SC0233','side'],
    ['CS-GARAM-SC0236','return'],['CS-GARAM-SC0238','arrive'],['CS-GARAM-SC0240','road'],
    ['CS-GARAM-SC0243','return'],
    ['CS-GARAM-SC0245','meet'],['CS-GARAM-SC0247','rear'],
    ['CS-GARAM-SC0248','fork'],['CS-GARAM-SC0254','road'],
    ['CS-GARAM-SC0254','hall'],['CS-GARAM-SC0257','reach'],
    ['CS-GARAM-SC0249','arrive'],
    ['CS-GARAM-SC0253','meet'],
    ['CS-GARAM-SC0255','arrive'],
    ['CS-GARAM-SC0258','back'],
    ['CS-GARAM-SC0261','road'],['CS-GARAM-SC0261','toHigh'],['CS-GARAM-SC0261','toLow'],['CS-GARAM-SC0261','return'],
    ['CS-GARAM-SC0263','bridge'],
    ['CS-GARAM-SC0268','long'],['CS-GARAM-SC0268','short'],
    ['CS-GARAM-SC0269','outer'],['CS-GARAM-SC0269','inner'],
    ['CS-GARAM-SC0270','return'],['CS-GARAM-SC0273','back'],['CS-GARAM-SC0273','start'],
  ]){
    const result=screen(1,step,scene,step);
    assert.equal(result.primaryStoryAction.label,'journal.confirmRouteArrival');
    assert.equal(result.primaryStoryAction.id,step);
    assert.equal(screen(2,step,scene,step).primaryStoryAction.label,'journal.storyShowArrival');
    assert.equal(screen(1,step,'sample',step).primaryStoryAction.label,label);
  }
  for (const [scene,step,key] of [
    ['CS-GARAM-SC0222','exit','journal.inspectWorkerExit'],
    ['CS-GARAM-SC0222','entry','journal.inspectConvoyEntrance'],
    ['CS-GARAM-SC0257','dry','journal.inspectCatchmentExit'],
    ['CS-GARAM-SC0268','divide','journal.prepareCargoSpace'],
    ['CS-GARAM-SC0268','width','journal.checkCargoClearance'],
    ['CS-GARAM-SC0268','compare','journal.compareCrateHeight'],
    ['CS-GARAM-SC0269','check','journal.checkReturnMarker'],
    ['CS-GARAM-SC0270','ground','journal.handOverLocalMap'],
    ['CS-GARAM-SC0270','size','journal.planTrialLoad'],
    ['CS-GARAM-SC0283','home','journal.enterArchiveWithOriginal'],
    ['CS-GARAM-SC0284','enter','journal.enterStarwellArchive'],
    ['CS-GARAM-SC0296','ridge','journal.prepareRidgeTravel'],
    ['CS-GARAM-SC0306','leftFirst','journal.locateLeftRock'],
    ['CS-GARAM-SC0306','leftLast','journal.locateLeftRock'],
    ['CS-GARAM-SC0306','rightFirst','journal.locateRightRock'],
    ['CS-GARAM-SC0306','rightLast','journal.locateRightRock'],
    ['CS-GARAM-SC0311','move','journal.checkCartRoute'],
    ['CS-GARAM-SC0328','open','journal.escortToRock'],
    ['CS-GARAM-SC0332','move','journal.walkWithRaon'],
    ['CS-GARAM-SC0335','cut','journal.cutFlashingLine'],
    ['CS-GARAM-SC0340','move','journal.regroupAfterRaon'],
    ['CS-GARAM-SC0345','arrive','journal.receiveMissingShipmentReport'],
    ['CS-GARAM-SC0346','road','journal.loadingSiteArrival'],
    ['CS-GARAM-SC0351','up','journal.upperGalleryLook'],
    ['CS-GARAM-SC0352','go','journal.cuttingExitLook'],
    ['CS-GARAM-SC0357','road','journal.prepareLookoutRoute'],
    ['CS-GARAM-SC0358','rear','journal.prepareRearHandover'],
    ['CS-GARAM-SC0361','road','journal.prepareOuterLookout'],
    ['CS-GARAM-SC0367','go','journal.checkLookoutRetreat'],
    ['CS-GARAM-SC0367','return','journal.reviewLookoutReport'],
    ['CS-GARAM-SC0373','return','journal.prepareMapHandover'],
    ['CS-GARAM-SC0375','guild','journal.confirmExpeditionParty'],
    ['CS-GARAM-SC0375','go','journal.surveyExpeditionValley'],
    ['CS-GARAM-SC0377','go','journal.meetPassageOfficer'],
    ['CS-GARAM-SC0378','road','journal.prepareRockAscent'],
    ['CS-GARAM-SC0395','go','journal.departForFork'],
    ['CS-GARAM-SC0396','high','journal.confirmHighRoadArrival'],
    ['CS-GARAM-SC0401','center','journal.confirmCenterArrival'],
    ['CS-GARAM-SC0410','home','journal.readReturnToIseulon'],
    ['CS-GARAM-SC0394','move','journal.confirmPartyRally'],
    ['CS-GARAM-SC0379','down','journal.partyDescendsAlone'],
    ['CS-GARAM-SC0381','quietFirst','journal.checkCallBoundary'],
    ['CS-GARAM-SC0381','hearLast','journal.callBackForHelp'],
    ['CS-GARAM-SC0381','hearFirst','journal.callBackForHelp'],
    ['CS-GARAM-SC0381','quietLast','journal.checkCallBoundary'],
    ['CS-GARAM-SC0383','go','journal.checkClothSightline'],
    ['CS-GARAM-SC0385','go','journal.guardEssentialPassage'],
    ['CS-GARAM-SC0389','visit','journal.confirmLowerRoadReception'],
    ['CS-GARAM-SC0393','secondCarry','journal.sendEvacuationTeamNext'],
    ['CS-GARAM-SC0393','secondEnter','journal.sendEntryTeamNext'],
    ['CS-GARAM-SC0402','move','journal.confirmSideStep'],
    ['CS-GARAM-SC0403','side','journal.checkSideFoothold'],
    ['CS-GARAM-SC0404','side','journal.checkSwarmFlank'],
    ['CS-GARAM-SC0406','return','journal.enterRecordDesk'],
    ['CS-GARAM-SC0405','walk','journal.meetHandoverTeam'],
    ['CS-GARAM-SC0348','road','journal.speakToShelteredWorkers'],
    ['CS-GARAM-SC0331','reach','journal.approachVoiceDevice'],
    ['CS-GARAM-SC0331','cut','journal.disconnectVoiceDevice'],
    ['CS-GARAM-SC0330','silentFirst','journal.listenForSilence'],
    ['CS-GARAM-SC0330','silentLast','journal.listenForSilence'],
    ['CS-GARAM-SC0330','voiceFirst','journal.listenForWords'],
    ['CS-GARAM-SC0330','voiceLast','journal.listenForWords'],
    ['CS-GARAM-SC0327','go','journal.keepPartyInSight'],
    ['CS-GARAM-SC0323','visitDesk','journal.confirmLastArrival'],
    ['CS-GARAM-SC0312','receive','journal.receiveWitnessTimes'],
    ['CS-GARAM-SC0308','road','journal.crossLastRoot'],
    ['CS-GARAM-SC0307','side','journal.checkBeastSlope'],
    ['CS-GARAM-SC0307','stop','journal.agreeReturnPoint'],
    ['CS-GARAM-SC0305','high','journal.forestLookout'],
  ]) {
    const arrived=screen(1,step,scene,step);
    assert.equal(arrived.primaryStoryAction.label,key);
    assert.equal(arrived.primaryStoryAction.id,step);
    assert.equal(screen(2,step,scene,step).primaryStoryAction.label,'journal.storyShowArrival');
    assert.doesNotMatch(JSON.stringify(arrived.children),/관측 지점까지 이동한다/);
  }
  assert.match(JSON.stringify(screen(1,'ridge','CS-GARAM-SC0296','ridge').children),/journal.ridgeTravelHint/);
  assert.doesNotMatch(JSON.stringify(screen(2,'ridge','CS-GARAM-SC0296','ridge').children),/journal.ridgeTravelHint/);
  assert.equal(screen(1,'far','CS-GARAM-SC0180','far').primaryStoryAction.label,label);
  assert.equal(screen(1,'meetLow','CS-GARAM-SC0179','meetLow').primaryStoryAction.label,label);
  assert.equal(screen(1,'road','CS-GARAM-SC0071','road').primaryStoryAction.label,label);
  assert.equal(screen(1,'clear','CS-GARAM-SC0209','clear').primaryStoryAction.label,label);
  assert.match(JSON.stringify(screen(1,'road','CS-GARAM-SC0209','road').children),/journal.sharedRouteCheckpoint/);
  assert.doesNotMatch(JSON.stringify(screen(2,'road','CS-GARAM-SC0209','road').children),/journal.sharedRouteCheckpoint/);
  assert.match(JSON.stringify(screen(2,'return','CS-GARAM-SC0406','return').children),/journal.findRecordDesk/);
  assert.doesNotMatch(JSON.stringify(screen(2,'return','CS-GARAM-SC0406','return').children),/관측 지점까지 이동한다/);
  const oldRoute = (column,step) => screen(column,step,'CS-GARAM-SC0204',step);
  assert.match(JSON.stringify(oldRoute(1,'road').children),/journal.oldRouteObservation/);
  for (const step of ['goReed','goWheel']) {
    const meeting = screen(1,step,'CS-GARAM-SC0204',step,'담당과 만난다');
    assert.equal(meeting.primaryStoryAction.id,step);
    assert.equal(meeting.primaryStoryAction.label,'담당과 만난다');
    assert.doesNotMatch(JSON.stringify(meeting.children),/관측 지점까지 이동한다/);
    assert.match(JSON.stringify(oldRoute(2,step).children),/관측 지점까지 이동한다/);
  }
  for (const step of ['terms', 'clear']) {
    assert.equal(screen(1,step,'CS-GARAM-SC0200',step).primaryStoryAction.label,label);
  }
  for (const step of ['reedNote', 'wheelNote', 'scope']) {
    assert.equal(screen(1,step,'CS-GARAM-SC0194',step).primaryStoryAction.label,label);
  }
  const walked=screen(1,'walk');
  assert.equal(walked.primaryStoryAction.label,'journal.confirmRouteArrival');
  assert.equal(walked.primaryStoryAction.id,'walk');
  assert.match(JSON.stringify(walked.children),/관측 지점까지 이동한다/);
  assert.equal(screen(2,'walk').primaryStoryAction.label,'journal.storyShowArrival');
  const arrived=screen(1,'route');
  assert.equal(arrived.primaryStoryAction.label,'journal.confirmRouteArrival');
  assert.equal(arrived.primaryStoryAction.id,'route');
  assert.match(JSON.stringify(arrived.children),/관측 지점까지 이동한다/);
  assert.match(JSON.stringify(arrived.children),/garamReachedEntry/);
  assert.equal(screen(2,'route').primaryStoryAction.label,'journal.storyShowArrival');
  const report = screen(1,'report');
  assert.equal(report.primaryStoryAction.label,label);
  assert.match(JSON.stringify(report.children),/garamReachedEntry/);
  assert.match(JSON.stringify(screen(2,'report').children),/garamLocalDestination/);
  region.position.mapId='broken-quarry';
  const travel=screen(1,'enter','CS-GARAM-SC0284','enter');
  assert.equal(travel.primaryStoryAction.label,'journal.storyShowArrival');
  assert.match(JSON.stringify(travel.children),/garamTravelMap/);
});

test('호송 시작은 출발지에서 이동 명령을 유지하고 이미 귀환한 저장만 도착을 확인한다',()=>{
  const screen=(mapId,column,row)=>{
    const position={column,row};
    const panel=StoryProloguePanel({currentFieldMap:{id:mapId},actionsAreDisabled:false,
      currentPlayerData:{mode:'FIELD',position,storyScriptVersion:2,storyPrologue:{
        sceneId:'CS-GARAM-SC0251',stepId:'return',requestId:'escort',status:'WAIT_EVENT',
        op:'interact',action:'return',label:'호송대와 이동',objective:'호송 목표',
        region:{position:{mapId,...position}}}}});
    const node=findStoryNode(panel,n=>n.props?.step?.requestId==='escort');
    return findStoryNode(node.type(node.props),n=>n.type===StoryScreenPlayer).props;
  };
  const departure=screen('crystal-cut',15,16);
  assert.equal(departure.primaryStoryAction.id,'return');
  assert.equal(departure.primaryStoryAction.label,'호송대와 이동');
  assert.match(JSON.stringify(departure.children),/escortDeparture/);
  const arrival=screen('windknot',18,10);
  assert.equal(arrival.primaryStoryAction.label,'journal.confirmRouteArrival');
  assert.match(JSON.stringify(arrival.children),/garamReachedEntry/);
});

test('장면 지명과 필드가 다르면 실제 목적지 뒤에 장면 안내를 구분한다',()=>{
 const region={position:{mapId:'ridge',column:18,row:16},mapNameTranslations:{ko:'능선'},label:'이동 · 마을 · 면담 자리'};
 const panel=StoryProloguePanel({currentFieldMap:{id:'ridge',columns:32,rows:32,blocked:[]},
   currentPlayerData:{mode:'FIELD',position:{column:16,row:14},storyScriptVersion:2,
     storyPrologue:{sceneId:'sample',stepId:'entry',requestId:'guide',status:'WAIT_EVENT',op:'say',region,action:'CONFIRM'}},
   actionsAreDisabled:false,advanceStoryScene:async()=>{},openQuestJournal:()=>{}});
 const node=findStoryNode(panel,n=>n.props?.step?.requestId==='guide');
 const player=findStoryNode(node.type(node.props),n=>n.type===StoryScreenPlayer);
 const body=JSON.stringify(player.props.children);
 assert.match(body,/garamLocalDestination.*능선.*storySceneGuide.*면담 자리/);
 assert.equal(body.split(region.label).length,2);
 assert.equal(player.props.primaryStoryAction.label,'journal.storyShowArrival');
});

for (const [sceneId, guide] of [
 ['CS-GARAM-SC0407','journal.findHandoverPoint'],
 ['CS-GARAM-SC0409','journal.findReturnMeeting'],
]) test(`${sceneId} 이동 안내는 지문 속 지명을 반복하지 않는다`,()=>{
 const region={position:{mapId:'ridge',column:18,row:16},mapNameTranslations:{ko:'능선'},label:'이동 · 마을 · 면담 자리'};
 const panel=StoryProloguePanel({currentFieldMap:{id:'ridge',columns:32,rows:32,blocked:[]},
   currentPlayerData:{mode:'FIELD',position:{column:16,row:14},storyScriptVersion:2,
     storyPrologue:{sceneId,stepId:'s01',requestId:'guide',status:'WAIT_EVENT',op:'say',region,action:'CONFIRM'}},
   actionsAreDisabled:false,advanceStoryScene:async()=>{},openQuestJournal:()=>{}});
 const node=findStoryNode(panel,n=>n.props?.step?.requestId==='guide');
 const player=findStoryNode(node.type(node.props),n=>n.type===StoryScreenPlayer);
 const body=JSON.stringify(player.props.children);
 assert.match(body,/garamLocalDestination.*능선.*storySceneGuide/);
 assert.ok(body.includes(guide));
 assert.equal(body.split(region.label).length,1);
 assert.equal(player.props.primaryStoryAction.label,'journal.storyShowArrival');
});

test('복수 진입 좌표는 이동 전 추천 칸, 도착 후 실제 칸, 다른 맵에서는 영역으로 안내한다',()=>{
 const region={position:{mapId:'quarry',column:20,row:16},cells:[{column:20,row:16},{column:20,row:17}]};
 const screen=(id,row)=>{
   const panel=StoryProloguePanel({currentFieldMap:{id,columns:32,rows:32,blocked:[]},
     currentPlayerData:{mode:'FIELD',position:{column:20,row},storyScriptVersion:2,
       storyPrologue:{sceneId:'sample',stepId:'entry',requestId:'multi',status:'WAIT_EVENT',op:'arrive',region,action:'CONFIRM'}},
     actionsAreDisabled:false,advanceStoryScene:async()=>{},openQuestJournal:()=>{}});
   const node=findStoryNode(panel,n=>n.props?.step?.requestId==='multi');
   const player=findStoryNode(node.type(node.props),n=>n.type===StoryScreenPlayer);
   assert.equal(player.props.primaryStoryAction.autoFocus,true);
   if (id!=='quarry' || row!==17) {
     assert.equal(player.props.primaryStoryAction.label,'journal.storyShowArrival');
     for(const blocked of [{resting:true},{needsRecovery:true},{disabled:true},{preparationControls:"HP"}]){
       const blockedPlayer=findStoryNode(node.type({...node.props,...blocked}),n=>n.type===StoryScreenPlayer);
       assert.equal(blockedPlayer.props.primaryStoryAction.autoFocus,false);
     }
   }
   return [node.props.entryCell,JSON.stringify(player.props.children)];
 };
 const [entry,travel]=screen('quarry',19);
 assert.deepEqual(entry,{column:20,row:17});
 assert.match(travel,/garamRouteEntry/);
 const [actual,arrival]=screen('quarry',17);
 assert.deepEqual(actual,entry);
 assert.match(arrival,/garamReachedEntry/);
 const [other,label]=screen('town',17);
 assert.equal(other,undefined);
 assert.match(label,/garamMultipleEntries/);
});

test('가람편 세 자리 장면 번호와 에필로그 완료 안내를 표시한다', () => {
  for (const [sceneId, number] of [['CS-GARAM-SC0009','09'], ['CS-GARAM-SC0100','100'], ['CS-GARAM-SC0413','413']]) {
    const panel = renderOpeningPanel({achievementSeasonId:'initial', storyProloguePending:true,
      storyPrologue:{sceneId, stepId:'end', status:'COMPLETED'}}, async () => {});
    const badge = findStoryNode(panel, node => node.props?.class === 'garam-number');
    assert.equal(badge.props.children.join('').trim(), '1-' + number);
    const step = findStoryNode(panel, node => node.props?.step?.sceneId === sceneId);
    const result = step.type(step.props);
    assert.equal(result.props.class, number === '413' ? 'story-ending-banner' : undefined);
    assert.equal(result.props.role, number === '413' ? 'status' : undefined);
    assert.equal(result.props.children,
      number === '413' ? 'journal.garamComplete' : 'journal.storyNextScenePending');
  }
});

test('대화와 지난 대사의 배역 번호만 숨기고 플레이어 이름은 보존한다', () => {
  const label = speaker => storySpeakerLabel(speaker, '가람12')?.props.children;
  assert.equal(label('주민1'), '주민');
  assert.equal(label('인계 담당105'), '인계 담당');
  assert.equal(label('주인공'), '가람12');
  assert.equal(label('미레'), '미레');
  assert.equal(label('제2대장'), '제2대장');
  assert.equal(label('지문'), undefined);
  assert.equal(label(undefined), undefined);
});

// 이미지 이벤트가 렌더 직후와 지연 효과 실행 뒤에 각각 도착하는 순서를 재현한다.
function openingPlaybackFixture(context) {
 const slots=[], pending=[];
 let cursor=0;
 playbackHooks.state=initial=>{
  const index=cursor++;
  const value=slots[index]??initial;
  return [value,next=>{slots[index]=typeof next==='function'?next(slots[index]??initial):next;}];
 };
 playbackHooks.effect=(effect,deps)=>{
  const index=cursor++;
  const previous=slots[index];
  if(!previous || deps.some((value,i)=>value!==previous[i])) pending.push(effect);
  slots[index]=deps;
 };
 context.after(()=>{delete playbackHooks.state;delete playbackHooks.effect;});
 const frames=['sunrise','dew'].map(id=>({id,op:'show',url:'/v1/game/story/illustrations/'+id,durationMs:1500}));
 function render(hash) {
  cursor=0;
  return useStoryPresentation({hash,frames},true);
 }
 function flush() {
  for(const effect of pending.splice(0)) effect();
 }
 render('legacy');
 flush();
 return {render,flush};
}

test('오프닝 대본 전환 직후 캐시에서 먼저 로드된 첫 삽화는 초기화 뒤에도 보인다',context=>{
 const {render,flush}=openingPlaybackFixture(context);
 const first=render('published');
 first.onLoad();
 flush();
 const ready=render('published');
 assert.equal(ready.frameReady,true);
 assert.equal(ready.failed,false);
 ready.selectFrame(1);
 const second=render('published');
 assert.equal(second.frameReady,false);
 flush();
 second.onLoad();
 assert.equal(render('published').frameReady,true);
});

test('첫 삽화 오류가 초기화보다 먼저 도착해도 재시도할 수 있고 이전 요청과 구분한다',context=>{
 const {render,flush}=openingPlaybackFixture(context);
 const first=render('published');
 first.onError();
 flush();
 const failed=render('published');
 assert.equal(failed.failed,true);
 failed.retry();
 const retry=render('published');
 assert.notEqual(retry.frameKey,first.frameKey);
 assert.equal(retry.failed,false);
 assert.equal(retry.frameReady,false);
 retry.onLoad();
 assert.equal(render('published').frameReady,true);
 assert.equal(render('revised').frameReady,false);
});

test('패배 뒤 전투 준비가 아닌 조사 단계에서도 회복을 시작하고 같은 요청으로 복귀한다',async()=>{
  const calls=[];
  const render=(health,extra={})=>StoryProloguePanel({
    currentPlayerData:{mode:'FIELD',maxHp:30,fp:8,position:{column:1,row:1},...health,
      storyPrologue:{status:'WAIT_INPUT',sceneId:'CS-GARAM-SC0018',op:'inspect',action:'INSPECT',
        requestId:'after-loss',stepId:'inspect',targets:[{id:'trail',label:'발자국'}],...extra}},
    currentFieldMap:{id:'meadow'},actionsAreDisabled:false,
    changeBattleRest:async path=>calls.push(path),advanceStoryScene:async action=>calls.push(action),
  });
  const screen=panel=>{
    const step=findStoryNode(panel,node=>node.props?.step?.requestId==='after-loss');
    return findStoryNode(step.type(step.props),node=>node.type===StoryScreenPlayer);
  };
  const down=render({hp:0,healthRecoveryPending:true,fieldRest:{active:false}});
  const control=findStoryNode(down,node=>node.props?.submitRestCommand);
  assert.ok(control);
  assert.equal(screen(down).props.actionsAreDisabled,true);
  await screen(down).props.onStoryAction('trail');
  assert.deepEqual(calls,[]);
  await control.type(control.props).props.onToggle();
  assert.deepEqual(calls,['/v1/game/rest/start']);
  const waiting=render({hp:5,healthRecoveryPending:true,fieldRest:{active:true}});
  assert.match(JSON.stringify(waiting),/journal.continueBattleRecovery\/15\/10/);
  assert.doesNotMatch(JSON.stringify(waiting),/journal.stopRestForStory/);
  const ready=render({hp:15,healthRecoveryPending:false,fieldRest:{active:true}});
  const stop=findStoryNode(ready,node=>node.type==='button'&&node.props.children==='field.restStop');
  assert.ok(stop);
  assert.equal(stop.props.autoFocus,true);
  stop.props.onClick();
  const resumed=screen(render({hp:15,healthRecoveryPending:false,fieldRest:{active:false}}));
  assert.equal(resumed.props.actionsAreDisabled,false);
  resumed.props.onStoryAction('trail');
  assert.deepEqual(calls,['/v1/game/rest/start','/v1/game/rest/stop','trail']);
  const fractional=screen(render({hp:0,healthDepleted:false,fieldRest:{active:false}}));
  assert.equal(fractional.props.actionsAreDisabled,false);
  const negative=render({hp:0,fp:-1,healthRecoveryPending:true,fieldRest:{active:false}},{op:'say'});
  assert.match(JSON.stringify(negative),/field.offlineRecoveryGoal/);
  const tired=findStoryNode(negative,node=>node.props?.submitRestCommand);
  assert.equal(tired.type(tired.props).props.disabled,true);
});


test('회복 중에는 스토리를 닫고 필드로 나갈 수 있고 회복 후에는 기존 장면 잠금을 따른다',()=>{
  const me={mode:'FIELD',hp:2,storyPrologue:{status:'WAIT_INPUT',op:'inspect',sceneId:'scene'}};
  assert.equal(lockStoryDrawer(me),true);
  assert.equal(lockStoryDrawer({...me,healthRecoveryPending:true,fp:-1}),false);
  assert.equal(lockStoryDrawer({...me,hp:0}),false);
  assert.equal(lockStoryDrawer({...me,hp:0,healthDepleted:false}),true);
  assert.equal(lockStoryDrawer({...me,storyPrologue:{status:'WAIT_BATTLE'}}),false);
  assert.equal(lockStoryDrawer({...me,storyPrologue:{status:'COMPLETED'}}),false);
});

test('가람 도착 전 보상은 활성 목표에만 표시한다',()=>{
 const step={sceneId:'CS-GARAM-SC0018',stepId:'step-01',status:'WAIT_EVENT',op:'arrive',action:'CONFIRM'};
 const preview=renderOpeningPanel({storyPrologue:{...step,arrivalReward:{moneyP:1,alreadyClaimed:false}}});
 const reward=node=>node.props?.children==='journal.storyArrivalReward';
 assert.ok(findStoryNode(preview,reward));
 assert.equal(findStoryNode(renderOpeningPanel({storyPrologue:step}),reward),null);
});

test('가람 지급 대기를 한 번만 재시도하고 수령 후 버튼을 숨긴다',async()=>{
 const calls=[];
 const sceneId='CS-GARAM-SC0018';
 const reward={sceneId,moneyP:1,objectiveLabel:'인계터'};
 const step={sceneId,stepId:'step-02',status:'WAIT_INPUT',op:'say',action:'CONTINUE'};
 const retry=node=>node.type==='button' && node.props.children==='journal.storyRewardsRetry';
 const waiting=renderOpeningPanel({
  storyPendingRewards:[{storyId:'CS-GARAM',sceneId,beatIndex:0,moneyP:1}],
  storyPrologue:{...step,lastArrivalReward:{...reward,status:'PENDING'}}
 },async action=>calls.push(action));
 assert.ok(findStoryNode(waiting,node=>node.props?.children==='journal.storyArrivalRewardPending'));
 // 접힌 상세를 펼쳐도 같은 재확인 버튼이 본문에 한 번 더 나오지 않는다.
 let retryCount=0;
 findStoryNode(waiting,node=>{
  if(retry(node))retryCount++;
  return false;
 });
 assert.equal(retryCount,1);
 const button=findStoryNode(waiting,retry);
 assert.ok(!button.props.disabled);
 button.props.onClick();
 button.props.onClick();
 await Promise.resolve();
 assert.deepEqual(calls,['RETRY_STORY_REWARDS']);
 const paid=renderOpeningPanel({storyPrologue:{...step,lastArrivalReward:{...reward,status:'PAID'}}});
 assert.equal(findStoryNode(paid,retry),null);
 assert.ok(findStoryNode(paid,node=>node.props?.children==='journal.storyArrivalRewardReceived'));
});

test('오프닝은 첫 로딩을 안내하고 교체 컷이 준비되기까지 직전 삽화를 유지한다',()=>{
 const previous={current:''};
 const render=(source,ready=false)=>OpeningImage({previous,source,ready,description:source,onLoad(){},onError(){}});
 const first=render('morning');
 assert.ok(findStoryNode(first,node=>node.props.role==='status'));
 findStoryNode(first,node=>node.type==='img').props.onLoad();
 const pending=render('market');
 assert.equal(findStoryNode(pending,node=>node.type==='img'&&!node.props.hidden).props.src,'morning');
 findStoryNode(pending,node=>node.props.src==='market').props.onLoad();
 const loaded=render('market',true);
 assert.equal(findStoryNode(loaded,node=>node.type==='img'&&!node.props.hidden).props.src,'market');
 assert.equal(findStoryNode(loaded,node=>node.props.src==='morning'),null);
});

test('첫 진입 번호는 삽화 경로로 찾고 일치하지 않는 컷에는 표시하지 않는다',()=>{
 const presentation={frames:[{url:'/morning'},{url:'/market'}]};
 assert.deepEqual(openingCounter(presentation,'/morning?sha256=abc'),{number:1,total:2});
 assert.deepEqual(openingCounter(presentation,'/market'),{number:2,total:2});
 assert.equal(openingCounter(presentation,'/unknown'),undefined);
});

test('이동 전 휴식 옵션은 출발지에서만 작동하고 휴식 중 이동을 잠근다', async()=>{
  const calls=[];
  function render({active=false, enabled=true, column=1, hp=18, serverNow=100, recoveryPerMinute}={}) {
    const panel=StoryProloguePanel({serverNow,
      currentPlayerData:{id:'player',mode:'FIELD',hp,maxHp:20,fieldRest:{active,nextRecoveryAt:120,recoveryPerMinute},position:{column,row:1},
        storyPrologue:{sceneId:'sample',stepId:'travel',requestId:'r',op:'arrive',status:'WAIT_EVENT',
          restBeforeTravel:enabled,action:'ARRIVE',region:{position:{mapId:'field',column:2,row:1}}}},
      currentFieldMap:{id:'field'},actionsAreDisabled:false,
      changeBattleRest:async path=>calls.push(path), resumeFieldMovement:()=>calls.push('travel'),
      openBattleGrowth:()=>calls.push('growth'),advanceStoryScene:async action=>calls.push(action),
    });
    const step=findStoryNode(panel,node=>node.props?.step?.requestId==='r');
    const screen=findStoryNode(step.type(step.props),node=>node.type===StoryScreenPlayer);
    const actions=screen.type(screen.props).props.children[0];
    const rest=findStoryNode(actions,node=>node.props?.submitRestCommand);
    const travel=findStoryNode(actions,node=>node.props?.children==='journal.storyShowArrival');
    assert.equal(findStoryNode(actions,node=>node.props?.children==='journal.storyGrow'),null);
    return {rest,travel,actions,panel};
  }
  assert.equal(render({enabled:false}).rest,null);
  const resume = changes => render({enabled:false,active:true,...changes}).panel;
  assert.match(JSON.stringify(resume({})),/journal.storyRestCountdown/);
  assert.match(JSON.stringify(resume({recoveryPerMinute:13})),/field.restCompactProgress/);
  assert.doesNotMatch(JSON.stringify(resume({hp:20,recoveryPerMinute:13})),/field.restCompactProgress/);
  assert.match(JSON.stringify(resume({serverNow:120})),/field.restSync/);
  const full = JSON.stringify(resume({hp:20}));
  assert.match(full,/field.restFull/);
  assert.doesNotMatch(full,/journal.storyRestCountdown/);
  assert.equal(render({column:2}).rest,null);
  const start=render();
  await start.rest.type(start.rest.props).props.onToggle();
  assert.match(JSON.stringify(render({active:true}).actions),/journal.travelRestCountdown/);
  assert.match(JSON.stringify(render({active:true,serverNow:120}).actions),/journal.travelRestPending/);
  const recovered=render({active:true,hp:20});
  assert.match(JSON.stringify(recovered.actions),/journal.travelRestComplete/);
  assert.equal(recovered.travel.props.disabled,true);
  const stop=recovered.rest.type(recovered.rest.props);
  assert.equal(stop.props.disabled,false);
  await stop.props.onToggle();
  const ready=render({hp:20});
  assert.equal(!!ready.travel.props.disabled,false);
  ready.travel.props.onClick();
  assert.deepEqual(calls,['/v1/game/rest/start','/v1/game/rest/stop','travel']);
});

test('보상 재확인이 불가능할 때 초점을 유지하고 요청을 막는다',()=>{
 const calls=[];
 const panel=renderOpeningPanel({mode:'BATTLE',storyPendingRewards:[{moneyP:1}]},action=>calls.push(action));
 const retry=findStoryNode(panel,node=>node.props?.children==='journal.storyRewardsRetry');
 assert.equal(retry.props['aria-disabled'],true);
 assert.ok(!retry.props.disabled);
 retry.props.onClick();
 assert.deepEqual(calls,[]);
});

test('보류 보상 재확인은 응답 후에만 완료를 표시하며 오류 때 대기 안내로 돌아간다',async()=>{
 const state={storyPendingRewards:[{storyId:'CS-GARAM',sceneId:'CS-GARAM-SC0018',beatIndex:0,moneyP:1}]};
 let notice='journal.storyRewardsPending';
 playbackHooks.state=initial=>initial==='journal.storyRewardsPending'?[notice,next=>{notice=next;}]:[initial,()=>{}];
 try {
  for(const failed of [false,true]){
   const panel=renderOpeningPanel(state,async()=>{if(failed)throw new Error('offline');});
   findStoryNode(panel,node=>node.props?.children==='journal.storyRewardsRetry').props.onClick();
   assert.equal(notice,'journal.storyRewardsChecking');
   await new Promise(resolve=>setImmediate(resolve));
   assert.equal(notice,failed?'journal.storyRewardsPending':'journal.storyRewardsChecked');
   assert.ok(findStoryNode(renderOpeningPanel(state),node=>node.props?.children===notice));
  }
 } finally {delete playbackHooks.state;}
});

test('보상 확인 중에도 실제 한영 번역에 건수와 금액을 함께 전달할 수 있다',()=>{
 for(const locale of ['ko','en']){
  const messages=parse(readFileSync(`src/i18n/locales/${locale}/journal.yaml`,'utf8'));
  for(const key of ['storyRewardsPending','storyRewardsChecking','storyRewardsChecked']){
   const text=formatMessage(messages[key],{count:2,amount:7});
   assert.doesNotMatch(text,/계속할 수|continue the story/i);
   assert.match(text,/2/);
   assert.match(text,/7P/);
  }
 }
});

test('전투 휴식 중 회복 시간과 완료 문구는 삽화 위 준비 조작부에서 바뀐다',()=>{
 for(const [hp,role,label,column,recoveryPerMinute] of [
  [69,'timer','journal.battleRestGain',1,3],
  [68,'timer','journal.travelRestGain',5,3],
  [69,'timer','journal.battleRestCountdown',1],
  [70,'status','journal.battleRestComplete',1],
  [69,'timer','journal.travelRestCountdown',5],
  [70,'status','journal.travelRestComplete',5],
 ]){
  const panel=StoryProloguePanel({serverNow:100,currentFieldMap:{id:'meadow'},actionsAreDisabled:false,
   currentPlayerData:{mode:'FIELD',hp,maxHp:70,fieldRest:{active:true,nextRecoveryAt:115,recoveryPerMinute},position:{column:1,row:1},
    storyPrologue:{status:'WAIT_BATTLE',op:'battle',sceneId:'scene',requestId:'rest',action:'BATTLE',region:{position:{mapId:'meadow',column,row:1}}}},
   changeBattleRest:async()=>{},advanceStoryScene:async()=>{},openQuestJournal:()=>{}});
  const step=findStoryNode(panel,node=>node.props?.step?.requestId==='rest');
  assert.ok(findStoryNode(step.props.preparationControls,node=>node.props?.role===role&&node.props.children===label));
 }
});

test('증언 확인 명령 실패 시 조작부 앞에서 오류를 한 번 알리고 자동 진행을 중지한다',()=>{
 const error='플레이어 상태가 바뀌었습니다.';
 playbackHooks.state=initial=>[initial===''?error:initial,()=>{}];
 try {
  const panel=renderOpeningPanel({storyPrologue:{sceneId:'scene',requestId:'compare',status:'WAIT_INPUT',op:'say',action:'CONTINUE'}});
  const order=[];
  findStoryNode(panel,node=>{
   if(node.props?.role==='alert')order.push(node.props.children);
   if(node.props?.step?.requestId==='compare'){
    order.push(node.props.step.requestId);
    assert.equal(node.props.failed,true);
    const player=findStoryNode(node.type(node.props),child=>child.type===StoryScreenPlayer);
    assert.equal(player.props.allowAutomaticPlayback,false);
   }
   return false;
  });
  assert.deepEqual(order,[error,'compare']);
 } finally {delete playbackHooks.state;}
});

test('휴식 종료와 조사 뒤 문서로 빠진 초점만 목적지 또는 다음 버튼으로 돌린다', context=>{
  context.after(()=>{delete playbackHooks.ref;delete playbackHooks.effect;});
  for(const dialogue of [false,true]) for(const moved of [false,true]){
    const refs=[];
    const body={};
    let focused=0;
    for(const ready of [false,true]){
      let index=0;
      const effects=[];
      playbackHooks.ref=value=>refs[index++]??={current:value};
      playbackHooks.effect=effect=>effects.push(effect);
      const view=StoryScreenPlayer({currentStoryScreen:{sceneId:'sample',beatIndex:1,line:dialogue?'조사 결과':undefined},actionsAreDisabled:!ready,
        primaryStoryAction:dialogue?undefined:{id:'route',label:'목적지 확인',autoFocus:ready},onStoryAction(){}});
      const button=findStoryNode(view,node=>node.type==='button'&&node.props.children===(dialogue?'journal.nextLine':'목적지 확인'));
      button.ref.current={ownerDocument:{body,activeElement:moved?{}:body},focus(){focused++;}};
      effects.forEach(effect=>effect());
    }
    assert.equal(focused,moved?0:1);
  }
});

test('장면 번호와 제목, 단서 내용으로 검색하고 일치하는 장면만 펼친다',()=>{
  const scenes=[{sceneId:'CS-GARAM-SC0033',title:'새 요청',records:[{id:'one',title:'증언',text:'구조 요청 접수'}]},
    {sceneId:'CS-GARAM-SC0034',title:'다음',records:[{id:'two',title:'이동',text:'출발'}]}];
  let updated, focused = false;
  const input = {current:{focus(){focused=true;}}};
  const render=query=>renderStoryRecords(scenes,'기록','안내',{
    query,label:'검색',input,resetLabel:'전체 기록 보기',update(value){updated=value;},resultCount:String,
  });
  const reset = findStoryNode(render('1-96'),node=>node.type==='button');
  assert.equal(reset.props.children,'전체 기록 보기');
  reset.props.onClick();
  assert.equal(updated,'');
  assert.equal(focused,true);
  for(const term of ['1-33','새 요청','증언',' 구조 요청 ']){
    const result=render(term);
    assert.equal(findStoryNode(result,node=>node.type==='details').props.open,true);
    assert.equal(findStoryNode(result,node=>node.type==='dd').props.children,'구조 요청 접수');
    assert.equal(findStoryNode(result,node=>node.props?.role==='status').props.children,'1');
  }
  assert.equal(findStoryNode(render('없음'),node=>node.props?.role==='status').props.children,'0');
  assert.equal(findStoryNode(render(''),node=>node.type==='details').props.open,false);
});

test('선택 직전에 넘긴 대사만 보여주고 중복 요청과 장면 변경을 구분한다', context=>{
  const refs=[];
  context.after(()=>{delete playbackHooks.ref;});
  function render(op,sceneId='CS-GARAM-SC0085',readLines){
    let index=0;
    playbackHooks.ref=value=>refs[index++]??={current:value};
    const panel=renderOpeningPanel({id:'hero',achievementSeasonId:'initial',
      storyPrologue:{sceneId,stepId:'step',requestId:'req',op,readLines,status:'WAIT_INPUT',actor:'주민',text:'남겠습니다.',action:'CONTINUE'}});
    delete playbackHooks.ref;
    return panel;
  }
  const history=panel=>findStoryNode(panel,node=>node.props?.class==='story-dialogue-history');
  const panel=render('say');
  const step=findStoryNode(panel,node=>node.props?.step?.requestId==='req');
  const player=findStoryNode(step.type(step.props),node=>node.type===StoryScreenPlayer);
  const next=findStoryNode(StoryScreenPlayer(player.props),node=>node.props?.children==='journal.nextLine');
  assert.equal(history(panel),null);
  next.props.onClick();
  next.props.onClick();
  assert.equal(JSON.stringify(history(render('choice'))).match(/남겠습니다/g)?.length,1);
  const server=JSON.stringify(history(render('choice','CS-GARAM-SC0085',[['나린','서버 기록']])));
  assert.match(server,/서버 기록/);
  assert.doesNotMatch(server,/남겠습니다/);
  assert.equal(history(render('choice','CS-GARAM-SC0086')),null);
});


test('읽은 대화가 넘칠 때만 처음과 최신 대화로 이동할 수 있다',()=>{
  const panel=renderOpeningPanel({storyPrologue:{sceneId:'sample',stepId:'step',requestId:'req',
    op:'choice',status:'WAIT_INPUT',readLines:[['주민','기록']]}});
  const history=findStoryNode(panel,node=>node.props?.class==='story-dialogue-history');
  const jumps=findStoryNode(history,node=>node.props?.class==='dialogue-jumps');
  const log=findStoryNode(history,node=>node.type==='div');
  const first=findStoryNode(jumps,node=>node.props?.children==='journal.dialogueFirst');
  const latest=findStoryNode(jumps,node=>node.props?.children==='journal.dialogueLatest');
  first.ref.current={};
  latest.ref.current={};
  let focused=false;
  const box=log.ref.current={clientHeight:100,scrollHeight:100,scrollTop:0,focus(){focused=true;}};
  jumps.ref.current={hidden:true};
  const open=()=>history.props.onToggle({currentTarget:{open:true}});
  open();
  assert.equal(jumps.ref.current.hidden,true);
  box.scrollHeight=500;
  open();
  assert.equal(jumps.ref.current.hidden,false);
  assert.equal(box.scrollTop,500);
  assert.equal(latest.ref.current.disabled,true);
  first.props.onClick();
  assert.equal(focused,true);
  assert.equal(box.scrollTop,0);
  assert.equal(first.ref.current.disabled,true);
  assert.equal(latest.ref.current.disabled,false);
  box.scrollTop=150;
  log.props.onScroll();
  assert.equal(first.ref.current.disabled,false);
  assert.equal(latest.ref.current.disabled,false);
  box.scrollTop=399.6;
  log.props.onScroll();
  assert.equal(latest.ref.current.disabled,true);
  first.props.onClick();
  latest.props.onClick();
  assert.equal(box.scrollTop,500);
});

test('필드 이동 후 같은 캐릭터의 같은 장면에서만 읽은 대화를 복원한다',()=>{
  const sessionDialogue={current:null};
  function open(id, sceneId) {
    return StoryProloguePanel({sessionDialogue,currentPlayerData:{id,mode:'FIELD',position:{column:1,row:1},
      storyScriptVersion:2,achievementSeasonId:'initial',storyPrologue:{sceneId,stepId:'step',requestId:'req',
      op:'choice',status:'WAIT_CHOICE'}},currentFieldMap:{id:'meadow'},actionsAreDisabled:false});
  }
  const panel=open('hero','scene');
  findStoryNode(panel,node=>node.props?.step?.requestId==='req').props.onReadLine(0,'나린','길을 살펴요.');
  const recorded=(id,scene)=>findStoryNode(open(id,scene),node=>node.props?.class==='story-dialogue-history');
  assert.ok(recorded('hero','scene'));
  assert.equal(recorded('other','scene'),null);
  assert.equal(recorded('hero','scene'),null);
});

test('새녘 제자리 재도전은 준비로 안내하고 회복 후 FP가 0 이하일 때만 차감 안내를 보인다',()=>{
  for(const sceneId of ['11.09','41.06']){
    const storyPrologue={sceneId,characterStory:'saenyeok',stage:'battle',status:'WAIT_INPUT',
      requestId:'retry',traceTravel:false,traceLines:[],options:[{id:'battle'}]};
    const lastResult={result:'LOSE',storySceneId:sceneId,battleId:'failed'};
    const me={mode:'FIELD',achievementSeasonId:'saenyeok',hp:5,maxHp:10,fp:0,storyPrologue,lastResult};
    for(const fp of [-1,0,1,undefined]){
      const player={...me,fp};
      const warnFp=fp===0 || fp===-1;
      assert.deepEqual(storyRetryGuide(player),{label:'journal.storyPrepareRetry',warnFp});
      const panel=renderOpeningPanel(player);
      assert.equal(!!findStoryNode(panel,node=>node.props?.children==='journal.storyRetryFp'),warnFp);
      assert.equal(findStoryNode(panel,node=>node.props?.step===storyPrologue).props.disabled,false);
    }
    assert.equal(storyRetryGuide({...me,fieldRest:{active:true}}).label,'journal.storyPrepareRetryAfterRest');
    for(const change of [{hp:0},{healthRecoveryPending:true}]){
      const panel=renderOpeningPanel({...me,...change});
      assert.equal(findStoryNode(panel,node=>node.props?.children==='journal.storyRetryFp'),null);
      assert.equal(findStoryNode(panel,node=>node.props?.step===storyPrologue).props.disabled,true);
    }
    for(const change of [
      {lastResult:{...lastResult,result:'WIN'}},{lastResult:{...lastResult,result:'SURRENDER'}},
      {storyPrologue:{...storyPrologue,traceTravel:true}},{storyPrologue:{...storyPrologue,region:{position:{}}}},
      {storyPrologue:{...storyPrologue,options:[{id:'CONTINUE'}]}},
      {achievementSeasonId:'initial'},{achievementSeasonId:'trace'},{achievementSeasonId:'feinn'},
    ]){
      assert.deepEqual(storyRetryGuide({...me,...change}),{label:'journal.storyRetry',warnFp:false});
    }
    assert.equal(storyRetryGuide({...me,fieldRest:{active:true},
      storyPrologue:{...storyPrologue,traceTravel:true}}).label,'journal.storyRetryAfterRest');
  }
});

test('새녘 전투 준비와 패배 복귀에서만 장착한 파손 검을 한 번 안내한다',()=>{
  for(const sceneId of ['11.09','41.06']){
    const storyPrologue={sceneId,characterStory:'saenyeok',stage:'battle',status:'WAIT_INPUT',
      traceChapter:sceneId.slice(0,2),requestId:'ready',traceTravel:false,traceLines:[],options:[{id:'battle'}]};
    const me={mode:'FIELD',achievementSeasonId:'saenyeok',hp:5,maxHp:10,storyPrologue};
    const count=(player,broken=true)=>JSON.stringify(renderOpeningPanel(player,undefined,broken)).split('journal.saenyeokBrokenSword').length-1;
    assert.equal(count(me),1);
    assert.equal(count({...me,lastResult:{result:'LOSE',storySceneId:sceneId,battleId:'failed'}}),1);
    assert.equal(count(me,false),0);
    assert.equal(count({...me,regionReviewActive:true}),0);
    for(const change of [{traceTravel:true},{options:[{id:'read'}]},{characterStory:'trace'},{characterStory:'feinn'}])
      assert.equal(count({...me,storyPrologue:{...storyPrologue,...change}}),0);
  }
});

test('새녘은 같은 요청의 검수 분기마다 별도로 읽고 복귀하면 본편 중간 위치를 유지한다',()=>{
  const storyReadingBookmark={current:null};
  const reviewReadingBookmarks=new Map();
  const currentStoryStep={sceneId:'63.06',stepId:'scene',requestId:'shared',status:'WAIT_INPUT',
    characterStory:'saenyeok',traceChapter:63,op:'choice',options:[],
    traceLines:['첫 줄','둘째 줄','마지막 줄'].map(text=>({actor:'화자',text}))};
  function openCurrentReader(currentChoiceList,reviewIsActive=false,currentStepChanges={},currentMapId='meadow'){
    const currentStoryPanel=StoryProloguePanel({storyReadingBookmark,
      reviewReadingBookmarks:reviewIsActive?reviewReadingBookmarks:undefined,
      currentFieldMap:{id:currentMapId},currentPlayerData:{id:'hero',mode:'FIELD',position:{column:1,row:1},
        achievementSeasonId:'saenyeok',storyPrologue:{...currentStoryStep,...currentStepChanges,
          traceJourney:{choices:currentChoiceList}}},actionsAreDisabled:false,
      advanceStoryScene:async()=>assert.fail(),openQuestJournal:()=>{}});
    const currentReaderNode=findStoryNode(currentStoryPanel,node=>node.props?.readingKey);
    return currentReaderNode.type(currentReaderNode.props).props;
  }
  playbackHooks.state=initialValue=>[typeof initialValue==='function'?initialValue():initialValue,()=>{}];
  try {
    const mainStoryReader=openCurrentReader([]);
    mainStoryReader.onReadingPageChange(1);
    assert.equal(openCurrentReader(['A']).initialReadingPage,1);
    const firstReviewReader=openCurrentReader(['A'],true);
    assert.equal(firstReviewReader.initialReadingPage,0);
    firstReviewReader.onReadingPageChange(2);
    const secondReviewReader=openCurrentReader(['B'],true);
    assert.equal(secondReviewReader.initialReadingPage,0);
    secondReviewReader.onReadingPageChange(1);
    playbackHooks.storyLocale='en';
    assert.equal(openCurrentReader(['A'],true).initialReadingPage,2);
    assert.equal(openCurrentReader(['B'],true).initialReadingPage,1);
    assert.equal(openCurrentReader(['A'],false,{},'next').initialReadingPage,1);
    assert.equal(openCurrentReader(['A'],false,{requestId:'after-battle'}).initialReadingPage,0);
    assert.equal(openCurrentReader(['A']).initialReadingPage,1);
    const otherStoryStep={characterStory:'trace'};
    openCurrentReader([],false,otherStoryStep).onReadingPageChange(2);
    assert.equal(openCurrentReader(['B'],true,otherStoryStep).initialReadingPage,2);
  } finally {
    delete playbackHooks.state;
    delete playbackHooks.storyLocale;
  }
});

test('새녘 일반 전투에서만 첫 턴 FP 차감을 추가 안내하고 충전 후에는 파손 경고를 유지한다',()=>{
  for(const sceneId of ['11.09','41.06']){
    const storyPrologue={sceneId,characterStory:'saenyeok',stage:'battle',status:'WAIT_INPUT',
      requestId:'start',traceTravel:false,traceLines:[],options:[{id:'battle'}]};
    const currentPlayerData={mode:'FIELD',achievementSeasonId:'saenyeok',hp:10,maxHp:10,fp:0,storyPrologue};
    const hasFpWarning=panel=>!!findStoryNode(panel,node=>node.props?.children==='journal.storyRetryFp');
    for(const fp of [-1,0,1,undefined]){
      const currentStoryPanel=renderOpeningPanel({...currentPlayerData,fp},undefined,true);
      assert.equal(hasFpWarning(currentStoryPanel),fp===0 || fp===-1);
      assert.ok(findStoryNode(currentStoryPanel,node=>node.props?.children==='journal.saenyeokBrokenSword'));
      assert.equal(findStoryNode(currentStoryPanel,node=>node.props?.step===storyPrologue).props.disabled,false);
    }
    for(const change of [{fieldRest:{active:true}},{hp:0},{healthRecoveryPending:true},
      {regionReviewActive:true},{developerStoryReplayActive:true},{achievementSeasonId:'initial'},
      {achievementSeasonId:'trace'},{achievementSeasonId:'feinn'}]){
      assert.equal(hasFpWarning(renderOpeningPanel({...currentPlayerData,...change})),false);
    }
    for(const change of [{traceReview:true},{traceTravel:true},{options:[{id:'read'}]},{characterStory:'trace'}]){
      assert.equal(hasFpWarning(renderOpeningPanel({...currentPlayerData,storyPrologue:{...storyPrologue,...change}})),false);
    }
    const lastResult={result:'LOSE',storySceneId:sceneId,battleId:'lost'};
    assert.ok(hasFpWarning(renderOpeningPanel({...currentPlayerData,lastResult,fieldRest:{active:true}})));
    assert.equal(hasFpWarning(StoryProloguePanel({currentPlayerData,reviewReadingBookmarks:new Map(),
      currentFieldMap:{id:'meadow'},actionsAreDisabled:false,advanceStoryScene:async()=>{},openQuestJournal:()=>{}})),false);
  }
});

test('새녘 전투 준비에서 감소한 HP를 한영 공통으로 표시하고 FP와 파손 경고를 유지한다', () => {
  const storyPrologue = {
    sceneId: '27.04', characterStory: 'saenyeok', stage: 'battle', status: 'WAIT_INPUT',
    requestId: 'start', traceTravel: false, traceLines: [], options: [{id: 'battle'}],
  };
  const player = {achievementSeasonId: 'saenyeok', hp: 2, maxHp: 10, fp: -1, storyPrologue};
  const healthLine = panel => findStoryNode(panel, node =>
    node.type === 'strong' && node.props.children?.[0] === 'HP ');
  try {
    for (const locale of ['ko', 'en']) {
      playbackHooks.storyLocale = locale;
      for (const hp of [1, 5, 6, 9]) {
        const panel = renderOpeningPanel({...player, hp}, undefined, true);
        assert.equal(healthLine(panel).props.children.join(''), `HP ${hp} / 10`);
        assert.ok(findStoryNode(panel, node => node.props?.children === 'journal.storyRetryFp'));
        assert.ok(findStoryNode(panel, node => node.props?.children === 'journal.saenyeokBrokenSword'));
      }
      const resting = renderOpeningPanel({...player, fieldRest: {active: true}});
      let hpCount = 0;
      findStoryNode(resting, node => {
        if (node.type === 'strong' && node.props.children?.[0] === 'HP ') hpCount++;
        return false;
      });
      assert.equal(hpCount, 1, '휴식 패널의 기존 HP만 표시한다');
      for (const change of [
        {hp: 10}, {hp: 0}, {healthRecoveryPending: true}, {hp: undefined}, {maxHp: undefined},
        {regionReviewActive: true}, {developerStoryReplayActive: true}, {achievementSeasonId: 'trace'},
        {storyPrologue: {...storyPrologue, traceTravel: true}},
      ]) {
        assert.equal(healthLine(renderOpeningPanel({...player, ...change})), null, JSON.stringify(change));
      }
    }
  } finally {
    delete playbackHooks.storyLocale;
  }
});

test('편 ID가 없는 트레이스 대본도 장면 전환 후 자동 2배속을 유지한다',()=>{
  const sessionPlayback={current:undefined};
  function render(sceneId,characterStory){
    const step={sceneId,characterStory,requestId:sceneId,status:'WAIT_INPUT',op:'say',
      traceLines:[{actor:'화자',text:'첫 줄'}],traceJourney:{choices:[],total:12,completed:6}};
    const panel=StoryProloguePanel({sessionPlayback,currentFieldMap:{id:'meadow'},
      currentPlayerData:{id:'hero',mode:'FIELD',position:{column:1,row:1},storyPrologue:step},
      actionsAreDisabled:false});
    return findStoryNode(panel,node=>node.props?.step===step && 'readingKey' in node.props).props.playback;
  }
  const first=render('01.07');
  assert.ok(first);
  first.cycleSpeed();
  first.cycleSpeed();
  first.setAutomatic(true);
  const next=render('01.08');
  assert.equal(next.automatic,true);
  assert.equal(next.speed,2);
  assert.equal(render('01.09','trace'),next);
  assert.equal(render('01.09','saenyeok').automatic,false);
});
function withTraceReader(check) {
  const main={current:null}, review=new Map();
  playbackHooks.state=init=>[typeof init==='function'?init():init,()=>{}];
  function open(step){
    const panel=StoryProloguePanel({
      currentPlayerData:{id:'hero',mode:'FIELD',achievementSeasonId:'trace',position:{column:15,row:15},storyPrologue:step},
      currentFieldMap:{id:'meadow'},storyReadingBookmark:main,
      reviewReadingBookmarks:step.traceReview?review:undefined,
      advanceStoryScene:async()=>assert.fail(),openQuestJournal:()=>{},actionsAreDisabled:false});
    const node=findStoryNode(panel,x=>x.props?.readingKey);
    return node.type(node.props).props;
  }
  try {check(open);} finally {delete playbackHooks.state;}
}

test('트레이스 검수 분기와 본편의 책갈피를 분리한다',()=>{
  const step={sceneId:'scene',requestId:'shared',status:'WAIT_INPUT',traceChapter:'sample',
    traceLines:[{text:'첫 줄'},{text:'조건'},{text:'마지막'}],action:'CONTINUE'};
  const first={...step,traceReview:true,traceJourney:{choices:['A']}};
  const second={...first,traceJourney:{choices:['B']}};
  withTraceReader(open=>{
    open(step).onReadingPageChange(1);
    assert.equal(open(first).initialReadingPage,0);
    open(first).onReadingPageChange(2);
    assert.equal(open(second).initialReadingPage,0);
    open(second).onReadingPageChange(1);
    assert.equal(open(first).initialReadingPage,2);
    assert.equal(open(step).initialReadingPage,1);
  });
});
