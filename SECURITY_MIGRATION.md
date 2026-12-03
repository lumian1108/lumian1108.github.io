# Spark 보안 전환 설계 (검증 전)
## 목표
기존 UI와 관리자 기능 유지. 고객에게 bookings 전체 읽기/쓰기 권한을 부여하지 않는다. Firebase Spark 유지.
## 권장 구조
- bookings: 관리자 전용 원본. 기존 관리자 예약 트랜잭션 유지.
- bookingRequests/{uid}/{requestId}: 익명 인증 고객의 신규 신청 전용. 본인만 읽기, 관리자 전체 읽기. 생성만 허용하고 필드/길이/프로그램/시간 검증. 고객이 승인 상태를 수정하지 못하게 한다.
- availability: 개인정보 없는 예약 시간 정보. 관리자만 쓰기, 공개 읽기. 원본과 동기화 필요.
- bookingReceipts/{uid}/{requestId}: 본인 및 관리자 읽기, 관리자 쓰기.
- reviewRequests: 익명 인증 신규 작성만 허용, 관리자 검토.
- settings/booking, publishedReviews: 공개 읽기, 관리자 쓰기.
- adminPayments, adminMemberships: 관리자 전용.
## 중요한 동시성 조건
신청 접수와 예약 확정을 구분한다. Spark에서 단순히 공개 시간과 비공개 예약을 따로 쓰는 방식은 중복 방지를 보장하지 않는다. 신청함 방식에서는 여러 고객이 같은 시간을 신청할 수 있으므로 관리자 승인 시 bookings 트랜잭션으로 충돌을 검사해야 한다. 전화 예약도 동일한 트랜잭션을 사용한다. 승인 결과와 공개 시간 동기화 실패 시 재처리 및 상태 복구가 필요하다. 기존의 신청 즉시 시간 차단 UX를 유지하려면 별도의 원자적 슬롯 잠금 설계 및 규칙 테스트가 필요하다.
## 전환 순서
1. 익명 인증 활성화 여부 확인.
2. 테스트 환경에서 신규 신청, 승인, 취소, 삭제, 전화 예약, 본인 조회, 후기 작성 구현.
3. Firebase Emulator에서 권한 거부, 다른 UID 접근, 중복 승인, 실패 복구 검증.
4. 기존 데이터 백업 및 공개 데이터 필드 확인.
5. 고객/관리자 코드와 최종 규칙을 조율하여 배포. 전환 중 예약 일시 중지.
## 자동화
GitHub Actions 예약 작업은 별도 단계. 최소 권한 인증, Secrets, 로그 개인정보 제거, 중복 발송 방지, 발송 상한, 지연/비활성화 감시 필요. 공개 저장소에 고객정보나 서비스 계정 키를 저장하지 않는다.
## 상태
설계 초안이며 운영 코드나 Firebase 규칙이 아니다. 기존 공개 규칙이 남아 있다면 실제 고객정보를 저장하지 말고 접근을 차단한다.

## Revised design: preserve immediate blocking (release gate)
The request-only prototype must not be deployed: it allows overlapping pending requests. Replace it with an atomic multi-location reservation write. Use public occupancy cells keyed by calendar date and 30-minute index, containing only an opaque reservation ID, and private bookings keyed by that ID. An authenticated customer may create only their own pending booking and its required occupancy cells. Rules must reject existing occupied cells, enforce every required cell using post-write cross-path validation, reject unrelated cells and enforce the exact service duration from a trusted catalog. A booking must not be accepted unless all required cells are written atomically. Customer cannot delete or modify occupancy. Admin cancellation/deletion must atomically release the corresponding cells; phone reservations must use the same conflict checks, including when administrator privileges bypass customer rules. Owner-only receipt access must not depend on a public UID. Existing bookings need migration before opening reservations.
### Release gate
- Emulator must prove two simultaneous overlapping requests cannot both succeed, including different start times and phone bookings.
- Test incomplete cell sets, extra cells, forged duration, existing cell overwrite, cross-user reads and cancellation.
- Do not merge the current request-only prototype or publish rules until the above is implemented and verified.
- Existing legacy public rules remain a separate urgent risk; do not enter real customer data until protected.

### 30-minute scheduling decision
Customer and phone booking start times use :00 or :30. Preserve actual program durations and prices. Occupancy uses ceil(duration / 30) cells, so a 70-minute treatment reserves 90 minutes; the remaining 20 minutes are buffer. Existing off-grid bookings must be migrated conservatively by rounding start down and end up, without changing their actual appointment times. Verify closing time and overlap using the reserved interval. This supersedes the five-minute design; implementation and emulator validation remain pending.
