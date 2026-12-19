import {alignSpriteVertices, spriteAlignmentOwners} from './animation/spritePixelAlignment';
import {observeMapViewportRendering} from './mapViewportRendering';
import {attachRenderPerformance} from './renderPerformance';
import {GAME_INTERNAL_RESOLUTION_SCALE} from './renderQuality';
import type {Notice} from '../client/notice';
import Phaser from "phaser";
import { MainScene } from "./scenes/MainScene";
import type { Position } from "../client/types";
class SpriteAlignmentPipeline extends Phaser.Renderer.WebGL.Pipelines.MultiPipeline {
  override batchQuad(...currentQuadArguments: Parameters<Phaser.Renderer.WebGL.WebGLPipeline['batchQuad']>) {
    const currentRenderObject = currentQuadArguments[0];
    if (currentRenderObject instanceof Phaser.GameObjects.Image && currentRenderObject.rotation === 0) {
      const currentSpriteOwner = spriteAlignmentOwners.get(currentRenderObject);
      if (currentSpriteOwner || currentRenderObject.data?.get('actorIdleKind') ||
          currentRenderObject.texture.key === 'structure-ward-tower-v1') {
        const currentMapCamera = currentRenderObject.scene.cameras.main;
        const currentAnchorImage = currentSpriteOwner ?? currentRenderObject;
        alignSpriteVertices(currentQuadArguments,
          (currentAnchorImage.x - currentRenderObject.x) * currentMapCamera.zoomX,
          (currentAnchorImage.y - currentRenderObject.y) * currentMapCamera.zoomY);
      }
    }
    return super.batchQuad(...currentQuadArguments);
  }
}

export function createGame(
  parent: HTMLElement,
  onSelect: (p: Position, fieldTargetIdentifiers?: string[]) => void,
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
    width: parent.clientWidth * GAME_INTERNAL_RESOLUTION_SCALE,
    height: parent.clientHeight * GAME_INTERNAL_RESOLUTION_SCALE,
    scale: { mode: Phaser.Scale.NONE, zoom: 1 / GAME_INTERNAL_RESOLUTION_SCALE, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [scene],
    render: { antialias: true, pixelArt: false, roundPixels: false },
    callbacks: { postBoot: (currentGameInstance: Phaser.Game) => {
      const currentPipelineManager = (currentGameInstance.renderer as Phaser.Renderer.WebGL.WebGLRenderer).pipelines;
      currentPipelineManager.add('SpriteAlignment', new SpriteAlignmentPipeline({game:currentGameInstance}));
      currentPipelineManager.setDefaultPipeline('SpriteAlignment');
      const releaseViewportObservation = observeMapViewportRendering(parent,currentGameInstance);
      currentGameInstance.events.once(Phaser.Core.Events.DESTROY,releaseViewportObservation);
      // NONE의 resize는 표시 배율과 포인터 좌표 변환을 함께 갱신한다.
      const currentViewportObserver = new ResizeObserver(() => {
        if (parent.clientWidth <= 0 || parent.clientHeight <= 0) return;
        const currentBufferWidth = parent.clientWidth * GAME_INTERNAL_RESOLUTION_SCALE;
        const currentBufferHeight = parent.clientHeight * GAME_INTERNAL_RESOLUTION_SCALE;
        if (currentGameInstance.scale.width !== currentBufferWidth || currentGameInstance.scale.height !== currentBufferHeight)
          currentGameInstance.scale.resize(currentBufferWidth, currentBufferHeight);
      });
      currentViewportObserver.observe(parent);
      currentGameInstance.events.once(Phaser.Core.Events.DESTROY, () => currentViewportObserver.disconnect());
    } },
  });
  attachRenderPerformance(game,scene);
  return { game, scene };
}
