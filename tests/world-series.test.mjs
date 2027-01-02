import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {parsePack, formatMessage} from '../src/i18n/catalog.mjs';

const {outputFiles} = await build({entryPoints:['src/ui/WorldSeriesStatus.tsx'], bundle:true, write:false,
  format:'esm', platform:'node', jsx:'automatic', jsxImportSource:'preact'});
const {WorldSeriesStatus} = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
function text(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(text).join(' ');
  return node?.props ? text(node.props.children) : '';
}
function display(me, locale='ko', children) {
  const path = `src/i18n/locales/${locale}/player.yaml`;
  const messages = parsePack(readFileSync(path, 'utf8'), path);
  const t = (key, values={}) => formatMessage(messages[key.slice('player.'.length)], values);
  return text(WorldSeriesStatus({me, t, locale, children}));
}

test('스토리와 모드 미확인 상태에서는 개방 여부와 무관하게 진행도만 표시한다', () => {
  const controls = '캐릭터와 모드 선택';
  const me = {achievementSeasonId:'initial', worldSeries:{
    seasonId:'initial', serviceStatus:'OPEN', qualified:true, unlocked:true, reason:null, remaining:[],
    progress:{number:1,completed:3,total:10,percent:30}
  }};
  for (const playMode of ['SEASON', undefined]) {
    assert.equal(display({playMode}, 'ko', controls), '');
    assert.equal(display({...me, playMode, achievementSeasonId:'other'}, 'ko', controls), '');
    const result = display({...me, playMode}, 'ko', controls);
    assert.match(result, /가람편.*3\/10.*30%/);
    assert.doesNotMatch(result, /오픈월드|모드 선택|모든 맵|잠김/);
  }
  assert.match(display({...me, playMode:'WORLD_STORY'}, 'ko', controls), /오픈월드.*캐릭터와 모드 선택/);
});

test('오픈월드 상태와 남은 에피소드는 서버 응답을 따른다', () => {
  const me = {playMode:'WORLD_STORY', achievementSeasonId:'initial', worldSeries:{seasonId:'initial', serviceStatus:'PREPARING', qualified:false, unlocked:false,
    reason:'INCOMPLETE', remaining:[{id:'last', ko:'남은 약속', en:'The Remaining Promise'}]}};
  assert.match(display(me), /남은 에피소드 1개.*남은 약속/);
  assert.match(display(me, 'en'), /Episodes remaining: 1.*The Remaining Promise/);
  assert.match(display(me), /오픈월드는 준비 중입니다/);
  me.worldSeries.progress={number:1,completed:3,total:10,percent:30};
  assert.match(display(me), /가람편.*3\/10.*30%/);
  assert.match(display(me,'en'), /Garam’s Story.*30%/);
  assert.match(display({...me,worldSeries:{...me.worldSeries,progress:{...me.worldSeries.progress,number:2}}}), /캐릭터 스토리 2/);
  assert.match(display({...me,playMode:'WORLD_STORY'}), /모든 맵/);
  me.worldSeries = {seasonId:'initial', serviceStatus:'PREPARING', qualified:true, unlocked:false, reason:null, remaining:[]};
  assert.match(display(me), /오픈월드는 준비 중입니다.*오픈월드 전용 캐릭터/);
  assert.match(display(me, 'en'), /Open World is in development.*Open World character/);
  me.worldSeries = {...me.worldSeries, serviceStatus:'OPEN', unlocked:true};
  assert.doesNotMatch(display(me), /준비 중|서비스 개방 후/);
  assert.match(display(me), /오픈월드 전용 캐릭터/);
  assert.doesNotMatch(display(me), /남은 약속/);
  me.achievementSeasonId = 'second';
  assert.match(display(me), /기록을 확인할 수 없습니다/);
  me.worldSeries = {seasonId:'second', unlocked:false, reason:'CATALOG_UNAVAILABLE', remaining:[]};
  assert.match(display(me), /목록이 준비되지 않았습니다/);
});

