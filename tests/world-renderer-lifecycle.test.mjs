import {build} from 'esbuild';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

// App의 실제 월드 effect를 실행하고 모듈 로딩과 Phaser만 제어한다.
const failureSource=await readFile('src/game/rendererFailure.ts','utf8');
const failureModule=ts.transpileModule(failureSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
const {rendererFailureNotice,InvalidMapViewportError}=await import('data:text/javascript;base64,'+Buffer.from(failureModule.outputText).toString('base64'));

const rendererLifecycleSource = await readFile('src/ui/worldRendererLifecycle.ts', 'utf8');
const rendererLifecycleModule = ts.transpileModule(rendererLifecycleSource, {
  compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext},
});
const {mountWorldRenderer} = await import('data:text/javascript;base64,' +
  Buffer.from(rendererLifecycleModule.outputText).toString('base64'));

const currentAppSource = ts.createSourceFile('App.tsx',await readFile('src/ui/App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const currentWorldEffects = [];
function collectWorldEffects(currentSyntaxNode) {
 if(ts.isCallExpression(currentSyntaxNode)&&currentSyntaxNode.expression.getText(currentAppSource)==='useEffect'
  &&currentSyntaxNode.arguments[1]?.getText(currentAppSource)==='[inWorld]')currentWorldEffects.push(currentSyntaxNode.arguments[0]);
 ts.forEachChild(currentSyntaxNode,collectWorldEffects);
}
collectWorldEffects(currentAppSource);
assert.equal(currentWorldEffects.length,1);
const currentEffectJavaScript = ts.transpileModule(`const executeWorldEffect = ${currentWorldEffects[0].getText(currentAppSource)};`,{
 compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext},
 transformers:{before:[currentTransformContext=>currentRootNode=>{
  function replaceRendererImport(currentSyntaxNode){
   if(ts.isCallExpression(currentSyntaxNode)&&currentSyntaxNode.expression.kind===ts.SyntaxKind.ImportKeyword)
    return ts.factory.createCallExpression(ts.factory.createIdentifier('loadRendererModule'),undefined,[]);
   return ts.visitEachChild(currentSyntaxNode,replaceRendererImport,currentTransformContext);
  }
  return ts.visitNode(currentRootNode,replaceRendererImport);
 }]},
}).outputText;

function createRendererHarness(){
 const currentRecordedEvents=[];
 const currentRendererCallbacks={};
 let resolveRendererModule,rejectRendererModule;
 const currentModulePromise=new Promise((resolveCurrentModule,rejectCurrentModule)=>{resolveRendererModule=resolveCurrentModule;rejectRendererModule=rejectCurrentModule;});
 const recordCurrentEvent=currentEventName=>(...currentEventValues)=>currentRecordedEvents.push([currentEventName,...currentEventValues]);
 const currentEffectContext={rendererFailureNotice, mountWorldRenderer, WORLD_DRAWER_ID: {story: "story"}, currentOutcomeScene:{current:null},
  invalidateEncounterSelection:recordCurrentEvent('invalidateEncounterSelection'),
  guidedWalk:{current:null},discardWalk:recordCurrentEvent('discardWalk'),stopWalkingDisplay:recordCurrentEvent('stopWalkingDisplay'),
  applyWorldSceneSnapshot:recordCurrentEvent('snapshot'), getLocale:()=> 'ko',inWorld:true,storyVolume:{current:0},currentBattleOverlayMode:{current:'MOVE'},container:{current:{}},renderer:{current:null},stopWalking:{current:false},
  battlePlaybackBlocked:{current:false},currentBattleAttackId:{current:null},
  menuFacilityFocus:{current:null},pendingFieldFocus:{current:null},battleReport:null,battleReportSceneSnapshot:{current:null},stateRef:{current:null},
  loadRendererModule:()=>currentModulePromise,client:{disconnect:recordCurrentEvent('disconnect')},reportFrontendError:recordCurrentEvent('reportFrontendError'),console:{error:recordCurrentEvent('error')}};
 for(const currentSetterName of ['setMovingLog','setRenderFailed','setRenderError','setRenderedLocation','setConnected','setStatus','setSelected','setTrackedMonsterId','setPickedFieldPositions','setChosenFieldTarget','setBattleSelectionIntent','setPlayingStoryMusic','setStoryPictures','setStoryCaption','setFieldPlayback'])currentEffectContext[currentSetterName]=recordCurrentEvent(currentSetterName);
 const cleanupCurrentEffect=vm.runInNewContext(currentEffectJavaScript+'\nexecuteWorldEffect();',currentEffectContext);
 const currentRendererModule={createGame(currentParentElement,currentSelectCallback,currentReadyCallback,currentFailureCallback){
  currentRecordedEvents.push(['create']);
  Object.assign(currentRendererCallbacks,{select:currentSelectCallback,ready:currentReadyCallback,failure:currentFailureCallback});
  return {scene:{setBattleMode:recordCurrentEvent('setBattleMode'),selectCell:recordCurrentEvent('selectCell')},game:{canvas:{addEventListener(currentEventName,currentEventCallback){currentRendererCallbacks[currentEventName]=currentEventCallback;},removeEventListener:recordCurrentEvent('remove')},destroy:recordCurrentEvent('destroy')}};
 }};
 return {currentEffectContext,currentRecordedEvents,currentRendererCallbacks,cleanupCurrentEffect,resolveRendererModule:(module=currentRendererModule)=>resolveRendererModule(module),rejectRendererModule:(error=new Error('초기화 실패'))=>rejectRendererModule(error)};
}
const flushRendererCallbacks=()=>new Promise(currentResolveCallback=>setImmediate(currentResolveCallback));

for(const currentOutcomeName of ['resolveRendererModule','rejectRendererModule'])test(`화면 종료 뒤 ${currentOutcomeName}는 현재 연결과 화면을 변경하지 않는다`,async()=>{
 const currentRendererHarness=createRendererHarness();
 currentRendererHarness.cleanupCurrentEffect();
 const currentOriginalEvents=[...currentRendererHarness.currentRecordedEvents];
 currentRendererHarness[currentOutcomeName]();await flushRendererCallbacks();
 assert.deepEqual(currentRendererHarness.currentRecordedEvents,currentOriginalEvents);
});

test('살아 있는 장면 콜백은 적용하고 종료 뒤 준비·선택·실패·컨텍스트 손실은 무시한다',async()=>{
 const currentRendererHarness=createRendererHarness();
 currentRendererHarness.resolveRendererModule();await flushRendererCallbacks();
 const currentCallbacks=currentRendererHarness.currentRendererCallbacks;
 const currentMovementCallback=currentRendererHarness.currentEffectContext.renderer.current.scene.onMovingRows;
 currentMovementCallback('active-battle',[5]);
 const currentMovementEvents=currentRendererHarness.currentRecordedEvents.filter(event=>event[0]==='setMovingLog');
 assert.equal(currentMovementEvents.length,2);
 assert.equal(currentMovementEvents[0][1],undefined);
 assert.equal(currentMovementEvents[1][1].battleId,'active-battle');
 assert.deepEqual(currentMovementEvents[1][1].rows,[5]);
 currentCallbacks.ready('field-one');currentCallbacks.select({column:1,row:2});currentCallbacks.failure('render-failure');
 assert.equal(currentRendererHarness.currentRecordedEvents.filter(event=>event[0]==='invalidateEncounterSelection').length,1);
 assert.equal(currentRendererHarness.currentRecordedEvents.filter(event=>event[0]==='stopWalkingDisplay').length,1);
 assert.ok(currentRendererHarness.currentRecordedEvents.some(currentEvent=>currentEvent[0]==='setRenderedLocation'&&currentEvent[1]==='field-one'));
 assert.ok(currentRendererHarness.currentRecordedEvents.some(currentEvent=>currentEvent[0]==='setSelected'));
 assert.ok(currentRendererHarness.currentRecordedEvents.some(currentEvent=>currentEvent[0]==='setRenderError'&&currentEvent[1]==='render-failure'));
 currentRendererHarness.cleanupCurrentEffect();
 const currentOriginalEvents=[...currentRendererHarness.currentRecordedEvents];
 currentMovementCallback('active-battle',[]);
 currentCallbacks.ready('old-field');currentCallbacks.select({column:3,row:4});currentCallbacks.failure('late-failure');
 currentCallbacks.webglcontextlost({preventDefault(){throw new Error('종료된 화면의 이벤트');}});
 assert.deepEqual(currentRendererHarness.currentRecordedEvents,currentOriginalEvents);
});

test('필드가 열리기 전에 선택한 목적지는 해당 위치의 준비 완료 때 한 번 표시한다',async()=>{
 const harness=createRendererHarness();
 harness.resolveRendererModule();await flushRendererCallbacks();
 const target={column:20,row:16};
 harness.currentEffectContext.pendingFieldFocus.current=target;
 harness.currentEffectContext.stateRef.current={location:{id:'landing'}};
 for(const location of ['old-field','landing','landing'])harness.currentRendererCallbacks.ready(location);
 assert.deepEqual(harness.currentRecordedEvents.filter(event=>event[0]==='selectCell'),[['selectCell',target,true]]);
 harness.cleanupCurrentEffect();
});

test('현재 화면의 초기화 실패는 연결을 끊고 오류를 표시한다',async()=>{
 const currentRendererHarness=createRendererHarness();
 currentRendererHarness.rejectRendererModule();await flushRendererCallbacks();
 assert.equal(currentRendererHarness.currentRecordedEvents.filter(currentEvent=>currentEvent[0]==='disconnect').length,1);
 assert.ok(currentRendererHarness.currentRecordedEvents.some(currentEvent=>currentEvent[0]==='setRenderError'&&currentEvent[1].key==='app.rendererModuleLoadFailed'));
 currentRendererHarness.cleanupCurrentEffect();
});

test('맵 전체가 화면 밖이면 그리기를 생략하고 복귀·파괴를 처리한다',async()=>{
 const viewportModuleBundle = await build({
   entryPoints: ['src/game/mapViewportRendering.ts'], bundle: true, write: false, format: 'esm',
 });
 const currentViewportSource = viewportModuleBundle.outputFiles[0].contents;
 const {observeMapViewportRendering}=await import('data:text/javascript;base64,'+Buffer.from(currentViewportSource).toString('base64'));
 const originalViewportObserver=globalThis.IntersectionObserver;
 let receiveViewportEntries;let observedMapElement;let viewportObserverDisconnected=false;
 globalThis.IntersectionObserver=class{constructor(currentObserverCallback,currentObserverOptions){assert.equal(currentObserverOptions.threshold,0);receiveViewportEntries=currentObserverCallback;}observe(currentElementValue){observedMapElement=currentElementValue;}disconnect(){viewportObserverDisconnected=true;}};
 const currentMapStage={dataset:{},inert:false};
 const currentMapElement={dataset:{},closest:()=>currentMapStage};
 const currentFrameEvents=[];
 const currentGameInstance={input:{enabled:true},canvas:new EventTarget(),step(currentFrameTime){currentFrameEvents.push(['render',currentFrameTime]);},headlessStep(currentFrameTime){currentFrameEvents.push(['update',currentFrameTime]);}};
 const originalGameStep=currentGameInstance.step;
 try{
  const releaseViewportObservation=observeMapViewportRendering(currentMapElement,currentGameInstance);
  assert.equal(observedMapElement,currentMapElement);
  const currentLoopCallback=currentGameInstance.step.bind(currentGameInstance);
  receiveViewportEntries([{target:currentMapElement,isIntersecting:true,intersectionRatio:0.99,intersectionRect:{width:100,height:79}}]);currentLoopCallback(1,16);
  receiveViewportEntries([{target:currentMapElement,isIntersecting:false,intersectionRatio:0,intersectionRect:{width:0,height:0}}]);currentLoopCallback(2,16);
  assert.equal(currentMapElement.dataset.viewportRendering,'suspended');assert.equal(currentMapStage.inert,true);assert.equal(currentGameInstance.input.enabled,false);
  receiveViewportEntries([{target:currentMapElement,isIntersecting:true,intersectionRatio:1,intersectionRect:{width:100,height:80}}]);currentLoopCallback(3,16);
  assert.equal(currentMapStage.inert,false);assert.equal(currentGameInstance.input.enabled,true);
  assert.deepEqual(currentFrameEvents,[['render',1],['update',2],['render',3]]);
  // 부분 캡처나 스크롤로 한 콜백에 이탈과 복귀가 함께 도착할 수 있다.
  const visibleEntry={target:currentMapElement,isIntersecting:true};
  const hiddenEntry={target:currentMapElement,isIntersecting:false};
  receiveViewportEntries([hiddenEntry,visibleEntry]);currentLoopCallback(4,16);
  assert.deepEqual(currentFrameEvents.at(-1),['render',4]);
  assert.equal(currentMapStage.inert,false);
  receiveViewportEntries([visibleEntry,hiddenEntry]);currentLoopCallback(5,16);
  assert.deepEqual(currentFrameEvents.at(-1),['update',5]);
  assert.equal(currentMapStage.inert,true);
  releaseViewportObservation();assert.ok(viewportObserverDisconnected);assert.equal(currentGameInstance.step,originalGameStep);assert.equal(currentMapElement.dataset.viewportRendering,undefined);
 }finally{if(originalViewportObserver===undefined)delete globalThis.IntersectionObserver;else globalThis.IntersectionObserver=originalViewportObserver;}
});

for(const [reason,loaded,expected] of [
 [new SyntaxError("The requested module 'field-renderer.mjs' does not provide an export named 'drawBattleGridTile'"),false,'app.rendererVersionMismatch'],
 [new TypeError('Failed to fetch dynamically imported module'),false,'app.rendererModuleLoadFailed'],
 [new InvalidMapViewportError(),true,'app.rendererViewportInvalid'],
 [new Error('WebGL unsupported'),true,'app.webglUnsupported'],
 [new Error('Cannot create WebGL context, aborting.'),true,'app.webglUnsupported'],
 [new Error('WebGL shader configuration failed'),true,'app.rendererInitFailed'],
]){
 test('렌더러 초기화 실패 안내와 연결 정리 · '+(reason.message||expected),async()=>{
  const harness=createRendererHarness();
  if(loaded)harness.resolveRendererModule({createGame(){throw reason;}});
  else harness.rejectRendererModule(reason);
  await flushRendererCallbacks();
  const events=harness.currentRecordedEvents;
  for(const setter of ['setStatus','setRenderError']){
   assert.equal(events.filter(([name])=>name===setter).at(-1)[1].key,expected);
  }
  assert.equal(events.filter(([name])=>name==='disconnect').length,1);
  assert.ok(events.some(([name,stage,error])=>name==='reportFrontendError'&&stage==='renderer-init'&&error===reason));
  harness.cleanupCurrentEffect();
 });
}

test('생성 뒤 장면 설정이 실패하면 이탈 전에 자원을 해제하고 늦은 콜백을 무시한다', async () => {
  const failedRendererHarness = createRendererHarness();
  let rendererDestroyCount = 0;
  let notifyRendererReady;
  failedRendererHarness.resolveRendererModule({
    createGame(currentParentElement, currentSelectCallback, currentReadyCallback) {
      notifyRendererReady = currentReadyCallback;
      return {
        scene: {setBattleMode() { throw new Error('장면 설정 실패'); }},
        game: {destroy() { rendererDestroyCount++; }},
      };
    },
  });
  await flushRendererCallbacks();
  assert.equal(rendererDestroyCount, 1);
  assert.equal(failedRendererHarness.currentEffectContext.renderer.current, null);
  const eventsBeforeCleanup = [...failedRendererHarness.currentRecordedEvents];
  notifyRendererReady('old-map');
  failedRendererHarness.cleanupCurrentEffect();
  assert.deepEqual(failedRendererHarness.currentRecordedEvents, eventsBeforeCleanup);
  assert.equal(rendererDestroyCount, 1);
});

test('모듈 로드 중 전투 결과가 도착하면 필드 대신 마지막 전투 장면을 적용한다', async () => {
  const currentRendererHarness = createRendererHarness();
  currentRendererHarness.currentEffectContext.stateRef.current = {location: {id: 'field'}};
  const finalBattleScene = {location: {id: 'battle'}};
  currentRendererHarness.currentEffectContext.currentOutcomeScene.current = finalBattleScene;
  currentRendererHarness.resolveRendererModule();
  await flushRendererCallbacks();
  assert.deepEqual(currentRendererHarness.currentRecordedEvents.filter(([event]) => event === 'snapshot'),
    [['snapshot', finalBattleScene, 'ko']]);
  currentRendererHarness.cleanupCurrentEffect();
});

test('월드 재접속과 뒤늦은 로그아웃은 입력을 유지하고 확정 종료와 재로그인은 이전 입력을 지운다', async () => {
  const appComponentSource = currentAppSource.statements.find(currentStatement =>
    ts.isFunctionDeclaration(currentStatement) && currentStatement.name?.text === 'App');
  const sessionHandlerSource = appComponentSource.body.statements.filter(currentStatement =>
    ts.isFunctionDeclaration(currentStatement) && [
      'invalidateEncounterSelection', 'clearFieldCandidates', 'clearPlayerInputs', 'clearSessionView', 'finishPlayerLogout',
      'recoverPlayerSession', 'navigatePlayerPage',
    ].includes(currentStatement.name?.text)).map(currentStatement => currentStatement.getText(currentAppSource)).join('\n');
  const sessionHandlerCode = ts.transpileModule(sessionHandlerSource, {
    compilerOptions: {target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React},
  }).outputText;
  const sessionStateChanges = new Map();
  const logoutPendingChanges = [];
  const currentSessionContext = {
    setPlayerLogoutPending(value) { logoutPendingChanges.push(value); },
    cityPairActive: {current:true},
    traceReviewBookmarks: {current: new Map()},
    encounterSelectionRevision: {current: 0},
    recentHitNames: {current: 'prior'},
    renderer:{current:null},
    discardWalk(){sessionStateChanges.set('discardWalk',true)},stopWalkingDisplay(){sessionStateChanges.set('discardWalk',true)},
    client: {logout: async () => false, connect() {}, disconnect() {}},
    usesDevelopmentAccounts: true, usesLocalCognito: false, requiresSessionLogin: false,
    run: currentSessionTask => currentSessionTask(),
    PLAYER_PAGE_HASH: {players: '#/players'}, PLAYER_SELECTION_PAGE: 'select',
    history: {pushState() {}},
  };
  for (const currentRefName of ['walkingTarget', 'interruptedTarget', 'pendingFieldFocus', 'pendingStoryReturn', 'sessionPlayback', 'sessionDialogue', 'storyReadingBookmark', 'automaticPatternDraft',
    'journalBagView', 'journalStoryRequest', 'escortStorage', 'stateRef', 'battleReportSceneSnapshot']) currentSessionContext[currentRefName] = {current: 'prior'};
  for (const currentSetterName of ['setReviewReadingBookmarks','setStoryRouteIds', 'setChat', 'setNickname', 'setPlayerPage', 'setSelectedBagEquipment', 'setSelectedWorldDestination', 'setFocusStoryExit',
    'setAcknowledgedDefeat', 'setPendingArrival', 'setStoryEntryGeneration', 'setVerifiedDeveloperSession', 'setDrawer',
    'setRoutePreview', 'setCurrentEncounterNotice', 'setJournalDestinationOpen', 'setSelected', 'setTrackedMonsterId', 'setPickedFieldPositions', 'setChosenFieldTarget',
    'setBattleReport', 'setBattleReportOpened', 'setSynchronizedOutcome', 'setWorldGeneration', 'setState', 'setConnected',
    'setRequiresSessionLogin', 'setChatReadyKey', 'setChatMessages', 'setPreparationError', 'setNeedsDevelopmentPlayer',
    'setPlayerRoute', 'setStatus', 'setShowLoginHelp', 'setCommunityOpen']) {
    currentSessionContext[currentSetterName] = currentSetterValue => sessionStateChanges.set(currentSetterName, currentSetterValue);
  }
  vm.runInNewContext(sessionHandlerCode, currentSessionContext);
  currentSessionContext.recoverPlayerSession();
  await currentSessionContext.finishPlayerLogout();
  assert.deepEqual(logoutPendingChanges.splice(0), [true, false]);
  currentSessionContext.client.logout = async () => { throw new Error('offline'); };
  await assert.rejects(currentSessionContext.finishPlayerLogout(), /offline/);
  assert.deepEqual(logoutPendingChanges.splice(0), [true, false]);
  assert.equal(sessionStateChanges.size, 0);
  assert.equal(currentSessionContext.encounterSelectionRevision.current, 0);
  assert.equal(currentSessionContext.recentHitNames.current, 'prior');
  currentSessionContext.client.logout = async () => true;
  for (const currentExitHandler of ['finishPlayerLogout', 'recoverPlayerSession']) {
    sessionStateChanges.clear();
    const previousSelectionRevision = currentSessionContext.encounterSelectionRevision.current;
    currentSessionContext.recentHitNames.current = 'prior';
    currentSessionContext.traceReviewBookmarks.current.set("route", 1);
    currentSessionContext.requiresSessionLogin = true;
    await currentSessionContext[currentExitHandler]();
    assert.deepEqual(logoutPendingChanges.splice(0), currentExitHandler === 'finishPlayerLogout' ? [true, false] : []);
    assert.equal(currentSessionContext.traceReviewBookmarks.current.size, 0);
    assert.equal(currentSessionContext.encounterSelectionRevision.current, previousSelectionRevision + 1);
    assert.ok(sessionStateChanges.has('setCurrentEncounterNotice'));
    assert.equal(sessionStateChanges.get('setCurrentEncounterNotice'), undefined);
    assert.deepEqual(Array.from(sessionStateChanges.get('setRoutePreview').route), []);
    assert.equal(sessionStateChanges.get('setRoutePreview').delivery, false);
    assert.equal(currentSessionContext.recentHitNames.current, null);
    assert.equal(sessionStateChanges.get('discardWalk'),true);
    assert.equal(sessionStateChanges.get('setShowLoginHelp'), false);
    assert.equal(sessionStateChanges.get('setCommunityOpen'), false);
    assert.equal(sessionStateChanges.get('setFocusStoryExit'), false);
    assert.equal(sessionStateChanges.get('setChat'), '');
    assert.equal(sessionStateChanges.get('setSelectedBagEquipment'), null);
    assert.equal(sessionStateChanges.get('setVerifiedDeveloperSession'), null);
    assert.equal(sessionStateChanges.get('setState'), null);
    assert.equal(currentSessionContext.pendingStoryReturn.current, null);
    assert.equal(sessionStateChanges.get('setStoryRouteIds').length, 0);
    assert.equal(currentSessionContext.sessionPlayback.current, undefined);
    assert.equal(currentSessionContext.sessionDialogue.current, null);
    assert.equal(currentSessionContext.journalBagView.current, undefined);
    assert.equal(currentSessionContext.journalStoryRequest.current, undefined);
  }
});

test('스토리 이동이 거절되면 대표 목적지에 오류를 남기고 재출발 시 지운다',async()=>{
  const app=currentAppSource.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='App');
  const walk=app.body.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='walk');
  const code=ts.transpileModule(walk.getText(currentAppSource),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
  const movementModuleBundle = await build({
    stdin: {
      contents: "export {isFieldStepFpError} from './src/ui/fieldStep'; export {LocalizedError} from './src/client/notice';",
      resolveDir: process.cwd(),
    },
    bundle:true, write:false, format:'esm',
  });
  const {isFieldStepFpError,LocalizedError}=await import('data:text/javascript;base64,'+
    Buffer.from(movementModuleBundle.outputFiles[0].contents).toString('base64'));
  class ApiError extends Error {}
  const rejected=new ApiError('이동 거절');
  const destination={column:2,row:3};
  const entry={column:2,row:4};
  let selection, notice, walking;
  const context={
    state:{me:{id:'hero'},generation:1,map:{id:'map',connections:[]}},
    selectedStoryDestination:destination,activeGaramStep:{requestId:'request',sceneId:'scene'},
    guidedWalk:{current:undefined},discardWalk(){},WALK_FP_SHORTAGE:"INSUFFICIENT_FP",
    renderer:{current:null},walkingTarget:{current:null},stopWalking:{current:false},
    travelConnection:{current:{}},client:{},ApiError,LocalizedError,isFieldStepFpError,
    clearFieldCandidates(){},setSelected(value){selection=value;},setStoryMoveFailure(value){notice=value;},
    setWalking(value){walking=value;},fieldTravel(){},createFieldMovementPause(){},
    async followFieldRoute(){throw rejected;},
  };
  vm.runInNewContext(code,context);
  await assert.rejects(context.walk(entry,[entry]),error=>error===rejected);
  assert.equal(selection,destination);
  assert.equal(notice,rejected);
  assert.equal(walking,null);
  // FP 부족은 회복 후 경로 패널에서 다시 판단하므로 이전 거절 문구를 남기지 않는다.
  const insufficientFieldPoints=new LocalizedError('app.movementFpError');
  context.followFieldRoute=async()=>{throw insufficientFieldPoints;};
  await assert.rejects(context.walk(entry,[entry]),error=>error===insufficientFieldPoints);
  assert.equal(notice,'');
  assert.equal(walking,null);
  context.followFieldRoute=async()=>({storyEntryGeneration:null,reachedRouteEnd:true});
  assert.equal(await context.walk(entry,[entry]),true);
  assert.equal(notice,'');
});

