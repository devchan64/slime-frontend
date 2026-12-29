import {parseDocument} from 'yaml';

const GUARD_ID = /^[a-z][a-z0-9-]*$/;
const SHARED_GUARD_PATHS = new Map([
  ['wood', 'assets/buildings/guard-center-wood-v1.png'],
  ['red-tile', 'assets/buildings/guard-center-red-tile-v1.png'],
  ['teal', 'assets/buildings/guard-center-teal-v1.png'],
]);

// 기존 공용 외형은 도시별 전환이 끝날 때까지 같은 경로로 읽는다.
function guardCenterPath(style:string, cities:Record<string,string>) {
  if (!GUARD_ID.test(style)) throw Error('경비센터 외형 ID 오류');
  const sharedPath = SHARED_GUARD_PATHS.get(style);
  if (sharedPath) return sharedPath;
  if (cities[style] !== style) throw Error('경비센터 소유 도시 오류');
  return `assets/buildings/guard-center-${style}-main.png`;
}

type GuardCenterStyleRecord = {path:string;anchorX:number;anchorY:number;displayWidth:number;offsetX:number;offsetY:number};
export function parseGuardCenterCatalog(currentCatalogSource:string): {cities:Record<string,string>;styles:Record<string,GuardCenterStyleRecord>} {
  const currentYamlDocument = parseDocument(currentCatalogSource,{uniqueKeys:true});
  if(currentYamlDocument.errors.length) throw new Error('경비센터 YAML 구문 오류');
  const currentCatalogRecord = currentYamlDocument.toJS({maxAliasCount:0});
  if(!currentCatalogRecord || Object.keys(currentCatalogRecord).sort().join()!=='cities,schema_version,styles' || currentCatalogRecord.schema_version!==1) throw new Error('경비센터 카탈로그 형식 오류');
  for(const currentCollectionName of ['cities','styles']) if(!currentCatalogRecord[currentCollectionName] || typeof currentCatalogRecord[currentCollectionName]!=='object' || Array.isArray(currentCatalogRecord[currentCollectionName])) throw new Error('경비센터 목록 형식 오류');
  if(!Object.keys(currentCatalogRecord.styles).length) throw new Error('경비센터 외형 목록 오류');
  for(const [currentStyleName,currentStyleValue] of Object.entries(currentCatalogRecord.styles)) {
    const currentStyleRecord = currentStyleValue as GuardCenterStyleRecord;
    if(!currentStyleRecord || Object.keys(currentStyleRecord).sort().join()!=='anchorX,anchorY,displayWidth,offsetX,offsetY,path' || currentStyleRecord.path!==guardCenterPath(currentStyleName,currentCatalogRecord.cities)) throw new Error('경비센터 외형 필드 오류');
    for(const currentNumericField of ['anchorX','anchorY','displayWidth','offsetX','offsetY'] as const) if(!Number.isFinite(currentStyleRecord[currentNumericField])) throw new Error('경비센터 표시 수치 오류');
    if(currentStyleRecord.displayWidth<=0 || currentStyleRecord.anchorX<0 || currentStyleRecord.anchorX>1 || currentStyleRecord.anchorY<0 || currentStyleRecord.anchorY>1) throw new Error('경비센터 표시 범위 오류');
  }
  if(!Object.keys(currentCatalogRecord.cities).length) throw new Error('경비센터 도시 목록이 비었습니다.');
  for (const [city,style] of Object.entries(currentCatalogRecord.cities)) {
    if (!GUARD_ID.test(city) || typeof style !== 'string' || !Object.hasOwn(currentCatalogRecord.styles,style)) {
      throw Error('경비센터 도시 외형 오류');
    }
    if (!SHARED_GUARD_PATHS.has(style) && city !== style) throw Error('경비센터 소유 도시 오류');
  }
  return currentCatalogRecord;
}
