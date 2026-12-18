// 에셋 경로와 렌더링 명칭은 유지하고 이전 플레이어 계약의 직접 참조를 검사한다.
import {readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve, relative} from 'node:path';

const frontendRootDirectory = fileURLToPath(new URL('../', import.meta.url));
const retiredContractPattern = /character_?(?:id|version)\b|\/v[12]\/characters?\b|character-reset\b|character_(?:creation|growth|loans|save_slots|restore_requests)\b/i;
const unexpectedSourceReferences = [];
for (const sourceDirectoryName of ['src', 'scripts']) {
  const currentSourceRoot = resolve(frontendRootDirectory, sourceDirectoryName);
  for (const currentSourceName of readdirSync(currentSourceRoot, {recursive:true})) {
    if (!/\.(?:[cm]?[jt]sx?|json|html|ya?ml)$/.test(currentSourceName)) continue;
    const currentSourcePath = resolve(currentSourceRoot, currentSourceName);
    if (currentSourcePath === fileURLToPath(import.meta.url)) continue;
    readFileSync(currentSourcePath, 'utf8').split('\n').forEach((sourceLine, lineIndex) => {
      const currentMatch = retiredContractPattern.exec(sourceLine);
      if (currentMatch) unexpectedSourceReferences.push(`${relative(frontendRootDirectory,currentSourcePath)}:${lineIndex+1} ${currentMatch[0]}`);
    });
  }
}
if (unexpectedSourceReferences.length) throw new Error('폐기된 플레이어 계약 참조\n'+unexpectedSourceReferences.join('\n'));
