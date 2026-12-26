import type {Client} from './api';
import type {State} from './types';
import {ApiError} from './response';
import {validatePartyFormationReceipt} from './party-formation-receipt.mjs';
import {GAME_STATE_PATH} from './travelContract';

const PARTY_RESULTS_PREFIX = '/v1/game/borrowed-party-results/';
const PARTY_RESULT_MISSING = 'PARTY_FORMATION_NOT_FOUND';
export const PARTY_FORMATION_ACTION = {add: 'ADD', remove: 'REMOVE'} as const;

export type PartyCandidateEntry=({candidateId:string;source:'USER'}|{candidateId:'guild:novice';source:'GUILD'}) & {name:string;status:'AVAILABLE'|'ALREADY_BORROWED'|'CP_OUT_OF_RANGE'|'CAPACITY_FULL';cpEligible:boolean;remainingBorrowerSlots:number};
export type PartyCandidatePage={cityId:string;playerVersion:number;serverTime:number;entries:PartyCandidateEntry[];nextCursor:string|null};
export {parsePartyCandidatePage} from './party-candidate-validation.mjs';
export {validatePartyFormationReceipt};

type FormationRequestBody = {requestId: string; expectedVersion: number};
export type PendingFormationRequest = {path: string} & (
  | {action: typeof PARTY_FORMATION_ACTION.add; body: FormationRequestBody & {playerId: string}}
  | {action: typeof PARTY_FORMATION_ACTION.remove; body: FormationRequestBody; loanId: string}
);
type FormationSubmissionInput = {
  gameSessionClient: Pick<Client, 'request' | 'state'>;
  originalFormationCommand: PendingFormationRequest;
  shouldRecoverReceipt: boolean;
  formationSessionMatches: () => boolean;
  onReceiptConfirmed: () => void;
  onSubmissionFailure: (outcomeIsUncertain: boolean) => void;
};

function checkFormationReceipt(currentReceiptValue: unknown, originalFormationCommand: PendingFormationRequest) {
  const removedLoanIdentifier = originalFormationCommand.action === PARTY_FORMATION_ACTION.remove
    ? originalFormationCommand.loanId : undefined;
  validatePartyFormationReceipt(currentReceiptValue, originalFormationCommand.body.requestId,
    originalFormationCommand.action, removedLoanIdentifier);
}

// 복구 조회에서 미확정이 명시된 경우에만 같은 본문을 다시 보낸다.
// 영수증을 확인하면 재시도 대상을 먼저 지운다. 이후 상태 조회 실패는 편성 실패와 구별한다.
export async function submitPartyFormation(currentSubmissionInput: FormationSubmissionInput): Promise<State | null> {
  const {gameSessionClient, originalFormationCommand, shouldRecoverReceipt,
    formationSessionMatches, onReceiptConfirmed, onSubmissionFailure} = currentSubmissionInput;
  if (!formationSessionMatches()) return null;
  // 기존 요청의 복구는 서버에서 이미 버전이 올라갔을 수 있으므로 조회를 허용한다.
  if (!shouldRecoverReceipt && originalFormationCommand.action === PARTY_FORMATION_ACTION.add
    && originalFormationCommand.body.expectedVersion !== gameSessionClient.state?.me.version) return null;
  if (shouldRecoverReceipt) {
    const receiptLookupPath = PARTY_RESULTS_PREFIX + encodeURIComponent(originalFormationCommand.body.requestId);
    let hasConfirmedReceipt = false;
    try {
      const storedFormationReceipt = await gameSessionClient.request(receiptLookupPath);
      checkFormationReceipt(storedFormationReceipt, originalFormationCommand);
      hasConfirmedReceipt = true;
    } catch (receiptLookupError) {
      if (!(receiptLookupError instanceof ApiError && receiptLookupError.status === 404
        && receiptLookupError.code === PARTY_RESULT_MISSING)) throw receiptLookupError;
    }
    if (!formationSessionMatches()) return null;
    if (hasConfirmedReceipt) {
      onReceiptConfirmed();
      return gameSessionClient.request(GAME_STATE_PATH);
    }
  }

  let currentCommandResponse;
  try {
    currentCommandResponse = await gameSessionClient.request(originalFormationCommand.path, originalFormationCommand.body);
    if (!formationSessionMatches()) return null;
    checkFormationReceipt(currentCommandResponse.receipt, originalFormationCommand);
  } catch (currentCommandError) {
    if (formationSessionMatches()) {
      onSubmissionFailure(!(currentCommandError instanceof ApiError) || currentCommandError.status >= 500);
    }
    throw currentCommandError;
  }
  onReceiptConfirmed();
  return currentCommandResponse.state ?? gameSessionClient.request(GAME_STATE_PATH);
}