test('새 장면 준비 시 현재 지역의 유효한 안내만 다시 표시한다',async()=>{
 const h=createRendererHarness();
 h.resolveRendererModule();await flushRendererCallbacks();
 const exit={column:2,row:0},display={cells:[exit]};
 const view={location:{id:'field'}};
 h.currentEffectContext.stateRef.current=view;
 h.currentEffectContext.guidedWalk.current={exit,display,visibleRoute:(state,to)=>state===view&&to===exit?[exit]:undefined};
 h.currentRendererCallbacks.ready('old');
 h.currentRendererCallbacks.ready('field');
 h.currentEffectContext.stateRef.current={...view};
 h.currentRendererCallbacks.ready('field');
 assert.deepEqual(h.currentRecordedEvents.filter(e=>e[0]==='selectCell'),[['selectCell',exit,false,display]]);
 h.cleanupCurrentEffect();
});

test('도시 중첩 후보는 정지 후 다시 눌러야 하며 연결이 잠시 끊겨도 복원하지 않는다',async()=>{
  const currentTargetBundle = await build({entryPoints:['src/client/fieldTarget.ts'],platform:'node',bundle:true,format:'esm',write:false});
  const currentTargetLibrary = await import('data:text/javascript;base64,'+Buffer.from(currentTargetBundle.outputFiles[0].contents).toString('base64'));
  const currentAppText = currentAppSource.getFullText();
  function extractSelectionCode(startingSourceText,endingSourceText) {
    const currentStartIndex = currentAppText.indexOf(startingSourceText);
    const currentEndIndex = currentAppText.indexOf(endingSourceText,currentStartIndex);
    assert(currentStartIndex>=0 && currentEndIndex>currentStartIndex);
    return currentAppText.slice(currentStartIndex,currentEndIndex);
  }
  const currentSelectionSource = `
    let currentLayoutUpdate, currentPickedPositions, walking=null, connected=true;
    const {cityOverlapPair,readFieldPickTargets,fieldPickButtonLabel}=currentTargetLibrary;
    const stateRef={current:state},renderer={current:null},travelConnection={current:{online:true,revision:0}};
    const useRef=current=>({current}),useLayoutEffect=currentEffectCallback=>currentLayoutUpdate=currentEffectCallback;
    const ignoreSelectionUpdate=()=>{},invalidateEncounterSelection=ignoreSelectionUpdate,setSelected=ignoreSelectionUpdate;
    const setChosenFieldTarget=ignoreSelectionUpdate,setTrackedMonsterId=ignoreSelectionUpdate;
    const setPickedFieldPositions=currentPositionMap=>currentPickedPositions=currentPositionMap;
    const setRequiresSessionLogin=ignoreSelectionUpdate,discardWalk=ignoreSelectionUpdate;
    const setStatus=ignoreSelectionUpdate,setConnected=currentConnectionStatus=>connected=currentConnectionStatus;
    const client={},getLocale=()=>currentDisplayNames.locale,t=()=>currentDisplayNames.shop;
    const localizedMapName=()=>currentDisplayNames.road;
    ${extractSelectionCode('const cityPairActive','const pendingFieldFocus =')}
    ${extractSelectionCode('client.onStatus =','client.onChat =')}
    function ${extractSelectionCode('onSelect(selectedFieldPosition, pickedFieldTargets) {','},\n      onReady')}}
    return {
      setMovementState(currentWalkingState){walking=currentWalkingState;currentLayoutUpdate()},
      onSelect, onStatus:client.onStatus,
      readCurrentLabels(){
        const currentCityChoices=resolveCityPair(state,[...currentPickedPositions.keys()])??[];
        return currentCityChoices.map(currentPickTarget=>fieldPickButtonLabel(currentPickTarget,currentCityChoices));
      }
    }
  `;
  const currentDisplayNames={locale:'en',shop:'Shop',road:'Road'};
  const currentBuildingEntrance={column:3,row:2};
  const currentTownState={me:{id:1},map:{safeTown:true,buildings:[{id:'shop',entrance:currentBuildingEntrance}],
    connections:[{id:'east',target:'road',column:6,row:2}]}};
  const createSelectionHarness=Function('currentTargetLibrary','state','currentDisplayNames',
    ts.transpile(currentSelectionSource,{target:ts.ScriptTarget.ES2022}));
  const currentSelectionHarness=createSelectionHarness(currentTargetLibrary,currentTownState,currentDisplayNames);
  const selectOverlappingTargets=()=>currentSelectionHarness.onSelect(currentBuildingEntrance,['building:shop','connection:east']);
  currentSelectionHarness.setMovementState(null);
  selectOverlappingTargets();
  assert.deepEqual(currentSelectionHarness.readCurrentLabels(),['Shop · (3, 2)','Road · (6, 2)']);
  currentSelectionHarness.setMovementState({stopping:false});
  selectOverlappingTargets();
  currentSelectionHarness.setMovementState(null);
  assert.deepEqual(currentSelectionHarness.readCurrentLabels(),[]);
  selectOverlappingTargets();
  Object.assign(currentDisplayNames,{locale:'ko',shop:'상점',road:'길'});
  assert.deepEqual(currentSelectionHarness.readCurrentLabels(),['상점 · (3, 2)','길 · (6, 2)']);
  currentSelectionHarness.onStatus(false);
  currentSelectionHarness.onStatus(true);
  assert.deepEqual(currentSelectionHarness.readCurrentLabels(),[]);
  selectOverlappingTargets();
  assert.equal(currentSelectionHarness.readCurrentLabels().length,2);
});
