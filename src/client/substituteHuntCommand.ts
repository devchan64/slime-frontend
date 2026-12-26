import type {Client} from './api';
import {isCommandOutcomeUncertain} from './response';
import {GAME_STATE_PATH} from './travelContract';
import {SUBSTITUTE_HUNT_PATH,parseSubstituteHuntReceipt,type SubstituteHuntReceipt} from './substituteHunt';
type PendingHuntCommand={requestId:string;expectedVersion:number;encounterId:string};
const SESSION_HUNT_COMMANDS=new WeakMap<Client,SubstituteHuntCommand>();
export function currentHuntSessionIdentity(currentGameClient:Client){return JSON.stringify([currentGameClient.tokens?.user_id,currentGameClient.state?.generation,currentGameClient.state?.me.id]);}
export class SubstituteHuntCommand {
 pendingHuntRequest:PendingHuntCommand|null=null;
 completedHuntReceipt:SubstituteHuntReceipt|null=null;
 activeHuntPromise:Promise<SubstituteHuntReceipt>|null=null;
 readonly originalSessionIdentity:string;
 constructor(private currentGameClient:Client){this.originalSessionIdentity=currentHuntSessionIdentity(currentGameClient);}

 private requireHuntSession() {
   if (!this.currentGameClient.state || currentHuntSessionIdentity(this.currentGameClient) !== this.originalSessionIdentity) {
     throw new Error('대체 사냥 세션이 변경되었습니다.');
   }
   return this.currentGameClient.state;
 }

 async executeHuntCommand(currentEncounterIdentifier:string, currentPlayerVersion:number):Promise<SubstituteHuntReceipt> {
   const currentPlayerState = this.requireHuntSession();
   if (this.pendingHuntRequest && this.pendingHuntRequest.encounterId !== currentEncounterIdentifier) {
     throw new Error('이전 대체 사냥 결과를 먼저 확인하세요.');
   }
   if (this.activeHuntPromise) return this.activeHuntPromise;
   if (!this.pendingHuntRequest && currentPlayerVersion < currentPlayerState.me.version) {
     throw new Error('사냥 목록이 현재 상태보다 오래되었습니다. 다시 조회하세요.');
   }
   this.pendingHuntRequest ??= {
     requestId:crypto.randomUUID(), expectedVersion:currentPlayerVersion, encounterId:currentEncounterIdentifier,
   };
   this.activeHuntPromise = this.submitHuntRequest(this.pendingHuntRequest);
   try {
     return await this.activeHuntPromise;
   } finally {
     this.activeHuntPromise = null;
   }
 }

 // 지급을 확인한 뒤에는 메뉴를 다시 열어도 상태만 조회한다.
 private async submitHuntRequest(originalHuntRequest: PendingHuntCommand): Promise<SubstituteHuntReceipt> {
   if (!this.completedHuntReceipt) {
     try {
       const receivedHuntResult = await this.currentGameClient.request(SUBSTITUTE_HUNT_PATH, originalHuntRequest);
       this.requireHuntSession();
       this.completedHuntReceipt = parseSubstituteHuntReceipt(
         receivedHuntResult, originalHuntRequest.requestId, originalHuntRequest.encounterId,
       );
     } catch (huntRequestError) {
       if (!isCommandOutcomeUncertain(huntRequestError)) this.pendingHuntRequest = null;
       throw huntRequestError;
     }
   }

   const confirmedHuntReceipt = this.completedHuntReceipt;
   const receivedPlayerState = await this.currentGameClient.request(GAME_STATE_PATH);
   const currentPlayerState = this.requireHuntSession();
   if (receivedPlayerState?.me?.id !== currentPlayerState.me.id || receivedPlayerState.generation !== currentPlayerState.generation) {
     throw new Error('대체 사냥 응답의 세션이 다릅니다.');
   }
   const minimumPlayerVersion = Math.max(currentPlayerState.me.version, confirmedHuntReceipt.substituteHunt.playerVersion);
   if (!Number.isSafeInteger(receivedPlayerState.me.version) || receivedPlayerState.me.version < minimumPlayerVersion) {
     throw new Error('대체 사냥 이후의 최신 상태가 필요합니다.');
   }
   this.currentGameClient.accept(receivedPlayerState);
   this.pendingHuntRequest = null;
   this.completedHuntReceipt = null;
   return confirmedHuntReceipt;
 }
}
export function getSubstituteHuntCommand(currentGameClient:Client){
 let currentCommandController=SESSION_HUNT_COMMANDS.get(currentGameClient);
 if(!currentCommandController||currentCommandController.originalSessionIdentity!==currentHuntSessionIdentity(currentGameClient)){
  currentCommandController=new SubstituteHuntCommand(currentGameClient);SESSION_HUNT_COMMANDS.set(currentGameClient,currentCommandController);
 }
 return currentCommandController;
}
