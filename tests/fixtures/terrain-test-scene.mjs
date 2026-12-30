import {build} from 'esbuild';
import {readFile, readdir} from 'node:fs/promises';
import {buildMaterialFrameModule} from '../../scripts/asset-list-module.mjs';

const BUILDING_ASSET_DIRECTORY = 'assets/buildings/';
const BUILDING_IMPORT_ROOT = '../../../../slime-assets/' + BUILDING_ASSET_DIRECTORY;
const registeredBuildingFiles = await readdir('../slime-assets/' + BUILDING_ASSET_DIRECTORY);

function collectBuildingImages(buildingFilenamePattern) {
  return Object.fromEntries(registeredBuildingFiles
    .filter(currentBuildingFile => buildingFilenamePattern.test(currentBuildingFile))
    .map(currentBuildingFile => [BUILDING_IMPORT_ROOT + currentBuildingFile, currentBuildingFile]));
}

const terrainSceneExports = `
  export * from './src/game/terrain/guardCenters.ts';
  export {MainScene} from './src/game/scenes/MainScene.ts';
  export {ACTOR_IDLE_TEXTURES} from './src/game/animation/idleActors.ts';
  export {DEFAULT_HUMAN_WALK_ASSET} from './src/game/animation/walkingActors.ts';
`;
const terrainSceneBanner = `
  import {createRequire} from 'node:module';
  const require = createRequire(process.cwd()+'/package.json');
  function testAssetGlob(currentAssetPatterns) {
    if (String(currentAssetPatterns).includes('guard-center-')) return ${JSON.stringify(collectBuildingImages(/^guard-center-.*-(main|v1)\.png$/))};
    if (String(currentAssetPatterns).includes('ward-tower-')) return ${JSON.stringify(collectBuildingImages(/^ward-tower-.*-main\.png$/))};
    return {};
  }
`;
const phaserSceneDouble = `
  // 브라우저 없이도 이동 표식과 장면 외곽선을 실제 Phaser와 같은 좌표로 계산한다.
  import Point from 'phaser/src/geom/point/Point.js';
  import Ellipse from 'phaser/src/geom/ellipse/Ellipse.js';
  export default {
    Scenes:{Events:{SHUTDOWN:'shutdown',DESTROY:'destroy'}},
    Core:{Events:{POST_RENDER:'postrender'}},
    Loader:{Events:{FILE_LOAD_ERROR:'loaderror',COMPLETE:'complete'}},
    Math:{Clamp:(currentZoomValue,minimumZoomValue,maximumZoomValue)=>Math.min(maximumZoomValue,Math.max(minimumZoomValue,currentZoomValue))},
    Scene:class {time={now:0};},
    GameObjects:{Image:class {static [Symbol.hasInstance](renderedObjectValue){return renderedObjectValue.type==='Image';}}},
    Geom:{Point,Ellipse}
  };
`;

const terrainSceneDependencies = {
  name:'terrain-scene-dependencies',
  setup(currentBuildContext) {
    currentBuildContext.onLoad({filter:/field-material-frames\.yaml$/},async ({path:materialFramePath})=>({
      contents:buildMaterialFrameModule(await readFile(materialFramePath,'utf8')),loader:'js',
    }));
    currentBuildContext.onResolve({filter:/i18n$/},()=>({path:'i18n',namespace:'locale-double'}));
    currentBuildContext.onLoad({filter:/.*/,namespace:'locale-double'},()=>({
      contents:'export const getLocale = () => "ko"; export const t = currentMessageKey => currentMessageKey;',
    }));
    currentBuildContext.onResolve({filter:/^phaser$/},()=>({path:'phaser',namespace:'phaser-double'}));
    currentBuildContext.onLoad({filter:/.*/,namespace:'phaser-double'},()=>({contents:phaserSceneDouble,resolveDir:process.cwd()}));
  },
};

// 장면별 대역을 먼저 적용하고 경비센터·결계탑 목록과 재질 프레임은 실제 파일에서 읽는다.
export async function loadTerrainTestScene(additionalScenePlugins = []) {
  const {outputFiles:sceneBundleFiles} = await build({
    stdin:{contents:terrainSceneExports,resolveDir:process.cwd()},
    bundle:true,write:false,platform:'node',format:'esm',
    banner:{js:terrainSceneBanner},
    loader:{'.yaml':'text','.webp':'empty','.png':'empty'},
    define:{'import.meta.glob':'testAssetGlob','import.meta.url':'"file:///test/scene.js"'},
    plugins:[...additionalScenePlugins,terrainSceneDependencies],
  });
  return import(`data:text/javascript;base64,${Buffer.from(sceneBundleFiles[0].text).toString('base64')}`);
}
