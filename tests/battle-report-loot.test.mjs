import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

// 브라우저 없이 실제 리포트와 자식 컴포넌트를 실행하고 표시 문자열을 검사한다.
const bundle = await build({
  entryPoints: ['src/ui/BattleReport.tsx'], bundle: true, write: false, format: 'esm',
  jsx: 'automatic', jsxImportSource: 'preact',
  plugins: [{name: 'report-fixture', setup(ctx) {
    ctx.onResolve({filter: /^(\.\.\/i18n|preact\/hooks)$/}, args => ({path: args.path, namespace: 'fixture'}));
    ctx.onLoad({filter: /.*/, namespace: 'fixture'}, () => ({contents: `
      export const useTranslation = () => ({locale: 'ko', t: key => key});
      export const useEffect = () => {};
      export const useRef = current => ({current});
      export const useState = value => [value];
    `}));
  }}],
});
const {BattleReport} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

function text(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (Array.isArray(node)) return node.map(text).join('');
  if (typeof node !== 'object') return String(node);
  return text(typeof node.type === 'function' ? node.type(node.props) : node.props.children);
}

function report(data) {
  const output = text(BattleReport({result: {result: 'WIN', coins: 0, ...data}, onReturn() {}}));
  assert.match(output, /app.backToMap/);
  return output;
}

test('번역이 없는 저장 전리품과 분실품도 수량과 함께 표시한다', () => {
  const output = report({result:'SURRENDER', materials:[{materialId:'timber', quantity:2}],
    lostMaterials:[{materialId:'old', name:'옛 재료', quantity:1, nameTranslations:null}]});
  assert.match(output, /timber×2/);
  assert.match(output, /옛 재료 ×1/);
});

test('원장 번역을 우선하고 전리품이 없으면 빈 상태를 표시한다', () => {
  assert.match(report({materials:[{materialId:'timber', nameTranslations:{ko:'마른 목질'}, quantity:3}]}), /마른 목질×3/);
  assert.match(report({}), /battle.noLoot/);
});

test('파티 분배의 이전 응답에도 이름 대체 규칙을 적용한다', () => {
  const item = {materialId:'unknown', quantity:1, mineQuantity:1, recipients:[], allocations:[]};
  assert.match(report({rewardDistribution:{materials:[item]}}), /unknown/);
});
