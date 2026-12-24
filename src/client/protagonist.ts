import type {t} from '../i18n';
import type {State} from './types';

export function protagonistName(player: State['me'], locale: 'ko' | 'en', fallback: string) {
  const name = player.protagonistNames?.[locale];
  if (typeof name === 'string' && name.trim()) return name;
  if (player.achievementSeasonId === 'initial' && player.playMode !== 'WORLD_STORY')
    return locale === 'ko' ? '가람' : 'Garam';
  return fallback;
}

/** 스토리 정보가 없는 공개판은 양쪽 모두 생략한 경우만 허용한다. */
export function matchesSaveSeason(playerSeason: string | undefined, savedSeason: unknown) {
  return playerSeason === undefined ? savedSeason === undefined :
    typeof playerSeason === 'string' && playerSeason.length > 0 && playerSeason === savedSeason;
}

/** 첫 번째 스토리는 가람편으로 고정하고 후속 편은 등록 순서로 구분한다. */
export function characterStoryTitle(storyDisplayNumber: number, translateStoryLabel: typeof t) {
  return storyDisplayNumber === 1 ? translateStoryLabel('player.garamStory')
    : translateStoryLabel('player.storyNumber', {number: storyDisplayNumber});
}
