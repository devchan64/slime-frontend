import {alignSpriteVertices} from './animation/spritePixelAlignment';
import {observeMapViewportRendering} from './mapViewportRendering';
import {attachRenderPerformance} from './renderPerformance';
import {MAP_BUFFER_WIDTH, MAP_BUFFER_HEIGHT} from './renderQuality';
import type {Notice} from '../client/notice';
import Phaser from "phaser";
import { MainScene } from "./scenes/MainScene";
import type { Position } from "../client/types";
class SpriteAlignmentPipeline extends Phaser.Renderer.WebGL.Pipelines.MultiPipeline {
  override batchQuad(...currentQuadArguments: Parameters<Phaser.Renderer.WebGL.WebGLPipeline['batchQuad']>) {
    const currentRenderObject = currentQuadArguments[0];
    if (currentRenderObject instanceof Phaser.GameObjects.Image && currentRenderObject.rotation === 0) {
      if (currentRenderObject.data?.get('storyActorSprite') || currentRenderObject.data?.get('actorIdleKind') ||
          currentRenderObject.texture.key === 'structure-ward-tower-v1') {
        alignSpriteVertices(currentQuadArguments);
      }
    }
    return super.batchQuad(...currentQuadArguments);
  }
}

export function createGame(
  parent: HTMLElement,
  onSelect: (p: Position | null, fieldTargetIdentifiers?: string[]) => void,
  onReady: (location: string) => void,
  onFailure: (failureNoticeValue: Notice, currentFailureDetail?: {stage:"terrain-validation"|"asset-load"; error:unknown}) => void,
  currentGameConstructor: typeof Phaser.Game = Phaser.Game,
  currentMapResourceKeys?:string[],
  currentActorResourceKinds?:string[],
) {
  if (parent.clientWidth <= 0 || parent.clientHeight <= 0) throw new Error("맵 표시 영역의 크기가 올바르지 않습니다.");
  const scene = new MainScene(onSelect, onReady, onFailure,currentMapResourceKeys,currentActorResourceKinds);
  const game = new currentGameConstructor({
    type: Phaser.WEBGL,
    parent,
    backgroundColor: "#0d1d28",
    width: MAP_BUFFER_WIDTH,
    height: MAP_BUFFER_HEIGHT,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [scene],
    render: { antialias: true, pixelArt: false, roundPixels: false },
    callbacks: { postBoot: (currentGameInstance: Phaser.Game) => {
      const currentPipelineManager = (currentGameInstance.renderer as Phaser.Renderer.WebGL.WebGLRenderer).pipelines;
      currentPipelineManager.add('SpriteAlignment', new SpriteAlignmentPipeline({game:currentGameInstance}));
      currentPipelineManager.setDefaultPipeline('SpriteAlignment');
      const releaseViewportObservation = observeMapViewportRendering(parent,currentGameInstance);
      currentGameInstance.events.once(Phaser.Core.Events.DESTROY,releaseViewportObservation);
      // 부모 영역만 변경된 경우에도 표시 크기와 포인터 좌표 변환을 갱신한다.
      const currentViewportObserver = new ResizeObserver(() => {
        const {width, height} = parent.getBoundingClientRect();
        if (width > 0 && height > 0) currentGameInstance.scale.setParentSize(width, height);
      });
      currentViewportObserver.observe(parent);
      currentGameInstance.events.once(Phaser.Core.Events.DESTROY, () => currentViewportObserver.disconnect());
    } },
  });
  attachRenderPerformance(game,scene);
  return { game, scene };
}
