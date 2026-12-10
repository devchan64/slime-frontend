import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const previewDataPath = fileURLToPath(new URL('../src/dev/community-battlefield.json', import.meta.url));

export function prepareBattlefieldPreviewData() {
  JSON.parse(readFileSync(previewDataPath, 'utf8'));
  return previewDataPath;
}

export function createBattlefieldPreviewPlugin() {
  return {
    name: 'local-battlefield-preview-data',
    enforce: 'pre',
    resolveId(source) {
      if (source === '../src/dev/community-battlefield.json') return prepareBattlefieldPreviewData();
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) prepareBattlefieldPreviewData();
