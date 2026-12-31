import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {build} from 'esbuild';
import {parsePack} from '../src/i18n/catalog.mjs';

async function loadFieldPanel(locale) {
  const messages = {};
  for (const domain of ['field', 'journal', 'app', 'city']) {
    const file = `src/i18n/locales/${locale}/${domain}.yaml`;
    const pack = parsePack(await readFile(file, 'utf8'), file);
    for (const [key, value] of Object.entries(pack)) messages[`${domain}.${key}`] = value;
  }
  const catalog = new URL('../src/i18n/catalog.mjs', import.meta.url).href;
  const bundle = await build({
    loader: {'.css': 'empty'},
    entryPoints: ['src/ui/FieldPanel.tsx'], bundle: true, write: false, platform: 'node',
    jsx: 'automatic', jsxImportSource: 'preact', format: 'esm', external: [catalog],
    plugins: [{name: 'field-locale', setup(context) {
      context.onResolve({filter: /^\.\.\/i18n$/}, () => ({path: 'locale', namespace: 'fixture'}));
      context.onLoad({filter: /.*/, namespace: 'fixture'}, () => ({contents: `
        import {formatMessage} from '${catalog}';
        const messages = ${JSON.stringify(messages)};
        export const t = (key, values) => formatMessage(messages[key], values);
        export const getLocale = () => '${locale}';
        export const useTranslation = () => ({t, locale: getLocale()});
      `}));
    }}],
  });
  return import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
}

function label(node) {
  if (Array.isArray(node)) return node.map(label).join('');
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  return node?.props ? label(node.props.children) : '';
}

