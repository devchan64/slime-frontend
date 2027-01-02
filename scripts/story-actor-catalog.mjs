import {sheetData} from './animation-ledger.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import { ACTOR_ANIMATION_PREFIX, IDLE_SHEET_ACTION, WALK_SHEET_ACTION, BATTLE_ACTOR_CONTEXT, STORY_ACTOR_CONTEXT } from './actor-sheet-codes.mjs';
const REST_SHEET_ACTION = 'rest';
const COMBINED_FIELD_SHEET = 'field';

// 잠금된 원본만 정적 import로 생성한다. 시트와 재생 설정은 별도로 유지한다.
export function storyActorModule(registeredAssetFiles,assetRepositoryRoot,walkOnlyActors={},currentStoryProfiles=new Map(),currentSourceProfiles=new Map(),readSheet=sheetData) {
  const registeredAssetHashes=new Map(registeredAssetFiles.map(assetFileRecord=>[assetFileRecord.source_path,assetFileRecord.sha256]));
  // 원장 동작별 활성 경로만 사용한다. 잠금에는 이전 버전도 남을 수 있다.
  const paths=new Map();
  function register(prefix,actorId,action){
    const match=prefix.match(/^assets\/characters\/([a-z][a-z0-9_-]{0,63})\/animations\/(field|idle|walk|rest)\/\2(-cycle)?-(?:main|v[1-9]\d*)$/);
    if (!match || match[1] !== actorId) throw Error('필드 배우 경로 오류 '+prefix);
    const [, , currentSheetType, walkCycleSuffix] = match;
    const permitsRequestedAction = currentSheetType === action
      || currentSheetType === COMBINED_FIELD_SHEET
      || (currentSheetType === WALK_SHEET_ACTION && action === IDLE_SHEET_ACTION);
    if (!permitsRequestedAction || (walkCycleSuffix && currentSheetType !== WALK_SHEET_ACTION)) {
      throw Error('필드 배우 경로 오류 '+prefix);
    }
    if(!paths.has(actorId))paths.set(actorId,new Map());
    const actions=paths.get(actorId);
    if(actions.has(action)&&actions.get(action)!==prefix)throw Error('필드 배우 동작 중복 '+actorId+'/'+action);
    actions.set(action,prefix);
  }
  for(const binding of currentStoryProfiles.values()){
    if(binding.context===STORY_ACTOR_CONTEXT)register(binding.sheetPrefix,binding.actorId,binding.action);
  }
  if(!currentStoryProfiles.size){
    for(const path of registeredAssetHashes.keys()){
      const match=path.match(/^assets\/characters\/([^/]+)\/animations\/(field|idle|walk|rest)\/[^/]+\.(?:png|animation\.json)$/);
      if(match)register(path.replace(/\.(?:png|animation\.json)$/,''),match[1],match[2]);
    }
  }
  const registeredActorIds=new Set(paths.keys());
  if(!registeredActorIds.size)throw Error('등록된 필드 배우가 없습니다.');
  const generatedImportLines=['// prepare:sprite-assets로 생성. 원본은 sprite-assets.lock.yaml에 등록한다.'];
  const generatedActorEntries=[],registeredActorNames=new Set();
  for(const registeredActorId of [...registeredActorIds].sort()){
    const actorAnimationRoot='assets/characters/'+registeredActorId+'/animations/';
    const actorSheetEntries=[];
    let actorDisplayName;
    const selected=paths.get(registeredActorId);
    // 통합 시트를 먼저 읽고 교체된 개별 동작을 나중에 적용한다.
    for(const currentSheetType of [COMBINED_FIELD_SHEET,IDLE_SHEET_ACTION,WALK_SHEET_ACTION,REST_SHEET_ACTION]){
      const currentSheetRoot=actorAnimationRoot+currentSheetType+'/';
      const currentSheetPrefix=[...selected.values()].find(prefix=>prefix.startsWith(currentSheetRoot));
      if(!currentSheetPrefix)continue;
      const combined=currentSheetType===COMBINED_FIELD_SHEET;
      for(const requiredAssetPath of [currentSheetPrefix+'.png',currentSheetPrefix+'.animation.json'])
        if(!registeredAssetHashes.has(requiredAssetPath))throw Error('필드 배우 잠금 누락 '+requiredAssetPath);
      const actorSourceProfile=currentSourceProfiles.get(currentSheetPrefix);
      if(!actorSourceProfile&&(combined||!currentStoryProfiles.size))throw Error('필드 배우 원장 출처 누락 '+currentSheetPrefix);
      const actorSheetMetadata=readSheet(currentSheetPrefix+'.animation.json');
      const sheetName=currentSheetPrefix.slice(currentSheetRoot.length).replace(/-(?:main|v\d+)$/,'');
      if(actorSheetMetadata.animationId!==ACTOR_ANIMATION_PREFIX.character + registeredActorId+'.'+sheetName)
        throw Error('필드 배우 시트 등록 정보 불일치 '+registeredActorId);
      const actorClipProfiles=combined?{...actorSourceProfile.clips}:{};
      if(combined){
        if(actorSourceProfile.actorId!==registeredActorId)throw Error('필드 배우 ID 불일치 '+registeredActorId);
        actorDisplayName=actorSourceProfile.displayName;
      }
      for(const currentActionName of combined?[IDLE_SHEET_ACTION,WALK_SHEET_ACTION]:[currentSheetType]){
        const selectedStoryBinding=currentStoryProfiles.get(currentSheetPrefix+'/'+currentActionName);
        if(selectedStoryBinding){
          actorDisplayName=selectedStoryBinding.name;
          actorClipProfiles[currentActionName]={fps:selectedStoryBinding.fps,bodyHeight:selectedStoryBinding.bodyHeight};
        }
        const currentClipProfile=actorClipProfiles?.[currentActionName];
        if(!Number.isSafeInteger(currentClipProfile?.fps)||currentClipProfile.fps<1||currentClipProfile.fps>1000||
          !Number.isFinite(currentClipProfile.bodyHeight)||currentClipProfile.bodyHeight<=0||
          !actorSheetMetadata.clips.some(currentClipRecord=>currentClipRecord.action===currentActionName&&currentClipRecord.frames.length))
          throw Error('필드 배우 동작 등록 오류 '+registeredActorId+'/'+currentActionName);
      }
      const currentAssetBase='../../../slime-assets/'+currentSheetPrefix;
      const sheetImportName=currentSheetType+'Sheet'+generatedActorEntries.length;
      generatedImportLines.push(`const ${sheetImportName}=sheets['${currentSheetPrefix}.animation.json'];`);
      let stationaryFrameIndex=null;
      if(currentSheetType===WALK_SHEET_ACTION&&!actorSheetEntries.length){
        const walkOnlyProfile=walkOnlyActors[registeredActorId];
        actorDisplayName=walkOnlyProfile?.display_name;
        stationaryFrameIndex=walkOnlyProfile?.idle_frame;
        if(!Number.isSafeInteger(stationaryFrameIndex)||!actorSheetMetadata.frames[stationaryFrameIndex])
          throw Error('걷기 전용 배우 정지 프레임 누락 '+registeredActorId);
      }
      actorSheetEntries.push(`{meta:${sheetImportName},profiles:${JSON.stringify(actorClipProfiles)},idleFrame:${stationaryFrameIndex},transparent:${!combined},url:()=>new URL('${currentAssetBase}.png',import.meta.url).href}`);
    }
    if(typeof actorDisplayName!=='string'||!actorDisplayName.trim()||registeredActorNames.has(registeredActorId)||registeredActorNames.has(actorDisplayName))
      throw Error('필드 배우 이름 누락 또는 중복 '+registeredActorId);
    registeredActorNames.add(registeredActorId);registeredActorNames.add(actorDisplayName);
    generatedActorEntries.push(`  {actorId:'${registeredActorId}',displayName:${JSON.stringify(actorDisplayName)},sheets:[${actorSheetEntries.join(',')}]},`);
  }
  return ["import {sheets} from './animation/ledger.generated';",...generatedImportLines,'export const actors = [',...generatedActorEntries,'];',''].join('\n');
}

