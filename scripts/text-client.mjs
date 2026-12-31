import {requiresSessionLoginForCode} from '../src/client/player-session-contract.mjs';
import { createInterface } from 'node:readline/promises';
import { authorizeTextClient } from './text-cognito-login.mjs';
import { TextClient, formatState } from './text-client-core.mjs';
const QUIT_CLIENT_COMMAND = 'quit';


const SESSION_MAINTENANCE_INTERVAL_MS = 10000;
const TERMINAL_TIMEOUT_LIMIT_MS=2147483647;
const HELP = `dev status / inventory 개발자 본인 권한·CP·SP·P 조회 (로컬 전용)
dev item add|remove 분류 품목ID 수량 아이템 조정
dev item remove equipment 개체ID 장비 회수
dev permit issuers / add 도시ID 경비센터ID / remove 증서ID 여행자증명서 조정
dev batch recipes / add 품목ID 레벨 수량 / remove 배치ID 수량 생산 배치 조정
dev items 등록 아이템과 조정 지원 여부 조회
dev reset RESET <현재 계정 ID> 전체 플레이어 데이터 영구 삭제·재로그인 (응답 불명 시 retry)
dev history [다음커서] 본인 개발자 변경 이력
dev add|remove cp|sp|p 수량 포인트 증감 (응답 불명 시 retry)
dm list [다음커서] / blocks [다음커서] 개인 대화·수신 차단 목록
dm read 플레이어ID [이전커서] 개인 대화 조회 (만료·다음 입력 시 화면 지움)
dm send 플레이어ID 메시지 / retry 개인 발송·동일 요청 재확인
dm notice / block 플레이어ID / unblock 플레이어ID 알림·수신 차단·해제
state                  최신 상태 조회
guards                 현재 필드 경비센터 ID·좌표 조회
explore mineral|treasure 열 행 광물·보물 탐색
rewards parcels notice 계정 보관함 소포 도착 확인
rewards parcels list [다음커서] 계정 보관함 소포 조회
rewards parcels claim 소포ID 소포 수령 (결과 불명 시 retry)
permit quote 경비센터ID 5P 여행자증명서 견적 조회
permit barter 경비센터ID 폰P 재료ID=수량 ... 혼합 납부 견적
permit buy 경비센터ID   확인한 견적으로 발급 확정
materials list 길드ID  보유 원물·가공재 매입 목록
materials quote 길드ID 재료ID 수량 판매 견적
materials sell 길드ID  확인한 견적으로 판매 확정
citizenship list        보유 시민권·상태·기간 최신 조회
citizenship guilds      현재 맵 길드 ID·입구 조회
citizenship quote 길드ID 시민권 발급 견적
citizenship buy 길드ID  확인한 견적으로 시민권 발급
equipment history 개체ID [이전버전] 장비 변경 이력 조회
missions list [조회위치] / cancel 임무ID 정제 임무 기록·무환불 취소
equipment list [다음커서] / equip 개체ID [액세서리슬롯] / unequip 슬롯 장비 조회·장착·해제
workshop craft|repair|consumable|material catalog 시설ID [다음커서] 품목·수리 대상 조회
workshop consumable buy-water 시설ID 소모품 목록에서 확인한 가격으로 정제수 1개 구매
workshop craft|repair|consumable|material quote 시설ID 품목ID [소모품·중간재 수량] 견적
workshop craft quote 시설ID 품목ID 재료ID=수량 [재료ID=수량 ...] [batch:배치ID=수량 ...] 혼합 등급·중간재 견적
workshop consumable|material quote 시설ID 품목ID 주문수량 재료ID=총수량 [재료ID=총수량 ...]
workshop craft|repair|consumable|material create 시설ID / contracts 시설ID [다음커서] / claim 시설ID 계약ID
consumables catalog 시설ID / quote 시설ID 품목ID 수량 소모품 제작 목록·견적
consumables create 시설ID / contracts 시설ID [다음커서] / claim 시설ID 계약ID 제작·조회·수령
processing facilities  현재 맵 작업장 ID·입구 조회
processing catalog 시설ID 가공 목록 조회
processing quote 시설ID 재료ID 등급 수량 가공 견적 (low/medium/high)
processing create 시설ID 확인한 견적으로 계약
processing contracts 시설ID [다음커서] 계약 조회
processing claim 시설ID 계약ID 완성 가공재 수령
channels               현재 맵의 채널 목록·접속 인원 조회
channel address 주소   주소로 같은 맵 채널 이동 (예: AA22)
channel id 채널ID      ID로 같은 맵 채널 이동
create 닉네임            플레이어 생성
skill 스킬ID           스킬 성장 (SP 소비)
skills                 보유 스킬·전투 슬롯 조회
loadout 스킬ID ...     전투 슬롯 전체 교체 (clear: 모두 해제)
attribute 능력치ID     능력치 성장 (CP 소비)
enter / away / resume  월드 입장 / 자리비움 / 복귀
move 열 행             필드 또는 전투 이동 (0부터 시작)
gate [웨이포인트ID]    현재 위치의 웨이포인트로 맵 전환
encounter 몬스터ID     조우 예약
scout 몬스터ID         개인 정찰 (서버 FP 비용 적용)
ready / cancel         예약 수락 / 예약 취소 · 전투 준비 화면에서는 ready로 연결 후 최소 1.5초 대기
attack 유닛ID          일반 공격
use-skill 액션ID [대상ID [둘째ID] 또는 열 행] 전투 스킬 실행 · 방어는 대상 생략
auto on / auto off     전투 시작 후 본인 자동전투 켜기 / 끄기
pattern show / clear   등록 패턴 조회 / 삭제
pattern set JSON       version·rules 패턴 저장 (마지막 규칙 ALWAYS/END_TURN)
end / surrender        턴 종료 / 도주 동의 · 다인 전투는 전원 동의 시 도주, 준비 중 동의도 전투 시작 후 유지
                       도주 시 획득 전리품은 개당 50% 확률로 분실하며 HP가 1보다 높으면 각자 20% 확률로 1이 됩니다.
rest start / rest stop 휴식 시작 / 중단
bag                    최신 가방 목록
first-aid [배치ID]     응급처치 (생략 시 기존 붕대 소비)
use-item 소모품ID      회복·개인 표식 소모품 사용
cards list             계정 보관함 카드·문해·소모 조건 조회
cards shop 서점ID      카드 최종 가격·보관·습득 여부 확인
cards buy 카드ID       확인한 가격으로 구매 (계정 보관함 지급)
cards use 카드ID       확인한 카드를 소모하고 스킬 습득
costumes               오픈월드 전용 코스튬 카탈로그·설명 조회
costumes owned         오픈월드 보유 코스튬·획득 출처 조회 (교체는 게임 메뉴)
npc list               현재 맵 NPC ID·입구 조회
npc talk NPC_ID        현장 NPC 대화·의뢰 조건 조회
npc timed NPC_ID [다음 위치] 오픈월드 현장 시즌·랜덤 의뢰 조회 (표시된 기간별 ID로 quest 명령)
journal timed [다음 위치] 오픈월드 시즌·랜덤 의뢰 기록 조회
quest accept NPC_ID 의뢰ID 확인한 의뢰 수령
quest complete NPC_ID 의뢰ID 확인한 재료 전달·완료
journal                메인 의뢰 기록 조회
rewards [다음커서]      계정 보관함 조회 (claim-all: 전체 수령)
substitute list        대체 사냥 대상·비용 조회
substitute run 조우ID   대체 사냥 실행
achievements [시즌ID]   현재 또는 이전 시즌 업적·지급 이력 조회
hunts [다음커서]        본인 사냥 기록·종류별 누적 수량
party list              과거 파티 기록 조회 (정리 호환)
party leave             탈퇴
party kick 플레이어ID      파티원 추방
party disband           해산
recruitment list         본인 모집 등록 도시 조회
recruitment register 길드ID  현지 모집 등록
recruitment unregister 도시ID 길드ID  모집 해제
loans [다음커서]        대여 파티원 목록
loans participation     대여 전투 참가 예상·제외 사유
loans remove 대여ID      편성 해제(계약 유지)
loans candidates 길드ID [다음커서]  모집 후보 조회
loans add 길드ID 후보ID  조회한 후보를 대여 편성
retry                  결과 불명 명령을 같은 요청 ID로 재확인
help / quit            도움말 / 로그아웃 후 종료`;

