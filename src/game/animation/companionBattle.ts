import {companionBattleCatalog} from './companion-battle-catalog';
import {resolveActorBodyHeight} from './actorBodyHeight';
import {CellAnimation} from './cellAnimation';

function companionSheet(direction:'down_left'|'down_right',binding:typeof companionBattleCatalog[number]['idle'|'attack']){
  const {meta,source,clipId,url}=binding;
  const animation=new CellAnimation(meta);
  const clip=animation.data.clips.find(entry=>entry.clipId===clipId);
  if(!clip)throw Error('동료 전투 클립 누락 '+clipId);
  return {direction,key:meta.animationId+'@'+meta.version,clipId,clip,url,animation,
    bodyHeight:resolveActorBodyHeight(source,meta)};
}

const companionSheets=new Map(companionBattleCatalog.map(entry=>[entry.actorId,{
  idle:companionSheet(entry.direction,entry.idle),attack:companionSheet(entry.direction,entry.attack),
}]));

// 표시 이름이나 진영으로 동료를 추측하지 않는다.
export function companionBattleSheets(companion?:string){
  return companion ? companionSheets.get(companion) : undefined;
}
