import { useEffect, useState } from "preact/hooks";
import { useTranslation } from "../i18n";
import {selectedSheetMetadata as playerIdlePortraitMetadata, selectedSheetUrl as DEFAULT_PLAYER_PORTRAIT} from "../game/animation/player-idle-catalog";
import {CellAnimation} from "../game/animation/cellAnimation";
import {sampleActorSpriteFrame} from "@slime/engine/actor/actorSpriteEngine";
import {ACTOR_CLIP_ACTION} from '../game/animation/clipContract';

const portraitSpriteAnimation = new CellAnimation(playerIdlePortraitMetadata);
const PLAYER_PORTRAIT_CLIP = portraitSpriteAnimation.data.clips.find(currentClipRecord => currentClipRecord.action === ACTOR_CLIP_ACTION.idle);
if (!PLAYER_PORTRAIT_CLIP) throw new Error("플레이어 초상화의 대기 클립이 없습니다.");
const portraitSpriteSheet = {key:"idle-human", animation:portraitSpriteAnimation, clipId:PLAYER_PORTRAIT_CLIP.clipId};
const PLAYER_PORTRAIT_BASE = sampleActorSpriteFrame(portraitSpriteSheet,0);
const portraitFrameDurations = PLAYER_PORTRAIT_CLIP.frames;

type PlayerIdlePortraitProps = { playIdleAnimation?: boolean };

// 설정 화면에서는 대기를 반복하고 다른 초상화는 첫 프레임을 표시한다.
export function PlayerIdlePortrait({ playIdleAnimation = false }: PlayerIdlePortraitProps) {
  const { t: translatePortraitLabel } = useTranslation();
  const [currentPortraitFrame, setCurrentPortraitFrame] = useState(PLAYER_PORTRAIT_BASE);
  useEffect(() => {
    setCurrentPortraitFrame(PLAYER_PORTRAIT_BASE);
    if (!playIdleAnimation) return;
    let currentFrameIndex = 0;
    let elapsedPortraitTime = 0;
    let frameTimeoutHandle: number;
    const schedulePortraitFrame = () => {
      const currentFrameDuration = portraitFrameDurations[currentFrameIndex].durationMs;
      frameTimeoutHandle = window.setTimeout(() => {
        elapsedPortraitTime += currentFrameDuration;
        setCurrentPortraitFrame(sampleActorSpriteFrame(portraitSpriteSheet,elapsedPortraitTime));
        currentFrameIndex = (currentFrameIndex + 1) % portraitFrameDurations.length;
        if (currentFrameIndex || PLAYER_PORTRAIT_CLIP?.loop) schedulePortraitFrame();
      }, currentFrameDuration);
    };
    schedulePortraitFrame();
    return () => window.clearTimeout(frameTimeoutHandle);
  }, [playIdleAnimation]);
  const currentPortraitRect = currentPortraitFrame.rect;
  const currentPortraitViewbox = `${currentPortraitRect.x} ${currentPortraitRect.y} ${currentPortraitRect.width} ${currentPortraitRect.height}`;
  return <svg class="player-portrait" width={PLAYER_PORTRAIT_BASE.rect.width} height={PLAYER_PORTRAIT_BASE.rect.height}
    viewBox={`0 0 ${PLAYER_PORTRAIT_BASE.rect.width} ${PLAYER_PORTRAIT_BASE.rect.height}`}
    role="img" aria-label={translatePortraitLabel("player.portrait")} overflow="hidden">
    <svg x={PLAYER_PORTRAIT_BASE.anchor.x - currentPortraitFrame.anchor.x}
      y={PLAYER_PORTRAIT_BASE.anchor.y - currentPortraitFrame.anchor.y}
      width={currentPortraitRect.width} height={currentPortraitRect.height} viewBox={currentPortraitViewbox} overflow="hidden">
      <image href={DEFAULT_PLAYER_PORTRAIT} width={playerIdlePortraitMetadata.sheet.width} height={playerIdlePortraitMetadata.sheet.height} />
    </svg>
  </svg>;
}
