import {parse,stringify} from 'yaml';
import {readAsset} from './animation-ledger.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import { IDLE_SHEET_ACTION, BATTLE_ACTOR_CONTEXT, FIELD_ACTOR_CONTEXT, STORY_ACTOR_CONTEXT } from './actor-sheet-codes.mjs';
const COMPANION_PROFILE_KIND = 'companion';
const PLAYER_PROFILE_KIND = 'player';
const GARAM_PROFILE_ID = 'garam';
const MONSTER_PROFILE_KIND = 'monster';


const monsterBattleActions = new Set(['ready','attack','hurt','hide','release']);

function hashLedgerBytes(currentFileBytes){
  return createHash('sha256').update(currentFileBytes).digest('hex');
}

export function matchesSheetVersion(sheet,source,version){
  const history=source.sheetHistoryId;
  if(history===undefined)return sheet.historyId===undefined&&sheet.version===version;
  return typeof history==='string'&&history.length>0&&['main','v1'].includes(sheet.version)&&
    sheet.historyId===history&&version===sheet.version+'.edit-'+history;
}

export function loadActorLedger(assetRepositoryRoot,registeredAssetFiles,checkExistingModules){
  const currentLedgerRoot=resolve(assetRepositoryRoot,'ledger');
  function readLedgerFile(currentFileName){
    const currentFilePath=resolve(currentLedgerRoot,currentFileName);
    if(realpathSync(currentFilePath)!==currentFilePath)throw Error('원장 링크 거절');
    return readFileSync(currentFilePath);
  }
  const currentManifestBytes=readLedgerFile('manifest.yaml');
  const {actors,generation,schemaVersion,tables}=parse(currentManifestBytes.toString('utf8'),{uniqueKeys:true,maxAliasCount:0});
  if(schemaVersion!==3||generation!==hashLedgerBytes(JSON.stringify({actors,schemaVersion,tables})))throw Error('테이블 원장 세대 불일치');
  const currentTableHashes={actors};
  const currentActorDocuments=[];
  const actorHeightPercentages=new Map();
  const registeredProfileIds=new Set();
  for(const [currentFileName,currentFileHash] of Object.entries(actors)){
    if(!/^actors\/(player|monster|companion)-[a-z][a-z0-9_-]*\.yaml$/.test(currentFileName))throw Error('캐릭터 원장 경로 오류');
    const currentFileBytes=readLedgerFile(currentFileName);
    if(hashLedgerBytes(currentFileBytes)!==currentFileHash)throw Error('캐릭터 원장 손상 '+currentFileName);
    const currentActorDocument=parse(currentFileBytes.toString('utf8'),{uniqueKeys:true,maxAliasCount:0});
    const currentProfiles=currentActorDocument.sprite_profiles.rows;
    if(currentProfiles.length!==1||(currentProfiles[0][1]===COMPANION_PROFILE_KIND && currentProfiles[0][0].length>64)||currentFileName!=='actors/'+currentProfiles[0][1]+'-'+currentProfiles[0][0]+'.yaml')
      throw Error('캐릭터 원장 소유자 오류 '+currentFileName);
    const [actorProfileId,actorProfileKind,,,,actorHeightPercent]=currentProfiles[0];
    if(currentActorDocument.sprite_profiles.columns.join(' ')!=='profile_id actor_kind display_name artwork_direction retired height_percent'
        || currentProfiles[0].length!==6 || registeredProfileIds.has(actorProfileId))
      throw Error('캐릭터 프로필 열 또는 ID 중복 오류 '+currentFileName);
    registeredProfileIds.add(actorProfileId);
    if(actorHeightPercent!==null){
      if(!Number.isInteger(actorHeightPercent)||actorHeightPercent<=0||actorHeightPercent>2147483647)
        throw Error('캐릭터 키 비율 오류 '+actorProfileId);
      actorHeightPercentages.set(actorProfileId,actorHeightPercent);
    }
    if(actorProfileKind===PLAYER_PROFILE_KIND && actorProfileId===GARAM_PROFILE_ID && actorHeightPercent!==100)
      throw Error('가람 기준 비율 오류');
    currentActorDocuments.push(currentActorDocument);
  }
  function readActorRows(currentTableName){
    const currentDescriptor=tables[currentTableName];
    const currentTableRows=currentActorDocuments.flatMap(currentDocument=>currentDocument[currentTableName].rows);
    if(currentTableRows.length!==currentDescriptor.count)throw Error('스프라이트 행 수 오류');
    currentTableHashes[currentTableName]=hashLedgerBytes(JSON.stringify(currentDescriptor));
    return currentTableRows;
  }
  const currentProfiles=new Map(readActorRows('sprite_profiles').map(currentProfileRow=>[currentProfileRow[0],currentProfileRow]));
  const currentSheetRows=readActorRows('sprite_sheet_versions');
  const currentFrameRows=readActorRows('sprite_frames');
  const currentClipRows=readActorRows('sprite_clips');
  const currentSequenceRows=readActorRows('sprite_clip_frames');
  const currentMarkerRows=readActorRows('sprite_markers');
  const currentBindingRows=readActorRows('sprite_action_bindings');
  const currentLockedHashes=new Map(registeredAssetFiles.map(currentFileRecord=>[currentFileRecord.source_path,currentFileRecord.sha256]));
  const currentSelectedPaths=new Set();
  const currentStoryProfiles=new Map();
  const currentSourceProfiles=new Map();
  for(const currentSheetRow of currentSheetRows){
    const [,,,,currentMetadataPath,currentSourceData,currentMetadataHash]=currentSheetRow;
    if(currentLockedHashes.get(currentMetadataPath)!==currentMetadataHash)continue;
    if(!currentSourceData||typeof currentSourceData!=='object'||Array.isArray(currentSourceData)||currentSourceData.legacyPath)
      throw Error('시트 출처 메타데이터 오류 '+currentMetadataPath);
    currentSourceProfiles.set(currentMetadataPath.slice(0,-'.animation.json'.length),currentSourceData);
  }
  const currentActorSettings={player:{sheets:{}},walk_only:{},combat_idle:{},battle_scale:{},field_playback:{}};
  const currentPlayerProfile=currentActorSettings.player;
  const combatReferenceHeights={},combatGuideHeights={};
  const currentFieldSettings=currentActorSettings.field_playback;
  function requireCommonSetting(currentSettingsRecord,currentSettingName,currentSettingValue){
    if((currentSettingsRecord[currentSettingName]??=currentSettingValue)!==currentSettingValue)throw Error('공용 재생 설정 충돌 '+currentSettingName);
  }
  for(const [actorId,context,action,animationId,version,clipId,fps,height,scale,fixedFrame] of currentBindingRows){
    const [,kind,name,direction,retired]=currentProfiles.get(actorId);
    if(retired)continue;
    const matchesSheet=currentRow=>currentRow[0]===animationId&&currentRow[1]===version;
    const [,,,,metadataPath,sourceMetadata,metadataHash]=currentSheetRows.find(matchesSheet);
    if(currentLockedHashes.get(metadataPath)!==metadataHash||currentSourceProfiles.get(metadataPath.replace(/\.animation\.json$/,''))!==sourceMetadata)
      throw Error('시트와 소비자 잠금 불일치 '+metadataPath);
    const sheetPrefix=metadataPath.replace(/\.animation\.json$/,'');
    const sheetData=JSON.parse(readAsset(assetRepositoryRoot,metadataPath,metadataHash));
    if(sheetData.animationId!==animationId||!matchesSheetVersion(sheetData,sourceMetadata,version))throw Error('시트 버전 오류 '+animationId);
    const selectedClip=currentClipRows.find(currentRow=>matchesSheet(currentRow)&&currentRow[2]===clipId);
    if(!selectedClip)throw Error('동작 클립 누락 '+animationId);
    const sheetFrames=currentFrameRows.filter(matchesSheet).sort((first,second)=>first[3]-second[3]);
    const sheetClips=currentClipRows.filter(matchesSheet).sort((first,second)=>first[3]-second[3]);
    const sheetMarkers=currentMarkerRows.filter(matchesSheet).sort((first,second)=>first[5]-second[5]);
    if(sheetFrames.length!==sheetData.frames.length||sheetClips.length!==sheetData.clips.length||sheetMarkers.length!==(sheetData.markers??[]).length)
      throw Error('시트 구성 불일치 '+animationId);
    for(const [,,id,index,x,y,width,frameHeight,anchorX,anchorY] of sheetFrames){
      const frame=sheetData.frames[index];
      if(frame.frameId!==id||frame.rect.x!==x||frame.rect.y!==y||frame.rect.width!==width||frame.rect.height!==frameHeight||
        frame.anchor.x!==Number(anchorX)||frame.anchor.y!==Number(anchorY))throw Error('시트 프레임 불일치 '+animationId);
    }
    for(const [,,id,index,clipAction,clipDirection,loop,next] of sheetClips){
      const clip=sheetData.clips[index];
      const sequence=currentSequenceRows.filter(row=>matchesSheet(row)&&row[2]===id);
      if(clip.clipId!==id||clip.action!==clipAction||clip.direction!==clipDirection||clip.loop!==loop||clip.nextClipId!==next||
         sequence.length!==clip.frames.length||sequence.some(row=>clip.frames[row[3]].frameId!==row[4]||clip.frames[row[3]].durationMs!==row[5]))
        throw Error('시트 클립 불일치 '+animationId);
    }
    for(const [,,id,index,type,order] of sheetMarkers){
      const marker=sheetData.markers[order];
      if(marker.clipId!==id||marker.frameIndex!==index||marker.type!==type)throw Error('시트 마커 불일치 '+animationId);
    }
    for(const selectedPath of [metadataPath,sheetPrefix+'.png'])currentSelectedPaths.add(selectedPath);
    if(context===FIELD_ACTOR_CONTEXT)requireCommonSetting(currentFieldSettings,'fps',fps);
    // 기본 조작 캐릭터의 필수 동작 목록에는 가람 시트만 연결한다.
    // 추가 플레이어의 시트는 검증 후 공용 애니메이션 원장에 보존한다.
    if(kind===PLAYER_PROFILE_KIND && actorId!==GARAM_PROFILE_ID){
      if(!sheetPrefix.startsWith(`assets/characters/${actorId}/animations/`) ||
         !currentLockedHashes.has(sheetPrefix+'.png') || selectedClip[4]!==action || selectedClip[5]!==direction)
        throw Error('추가 플레이어 시트 연결 오류 '+actorId);
      if(context===FIELD_ACTOR_CONTEXT){
        currentStoryProfiles.set(sheetPrefix+'/'+action,{name,direction,fps,bodyHeight:Number(height),actorId,
          context:STORY_ACTOR_CONTEXT,action,clipId,sheetPrefix});
      }
      continue;
    }
    if(kind===PLAYER_PROFILE_KIND){
      requireCommonSetting(currentPlayerProfile,'character',actorId);
      requireCommonSetting(currentPlayerProfile,'outfit',sheetPrefix.split('/')[4]);
      currentPlayerProfile.artwork=direction;
      if(!action.startsWith('rest-'))currentPlayerProfile.sheets[action]=sheetPrefix.split('/').slice(5).join('/');
    }else if(kind===MONSTER_PROFILE_KIND){
      const currentVersionFolder=sheetPrefix.split('/').at(-2);
      if(context===BATTLE_ACTOR_CONTEXT && monsterBattleActions.has(action))combatReferenceHeights[actorId+'/'+action]=Number(height);
      if(context===BATTLE_ACTOR_CONTEXT && monsterBattleActions.has(action) && sourceMetadata.bodyReference){
        const {frameId,headY}=sourceMetadata.bodyReference;
        const anchorY=sheetData.frames.find(frame=>frame.frameId===frameId)?.anchor.y;
        if(!Number.isFinite(headY)||headY<0||!Number.isFinite(anchorY)||anchorY<=headY)
          throw Error('전투 머리 기준과 앵커 오류 '+animationId);
        combatGuideHeights[actorId+'/'+currentVersionFolder]=anchorY-headY;
      }
      if(context===BATTLE_ACTOR_CONTEXT&&action===IDLE_SHEET_ACTION)currentActorSettings.combat_idle[actorId]=currentVersionFolder;
      if(Number(scale)!==1)currentActorSettings.battle_scale[actorId+'/'+currentVersionFolder]=Number(scale);
      if(context===FIELD_ACTOR_CONTEXT)requireCommonSetting(currentFieldSettings,'monster_height_ratio',Number(height)/sheetFrames[0][7]);
    }else{
      if(fixedFrame!==null)currentActorSettings.walk_only[actorId]={display_name:name,idle_frame:fixedFrame};
      currentStoryProfiles.set(sheetPrefix+'/'+action,{name,direction,fps,bodyHeight:Number(height),actorId,context,action,clipId,sheetPrefix});
    }
  }
  if(!readLedgerFile('manifest.yaml').equals(currentManifestBytes))throw Error('목록 생성 중 원장 변경');
  const currentLockPath=new URL('../actor-ledger.lock.yaml',import.meta.url);
  const currentLockText=stringify(currentTableHashes,{lineWidth:0,sortMapEntries:true});
  if(checkExistingModules){
    if(readFileSync(currentLockPath,'utf8')!==currentLockText)throw Error('스프라이트 DB 잠금 갱신 필요');
  }
  function saveLock(){if(!checkExistingModules)writeFileSync(currentLockPath,currentLockText);}
  return {saveLock,combatGuideHeights,combatReferenceHeights,actorHeightPercentages:Object.fromEntries(actorHeightPercentages),sources:currentSourceProfiles,settings:currentActorSettings,stories:currentStoryProfiles,files:registeredAssetFiles.filter(record=>currentSelectedPaths.has(record.source_path))};
}
