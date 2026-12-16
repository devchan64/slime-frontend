import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {assetCatalog} from '../scripts/asset-catalog.mjs';

test('등록 테이블 누락과 중복 키를 거절한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'slime-asset-catalog-'));
  try {
    mkdirSync(join(root, 'ledger'));
    for (const text of ['tables: {}', 'tables: {}\ntables: {}']) {
      writeFileSync(join(root, 'ledger/manifest.yaml'), text);
      assert.throws(() => assetCatalog(root));
    }
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});
