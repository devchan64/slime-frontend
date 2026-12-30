import type {State} from './types';

export const STORY_MODE = 'SEASON';
export const WORLD_TRAINING_STAFF = 'training-staff';
export const WORLD_STORY_MODE = 'WORLD_STORY';
export const SAENYEOK_SEASON = 'saenyeok';
export const FEINN_SEASON = 'feinn';
export const FEINN_COURT = 'feinn-court';
export const TRACE_SEASON = 'trace';
export const storyPlayerIds: ReadonlySet<string> = new Set([TRACE_SEASON, SAENYEOK_SEASON]);
export const INITIAL_STORY_SEASON = 'initial';
export const WORLD_SERVICE_STATUS = {open: 'OPEN', preparing: 'PREPARING'} as const;
export const WORLD_ACCESS_REASON = {incomplete: 'INCOMPLETE', catalogUnavailable: 'CATALOG_UNAVAILABLE'} as const;

/** 업적 시즌과 외형을 분리하고 등록된 플레이어 시트만 선택한다. */
export function playerActorId(player: {worldSourceStory?: string; achievementSeasonId?: string}) {
  const story = player.worldSourceStory ?? player.achievementSeasonId;
  return story && storyPlayerIds.has(story) ? story : undefined;
}

export function hasOpenWorldService(currentPlayerState?: State['me']) {
  return currentPlayerState?.playMode === WORLD_STORY_MODE
    && currentPlayerState.worldSeries?.serviceStatus === WORLD_SERVICE_STATUS.open;
}

/** 전용 캐릭터가 가람편과 업적 시즌을 공유해도 스토리 진행 화면은 열지 않는다. */
export function canOpenCharacterStory(player: Pick<State['me'], 'openWorldOnly' | 'playMode'>) {
  return !player.openWorldOnly && player.playMode !== WORLD_STORY_MODE;
}
