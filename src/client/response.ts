import {workshopFacilityPath} from './workshop-paths.mjs';
import {WORKSHOP_CONTRACT_KIND} from './workshop-kinds.mjs';
import {DEVELOPER_MAP_PATH, GAME_API_PATH, GAME_ERROR_CODE} from './gameContract';
import {SUPPORTED_INTERFACE_LOCALE as API_MESSAGE_LANGUAGE} from '../i18n/supportedLocales';
export {API_MESSAGE_LANGUAGE};
export type ApiLocale = typeof API_MESSAGE_LANGUAGE[keyof typeof API_MESSAGE_LANGUAGE];
export const API_RESPONSE_KIND = {message: 'message', state: 'state'} as const;
type ApiResponseKind = typeof API_RESPONSE_KIND[keyof typeof API_RESPONSE_KIND];

export const REQUEST_FAILED = "REQUEST_FAILED";
export const WORLD_UNAVAILABLE = "WORLD_UNAVAILABLE";
const worldUnavailableMessages = {
  ko: "월드 정보를 불러올 수 없습니다. 잠시 후 다시 시도하세요. 계속되면 운영자에게 알려 주세요.",
  en: "World data is unavailable. Try again shortly. If this continues, contact the operator.",
};
const WORKSHOP_QUOTE_SUFFIX = '/quote';
const QUOTE_KIND_PARAMETER = 'kind';
// 구 서버는 오류 코드 없이 detail만 반환한다. 수리 견적 요청으로 범위를 제한한다.
function legacyRepairRejection(response: Response, error: Record<string, unknown>) {
  if (error.code !== undefined || typeof error.detail !== 'string' || !response.url) return false;
  const requestedQuoteUrl = new URL(response.url);
  return requestedQuoteUrl.pathname.startsWith(workshopFacilityPath('')) &&
    requestedQuoteUrl.pathname.endsWith(WORKSHOP_QUOTE_SUFFIX) &&
    requestedQuoteUrl.searchParams.get(QUOTE_KIND_PARAMETER) === WORKSHOP_CONTRACT_KIND.repair;
}
// 코드가 없는 구버전은 탐색 경로와 알려진 대기 사유가 모두 일치할 때만 변환한다.
const explorationCooldownMessages = {
  ko: '재탐색 대기시간이 남아 있습니다.',
  en: 'This tile is still on cooldown. Try exploring it again later.',
};
const developerMapPaths = new Set<string>(Object.values(DEVELOPER_MAP_PATH));
const mapRejections = new Map([
  ['스토리 캐릭터를 선택하세요.', 'Select a story character.'],
  ['현재 상태를 다시 확인하세요.', 'Check your current state and try again.'],
  ['목적지와 검수 스토리가 다릅니다.', 'Select a map for the chosen story.'],
  ['복귀할 지역 검수가 없습니다.', 'No map review is active.'],
]);
const INVALID_REPAIR = 'INVALID_REPAIR';
const repairFailureMessages = {
  ko: '해제한 장비의 수리 가능 여부를 확인하세요. 예약되지 않고 내구도가 2 이상 닳은 장비만 수리할 수 있습니다.',
  en: 'Check the unequipped item. It must be unreserved and missing at least 2 durability points.',
};
const STORY_ANSWER_MISMATCH = "STORY_ANSWER_MISMATCH";
const storyAnswerMessages = {
  ko: "현장 기록과 맞지 않습니다. 단서를 다시 살펴보고 선택하세요.",
  en: "That does not match your field notes. Check the clues and choose again.",
};
const TRANSACTION_UNAVAILABLE = "TRANSACTION_UNAVAILABLE";
const cityPriceMessages = {
  ko: "이 도시의 물가지수를 확인할 수 없어 거래가 중단됐습니다. 다음 집계(한국 시간 오전 4시) 이후 새로고침하세요. 문제가 계속되면 운영자에게 알려 주세요.",
  en: "Trading is paused because this city's price index is unavailable. Refresh after the next daily update at 04:00 KST. If the problem persists, contact the operator.",
};
export const BOOKSHOP_ACCESS_REQUIRED = "BOOKSHOP_ACCESS_REQUIRED";
const bookshopAccessMessages = {
  ko: "지식 카드 목록을 보려면 이 도시의 시민권이 필요합니다. 현지 모험가 길드에서 발급받으세요.",
  en: "You need local citizenship to view skill cards. Visit this city's adventurers' guild to obtain it.",
};
const CITY_ENTRY_PERMIT_REQUIRED = "CITY_ENTRY_PERMIT_REQUIRED";
const cityEntryMessages = {
  ko: "이 도시에 유효한 시민권 또는 여행자증명서가 필요합니다. 입구 경비센터에서 요금을 확인하고 여행자증명서를 발급받으세요.",
  en: "You need valid citizenship or a traveler permit for this city. Check the fee and obtain a permit at the entrance guard center.",
};

