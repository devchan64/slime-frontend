import {assetCatalog} from './asset-catalog.mjs';
import {readAsset,generateSheets} from './animation-ledger.mjs';
import {loadActorLedger} from './actor-ledger.mjs';
import {preparePlayerCatalog} from './actor-registration.mjs';
import {prepareMonsterActorModules} from './monster-actor-catalog.mjs';
import {prepareStoryActorModule,prepareCompanionBattleCatalog} from './story-actor-catalog.mjs';
import { loadBillboardCatalogRecord } from './billboard-catalog.mjs';
import { readFileSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve, sep } from 'node:path';
import { HUMAN_BODY_HEIGHT } from '../packages/field-renderer/render-constants.mjs';
import { parseDocument } from 'yaml';
import { createBillboardCategoryMap, readPngSourceDimensions, validateMapSpriteDimensions } from './map-sprite-dimensions.mjs';

const frontendRootDirectory = fileURLToPath(new URL('../', import.meta.url));
const interfaceAssetsSelected = process.argv.includes('--ui');
const spriteAssetsSelected = process.argv.includes('--sprites');
const selectedLogArea = interfaceAssetsSelected ? 'ui-assets' : spriteAssetsSelected ? 'sprite-assets' : 'map-assets';
const selectedLockFilename = interfaceAssetsSelected ? 'ui-assets.lock.yaml' : spriteAssetsSelected ? 'sprite-assets.lock.yaml' : 'map-assets.lock.yaml';
const selectedSourceDirectory = interfaceAssetsSelected ? 'assets/ui' : spriteAssetsSelected ? 'assets/sprites' : 'assets/tiles';
const allowedTargetPattern = interfaceAssetsSelected ? /^assets\/ui\/[\w./-]+$/ : spriteAssetsSelected ? /^(?:assets\/(characters|effects|monsters|structures)\/[\w./-]+|assets\/maps\/sprite-display-properties\.yaml)$/ : /^assets\/(terrain|world|backgrounds)\/[\w./-]+$/;
const allowedSourcePattern = interfaceAssetsSelected ? /^assets\/ui\/[\w./-]+$/ : spriteAssetsSelected ? /^(?:assets\/characters\/field-heights-v[1-9]\d*\.yaml|assets\/(characters\/[\w-]+\/(animations|emotion-cutins)|sprites\/(effects|monsters|structures)|billboards|buildings)\/[\w./-]+|assets\/maps\/sprite-display-properties\.yaml)$/ : /^assets\/(tiles\/(terrain|buildings|decals)|backgrounds)\/[\w./-]+$/;

