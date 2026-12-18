import {companionMotion} from '../story-actors';
import {companionBattleCatalog} from './companion-battle-catalog';
import {resolveActorBodyHeight} from './actorBodyHeight';
import {CellAnimation} from './cellAnimation';

function companionSheet(direction:'down_left'|'down_right',binding:typeof companionBattleCatalog[number]['attack']){
  const {meta,source,clipId,url}=binding;
  const animation=new CellAnimation(meta);
  const clip=animation.data.clips.find(entry=>entry.clipId===clipId);
  if(!clip)throw Error('동료 전투 클립 누락 '+clipId);
  return {direction,key:meta.animationId+'@'+meta.version,clipId,clip,url,animation,
    bodyHeight:resolveActorBodyHeight(source,meta)};
}

const attacks=new Map(companionBattleCatalog.map(entry=>[entry.actorId,companionSheet(entry.direction,entry.attack)]));

function boardSheet(binding:NonNullable<ReturnType<typeof companionMotion>>['idle']){
  const {sheet,clip,bodyHeight}=binding;
  const direction=clip.direction.endsWith('_left')?'down_left' as const:'down_right' as const;
  return {direction,key:sheet.key,clipId:clip.clipId,clip,url:sheet.url(),animation:sheet.animation,bodyHeight};
}

function createSheets(id:string){
  const actions=companionMotion(id);
  if(!actions?.walk || !actions.idle.sheet.transparent || !actions.walk.sheet.transparent)return;
  const attack=attacks.get(id);
  return {idle:boardSheet(actions.idle),walk:boardSheet(actions.walk),...(attack?{attack}:{})};
}

const cache=new Map<string,ReturnType<typeof createSheets>>();
export function companionBattleSheets(id?:string){
  if(!id)return;
  if(!cache.has(id))cache.set(id,createSheets(id));
  return cache.get(id);
}
