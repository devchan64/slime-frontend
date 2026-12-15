import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const currentModuleBuild=await build({entryPoints:['src/ui/StoryProloguePanel.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',define:{'import.meta.env':'{}'},plugins:[{name:'story-opening-dependencies',setup(currentBuildContext){
  currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportValue=>({path:currentImportValue.path,namespace:'story-opening-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'story-opening-test'},currentImportValue=>({loader:'js',contents:currentImportValue.path==='preact/hooks'?`
    export const useState=value=>[value,()=>{}];
    export const useRef=value=>({current:value});
    export const useEffect=()=>{};
  `:`export const useTranslation=()=>({t:key=>key,locale:'ko'});`}));
}}]});
const {StoryProloguePanel}=await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
function findStoryNode(currentTreeNode,currentPredicate){
 if(!currentTreeNode||typeof currentTreeNode!=='object')return null;
 if(currentPredicate(currentTreeNode))return currentTreeNode;
 for(const currentChildNode of [currentTreeNode.props?.children].flat(Infinity)){const currentMatch=findStoryNode(currentChildNode,currentPredicate);if(currentMatch)return currentMatch;}
 return null;
}
function renderOpeningPanel(currentStoryState,currentAdvanceScene=async()=>{}){
 return StoryProloguePanel({currentCharacterData:{mode:'FIELD',position:{column:1,row:1},storyScriptVersion:2,...currentStoryState},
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
 const panel=renderOpeningPanel({storyPrologue:{contentVersion:2,sceneId:'MS-SC0027',stage:'PLAY',
  fixedCompanion:'raon',optionalCompanions:[],objectiveAction:'RETURN_TO_OBJECTIVE',
  objectiveLabel:'장면 현장까지 경로 확인',destination:{mapId:'stonewarm',column:12,row:15},
  currentRequirement:{kind:'arrival',label:'보호 면담 현장에 도착한다'}}});
 assert.ok(findStoryNode(panel,node=>node.type==='p' && node.props.children==='journal.storyRequirementArrival'));
 assert.ok(findStoryNode(panel,node=>node.type==='p' && node.props.children==='보호 면담 현장에 도착한다'));
 assert.equal(findStoryNode(panel,node=>node.type==='p' && node.props.children==='journal.storyRequirementReturnAction'),null);
});

test('다시 열린 도착 목표는 기존 보상이 지급 대기 중임을 안내한다',()=>{
 const panel=renderOpeningPanel({storyPrologue:{contentVersion:2,sceneId:'MS-SC0018',stage:'PLAY',
  optionalCompanions:[],objectiveAction:'ARRIVE',destination:{mapId:'reed-crossing',column:20,row:16},
  arrivalReward:{moneyP:3,alreadyClaimed:false,status:'PENDING'}}});
 assert.ok(findStoryNode(panel,node=>node.type==='p' && node.props.children==='journal.storyArrivalRewardAlreadyPending'));
 assert.equal(findStoryNode(panel,node=>node.type==='p' && node.props.children==='journal.storyArrivalReward'),null);
});

test('확인한 현장 자료만 이전 장면 이후에도 열람할 수 있다',()=>{
 const currentPanel=renderOpeningPanel({storyProloguePending:false,storyPrologue:{contentVersion:2,sceneId:'MS-SC0022',stage:'PLAY',title:'남은 문',optionalCompanions:[],fixedCompanion:null,confirmedRecords:{'MS-SC0021':{'2':[['구출자 다미','발목 부상'],['찾는 동료 이든','미확인']]}}}});
 assert.ok(findStoryNode(currentPanel,currentNode=>currentNode.type==='summary' && currentNode.props.children==='journal.confirmedStoryRecords'));
 assert.ok(findStoryNode(currentPanel,currentNode=>currentNode.type==='dt' && currentNode.props.children==='구출자 다미'));
 assert.ok(findStoryNode(currentPanel,currentNode=>currentNode.type==='dd' && currentNode.props.children==='미확인'));
});

test('완료한 조사 내용은 이후 장면에서 읽고 이전 형식 기록과 중복하지 않는다',()=>{
 const progress={contentVersion:2,sceneId:'MS-SC0035',stage:'PLAY',optionalCompanions:[],fixedCompanion:null,
  inspectionFindings:{'MS-SC0034':{'1':{A:'종이 안쪽은 마르다',B:'최근 수레 자국'}}},
  sceneFindings:{'MS-SC0034':{A:'중복된 옛 기록'},'MS-SC0008':{C:'끈이 끊어졌다'}}};
 const panel=renderOpeningPanel({storyPrologue:progress});
 assert.ok(findStoryNode(panel,node=>node.type==='summary' && node.props.children==='journal.storyInspectionRecords'));
 for(const text of ['종이 안쪽은 마르다','최근 수레 자국','끈이 끊어졌다'])
  assert.ok(findStoryNode(panel,node=>node.type==='li' && node.props.children===text));
 assert.equal(findStoryNode(panel,node=>node.type==='li' && node.props.children==='중복된 옛 기록'),null);
});

test('후속 장면의 선행 기록이 누락되면 준비 중 안내 대신 확인할 항목을 표시한다',()=>{
 const currentBaseScene={contentVersion:2,sceneId:'MS-SC0035',stage:'COMPLETE',title:'드러난 포위',optionalCompanions:[],fixedCompanion:null};
 const currentBlockedPanel=renderOpeningPanel({storyPrologue:{...currentBaseScene,continuationMissing:['cargo','battle']}});
 assert.ok(findStoryNode(currentBlockedPanel,currentNode=>currentNode.type==='p' && currentNode.props.children==='journal.storyContinuationMissing'));
 for(const currentKey of ['journal.storyMissingCargo','journal.storyMissingBattle'])
  assert.ok(findStoryNode(currentBlockedPanel,currentNode=>currentNode.type==='li' && currentNode.props.children===currentKey));
 assert.equal(findStoryNode(currentBlockedPanel,currentNode=>currentNode.type==='p' && currentNode.props.children==='journal.storyNextScenePending'),null);
 const currentCompletePanel=renderOpeningPanel({storyPrologue:currentBaseScene});
 assert.ok(findStoryNode(currentCompletePanel,currentNode=>currentNode.type==='p' && currentNode.props.children==='journal.storyNextScenePending'));
});

test('행동 단계에서는 구체적인 행동명을 달성 조건으로 바로 보여 준다',()=>{
 const currentScenePanel=renderOpeningPanel({storyPrologue:{contentVersion:2,sceneId:'MS-SC0029',stage:'PLAY',
  fixedCompanion:'raon',optionalCompanions:[],currentRequirement:{kind:'interaction',label:'증언·가공 흔적과 연결한다'}}});
 assert.ok(findStoryNode(currentScenePanel,currentNode=>currentNode.type==='p' && currentNode.props.children==='증언·가공 흔적과 연결한다'));
 assert.equal(findStoryNode(currentScenePanel,currentNode=>currentNode.type==='p' && currentNode.props.children==='journal.storyRequirementInteraction'),null);
});