const args = process.argv.slice(2);
if (args.length !== 1 || args[0] === '--help') {
  console.log('사용법: node scripts/text-client.mjs 게임API주소\nCOGNITO_DOMAIN과 COGNITO_CLIENT_ID를 설정하고 표시되는 URL을 같은 컴퓨터의 브라우저에서 여세요.\n\n' + HELP);
  process.exitCode = args[0] === '--help' ? 0 : 1;
} else if (!process.stdin.isTTY || !process.stdout.isTTY) {
  console.error('비밀번호를 숨길 수 있는 대화형 터미널에서 실행하세요.');
  process.exitCode = 1;
} else {
  const terminal = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  const inputClosed = new AbortController();
  let client;
  let timer;
  let queue = Promise.resolve();
  let stopped = false;
  let logoutOnExit = true;
  let lastRefresh;
  let currentPrivateDisplayTimer;
  let currentPrivateDisplayActive=false;
  function clearPrivateMessageDisplay(){
    clearTimeout(currentPrivateDisplayTimer);
    if(currentPrivateDisplayActive)process.stdout.write('\x1b[2J\x1b[3J\x1b[H');
    currentPrivateDisplayActive=false;
    if(client)client.directMessageDisplayExpiresAt=null;
  }
  function expirePrivateMessageDisplay(){
    const currentRemainingTime=(client.directMessageDisplayExpiresAt??0)-performance.now();
    if(currentRemainingTime>0){currentPrivateDisplayTimer=setTimeout(expirePrivateMessageDisplay,Math.min(currentRemainingTime,TERMINAL_TIMEOUT_LIMIT_MS));return;}
    clearPrivateMessageDisplay();
    process.stdout.write('개인 메시지 표시 기한이 지나 화면을 지웠습니다.\nslime> '+terminal.line);
  }
  // 토큰 갱신·명령·종료를 직렬화해 사용 중인 세션 토큰이 교체되는 경합을 막는다.
  const serialize = task => { const result = queue.then(task); queue = result.catch(() => {}); return result; };
  terminal.on('SIGINT', () => { stopped = true; terminal.close(); });
  terminal.on('close', () => { stopped = true; client?.closeBattleConnection(); inputClosed.abort(); });
  try {
    client = new TextClient(args[0]);
    await client.login(await authorizeTextClient(inputClosed.signal));
    lastRefresh = Date.now();
    console.log(formatState(client.state));
    console.log(HELP);
    let maintenancePending = false;
    timer = setInterval(() => {
      if (stopped || maintenancePending) return;
      maintenancePending = true;
      void serialize(async () => {
        if (stopped) return;
        const sessionRefreshResult = await client.refreshSessionIfDue(lastRefresh);
        lastRefresh = sessionRefreshResult.refreshedAt;
        if (sessionRefreshResult.deferred)
          console.error('인증 서버 연결이 지연되어 다음 연결 확인 때 토큰 갱신을 다시 시도합니다.');
        if (!await client.heartbeat())
          console.error('게임 서버에 연결할 수 없습니다. 다음 연결 확인 때 다시 시도합니다.');
      }).catch(error => {
        console.error(`\n연결 유지 실패: ${error.message}`);
        if (requiresSessionLoginForCode(error.code)) logoutOnExit = false;
        stopped = true;
        terminal.close();
      }).finally(() => { maintenancePending = false; });
    }, SESSION_MAINTENANCE_INTERVAL_MS);
    while (!stopped) {
      const line = (await terminal.question('slime> ', { signal: inputClosed.signal })).trim();
      terminal.history=[];
      clearPrivateMessageDisplay();
      if (!line) continue;
      if (line === QUIT_CLIENT_COMMAND) break;
      if(/^dm\s+(send|read)\b/.test(line)){process.stdout.write('\x1b[2J\x1b[3J\x1b[H');currentPrivateDisplayActive=true;}
      try {
        const terminalCommandResult = await serialize(() => client.interact(line, inputClosed.signal));
        if(client.directMessageDisplayExpiresAt){
          process.stdout.write('\x1b[2J\x1b[3J\x1b[H');currentPrivateDisplayActive=true;
          if(client.directMessageDisplayExpiresAt<=performance.now()){clearPrivateMessageDisplay();continue;}
          expirePrivateMessageDisplay();
        }
        console.log(typeof terminalCommandResult === 'string' ? terminalCommandResult : terminalCommandResult ? formatState(terminalCommandResult) : HELP);
      } catch (error) {
        console.error(`명령 실패: ${error.message}`);
        if (requiresSessionLoginForCode(error.code)) {
          logoutOnExit = false; stopped = true; terminal.close();
        }
      }
    }
  } catch (error) {
    if (!stopped) { console.error(`실행 실패: ${error.message}`); process.exitCode = 1; }
  } finally {
    stopped = true;
    clearInterval(timer);
    clearPrivateMessageDisplay();
    terminal.close();
    if (client?.tokens && logoutOnExit) {
      try { await serialize(() => client.logout()); }
      catch { console.error('로그아웃을 확인하지 못했습니다. 세션 만료 또는 다음 로그인 전환으로 정리됩니다.'); }
    }
  }
}
