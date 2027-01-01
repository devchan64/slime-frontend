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

const shared = new Map([
  ['whiteridge-pass', 'wind-hills'], ['windknot-road', 'wind-hills'],
  ['jaeul-road', 'wind-hills'], ['jaeul-sluice', 'crystal-cut'],
  ['moonstone-flat', 'dry-creek'], ['rope-bank', 'clover-bank'],
  ['reed-knee', 'reed-crossing'], ['white-ledge', 'wind-hills'],
  ['upper-valley', 'grove'], ['stone-slope', 'broken-quarry'],
  ['first-hearth', 'cinder-path'], ['basket-road', 'mill-ridge'],
]);

test('전용 배경을 우선하고 공유 원본도 없으면 기본 숲을 쓴다', () => {
  assert.equal(resolveBattleBackgroundId('stone-slope', new Set(['stone-slope','broken-quarry'])), 'stone-slope');
  assert.equal(resolveBattleBackgroundId('stone-slope', new Set()), 'forest-clearing');
});

test('편집기 배경 목록은 등록 필드 전체와 게임의 배경 선택 규칙을 따른다',async()=>{
 execFileSync(process.execPath,['scripts/build-battle-renderer.mjs'],{stdio:'pipe'});
 const version=JSON.parse(await readFile('packages/battle-renderer/package.json','utf8')).version;
 const bundle=resolve(`.tmp/battle-renderer/${version}/battle-renderer.mjs`);
 assert.doesNotMatch(await readFile(bundle,'utf8'), /import\.meta\.url/, '편집기 번들은 게임 이미지 URL에 의존하지 않는다');
 const {BATTLE_BACKGROUND_OPTIONS}=await import(pathToFileURL(bundle));
 const root='../slime-assets/assets';
 const index=parse(await readFile(`${root}/maps/field_tiles/index.yaml`,'utf8'));
 const files=await readdir(`${root}/backgrounds/battle`);
 const ids=new Set(files.filter(name=>name.endsWith('-main.png')).map(name=>name.slice(0,-9)));
 assert.deepEqual(BATTLE_BACKGROUND_OPTIONS.map(option=>option.id),Object.keys(index.data.includes.maps));
 for(const option of BATTLE_BACKGROUND_OPTIONS){
  const name=parse(await readFile(`${root}/maps/map_names/${option.id}.yaml`,'utf8'));
  assert.equal(option.label,name.data.ko);
  assert.equal(option.imageId,resolveBattleBackgroundId(option.id,ids));
  assert.ok(files.includes(`${option.imageId}-main.png`));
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
    const field = shared.get(id) ?? id;
    const image = field === 'grove' ? 'forest-clearing' : field;
    const actionPath = `assets/backgrounds/battle/${image}-main.png`;
    assert.ok(images.get(action)?.endsWith('/' + actionPath), id);
    const registration = registry.assets.find(asset => asset.path === actionPath);
    assert.equal(registration?.version, 'main', id);
    const bytes = await readFile('../slime-assets/' + actionPath);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), registration.sha256, id);
    if (shared.has(id)) {
      const source = shared.get(id);
      assert.equal(action, source === 'grove' ? 'battle-forest-clearing-main' : `battle-${source}-main`, id);
      assert.equal(terrain, `battlefield-${source}-v1`, id);
      assert.ok(images.get(terrain).endsWith('/battlefield/' + source + '-v1.png'), id);
      continue;
    }
    if (id === 'grove') assert.equal(action, 'battle-forest-clearing-main');
    else assert.ok(images.get(action).endsWith('/battle/' + id + '-main.png'), id);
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
  assert.equal(hashes.size, ids.length - shared.size);
  const fallback = queueBattleBackgrounds(scene, 'unregistered');
  assert.equal(fallback.action, 'battle-forest-clearing-main');
  assert.equal(fallback.terrain, fallback.action);
});
