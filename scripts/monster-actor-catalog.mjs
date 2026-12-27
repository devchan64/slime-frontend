import {sheetData} from './animation-ledger.mjs';
import {resolve} from 'node:path';
import {writeActorCatalog} from './actor-registration.mjs';
import { ACTOR_ANIMATION_PREFIX, IDLE_SHEET_ACTION, WALK_SHEET_ACTION, BATTLE_ACTOR_CONTEXT, FIELD_ACTOR_CONTEXT } from './actor-sheet-codes.mjs';
const BATTLE_IDLE_FOLDER = 'idle-battle';


const monsterSheetPattern=/^assets\/sprites\/monsters\/registered\/([a-z][a-z0-9-]*)\/(idle(?:-battle)?|ready|attack|hurt|hide|release|walk)-(main|v[1-9]\d*)\/sheet\.(animation\.json|png)$/;

export function monsterActorModules(registeredAssetFiles,assetRepositoryRoot,actorSettingsData,readSheet=sheetData){
  const registeredSourcePaths=new Set(registeredAssetFiles.map(currentAssetRecord=>currentAssetRecord.source_path));
  const registeredSheetPaths=new Set();
  const generatedModuleLines={field:[],battle:[]};
  const actorArtworkDirections={human:actorSettingsData.player.artwork,'human-rest':actorSettingsData.player.artwork};
  const registeredActorSlots=new Map();
  const imageUrls={field:[],battle:[]};
  const generatedActorEntries={field:[],battle:[]};
  for(const currentSourcePath of registeredSourcePaths){
    if(monsterSheetPattern.test(currentSourcePath))registeredSheetPaths.add(currentSourcePath.split('/sheet.')[0]+'/sheet');
    else if(currentSourcePath.startsWith('assets/sprites/monsters/registered/')&&/\/sheet\.(png|animation\.json)$/.test(currentSourcePath))
      throw Error('몬스터 동작 경로 오류 '+currentSourcePath);
  }
  for(const currentSheetPath of [...registeredSheetPaths].sort()){
    const [,currentMonsterId,folderAction,currentSheetVersion]=monsterSheetPattern.exec(currentSheetPath+'.png');
    const currentActionName=folderAction===BATTLE_IDLE_FOLDER?IDLE_SHEET_ACTION:folderAction;
    const folder=folderAction+'-'+currentSheetVersion;
    if(['human','human-rest','constructor'].includes(currentMonsterId)||currentMonsterId.endsWith('-combat'))throw Error('예약된 개체 ID '+currentMonsterId);
    for(const requiredSheetSuffix of ['.png','.animation.json'])
      if(!registeredSourcePaths.has(currentSheetPath+requiredSheetSuffix))throw Error('몬스터 시트 잠금 누락 '+currentSheetPath+requiredSheetSuffix);
    const currentSheetMetadata=readSheet(currentSheetPath+'.animation.json');
    const currentSheetClip=currentSheetMetadata.clips?.[0];
    if(currentSheetMetadata.animationId!==ACTOR_ANIMATION_PREFIX.monster + currentMonsterId+'.'+currentActionName||
      currentSheetMetadata.version.split('.')[0]!==currentSheetVersion||currentSheetClip?.action!==currentActionName||
      currentSheetMetadata.clips.length!==1||!currentSheetClip.frames.length||!['down_left','down_right'].includes(currentSheetClip.direction))
      throw Error('몬스터 시트 등록 오류 '+currentSheetPath);
    const combatIdleVariant=currentActionName===IDLE_SHEET_ACTION&&actorSettingsData.combat_idle[currentMonsterId]===folder;
    const currentActorKey=currentMonsterId+(combatIdleVariant?'-combat':'');
    if(currentActionName===IDLE_SHEET_ACTION)actorArtworkDirections[currentActorKey]=currentSheetClip.direction;
    const currentSlotKey=currentActorKey+'/'+currentActionName;
    if(registeredActorSlots.has(currentSlotKey))throw Error('몬스터 동작 중복 '+currentSlotKey);
    registeredActorSlots.set(currentSlotKey,currentSheetClip.direction);
    const currentModuleName=[IDLE_SHEET_ACTION,WALK_SHEET_ACTION].includes(currentActionName)?FIELD_ACTOR_CONTEXT:BATTLE_ACTOR_CONTEXT;
    const currentSheetImport='registeredMonsterSheet'+generatedModuleLines[currentModuleName].length;
    const currentSheetBase='../../../../slime-assets/'+currentSheetPath;
    generatedModuleLines[currentModuleName].push(`const ${currentSheetImport}=sheets['${currentSheetPath}.animation.json'];`);
    // 편집기용 배포본은 메타데이터만 사용한다. 게임의 URL 함수는 별도 내보내기로 분리한다.
    const imageUrl=`()=>new URL('${currentSheetBase}.png',import.meta.url).href`;
    const imageField='urlIndex:'+imageUrls[currentModuleName].length;
    imageUrls[currentModuleName].push('  '+imageUrl+',');
    generatedActorEntries[currentModuleName].push(`  {id:'${currentActorKey}',action:'${currentActionName}',folder:'${folder}',meta:${currentSheetImport},${imageField}},`);
  }
  for(const [currentActorSlot,currentClipDirection] of registeredActorSlots){
    const currentMonsterId=currentActorSlot.split('/')[0].replace(/-combat$/,'');
    if(!registeredActorSlots.has(currentMonsterId+'/idle')){
      // 필드 동작보다 먼저 등록한 전투 시트는 준비 자세의 방향을 따른다.
      const readyDirection=registeredActorSlots.get(currentMonsterId+'/ready');
      if(!readyDirection||currentActorSlot.endsWith('/walk')||currentActorSlot.endsWith('/idle'))
        throw Error('몬스터 대기 누락 '+currentMonsterId);
      actorArtworkDirections[currentMonsterId]=readyDirection;
    }
    const useCombatArtwork=!currentActorSlot.endsWith('/walk')&&!currentActorSlot.endsWith('/idle')||currentActorSlot.endsWith('-combat/idle');
    const artworkActorKey=useCombatArtwork&&actorSettingsData.combat_idle[currentMonsterId]?currentMonsterId+'-combat':currentMonsterId;
    if(actorArtworkDirections[artworkActorKey]!==currentClipDirection)throw Error('몬스터 동작과 대기 원본 방향 불일치 '+currentActorSlot);
  }
  for(const currentMonsterId of Object.keys(actorSettingsData.combat_idle))
    if(!registeredActorSlots.has(currentMonsterId+'-combat/idle'))throw Error('전투 대기 누락 '+currentMonsterId);
  for(const [currentScaleKey,currentScaleRatio] of Object.entries(actorSettingsData.battle_scale))
    if(!/\/(ready|attack|hurt|hide|release)-(?:main|v\d+)$/.test(currentScaleKey)||!registeredSheetPaths.has('assets/sprites/monsters/registered/'+currentScaleKey+'/sheet')||!Number.isFinite(currentScaleRatio)||currentScaleRatio<=0)
      throw Error('전투 배율 등록 오류 '+currentScaleKey);
  const generatedModuleSources={};
  for(const currentModuleName of [FIELD_ACTOR_CONTEXT,BATTLE_ACTOR_CONTEXT]){
    generatedModuleSources[currentModuleName]=["import {sheets} from './ledger.generated';",...generatedModuleLines[currentModuleName],
      'export const registeredMonsterSheets = [',...generatedActorEntries[currentModuleName],'] as const;',
      currentModuleName===BATTLE_ACTOR_CONTEXT?'export const registeredBattleUrls = [':'export const registeredFieldUrls = [',
      ...imageUrls[currentModuleName],'] as const;',''].join('\n');
  }
  generatedModuleSources.settings='export const actorArtworkDirections:Record<string,"down_left"|"down_right"> = '+JSON.stringify(actorArtworkDirections)+';\n'+
    'export const combatIdleActors = new Set<string>('+JSON.stringify(Object.keys(actorSettingsData.combat_idle))+');\n'+
    'export const battleSheetScales:Record<string,number> = '+JSON.stringify(actorSettingsData.battle_scale)+';\n';
  return generatedModuleSources;
}

export function prepareMonsterActorModules(registeredAssetFiles,assetRepositoryRoot,generatedModuleDirectory,checkExistingModules,actorSettingsData){
  const generatedModuleSources=monsterActorModules(registeredAssetFiles,assetRepositoryRoot,actorSettingsData);
  for(const [currentModuleName,currentModuleSource] of Object.entries(generatedModuleSources)){
    const currentModulePath=resolve(generatedModuleDirectory,'monster-'+currentModuleName+'-catalog.ts');
    writeActorCatalog(currentModulePath,currentModuleSource,checkExistingModules);
  }
}
