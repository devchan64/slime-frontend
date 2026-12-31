import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseDocument} from 'yaml';
import {RETIRED_ASSET_STATUS} from './map-asset-codes.mjs';
import {assetCatalog} from './asset-catalog.mjs';

const PREVIEW_STATE_IMPORT = '../src/dev/community-battlefield.json';
const PREVIEW_STATE_PATH = fileURLToPath(new URL(PREVIEW_STATE_IMPORT, import.meta.url));
const PREVIEW_OUTPUT_ROOT = fileURLToPath(new URL('../.tmp/battlefield-preview/', import.meta.url));
const PREVIEW_HASH_ALGORITHM = 'sha256';
const PUBLIC_ASSET_ROOT = fileURLToPath(new URL('../../slime-assets/', import.meta.url));
const PREVIEW_TERRAIN_PATH = 'assets/samples/community-battlefield-main.yaml';
const PREVIEW_TERRAIN_ID = 'sample.community-battlefield';
const PREVIEW_TERRAIN_VERSION = 'main';
const PREVIEW_PLUGIN_NAME = 'local-battlefield-preview-data';
const PREVIEW_MANIFEST_PATH = resolve(PUBLIC_ASSET_ROOT, 'ledger/manifest.yaml');
const PREVIEW_TERRAIN_FILE = resolve(PUBLIC_ASSET_ROOT, PREVIEW_TERRAIN_PATH);

function checkDocumentKeys(record, expectedKeys) {
  if (!record || typeof record !== 'object' || Array.isArray(record) ||
      Object.keys(record).length !== expectedKeys.length || !expectedKeys.every(key => Object.hasOwn(record, key))) {
    throw Error('공개 전장 문서의 필드가 올바르지 않습니다.');
  }
}

function readRegisteredTerrain(terrainReference) {
  checkDocumentKeys(terrainReference, ['managementId','version','sha256']);
  const registration = assetCatalog(PUBLIC_ASSET_ROOT).assets.find(entry => entry.path === PREVIEW_TERRAIN_PATH);
  if (!registration || registration.managementId !== PREVIEW_TERRAIN_ID || registration.version !== PREVIEW_TERRAIN_VERSION ||
      registration.managementId !== terrainReference.managementId || registration.version !== terrainReference.version ||
      registration.sha256 !== terrainReference.sha256 || registration.source.lifecycle_status === RETIRED_ASSET_STATUS) {
    throw Error('공개 전장 등록과 게임의 고정 버전이 일치하지 않습니다.');
  }
  const terrainBytes = readFileSync(PREVIEW_TERRAIN_FILE);
  if (createHash(PREVIEW_HASH_ALGORITHM).update(terrainBytes).digest('hex') !== registration.sha256) {
    throw Error('공개 전장 원본의 SHA-256이 등록부와 다릅니다.');
  }
  const document = parseDocument(terrainBytes.toString('utf8'), {uniqueKeys:true});
  if (document.errors.length) throw document.errors[0];
  const terrain = document.toJS({maxAliasCount:0});
  checkDocumentKeys(terrain, ['surface','map','field']);
  checkDocumentKeys(terrain.surface, ['columns','rows','terrainMovementVersion','elevations','blocked','ramps']);
  checkDocumentKeys(terrain.map, ['id','name','version','startPoint','connections']);
  checkDocumentKeys(terrain.field, ['id','name','version','obstacleLayout','selection','cells','allySpawns','enemySpawns','environment']);
  return terrain;
}

// 지도와 전장은 같은 지면에서 출발하지만 검수 중 한쪽을 바꿔도 다른 쪽에 전파되지 않는다.
export function assemblePreviewState({terrainRef, battle, ...gameState}) {
  const {surface,map,field} = readRegisteredTerrain(terrainRef);
  if (gameState.map !== undefined || battle.field !== undefined || battle.blocked !== undefined || gameState.location.id !== map.id) {
    throw Error('공개 샘플의 지도 연결 또는 지형 소유 경로가 잘못되었습니다.');
  }
  const {columns,rows,elevations,blocked,ramps} = surface;
  const isCell = point => Number.isInteger(point?.column) && point.column >= 0 && point.column < columns &&
    Number.isInteger(point.row) && point.row >= 0 && point.row < rows;
  if (!Number.isSafeInteger(columns) || !Number.isSafeInteger(rows) || columns < 1 || rows < 1 ||
      elevations.length !== rows || !elevations.every(row => row.length === columns && row.every(Number.isInteger)) ||
      field.cells.length !== rows * columns || !field.cells.every((cell,index) => isCell(cell) &&
        cell.row * columns + cell.column === index && field.environment.terrainPalette.includes(cell.terrain)) ||
      !blocked.every(isCell) || !ramps.every(ramp => isCell(ramp.start) && isCell(ramp.end)) ||
      !isCell(map.startPoint) || !map.connections.every(isCell) || !field.allySpawns.length || !field.enemySpawns.length ||
      !field.allySpawns.every(isCell) || !field.enemySpawns.every(isCell) ||
      !isCell(gameState.me.position) || !battle.units.every(unit => isCell(unit.position))) {
    throw Error('공개 샘플의 지면 격자 또는 배치 좌표 오류입니다.');
  }
  return {...gameState, map:{...structuredClone(surface),...map},
    battle:{...battle, field:{...surface,...field}, blocked:structuredClone(blocked)}};
}

export function readBattlefieldPreviewStates() {
  const states = JSON.parse(readFileSync(PREVIEW_STATE_PATH, 'utf8'));
  if (!Array.isArray(states) || !states.length) throw Error('공개 전투 상태가 비어 있습니다.');
  return states.map(assemblePreviewState);
}

// 기존 파일 기반 검사에만 결합본 경로를 제공한다. 동시 실행 중인 독자가 부분 파일을 읽지 않게 한다.
export function prepareBattlefieldPreviewData() {
  const previewJsonBytes = JSON.stringify(readBattlefieldPreviewStates());
  const previewContentHash = createHash(PREVIEW_HASH_ALGORITHM).update(previewJsonBytes).digest('hex');
  const previewOutputPath = resolve(PREVIEW_OUTPUT_ROOT, previewContentHash + '.json');
  const temporaryOutputPath = previewOutputPath + '.' + process.pid;
  mkdirSync(PREVIEW_OUTPUT_ROOT, {recursive:true});
  writeFileSync(temporaryOutputPath, previewJsonBytes);
  renameSync(temporaryOutputPath, previewOutputPath);
  return previewOutputPath;
}

export function createBattlefieldPreviewPlugin() {
  return {
    name: PREVIEW_PLUGIN_NAME,
    enforce: 'pre',
    resolveId(source) {
      if (source === PREVIEW_STATE_IMPORT) return PREVIEW_STATE_PATH;
    },
    load(modulePath) {
      if (modulePath !== PREVIEW_STATE_PATH) return;
      this.addWatchFile(PREVIEW_MANIFEST_PATH);
      this.addWatchFile(PREVIEW_TERRAIN_FILE);
      return JSON.stringify(readBattlefieldPreviewStates());
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) readBattlefieldPreviewStates();
