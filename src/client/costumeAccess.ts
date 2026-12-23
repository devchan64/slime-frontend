import type {State} from './types';

export function canUseCostumes(me?: State['me']) {
  return me?.openWorldOnly === true && me.playMode === 'WORLD_STORY' && me.worldSeries?.serviceStatus === 'OPEN';
}
