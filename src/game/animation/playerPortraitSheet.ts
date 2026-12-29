import {storyPlayerIds} from '../../client/worldSeriesContract';
import {companionBattleSheets} from './companionBattle';
import {selectedSheetMetadata as playerIdlePortraitMetadata, selectedSheetUrl as DEFAULT_PLAYER_PORTRAIT} from "./player-idle-catalog";
import {CellAnimation} from "./cellAnimation";
import {ACTOR_CLIP_ACTION} from './clipContract';

const portraitSpriteAnimation = new CellAnimation(playerIdlePortraitMetadata);
const PLAYER_PORTRAIT_CLIP = portraitSpriteAnimation.data.clips.find(currentClipRecord => currentClipRecord.action === ACTOR_CLIP_ACTION.idle);
if (!PLAYER_PORTRAIT_CLIP) throw new Error("플레이어 초상화의 대기 클립이 없습니다.");
const portraitSpriteSheet = {key:"idle-human", animation:portraitSpriteAnimation, clipId:PLAYER_PORTRAIT_CLIP.clipId};

const defaultPortraitSheet = {...portraitSpriteSheet,clip:PLAYER_PORTRAIT_CLIP,url:DEFAULT_PLAYER_PORTRAIT};

/** 필드와 같은 스토리 식별자와 대기 클립을 사용한다. 닉네임으로 시트를 고르지 않는다. */
export function resolvePlayerPortraitSheet(playerSeasonId?:string) {
  if (!playerSeasonId || !storyPlayerIds.has(playerSeasonId)) return defaultPortraitSheet;
  return companionBattleSheets(playerSeasonId)?.idle ?? defaultPortraitSheet;
}
