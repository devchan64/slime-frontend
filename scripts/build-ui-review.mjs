import {createBattlefieldPreviewPlugin} from './battlefield-preview-data.mjs';
import {createAssetListPlugin} from './asset-list-module.mjs';
import {build as buildReviewBundle} from 'vite';
import {readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync} from 'node:fs';
import {resolve as resolveReviewPath, relative as relativeReviewPath} from 'node:path';
import {createHash as createReviewHash} from 'node:crypto';
import {parseDocument as parseYamlDocument} from 'yaml';

const reviewProjectRoot=process.cwd();
const reviewStartedTime=new Date().toISOString();
const reviewTimeParts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date()).replace(' ','_').replaceAll(':','-');
mkdirSync(resolveReviewPath('.tmp'),{recursive:true});
const reviewOutputRoot=resolveReviewPath(mkdtempSync(resolveReviewPath('.tmp',reviewTimeParts+'-')),'ui-review');
const reviewCatalogDocument=parseYamlDocument(readFileSync('review/catalog.yaml','utf8'),{uniqueKeys:true});
if(reviewCatalogDocument.errors.length)throw new Error(reviewCatalogDocument.errors.map(currentYamlError=>currentYamlError.message).join('\n'));
const reviewCatalogValue=reviewCatalogDocument.toJS();
const reviewPageFields=['id','label','path'];
if(!reviewCatalogValue||Object.keys(reviewCatalogValue).sort().join()!=='pages,schemaVersion'||reviewCatalogValue.schemaVersion!==1||!Array.isArray(reviewCatalogValue.pages)||!reviewCatalogValue.pages.length)throw new Error('검수 카탈로그 형식 오류');
const reviewUniqueIdentifiers=new Set();
for(const currentReviewPage of reviewCatalogValue.pages){
 if(Object.keys(currentReviewPage).sort().join()!==reviewPageFields.sort().join()||reviewPageFields.some(currentFieldName=>typeof currentReviewPage[currentFieldName]!=='string'||!currentReviewPage[currentFieldName].trim())||!/^[a-z][a-z0-9-]+$/.test(currentReviewPage.id)||reviewUniqueIdentifiers.has(currentReviewPage.id)||!/^review\/[a-z-]+\.html(?:\?[a-zA-Z0-9_=&%-]+)?$/.test(currentReviewPage.path))throw new Error('검수 항목 형식 또는 ID 오류');
 reviewUniqueIdentifiers.add(currentReviewPage.id);
}
mkdirSync(reviewOutputRoot,{recursive:true});
console.log(`${reviewStartedTime}/ui-review/build ${reviewOutputRoot}`);
const currentReviewBuild=await buildReviewBundle({configFile:false,plugins:[createBattlefieldPreviewPlugin(),createAssetListPlugin()],base:'./',publicDir:false,esbuild:{jsx:'automatic',jsxImportSource:'preact'},build:{outDir:reviewOutputRoot,emptyOutDir:false,rollupOptions:{preserveEntrySignatures:'strict',input:['review/design-system.html','review/battlefield-preview.html','review/design-system-native.ts','review/battlefield-native.ts'].map(currentEntryPath=>resolveReviewPath(currentEntryPath))}}});
function collectReviewFiles(currentDirectoryPath){
 return readdirSync(currentDirectoryPath,{withFileTypes:true}).flatMap(currentDirectoryEntry=>{
 const currentAbsolutePath=resolveReviewPath(currentDirectoryPath,currentDirectoryEntry.name);
 return currentDirectoryEntry.isDirectory()?collectReviewFiles(currentAbsolutePath):[{path:relativeReviewPath(reviewOutputRoot,currentAbsolutePath),sha256:createReviewHash('sha256').update(readFileSync(currentAbsolutePath)).digest('hex')}];
 });
}
const reviewSourceCommit=process.env.UI_REVIEW_SOURCE_COMMIT;
if(!/^[a-f0-9]{40}$/.test(reviewSourceCommit??''))throw new Error('검수 빌드 Git 커밋을 확인할 수 없습니다.');
const currentNativeEntry=currentReviewBuild.output.find(currentOutputChunk=>currentOutputChunk.type==='chunk'&&currentOutputChunk.facadeModuleId===resolveReviewPath('review/design-system-native.ts'));
if(!currentNativeEntry)throw new Error('디자인 시스템 직접 마운트 모듈이 없습니다.');
const currentBattleEntry=currentReviewBuild.output.find(currentOutputChunk=>currentOutputChunk.type==='chunk'&&currentOutputChunk.facadeModuleId===resolveReviewPath('review/battlefield-native.ts'));
if(!currentBattleEntry)throw new Error('전장 직접 마운트 모듈이 없습니다.');
const reviewManifestValue={schemaVersion:2,componentModules:{'design-system':currentNativeEntry.fileName,'battlefield-layout':currentBattleEntry.fileName},kind:'slime-ui-review',sourceCommit:reviewSourceCommit,sourceDirty:process.env.UI_REVIEW_SOURCE_DIRTY==='true',createdAt:reviewStartedTime,pages:reviewCatalogValue.pages,files:collectReviewFiles(reviewOutputRoot)};
writeFileSync(resolveReviewPath(reviewOutputRoot,'manifest.json'),JSON.stringify(reviewManifestValue,null,2)+'\n');
console.log(`${new Date().toISOString()}/ui-review/complete ${reviewOutputRoot}`);
