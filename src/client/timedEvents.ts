import type {State} from './types';
import {hasOpenWorldService} from './worldSeriesContract';


export function canUseTimedEvents(me?: State['me']) {
  return hasOpenWorldService(me);
}