export function prepareStoryActorModule(files,root,output,check,currentActorLedger){
  const source=storyActorModule(files,root,currentActorLedger.settings.walk_only,currentActorLedger.stories,currentActorLedger.sources);
  updateCatalog(output,source,check,'npm run prepare:sprite-assets로 필드 배우 목록을 갱신하세요.');
}

// 검수 서버가 생성된 TS 파일도 감시하므로 동일한 내용은 수정 시각까지 보존한다.
function updateCatalog(output,source,check,message){
  let previous;
  try{previous=readFileSync(output,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
  if(source===previous)return;
  if(check)throw Error(message);
  writeFileSync(output,source);
}

// 대기와 걷기는 스토리와 같은 카탈로그에서 읽고 전투 준비와 공격을 추가한다.
export function prepareCompanionBattleCatalog(ledger,output,check){
  const bindings=[...ledger.stories.values()];
  const battleActionBindings=bindings.filter(entry=>entry.context===BATTLE_ACTOR_CONTEXT&&['ready','attack','hurt'].includes(entry.action));
  const lines=["// prepare:sprite-assets로 생성한 동료 전투 시트", "import {sheets} from './ledger.generated';",'export const companionBattleCatalog = ['];
  for(const actorId of [...new Set(battleActionBindings.map(entry=>entry.actorId))].sort()){
    const idle=bindings.find(entry=>entry.actorId===actorId&&entry.context===STORY_ACTOR_CONTEXT&&entry.action===IDLE_SHEET_ACTION);
    if(!idle||!['down_left','down_right'].includes(idle.direction))throw Error('동료 전투 대기 누락 또는 방향 오류 '+actorId);
    lines.push('  {actorId:'+JSON.stringify(actorId)+',direction:'+JSON.stringify(idle.direction)+' as const,');
    const registeredBattleActions=new Set();
    for(const {action,clipId,sheetPrefix,direction} of battleActionBindings.filter(entry=>entry.actorId===actorId)){
      if(direction!==idle.direction||registeredBattleActions.has(action))throw Error('동료 전투 원화 방향 불일치 또는 동작 중복 '+actorId);
      registeredBattleActions.add(action);
      const path=sheetPrefix+'.animation.json';
      const data=sheetData(path);
      if(!data.clips.some(clip=>clip.clipId===clipId&&clip.action===action))throw Error('동료 전투 클립 불일치 '+path);
      const {bodyReference,referenceBodyHeight}=ledger.sources.get(sheetPrefix);
      lines.push('    '+action+':{meta:sheets['+JSON.stringify(path)+'],clipId:'+JSON.stringify(clipId)+',source:'+JSON.stringify({bodyReference,referenceBodyHeight})+',url:new URL('+JSON.stringify('../../../../slime-assets/'+sheetPrefix+'.png')+',import.meta.url).href},');
    }
    lines.push('  },');
  }
  const source=[...lines,'];',''].join('\n');
  updateCatalog(output,source,check,'동료 전투 목록 갱신 필요');
}
