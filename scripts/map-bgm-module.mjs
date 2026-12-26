import {assetCatalog} from './asset-catalog.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseDocument} from 'yaml';

const MUSIC_DIRECTORY = 'assets/audio/bgm/';
const MUSIC_FILENAME = /^[a-z0-9-]+\.mp3$/;

// 구 등록본은 등록 버전과 같은 폴더에서만 읽는다.
export function matchesMusicPath(path, mapId, variant, version) {
  if (typeof path !== 'string') return false;
  const directory = MUSIC_DIRECTORY + mapId + '/';
  if (path === directory + mapId + '-' + variant + '-main.mp3') return true;
  const legacyDirectory = directory + version + '/';
  return path.startsWith(legacyDirectory) && MUSIC_FILENAME.test(path.slice(legacyDirectory.length));
}

const REGISTERED_ASSET_ROOT = fileURLToPath(new URL('../../slime-assets/', import.meta.url));
function readStrictYamlFile(currentFilePath) {
  const currentYamlDocument = parseDocument(readFileSync(currentFilePath, 'utf8'), {uniqueKeys: true});
  if (currentYamlDocument.errors.length) throw Error('BGM YAML 오류: ' + currentFilePath);
  return currentYamlDocument.toJS();
}
export function createMapMusicPlugin() {
  const currentRegistryPath = REGISTERED_ASSET_ROOT + 'ledger/manifest.yaml';
  const loadedMusicModules = new Map();
  function activeMusicEntries() {
    return assetCatalog(REGISTERED_ASSET_ROOT).assets.filter(entry =>
      entry.managementId.startsWith('audio.bgm.') && entry.source.lifecycle_status !== 'retired');
  }
  function musicRegistrySignature(currentRegistryEntries) {
    return JSON.stringify(currentRegistryEntries
      .map(({managementId,path,sha256,version})=>[managementId,path,sha256,version]).sort());
  }
  return {name: 'registered-map-music',
    async handleHotUpdate(currentUpdateContext) {
      if (currentUpdateContext.file !== currentRegistryPath || !loadedMusicModules.size) return;
      // 맵 배치 갱신이 무관한 배경음 모듈까지 무효화해 진행 중인 게임을 끊지 않도록 한다.
      const currentRegistryDocument = parseDocument(await currentUpdateContext.read(), {uniqueKeys:true});
      if (currentRegistryDocument.errors.length) {
        loadedMusicModules.clear();
        return;
      }
      if (!currentRegistryDocument.toJS()?.tables?.asset_registrations) return currentUpdateContext.modules;
      const currentRegistrySignature = musicRegistrySignature(activeMusicEntries());
      const unchangedMusicModule = currentModuleRecord =>
        loadedMusicModules.get(currentModuleRecord.id) === currentRegistrySignature;
      return currentUpdateContext.modules.filter(currentUpdatedModule => {
        if (unchangedMusicModule(currentUpdatedModule)) return false;
        // Vite는 addWatchFile 의존성을 별도의 파일 노드로 전달한다.
        const currentModuleImporters = [...(currentUpdatedModule.importers ?? [])];
        return currentUpdatedModule.file !== currentRegistryPath || !currentModuleImporters.length ||
          !currentModuleImporters.every(unchangedMusicModule);
      });
    },
    load(currentModulePath) {
    if (!currentModulePath.endsWith('/audio/map-bgm.yaml')) return null;
    const currentCatalogRecord = readStrictYamlFile(currentModulePath);
    loadedMusicModules.delete(currentModulePath);
    const currentRegistryEntries = activeMusicEntries();
    const currentImportStatements = [], currentMapEntries = [];
    this.addWatchFile(currentModulePath);
    this.addWatchFile(currentRegistryPath);
    if (!currentCatalogRecord || Object.keys(currentCatalogRecord).sort().join() !== 'maps,schema_version' || currentCatalogRecord.schema_version !== 2 || !currentCatalogRecord.maps || typeof currentCatalogRecord.maps !== 'object' || Array.isArray(currentCatalogRecord.maps)) throw Error('BGM 카탈로그 형식 오류');
    for (const [currentMapIdentifier, currentVariantRecords] of Object.entries(currentCatalogRecord.maps)) {
      if (!/^[a-z0-9-]+$/.test(currentMapIdentifier) || !currentVariantRecords || typeof currentVariantRecords !== 'object' || Array.isArray(currentVariantRecords) || !Object.keys(currentVariantRecords).length) throw Error('BGM 맵 항목 오류');
      const currentVariantEntries = [];
      for (const [currentVariantName, currentAssetRecord] of Object.entries(currentVariantRecords)) {
        if (!['vocal','instrumental'].includes(currentVariantName) || !currentAssetRecord || Object.keys(currentAssetRecord).sort().join() !== 'management_id,path,sha256,version' || typeof currentAssetRecord.management_id !== 'string' || !currentAssetRecord.management_id.startsWith('audio.bgm.'+currentMapIdentifier+'.') || !/^v[1-9][0-9]*$/.test(currentAssetRecord.version) || !/^[a-f0-9]{64}$/.test(currentAssetRecord.sha256) || !matchesMusicPath(currentAssetRecord.path, currentMapIdentifier, currentVariantName, currentAssetRecord.version)) throw Error('BGM 버전 항목 오류: '+currentMapIdentifier);
        const currentMatchingEntries = currentRegistryEntries.filter(currentRegisteredEntry => currentRegisteredEntry.managementId === currentAssetRecord.management_id &&
          currentRegisteredEntry.version === currentAssetRecord.version);
        if (currentMatchingEntries.length !== 1 || ['path','sha256'].some(currentFieldName => currentMatchingEntries[0][currentFieldName] !== currentAssetRecord[currentFieldName])) throw Error('BGM 등록 정보 불일치: '+currentMapIdentifier);
        const currentAudioPath = REGISTERED_ASSET_ROOT + currentAssetRecord.path;
        if (createHash('sha256').update(readFileSync(currentAudioPath)).digest('hex') !== currentAssetRecord.sha256) throw Error('BGM SHA-256 불일치: '+currentAudioPath);
        this.addWatchFile(currentAudioPath);
        const currentImportIdentifier = 'registeredMusicTrack'+currentImportStatements.length;
        currentImportStatements.push('import '+currentImportIdentifier+' from '+JSON.stringify(currentAudioPath)+';');
        currentVariantEntries.push(JSON.stringify(currentVariantName)+':'+currentImportIdentifier);
      }
      currentMapEntries.push(JSON.stringify(currentMapIdentifier)+':{'+currentVariantEntries.join(',')+'}');
    }
    loadedMusicModules.set(currentModulePath,musicRegistrySignature(currentRegistryEntries));
    return currentImportStatements.join('\n')+'\nexport default {'+currentMapEntries.join(',')+'};';
  }};
}
