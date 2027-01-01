import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {readFile,readdir} from 'node:fs/promises';
import {rendererOutput, rendererSheetsPlugin, verifyRendererModules} from './renderer-output.mjs';
import {buildRenderer} from '@slime/engine/renderers';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {parse} from 'yaml';
import {resolveBattleBackgroundId} from '../src/game/battle/battleBackgroundSelection.mjs';

const currentProjectRoot=fileURLToPath(new URL('../',import.meta.url));
// 새 복제본에서도 잠금을 갱신하지 않고 논리 시트를 복원한다.
execFileSync(process.execPath, ['scripts/prepare-map-assets.mjs','--sprites','--check'],
  {cwd:currentProjectRoot,stdio:'inherit'});
const currentPackage=JSON.parse(await readFile(new URL('../packages/battle-renderer/package.json',import.meta.url),'utf8'));
const currentOutputDirectory=rendererOutput(currentProjectRoot,'battle-renderer',currentPackage.version);
const assetsRoot=path.resolve(currentProjectRoot,'../slime-assets/assets');
const mapIndex=parse(await readFile(path.join(assetsRoot,'maps/field_tiles/index.yaml'),'utf8'));
const backgroundFiles=await readdir(path.join(assetsRoot,'backgrounds/battle'));
const actionSuffix = '-main.png';
const availableIds=new Set(backgroundFiles.filter(name=>name.endsWith(actionSuffix)).map(name=>name.slice(0,-actionSuffix.length)));
if(!availableIds.has('forest-clearing'))throw Error('기본 전투 배경이 없습니다.');
const options=await Promise.all(Object.keys(mapIndex.data.includes.maps).map(async id=>{
 const record=parse(await readFile(path.join(assetsRoot,'maps/map_names',id+'.yaml'),'utf8'));
 if(typeof record?.data?.ko!=='string'||!record.data.ko)throw Error('맵 이름이 없습니다: '+id);
 return {id,label:record.data.ko,imageId:resolveBattleBackgroundId(id,availableIds)};
}));
const catalogPlugin={name:'battle-background-catalog',setup(buildContext){
 buildContext.onResolve({filter:/^virtual:battle-background-catalog$/},()=>({path:'catalog',namespace:'battle-background-catalog'}));
 buildContext.onLoad({filter:/.*/,namespace:'battle-background-catalog'},()=>({contents:'export const BATTLE_BACKGROUND_OPTIONS='+JSON.stringify(options)+';',loader:'js'}));
}};
await buildRenderer({
  build, kind:'battle', version:currentPackage.version, output:currentOutputDirectory,
  entries:{
    'battle-renderer.mjs':{entry:path.join(currentProjectRoot,'packages/battle-renderer/index.ts'),
      loader:{'.yaml':'text'},plugins:[rendererSheetsPlugin(), catalogPlugin]},
  },
});
await verifyRendererModules(currentOutputDirectory);
console.log('전투 렌더러 빌드 완료:',currentOutputDirectory);
