import type {TravelerBarterPayment} from './travelerIssuance';
import {ApiError} from './response';
import type {Notice} from './notice';

export type PermitMaterial = {
  id:string;
  quantity:number;
  nameTranslations:Record<'ko'|'en',string>;
  unitValueP?:number;
};
export type PermitOptions = {guardCenterId:string;priceP:number;materials:PermitMaterial[]};

const permitErrors = new Map([
  ['INSUFFICIENT_COINS','citizenship.cashShort'],
  ['INSUFFICIENT_ITEMS','citizenship.stockChanged'],
  ['INSUFFICIENT_PERMIT_VALUE','citizenship.paymentShort'],
  ['GUARD_REQUIRED','citizenship.guardRequired'],
  ['STATE_CHANGED','citizenship.barterStateChanged'],
  ['ALREADY_ADMITTED','citizenship.alreadyAdmitted'],
]);

export function permitNotice(error:unknown):Notice {
  if (error instanceof ApiError) {
    const key = permitErrors.get(error.code);
    if (key) return {key};
  }
  return error instanceof Error ? error : {key:'citizenship.permitUnavailable'};
}

function quantity(input:string) {
  const number = Number(input);
  return /^(0|[1-9][0-9]*)$/.test(input) && Number.isSafeInteger(number) ? number : null;
}

// 단가를 보내지 않는 이전 서버에서는 가치를 추측하지 않고 서버의 혼합 견적을 사용한다.
export function permitBudget(price:number, coins:number, entries:PermitMaterial[], mixed:boolean,
  cashInput:string, selection:Record<string,string>) {
  const cash = mixed ? quantity(cashInput) : price;
  const materials:Record<string,number> = {};
  let heldValue:number|null = 0;
  let selectedValue:number|null = 0;
  let invalid = cash === null || !Number.isSafeInteger(coins) || coins < 0;
  for (const entry of entries) {
    const count = mixed ? quantity(selection[entry.id] ?? '0') : 0;
    const unit = entry.unitValueP;
    if (count === null || count > entry.quantity) invalid = true;
    if (unit === undefined || !Number.isSafeInteger(unit) || unit <= 0) {
      heldValue = null;
      if (count) selectedValue = null;
    } else {
      if (heldValue !== null) heldValue += unit * entry.quantity;
      if (selectedValue !== null && count !== null) selectedValue += unit * count;
    }
    if (count) materials[entry.id] = count;
  }
  const availableCash = Math.min(coins,cash ?? 0);
  const selected = invalid || selectedValue === null ? null : selectedValue + availableCash;
  const shortage = selected === null ? null : Math.max(0,price-selected);
  const missingMaterial = mixed && !Object.keys(materials).length;
  const cashExceeded = mixed && cash !== null && cash > coins;
  const payment:TravelerBarterPayment|undefined = mixed && cash !== null ? {cashP:cash,materials} : undefined;
  const canPay = !invalid && !missingMaterial && !cashExceeded && (shortage === 0 || shortage === null);
  return {heldValue,selected,shortage,invalid,missingMaterial,cashExceeded,payment,canPay};
}

// 응답 유실 뒤에는 잔고가 바뀌었더라도 원래 요청의 처리 결과를 확인할 수 있어야 한다.
export function canConfirmPermit(canPay:boolean, quoteVersion:number|undefined, playerVersion:number,
  remainingSeconds:number, uncertain:boolean) {
  if (quoteVersion === undefined) return false;
  return uncertain || (canPay && quoteVersion === playerVersion && remainingSeconds > 0);
}
