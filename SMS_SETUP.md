# 신규 예약 관리자 SMS (임시 운영, 알림톡 전환 전)

## 범위
신규 온라인 예약 신청 1건 → 고정된 매장 관리자 휴대전화로 단문 문자 1건.
전화로 직접 등록한 예약, 기존 예약 변경·취소 및 과거 데이터는 발송하지 않는다.
문자에는 예약 날짜·시간만 포함하고 고객 이름·전화번호·프로그램 등은 관리자 로그인 화면에서 확인한다.
고객에게 보내는 예약 확정·전날 알림은 별도 기능이다.

## 활성화 전 준비 (현재 비활성)
1. [SOLAPI](https://solapi.com/) 가입, 공식 발신번호 등록 및 인증, API Key/Secret 발급 및 잔액 확인.
2. [Firebase 콘솔](https://console.firebase.google.com/project/lumian-booking/overview)에서 기존 프로젝트의 Blaze 결제 상태 확인. 결제 계정 및 예산 알림은 운영자가 확인한다. 예산 알림은 지출의 하드 차단이 아니다.
3. 인증된 Firebase CLI 세션, 운영 DB 규칙 직접 확인(신규 예약 및 수신증 검증, `_adminSmsNotifications` 클라이언트 읽기·쓰기 불가). 기존 규칙을 이 저장소의 초안으로 덮어쓰지 않는다.
4. 서버 전용 Cloud Secret Manager에 JSON 비밀값 `LUMIAN_SMS_CONFIG` 저장. 키: `apiKey`, `apiSecret`, `from`(인증 완료 번호), `to`(지정 관리자 휴대전화). 실제 값을 Git·HTML·채팅에 공유하지 않는다. 수신번호·발신번호는 운영자가 확인한다.
5. Node.js 22 환경에서 `cd functions && npm ci && npm test`. 리전 및 인스턴스가 운영 DB와 일치하는지 확인.
6. 프로젝트 ID를 명시해 해당 함수만 배포: `firebase deploy --only functions:notifyAdminNewBooking --project lumian-booking`. 기본 `LUMIAN_SMS_ENABLED=false`. 이 시점에 발송은 없음. DB 규칙 배포 금지.
7. 고정된 테스트 수신번호로 설정 후 `LUMIAN_SMS_ENABLED=true`를 서버 구성에 적용하고 동일 함수만 재배포. 사용자 승인된 실제 테스트 예약을 1회 접수, 수신 및 제공사 최종 발송 결과 확인 후 운영 개시. 미확인 시 즉시 비활성화.
8. 비활성화: `LUMIAN_SMS_ENABLED=false`로 재배포(긴급 시 함수 삭제/중지). 예약 시스템은 별개로 계속 운영된다.

## 보호 조치
- Firebase 인증 이벤트의 UID가 신규 예약 소유자와 일치하고, 서버가 읽은 예약 수신증도 일치해야 발송.
- 예약 ID당 원자적 발송 시도 기록으로 중복 방지. 한국 시간 기준 1일 30건/월 300건의 시도 한도(발송 실패도 한도 사용); 상한은 안전 기본값으로 운영량에 맞춰 조정.
- API 응답이 정상 접수(2000)인 경우 `accepted` 기록; 실제 휴대폰 수신 성공과 다르다. 등록 거절은 `rejected`, 통신 오류 또는 불확실한 응답은 `unknown`으로 기록. 자동 재발송 금지. SOLAPI 내역으로 확인 후 수동 처리. 프로세스가 중간 종료되면 `claimed` 상태가 남을 수 있으며 역시 자동 재발송하지 않는다.
- 서버 로그에는 예약 ID 및 상태만 남기고 개인 정보, 비밀값, 문자 내용은 남기지 않는다.
- 고객용·관리자용 웹을 변경하지 않는다. 추후 알림톡으로 전환 시 문자 중지 후 신규 채널을 별도 검증한다.

## 공식 문서
- https://firebase.google.com/docs/functions/database-events
- https://firebase.google.com/docs/database/extend-with-functions
- https://firebase.google.com/docs/functions/config-env
- https://solapi.com/developers/api/messages
- https://solapi.com/developers/api/authentication-api-key
