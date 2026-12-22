# EDIT 관리자 · 정산 센터 (`팔레트 : 미연시` · 독립 관리자 사이트)

유저용 게임 사이트와 **완전 분리된** 독립 관리자·정산 센터입니다. Firebase Auth로 **`atelier.select.kr@gmail.com`** 계정만 로그인할 수 있고, Firestore 보안 규칙도 같은 이메일만 쓰기 허용합니다.

- 유저용: `miyeonsi-user` 저장소 (별도 배포)
- 관리자용: 이 저장소 (`miyeonsi-admin`)

## 구조

```
miyeonsi-admin/
├── index.html        # 관리자 UI (정산·차트 / 입금 승인 / DJ 관리 / 설정 + 로그인 게이트)
├── js/app.js         # Firebase Auth 로그인 + Firestore 집계·승인·정산
├── js/defaults.js    # 샘플 DJ(하루)·기본 설정 시드 데이터
├── robots.txt · vercel.json (noindex · no-store)
```

## 기능

| 탭 | 내용 |
|---|---|
| 정산 · 차트 | 명예의 전당 TOP 3(금·은·동), KPI(미정산/누적 정산/정산 단가/입금 대기), DJ별 막대 그래프(루트·단서·비공개컷·보이스) + **정산 완료** 버튼, 정산 이력 |
| 입금 승인 | `miyeonsi_orders` 대기 목록 → **승인 (+N)** 1클릭(트랜잭션: 주문 승인 + 유저 슬레이트 충전 동시 처리) / 거절 |
| DJ 관리 | DJ 추가·수정·삭제(저장 즉시 유저 게임 반영), 초기 샘플 데이터 시드 |
| 설정 | 게임 제목·입금 계좌 안내 저장, 테스트 도구(대상 유저 슬레이트 +5 / 잠금·진행도 초기화) |

## 로그인

1. `Google 계정으로 로그인` (Firebase Auth Google 제공업체 · `atelier.select.kr@gmail.com` 선택)
2. 또는 이메일/비밀번호 로그인 (`atelier.select.kr@gmail.com` · 비밀번호는 마스터님 vault `console.firebase.google.com` 항목에 보관)

관리자 계정이 아니면 화면과 Firestore 규칙 양쪽에서 차단됩니다.
