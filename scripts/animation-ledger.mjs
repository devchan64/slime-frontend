import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';

const selected = new Map();
let versions;

// 잠금 파일의 논리 경로와 SHA로 불변 버전을 선택한다.
export function readAsset(root,path,hash){
  if(!path.endsWith('.animation.json'))return readFileSync(resolve(root,path));
  versions??=JSON.parse(execFileSync('python3',[resolve(root,'asset_service/animation_projection.py')],{maxBuffer:32*1024*1024}));
  const raw=versions[path]?.[hash];
  if(!raw)throw Error('원장 애니메이션 누락 '+path);
  selected.set(path,raw);
  return Buffer.from(raw);
}

export function sheetData(path){
  if(!selected.has(path))throw Error('잠금에서 찾을 수 없는 애니메이션 '+path);
  return JSON.parse(selected.get(path));
}

export function generateSheets(root,sources,fieldHeightPercent){
  const frontDistances={};
  for(const [prefix,source] of sources){
    if(source.frontDistance==null)continue;
    if(!Number.isFinite(source.frontDistance)||source.frontDistance<0)throw Error('전면 기준선 오류 '+prefix);
    const sheet=sheetData(prefix+'.animation.json');
    frontDistances[sheet.animationId+'@'+sheet.version]=source.frontDistance;
  }
  const file=resolve(root,'src/game/animation/ledger.generated.ts');
  const text='// prepare:sprite-assets로 생성한 로컬 빌드 입력\nexport const fieldActorHeightPercent = '+JSON.stringify(fieldHeightPercent)+';\nexport const sheets='+JSON.stringify(Object.fromEntries([...selected.keys()].sort().map(path=>[path,sheetData(path)])))+';\nexport const frontDistances: Readonly<Record<string, number | undefined>> = '+JSON.stringify(frontDistances)+';\n';
  if(!existsSync(file)||readFileSync(file,'utf8')!==text)writeFileSync(file,text);
}
