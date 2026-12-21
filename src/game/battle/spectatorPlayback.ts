import type {PresentationHitResult} from './actionTimeline';

export function publicHitResults(scene:{hitTimes:number[];outcomes:string[]}){
  const outcomes=scene.outcomes.length?scene.outcomes:scene.hitTimes.map(()=>undefined);
  return {
    presentationHitTimesMs:scene.hitTimes,
    presentationHits:outcomes.length?outcomes.map(outcome=>({outcome:outcome as PresentationHitResult['outcome']})):undefined,
  };
}

/** 시트가 모두 준비된 순간을 0ms로 삼는다. 실패한 장면은 다음 장면을 막지 않는다. */
export function sceneReadiness(images:Pick<HTMLImageElement,'complete'|'naturalWidth'>[],waitingMs:number,timeoutMs:number){
  if(images.some(image=>image.complete&&!image.naturalWidth))return 'failed';
  if(images.every(image=>image.complete))return 'ready';
  return waitingMs>=timeoutMs?'failed':'waiting';
}

import type {State,SpectatorAction} from '../../client/types';
type Snapshot=NonNullable<State['spectating']>;
type Result=NonNullable<State['me']['spectatorResult']>;
export type Scene=NonNullable<SpectatorAction['presentation']>&{action:string;turnId:number};

// 실시간 기록과 정산 응답이 겹쳐도 이미 받은 인덱스를 다시 재생하지 않는다.
export class SpectatorPlayback {
  private snapshot?:Snapshot;
  private cursor?:number;
  private pending:Scene[]=[];

  update(live:State['spectating'],result:Result|undefined,enabled:boolean){
    const id=result?.id??live?.id;
    if(!id||id!==this.snapshot?.id){
      this.snapshot=undefined;
      this.pending=[];
      this.cursor=undefined;
    }
    if(live?.id===id && live)this.snapshot=live;
    if(!enabled)this.pending=[];
    const append=(entries:Omit<SpectatorAction,'actor'>[])=>{
      for(const {action,turnId,presentation} of entries){
        if(!presentation||this.cursor===undefined||presentation.sequence<this.cursor)continue;
        this.pending.push({...presentation,action,turnId});
        this.cursor=presentation.sequence+1;
      }
    };
    if(this.snapshot && enabled){
      if(live?.id===id && live)append(live.actions);
      if(result?.finalActions)append(result.finalActions);
    }
    if(live?.actionCount!==undefined && live.id===id)this.cursor=Math.max(this.cursor??0,live.actionCount);
    const scene=this.pending[0];
    return {scene,view:result&&!scene?undefined:this.snapshot};
  }

  finish(scene:Scene){
    if(this.pending[0]===scene)this.pending.shift();
  }
}
