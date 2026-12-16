import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {parse} from 'yaml';
import {resolveBattleBackgroundId} from '../src/game/battle/battleBackgroundSelection.mjs';

const currentProjectRoot=fileURLToPath(new URL('../',import.meta.url));
// 새 복제본에서도 잠금을 갱신하지 않고 논리 시트를 복원한다.
execFileSync(process.execPath, ['scripts/prepare-map-assets.mjs','--sprites','--check'],
  {cwd:currentProjectRoot,stdio:'inherit'});
const currentPackage=JSON.parse(await readFile(new URL('../packages/battle-renderer/package.json',import.meta.url),'utf8'));
const currentOutputDirectory=path.join(currentProjectRoot,'.tmp/battle-renderer',currentPackage.version);
await mkdir(currentOutputDirectory,{recursive:true});
const currentOutputPath=path.join(currentOutputDirectory,'battle-renderer.mjs');
const assetsRoot=path.resolve(currentProjectRoot,'../slime-assets/assets');
const mapIndex=parse(await readFile(path.join(assetsRoot,'maps/field_tiles/index.yaml'),'utf8'));
const backgroundFiles=await readdir(path.join(assetsRoot,'backgrounds/battle'));
const availableIds=new Set(backgroundFiles.filter(name=>name.endsWith('-v1.png')).map(name=>name.slice(0,-'-v1.png'.length)));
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
await build({entryPoints:[path.join(currentProjectRoot,'packages/battle-renderer/index.ts')],outfile:currentOutputPath,bundle:true,format:'esm',platform:'browser',target:'es2022',loader:{'.yaml':'text'},plugins:[catalogPlugin],legalComments:'eof'});
const currentHash=createHash('sha256').update(await readFile(currentOutputPath)).digest('hex');
await writeFile(path.join(currentOutputDirectory,'manifest.yaml'),`package: '@slime/battle-renderer'\nversion: '${currentPackage.version}'\nsource_repository: slime-frontend\nsource_path: packages/battle-renderer\nfiles:\n  battle-renderer.mjs: ${currentHash}\n`);
console.log(`전투 렌더러 빌드 완료: ${currentOutputDirectory}`);
