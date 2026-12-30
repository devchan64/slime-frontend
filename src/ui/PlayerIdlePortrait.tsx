import { useEffect, useState } from "preact/hooks";
import { useTranslation } from "../i18n";
import {sampleActorSpriteFrame} from "@slime/engine/actor/actorSpriteEngine";
import {resolvePlayerPortraitSheet} from '../game/animation/playerPortraitSheet';
import {playerActorId} from '../client/worldSeriesContract';
import {protagonistName} from '../client/protagonist';
import type {State} from '../client/types';

type PlayerIdlePortraitProps = { currentPlayerState: State["me"]; playIdleAnimation?: boolean };

// 설정 화면에서는 대기를 반복하고 다른 초상화는 첫 프레임을 표시한다.
export function PlayerIdlePortrait({ currentPlayerState, playIdleAnimation = false }: PlayerIdlePortraitProps) {
  const { t: translatePortraitLabel, locale } = useTranslation();
  const selectedPortraitSheet = resolvePlayerPortraitSheet(playerActorId(currentPlayerState));
  const selectedPortraitLabel = protagonistName(currentPlayerState,locale,translatePortraitLabel("player.portrait"));
  return <PortraitSheetView key={selectedPortraitSheet.key} selectedPortraitSheet={selectedPortraitSheet}
    selectedPortraitLabel={selectedPortraitLabel} playIdleAnimation={playIdleAnimation} />;
}

function PortraitSheetView({ selectedPortraitSheet, selectedPortraitLabel, playIdleAnimation }: {
  selectedPortraitSheet: ReturnType<typeof resolvePlayerPortraitSheet>;
  selectedPortraitLabel: string;
  playIdleAnimation: boolean;
}) {
  const portraitFrameDurations = selectedPortraitSheet.clip.frames;
  const [portraitBaseFrame] = useState(() => sampleActorSpriteFrame(selectedPortraitSheet,0));
  const [currentPortraitFrame, setCurrentPortraitFrame] = useState(portraitBaseFrame);
  useEffect(() => {
    setCurrentPortraitFrame(portraitBaseFrame);
    if (!playIdleAnimation || portraitFrameDurations.length === 1) return;
    let currentFrameIndex = 0;
    let elapsedPortraitTime = 0;
    let frameTimeoutHandle: number;
    const schedulePortraitFrame = () => {
      const currentFrameDuration = portraitFrameDurations[currentFrameIndex].durationMs;
      frameTimeoutHandle = window.setTimeout(() => {
        elapsedPortraitTime += currentFrameDuration;
        setCurrentPortraitFrame(sampleActorSpriteFrame(selectedPortraitSheet,elapsedPortraitTime));
        currentFrameIndex = (currentFrameIndex + 1) % portraitFrameDurations.length;
        if (currentFrameIndex || selectedPortraitSheet.clip.loop) schedulePortraitFrame();
      }, currentFrameDuration);
    };
    schedulePortraitFrame();
    return () => window.clearTimeout(frameTimeoutHandle);
  }, [playIdleAnimation, selectedPortraitSheet]);
  const currentPortraitRect = currentPortraitFrame.rect;
  const currentPortraitViewbox = `${currentPortraitRect.x} ${currentPortraitRect.y} ${currentPortraitRect.width} ${currentPortraitRect.height}`;
  return <svg class="player-portrait" width={portraitBaseFrame.rect.width} height={portraitBaseFrame.rect.height}
    viewBox={`0 0 ${portraitBaseFrame.rect.width} ${portraitBaseFrame.rect.height}`}
    role="img" aria-label={selectedPortraitLabel} overflow="hidden">
    <svg x={portraitBaseFrame.anchor.x - currentPortraitFrame.anchor.x}
      y={portraitBaseFrame.anchor.y - currentPortraitFrame.anchor.y}
      width={currentPortraitRect.width} height={currentPortraitRect.height} viewBox={currentPortraitViewbox} overflow="hidden">
      <image href={selectedPortraitSheet.url} width={selectedPortraitSheet.animation.data.sheet.width} height={selectedPortraitSheet.animation.data.sheet.height} />
    </svg>
  </svg>;
}
