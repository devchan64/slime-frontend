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
