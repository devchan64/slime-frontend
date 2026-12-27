import type {State} from './types';
import {hasOpenWorldService} from './worldSeriesContract';


export function canUseCostumes(me?: State['me']) {
  return me?.openWorldOnly === true && hasOpenWorldService(me);
}
