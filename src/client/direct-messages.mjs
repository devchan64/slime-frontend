// 개인 본문은 이 인스턴스의 메모리에만 보관한다. 공개 상태·영구 저장소와 분리한다.
const DIRECT_MESSAGE_API_ROOT='/v1/direct-messages';
const DIRECT_MESSAGE_PATH = {
  ticket: '/request-id', messages: '/messages', conversations: '/conversations',
  notice: '/notifications', acknowledge: '/acknowledgements', blocks: '/blocks',
};
export const DIRECT_MESSAGE_ERROR = {
  invalidResponse: 'invalidResponse', invalidRecipient: 'invalidRecipient', sessionChanged: 'sessionChanged',
  pendingSend: 'pendingSend', noPendingSend: 'noPendingSend', requestExpired: 'requestExpired', invalidText: 'invalidText',
};
const DIRECT_MESSAGE_REJECTIONS = new Set([
  'DIRECT_MESSAGE_REJECTED', 'DIRECT_MESSAGE_RATE_LIMIT', 'DIRECT_MESSAGE_EXPIRED',
]);
const DIRECT_MESSAGE_TEXT_LIMIT=1000;
const DIRECT_MESSAGE_MAX_SEQUENCE=9223372036854775807n;
export class DirectMessageClientError extends Error {
  constructor(currentErrorKey){super(currentErrorKey);this.messageKey=currentErrorKey;}
}
function requireDirectMessageValue(currentValidValue,currentErrorKey=DIRECT_MESSAGE_ERROR.invalidResponse){
  if(!currentValidValue)throw new DirectMessageClientError(currentErrorKey);
}
function isDirectMessageIdentifier(currentIdentifierValue){return typeof currentIdentifierValue==='string'&&currentIdentifierValue.length>0&&currentIdentifierValue.length<=200;}
function isDirectMessageSequence(currentSequenceValue){return typeof currentSequenceValue==='string'&&/^[1-9][0-9]{0,18}$/.test(currentSequenceValue)&&BigInt(currentSequenceValue)<=DIRECT_MESSAGE_MAX_SEQUENCE;}
function isDirectMessageTimestamp(currentTimestampValue){return Number.isFinite(currentTimestampValue)&&currentTimestampValue>0;}
function validateDirectMessagePage(currentResponseValue){
  requireDirectMessageValue(Array.isArray(currentResponseValue?.entries)&&currentResponseValue.entries.length<=50);
  requireDirectMessageValue(currentResponseValue.nextCursor===null||isDirectMessageSequence(currentResponseValue.nextCursor));
}
export function retainUnexpiredDirectMessages(currentMessageEntries,currentServerTimestamp){
  return currentMessageEntries.filter(currentMessageEntry=>currentMessageEntry.expiresAt>currentServerTimestamp);
}
export class DirectMessageClient {
  constructor(currentRequestFunction,currentSessionFunction,currentClockFunction=()=>performance.now()){
    this.currentRequestFunction=currentRequestFunction;this.currentSessionFunction=currentSessionFunction;
    this.currentSessionIdentity=currentSessionFunction();this.currentClockFunction=currentClockFunction;
    requireDirectMessageValue(isDirectMessageIdentifier(this.currentSessionIdentity?.playerId)&&Number.isSafeInteger(this.currentSessionIdentity?.generation),DIRECT_MESSAGE_ERROR.sessionChanged);
    this.currentPendingRequest=null;this.currentSendActive=false;this.currentClientDisposed=false;this.currentServerAnchor=null;
  }
  disposeDirectMessages(){this.currentClientDisposed=true;this.currentPendingRequest=null;this.currentServerAnchor=null;}
  requireDirectMessageSession(){
    const currentSessionIdentity=this.currentSessionFunction();
    if(this.currentClientDisposed||currentSessionIdentity?.playerId!==this.currentSessionIdentity.playerId||currentSessionIdentity?.generation!==this.currentSessionIdentity.generation){
      this.disposeDirectMessages();throw new DirectMessageClientError(DIRECT_MESSAGE_ERROR.sessionChanged);
    }
  }
  readDirectMessageTime(){
    return this.currentServerAnchor?this.currentServerAnchor.timestamp+(this.currentClockFunction()-this.currentServerAnchor.receivedAt)/1000:0;
  }
  // 서버 시각은 본문과 재시도 기한을 만료시킨다. 응답 전체를 검증한 뒤에만 반영한다.
  acceptDirectMessageTime(currentServerTimestamp,currentRequestStarted){
    requireDirectMessageValue(isDirectMessageTimestamp(currentServerTimestamp));
    this.currentServerAnchor={timestamp:Math.max(this.readDirectMessageTime(),currentServerTimestamp+(this.currentClockFunction()-currentRequestStarted)/1000),receivedAt:this.currentClockFunction()};
  }
  async requestDirectMessageData(currentRequestPath,currentRequestBody,currentRequestMethod){
    this.requireDirectMessageSession();
    // 통신 실패 중에도 계정이 바뀌면 이전 발송 본문과 시계를 폐기한다.
    let currentResponseValue;
    try {
      currentResponseValue = await this.currentRequestFunction(
        DIRECT_MESSAGE_API_ROOT + currentRequestPath, currentRequestBody, currentRequestMethod,
      );
    } finally {
      this.requireDirectMessageSession();
    }
    requireDirectMessageValue(currentResponseValue && typeof currentResponseValue === 'object');
    return currentResponseValue;
  }
  readPendingDirectMessage(){
    this.requireDirectMessageSession();
    if(this.currentPendingRequest&&this.currentPendingRequest.expiresAt<=this.readDirectMessageTime())this.currentPendingRequest=null;
    return this.currentPendingRequest;
  }
  async sendDirectMessageText(currentPeerIdentifier,currentMessageText){
    this.requireDirectMessageSession();
    requireDirectMessageValue(!this.currentSendActive&&!this.readPendingDirectMessage(),DIRECT_MESSAGE_ERROR.pendingSend);
    requireDirectMessageValue(isDirectMessageIdentifier(currentPeerIdentifier)&&currentPeerIdentifier!==this.currentSessionIdentity.playerId,DIRECT_MESSAGE_ERROR.invalidRecipient);
    requireDirectMessageValue(typeof currentMessageText==='string'&&currentMessageText.trim().length>0&&Array.from(currentMessageText).length<=DIRECT_MESSAGE_TEXT_LIMIT,DIRECT_MESSAGE_ERROR.invalidText);
    this.currentSendActive=true;
    try{
      const currentRequestStarted=this.currentClockFunction();
      const currentRequestTicket=await this.requestDirectMessageData(DIRECT_MESSAGE_PATH.ticket);
      requireDirectMessageValue(currentRequestTicket.playerId===this.currentSessionIdentity.playerId&&typeof currentRequestTicket.requestId==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(currentRequestTicket.requestId));
      const currentIssuedTimestamp=parseInt(currentRequestTicket.requestId.replaceAll('-','').slice(0,12),16)/1000;
      requireDirectMessageValue(currentRequestTicket.firstSendBefore===currentIssuedTimestamp+60&&currentRequestTicket.expiresAt===currentIssuedTimestamp+30*86400);
      this.acceptDirectMessageTime(currentIssuedTimestamp,currentRequestStarted);
      requireDirectMessageValue(this.readDirectMessageTime()<currentRequestTicket.firstSendBefore,DIRECT_MESSAGE_ERROR.requestExpired);
      this.currentPendingRequest=Object.freeze({payload:Object.freeze({requestId:currentRequestTicket.requestId,recipientId:currentPeerIdentifier,text:currentMessageText}),expiresAt:currentRequestTicket.expiresAt});
      return await this.submitPendingDirectMessage();
    }finally{this.currentSendActive=false;}
  }
  async retryPendingDirectMessage(){
    requireDirectMessageValue(!this.currentSendActive,DIRECT_MESSAGE_ERROR.pendingSend);
    requireDirectMessageValue(this.readPendingDirectMessage(),DIRECT_MESSAGE_ERROR.noPendingSend);
    this.currentSendActive=true;
    try{return await this.submitPendingDirectMessage();}finally{this.currentSendActive=false;}
  }
  async submitPendingDirectMessage(){
    const currentPendingRequest=this.readPendingDirectMessage();
    requireDirectMessageValue(currentPendingRequest,DIRECT_MESSAGE_ERROR.noPendingSend);
    try{
      const currentSendReceipt=await this.requestDirectMessageData(DIRECT_MESSAGE_PATH.messages,currentPendingRequest.payload);
      requireDirectMessageValue(isDirectMessageSequence(currentSendReceipt.messageId)&&isDirectMessageTimestamp(currentSendReceipt.sentAt));
      this.currentPendingRequest=null;
      return currentSendReceipt;
    }catch(currentRequestError){
      // 명시적인 서버 거절만 해제한다. 통신·응답 해석 실패는 원래 ID로 재확인한다.
      if(DIRECT_MESSAGE_REJECTIONS.has(currentRequestError?.code))this.currentPendingRequest=null;
      throw currentRequestError;
    }
  }
  async listDirectMessageConversations(currentBeforeSequence=null){
    requireDirectMessageValue(currentBeforeSequence===null||isDirectMessageSequence(currentBeforeSequence));
    const currentRequestStarted = this.currentClockFunction();
    const currentConversationPage=await this.requestDirectMessageData(DIRECT_MESSAGE_PATH.conversations+(currentBeforeSequence?'?before='+currentBeforeSequence:''));
    validateDirectMessagePage(currentConversationPage);
    requireDirectMessageValue(isDirectMessageTimestamp(currentConversationPage.serverTime));
    const currentPeerIdentifiers=new Set();
    for(const currentConversationEntry of currentConversationPage.entries){
      requireDirectMessageValue(isDirectMessageIdentifier(currentConversationEntry.playerId)&&currentConversationEntry.playerId!==this.currentSessionIdentity.playerId&&typeof currentConversationEntry.name==='string'&&isDirectMessageSequence(currentConversationEntry.latestMessageId)&&isDirectMessageTimestamp(currentConversationEntry.sentAt)&&!currentPeerIdentifiers.has(currentConversationEntry.playerId));
      currentPeerIdentifiers.add(currentConversationEntry.playerId);
    }
    this.acceptDirectMessageTime(currentConversationPage.serverTime, currentRequestStarted);
    return currentConversationPage;
  }
  async readDirectMessageHistory(currentPeerIdentifier,currentBeforeSequence=null){
    requireDirectMessageValue(isDirectMessageIdentifier(currentPeerIdentifier)&&currentPeerIdentifier!==this.currentSessionIdentity.playerId,DIRECT_MESSAGE_ERROR.invalidRecipient);
    requireDirectMessageValue(currentBeforeSequence===null||isDirectMessageSequence(currentBeforeSequence));
    const currentRequestStarted = this.currentClockFunction();
    const currentHistoryPage=await this.requestDirectMessageData(DIRECT_MESSAGE_PATH.conversations+'/'+encodeURIComponent(currentPeerIdentifier)+DIRECT_MESSAGE_PATH.messages+(currentBeforeSequence?'?before='+currentBeforeSequence:''));
    validateDirectMessagePage(currentHistoryPage);
    requireDirectMessageValue(isDirectMessageTimestamp(currentHistoryPage.serverTime)&&currentHistoryPage.peer?.playerId===currentPeerIdentifier&&typeof currentHistoryPage.peer.name==='string'&&typeof currentHistoryPage.blocked==='boolean');
    let currentPreviousSequence=0n;
    for(const currentMessageEntry of currentHistoryPage.entries){
      requireDirectMessageValue(isDirectMessageSequence(currentMessageEntry.messageId)&&BigInt(currentMessageEntry.messageId)>currentPreviousSequence
        &&(currentBeforeSequence===null||BigInt(currentMessageEntry.messageId)<BigInt(currentBeforeSequence))
        &&((currentMessageEntry.senderId===this.currentSessionIdentity.playerId&&currentMessageEntry.recipientId===currentPeerIdentifier)||(currentMessageEntry.recipientId===this.currentSessionIdentity.playerId&&currentMessageEntry.senderId===currentPeerIdentifier))
        &&typeof currentMessageEntry.text==='string'&&Array.from(currentMessageEntry.text).length>0&&Array.from(currentMessageEntry.text).length<=DIRECT_MESSAGE_TEXT_LIMIT
        &&isDirectMessageTimestamp(currentMessageEntry.sentAt)&&isDirectMessageTimestamp(currentMessageEntry.expiresAt)&&currentMessageEntry.expiresAt>currentMessageEntry.sentAt);
      currentPreviousSequence=BigInt(currentMessageEntry.messageId);
    }
    this.acceptDirectMessageTime(currentHistoryPage.serverTime, currentRequestStarted);
    return {...currentHistoryPage,entries:retainUnexpiredDirectMessages(currentHistoryPage.entries,this.readDirectMessageTime())};
  }
  async readDirectMessageNotice(){
    const currentRequestStarted = this.currentClockFunction();
    const currentNoticeValue=await this.requestDirectMessageData(DIRECT_MESSAGE_PATH.notice);
    requireDirectMessageValue(isDirectMessageTimestamp(currentNoticeValue.serverTime)&&Number.isSafeInteger(currentNoticeValue.count)&&currentNoticeValue.count>=0&&(currentNoticeValue.count===0?currentNoticeValue.latestMessageId===null:isDirectMessageSequence(currentNoticeValue.latestMessageId)));
    this.acceptDirectMessageTime(currentNoticeValue.serverTime, currentRequestStarted);
    return currentNoticeValue;
  }
  async acknowledgeDirectMessages(currentMessageIdentifiers){
    requireDirectMessageValue(Array.isArray(currentMessageIdentifiers)&&currentMessageIdentifiers.length>0&&currentMessageIdentifiers.length<=100&&currentMessageIdentifiers.every(isDirectMessageSequence)&&new Set(currentMessageIdentifiers).size===currentMessageIdentifiers.length);
    const currentReceiptValue=await this.requestDirectMessageData(DIRECT_MESSAGE_PATH.acknowledge,{messageIds:currentMessageIdentifiers});
    requireDirectMessageValue(Array.isArray(currentReceiptValue.messageIds)&&currentReceiptValue.messageIds.every(currentMessageIdentifier=>currentMessageIdentifiers.includes(currentMessageIdentifier))&&new Set(currentReceiptValue.messageIds).size===currentReceiptValue.messageIds.length);
    return currentReceiptValue;
  }
  async setDirectMessageBlock(currentPeerIdentifier,currentBlockedValue){
    requireDirectMessageValue(isDirectMessageIdentifier(currentPeerIdentifier)&&currentPeerIdentifier!==this.currentSessionIdentity.playerId,DIRECT_MESSAGE_ERROR.invalidRecipient);
    requireDirectMessageValue(typeof currentBlockedValue==='boolean');
    const currentBlockReceipt=await this.requestDirectMessageData(DIRECT_MESSAGE_PATH.blocks+'/'+encodeURIComponent(currentPeerIdentifier),{blocked:currentBlockedValue},'PUT');
    requireDirectMessageValue(currentBlockReceipt.playerId===currentPeerIdentifier&&currentBlockReceipt.blocked===currentBlockedValue);
    return currentBlockReceipt;
  }
  async listDirectMessageBlocks(currentAfterIdentifier=null){
    requireDirectMessageValue(currentAfterIdentifier===null||isDirectMessageIdentifier(currentAfterIdentifier));
    const currentBlockPage=await this.requestDirectMessageData(DIRECT_MESSAGE_PATH.blocks+(currentAfterIdentifier?'?after='+encodeURIComponent(currentAfterIdentifier):''));
    requireDirectMessageValue(Array.isArray(currentBlockPage.entries)&&currentBlockPage.entries.length<=50&&(currentBlockPage.nextCursor===null||isDirectMessageIdentifier(currentBlockPage.nextCursor)));
    for(const currentBlockedEntry of currentBlockPage.entries)requireDirectMessageValue(isDirectMessageIdentifier(currentBlockedEntry.playerId)&&typeof currentBlockedEntry.name==='string');
    return currentBlockPage;
  }
}
