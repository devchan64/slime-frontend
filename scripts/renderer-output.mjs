import {spawnSync} from 'node:child_process';
import {readFile, readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const STAGING_ROOT = 'SLIME_RENDERER_STAGING_ROOT';

// 일괄 배포는 검증 전까지 전용 임시 디렉터리에만 쓴다. 기존 개별 빌드 경로도 유지한다.
export function rendererOutput(project, kind, version) {
  const root = process.env[STAGING_ROOT] || path.join(project, '.tmp');
  return path.join(root, kind, version);
}

// 좌표맵은 빌더가 변수명이나 객체 키를 축약해도 설치기가 실행 없이 대조할 수 있어야 한다.
const SHEET_DECLARATION = /^export const sheets=(.+);$/m;
const SHEET_BINDING = 'SLIME_RENDERER_SHEETS';

export function rendererSheetsPlugin() {
  return {
    name: 'renderer-sheets',
    async setup(context) {
      const file = new URL('../src/game/animation/ledger.generated.ts', import.meta.url);
      const source = await readFile(file, 'utf8');
      const declaration = source.match(SHEET_DECLARATION);
      if (!declaration) throw Error('렌더러 좌표맵 선언이 없습니다.');
      const sheets = JSON.parse(declaration[1]);
      context.initialOptions.banner = {js:`const ${SHEET_BINDING}=${JSON.stringify(sheets)};`};
      context.onLoad({filter:/[/\\]animation[/\\]ledger\.generated\.ts$/}, ({path: input}) => {
        if (input !== fileURLToPath(file)) return;
        return {loader:'ts', contents:source.replace(SHEET_DECLARATION, `export const sheets=${SHEET_BINDING};`)};
      });
    },
  };
}

// 배너까지 결합한 최종 모듈을 실행 없이 검사한다. 오류에 긴 좌표맵 원문을 남기지 않는다.
export async function verifyRendererModules(directory) {
  for (const name of await readdir(directory)) {
    if (!name.endsWith('.mjs')) continue;
    const result = spawnSync(process.execPath, ['--check', path.join(directory, name)], {encoding:'utf8'});
    if (result.error) throw result.error;
    if (result.status !== 0) throw Error(name + ' 문법 오류 ' + result.stderr.slice(-400));
  }
}
