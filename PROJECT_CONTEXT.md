# LUMIAN 프로젝트 현황

고객은 관리 프로그램 탐색, 예약, 예약 확인, 후기 작성을 이용한다. 매장은 관리자 웹에서 달력, 전화 예약, 고객, 매출, 후기, 회원권, 영업 설정을 관리한다.

| 파일 | 역할 |
| --- | --- |
| `index.html` | 고객용 웹, 페이셜 6개·바디 8개 프로그램, 맞춤 추천, 고객 예약 및 후기 |
| `admin.html` | 예약 달력 중심의 관리자 홈과 기능별 팝업 |
| `preview.html` | 고객용 디자인 미리보기 |
| `manifest.webmanifest`, `lumian-sw.js`, `lumian-icon.svg` | PWA 관련 파일 |
| JPG 14개 | 관리 프로그램 이미지 |

GitHub Pages는 `main`의 루트에서 배포한다. 두 웹앱은 HTML, CSS, JavaScript, Tailwind, Font Awesome과 Firebase JavaScript SDK를 사용한다. [고객 웹](https://lumian1108.github.io/) · [관리자 웹](https://lumian1108.github.io/admin.html)

## Firebase Realtime Database

| 경로 | 코드에서 확인한 역할 |
| --- | --- |
| `bookings` | 고객 웹 등록은 `pending`, 전화 예약 등록은 `confirmed`. 관리자가 확정하거나 `cancelled`로 변경한다. 이름, 연락처, 예약 일시, 프로그램, 소요시간과 상태를 사용하며 과거 레코드에는 일부 필드가 없을 수 있다. |
| `settings/booking` | 고객·관리자가 공유하는 예약 가능 시간과 운영 설정 |
| `reviewRequests`, `publishedReviews` | 승인 대기 후기와 공개 후기 |
| `adminPayments` | 관리자 결제 기록 |
| `adminMemberships` | 회원권, 잔여 회차, 사용·복구 이력, 정지·해지·환불 정보 |

관리자 요약은 상태가 없는 과거 예약을 확정으로 계산한다. 고객의 내 예약은 브라우저에 저장한 예약 정보를 바탕으로 표시하며, 해당 화면의 상태 기본값은 `pending`이다. 기존 화면의 호환 동작과 알림톡 발송 자격을 각각 확인해야 한다. 회원권은 상태 누락 및 과거 금액형 데이터도 고려한다.

관리자 로그인 검증이 클라이언트에 있고 고객 웹에서 `bookings` 전체를 읽는 경로가 있다. 운영 Firebase 규칙과 권한은 콘솔 접근이 가능한 관리자가 확인해야 한다. 예약 가능 시간과 고객 정보를 분리하고 Firebase Authentication 및 관리자 권한을 적용하는 작업이 외부 발송 연동에 선행한다.
