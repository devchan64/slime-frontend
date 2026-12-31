import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const encounterTestBundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  export {reserveWithFieldNotice} from './src/ui/encounterRejection';
  export {ApiError} from './src/client/response';
`},bundle:true,platform:'node',format:'esm',write:false});
const {reserveWithFieldNotice,ApiError}=await import('data:text/javascript;base64,'+Buffer.from(encounterTestBundle.outputFiles[0].text).toString('base64'));
function createFieldSnapshot(){
  return {serverTime:10,generation:1,epoch:1,cursor:1,version:4,map:{id:'marsh'},location:{id:'channel'},
    me:{id:'player',mode:'FIELD',openWorldOnly:true,position:{column:1,row:1},version:3,fp:396},
    monsters:[{id:'frog',state:'AVAILABLE',position:{column:2,row:1}}]};
}
for(const [scenario,expectedNoticeKey] of Object.entries({
  moved:'field.encounterCheckDistance',gone:'field.encounterTargetMissing',busy:'field.approachTargetBusy',
  adjacent:'field.encounterCheckTarget',stale:'field.encounterVersionChanged',failed:'field.encounterRefreshFailed',
  earlier:'field.encounterRefreshFailed',event:'field.encounterTargetMissing',already:'field.encounterTargetMissing',
  login:null,account:null,map:null,selection:null,party:null,story:null,success:null,other:null,
})){
  test('단독 예약 처리 '+scenario,async()=>{
    const originalFieldState=createFieldSnapshot();
    const refreshedFieldState=createFieldSnapshot();
    const requestPathList=[];
    let selectionRemainsCurrent=true;
    const gameSessionClient={
      state:originalFieldState,
      async command(path,body){
        requestPathList.push(path);
        assert.deepEqual(body,{monsterId:'frog'});
        if(scenario==='success')return;
        if(scenario==='already')this.state={...originalFieldState,monsters:[]};
        const rejectionCode={busy:'ENCOUNTER_BUSY',stale:'STALE_STATE',other:'INVALID_STATE'}[scenario]??'OUT_OF_RANGE';
        throw new ApiError(rejectionCode,'409',409);
      },
      async request(path,body){
        requestPathList.push(path);assert.equal(body,undefined);
        switch(scenario){
          case 'moved':refreshedFieldState.monsters[0].position.column++;break;
          case 'gone':refreshedFieldState.monsters=[];break;
          case 'busy':refreshedFieldState.monsters[0].state='RESERVED';break;
          case 'failed':throw new TypeError('offline');
          case 'earlier':refreshedFieldState.version--;break;
          case 'event':this.state={...originalFieldState,monsters:[]};break;
          case 'login':this.state={...originalFieldState,generation:2};break;
          case 'account':this.state={...originalFieldState,me:{...originalFieldState.me,id:'other'}};break;
          case 'map':this.state={...originalFieldState,epoch:2,map:{id:'other'}};break;
          case 'selection':selectionRemainsCurrent=false;break;
        }
        return refreshedFieldState;
      },
      accept(snapshot){this.state=snapshot;},
    };
    if(scenario==='party')originalFieldState.me.partyId='party';
    if(scenario==='story')originalFieldState.me.openWorldOnly=false;
    const reserveSelectedMonster=()=>reserveWithFieldNotice(gameSessionClient,'frog',()=>selectionRemainsCurrent);
    if(['party','story','other'].includes(scenario))await assert.rejects(reserveSelectedMonster(),ApiError);
    else{
      const currentFieldNotice=await reserveSelectedMonster();
      assert.equal(currentFieldNotice?.key??null,expectedNoticeKey);
      if(currentFieldNotice){
        assert.ok(currentFieldNotice.remainsVisible(gameSessionClient.state));
        const refreshedPlayerState=structuredClone(gameSessionClient.state);
        refreshedPlayerState.serverTime++;
        refreshedPlayerState.me.hp=9;
        refreshedPlayerState.me.fp++;
        refreshedPlayerState.me.version++;
        refreshedPlayerState.cursor++;
        assert.equal(currentFieldNotice.remainsVisible(refreshedPlayerState),!['failed','earlier'].includes(scenario));
        assert.equal(currentFieldNotice.remainsVisible({...refreshedPlayerState,epoch:2}),false);
        assert.equal(currentFieldNotice.remainsVisible({...refreshedPlayerState,generation:2}),false);
        if(['busy','gone','moved'].includes(scenario)){
          const sameNameMonster={...originalFieldState.monsters[0],name:'개구리',id:'other'};
          refreshedPlayerState.monsters.unshift(sameNameMonster);
          assert.ok(currentFieldNotice.remainsVisible(refreshedPlayerState));
          refreshedPlayerState.monsters=originalFieldState.monsters;
          assert.equal(currentFieldNotice.remainsVisible(refreshedPlayerState),false);
        }
      }
    }
    assert.deepEqual(requestPathList,['party','story','other','success','already'].includes(scenario)?
      ['/v1/game/encounters/reserve']:['/v1/game/encounters/reserve','/v1/game/state']);
    assert.equal(gameSessionClient.state.me.fp,396);
    if(['earlier','login','selection','event','account','map'].includes(scenario))
      assert.notEqual(gameSessionClient.state,refreshedFieldState);
  });
}
