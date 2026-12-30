import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {parsePack,formatMessage} from '../src/i18n/catalog.mjs';

const {outputFiles}=await build({entryPoints:['src/ui/FieldMapHelp.tsx'],bundle:true,write:false,format:'esm',
  platform:'node',jsx:'automatic',jsxImportSource:'preact',loader:{'.css':'empty'},plugins:[{
    name:'map-help',setup(builder){
      builder.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'translations',namespace:'test'}));
      builder.onLoad({filter:/.*/,namespace:'test'},()=>({contents:
        'export const useTranslation=()=>({t:globalThis.translateMapHelp}),t=()=>{},getLocale=()=>"ko";'}));
    },
  }]});
const {FieldMapHelp}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
for(const locale of ['ko','en']) test(locale+' 마을에서는 시설과 시민권, 야외에서는 조우와 지형 소모를 안내한다',async()=>{
  const catalogs={};
  for(const domain of ['app','field']) catalogs[domain]=parsePack(await readFile('src/i18n/locales/'+locale+'/'+domain+'.yaml','utf8'),domain);
  globalThis.translateMapHelp=(key,values)=>{
    const [domain,message]=key.split('.');
    return formatMessage(catalogs[domain][message],values);
  };
  try {
    for(const safeTown of [true,false]){
      const currentFieldState={map:{safeTown},me:{position:{column:0,row:15}}};
      const panel=FieldMapHelp({currentFieldState,walking:null});
      const text=JSON.stringify(panel);
      assert.equal(panel.props['aria-label'],safeTown?catalogs.app.townHelp:catalogs.app.fieldHelp);
      assert.equal(text.includes(catalogs.app.townFindFacility),safeTown);
      assert.equal(text.includes(catalogs.app.townFacilityAccess),safeTown);
      assert.equal(text.includes(catalogs.app.fieldHelpEncounter),!safeTown);
      assert.equal(text.includes(catalogs.field.terrainFpHelp),!safeTown);
    }
  } finally {delete globalThis.translateMapHelp}
});
