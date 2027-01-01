import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {transform} from 'esbuild';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile('src/ui/App.tsx','utf8');
const app = ts.createSourceFile('App.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const travelButtons = [];
function collectTravelButtons(node) {
  if (ts.isJsxElement(node) && node.openingElement.tagName.getText() === 'button' &&
      node.parent?.openingElement?.attributes?.properties.some(attribute=>attribute.initializer?.text === "field-travel-actions") &&
      node.openingElement.attributes.properties.some(attribute =>
        attribute.name?.getText() === 'onClick' && /WORLD_DRAWER_ID\.(nearby|worldMap)\b/.test(attribute.getText()))) {
    travelButtons.push(node.getText());
  }
  ts.forEachChild(node,collectTravelButtons);
}
collectTravelButtons(app);
assert.equal(travelButtons.length,2);
for (const button of travelButtons) {
  const {code} = await transform('const view = '+button, {loader:'tsx',jsxFactory:'render'});
  const name = button.includes('WORLD_DRAWER_ID.nearby') ? '주변 및 조우' : '월드맵';
  test(name+' 버튼은 맵 준비가 끝나야 키보드로 열 수 있다',()=>{
    for (const reservation of [false,true]) {
      for (const loading of [true,false]) {
        const props = vm.runInNewContext(code+'\nview', {
          nearbyButton:null, state:{reservation}, loading, battleReport:null, FieldDockIcon:()=>null,
          render:(_,props)=>props, t:key=>key,
        });
        assert.equal(Boolean(props.disabled),loading);
        assert.equal(props['aria-haspopup'],'dialog');
      }
    }
  });
}

test('로딩 대화상자의 접근성 이름은 연결 확인과 렌더링 실패를 표시하는 제목을 따른다',()=>{
  const dialog = source.match(/<div class="location-loading" role="dialog"[^>]*aria-labelledby="([^"]+)"/);
  assert.ok(dialog);
  const title = source.match(/<h2 id="([^"]+)">\{renderFailed [^}]*common\.connecting[^}]*\}/);
  assert.equal(title?.[1],dialog[1]);
});
