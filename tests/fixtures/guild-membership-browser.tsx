import {GuildRecruitmentPanel} from '../../src/ui/GuildRecruitmentPanel';
import {ApiError} from '../../src/client/response';
import type {Client} from '../../src/client/api';
import {render} from 'preact';
import {PlayerSettings} from '../../src/ui/PlayerSettings';
import {setLocale,t} from '../../src/i18n';
import type {State} from '../../src/client/types';
const currentAssertionsList:string[]=[];
function assertMembershipCondition(currentCondition:unknown,currentDescription:string){
 if(!currentCondition)throw new Error(currentDescription);
 currentAssertionsList.push(currentDescription);
}
const currentPlayerRecord={id:'hero',name:'모험가',mode:'LOBBY',coins:27,cp:10,sp:0,
 attributes:{body:1,intelligence:1,spirit:1},skills:{physical_activity:1,literacy:1,speaking:1},
 citizenshipSummary:{records:[]},guildMembership:{guildId:'adventurers-guild',playerId:'hero',certificateStatus:'ISSUED'}} as unknown as State['me'];
const currentWaitRender=()=>new Promise(currentResolveCallback=>setTimeout(currentResolveCallback,80));
async function renderMembershipPlayer(){
 render(<PlayerSettings me={currentPlayerRecord} disabled={false} expanded command={()=>{throw new Error('표시 검사 중 명령 실행');}}/>,document.getElementById('root')!);
 await currentWaitRender();
}
async function checkRecruitmentChanges(){
 let playerVersion=1;
 let registered=false;
 let rejectChange=false;
 let failRead=false;
 const writes:number[]=[];
 const client={
   state:{map:{id:'city',name:'도시'},serverTime:10,me:{id:'hero',mode:'FIELD',version:1,
     citizenshipSummary:{records:[{cityId:'city',status:'VALID',startsAt:1,expiresAt:100}]}}},
   async request(_path:string,body?:{registered:boolean;expectedVersion:number}){
     if(!body){
       if(failRead)throw new Error('offline');
       return {playerVersion,entries:registered?[{cityId:'city',registeredAt:2}]:[]};
     }
     writes.push(body.expectedVersion);
     if(rejectChange)throw new ApiError('STATE_CHANGED','HTTP 409',409);
     registered=body.registered;
     return {cityId:'city',registered,playerVersion:++playerVersion};
   }
 };
 const root=document.getElementById('root')!;
 render(<GuildRecruitmentPanel gameSessionClient={client as unknown as Client} currentFacilityIdentifier="guild" actionsAreDisabled={false} embeddedPanelEnabled/>,root);
 await currentWaitRender();
 const trigger=()=>root.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
 async function confirmChange(){
   trigger().click();
   root.querySelector<HTMLButtonElement>('dialog[open] button:last-child')!.click();
   await currentWaitRender();
 }
 await confirmChange();
 assertMembershipCondition(trigger().textContent===t('guild.unregister'),'등록 즉시 해제 가능');
 playerVersion++;
 await confirmChange();
 assertMembershipCondition(!registered&&writes.join(',')==='1,3','최신 버전으로 해제');
 rejectChange=true;
 await confirmChange();
 assertMembershipCondition(writes.length===3&&!trigger().disabled&&root.textContent!.includes(t('guild.registrationChanged')),'충돌 시 조회만 하고 사유 표시');
 failRead=true;
 root.querySelector<HTMLButtonElement>('button')!.click();
 await currentWaitRender();
 assertMembershipCondition(trigger().textContent===t('guild.register'),'조회 실패 시 패널 보존');
}

(async()=>{try{
 setLocale(location.hash==='#en'?'en':'ko');
 await renderMembershipPlayer();
 assertMembershipCondition(document.body.textContent!.includes(t('player.guildMembership')),'기본 길드 소속 표시');
 assertMembershipCondition(document.body.textContent!.includes(t('player.guildCertificateIssued')),'기발급 자격증 표시');
 assertMembershipCondition(document.body.textContent!.includes('27P'),'폰 잔액 P 단위 표시');
 assertMembershipCondition(document.body.textContent!.includes(t('player.coins')),'폰 잔액 이름 표시');
 assertMembershipCondition(document.body.textContent!.includes(t('citizenship.empty')),'시민권 미보유와 길드 소속 구분');
 delete currentPlayerRecord.guildMembership;
 await renderMembershipPlayer();
 assertMembershipCondition(!document.body.textContent!.includes(t('player.guildCertificateIssued')),'구형 응답에서 자격증 상태 추측 금지');
 assertMembershipCondition(document.body.textContent!.includes('27P'),'구형 응답 폰 잔액 유지');
 await checkRecruitmentChanges();
 document.body.dataset.result=JSON.stringify({status:'PASS',assertions:currentAssertionsList});
}catch(currentError){document.body.dataset.result=JSON.stringify({status:'FAIL',error:String(currentError),assertions:currentAssertionsList});}})();
