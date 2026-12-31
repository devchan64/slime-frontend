import {sheetData} from './animation-ledger.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

function validateRegistrationKeys(currentDataRecord,expectedFieldNames,registrationSectionName){
  if(!currentDataRecord||typeof currentDataRecord!=='object'||Array.isArray(currentDataRecord)||
    Object.keys(currentDataRecord).sort().join(',')!==[...expectedFieldNames].sort().join(','))
    throw Error('스프라이트 등록 필드 오류 '+registrationSectionName);
}

export function validateActorRegistration(spriteRegistrationData){
  validateRegistrationKeys(spriteRegistrationData,['player','walk_only','combat_idle','battle_scale','field_playback'],'actor-sprites');
  const fieldPlaybackSettings=spriteRegistrationData.field_playback;
  validateRegistrationKeys(fieldPlaybackSettings,['fps','monster_height_ratio'],'field_playback');
  if(!Number.isSafeInteger(fieldPlaybackSettings.fps)||fieldPlaybackSettings.fps<1||fieldPlaybackSettings.fps>1000||
    !Number.isFinite(fieldPlaybackSettings.monster_height_ratio)||fieldPlaybackSettings.monster_height_ratio<=0)
    throw Error('필드 재생 속도 또는 신체 높이 비율 오류');
  for(const currentSectionName of ['walk_only','combat_idle','battle_scale']){
    const currentSectionData=spriteRegistrationData[currentSectionName];
    if(!currentSectionData||typeof currentSectionData!=='object'||Array.isArray(currentSectionData))throw Error('등록 목록 오류 '+currentSectionName);
  }
  for(const [currentActorId,currentActorRecord] of Object.entries(spriteRegistrationData.walk_only))
    validateRegistrationKeys(currentActorRecord,['display_name','idle_frame'],currentActorId);
}

export function writeActorCatalog(currentModulePath,currentModuleSource,checkExistingModules){
  const generatedModuleText='// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.\n'+currentModuleSource;
  let existingModuleText;
  try{existingModuleText=readFileSync(currentModulePath,'utf8');}catch(currentReadError){if(currentReadError.code!=='ENOENT')throw currentReadError;}
  if(existingModuleText===generatedModuleText)return;
  if(checkExistingModules)throw Error('스프라이트 목록 갱신 필요 '+currentModulePath);
  writeFileSync(currentModulePath,generatedModuleText);
}

