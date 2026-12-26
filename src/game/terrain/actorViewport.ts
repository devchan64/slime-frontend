import {FIELD_TARGET_PREFIX} from '../../client/fieldTarget';
import type {ActorEntry} from '@slime/engine/camera';
export * from '@slime/engine/camera/actorViewport';

// 연출 동안만 본체와 그림자를 함께 제외하고 종료 시 최신 필드 상태로 복구한다.
export function playbackEntries<T>(entries:ActorEntry<T>[], playing:boolean,
  storyOccupiedPoints:readonly {x:number;y:number}[]=[], actorBodyHeight=0, hideFieldParty=false) {
  if(!playing)return entries;
  return entries.filter(currentActorEntry=>{
    if(currentActorEntry.id.startsWith(FIELD_TARGET_PREFIX.monster))return false;
    if(!currentActorEntry.id.startsWith(FIELD_TARGET_PREFIX.member))return true;
    return !hideFieldParty && !storyOccupiedPoints.some(currentGroundPoint=>
      Math.abs(currentActorEntry.x-currentGroundPoint.x)<actorBodyHeight*.52 &&
      Math.abs(currentActorEntry.y-currentGroundPoint.y)<actorBodyHeight*1.08);
  });
}
