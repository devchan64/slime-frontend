import {sampleActorSpriteFrame} from '@slime/engine/actor/actorSpriteEngine';
import {SAENYEOK_SEASON, TRACE_SEASON} from '../client/worldSeriesContract';
import {actors} from '../game/story-actor-catalog';
import {companionBattleSheets} from '../game/animation/companionBattle';

// 다른 이야기에서 같은 배역명을 쓸 수 있어 현재 편의 확정된 배우만 연결한다.
const fieldStoryCastIds = new Map<string,readonly string[]>([
  [SAENYEOK_SEASON,[SAENYEOK_SEASON,'yeoul','kiran','mael']],
]);
const dedicatedPortraits = new Map<string,ReadonlyMap<string,string>>([
  [TRACE_SEASON, new Map([
    ['트레이스', new URL('../../../slime-assets/assets/story/portraits/trace-face-main.webp', import.meta.url).href],
  ])],
  [SAENYEOK_SEASON, new Map([
    ['귀접이', new URL('../../../slime-assets/assets/story/portraits/saenyeok-gwijeopi-face-main.webp', import.meta.url).href],
    ['달무리', new URL('../../../slime-assets/assets/story/portraits/saenyeok-dalmuri-face-main.webp', import.meta.url).href],
    ['세온', new URL('../../../slime-assets/assets/story/portraits/saenyeok-seon-face-main.webp', import.meta.url).href],
    ['끝', new URL('../../../slime-assets/assets/story/portraits/saenyeok-kkeut-face-main.webp', import.meta.url).href],
    ['숨', new URL('../../../slime-assets/assets/story/portraits/saenyeok-sum-face-main.webp', import.meta.url).href],
    ['또각이', new URL('../../../slime-assets/assets/story/portraits/saenyeok-ttogagi-face-main.webp', import.meta.url).href],
    ['올', new URL('../../../slime-assets/assets/story/portraits/saenyeok-ol-face-main.webp', import.meta.url).href],
  ])],
]);
const portraitHeightRatio = 0.30;

export function fieldSpeakerPortrait(characterStoryId:string | undefined, storySpeakerName:string) {
  if (!characterStoryId) return null;
  const portrait = dedicatedPortraits.get(characterStoryId)?.get(storySpeakerName);
  if (portrait) return <img key={portrait} src={portrait} alt="" width="80" height="80"
    onError={event => { event.currentTarget.hidden = true; }}/>;
  const currentStoryCast = fieldStoryCastIds.get(characterStoryId);
  const selectedStoryActor = actors.find(actorRecord =>
    currentStoryCast?.includes(actorRecord.actorId) && actorRecord.displayName === storySpeakerName);
  if (!selectedStoryActor) return null;
  const speakerIdleSheet = companionBattleSheets(selectedStoryActor.actorId)?.idle;
  if (!speakerIdleSheet) return null;

  // 등록된 대기 첫 셀의 상단만 노출하고 인접 프레임은 뷰박스 밖에 둔다.
  const {rect: firstFrameRect} = sampleActorSpriteFrame(speakerIdleSheet,0);
  const portraitCropSize = Math.min(firstFrameRect.width,firstFrameRect.height,
    Math.round(speakerIdleSheet.bodyHeight * portraitHeightRatio));
  const portraitCropLeft = firstFrameRect.x + (firstFrameRect.width - portraitCropSize) / 2;
  const spriteSheetSize = speakerIdleSheet.animation.data.sheet;
  return <svg width="100%" height="100%" overflow="hidden"
      viewBox={`${portraitCropLeft} ${firstFrameRect.y} ${portraitCropSize} ${portraitCropSize}`}>
    <image href={speakerIdleSheet.url} width={spriteSheetSize.width} height={spriteSheetSize.height}/>
  </svg>;
}
