import type {createGame} from '../game/createGame';

const WEBGL_LOSS_EVENT = 'webglcontextlost';
type WorldRendererInstance = ReturnType<typeof createGame>;
type WorldRendererOptions = {
  container: {current: HTMLElement | null};
  renderer: {current: WorldRendererInstance | null};
  loadRendererModule: () => Promise<typeof import('../game/createGame')>;
  onSelect: Parameters<typeof createGame>[1];
  onReady: Parameters<typeof createGame>[2];
  onFailure: Parameters<typeof createGame>[3];
  onSceneCreated: (currentWorldScene: WorldRendererInstance['scene'], isRendererActive: () => boolean) => void;
  onContextLost: () => void;
  onInitializationFailure: (currentRendererError: unknown, rendererModuleLoaded: boolean) => void;
  onRelease: () => void;
};

// 이 화면에서 만든 게임만 해제한다. 모듈 로드와 장면 설정 중 어느 때 이탈해도 이전 콜백은 무시한다.
export function mountWorldRenderer(currentRendererOptions: WorldRendererOptions) {
  const {container, renderer} = currentRendererOptions;
  let rendererModuleLoaded = false;
  let rendererIsDisposed = false;
  let mountedWorldRenderer: WorldRendererInstance | null = null;
  let mountedWorldCanvas: HTMLCanvasElement | null = null;

  function handleWebglContextLoss(contextLossEvent: Event) {
    if (rendererIsDisposed) return;
    contextLossEvent.preventDefault();
    currentRendererOptions.onContextLost();
  }

  function releaseWorldRenderer() {
    if (rendererIsDisposed) return;
    rendererIsDisposed = true;
    mountedWorldCanvas?.removeEventListener(WEBGL_LOSS_EVENT, handleWebglContextLoss);
    if (renderer.current === mountedWorldRenderer) renderer.current = null;
    if (mountedWorldRenderer) {
      const currentWorldScene = mountedWorldRenderer.scene;
      currentWorldScene.onStoryCaption = undefined;
      currentWorldScene.onStoryMusic = undefined;
      currentWorldScene.onFieldPlayback = undefined;
    }
    try {
      currentRendererOptions.onRelease();
    } finally {
      mountedWorldRenderer?.game.destroy(true);
    }
  }

  async function initializeWorldRenderer() {
    try {
      const {createGame} = await currentRendererOptions.loadRendererModule();
      if (rendererIsDisposed || !container.current) return;
      rendererModuleLoaded = true;
      mountedWorldRenderer = createGame(container.current,
        (...selectedFieldArguments) => { if (!rendererIsDisposed) currentRendererOptions.onSelect(...selectedFieldArguments); },
        currentReadyLocation => { if (!rendererIsDisposed) currentRendererOptions.onReady(currentReadyLocation); },
        (...sceneFailureArguments) => { if (!rendererIsDisposed) currentRendererOptions.onFailure(...sceneFailureArguments); });
      renderer.current = mountedWorldRenderer;
      currentRendererOptions.onSceneCreated(mountedWorldRenderer.scene, () => !rendererIsDisposed);
      mountedWorldCanvas = mountedWorldRenderer.game.canvas;
      mountedWorldCanvas.addEventListener(WEBGL_LOSS_EVENT, handleWebglContextLoss);
    } catch (worldInitializationError) {
      if (rendererIsDisposed) return;
      try {
        currentRendererOptions.onInitializationFailure(worldInitializationError, rendererModuleLoaded);
      } finally {
        releaseWorldRenderer();
      }
    }
  }

  void initializeWorldRenderer();
  return releaseWorldRenderer;
}