export function preparePlayerCatalog(registeredAssetFiles,assetRepositoryRoot,generatedModuleDirectory,checkExistingModules,currentActorLedger){
  const spriteRegistrationData=currentActorLedger.settings;
  validateActorRegistration(spriteRegistrationData);
  const selectedPlayerProfile=spriteRegistrationData.player;
  const registeredSourcePaths=new Set(registeredAssetFiles.map(currentAssetRecord=>currentAssetRecord.source_path));
  const requiredPlayerActions={idle:['idle'],rest:['idle','rest-entry','rest-exit'],walk:['walk'],ready:['ready'],attack:['slash'],'push-kick':['push-kick'],'heavy-slash':['heavy-slash'],'rising-slash':['rising-slash'],thrust:['thrust'],'strong-strike':['strong-strike'],parry:['parry'],hurt:['hurt']};
  validateRegistrationKeys(selectedPlayerProfile,['character','outfit','artwork','sheets'],'player');
  validateRegistrationKeys(selectedPlayerProfile.sheets,Object.keys(requiredPlayerActions),'player.sheets');
  if(![selectedPlayerProfile.character,selectedPlayerProfile.outfit].every(currentActorId=>typeof currentActorId==='string'&&/^[a-z][a-z0-9_-]*$/.test(currentActorId))||
    !['down_right','down_left'].includes(selectedPlayerProfile.artwork))throw Error('플레이어 등록 오류');
  const generatedPlayerModules={};
  const fieldSettingsSource='export const fieldPlaybackSettings = '+JSON.stringify(spriteRegistrationData.field_playback)+';\n';

  for(const [currentActionName,requiredClipNames] of Object.entries(requiredPlayerActions)){
    const selectedSheetName=selectedPlayerProfile.sheets[currentActionName];
    if(typeof selectedSheetName!=='string'||!/^[-a-z0-9_]+\/[-a-z0-9_]+$/.test(selectedSheetName))throw Error('플레이어 시트 경로 오류 '+currentActionName);
    const selectedSheetPath=`assets/characters/${selectedPlayerProfile.character}/animations/${selectedPlayerProfile.outfit}/${selectedSheetName}`;
    const selectedSourceProfile=currentActorLedger.sources.get(selectedSheetPath);
    if(!selectedSourceProfile)throw Error('플레이어 원장 출처 누락 '+selectedSheetPath);
    const {referenceBodyHeight,gameBodyHeight,bodyReference}=selectedSourceProfile;
    for(const requiredAssetPath of [selectedSheetPath+'.png',selectedSheetPath+'.animation.json'])
      if(!registeredSourcePaths.has(requiredAssetPath))throw Error('플레이어 시트 잠금 누락 '+requiredAssetPath);
    const selectedSheetData=sheetData(selectedSheetPath+'.animation.json');
    for(const requiredClipName of requiredClipNames)
      if(!selectedSheetData.clips.some(currentClipRecord=>currentClipRecord.action===requiredClipName))throw Error('플레이어 동작 누락 '+requiredClipName);
    generatedPlayerModules[currentActionName]=`import {sheets} from './ledger.generated';
const selectedSheetMetadata=sheets['${selectedSheetPath}.animation.json'];
const selectedSourceMetadata=${JSON.stringify({referenceBodyHeight,gameBodyHeight,bodyReference})};
export {selectedSheetMetadata,selectedSourceMetadata};
export const selectedSheetUrl=new URL('../../../../slime-assets/${selectedSheetPath}.png',import.meta.url).href;
`;
  }
  const currentMonsterSources={};
  const fieldReferenceHeights={};
  for(const [currentSheetPrefix,currentSourceProfile] of currentActorLedger.sources){
    if(!currentSheetPrefix.startsWith('assets/sprites/monsters/'))continue;
    const {referenceBodyHeight,gameBodyHeight,fieldShadow,battleShadow}=currentSourceProfile;
    const idleSheet=currentSheetPrefix.match(/^assets\/sprites\/monsters\/registered\/([^/]+)\/idle-(?:main|v1)\/sheet$/);
    if(idleSheet && Number.isFinite(currentSourceProfile.fieldReferenceHeight) && currentSourceProfile.fieldReferenceHeight>0)
      fieldReferenceHeights[idleSheet[1]]=currentSourceProfile.fieldReferenceHeight;
    if(fieldShadow||battleShadow)currentMonsterSources[currentSheetPrefix+'.png']={referenceBodyHeight,gameBodyHeight,fieldShadow,battleShadow};
  }
  writeActorCatalog(resolve(generatedModuleDirectory,'monster-source-catalog.ts'),
    'export const fieldReferenceHeights:Record<string,number> = '+JSON.stringify(fieldReferenceHeights)+';\n'+
    'export const combatGuideHeights:Record<string,number> = '+JSON.stringify(currentActorLedger.combatGuideHeights??{})+';\n'+
    'export const combatReferenceHeights:Record<string,number> = '+JSON.stringify(currentActorLedger.combatReferenceHeights??{})+';\n'+
    'export const registeredMonsterSources = '+JSON.stringify(currentMonsterSources,null,2)+';\n',checkExistingModules);
  writeActorCatalog(resolve(generatedModuleDirectory,'field-playback-catalog.ts'),fieldSettingsSource,checkExistingModules);
  for(const [currentActionName,currentModuleSource] of Object.entries(generatedPlayerModules))
    writeActorCatalog(resolve(generatedModuleDirectory,'player-'+currentActionName+'-catalog.ts'),currentModuleSource,checkExistingModules);
}
