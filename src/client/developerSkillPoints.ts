type Inventory = {playerId:string; version:number; balances:{SP:number}};

// 휴식 정산 등으로 버전만 바뀌면 최신 버전을 쓴다. 잔액이 달라지면 다시 확인해야 한다.
export function confirmedSpVersion(confirmed:Inventory, latest:Inventory):number | null {
  if (latest.playerId !== confirmed.playerId || !Number.isSafeInteger(latest.version)
      || latest.version < confirmed.version || !Number.isSafeInteger(latest.balances?.SP)
      || latest.balances.SP < 0 || latest.balances.SP !== confirmed.balances.SP) return null;
  return latest.version;
}
