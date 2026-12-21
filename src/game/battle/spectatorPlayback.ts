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
