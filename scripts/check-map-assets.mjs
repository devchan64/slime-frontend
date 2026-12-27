import {assetCatalog} from './asset-catalog.mjs';
import {readAsset} from './animation-ledger.mjs';
import { loadBillboardCatalogRecord } from './billboard-catalog.mjs';
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { parseDocument } from 'yaml';
import { createBillboardCategoryMap, readPngSourceDimensions, validateMapSpriteDimensions } from './map-sprite-dimensions.mjs';
import { MAP_ASSET_REPOSITORY, RETIRED_ASSET_STATUS } from './map-asset-codes.mjs';


const frontendRootDirectory = fileURLToPath(new URL('../', import.meta.url));
const interfaceAssetsSelected = process.argv.includes('--ui');
const spriteAssetsSelected = process.argv.includes('--sprites');
const selectedLogArea = interfaceAssetsSelected ? 'ui-assets' : spriteAssetsSelected ? 'sprite-assets' : 'map-assets';
const selectedLockFilename = interfaceAssetsSelected ? 'ui-assets.lock.yaml' : spriteAssetsSelected ? 'sprite-assets.lock.yaml' : 'map-assets.lock.yaml';
const selectedSourceDirectory = interfaceAssetsSelected ? 'assets/ui' : spriteAssetsSelected ? 'assets' : 'assets/tiles';
const allowedTargetPattern = interfaceAssetsSelected ? /^assets\/ui\/[\w./-]+$/ : spriteAssetsSelected ? /^(?:assets\/(characters|effects|monsters|structures)\/[\w./-]+|assets\/maps\/sprite-display-properties\.yaml)$/ : /^assets\/(terrain|world|backgrounds)\/[\w./-]+$/;
const allowedSourcePattern = interfaceAssetsSelected ? /^assets\/ui\/[\w./-]+$/ : spriteAssetsSelected ? /^(?:assets\/(characters\/[\w-]+\/(animations|emotion-cutins)|sprites\/(effects|monsters|structures)|billboards|buildings)\/[\w./-]+|assets\/maps\/sprite-display-properties\.yaml)$/ : /^assets\/(tiles\/(terrain|buildings|decals)|backgrounds)\/[\w./-]+$/;

const assetLockDocument = parseDocument(readFileSync(resolve(frontendRootDirectory, selectedLockFilename), 'utf8'), { uniqueKeys: true });
if (assetLockDocument.errors.length) throw assetLockDocument.errors[0];
const assetLockRecord = assetLockDocument.toJS();
if (assetLockRecord.schema_version !== 1 || assetLockRecord.repository !== MAP_ASSET_REPOSITORY || !Array.isArray(assetLockRecord.files)
    || Object.keys(assetLockRecord).sort().join() !== 'files,repository,schema_version') throw new Error('에셋 잠금 파일 계약 오류');
const assetRepositoryDirectory = resolve(frontendRootDirectory, '../slime-assets');
const assetRegistryRecord = assetCatalog(assetRepositoryDirectory);
if (assetRegistryRecord.schema_version !== 1 || !Array.isArray(assetRegistryRecord.assets)) throw new Error('에셋 등록부 계약 오류');
const registeredSourceAssets = new Map(assetRegistryRecord.assets.map(currentAssetRecord => [currentAssetRecord.path, currentAssetRecord]));
const billboardCatalogDocument = spriteAssetsSelected ? loadBillboardCatalogRecord(assetRepositoryDirectory) : null;
const billboardCategoryRecords = billboardCatalogDocument ? createBillboardCategoryMap(billboardCatalogDocument) : new Map();
  function readLockedAnimationMetadata(currentAssetPath) {
    const currentMetadataPath = currentAssetPath.replace(/\.png$/, '.animation.json');
    const currentMetadataLock = assetLockRecord.files.find(currentLockRecord => currentLockRecord.source_path === currentMetadataPath);
    if (!currentMetadataLock) return undefined;
    const currentMetadataRegistry = registeredSourceAssets.get(currentMetadataPath);
    const currentMetadataBytes = readAsset(assetRepositoryDirectory,currentMetadataPath,currentMetadataLock.sha256);
    if (!currentMetadataRegistry || currentMetadataRegistry.sha256 !== currentMetadataLock.sha256 || createHash('sha256').update(currentMetadataBytes).digest('hex') !== currentMetadataLock.sha256) throw Error(`애니메이션 메타데이터 해시 불일치: ${currentMetadataPath}`);
    return JSON.parse(currentMetadataBytes.toString('utf8'));
  }

