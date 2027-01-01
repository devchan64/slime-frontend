import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const currentHookRuntime = {slots: [], cursor: 0, effects: [], listeners: new Map()};
globalThis.currentHookRuntime = currentHookRuntime;
const currentBuildResult = await build({entryPoints:['src/ui/MapBackgroundMusic.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'music-browser-contract',setup(currentBuildContext){
  currentBuildContext.onResolve({filter:/^(preact\/hooks|\.\.\/i18n|.*map-bgm.yaml)$/}, currentModuleRecord=>({path:currentModuleRecord.path,namespace:'music-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'music-test'}, currentModuleRecord=>({contents:currentModuleRecord.path==='preact/hooks'?`
    const runtime=globalThis.currentHookRuntime;
    export function useRef(value){const index=runtime.cursor++;return runtime.slots[index]??=( {current:value} );}
    export function useState(value){const index=runtime.cursor++;if(!(index in runtime.slots))runtime.slots[index]=typeof value==='function'?value():value;return [runtime.slots[index],value=>{runtime.slots[index]=value;}];}
    export function useEffect(callback,deps){const index=runtime.cursor++;const previous=runtime.slots[index];if(!previous||deps.some((value,offset)=>value!==previous[offset])){runtime.slots[index]=deps;runtime.effects.push(callback);}}
  `:currentModuleRecord.path==='../i18n'?'export const useTranslation=()=>({t:key=>key});':'export default {"meadow-battle":{instrumental:"/grass.mp3"},"depot-maze-battle":{instrumental:"/guard.mp3"},"reed-crossing-battle":{instrumental:"/ford.mp3"},"broken-quarry-battle":{instrumental:"/stone.mp3"},"depot-maze":{instrumental:"/depot.mp3"},"wind-hills":{instrumental:"/mr.mp3",vocal:"/vocal.mp3"},meadow:{instrumental:"/meadow.mp3"}};',loader:'js'}));
}}]});
const {fieldMusicKey, playbackMusicKey, useMapBackgroundMusic, MusicMuteButton} = await import('data:text/javascript;base64,'+Buffer.from(currentBuildResult.outputFiles[0].text).toString('base64'));
const meadowAt = (column, row) => ({map:{id:'meadow'}, me:{position:{column,row}}, battle:null});
const entrance = meadowAt(23,15);

test('맵·버전 변경, 음량, 무음 맵, 자동재생 제한 및 정리를 검증한다', async()=>{
  let currentAudioElement, currentSavedPreference;
  globalThis.localStorage={getItem:()=>null,setItem:(_currentStorageKey,currentStorageValue)=>{currentSavedPreference=currentStorageValue;}};
  globalThis.document={hidden:false,addEventListener:(currentEventName,currentEventHandler)=>currentHookRuntime.listeners.set(currentEventName,currentEventHandler),removeEventListener:currentEventName=>currentHookRuntime.listeners.delete(currentEventName)};
  globalThis.Audio=class {paused=true;volume=1;currentTime=0;error=null;src='';playCount=0;blockPlayback=true;
    constructor(){currentAudioElement=this;}
    play(){this.playCount++;if(this.blockPlayback)return Promise.reject(new DOMException('blocked','NotAllowedError'));this.paused=false;return Promise.resolve();}
    pause(){this.paused=true;}
    load(){this.currentTime=0;}
    removeAttribute(){this.src='';}
  };
  const currentCleanupCallbacks=[];
  const renderCurrentMusic=async(currentMapIdentifier)=>{currentHookRuntime.cursor=0;const currentController=useMapBackgroundMusic(currentMapIdentifier);for(const currentEffectCallback of currentHookRuntime.effects.splice(0)){const currentCleanupCallback=currentEffectCallback();if(currentCleanupCallback)currentCleanupCallbacks.push(currentCleanupCallback);}await new Promise(currentResolveCallback=>setImmediate(currentResolveCallback));return currentController;};
  await renderCurrentMusic('wind-hills');
  let currentMusicController=await renderCurrentMusic('wind-hills');
  assert.equal(currentAudioElement.volume,0.3);
  assert.equal(currentMusicController.currentPlaybackStatus,'blocked');
  currentAudioElement.blockPlayback=false;
  currentHookRuntime.listeners.get('pointerdown')();
  await new Promise(currentResolveCallback=>setImmediate(currentResolveCallback));
  assert.equal(currentAudioElement.paused,false);
  assert.equal(currentAudioElement.src,'/mr.mp3');
  currentAudioElement.currentTime=12;
  currentMusicController.updateMusicPreference({volume:25,variant:'instrumental'});
  currentMusicController=await renderCurrentMusic('wind-hills');
  assert.equal(currentAudioElement.volume,0.25);
  assert.equal(currentAudioElement.currentTime,12);
  const muteButton = MusicMuteButton({controller:currentMusicController, compact:true});
  assert.equal(muteButton.props['aria-pressed'],false);
  muteButton.props.onClick();
  currentMusicController=await renderCurrentMusic('wind-hills');
  assert.equal(currentAudioElement.paused,true);
  assert.equal(currentMusicController.currentMusicPreference.volume,25);
  currentHookRuntime.listeners.get('pointerdown')();
  assert.equal(currentAudioElement.paused,true);
  const settingsButton = MusicMuteButton({controller:currentMusicController});
  assert.equal(settingsButton.props.title,'music.unmute');
  assert.equal(MusicMuteButton({controller:currentMusicController, compact:true}).props['aria-pressed'],true);
  settingsButton.props.onClick();
  currentMusicController=await renderCurrentMusic('wind-hills');
  assert.equal(currentAudioElement.volume,0.25);
  assert.equal(currentAudioElement.paused,false);
  assert.equal(currentAudioElement.currentTime,12);
  currentMusicController.updateMusicPreference({volume:25,variant:'vocal'});
  currentMusicController=await renderCurrentMusic('wind-hills');
  assert.equal(currentAudioElement.src,'/vocal.mp3');
  await renderCurrentMusic('depot-maze');
  assert.equal(currentAudioElement.src,'/depot.mp3');
  currentAudioElement.currentTime=16;
  await renderCurrentMusic('depot-maze');
  assert.equal(currentAudioElement.currentTime,16);
  for (const scene of ['CS-GARAM-SC0009','CS-GARAM-SC0011']) {
    await renderCurrentMusic(fieldMusicKey({...entrance,battle:{storySceneId:scene}}));
    assert.equal(currentAudioElement.src,'/guard.mp3');
    assert.equal(currentAudioElement.volume,0.25);
    await renderCurrentMusic(fieldMusicKey(entrance,null,{sceneId:scene,stepId:'step-10'}));
    assert.equal(currentAudioElement.src,'/depot.mp3');
  }
  for (const [map,src] of [['meadow','/grass.mp3'],['reed-crossing','/ford.mp3'],['broken-quarry','/stone.mp3'],['wind-hills','/vocal.mp3']]) {
    await renderCurrentMusic(fieldMusicKey({map:{id:map},battle:{}},'story'));
    assert.equal(currentAudioElement.src,src);
  }
  await renderCurrentMusic('wind-hills');
  assert.equal(currentAudioElement.src,'/vocal.mp3');
  assert.equal(currentAudioElement.currentTime,0);
  await renderCurrentMusic('meadow');
  assert.equal(currentAudioElement.src,'');
  assert.equal(currentAudioElement.paused,true);
  await renderCurrentMusic('unknown');
  assert.equal(currentAudioElement.src,'');
  currentMusicController.updateMusicPreference({volume:0,variant:'instrumental'});
  currentMusicController=await renderCurrentMusic('wind-hills');
  assert.equal(currentAudioElement.paused,true);
  currentMusicController.updateMusicPreference({volume:50,variant:'instrumental'});
  await renderCurrentMusic('wind-hills');
  document.hidden=true;currentHookRuntime.listeners.get('visibilitychange')();
  assert.equal(currentAudioElement.paused,true);
  document.hidden=false;currentHookRuntime.listeners.get('visibilitychange')();
  assert.equal(currentAudioElement.paused,false);
  assert.deepEqual(JSON.parse(currentSavedPreference),{volume:50,variant:'instrumental'});
  localStorage.setItem=()=>{throw Error('storage unavailable');};
  currentMusicController.toggleMute();
  const battleMusic=await renderCurrentMusic('meadow-battle');
  assert.equal(battleMusic.muteStorageFailed,true);
  assert.equal(currentAudioElement.src,'/grass.mp3');
  assert.equal(currentAudioElement.paused,true);
  assert.equal(currentAudioElement.volume,0);
  await battleMusic.resumeMusicPlayback();
  assert.equal(currentAudioElement.paused,true);
  battleMusic.toggleMute();
  await renderCurrentMusic('meadow-battle');
  assert.equal(currentAudioElement.volume,0.5);
  assert.equal(currentAudioElement.paused,false);
  for(const currentCleanupCallback of currentCleanupCallbacks)currentCleanupCallback();
  assert.equal(currentAudioElement.src,'');
  assert.equal(currentAudioElement.paused,true);
  assert.equal(currentHookRuntime.listeners.size,0);
});

test('필드 등록부 변경은 배경음 재로딩에서 제외하고 음원 변경과 다른 소비자는 유지한다',async()=>{
  const {createMapMusicPlugin}=await import('../scripts/map-bgm-module.mjs');
  const {readFileSync}=await import('node:fs');
  const {resolve}=await import('node:path');
  const currentMusicPlugin=createMapMusicPlugin();
  const currentMusicModule={id:resolve('../slime-assets/assets/audio/map-bgm.yaml')};
  const otherRegisteredModule={id:'other'};
  const currentRegistryPath=resolve('../slime-assets/ledger/manifest.yaml');
  const currentRegistryText=readFileSync(currentRegistryPath,'utf8');
  currentMusicPlugin.load.call({addWatchFile(){}},currentMusicModule.id);
  const registryFileNode={file:currentRegistryPath,importers:new Set([currentMusicModule])};
  const sharedFileNode={file:currentRegistryPath,importers:new Set([currentMusicModule,otherRegisteredModule])};
  const currentChangedModules=[currentMusicModule,otherRegisteredModule,registryFileNode,sharedFileNode];
  const filteredMusicModules=contents=>currentMusicPlugin.handleHotUpdate({
    file:currentRegistryPath,modules:currentChangedModules,read:async()=>contents
  });
  assert.deepEqual(await filteredMusicModules(currentRegistryText + '\n# unrelated'),[otherRegisteredModule,sharedFileNode]);
  assert.deepEqual(await filteredMusicModules(currentRegistryText.replace('asset_registrations:', 'unavailable:')),currentChangedModules);
  assert.equal(await filteredMusicModules('assets: ['),undefined);
});

test('창고 진입부터 탈출까지 대화 중에도 미로 음악을 유지하고 다음 장면에서는 해제한다', ()=>{
  const music = (sceneId, stepId) => fieldMusicKey(entrance, 'story', {sceneId,stepId});
  assert.equal(music('CS-GARAM-SC0009','step-02'),'story');
  assert.equal(music('CS-GARAM-SC0009','step-03'),'depot-maze');
  for (const scene of ['CS-GARAM-SC0010','CS-GARAM-SC0011','CS-GARAM-SC0012']) {
    assert.equal(music(scene,'step-01'),'depot-maze');
    assert.equal(fieldMusicKey({...entrance,battle:{}},null,{sceneId:scene,stepId:'step-01'}),'meadow-battle');
  }
  assert.equal(music('CS-GARAM-SC0013','step-01'),'story');
});

test('마지막 연출과 결과 표시 동안 전투곡을 유지하고 리포트 진입 시 복귀한다', () => {
  const field = {...entrance,generation:1};
  const depot = {...field, battle:{storySceneId:'CS-GARAM-SC0011'}};
  const step = {sceneId:'CS-GARAM-SC0011', stepId:'step-05'};
  assert.equal(playbackMusicKey(field, depot, false, null, step), 'depot-maze-battle');
  assert.equal(playbackMusicKey(field, depot, true, null, step), 'depot-maze');
  const quarry = {...field, map:{id:'broken-quarry'}, battle:{}};
  assert.equal(playbackMusicKey(field, quarry, false), 'broken-quarry-battle');
  assert.equal(playbackMusicKey(field, quarry, true), 'meadow');
  assert.equal(playbackMusicKey(field, null, false), 'meadow');
  assert.equal(playbackMusicKey({...field,generation:2}, quarry, false), 'meadow');
  assert.equal(playbackMusicKey(depot, quarry, false), 'depot-maze-battle');
});

test('창고 도착 전에는 초원 음악만 재생하고 진입 후 연출과 장면 종료 중에도 미로 음악을 유지한다', () => {
  const music = (state,stepId) => fieldMusicKey(state,null,{sceneId:'CS-GARAM-SC0009',stepId});
  for (const id of [undefined,'step-01','step-01-LOOK_SIDE-1','step-02']) {
    assert.equal(music(entrance,id),'meadow');
  }
  for (const id of ['step-03','serkIdle','step-04','doyunEnter','loadingDoorPan','step-09','end']) {
    assert.equal(music(meadowAt(22,15),id),'meadow');
    assert.equal(music(meadowAt(23,16),id),'meadow');
    assert.equal(music(entrance,id),'depot-maze');
  }
  assert.equal(music({...entrance,map:{id:'grove'}},'step-09'),'grove');
});

test('개발 중 BGM 교체 실패는 무음으로 격리하고 배포 검증은 실패한다',async()=>{
  const {createMapMusicPlugin}=await import('../scripts/map-bgm-module.mjs');
  const plugin=createMapMusicPlugin();
  const warnings=[];
  const watched=[];
  const context={warn:message=>warnings.push(message),addWatchFile:path=>watched.push(path)};
  const missing='/missing/audio/map-bgm.yaml';
  plugin.configResolved({command:'serve'});
  const module=plugin.load.call(context,missing);
  assert.ok(!watched.includes(missing));
  assert.match(module,/export default \{\}/);
  assert.match(module,/import.meta.hot.accept\(\)/);
  assert.equal(warnings.length,1);
  plugin.configResolved({command:'build'});
  assert.throws(()=>plugin.load.call(context,missing),/ENOENT/);
});

test('맵 바로 아래의 채택 음원과 등록 버전이 일치하는 구 경로만 허용한다', async () => {
  const {matchesMusicPath} = await import('../scripts/map-bgm-module.mjs');
  const accepts = path => matchesMusicPath('assets/audio/bgm/' + path, 'grove', 'instrumental', 'v3');
  assert.ok(accepts('grove/grove-instrumental-main.mp3'));
  assert.ok(accepts('grove/v3/grove-mr.mp3'));
  for (const path of ['grove/grove-vocal-main.mp3', 'grove/v2/grove-mr.mp3', 'grove/../other.mp3', 'other/grove-instrumental-main.mp3']) {
    assert.equal(accepts(path), false);
  }
});

test('계정 변경 시 늦은 음량을 버리고 연속 조작의 마지막 값과 음소거를 계정에 저장한다', async () => {
  currentHookRuntime.slots.length = 0;
  const stored = new Map([['slime.map-music.v1', JSON.stringify({volume:80, variant:'vocal'})],
    ['slime.map-music.muted.v1','true']]);
  globalThis.localStorage = {getItem:key=>stored.get(key),setItem:(key,value)=>stored.set(key,value)};
  globalThis.document = {hidden: false, addEventListener() {}, removeEventListener() {}};
  globalThis.Audio = class {pause() {} load() {} removeAttribute() {} async play() {}};
  const accountMusicRequests = [];
  const accountMusicClient = {
    tokens: {access_token: 'first'},
    request: (path, body, method, token) => new Promise((resolve, reject) => {
      assert.equal(path, '/v1/account/music-volume');
      accountMusicRequests.push({body, method, token, resolve, reject});
    }),
  };
  const musicCleanupCallbacks = [];
  async function renderAccountMusic() {
    currentHookRuntime.cursor = 0;
    const currentMusicController = useMapBackgroundMusic('wind-hills', accountMusicClient);
    for (const currentEffectCallback of currentHookRuntime.effects.splice(0)) {
      const currentCleanupCallback = currentEffectCallback();
      if (currentCleanupCallback) musicCleanupCallbacks.push(currentCleanupCallback);
    }
    await new Promise(resolve => setImmediate(resolve));
    return currentMusicController;
  }
  assert.equal((await renderAccountMusic()).currentMusicPreference, null);
  accountMusicClient.tokens.access_token = 'second';
  await renderAccountMusic();
  accountMusicRequests[1].resolve({volume: 0});
  await renderAccountMusic();
  accountMusicRequests[0].resolve({volume: 99});
  await renderAccountMusic();
  const currentMusicController = await renderAccountMusic();
  assert.equal(currentMusicController.currentMusicPreference.volume, 0);
  assert.equal(currentMusicController.muted,true);
  currentMusicController.toggleMute();
  assert.equal((await renderAccountMusic()).muted,false);
  assert.equal(stored.get('slime.map-music.muted.v1'),'false');
  assert.equal(accountMusicRequests.length,2);
  for (const selectedMusicVolume of [100, 42, 0])
    currentMusicController.updateMusicPreference({volume: selectedMusicVolume, variant: 'vocal'});
  assert.equal(accountMusicRequests.length, 3);
  accountMusicRequests[2].resolve({volume: 100});
  await renderAccountMusic();
  assert.deepEqual(accountMusicRequests.slice(2).map(({method, token, body}) => [method, token, body.volume]),
    [['POST', 'second', 100], ['POST', 'second', 0]]);
  accountMusicRequests[3].reject(Error('offline'));
  await renderAccountMusic();
  assert.equal((await renderAccountMusic()).accountVolumeFailed, true);
  for (const currentCleanupCallback of musicCleanupCallbacks) currentCleanupCallback();
});