for (const locale of ['ko', 'en']) {
  const {FieldPanel, FieldSelection, FieldLocationHelp, storyRouteLengthLabel} = await loadFieldPanel(locale);
  for (const count of [0, 1, 2, 29]) {
    test(`${locale} 이야기 목표와 도시·야외 출구 및 이동 버튼 ${count}칸`, () => {
      const english = locale === 'en';
      const distance = english ? (count === 1 ? '1 tile' : `${count} tiles`) : `${count}칸`;
      assert.equal(storyRouteLengthLabel(count), english ? distance : '경로 ' + distance);
      assert.equal(storyRouteLengthLabel(12, 1), english
        ? 'Grid distance 1 tile · Detour 12 tiles' : '격자 거리 1칸 · 우회 경로 12칸');
      const selected = {column: count, row: 0};
      const state = {
        me: {mode: 'FIELD', hp: 10, fp: 100, position: {column: 0, row: 0}},
        monsters: [],
        map: {
          name: '초원', columns: 30, rows: 1, blocked: [], startPoint: selected, safeRadius: 0,
          connections: [{...selected, id: 'east', target: 'next', targetName: 'Starwell'}],
          terrainRows: ['g'.repeat(30)], terrainCodes: {g: 'grass'},
          movementCosts: {version: 1, rows: [{tileId: 'grass', fp: {baseCost: 1, extraChanceBasisPoints: 0, extraCost: 0}}]},
        },
      };
      for (const safeTown of [true, false]) {
        state.map.safeTown = safeTown;
        const list = label(FieldPanel({state}));
        assert.ok(list.includes(count ? distance : english ? 'Current location' : '현재 위치'), list);
        assert.doesNotMatch(list, /\b1 tiles\b/);
        if (count) assert.ok(list.includes(`${safeTown ? 0 : count} FP`), list);
      }
      const button = label(FieldSelection({state, selected, now: 0, disabled: false}));
      assert.doesNotMatch(button, /\b1 (tiles|cells)\b/);
      if (count) assert.ok(button.includes(english && count > 1 ? `${count} cells` : distance), button);
    });
  }
  test(`${locale} 현장 출구 이동은 실제 경로의 남은 칸과 비용만 표시한다`, () => {
    const english = locale === 'en';
    const gate = {column:2, row:0, id:'east', target:'next', targetName:'Starwell'};
    const route = [{column:1,row:0}, gate];
    const state = {
      me: {mode:'FIELD', openWorldOnly:true, hp:10, fp:100, position:{column:0,row:0}},
      monsters:[],
      map: {
        name:'Field', columns:3, rows:1, blocked:[], connections:[gate], safeRadius:0,
        startPoint:{column:0,row:0}, terrainRows:['ggg'], terrainCodes:{g:'grass'},
        movementCosts:{version:1, rows:[{tileId:'grass',fp:{baseCost:1,extraChanceBasisPoints:0,extraCost:0}}]},
      },
    };
    function card(completed, stopping = false) {
      const walking = {completed, total:route.length, route, stopping};
      return label(FieldSelection({state, selected:route[0], walking, now:0, disabled:false}));
    }
    assert.ok(card(0).includes(english ? '2 tiles left to the current exit · Cost: 2 FP' : '현재 출구까지 2칸 남음 · 소모 2 FP'));
    state.me.position = route[0];
    assert.ok(card(1).includes(english ? '1 tile left to the current exit · Cost: 1 FP' : '현재 출구까지 1칸 남음 · 소모 1 FP'));
    assert.doesNotMatch(card(1,true), /FP|현재 출구까지|current exit/);
    state.me.position = gate;
    assert.doesNotMatch(card(2), /FP|현재 출구까지|current exit/);
  });
  test(`${locale} 몬스터 직행·추적·인접과 시설의 한 칸 표시를 구분한다`, () => {
    const english = locale === 'en';
    const monster = {id:'tracked', name:'Crab', state:'AVAILABLE', disposition:'AGGRESSIVE', position:{column:2,row:0}};
    const step = {column:1,row:0};
    const state = {
      me: {mode:'FIELD', hp:10, fp:100, position:{column:0,row:0}},
      monsters:[monster],
      map: {
        name:'Field', columns:4, rows:3, blocked:[], connections:[], safeRadius:0,
        startPoint:{column:0,row:0}, terrainRows:['gggg','gggg','gggg'], terrainCodes:{g:'grass'},
        movementCosts:{version:1, rows:[{tileId:'grass',fp:{baseCost:1,extraChanceBasisPoints:500,extraCost:1}}]},
      },
    };
    const list = () => label(FieldPanel({state}));
    const card = (selected, walking = null) => label(FieldSelection({state, selected, walking, disabled:false, now:0}));
    const tracking = {completed:0,total:1,stopping:false,approachRoute:[step],approachMonsterId:monster.id};
    const estimate = english ? '1 tile · 1–2 FP · avg. 1.05' : '경로 1칸 · 1~2 FP · 평균 1.05';
    for (const text of [list(), card(monster.position), card(null, tracking)]) {
      assert.ok(text.includes(estimate), text);
      assert.doesNotMatch(text, /\b1 tiles\b/);
    }
    assert.ok(card(null, tracking).includes(english ? 'Moved 0 / 1 tile' : '0 / 1칸 이동'));
    assert.ok(label(FieldLocationHelp({state, selected:step})).includes(english ? 'Walk 1 tile ' : '걸어서 1칸'));
    state.map.blocked = [step];
    for (const text of [list(), card(monster.position)]) {
      assert.ok(text.includes(english ? 'Detour 3 tiles' : '우회 경로 3칸'), text);
    }
    state.map.blocked = [];
    delete state.map.movementCosts;
    const basic = english ? '1 tile to approach · 1 FP' : '인접 위치까지 1칸 · 1 FP';
    for (const text of [list(), card(monster.position), card(null, tracking)]) assert.ok(text.includes(basic), text);
    monster.position = step;
    assert.ok(list().includes(english ? 'Grid distance: 1 tile' : '격자 거리 1칸'));
    assert.doesNotMatch(list(), /\b1 tiles\b/);
    assert.ok(card(step).includes(english ? 'Adjacent' : '인접'));
    state.monsters = [];
    state.map.safeTown = true;
    state.map.buildings = [{id:'guild',facilityKind:'guild',facilityId:'guild',name:'Guild',
      entrance:step,origin:{column:2,row:1},width:1,height:1}];
    const facility = card(step);
    assert.ok(facility.includes(english ? '1 tile · Cost: 0 FP' : '경로 1칸 · 소모 0 FP'), facility);
  });
}
