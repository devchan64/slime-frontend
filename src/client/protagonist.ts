import type {State} from './types';

export function protagonistName(player: State['me'], locale: 'ko' | 'en', fallback: string) {
  const name = player.protagonistNames?.[locale];
  return typeof name === 'string' && name.trim() ? name : fallback;
}
