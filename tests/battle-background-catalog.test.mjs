import {assetCatalog} from '../scripts/asset-catalog.mjs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,readdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {parse} from 'yaml';
import {resolveBattleBackgroundId} from '../src/game/battle/battleBackgroundSelection.mjs';

// 전용 배경이 없는 필드만 기본 숲을 공유한다. 다른 필드의 에셋 누락은 계속 실패로 처리한다.
const DEFAULT_BACKGROUND_FIELDS = new Set([
  'moonstone-flat', 'rope-bank', 'reed-knee', 'white-ledge',
  'upper-valley', 'stone-slope', 'first-hearth', 'basket-road',
]);

test('편집기 배경 목록은 등록 필드 전체와 게임의 배경 선택 규칙을 따른다',async()=>{
 execFileSync(process.execPath,['scripts/build-battle-renderer.mjs'],{stdio:'pipe'});
 const version=JSON.parse(await readFile('packages/battle-renderer/package.json','utf8')).version;
 const bundle=resolve(`.tmp/battle-renderer/${version}/battle-renderer.mjs`);
 assert.doesNotMatch(await readFile(bundle,'utf8'), /import\.meta\.url/, '편집기 번들은 게임 이미지 URL에 의존하지 않는다');
 const {BATTLE_BACKGROUND_OPTIONS}=await import(pathToFileURL(bundle));
 const root='../slime-assets/assets';
 const index=parse(await readFile(`${root}/maps/field_tiles/index.yaml`,'utf8'));
 const files=await readdir(`${root}/backgrounds/battle`);
 const ids=new Set(files.filter(name=>name.endsWith('-v1.png')).map(name=>name.slice(0,-7)));
 assert.deepEqual(BATTLE_BACKGROUND_OPTIONS.map(option=>option.id),Object.keys(index.data.includes.maps));
 for(const option of BATTLE_BACKGROUND_OPTIONS){
  const name=parse(await readFile(`${root}/maps/map_names/${option.id}.yaml`,'utf8'));
  assert.equal(option.label,name.data.ko);
  assert.equal(option.imageId,resolveBattleBackgroundId(option.id,ids));
  assert.ok(files.includes(`${option.imageId}-v1.png`));
 }
 assert.equal(resolveBattleBackgroundId('grove',ids),'forest-clearing');
 assert.equal(resolveBattleBackgroundId('unregistered',ids),'forest-clearing');
});

test('채택한 전투필드 배경은 액션 원본과 분리하고 나머지 맵은 기존 배경을 쓴다', async t => {
  const {createServer} = await import('vite');
  const server = await createServer({
    configFile: false, server: {watch: null, middlewareMode: true, hmr: false},
    optimizeDeps: {noDiscovery: true},
  });
  t.after(() => server.close());
  const {queueBattleBackgrounds} = await server.ssrLoadModule('/src/game/battle/actionEffects.ts');
  const images = new Map();
  const scene = {textures: {exists: key => images.has(key)}, load: {image: (key, url) => images.set(key, url)}};
  const root = '../slime-assets/assets';
  const index = parse(await readFile(root + '/maps/field_tiles/index.yaml', 'utf8'));
  const ids = Object.keys(index.data.includes.maps);
  const registry = assetCatalog('../slime-assets');
  const hashes = new Set();
  for (const id of ids) {
    const {action, terrain} = queueBattleBackgrounds(scene, id);
    if (DEFAULT_BACKGROUND_FIELDS.has(id)) {
      assert.equal(action, 'battle-forest-clearing-v1', id);
      assert.equal(terrain, action, id);
      assert.ok(images.get(action).endsWith('/battle/forest-clearing-v1.png'), id);
      continue;
    }
    if (id === 'grove') assert.equal(action, 'battle-forest-clearing-v1');
    else assert.ok(images.get(action).endsWith('/battle/' + id + '-v1.png'), id);
    const version = 'v1';
    assert.equal(terrain, `battlefield-${id}-${version}`);
    const path = `assets/backgrounds/battlefield/${id}-${version}.png`;
    assert.ok(images.get(terrain)?.endsWith('/' + path), id);
    const entries = registry.assets.filter(asset => asset.path === path);
    assert.equal(entries.length, 1, id);
    const [entry] = entries;
    assert.equal(entry.managementId, 'image.backgrounds.battlefield.' + id + '-' + version);
    assert.equal(entry.version, version);
    const png = await readFile('../slime-assets/' + path);
    assert.equal(png.readUInt32BE(16), entry.width);
    assert.equal(png.readUInt32BE(20), entry.height);
    assert.equal(entry.width, entry.height * 2, id);
    assert.equal(createHash('sha256').update(png).digest('hex'), entry.sha256, id);
    hashes.add(entry.sha256);
  }
  assert.equal(hashes.size, ids.length - DEFAULT_BACKGROUND_FIELDS.size);
  const fallback = queueBattleBackgrounds(scene, 'unregistered');
  assert.equal(fallback.action, 'battle-forest-clearing-v1');
  assert.equal(fallback.terrain, fallback.action);
});
