import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseDocument} from 'yaml';

const serviceRoot=fileURLToPath(new URL('../../slime-assets/',import.meta.url));
const cachedCatalogs=new Map();

// 매니페스트가 바뀌면 소유자별 등록 정보를 다시 조합한다. 중간 파일은 만들지 않는다.
export function assetCatalog(root){
  const generation=readFileSync(resolve(root,'ledger/manifest.yaml'),'utf8');
  const manifestDocument=parseDocument(generation,{uniqueKeys:true});
  if(manifestDocument.errors.length)throw manifestDocument.errors[0];
  const manifestRecord=manifestDocument.toJS({maxAliasCount:0});
  if(!manifestRecord || typeof manifestRecord!=='object' || !manifestRecord.tables || typeof manifestRecord.tables!=='object')throw Error('에셋 원장 매니페스트 계약 오류');
  if(!manifestRecord.tables.asset_registrations)throw Error('에셋 등록 테이블 누락');
  const previous=cachedCatalogs.get(root);
  if(previous?.generation===generation)return previous.catalog;
  const catalog=JSON.parse(execFileSync('python3',['-m','asset_service.registrations',resolve(root)],{
    cwd:serviceRoot,maxBuffer:32*1024*1024,encoding:'utf8',
  }));
  cachedCatalogs.set(root,{generation,catalog});
  return catalog;
}