export class ApiError extends Error {
  readonly messages?: Readonly<Record<ApiLocale, string>>;
  constructor(public code: string, message: string, public status: number, messages?: Record<ApiLocale, string>) {
    super(message);
    this.name = "ApiError";
    if (messages !== undefined) {
      readApiMessage({messages}, API_MESSAGE_LANGUAGE.korean);
      this.messages = Object.freeze({...messages});
    }
  }
}

/** 서버가 구체적인 사유를 보내지 않은 경우에만 화면별 복구 안내로 대체한다. */
export class WorldUnavailableError extends ApiError {
  constructor(status: number, locale: ApiLocale) {
    super(WORLD_UNAVAILABLE, worldUnavailableMessages[locale], status, worldUnavailableMessages);
  }
}

// 응답이 손상되면 HTTP 성공이라도 서버 반영 여부를 알 수 없다. 기존 요청 ID를 보존한다.
export function isCommandOutcomeUncertain(currentRequestError: unknown): boolean {
  return !(currentRequestError instanceof ApiError)
    || currentRequestError.code === GAME_ERROR_CODE.invalidResponse
    || currentRequestError.status === 0 || currentRequestError.status >= 500;
}

/** 두 언어 계약을 검증한다. messages가 없는 직전 v1의 문자열만 명시적으로 호환한다. */
export function readApiMessage(data: Record<string, unknown>, locale: ApiLocale): string | undefined {
  if (locale !== API_MESSAGE_LANGUAGE.korean && locale !== API_MESSAGE_LANGUAGE.english) throw new Error("지원하지 않는 API 메시지 언어입니다.");
  if (data.messages !== undefined) {
    const messages = data.messages;
    if (!messages || typeof messages !== "object" || Array.isArray(messages)
        || Object.keys(messages).sort().join() !== "en,ko") throw new Error("API 메시지 언어 계약이 올바르지 않습니다.");
    const pair = messages as Record<ApiLocale, unknown>;
    if (typeof pair.ko !== "string" || !pair.ko.trim() || typeof pair.en !== "string" || !pair.en.trim()) throw new Error("API 번역 메시지가 누락되었습니다.");
    return pair[locale] as string;
  }
  if (data.message === undefined) return undefined;
  if (typeof data.message !== "string" || !data.message.trim()) throw new Error("API 메시지 형식이 올바르지 않습니다.");
  return data.message;
}

