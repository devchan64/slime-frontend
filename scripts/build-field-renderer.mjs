import {execFileSync} from 'node:child_process';
import {buildAssetListModule,buildMaterialFrameModule} from './asset-list-module.mjs';
import {build} from 'esbuild';
import {readFile,readdir} from 'node:fs/promises';
import {rendererOutput, rendererSheetsPlugin, verifyRendererModules} from './renderer-output.mjs';
import {buildRenderer} from '@slime/engine/renderers';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const currentProjectRoot=fileURLToPath(new URL('../',import.meta.url));
// 새 복제본에서도 잠금을 갱신하지 않고 논리 시트를 복원한다.
execFileSync(process.execPath, ['scripts/prepare-map-assets.mjs','--sprites','--check'],
  {cwd:currentProjectRoot,stdio:'inherit'});
const currentPackageRecord=JSON.parse(await readFile(new URL('../packages/field-renderer/package.json',import.meta.url),'utf8'));
const currentOutputDirectory=rendererOutput(currentProjectRoot,'field-renderer',currentPackageRecord.version);
/** 엔진은 공유하고, 이미지 경로·번역 원문은 빌드 단계에서 고정한다. */
function createSharedRuntimePlugin(){
 return {name:'shared-runtime-assets',setup(currentBuildContext){
  currentBuildContext.onLoad({filter:/\.asset-list\.yaml$/},async currentModuleArguments=>({contents:buildAssetListModule(await readFile(currentModuleArguments.path,'utf8'),path.resolve(currentProjectRoot,'../slime-assets')),loader:'js'}));
  currentBuildContext.onLoad({filter:/field-material-frames\.yaml$/},async currentModuleArguments=>({contents:buildMaterialFrameModule(await readFile(currentModuleArguments.path,'utf8')),loader:'js'}));
  currentBuildContext.onResolve({filter:/^phaser$/},()=>({path:'shared-phaser',namespace:'shared-phaser'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'shared-phaser'},()=>({contents:"import * as Phaser from './phaser.mjs'; export default Phaser;",loader:'js'}));
  currentBuildContext.onResolve({filter:/^\.\/phaser\.mjs$/},()=>({path:'./phaser.mjs',external:true}));
  currentBuildContext.onLoad({filter:/[\/]i18n[\/]index\.ts$/},async currentSourceArguments=>{
   const currentLocaleSources={};
   for(const currentLocaleName of ['ko','en']){
    const currentLocaleDirectory=path.join(path.dirname(currentSourceArguments.path),'locales',currentLocaleName);
    for(const currentLocaleFile of await readdir(currentLocaleDirectory)){
     if(currentLocaleFile.endsWith('.yaml'))currentLocaleSources[`./locales/${currentLocaleName}/${currentLocaleFile}`]=await readFile(path.join(currentLocaleDirectory,currentLocaleFile),'utf8');
    }
   }
   const currentSourceText=await readFile(currentSourceArguments.path,'utf8');
   const currentGlobExpression="import.meta.glob('./locales/*/*.yaml', { query: '?raw', import: 'default', eager: true })";
   if(!currentSourceText.includes(currentGlobExpression))throw Error('번역 카탈로그 빌드 계약이 변경되었습니다.');
   return {contents:currentSourceText.replace(currentGlobExpression,JSON.stringify(currentLocaleSources)),loader:'ts',resolveDir:path.dirname(currentSourceArguments.path)};
  });
  currentBuildContext.onLoad({filter:/\.(?:png|webp)$/},currentSourceArguments=>{
   const currentAssetSuffix=currentSourceArguments.path.split('/slime-assets/assets/')[1];
   if(!currentAssetSuffix)throw Error('등록 에셋 저장소 밖의 이미지입니다: '+currentSourceArguments.path);
   return {contents:'export default '+JSON.stringify('assets/'+currentAssetSuffix),loader:'js'};
  });
 }};
}

await buildRenderer({
  build, kind:'field', version:currentPackageRecord.version, output:currentOutputDirectory,
  entries:{
    'field-renderer.mjs':{entry:path.join(currentProjectRoot,'packages/field-renderer/field-renderer.mjs')},
    'town-renderer.mjs':{entry:path.join(currentProjectRoot,'packages/field-renderer/town-renderer.ts'), plugins:[rendererSheetsPlugin(), createSharedRuntimePlugin()]},
    'game-render-profile.mjs':{entry:path.join(currentProjectRoot,'packages/field-renderer/game-render-profile.ts')},
  },
});
await verifyRendererModules(currentOutputDirectory);
console.log('필드 렌더러 빌드 완료:',currentOutputDirectory);
