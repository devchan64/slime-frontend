import type {State} from './types';

export function protagonistName(player: State['me'], locale: 'ko' | 'en', fallback: string) {
  const name = player.protagonistNames?.[locale];
  return typeof name === 'string' && name.trim() ? name : fallback;
}

/** 시즌 정보가 없는 공개판은 양쪽 모두 생략한 경우만 허용한다. */
export function matchesSaveSeason(playerSeason: string | undefined, savedSeason: unknown) {
  return playerSeason === undefined ? savedSeason === undefined :
    typeof playerSeason === 'string' && playerSeason.length > 0 && playerSeason === savedSeason;
}