export async function readApiResponse(response: Response, locale: ApiLocale = API_MESSAGE_LANGUAGE.korean, kind: ApiResponseKind = API_RESPONSE_KIND.message): Promise<any> {
  const body = await response.text();
  const invalidResponse = () => {
    const messages = {
      en: response.status >= 500
        ? `Server response error (HTTP ${response.status}). Check the API connection and try again.`
        : `The server did not return valid JSON (HTTP ${response.status}).`,
      ko: response.status >= 500
        ? `서버 응답 오류 (HTTP ${response.status}). API 서버 연결 상태를 확인한 뒤 다시 시도해 주세요.`
        : `서버가 올바른 JSON 응답을 보내지 않았습니다 (HTTP ${response.status}).`,
    };
    return new ApiError(GAME_ERROR_CODE.invalidResponse, messages[locale], response.status, messages);
  };
  if (!body.trim()) throw invalidResponse();
  const mediaType = response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (mediaType !== "application/json" && !mediaType?.endsWith("+json")) throw invalidResponse();
  let data: unknown;
  try { data = JSON.parse(body); }
  catch { throw invalidResponse(); }
  if (data === null || typeof data !== "object") throw invalidResponse();
  // 게임 상태의 messages는 채팅 목록이며 번역 안내 계약과 별개다.
  if (response.ok && kind === API_RESPONSE_KIND.state) {
    const state = data as Record<string, unknown>;
    if (state.protocolVersion !== 2 || !Array.isArray(state.messages)) throw invalidResponse();
    return state;
  }
  let message: string | undefined;
  try { message = readApiMessage(data as Record<string, unknown>, locale); }
  catch { throw invalidResponse(); }
  if (!response.ok) {
    const error = data as Record<string, unknown>;
    if (!message && response.status === 409 && typeof error.detail === 'string' && response.url &&
        developerMapPaths.has(new URL(response.url).pathname)) {
      const english = mapRejections.get(error.detail);
      if (english) {
        const messages = {ko:error.detail,en:english};
        throw new ApiError(typeof error.code === 'string' ? error.code : REQUEST_FAILED,messages[locale],409,messages);
      }
    }
    if (!message && response.status === 409 && (error.code === GAME_ERROR_CODE.explorationCooldown ||
        (error.code === undefined && error.detail === explorationCooldownMessages.ko && response.url &&
          new URL(response.url).pathname === GAME_API_PATH.explore))) {
      throw new ApiError(GAME_ERROR_CODE.explorationCooldown, explorationCooldownMessages[locale], response.status, explorationCooldownMessages);
    }
    if (!message && response.status === 409 && (error.code === INVALID_REPAIR || legacyRepairRejection(response,error))) {
      throw new ApiError(INVALID_REPAIR, repairFailureMessages[locale], response.status, repairFailureMessages);
    }
    if (error.code === WORLD_UNAVAILABLE && !message) {
      throw new WorldUnavailableError(response.status, locale);
    }
    if (error.code === STORY_ANSWER_MISMATCH && !error.messages) {
      throw new ApiError(STORY_ANSWER_MISMATCH, storyAnswerMessages[locale], response.status, storyAnswerMessages);
    }
    if (error.code === TRANSACTION_UNAVAILABLE && !error.messages) {
      throw new ApiError(TRANSACTION_UNAVAILABLE, cityPriceMessages[locale], response.status, cityPriceMessages);
    }
    if (error.code === BOOKSHOP_ACCESS_REQUIRED && !error.messages) {
      throw new ApiError(BOOKSHOP_ACCESS_REQUIRED, bookshopAccessMessages[locale], response.status, bookshopAccessMessages);
    }
    if (error.code === CITY_ENTRY_PERMIT_REQUIRED && !error.messages) {
      throw new ApiError(CITY_ENTRY_PERMIT_REQUIRED, cityEntryMessages[locale], response.status, cityEntryMessages);
    }
    throw new ApiError(
      typeof error.code === "string" ? error.code : REQUEST_FAILED,
      message ?? (locale === API_MESSAGE_LANGUAGE.english ? `The request failed (HTTP ${response.status}).` : `요청을 처리하지 못했습니다 (HTTP ${response.status}).`),
      response.status,
      error.messages as Record<ApiLocale, string> | undefined,
    );
  }
  return message === undefined ? data : { ...data, message };
}
