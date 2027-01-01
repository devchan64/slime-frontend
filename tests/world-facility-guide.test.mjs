import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const result = await build({
  entryPoints: ['src/ui/CityFacilityGuide.tsx'], bundle: true, write: false,
  platform: 'node', format: 'esm', jsx: 'automatic', jsxImportSource: 'preact',
  plugins: [{name: 'translations', setup(builder) {
    builder.onResolve({filter: /^\.\.\/i18n$/}, () => ({path: 'i18n', namespace: 'stub'}));
    builder.onLoad({filter: /.*/, namespace: 'stub'}, () => ({
      contents: 'export const useTranslation=()=>({locale:"ko",t:key=>key});',
    }));
  }}],
});
const {guideActivities} = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));

test('도시 시설 안내는 실제 출입구에서 제공하는 문해 수업과 길드 활동만 표시한다', () => {
  const state = {me: {openWorldOnly:true, playMode:'WORLD_STORY', worldSeries:{serviceStatus:'OPEN'}, worldGuild:{}}};
  const shop = {facilityKind:'bookshop', facilityId:'iseulon-bookshop'};
  const guild = {facilityKind:'guild', facilityId:'iseulon-guild'};
  assert.deepEqual(guideActivities(state, shop), ['cards.firstLesson']);
  assert.deepEqual(guideActivities(state, {...shop, facilityId:'other'}), []);
  assert.deepEqual(guideActivities(state, guild), ['guild.activity']);
  assert.deepEqual(guideActivities({me:{}}, guild), []);
  assert.deepEqual(guideActivities({me:{}}, shop), []);
});

test('이동 전 안내는 NPC와 시설별 기능을 모두 확인한다', async () => {
  const bundle = await build({entryPoints:['src/ui/cityFacilityServices.ts'], bundle:true, write:false, platform:'node', format:'esm'});
  const {hasFacilityServices} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  for (const facilityKind of ['market','inn','residence']) {
    assert.equal(hasFacilityServices({facilityKind}), false);
    assert.equal(hasFacilityServices({facilityKind, npcs:[{id:'staff'}]}), true);
  }
  for (const facilityKind of ['bookshop','workshop','guild']) assert.equal(hasFacilityServices({facilityKind}), true);
});

test('길드 첫 화면은 이용할 수 없는 편성만 시민권으로 대체하고 대화와 길드 활동을 유지한다', async () => {
  const bundle = await build({entryPoints:['src/ui/cityFacilityServices.ts'], bundle:true, write:false, platform:'node', format:'esm'});
  const {initialFacilityService,CITY_FACILITY_SERVICES}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const entries=CITY_FACILITY_SERVICES.guild.map(([serviceIdentifier])=>({serviceIdentifier,serviceAvailable:true}));
  assert.equal(initialFacilityService(entries,false),'citizenship');
  assert.equal(initialFacilityService(entries,true),'formation');
  for(const serviceIdentifier of ['npc:staff','guildActivity']){
    assert.equal(initialFacilityService([{serviceIdentifier,serviceAvailable:true},...entries],false),serviceIdentifier);
  }
  assert.equal(initialFacilityService(entries.map(entry=>({...entry,serviceAvailable:false})),false),'formation');
  assert.equal(initialFacilityService([],false),undefined);
});
