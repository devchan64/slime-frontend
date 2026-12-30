import type Phaser from 'phaser';
import type {State} from '../../client/types';

type Offer = NonNullable<State['me']['nearbyTracks']>[number];
const styles = {
  slime:{color:0x70ead9,offset:-12},
  footprint:{color:0xffdf9a,offset:0},
  grass:{color:0xc3f78b,offset:12},
} as const;

// 한 칸에 같은 종류가 겹치면 가장 최신 흔적만 그린다. 개별 결제는 주변 목록에서 처리한다.
export function trackMarkers(offers:Offer[]|undefined, now:number) {
  const latest = new Map<string,Offer>();
  for (const offer of offers ?? []) {
    if (offer.expiresAt <= now) continue;
    const key = [offer.position.column,offer.position.row,offer.traceKind].join('/');
    if ((latest.get(key)?.freshUntil ?? -Infinity) < offer.freshUntil) latest.set(key,offer);
  }
  return [...latest.values()];
}

export function trackOpacity(offer:Offer,now:number) {
  return now < offer.freshUntil ? 1 : now < offer.clearUntil ? 0.8 : 0.55;
}

export function drawTrackMarker(scene:Phaser.Scene,offer:Offer,center:{x:number;y:number}) {
  const {color,offset} = styles[offer.traceKind];
  const icon = scene.add.graphics({x:center.x+offset,y:center.y+8});
  icon.fillStyle(0x102228,0.9).fillCircle(0,0,6);
  icon.fillStyle(color,1);
  switch (offer.traceKind) {
    case 'grass':
      icon.fillTriangle(0,4,-4,-3,0,0).fillTriangle(0,4,0,-5,2,-1).fillTriangle(0,4,2,0,5,-2);
      break;
    case 'slime':
      icon.fillTriangle(0,-5,-3,1,3,1).fillCircle(0,1,3);
      break;
    case 'footprint':
      icon.fillEllipse(0,2,6,4);
      for (const x of [-3,0,3]) icon.fillCircle(x,x ? -1 : -3,1.2);
  }
  return icon;
}
