import animationLabels from '../../../../slime-assets/assets/ui/animation-labels.yaml?raw';
import {parse} from 'yaml';
import {registeredMonsterSheets} from './monster-battle-catalog';
import {battleMonsterKind} from './monsterProfiles';
function registeredBattleMetadata(selectedActionName:string):Record<string,{version:string}>{
  return Object.fromEntries(registeredMonsterSheets.filter(currentSheetRecord=>currentSheetRecord.action===selectedActionName)
    .map(currentSheetRecord=>[currentSheetRecord.id,currentSheetRecord.meta]));
}
export const MONSTER_READY_METADATA=registeredBattleMetadata('ready');
export const MONSTER_ATTACK_METADATA=registeredBattleMetadata('attack');
export const MONSTER_HURT_METADATA=registeredBattleMetadata('hurt');
const labelRecords=parse(animationLabels)?.animations;
if(!Array.isArray(labelRecords))throw Error('몬스터 애니메이션 명칭 목록이 올바르지 않습니다.');
export const MONSTER_BATTLE_OPTIONS=Object.keys(MONSTER_READY_METADATA).filter(id=>id!=='beast-elder'&&id!=='orchard-moss-turtle').map(id=>{
  const matches=labelRecords.filter(record=>record?.animationId===`monster.${id}.idle`);
  const label=matches[0]?.displayNameKo;
  if(matches.length!==1||typeof label!=='string'||!label.endsWith(' · 대기'))throw Error('몬스터 명칭을 정확히 하나 찾을 수 없습니다: '+id);
  return [id,label.slice(0,-' · 대기'.length)] as const;
});
export function registeredMonsterBattleSheetPath(kind:string,action:'ready'|'attack'|'hurt'){
  const monster=battleMonsterKind(kind);
  const mapping:Record<string,{version:string}>=action==='ready'?MONSTER_READY_METADATA:action==='attack'?MONSTER_ATTACK_METADATA:MONSTER_HURT_METADATA;
  const metadata=mapping[monster]; if(!metadata)return undefined;
  const version=metadata.version.split('.')[0]; if(version!=='main' && !/^v\d+$/.test(version))throw Error('등록된 전투 시트 버전이 올바르지 않습니다: '+version);
  return `assets/sprites/monsters/registered/${monster}/${action}-${version}/sheet.png`;
}
