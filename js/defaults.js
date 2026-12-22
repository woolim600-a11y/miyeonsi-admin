/* ============================================================
   EDIT : 너와 나의 편집점 — 기본 데이터 (DB가 비어 있을 때의 폴백 + 시드 원본)
   ============================================================ */

export const PACKS = [
  { id: 'p1', count: 1, price: 2200, label: '가볍게 체험' },
  { id: 'p5', count: 5, price: 10000, label: '1,000원 할인' },
  { id: 'p10', count: 10, price: 20000, label: '2,000원 할인' }
];

export const SETTLE_UNIT_PRICE = 1500;

export function emptyUnlocks() {
  return { routes: {}, clues: {}, gallery: {}, voices: {} };
}

export function calcVoiceCost(seconds) {
  const s = Math.max(1, Math.floor(Number(seconds) || 1));
  return Math.max(1, Math.floor(s / 10));
}

export const DEFAULT_SETTINGS = {
  title: 'EDIT : 너와 나의 편집점',
  bank: '입금 계좌는 관리자 설정에서 입력해 주세요. (관리자 페이지 → 설정 탭)',
  settleUnitPrice: SETTLE_UNIT_PRICE
};

export const DEFAULT_CHARS = [
  {
    id: 'haru',
    name: '하루',
    role: '2학년 방송부 · 밤 10시 DJ',
    tag: '가상 샘플 DJ',
    entryCost: 1,
    clueCost: 1,
    description: '조용한 방과 후 방송실에서 혼자 멘트를 적다 네가 오면 금방 웃어 버리는 다정한 선배 느낌의 DJ.',
    quote: '오늘 복도에서 너랑 눈 마주친 순간부터, 멘트 첫 줄을 못 적겠더라.',
    avatar: 'assets/dj-haru-normal.png',
    normalBg: 'assets/bg-campus.png',
    rooftopBg: 'assets/bg-rooftop.png',
    clueText: '단서: 방송실 대본 맨 뒷장에 연필로 적힌 「방과 후 옥상, 네가 오면 트는 노래」 메모를 발견했다! (히든 선택지가 열려요)',
    gallery: [
      { id: 'haru_g1', title: '방과 후 방송실의 하루', src: 'assets/dj-haru-normal.png', cost: 0, desc: '기본 공개 프로필 컷' },
      { id: 'haru_g2', title: '노을빛 헤드폰을 건네며', src: 'assets/dj-haru-secret.png', cost: 2, desc: '히든 시크릿 CG · 방과 후 방송실' }
    ],
    voices: [
      { id: 'haru_v1', title: '방과 후 깜짝 녹음', seconds: 12, src: 'assets/voice-short.mp3', note: '12초 · 10초당 1개 규칙 적용' },
      { id: 'haru_v2', title: '밤 10시 비밀 주파수', seconds: 25, src: 'assets/voice-long.mp3', note: '25초 · 10초당 1개 규칙 적용' }
    ],
    scenes: [
      { bg: 'normal', place: '방송실 앞 복도', speaker: '하루', text: '어, 딱 맞춰 왔네! 마침 오늘 방송 오프닝 멘트를 고치다가… 네 생각이 나서 문 열어 뒀어.' },
      {
        bg: 'normal', place: '방송실 안', speaker: '하루',
        text: '요즘 EDIT 크루 방송 들으면서 제일 먼저 생각나는 사람이 누군지 알아? …흠, 맞춰 볼래?',
        choices: [
          { text: '혹시… 나야?', aff: 25, next: 2 },
          { text: '에이, 청취자분들이겠지~', aff: 10, next: 2 },
          { text: '[히든 단서] 대본 뒷장 메모에 적힌 노래 뭐야?', aff: 45, next: 3, requiresClue: true }
        ]
      },
      { bg: 'rooftop', place: '하늘빛 옥상', speaker: '하루', text: '역시 눈치 빠르네. 잠깐 옥상 올라올래? 하늘 색이 딱 너랑 어울리는 분홍빛이야.', next: 4 },
      { bg: 'rooftop', place: '노을빛 옥상 · 히든 루트', speaker: '하루', text: '…그걸 봤어? 사실 그 노래, 너랑 단둘이 들으려고 몇 주 전부터 연습해 둔 거야. 헤드폰 한쪽, 빌려줄까?', next: 4 },
      { bg: 'rooftop', place: '엔딩', speaker: '하루', text: '오늘 이 순간, 편집하지 말고 그대로 남겨 두자. 내일 방과 후에도 방송실에서 기다릴게!', isEnd: true }
    ],
    sortOrder: 1
  }
];
