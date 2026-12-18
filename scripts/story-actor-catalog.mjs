import {sheetData} from './animation-ledger.mjs';
import {readFileSync,writeFileSync} from 'node:fs';



// 잠금된 원본만 정적 import로 생성한다. 시트와 재생 설정은 별도로 유지한다.
export function storyActorModule(registeredAssetFiles,assetRepositoryRoot,walkOnlyActors={},currentStoryProfiles=new Map(),currentSourceProfiles=new Map(),readSheet=sheetData) {
  const registeredAssetHashes=new Map(registeredAssetFiles.map(assetFileRecord=>[assetFileRecord.source_path,assetFileRecord.sha256]));
  const registeredActorIds=new Set();
  for(const registeredSourcePath of registeredAssetHashes.keys()){
    const matchedActorPath=registeredSourcePath.match(/^assets\/characters\/([a-z][a-z0-9_-]{0,63})\/animations\/(?:field\/field-v1\.|idle\/idle-v1\.|walk\/walk-v1\.)/);
    if(matchedActorPath)registeredActorIds.add(matchedActorPath[1]);
  }
  if(!registeredActorIds.size)throw Error('등록된 필드 배우가 없습니다.');
  const generatedImportLines=['// prepare:sprite-assets로 생성. 원본은 sprite-assets.lock.yaml에 등록한다.'];
  const generatedActorEntries=[],registeredActorNames=new Set();
  for(const registeredActorId of [...registeredActorIds].sort()){
    const actorAnimationRoot='assets/characters/'+registeredActorId+'/animations/';
    const actorSheetEntries=[];
    let actorDisplayName;
    const idlePrefix=actorAnimationRoot+'idle/idle-v1';
    const idleBinding=currentStoryProfiles.get(idlePrefix+'/idle');
    if(idleBinding){
      actorDisplayName=idleBinding.name;
      for(const [action,prefix,binding] of [['idle',idlePrefix,idleBinding],['walk',actorAnimationRoot+'walk/walk-v1',currentStoryProfiles.get(actorAnimationRoot+'walk/walk-v1/walk')]]){
        if(!binding){if(action==='walk')continue;throw Error('대기 동작 바인딩 누락 '+registeredActorId);}
        for(const suffix of ['.png','.animation.json'])if(!registeredAssetHashes.has(prefix+suffix))throw Error('필드 배우 잠금 누락 '+prefix+suffix);
        const metadata=readSheet(prefix+'.animation.json');
        if(metadata.animationId!=='character.'+registeredActorId+'.'+action||!metadata.clips.some(clip=>clip.action===action&&clip.frames.length)||!Number.isSafeInteger(binding.fps)||binding.fps<1||!Number.isFinite(binding.bodyHeight)||binding.bodyHeight<=0)throw Error('필드 배우 동작 등록 오류 '+registeredActorId+'/'+action);
        const name=action+'Sheet'+generatedActorEntries.length;
        generatedImportLines.push(`const ${name}=sheets['${prefix}.animation.json'];`);
        actorSheetEntries.push(`{meta:${name},profiles:${JSON.stringify({[action]:{fps:binding.fps,bodyHeight:binding.bodyHeight}})},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/${prefix}.png',import.meta.url).href}`);
      }
      if(typeof actorDisplayName!=='string'||!actorDisplayName.trim()||registeredActorNames.has(registeredActorId)||registeredActorNames.has(actorDisplayName))throw Error('필드 배우 이름 누락 또는 중복 '+registeredActorId);
      registeredActorNames.add(registeredActorId);registeredActorNames.add(actorDisplayName);
      generatedActorEntries.push(`  {actorId:'${registeredActorId}',displayName:${JSON.stringify(actorDisplayName)},sheets:[${actorSheetEntries.join(',')}]},`);
      continue;
    }
    for(const currentSheetType of ['field','walk']){
      const currentSheetRoot=actorAnimationRoot+currentSheetType+'/';
      const currentSheetPrefix=currentSheetRoot+currentSheetType+'-v1';
      if(![...registeredAssetHashes.keys()].some(currentAssetPath=>currentAssetPath.startsWith(currentSheetRoot)))continue;
      const isWalkingSheet=currentSheetType==='walk';
      for(const requiredAssetPath of [currentSheetPrefix+'.png',currentSheetPrefix+'.animation.json'])
        if(!registeredAssetHashes.has(requiredAssetPath))throw Error('필드 배우 잠금 누락 '+requiredAssetPath);
      const actorSourceProfile=currentSourceProfiles.get(currentSheetPrefix);
      if(!actorSourceProfile)throw Error('필드 배우 원장 출처 누락 '+currentSheetPrefix);
      const actorSheetMetadata=readSheet(currentSheetPrefix+'.animation.json');
      if(actorSheetMetadata.animationId!=='character.'+registeredActorId+'.'+currentSheetType)
        throw Error('필드 배우 시트 등록 정보 불일치 '+registeredActorId);
      const actorClipProfiles=isWalkingSheet?{walk:{fps:actorSourceProfile.playback_fps,bodyHeight:actorSourceProfile.referenceBodyHeight}}:actorSourceProfile.clips;
      if(!isWalkingSheet){
        if(actorSourceProfile.actorId!==registeredActorId)throw Error('필드 배우 ID 불일치 '+registeredActorId);
        actorDisplayName=actorSourceProfile.displayName;
      }
      for(const currentActionName of isWalkingSheet?['walk']:['idle','walk']){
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
      if(isWalkingSheet&&!actorSheetEntries.length){
        const walkOnlyProfile=walkOnlyActors[registeredActorId];
        actorDisplayName=walkOnlyProfile?.display_name;
        stationaryFrameIndex=walkOnlyProfile?.idle_frame;
        if(!Number.isSafeInteger(stationaryFrameIndex)||!actorSheetMetadata.frames[stationaryFrameIndex])
          throw Error('걷기 전용 배우 정지 프레임 누락 '+registeredActorId);
      }
      actorSheetEntries.push(`{meta:${sheetImportName},profiles:${JSON.stringify(actorClipProfiles)},idleFrame:${stationaryFrameIndex},transparent:${isWalkingSheet},url:()=>new URL('${currentAssetBase}.png',import.meta.url).href}`);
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
  let previous;
  try{previous=readFileSync(output,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
  if(source===previous)return;
  if(check)throw Error('npm run prepare:sprite-assets로 필드 배우 목록을 갱신하세요.');
  writeFileSync(output,source);
}

// 전투 공격이 등록된 동료만 대기·공격을 한 쌍으로 묶는다.
export function prepareCompanionBattleCatalog(ledger,output,check){
  const bindings=[...ledger.stories.values()];
  const attacks=bindings.filter(entry=>entry.context==='battle'&&entry.action==='attack');
  const lines=["// prepare:sprite-assets로 생성한 동료 전투 시트", "import {sheets} from './ledger.generated';",'export const companionBattleCatalog = ['];
  const registered=new Set();
  for(const attack of attacks.sort((a,b)=>a.actorId.localeCompare(b.actorId))){
    const actorId=attack.actorId;
    const idle=bindings.find(entry=>entry.actorId===actorId&&entry.context==='story'&&entry.action==='idle');
    if(!idle||registered.has(actorId))throw Error('동료 전투 대기 누락 또는 공격 중복 '+actorId);
    registered.add(actorId);
    lines.push('  {actorId:'+JSON.stringify(actorId)+',');
    for(const {action,clipId,sheetPrefix} of [idle,attack]){
      const path=sheetPrefix+'.animation.json';
      const data=sheetData(path);
      if(!data.clips.some(clip=>clip.clipId===clipId&&clip.action===action))throw Error('동료 전투 클립 불일치 '+path);
      const {bodyReference,referenceBodyHeight}=ledger.sources.get(sheetPrefix);
      lines.push('    '+action+':{meta:sheets['+JSON.stringify(path)+'],clipId:'+JSON.stringify(clipId)+',source:'+JSON.stringify({bodyReference,referenceBodyHeight})+',url:new URL('+JSON.stringify('../../../../slime-assets/'+sheetPrefix+'.png')+',import.meta.url).href},');
    }
    lines.push('  },');
  }
  const source=[...lines,'];',''].join('\n');
  if(check){
    if(readFileSync(output,'utf8')!==source)throw Error('동료 전투 목록 갱신 필요');
  }else writeFileSync(output,source);
}
