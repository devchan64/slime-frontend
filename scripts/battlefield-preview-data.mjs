import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, renameSync, rmSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const frontendProjectRoot = fileURLToPath(new URL('../', import.meta.url));
const backendProjectRoot = fileURLToPath(new URL('../../slime-backend/', import.meta.url));
const previewDataPath = join(frontendProjectRoot, 'src/dev/battlefield-fixtures.json');

export function prepareBattlefieldPreviewData(forcePreviewRefresh = false) {
  if (!forcePreviewRefresh && existsSync(previewDataPath)) return previewDataPath;
  mkdirSync(dirname(previewDataPath), {recursive: true});
  const temporaryPreviewDirectory = mkdtempSync(join(dirname(previewDataPath), '.preview-'));
  const temporaryPreviewPath = join(temporaryPreviewDirectory, 'fixtures.json');
  try {
    execFileSync(process.env.PYTHON || join(backendProjectRoot, '.venv/bin/python'),
      ['-m', 'scripts.export_battlefield_preview', '--output', temporaryPreviewPath],
      {cwd: backendProjectRoot, stdio: 'inherit'});
    renameSync(temporaryPreviewPath, previewDataPath);
  } finally {
    rmSync(temporaryPreviewDirectory, {recursive: true, force: true});
  }
  return previewDataPath;
}

export function createBattlefieldPreviewPlugin() {
  return {
    name: 'local-battlefield-preview-data',
    enforce: 'pre',
    resolveId(source) {
      if (source === '../src/dev/battlefield-fixtures.json') return prepareBattlefieldPreviewData();
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) prepareBattlefieldPreviewData(true);
