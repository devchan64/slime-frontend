import type {State} from './types';

export function canUseTimedEvents(me?: State['me']) {
  return me?.playMode === 'WORLD_STORY' && me.worldSeries?.serviceStatus === 'OPEN';
}