test('미확인 상태나 모순된 응답에서는 개방으로 표시하지 않는다', () => {
  for (const worldSeries of [undefined,
    {seasonId:'initial',serviceStatus:'PREPARING',qualified:true,unlocked:true,reason:null,remaining:[]}, {seasonId:'initial',unlocked:true},
    {seasonId:'initial',unlocked:true,reason:'UNVERIFIED',remaining:[]},
    {seasonId:'initial',unlocked:true,reason:null,remaining:[{}]}]) {
    assert.match(display({playMode:'WORLD_STORY', achievementSeasonId:'initial',worldSeries}), /잠김/);
  }
});

test('기간 의뢰는 개방된 오픈월드에 입장한 캐릭터에게만 표시한다', async () => {
  const {outputFiles} = await build({bundle:true, entryPoints:['src/client/timedEvents.ts'], write:false, format:'esm'});
  const {canUseTimedEvents} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
  const worldSeries = {serviceStatus:'OPEN', unlocked:true};
  assert.equal(canUseTimedEvents(), false);
  assert.equal(canUseTimedEvents({playMode:'SEASON', worldSeries}), false);
  assert.equal(canUseTimedEvents({playMode:'WORLD_STORY', worldSeries:{serviceStatus:'PREPARING'}}), false);
  assert.equal(canUseTimedEvents({playMode:'WORLD_STORY', worldSeries}), true);
});