const assetRepositoryDirectory = realpathSync(resolve(frontendRootDirectory, '../slime-assets'));
function readUniqueDocument(documentFilePath) {
  const parsedYamlDocument = parseDocument(readFileSync(documentFilePath, 'utf8'), { uniqueKeys: true });
  if (parsedYamlDocument.errors.length) throw parsedYamlDocument.errors[0];
  return parsedYamlDocument.toJS({ maxAliasCount: 0 });
}
try {
  console.log(`${new Date().toISOString()}/${selectedLogArea}/start 원본 ${assetRepositoryDirectory}`);
  const assetRegistryRecord = assetCatalog(assetRepositoryDirectory);
  const assetLockRecord = readUniqueDocument(resolve(frontendRootDirectory, selectedLockFilename));
  if (assetRegistryRecord.schema_version !== 1 || Object.keys(assetRegistryRecord).sort().join() !== 'assets,schema_version' || !Array.isArray(assetRegistryRecord.assets)) throw Error('에셋 등록부 계약 오류');
  if (assetLockRecord.schema_version !== 1 || assetLockRecord.repository !== 'slime-assets' || Object.keys(assetLockRecord).sort().join() !== 'files,repository,schema_version' || !Array.isArray(assetLockRecord.files)) throw Error('에셋 잠금 계약 오류');
  const registeredSourcePaths = new Map();
  const registeredVersionPairs = new Set();
  const allowedRegistryFields = new Set(['managementId', 'version', 'path', 'sha256', 'source', 'frontend_path', 'name', 'width', 'height', 'license']);
  for (const currentAssetRecord of assetRegistryRecord.assets) {
    if (!currentAssetRecord || Object.keys(currentAssetRecord).some(currentFieldName => !allowedRegistryFields.has(currentFieldName)) || ['managementId','version','path','sha256'].some(currentFieldName => typeof currentAssetRecord[currentFieldName] !== 'string' || !currentAssetRecord[currentFieldName]) || !currentAssetRecord.source || typeof currentAssetRecord.source !== 'object') throw Error('에셋 항목 계약 오류');
    const currentVersionPair = JSON.stringify([currentAssetRecord.managementId, currentAssetRecord.version]);
    if (registeredSourcePaths.has(currentAssetRecord.path) || registeredVersionPairs.has(currentVersionPair)) throw Error('에셋 경로 또는 ID·버전 중복');
    registeredSourcePaths.set(currentAssetRecord.path, currentAssetRecord);
    registeredVersionPairs.add(currentVersionPair);
  }
  const billboardCatalogRecord = spriteAssetsSelected ? loadBillboardCatalogRecord(assetRepositoryDirectory) : null;
  const billboardCategoryRecords = billboardCatalogRecord ? createBillboardCategoryMap(billboardCatalogRecord) : new Map();
  // 잠금 목록에 채택된 애니메이션만 프레임 단위 크기 계약을 적용한다.
  function readLockedAnimationMetadata(currentAssetPath) {
    const currentMetadataPath = currentAssetPath.replace(/\.png$/, '.animation.json');
    const currentMetadataLock = assetLockRecord.files.find(currentLockRecord => currentLockRecord.source_path === currentMetadataPath);
    if (!currentMetadataLock) return undefined;
    const currentMetadataRegistry = registeredSourcePaths.get(currentMetadataPath);
    const currentMetadataBytes = readAsset(assetRepositoryDirectory,currentMetadataPath,currentMetadataLock.sha256);
    if (!currentMetadataRegistry || currentMetadataRegistry.sha256 !== currentMetadataLock.sha256 || createHash('sha256').update(currentMetadataBytes).digest('hex') !== currentMetadataLock.sha256) throw Error(`애니메이션 메타데이터 해시 불일치: ${currentMetadataPath}`);
    return JSON.parse(currentMetadataBytes.toString('utf8'));
  }
  const verifiedAssetRecords = [];
  const registeredTargetPaths = new Set();
  for (const currentLockRecord of assetLockRecord.files) {
    if (!currentLockRecord || Object.keys(currentLockRecord).sort().join() !== 'path,sha256,source_path' || typeof currentLockRecord.path !== 'string' || typeof currentLockRecord.source_path !== 'string' || !allowedTargetPattern.test(currentLockRecord.path) || !allowedSourcePattern.test(currentLockRecord.source_path) || currentLockRecord.path.split('/').includes('..') || currentLockRecord.source_path.split('/').includes('..') || !/^[a-f0-9]{64}$/.test(currentLockRecord.sha256) || registeredTargetPaths.has(currentLockRecord.path)) throw Error('에셋 잠금 항목 오류');
    registeredTargetPaths.add(currentLockRecord.path);
    const currentRegistryRecord = registeredSourcePaths.get(currentLockRecord.source_path);
    if (!currentRegistryRecord || currentRegistryRecord.sha256 !== currentLockRecord.sha256) throw Error(`에셋 등록·잠금 불일치: ${currentLockRecord.source_path}`);
    const currentSourcePath = currentLockRecord.source_path.endsWith('.animation.json') ? resolve(assetRepositoryDirectory,currentLockRecord.source_path) : realpathSync(resolve(assetRepositoryDirectory, currentLockRecord.source_path));
    const currentSourceDirectory = spriteAssetsSelected && currentLockRecord.source_path === 'assets/maps/sprite-display-properties.yaml' ? 'assets/maps' : spriteAssetsSelected && currentLockRecord.source_path.startsWith('assets/buildings/') ? 'assets/buildings' : spriteAssetsSelected && currentLockRecord.source_path.startsWith('assets/billboards/') ? 'assets/billboards' : spriteAssetsSelected && currentLockRecord.source_path.startsWith('assets/characters/') ? 'assets/characters' : !interfaceAssetsSelected && !spriteAssetsSelected && currentLockRecord.source_path.startsWith('assets/backgrounds/') ? 'assets/backgrounds' : selectedSourceDirectory;
    if (!currentSourcePath.startsWith(resolve(assetRepositoryDirectory, currentSourceDirectory) + sep)) throw Error('에셋 원본 경로 이탈');
    const currentSourceBytes = readAsset(assetRepositoryDirectory,currentLockRecord.source_path,currentLockRecord.sha256);
    if (createHash('sha256').update(currentSourceBytes).digest('hex') !== currentLockRecord.sha256) throw Error(`에셋 원본 해시 불일치: ${currentLockRecord.source_path}`);
    if (spriteAssetsSelected && /\.png$/.test(currentLockRecord.source_path) && (currentLockRecord.source_path.startsWith('assets/billboards/') || currentLockRecord.source_path.startsWith('assets/buildings/'))) {
      const currentImageDimensions = readPngSourceDimensions(currentSourceBytes);
      if (currentRegistryRecord.width !== currentImageDimensions.width || currentRegistryRecord.height !== currentImageDimensions.height) throw Error(`스프라이트 등록 크기 불일치: ${currentLockRecord.source_path}`);
      const currentTextureKey = currentLockRecord.source_path.slice('assets/billboards/'.length, -'.png'.length);
      validateMapSpriteDimensions(currentRegistryRecord, currentImageDimensions, billboardCategoryRecords.get(currentTextureKey), readLockedAnimationMetadata(currentRegistryRecord.path));
    }
    verifiedAssetRecords.push(currentSourcePath);
  }
  if (spriteAssetsSelected) {
    const fieldHeightLocks = assetLockRecord.files.filter(currentLockRecord =>
      registeredSourcePaths.get(currentLockRecord.source_path)?.managementId === 'sprite.metadata.characters.field-heights');
    if (fieldHeightLocks.length !== 1) throw Error('필드 신장 에셋을 한 버전만 선택하세요.');
    const selectedHeightLock = fieldHeightLocks[0];
    const fieldHeightBytes = readFileSync(resolve(assetRepositoryDirectory, selectedHeightLock.source_path));
    if (createHash('sha256').update(fieldHeightBytes).digest('hex') !== selectedHeightLock.sha256)
      throw Error('필드 신장 원본 변경');
    const fieldHeightDocument = parseDocument(fieldHeightBytes.toString('utf8'), {uniqueKeys:true});
    if (fieldHeightDocument.errors.length) throw fieldHeightDocument.errors[0];
    const fieldHeightSettings = fieldHeightDocument.toJS({maxAliasCount:0});
    if (!fieldHeightSettings || Object.keys(fieldHeightSettings).sort().join() !== 'heightPercent,referenceHeightCm,referenceHeightPx'
        || fieldHeightSettings.referenceHeightPx !== HUMAN_BODY_HEIGHT
        || fieldHeightSettings.referenceHeightCm !== HUMAN_BODY_HEIGHT * 2
        || !fieldHeightSettings.heightPercent || Array.isArray(fieldHeightSettings.heightPercent)
        || typeof fieldHeightSettings.heightPercent !== 'object'
        || !Object.keys(fieldHeightSettings.heightPercent).length)
      throw Error('필드 기준 신장과 렌더러 높이 불일치');
    for (const [fieldActorIdentifier, fieldHeightPercentage] of Object.entries(fieldHeightSettings.heightPercent)) {
      if (!/^[a-z][a-z0-9-]*$/.test(fieldActorIdentifier) || fieldActorIdentifier === 'garam'
          || !Number.isFinite(fieldHeightPercentage) || fieldHeightPercentage <= 0)
        throw Error('필드 신장 비율 오류 '+fieldActorIdentifier);
    }
    const currentActorLedger=loadActorLedger(assetRepositoryDirectory,assetLockRecord.files,process.argv.includes('--check') || process.argv.includes('--require-lock'));
    preparePlayerCatalog(currentActorLedger.files,assetRepositoryDirectory,resolve(frontendRootDirectory,'src/game/animation'),process.argv.includes('--check'),currentActorLedger);
    prepareMonsterActorModules(currentActorLedger.files,assetRepositoryDirectory,resolve(frontendRootDirectory,'src/game/animation'),process.argv.includes('--check'),currentActorLedger.settings);
    prepareStoryActorModule(currentActorLedger.files,assetRepositoryDirectory,
      resolve(frontendRootDirectory,'src/game/story-actor-catalog.ts'),process.argv.includes('--check'),currentActorLedger);
    prepareCompanionBattleCatalog(currentActorLedger,resolve(frontendRootDirectory,'src/game/animation/companion-battle-catalog.ts'),process.argv.includes('--check'));
    currentActorLedger.saveLock();
    generateSheets(frontendRootDirectory,currentActorLedger.sources,fieldHeightSettings.heightPercent);
    for (const currentRegistryRecord of registeredSourcePaths.values()) {
      // 폐기 원본은 이력 보존 대상이며 활성 스프라이트 해상도 검증에서 제외한다.
      if (currentRegistryRecord.source.lifecycle_status === 'retired') continue;
      if (typeof currentRegistryRecord.path !== 'string' || !/\.png$/.test(currentRegistryRecord.path) || !(currentRegistryRecord.path.startsWith('assets/billboards/') || currentRegistryRecord.path.startsWith('assets/buildings/'))) continue;
      const currentSourcePath = realpathSync(resolve(assetRepositoryDirectory, currentRegistryRecord.path));
      if (!currentSourcePath.startsWith(resolve(assetRepositoryDirectory, currentRegistryRecord.path.startsWith('assets/billboards/') ? 'assets/billboards' : 'assets/buildings') + sep)) throw Error('스프라이트 원본 경로 이탈');
      const currentImageDimensions = readPngSourceDimensions(readFileSync(currentSourcePath));
      if (currentRegistryRecord.width !== currentImageDimensions.width || currentRegistryRecord.height !== currentImageDimensions.height) throw Error(`스프라이트 등록 크기 불일치: ${currentRegistryRecord.path}`);
      const currentTextureKey = currentRegistryRecord.path.slice('assets/billboards/'.length, -'.png'.length);
      validateMapSpriteDimensions(currentRegistryRecord, currentImageDimensions, billboardCategoryRecords.get(currentTextureKey), readLockedAnimationMetadata(currentRegistryRecord.path));
    }
  }
  console.log(`${new Date().toISOString()}/${selectedLogArea}/complete ${verifiedAssetRecords.length}개 에셋 원본 ${process.argv.includes('--check') ? '검증' : '직접 참조 검증'} 완료`);
} catch (currentPrepareError) {
  console.error(`${new Date().toISOString()}/${selectedLogArea}/failed`, currentPrepareError);
  process.exitCode = 1;
}
