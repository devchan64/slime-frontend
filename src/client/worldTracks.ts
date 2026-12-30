import type {State} from './types';

type Offer = NonNullable<State['me']['nearbyTracks']>[number];

export function visibleTracks(offers:Offer[] | undefined, now:number) {
  return (offers ?? []).filter(item=>item.expiresAt > now).map(item=>({
    ...item,
    seconds:Math.ceil(item.expiresAt-now),
    freshness:now < item.freshUntil ? 'field.trackFresh' as const
      : now < item.clearUntil ? 'field.trackClear' as const : 'field.trackFaint' as const,
  }));
}
