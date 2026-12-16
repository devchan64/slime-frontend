import { useEffect, useState } from "preact/hooks";
import { useTranslation } from "../i18n";
import {selectedSheetMetadata as characterIdlePortraitMetadata, selectedSheetUrl as DEFAULT_CHARACTER_PORTRAIT} from "../game/animation/player-idle-catalog";
import {CellAnimation} from "../game/animation/cellAnimation";
import {sampleActorSpriteFrame} from "../game/animation/actorSpriteEngine";

const portraitSpriteAnimation = new CellAnimation(characterIdlePortraitMetadata);
const CHARACTER_PORTRAIT_CLIP = portraitSpriteAnimation.data.clips.find(currentClipRecord => currentClipRecord.action === "idle");
if (!CHARACTER_PORTRAIT_CLIP) throw new Error("캐릭터 초상화의 대기 클립이 없습니다.");
const portraitSpriteSheet = {key:"idle-human", animation:portraitSpriteAnimation, clipId:CHARACTER_PORTRAIT_CLIP.clipId};
const CHARACTER_PORTRAIT_BASE = sampleActorSpriteFrame(portraitSpriteSheet,0);
const portraitFrameDurations = CHARACTER_PORTRAIT_CLIP.frames;

type CharacterPortraitProps = { playIdleAnimation?: boolean };

// 설정 화면에서는 대기를 반복하고 다른 초상화는 첫 프레임을 표시한다.
export function CharacterPortrait({ playIdleAnimation = false }: CharacterPortraitProps) {
  const { t: translatePortraitLabel } = useTranslation();
  const [currentPortraitFrame, setCurrentPortraitFrame] = useState(CHARACTER_PORTRAIT_BASE);
  useEffect(() => {
    setCurrentPortraitFrame(CHARACTER_PORTRAIT_BASE);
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
        if (currentFrameIndex || CHARACTER_PORTRAIT_CLIP?.loop) schedulePortraitFrame();
      }, currentFrameDuration);
    };
    schedulePortraitFrame();
    return () => window.clearTimeout(frameTimeoutHandle);
  }, [playIdleAnimation]);
  const currentPortraitRect = currentPortraitFrame.rect;
  const currentPortraitViewbox = `${currentPortraitRect.x} ${currentPortraitRect.y} ${currentPortraitRect.width} ${currentPortraitRect.height}`;
  return <svg class="character-portrait" width={CHARACTER_PORTRAIT_BASE.rect.width} height={CHARACTER_PORTRAIT_BASE.rect.height}
    viewBox={`0 0 ${CHARACTER_PORTRAIT_BASE.rect.width} ${CHARACTER_PORTRAIT_BASE.rect.height}`}
    role="img" aria-label={translatePortraitLabel("character.portrait")} overflow="hidden">
    <svg x={CHARACTER_PORTRAIT_BASE.anchor.x - currentPortraitFrame.anchor.x}
      y={CHARACTER_PORTRAIT_BASE.anchor.y - currentPortraitFrame.anchor.y}
      width={currentPortraitRect.width} height={currentPortraitRect.height} viewBox={currentPortraitViewbox} overflow="hidden">
      <image href={DEFAULT_CHARACTER_PORTRAIT} width={characterIdlePortraitMetadata.sheet.width} height={characterIdlePortraitMetadata.sheet.height} />
    </svg>
  </svg>;
}
