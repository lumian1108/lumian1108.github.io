# LUMIAN 개발 기록

## 2026-12-03 · 인수인계 및 운영 기준 확인

- GitHub의 기본 브랜치 `main`과 깨끗한 작업 트리를 확인했다. 기준 커밋 [`19b3a35`](https://github.com/lumian1108/lumian1108.github.io/commit/19b3a35faff69402eadca72522a037dd43dbf49b)은 회원권 해지·환불 추정·일시정지·유효기간·회차 복구 이력을 포함한다. 원격 브랜치 22개와 열린 [PR #2](https://github.com/lumian1108/lumian1108.github.io/pull/2)를 확인했다. PR은 별도 브랜치의 관리자 달력 변경이며 병합 보류 상태다.
- GitHub Pages 빌드는 기준 커밋으로 확인했다. 고객 및 관리자 운영 URL의 HTTP 200과 응답 HTML의 바이트 단위 일치를 확인했다.
- 인수인계 내용과 비교해 앱 파일 구성 및 관리자 회원권 변경 이력을 확인했다. 정확한 운영 설정 경로는 `settings/booking`이다. 상태 없는 예약의 관리자 요약 기본값과 고객 내 예약 표시 기본값이 달라 알림톡 대상 정책에 명시적인 기준이 필요하다.
- 기존 개발 문서가 없어 `AGENTS.md`, `PROJECT_CONTEXT.md`, `ROADMAP.md`, `DEVELOPMENT_LOG.md`를 추가했다. 앱 코드와 데이터는 변경 대상에서 제외했다.
- 운영자가 카카오톡 채널 개설 전이라고 확인했다. 채널 개설·인증 및 Firebase 권한 점검을 선행 작업으로 기록했다. 발송 코드는 미구현 상태다.
- 검증 범위는 GitHub 이력, 소스 및 HTTP 응답 확인이다. 운영 Firebase 규칙, 실데이터 쓰기, 알림톡 실발송, iPhone Safari와 PWA 동작은 검증 대기 중이다.

## 2026-12-03 · Firebase 관리자 로그인 전환 준비

- `feature/firebase-admin-auth`에서 고정 비밀번호 확인을 Firebase 이메일/비밀번호 로그인과 `adminAccess/<UID>` 권한 확인으로 교체했다. 로그아웃과 권한 회수 시 관리자 화면을 닫고 페이지를 다시 로드한다.
- [Firebase 관리자 인증 전환](FIREBASE_AUTH_ROLLOUT.md)에 관리자 계정 등록, 규칙 병합, 예약 데이터 전환 순서를 기록했다.
- 고객 앱의 온라인 예약과 담당자 전화 예약은 같은 예약 경로에서 겹침을 방지한다. 기존 예약이 중단되지 않도록 운영 규칙 및 Pages 기본 브랜치 반영은 전환 검증 이후로 남겼다.
- Node 문법 검사, 관리자 HTML의 DOM ID 중복 검사, 모의 Firebase 로그인·권한 거부·권한 회수·로그아웃 검증을 통과했다. 실제 Firebase 계정, 보안 규칙, Safari 동작은 검증 대기 중이다.

## 2026-12-03 · 관리자 패스키

- `feature/admin-passkeys`에서 관리자 지문·얼굴 로그인 화면과 Firebase 서버의 패스키 등록·확인을 연결했다. 등록에는 최근 비밀번호 로그인과 관리자 권한이 필요하다.
- 운영 사이트와 Firebase 설정에는 배포하지 않았다. 실제 기기와 테스트 프로젝트에서 등록 및 로그인을 검증해야 한다.
- Node 문법 검사, 서버 함수 로딩 및 WebAuthn 요청 생성, 모의 브라우저의 등록·로그인 흐름을 검증했다.
