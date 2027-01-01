import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {formatMessage,parsePack} from '../src/i18n/catalog.mjs';

const {outputFiles}=await build({
  entryPoints:['src/ui/CitizenshipPricePanel.tsx'],bundle:true,write:false,platform:'node',
  format:'esm',jsx:'automatic',jsxImportSource:'preact',
  plugins:[{name:'citizenship-retry',setup(builder){
    builder.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},args=>({path:args.path,namespace:'fixture'}));
    builder.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:`
      export const useState=v=>globalThis.quoteFixture.slot(v),useRef=v=>globalThis.quoteFixture.slot({current:v})[0],
        useEffect=fn=>fn(),useTranslation=()=>globalThis.quoteFixture;
    `}));
  }}],
});
const {CitizenshipPricePanel}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
function findActionButton(node,label){
  if(node?.type==='button' && node.props.children===label)return node.props;
  return [node?.props?.children].flat(Infinity).filter(child=>child?.props)
    .map(child=>findActionButton(child,label)).find(Boolean);
}
for(const locale of ['ko','en'])test('시민권 발급 응답 유실 후 견적이 만료돼도 가격 재조회 대신 최초 요청만 재확인한다 '+locale,async context=>{
  const messages=parsePack(await readFile('src/i18n/locales/'+locale+'/guild.yaml','utf8'),'guild.yaml');
  let index=0,now=0,tick;
  const values=[],requests=[];
  context.mock.method(performance,'now',()=>now);
  globalThis.window={setInterval(fn){tick=fn},clearInterval(){}};
  globalThis.quoteFixture={locale,t:(key,args)=>formatMessage(messages[key.split('.')[1]]??key,args),
    slot(initial){const slot=index++;if(!(slot in values))values[slot]=initial;return [values[slot],next=>values[slot]=next]}};
  context.after(()=>{delete globalThis.window;delete globalThis.quoteFixture});
  const client={state:{me:{id:1,version:1,mode:'FIELD',coins:300,position:{column:1,row:1}},map:{id:'iseulon'},serverTime:100},
    async request(path,body){
      if(path.endsWith('quote'))return {policyVersion:3,cityId:'iseulon',priceP:200,serverTime:100,expiresAt:160};
      requests.push(body);
      throw new TypeError('offline');
    }};
  function renderPricePanel(){
    index=0;
    return CitizenshipPricePanel({gameSessionClient:client,currentFacilityIdentifier:'iseulon-guild',actionsAreDisabled:false});
  }
  async function clickPriceAction(label){
    const button=findActionButton(renderPricePanel(),label);
    assert.equal(button.disabled,false);
    button.onClick();
    await new Promise(resolve=>setImmediate(resolve));
  }
  await clickPriceAction(messages.citizenshipPrice);
  client.state.me.version++;
  const changed=renderPricePanel();
  assert.ok(JSON.stringify(changed).includes(messages.citizenshipQuoteChanged));
  assert.equal(findActionButton(changed,messages.citizenshipPurchase),undefined);
  // 백그라운드에서 타이머보다 화면 갱신이 먼저 실행되는 경우
  now=60000;
  const expired=renderPricePanel();
  assert.ok(JSON.stringify(expired).includes(messages.citizenshipExpired));
  assert.ok(!JSON.stringify(expired).includes(messages.citizenshipQuoteChanged));
  assert.equal(findActionButton(expired,messages.citizenshipPurchase),undefined);
  await clickPriceAction(messages.citizenshipPrice);
  await clickPriceAction(messages.citizenshipPurchase);
  now=121000;
  tick();
  const panel=renderPricePanel();
  assert.equal(requests.length,1);
  assert.equal(findActionButton(panel,messages.citizenshipPrice).disabled,true);
  assert.ok(!JSON.stringify(panel).includes(messages.citizenshipExpired));
  assert.ok(JSON.stringify(panel).includes(formatMessage(messages.citizenshipRequestedPrice,{price:200})));
  assert.ok(!JSON.stringify(panel).includes(formatMessage(messages.citizenshipPurchaseHelp,{price:200})));
  assert.ok(JSON.stringify(panel).includes(messages.citizenshipUncertain));
  await clickPriceAction(messages.citizenshipRetry);
  assert.equal(requests.length,2);
  assert.deepEqual(requests[1],requests[0]);
});
