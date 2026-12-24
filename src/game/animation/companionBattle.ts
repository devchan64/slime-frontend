import {companionMotion,resolveStoryActorId} from '../story-actors';
import {companionBattleCatalog} from './companion-battle-catalog';
import {resolveActorBodyHeight} from './actorBodyHeight';
import {CellAnimation} from './cellAnimation';

function companionSheet(direction:'down_left'|'down_right',binding:NonNullable<typeof companionBattleCatalog[number]['attack'|'ready'|'hurt']>){
  const {meta,source,clipId,url}=binding;
  const animation=new CellAnimation(meta);
  const clip=animation.data.clips.find(entry=>entry.clipId===clipId);
  if(!clip)throw Error('동료 전투 클립 누락 '+clipId);
  return {direction,key:meta.animationId+'@'+meta.version,clipId,clip,url,animation,
    bodyHeight:resolveActorBodyHeight(source,meta)};
}

const companionBattleBindings=new Map(companionBattleCatalog.map(entry=>[entry.actorId,entry]));

function boardSheet(binding:NonNullable<ReturnType<typeof companionMotion>>['idle']){
  const {sheet,clip,bodyHeight}=binding;
  const direction=clip.direction.endsWith('_left')?'down_left' as const:'down_right' as const;
  return {direction,key:sheet.key,clipId:clip.clipId,clip,url:sheet.url(),animation:sheet.animation,bodyHeight};
}

function createSheets(id:string){
  const actions=companionMotion(id);
  if(!actions?.idle.sheet.transparent)return;
  const currentBattleBinding=companionBattleBindings.get(id);
  const attack=currentBattleBinding?.attack && companionSheet(currentBattleBinding.direction,currentBattleBinding.attack);
  const hurt=currentBattleBinding?.hurt && companionSheet(currentBattleBinding.direction,currentBattleBinding.hurt);
  const ready=currentBattleBinding?.ready && companionSheet(currentBattleBinding.direction,currentBattleBinding.ready);
  return {idle:boardSheet(actions.idle),...(actions.walk?.sheet.transparent?{walk:boardSheet(actions.walk)}:{}),...(ready?{ready}:{}),...(attack?{attack}:{}),...(hurt?{hurt}:{})};
}

const cache=new Map<string,ReturnType<typeof createSheets>>();
export function companionBattleSheets(actorNameOrId?:string){
  const id=resolveStoryActorId(actorNameOrId);
  if(!id)return;
  if(!cache.has(id))cache.set(id,createSheets(id));
  return cache.get(id);
}

export function companionPresentationSheets(id?:string){
  const currentBattleSheets=companionBattleSheets(id);
  return currentBattleSheets?.ready ? {...currentBattleSheets,idle:currentBattleSheets.ready} : currentBattleSheets;
}
