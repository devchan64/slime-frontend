import {build} from 'esbuild';
import {parse} from 'yaml';
import {createHash} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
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

test('운영 CSS와 배포 라이선스는 동일 공급 버전의 v1 등록 및 잠금 경로를 사용한다', async () => {
  const officialFontBundle = await build({
    entryPoints: ['src/ui/design-system/official-fonts.css'], bundle: true, write: false, metafile: true,
    loader: {'.woff': 'file', '.woff2': 'file'}, outdir: 'dist',
  });
  const bundledFontInputs = Object.keys(officialFontBundle.metafile.inputs).filter(inputFilePath => /\.woff2?$/.test(inputFilePath));
  const registeredFontAssets = assetCatalog('../slime-assets').assets.filter(currentFontAsset =>
    currentFontAsset.managementId.startsWith('ui.font.') && !currentFontAsset.source.lifecycle_status);
  const lockedInterfaceFiles = parse(readFileSync('ui-assets.lock.yaml', 'utf8')).files;
  for (const [fontFamilyIdentifier, expectedSupplierVersion, logicalFontFilename] of [
    ['pretendard', '1.3.9', 'pretendard-variable-v1.woff2'],
    ['noto-serif-kr', '5.3.2', 'noto-serif-kr-korean-600-v1.woff'],
  ]) {
    for (const [fontAssetRole, logicalAssetPath] of [
      ['webfont', 'assets/ui/fonts/' + logicalFontFilename],
      ['license', 'assets/ui/web-public/licenses/fonts/' + fontFamilyIdentifier + '-v1.txt'],
    ]) {
      const matchingFontAssets = registeredFontAssets.filter(currentFontAsset =>
        currentFontAsset.managementId === 'ui.font.' + fontFamilyIdentifier + '.' + fontAssetRole);
      assert.equal(matchingFontAssets.length, 1);
      const [registeredFontAsset] = matchingFontAssets;
      assert.equal(registeredFontAsset.version, 'v1');
      assert.equal(registeredFontAsset.source.upstream_version, expectedSupplierVersion);
      const originalAssetPath = join('../slime-assets', registeredFontAsset.path);
      if (fontAssetRole === 'webfont') assert.ok(bundledFontInputs.includes(originalAssetPath));
      else assert.equal(registeredFontAsset.path, 'assets/ui/web-public/licenses/fonts/' + fontFamilyIdentifier + '.txt');
      assert.equal(createHash('sha256').update(readFileSync(originalAssetPath)).digest('hex'), registeredFontAsset.sha256);
      assert.deepEqual(lockedInterfaceFiles.filter(currentLockEntry =>
        currentLockEntry.path === logicalAssetPath || currentLockEntry.source_path === registeredFontAsset.path),
      [{path: logicalAssetPath, source_path: registeredFontAsset.path, sha256: registeredFontAsset.sha256}]);
    }
  }
});