test('시즌 일정과 종료 안내는 한국 시간 및 서버의 24시간 경계를 따른다',async()=>{
  const {outputFiles}=await build({entryPoints:['src/ui/WorldSeasonNotice.tsx'],bundle:true,write:false,
    format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact'});
  const {WorldSeasonNotice}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
  const day=86400;
  const season={startsAt:Date.parse('2026-01-04T15:00:00Z')/1000,policyVersion:1};
  season.endsAt=season.startsAt+112*day;
  const path='src/i18n/locales/ko/player.yaml';
  const messages=parsePack(readFileSync(path,'utf8'),path);
  const t=(key,values={})=>formatMessage(messages[key.slice('player.'.length)],values);
  const notice=left=>text(WorldSeasonNotice({season,now:season.endsAt-left,locale:'ko',t}));
  assert.match(notice(15*day),/한국 시간/);
  assert.doesNotMatch(notice(15*day), /년 시즌/);
  Object.assign(season,{startYear:2026,annualNumber:1});
  assert.match(notice(15*day), /2026년 시즌 1/);
  assert.match(notice(14*day),/2주/);
  assert.match(notice(7*day),/1주/);
  assert.match(notice(day),/24시간/);
  assert.match(notice(day-1),/랜덤 의뢰 수령이 마감/);
  assert.match(notice(0),/시즌이 종료/);
  season.battleHold={reason:'BATTLE_RECORD_MISMATCH',operatorReviewAt:season.endsAt+600,nextReviewAt:season.endsAt+day};
  assert.match(notice(-599),/2026년 시즌 1/);
  assert.match(notice(-599),/자동 재시도.*BATTLE_RECORD_MISMATCH/);
  assert.match(notice(-600),/운영 확인.*전투 기록이 누락되었거나 일치하지 않습니다.*BATTLE_RECORD_MISMATCH/);
  const firstReviewMessage=notice(-600);
  season.battleHold.nextReviewAt=season.endsAt+2*day;
  assert.notEqual(notice(-day),firstReviewMessage);
  const englishPlayerPath='src/i18n/locales/en/player.yaml';
  const englishPlayerMessages=parsePack(readFileSync(englishPlayerPath,'utf8'),englishPlayerPath);
  const translatePlayerMessage=(playerMessageKey,playerMessageValues={})=>
    formatMessage(englishPlayerMessages[playerMessageKey.slice('player.'.length)],playerMessageValues);
  assert.match(text(WorldSeasonNotice({season,now:season.endsAt+day,locale:'en',t:translatePlayerMessage})),
    /Battle records are missing or inconsistent.*BATTLE_RECORD_MISMATCH/);
  season.battleHold.reason='UNKNOWN_REASON';
  assert.match(notice(-day),/UNKNOWN_REASON/);
  assert.doesNotMatch(notice(-day),/누락되었거나/);
});

test('길드 활동에서 정식 등급, 달성일, 주간 마감과 지급 여부를 구분한다', async () => {
  const bundle = await build({entryPoints:['src/ui/WorldGuild.tsx'],bundle:true,write:false,
    format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact'});
  const {WorldGuild} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const path = 'src/i18n/locales/ko/guild.yaml';
  const messages = parsePack(readFileSync(path,'utf8'),path);
  const t = (key,values={})=>formatMessage(messages[key.slice('guild.'.length)],values);
  const guild = {rankAt:30,points:30,nextAt:70,surveyDays:['2026-12-28','2026-12-29'],
    remainingDays:0,weekEndsAt:1798988400,awards:[]};
  const render = () => text(WorldGuild({guild,locale:'ko',t}));
  assert.match(render(), /정식 · 누적 공적 30점.*40점.*2026-12-29.*1점 지급 완료.*주간 마감/);
  guild.awards = [
    {activity:'guildQuest',earnedAt:1798988300,points:2,sourceId:'a'},
    {activity:'seasonGuildQuest',earnedAt:1798988200,points:5,sourceId:'b'},
  ];
  assert.match(render(), /길드 일반 의뢰.*2.*길드 시즌 의뢰.*5/);
  guild.research = [{speciesId:'slime',nameTranslations:{ko:'슬라임',en:'Slime'},mapId:'meadow',
    required:['observation','engagement','kill','sample'],confirmed:['observation','kill','engagement'],
    complete:false,reportedAt:null,undamaged:false,materials:['hide'],materialNames:{hide:{ko:'가죽',en:'Hide'}},
    mapNames:{ko:'초원',en:'Meadow'},observedActions:['ATTACK'],mutations:['harden'],effects:[]}];
  assert.match(render(), /슬라임.*3.*4.*초원.*관찰.*표본.*기본 공격.*가죽.*경화.*변이 확인/);
  assert.doesNotMatch(render(), /최초 보고/);
  assert.doesNotMatch(render(), /경화를 소모|표본 가공/);
  Object.assign(guild.research[0],{sampleMaterials:['hide'],processing:[
    {materialId:'hide',inputQuantity:2,outputNames:{ko:'표준 가죽'},cities:[{ko:'이슬론'}]},
  ]});
  guild.research[0].confirmed.push('sample');
  Object.assign(guild.research[0],{complete:true,undamaged:true,effects:['harden']});
  const reportPanel = () => text(WorldGuild({guild,locale:'ko',t,report:()=>{}}));
  guild.regions=[];
  assert.match(reportPanel(), /조사 완료 1종/);
  assert.match(reportPanel(), /온전한 표본.*효과 발동 확인.*최초 보고/);
  assert.match(reportPanel(), /표본 가공.*가죽.*2개.*표준 가죽.*이슬론.*경화를 소모/);
  assert.doesNotMatch(reportPanel(), /밀치는 거리|흡수 기회/);
  guild.research[0].reportedAt = 1798988300;
  assert.match(reportPanel(), /보고 완료/);
  assert.doesNotMatch(reportPanel(), /최초 보고/);
  guild.regions = [{mapId:'lake',mapNames:{ko:'호수'},reportedAt:null}];
  const regional = () => text(WorldGuild({guild,locale:'ko',t,reportRegion:()=>{}}));
  assert.match(regional(), /호수.*조사 제출/);
  assert.match(regional(), /조사 완료 0종 · 지역 1곳/);
  guild.regions[0].reportedAt = 1798988300;
  assert.match(regional(), /미보고 0곳 · 전체 1곳/);
  assert.match(regional(), /호수.*보고 완료/);
  assert.doesNotMatch(regional(), /조사 제출/);
  guild.benefits = {preferences:["local"],limit:3,showTitle:true,canShowTitle:true,regions:[{mapId:"lake",mapNames:{ko:"호수"},completed:2,points:7}]};
  assert.match(render(), /선호 의뢰 조건.*1\/3.*✓\s+현재 도시.*호수.*완료 2건.*공적 7점.*칭호 숨기기/);
  const commands = [];
  const panel = WorldGuild({guild,locale:'ko',t,configure:(...args)=>commands.push(args)});
  function buttons(node){
    if (Array.isArray(node)) return node.flatMap(buttons);
    if (!node?.props) return [];
    return node.type === 'button' ? [node] : buttons(node.props.children);
  }
  const find = label=>buttons(panel).find(button=>text(button).includes(label));
  find('현재 도시').props.onClick();
  find('시즌 의뢰').props.onClick();
  find('칭호 숨기기').props.onClick();
  assert.deepEqual(commands,[[[],true],[['local','season'],true],[['local'],false]]);
  guild.benefits.limit = 1;
  const apprentice = WorldGuild({guild,locale:'ko',t,configure:()=>{}});
  assert.ok(buttons(apprentice).find(button=>text(button).includes('시즌 의뢰')).props.disabled);
  guild.remainingDays = 1;
  assert.match(render(), /조사가 필요한 날 · 1일/);
  guild.weekEndsAt = null;
  assert.doesNotMatch(render(), /주간 마감|조사가 필요한 날/);
});

test('시즌 명세서는 계정 사용 가능 잔액과 원천 시즌별 지급액을 따로 표시한다', async () => {
  const bundle = await build({entryPoints:['src/ui/PointStatement.tsx'],bundle:true,write:false,
    format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact'});
  const {PointStatement} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const path = 'src/i18n/locales/ko/player.yaml';
  const messages = parsePack(readFileSync(path,'utf8'),path);
  const t = (key,values={})=>formatMessage(messages[key.slice('player.'.length)],values);
  const history = {balance:0,awards:[]};
  const render = () => text(PointStatement({history,locale:'ko',t}));
  assert.match(render(), /확정된 시즌 지급 내역이 없습니다/);
  assert.match(render(), /시즌 포인트를 모으는 활동.*도시 탐방.*야외 조사.*직접 전투 승리.*길드 공적/);
  history.pendingSeasons = [{worldId:'main',seasonId:'s2',startYear:2026,annualNumber:2}];
  assert.match(render(), /시즌 포인트 정산 중.*2026년 시즌 2/);
  assert.doesNotMatch(render(), /지급액 0점|확정된 시즌 지급 내역이 없습니다/);
  history.balance = 70;
  const goals = {cities:{count:3,required:3,points:20},surveys:{count:0,required:3,points:0},
    victories:{count:10,required:10,points:30},guild:{count:0,required:1,points:0}};
  history.awards.push({worldId:'main',seasonId:'s1',startYear:2026,annualNumber:1,
    awardedAt:1798988300,total:50,goals,evidence:[{goal:'cities',source_id:'iseulon',confirmed_at:1798988100}]});
  assert.match(render(), /2026년 시즌 2.*2026년 시즌 1/);
  history.pendingSeasons = [];
  assert.doesNotMatch(render(), /정산 중/);
  assert.match(render(), /사용 가능한 시즌 포인트 · 70점.*2026년 시즌 1.*지급액 50점.*도시 탐방.*iseulon.*직접 전투 승리/);
});

test('장비 승계 정산 대기와 사용 기록 보류를 빈 후보로 표시하지 않는다', async () => {
  const bundle = await build({entryPoints:['src/ui/EquipmentComparison.tsx'],bundle:true,write:false,
    format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact'});
  const {EquipmentComparison} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const path = 'src/i18n/locales/ko/player.yaml';
  const messages = parsePack(readFileSync(path,'utf8'),path);
  const t = (key,values={})=>formatMessage(messages[key.slice('player.'.length)],values);
  const render = preview => text(EquipmentComparison({preview,selected:[],locale:'ko',t}));
  const pending = render({settlementPending:true});
  assert.match(pending,/정산 중/);
  const suspended = render({settlementPending:true,choiceSuspended:true});
  assert.match(suspended,/장애.*복구 후.*7일/);
  assert.doesNotMatch(suspended,/정산 중|없습니다/);
  assert.doesNotMatch(pending,/없습니다/);
  const saved = {frozenAt:1798988300,settlementPending:false,candidates:[],maxWeightG:3000,maxItems:3,
    selectedWeightG:0,excessWeightG:0,excessItems:0};
  for(const [excessItems,excessWeightG,ko,en] of [
    [0,20,'한도 초과 · 20g','Over limit · 20 g'],[1,0,'한도 초과 · 1개','Over limit · Item count +1'],
    [2,20,'한도 초과 · 2개, 20g','Over limit · 2 items, 20 g'],[0,0,'','']
  ]){
    for(const [locale,expected] of [['ko',ko],['en',en]]){
      const file='src/i18n/locales/'+locale+'/player.yaml';
      const pack=parsePack(readFileSync(file,'utf8'),file);
      const preview={...saved,excessItems,excessWeightG,selectedWeightG:3000+excessWeightG};
      const labels=[];
      text(EquipmentComparison({preview,selected:[],locale,t:(key,values={})=>{
        const message=formatMessage(pack[key.slice('player.'.length)],values);
        if(key.startsWith('player.carryOver')) labels.push(message);
        return message;
      }}));
      assert.deepEqual(labels,expected?[expected]:[]);
    }
  }
  assert.match(render(saved),/확정한 마감 기록.*없습니다/);
  assert.match(render({...saved,targetSeasonId:"two",maxAp:24}),/최대 AP 24/);
  assert.match(render({...saved,targetSeasonId:"two",maxAp:null,fitsBag:false}),/가방 무게.*동시에 착용/);
  const candidates = ['방패','장갑'].map((ko,index)=>({instanceId:String(index),nameTranslations:{ko},
    completedAt:1798988300,status:'candidate',currentDurability:10,maxDurability:20,weightG:90}));
  candidates[0].surveyId="survey";
  const confirmation = text(EquipmentComparison({preview:{...saved,candidates},selected:['1'],confirming:true,locale:'ko',t}));
  assert.match(confirmation,/포기.*방패.*가방으로 수령.*장갑/);
  assert.match(confirmation,/정밀 추적 완료.*전투 완료/);
  assert.match(render({...saved,usageRecoveredAt:1798988310}),/완료 전투 기록.*승계 후보를 복구/);
  const recovery = render({...saved,recovery:true,choiceEndsAt:1798988300});
  assert.match(recovery,/복구.*한국 시간/);
  const expired = render({...saved,choiceExpired:true,recovery:true,choiceEndsAt:1798988300});
  assert.match(expired,/기회가 만료/);
  assert.doesNotMatch(expired,/없습니다|복구 후/);
  const held = render({...saved,usageUnderReview:true});
  assert.match(held,/확인 중/);
  assert.doesNotMatch(held,/없습니다/);
  assert.match(render({...saved,frozenAt:null}),/달라질 수 있습니다/);
});

test('시즌 상점은 귀속과 초기화, 구매 후 잔액, 구매 제한 사유를 구분한다', async()=>{
  const bundle = await build({entryPoints:['src/ui/SeasonOffers.tsx'],bundle:true,write:false,
    format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact'});
  const {SeasonOffers} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const path = 'src/i18n/locales/ko/player.yaml';
  const messages = parsePack(readFileSync(path,'utf8'),path);
  const t = (key,values={})=>formatMessage(messages[key.slice('player.'.length)],values);
  const coin = {price:20,quantity:10,used:0,limit:2,available:true,costumeId:null};
  const outfit = {...coin,costumeId:'trial',price:50,limit:1,nameTranslations:{ko:'여행복'}};
  const render = (balance,offer)=>text(SeasonOffers({shop:{balance,offers:[offer]},locale:'ko',t,selected:offer}));
  assert.match(render(50,coin),/10 P.*시즌 종료 시 초기화.*잔액 30점.*구매 확정/);
  assert.match(render(30,outfit),/여행복.*계정에 영구.*20점 부족/);
  for (const item of [{...coin,used:2},{...outfit,available:false}]) {
    assert.doesNotMatch(render(100,item),/구매 확정/);
  }
});

test('선호 조건은 수락·완료 대상에만 적용하고 같은 도시와 의뢰 종류를 구분한다', async ()=>{
  const bundle = await build({entryPoints:['src/client/guildPreferences.ts'],bundle:true,write:false,format:'esm',platform:'node'});
  const {matchesPreference} = await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const main = {action:'accept',canExecute:false,destination:{cityId:'lake'}};
  const seasonal = {...main,offerId:'one',type:'season'};
  assert.equal(matchesPreference(main,'hill',['ready','local']),false);
  assert.equal(matchesPreference(main,'lake',['local']),true);
  assert.equal(matchesPreference(main,'hill',['main']),true);
  assert.equal(matchesPreference(seasonal,'hill',['main','random']),false);
  assert.equal(matchesPreference(seasonal,'hill',['season']),true);
  assert.equal(matchesPreference({...main,canExecute:true},'hill',['ready']),true);
  assert.equal(matchesPreference({...main,action:null},'lake',['local','main']),false);
});

test('공방 완료 예정과 마감이 같으면 이전 시즌 정산을 안내하고 기존 주문 재확인은 허용한다',async()=>{
  const {outputFiles}=await build({entryPoints:['src/ui/workshopSeasonTiming.ts'],bundle:true,write:false,
    format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact'});
  const {workshopSeasonTiming,workshopSeasonMessage}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const endsAt=Date.parse('2026-04-26T15:00:00Z')/1000;
  let now=endsAt-60;
  const me={openWorldOnly:true,worldSeason:{endsAt}};
  const client={state:{me},readServerTimestamp:()=>now};
  const timing=(seconds,submitted=false)=>workshopSeasonTiming(client,seconds,submitted);
  const path='src/i18n/locales/ko/workshop.yaml';
  const pack=parsePack(readFileSync(path,'utf8'),path);
  const translate=(key,values={})=>formatMessage(pack[key.slice('workshop.'.length)],values);
  const message=seconds=>workshopSeasonMessage(timing(seconds),'ko',translate);
  assert.match(message(59),/23:59.*00:00.*한국 시간/);
  assert.doesNotMatch(message(59),/이번 시즌에 정산/);
  for(const seconds of [60,61]) assert.match(message(seconds),/이번 시즌에 정산/);
  assert.equal(timing(60).blocked,false);
  now=endsAt;
  assert.equal(timing(60).blocked,true);
  assert.equal(timing(60,true).blocked,false);
  assert.equal(timing(60,true).estimatedReadyAt,undefined);
  me.openWorldOnly=false;
  assert.equal(timing(60),undefined);
});

test('전용 캐릭터는 가람과 업적 시즌을 공유해도 프롤로그를 열지 않는다', async () => {
  const bundle = await build({entryPoints:['src/client/worldSeriesContract.ts'],bundle:true,write:false,
    format:'esm',platform:'node'});
  const {canOpenCharacterStory} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  assert.equal(canOpenCharacterStory({}), true);
  assert.equal(canOpenCharacterStory({achievementSeasonId:'initial', playMode:'STORY'}), true);
  assert.equal(canOpenCharacterStory({achievementSeasonId:'initial', openWorldOnly:true}), false);
  assert.equal(canOpenCharacterStory({playMode:'WORLD_STORY'}), false);
});

test('승계 잔여 300g에서 320g은 차단하고 정확히 300g과 선택 해제는 허용한다',async()=>{
  const bundle = await build({entryPoints:['src/ui/EquipmentComparison.tsx'],bundle:true,write:false,
    format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact'});
  const {EquipmentComparison} = await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const candidates = [900,1800,320,300,null].map((weightG,index)=>({instanceId:String(index),weightG,
    nameTranslations:{ko:'장비',en:'Gear'},status:'candidate',completedAt:1798988300}));
  for (const locale of ['ko','en']) {
    const calls = [];
    const view = EquipmentComparison({preview:{candidates,maxWeightG:3000,selectedWeightG:2700,maxItems:3},
      selected:['0','1'],locked:false,locale,t:key=>key,compare:ids=>calls.push(ids)});
    const inputs = [];
    function collectInputs(node) {
      if (Array.isArray(node)) node.forEach(collectInputs);
      else if (node?.type==='input') inputs.push(node.props);
      else if (node?.props) collectInputs(node.props.children);
    }
    collectInputs(view);
    assert.deepEqual(inputs.map(input=>input.disabled),[false,false,true,false,true]);
    for (const index of [2,3,4,0]) inputs[index].onChange();
    assert.deepEqual(calls,[['0','1','3'],['1']]);
  }
});
