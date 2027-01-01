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
const {guideActivities,CityFacilityGuide} = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));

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

test('시설 안내는 도착 여부와 이용 조건을 구분하고 빈 시설에는 이동을 권하지 않는다',()=>{
  const building={id:'building',facilityId:'shop',facilityKind:'bookshop',name:'서점',entrance:{column:1,row:0}};
  const state={serverTime:50,map:{id:'town',name:'도시',safeTown:true,buildings:[building]},
    me:{mode:'FIELD',position:{column:0,row:0},citizenshipSummary:{records:[]}}};
  const render=()=>JSON.stringify(CityFacilityGuide({currentGameState:state}));
  assert.match(render(),/city.bookshopEntryRequirement/);
  assert.doesNotMatch(render(),/city.entranceHelp/);
  state.me.position=building.entrance;
  assert.match(render(),/city.arrived.*city.bookshopEntryRequirement/);
  building.facilityKind='workshop';
  assert.match(render(),/city.workshopEntryRequirement/);
  state.me.citizenshipSummary.records=[{cityId:'town',status:'VALID',startsAt:1,expiresAt:51}];
  assert.doesNotMatch(render(),/city.workshopEntryRequirement/);
  state.me.position={column:0,row:0};
  building.facilityKind='market';
  assert.match(render(),/city.noServices/);
  assert.doesNotMatch(render(),/city.entranceHelp/);
  building.npcs=[{name:'상인'}];
  assert.match(render(),/city.entranceHelp/);
  assert.doesNotMatch(render(),/city.noServices/);
});
