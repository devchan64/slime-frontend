// 조회 중에는 키보드 초점을 유지한다. 요청 시작 직후의 연속 입력은 각 목록의 요청 잠금이 막는다.
export function storageRefreshProps(locked: boolean, pending: boolean, refresh: () => Promise<void>) {
  return {
    disabled: locked,
    'aria-disabled': locked || pending,
    'aria-busy': pending,
    onClick() {
      if (!locked && !pending) void refresh();
    },
  };
}