const registeredAssetPaths = new Set();
for (const currentAssetRecord of assetLockRecord.files) {
  if (Object.keys(currentAssetRecord).sort().join() !== 'path,sha256,source_path'
      || typeof currentAssetRecord.path !== 'string' || typeof currentAssetRecord.source_path !== 'string'
      || !allowedTargetPattern.test(currentAssetRecord.path)
      || currentAssetRecord.path.split('/').includes('..')
      || !allowedSourcePattern.test(currentAssetRecord.source_path)
      || currentAssetRecord.source_path.split('/').includes('..')
      || !/^[a-f0-9]{64}$/.test(currentAssetRecord.sha256) || registeredAssetPaths.has(currentAssetRecord.path)) throw new Error('에셋 항목 계약 오류');
  registeredAssetPaths.add(currentAssetRecord.path);
  const currentRegistryAsset = registeredSourceAssets.get(currentAssetRecord.source_path);
  if (spriteAssetsSelected && currentRegistryAsset?.source?.lifecycle_status === RETIRED_ASSET_STATUS) throw Error(`폐기된 스프라이트 잠금: ${currentRegistryAsset.path}`);
  const currentSourceBytes = readAsset(assetRepositoryDirectory,currentAssetRecord.source_path,currentAssetRecord.sha256);
  const currentAssetDigest = createHash('sha256').update(currentSourceBytes).digest('hex');
  if (currentAssetDigest !== currentAssetRecord.sha256) throw new Error(`slime-assets 원본 해시 불일치: ${currentAssetRecord.path}`);
  if (spriteAssetsSelected && /\.png$/.test(currentAssetRecord.source_path) && (currentAssetRecord.source_path.startsWith('assets/billboards/') || currentAssetRecord.source_path.startsWith('assets/buildings/'))) {
    if (!currentRegistryAsset || currentRegistryAsset.sha256 !== currentAssetRecord.sha256) throw new Error(`스프라이트 등록·잠금 불일치: ${currentAssetRecord.source_path}`);
    const currentImageDimensions = readPngSourceDimensions(currentSourceBytes);
    if (currentRegistryAsset.width !== currentImageDimensions.width || currentRegistryAsset.height !== currentImageDimensions.height) throw new Error(`스프라이트 등록 크기 불일치: ${currentAssetRecord.source_path}`);
    const currentTextureKey = currentAssetRecord.source_path.slice('assets/billboards/'.length, -'.png'.length);
    validateMapSpriteDimensions(currentRegistryAsset, currentImageDimensions, billboardCategoryRecords.get(currentTextureKey), readLockedAnimationMetadata(currentRegistryAsset.path));
  }
}
if (interfaceAssetsSelected) {
  const bagIconDirectory = 'assets/ui/bag-icons/active';
  for (const iconFile of readdirSync(resolve(assetRepositoryDirectory,bagIconDirectory))) {
    const iconPath = bagIconDirectory+'/'+iconFile;
    const registryEntry = registeredSourceAssets.get(iconPath);
    const lockEntry = assetLockRecord.files.find(entry=>entry.source_path===iconPath && entry.path===iconPath);
    if (!registryEntry || !lockEntry || registryEntry.sha256!==lockEntry.sha256)
      throw Error(`가방 아이콘 등록부·잠금 목록 불일치: ${iconPath}`);
  }
}
if (spriteAssetsSelected) {
  const lockedSources = new Map(assetLockRecord.files.map(entry => [entry.source_path, entry.sha256]));
  for (const currentRegistryAsset of registeredSourceAssets.values()) {
    if (typeof currentRegistryAsset.path !== 'string' || !/\.png$/.test(currentRegistryAsset.path) || !(currentRegistryAsset.path.startsWith('assets/billboards/') || currentRegistryAsset.path.startsWith('assets/buildings/'))) continue;
    const canonicalPath = currentRegistryAsset.source?.canonical_path;
    if (canonicalPath && currentRegistryAsset.source.lifecycle_status === RETIRED_ASSET_STATUS) {
      const active = registeredSourceAssets.get(canonicalPath);
      if (!active || active.source.lifecycle_status === RETIRED_ASSET_STATUS || !['main','v1'].includes(active.version)
          || active.sha256 !== currentRegistryAsset.sha256 || lockedSources.get(canonicalPath) !== active.sha256
          || active.width !== currentRegistryAsset.width || active.height !== currentRegistryAsset.height) {
        throw new Error(`보관된 스프라이트와 채택본 등록·잠금 불일치: ${currentRegistryAsset.path}`);
      }
      // 위 잠금 검사에서 동일한 원본의 바이트와 규격을 확인했다.
      continue;
    }
    const currentSourceBytes = readFileSync(resolve(assetRepositoryDirectory, currentRegistryAsset.path));
    const currentImageDimensions = readPngSourceDimensions(currentSourceBytes);
    if (currentRegistryAsset.width !== currentImageDimensions.width || currentRegistryAsset.height !== currentImageDimensions.height) throw new Error(`스프라이트 등록 크기 불일치: ${currentRegistryAsset.path}`);
    const currentTextureKey = currentRegistryAsset.path.slice('assets/billboards/'.length, -'.png'.length);
    validateMapSpriteDimensions(currentRegistryAsset, currentImageDimensions, billboardCategoryRecords.get(currentTextureKey), readLockedAnimationMetadata(currentRegistryAsset.path));
  }
}
console.log(`${new Date().toISOString()}/${selectedLogArea}/complete ${registeredAssetPaths.size}개 원본 검증 완료`);
