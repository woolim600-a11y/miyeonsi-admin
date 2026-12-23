/* ============================================================
   팔레트 : 미연시 — 프로토타입 v4 기본 데이터
   (DB가 비어 있을 때의 폴백 + 시드 원본 · 미결정 수치는 모두 "프로토타입 예시값")
   ============================================================ */

export const BRAND = '팔레트 : 미연시';

export const PACKS = [
  { id: 'p1', count: 1, price: 2200, label: '가볍게 체험 · 프로토타입 예시값' },
  { id: 'p5', count: 5, price: 10000, label: '1,000원 할인 · 프로토타입 예시값' },
  { id: 'p10', count: 10, price: 20000, label: '2,000원 할인 · 프로토타입 예시값' }
];

export const SETTLE_UNIT_PRICE = 1500;

/* ---------- 미결정 수치 (전부 프로토타입 예시값) ---------- */
export const ITEM_PRICES = { save: 2, question: 2 };      // 세이브 아이템 / 질문권 (슬레이트)
export const MAX_SAVE_SLOTS = 3;                           // 세이브 슬롯 수
export const MBTI_CHANGE_MAX = 2;                          // MBTI 변경 최대 횟수
export const MBTI_CHANGE_COST = 1;                         // MBTI 변경 1회 슬레이트
export const COIN_JOB = { seconds: 5, perTick: 3, tickMs: 1000 }; // 출근 알바: 5초 동안 초당 3코인
export const ITEM_AFF_MIN = 30;                            // 호감도 조건 아이템 해금 조건 (%)
export const ITEM_COIN_COST = 30;                          // 호감도 조건 아이템 가격 (인게임 코인)
export const MONEY_ENDING_COINS = 100;                     // 돈으로 굴복 엔딩 조건 (인게임 코인)
export const HIDDEN_LINE_COST = 1;                         // 랜덤 히든 대사 해금 (슬레이트)
export const CARD_UNLOCK_COST = { '노말': 1, '에픽': 2, '레전더리': 3 }; // 컬렉션 직접 해금 (예시값)
export const GOODS_THRESHOLDS = { '레전더리': 10, '에픽': 20, '노말': 30 }; // 굿즈샵 카드 수집 커트라인
export const GOODS_THRESHOLDS_NOTE = '프로토타입 예시값 (레전더리 10 · 에픽 20 · 노말 30)';
export const ENTRY_FEE_NOTE = '프로토타입 예시값 · 가입비 미확정 (0원) · 정산 비율 미확정 (예시 70%)';

export function emptyUnlocks() {
  return { routes: {}, clues: {}, gallery: {}, voices: {} };
}

/* 보이스 10초당 슬레이트 1개 (예: 14초=1개, 20초=2개, 30초=3개) */
export function calcVoiceCost(seconds) {
  const s = Math.max(1, Math.floor(Number(seconds) || 1));
  return Math.max(1, Math.floor(s / 10));
}

export const DEFAULT_SETTINGS = {
  title: BRAND,
  bank: '입금 계좌는 관리자 설정에서 입력해 주세요. (관리자 페이지 → 설정 탭)',
  settleUnitPrice: SETTLE_UNIT_PRICE
};

/* 옛 표기(조직·플랫폼 실명)가 DB에 남아도 화면에는 중립 브랜드만 노출 */
const LEGACY_RE = new RegExp('e' + 'dit|' + String.fromCharCode(0xC2A4, 0xD034) + '|sp' + 'oon', 'i');
export function safeTitle(t) {
  const s = String(t || '').trim();
  if (!s) return BRAND;
  if (LEGACY_RE.test(s)) return BRAND;
  return s;
}

/* ---------- MBTI 상성 (극야 = ENFP) ---------- */
export const MBTI_LIST = ['ISTJ','ISFJ','INFJ','INTJ','ISTP','ISFP','INFP','INTP','ESTP','ESFP','ENFP','ENTP','ESTJ','ESFJ','ENFJ','ENTJ'];
export const HARU_MBTI = 'ENFP';
export const MBTI_COMPAT = {
  // 선호 상성 (쉬움): 호감도 획득 ↑ · 히든 엔딩 확률 ↓
  ENFJ: { tone: '선호', diff: '쉬움', desc: '선호 상성 · 호감도 획득 ↑ / 히든 엔딩 확률 ↓' },
  ENFP: { tone: '선호', diff: '쉬움', desc: '선호 상성 · 호감도 획득 ↑ / 히든 엔딩 확률 ↓' },
  ENTP: { tone: '선호', diff: '쉬움', desc: '선호 상성 · 호감도 획득 ↑ / 히든 엔딩 확률 ↓' },
  INFP: { tone: '선호', diff: '쉬움', desc: '선호 상성 · 호감도 획득 ↑ / 히든 엔딩 확률 ↓' },
  INFJ: { tone: '선호', diff: '쉬움', desc: '선호 상성 · 호감도 획득 ↑ / 히든 엔딩 확률 ↓' },
  INTP: { tone: '선호', diff: '쉬움', desc: '선호 상성 · 호감도 획득 ↑ / 히든 엔딩 확률 ↓' },
  // 혐오 상성 (어려움): 호감도 획득 ↓ · 고등급 일러스트 확률 ↑
  ESTJ: { tone: '혐오', diff: '어려움', desc: '혐오(어려운) 상성 · 호감도 획득 ↓ / 고등급 일러스트 확률 ↑' },
  ISTJ: { tone: '혐오', diff: '어려움', desc: '혐오(어려운) 상성 · 호감도 획득 ↓ / 고등급 일러스트 확률 ↑' },
  ESFJ: { tone: '혐오', diff: '어려움', desc: '혐오(어려운) 상성 · 호감도 획득 ↓ / 고등급 일러스트 확률 ↑' },
  ISFJ: { tone: '혐오', diff: '어려움', desc: '혐오(어려운) 상성 · 호감도 획득 ↓ / 고등급 일러스트 확률 ↑' },
  // 보통 상성
  ENTJ: { tone: '보통', diff: '보통', desc: '보통 상성 · 표준 확률' },
  INTJ: { tone: '보통', diff: '보통', desc: '보통 상성 · 표준 확률' },
  ISTP: { tone: '보통', diff: '보통', desc: '보통 상성 · 표준 확률' },
  ISFP: { tone: '보통', diff: '보통', desc: '보통 상성 · 표준 확률' },
  ESTP: { tone: '보통', diff: '보통', desc: '보통 상성 · 표준 확률' },
  ESFP: { tone: '보통', diff: '보통', desc: '보통 상성 · 표준 확률' }
};
export function compatOf(mbti) {
  return MBTI_COMPAT[mbti] || { tone: '미설정', diff: '보통', desc: 'MBTI를 선택하면 극야와의 상성이 판정돼요.' };
}

/* ---------- 스토리 장면 (v4 데모 시나리오 · 완주 가능) ---------- */
/* 장면: lines[{who, text}] → choices[{text, aff, next, ...}] 또는 next / ending */
export const STORY = {
  start: 's1',
  scenes: {
    s1: {
      place: '스튜디오 앞 복도', bg: 'campus', img: 'normal',
      lines: [
        { who: '극야', text: '어, 딱 맞춰 왔네! 마침 오늘 방송 오프닝 멘트를 고치다가… 네 생각이 나서 문 열어 뒀어.' },
        { who: '극야', text: '우리 스튜디오 처음이지? 오늘은 밤 10시 주파수 녹음을 같이 해 줄래?' },
        { who: '나', text: '좋아. 그런데 오늘은 무슨 얘기를 하는 거야?' },
        { who: '극야', text: '음, 내가 좋아하는 것들 소개하기? 아! 한 가지 미리 말해 둘게. 난 복숭아 알레르기가 있어서 간식은 꼭 확인하고 먹어. 잊지 마!' }
      ],
      next: 's2'
    },
    s2: {
      place: '스튜디오 안', bg: 'campus', img: 'normal',
      lines: [
        { who: '극야', text: '요즘 이 스튜디오 방송 들으면서 제일 먼저 생각나는 사람이 누군지 알아? …흠, 맞혀 볼래?' }
      ],
      choices: [
        { text: '혹시… 나야?', aff: 12, next: 's3' },
        { text: '에이, 청취자분들이겠지~', aff: 4, next: 's3' },
        { text: '오늘 대본에 적혀 있던데?', aff: 8, next: 's3' }
      ]
    },
    s3: {
      place: '스튜디오 안 · 간식 타임', bg: 'campus', img: 'normal',
      lines: [
        { who: '극야', text: '자, 여기 간식 샀어. 스튜디오 들어올 때마다 하나씩 나눠 먹는 게 내 룰이야.' },
        { who: '극야', text: '어때, 하나 골라 볼래? …내가 뭘 못 먹는지 기억하고 있으면 함정은 없을 거야.' }
      ],
      memoryCheck: true,
      choices: [
        { text: '복숭아 알레르기 있잖아 — 이건 복숭아 아닌 거지?', aff: 18, next: 's4', memory: 'correct' },
        { text: '이 복숭아 맛 사탕 하나 먹을래?', aff: 0, next: 's4_wrong', memory: 'wrong' },
        { text: '아무거나 먹어도 되겠지?', aff: 0, next: 's4_wrong', memory: 'wrong' }
      ]
    },
    s4: {
      place: '스튜디오 안', bg: 'campus', img: 'normal',
      lines: [
        { who: '극야', text: '…그걸 기억해 줬네? 좀 감동했어.' },
        { who: '극야', text: '그럼 이어서 옥상 올라갈래? 오늘 하늘색이 딱 너랑 어울리는 분홍빛이야.' }
      ],
      next: 's5'
    },
    s4_wrong: {
      place: '스튜디오 안 · 기억 체크 실패', bg: 'campus', img: 'sad', failFlash: true,
      lines: [
        { who: '극야', text: '…아, 미안. 복숭아는 안 된다고 아까 말했잖아…' },
        { who: '나레이터', text: '기억 체크 실패! 호감도가 0으로 폭락했어요. (경고)' }
      ],
      next: 's4_wrong_choice'
    },
    s4_wrong_choice: {
      place: '스튜디오 안 · 위기', bg: 'campus', img: 'sad',
      lines: [
        { who: '극야', text: '오늘은 여기서 정리하고 들어가는 게 좋겠다…' }
      ],
      choices: [
        { text: '[질문권] 지금 사과하고 다시 물어보기', kind: 'rescue', next: 's5' },
        { text: '[질문권 구매 · 슬레이트 2개] 질문권을 사서 바로 사용', kind: 'rescueBuy', next: 's5' },
        { text: '그냥 계속 진행한다', next: 's4_bad', aff: 0 }
      ]
    },
    s4_bad: {
      place: '스튜디오 문 앞', bg: 'campus', img: 'sad',
      lines: [
        { who: '극야', text: '오늘은 여기서 끝. 나중에 연락할게.' },
        { who: '나레이터', text: '엔딩에 도달했어요.' }
      ],
      ending: 'bad_memory'
    },
    s5: {
      place: '옥상 계단 앞', bg: 'campus', img: 'normal',
      lines: [
        { who: '극야', text: '옥상 올라가기 전에 뭐 마실래? 난 옥상 티타임 세트가 제일 좋아.' }
      ],
      itemGate: true,
      choices: [
        { text: '[호감도 30%↑ · 코인 30] 옥상 티타임 세트 건네기', kind: 'item', aff: 15, next: 's6' },
        { text: '그냥 올라가자', aff: 2, next: 's6' }
      ]
    },
    s6: {
      place: '하늘빛 옥상', bg: 'rooftop', img: 'normal',
      hiddenLine: { id: 'hl_s6', label: '대본 뒷장의 메모', text: '…그 노래, 사실 너랑 단둘이 들으려고 몇 주 전부터 연습해 둔 거야.' },
      lines: [
        { who: '극야', text: '역시 눈치 빠르네. 잠깐 옥상 올라올래? 하늘 색이 딱 너랑 어울리는 분홍빛이야.' },
        { who: '극야', text: '여기 앉아 봐. 바람이 딱 좋은 자리야.' }
      ],
      next: 's7'
    },
    s7: {
      place: '하늘빛 옥상 · 노을', bg: 'rooftop', img: 'normal',
      hiddenLine: { id: 'hl_s7', label: '노을빛 헤드폰', text: '이 헤드폰 한쪽, 빌려줄까? 너랑 같이 들으면 좋을 것 같아서.' },
      lines: [
        { who: '극야', text: '내 방송, 오늘 무슨 말로 끝맺을지 아직 안 정했어. 네가 정해 줄래?' }
      ],
      choices: [
        { text: '「오늘도 수고했어」 — 편안하게', aff: 10, next: 's8' },
        { text: '「내일 밤 10시에 꼭 들어와」 — 다음 약속', aff: 14, next: 's8' },
        { text: '「이 시간이 제일 좋아」 — 마음을 살짝 덮기', aff: 7, next: 's8' }
      ]
    },
    s8: {
      place: '옥상 · 갈등', bg: 'rooftop', img: 'normal',
      lines: [
        { who: '극야', text: '…근데 오늘 네가 스튜디오 녹음 파일을 실수로 지웠다는 얘기, 진짜야?' }
      ],
      choices: [
        { text: '미안, 내가 실수했어. 다시 녹음하자.', aff: 10, next: 's9' },
        { text: '별거 아니잖아.', aff: -15, next: 's9' },
        { text: '극야가 백업해 줬어야지.', aff: -20, next: 's9' }
      ]
    },
    s9: {
      place: '옥상 · 배드엔딩 직전', bg: 'rooftop', img: 'sad',
      lines: [
        { who: '극야', text: '…오늘은 이쯤에서 끝내자. 나 좀 정리해야겠어.' }
      ],
      badEdge: true,
      choices: [
        { text: '[질문권] 「어떤 부분이 서운했는지 말해 줄래?」', kind: 'questionEdge', next: 's10' },
        { text: '[질문권 구매 · 슬레이트 2개] 질문권을 사서 바로 사용', kind: 'questionEdgeBuy', next: 's10' },
        { text: '알겠어. 오늘은 이만 갈게.', next: 'END', ending: 'bad_cold' }
      ]
    },
    s10: {
      place: '옥상 · 마지막 선택', bg: 'rooftop', img: 'normal',
      lines: [
        { who: '극야', text: '…고마워, 오늘 진심으로 얘기해 줘서. 마지막으로 하나만 물어볼게. 오늘 이 시간, 어떻게 기억하고 싶어?' }
      ],
      final: true,
      choices: [
        { text: '「진심이야. 나랑 사귀어 줄래?」', kind: 'confess' },
        { text: '[질문권] 「극야가 원하는 끝맺음이 뭐야?」', kind: 'questionFinal' },
        { text: '[코인 100] 「이거 줄 테니 나랑 사귀자」', kind: 'money' },
        { text: '「좋은 선후배로 남자」', kind: 'friend' }
      ]
    }
  }
};

/* ---------- 엔딩 8종 (배드 4 · 히든 1 · 노말 2 · 맥스 1) ---------- */
export const ENDINGS = [
  { id: 'bad_memory', type: '배드', icon: '💔', name: '기억 실패 — 복숭아의 상처', hint: '기억 체크에서 복숭아 알레르기를 틀리면… (질문권으로만 구제 가능)' },
  { id: 'bad_cold', type: '배드', icon: '🌧️', name: '차가운 작별', hint: '호감도가 25 미만인 채로 대화를 끝내면…' },
  { id: 'bad_forced', type: '배드', icon: '🚪', name: '억지 고백', hint: '호감도 60 미만에서 진심 고백을 하면…' },
  { id: 'bad_money', type: '배드', icon: '💰', name: '돈으로 굴복', hint: '인게임 코인 100개로 마음을 사려 하면… (재화 조건 분기)' },
  { id: 'hidden_signal', type: '히든', icon: '📡', name: '비밀 주파수', hint: '히든 대사를 해금 + 높은 호감도 + 확률 돌파. 쉬운 상성은 확률 ↓' },
  { id: 'normal_after_school', type: '노말', icon: '🎧', name: '방과 후의 약속', hint: '호감도 60 이상으로 마지막 선택을 무난하게 마치면…' },
  { id: 'normal_friend', type: '노말', icon: '🌤️', name: '좋은 선후배', hint: '호감도 25~59 사이에서 선후배로 남으면…' },
  { id: 'max_promise', type: '맥스', icon: '💗', name: '호감도 MAX — 스무 살의 약속', hint: '호감도 100을 채우면… ※ 호감도 100 ≠ 결혼' }
];
export const ENDING_TYPES = ['배드', '히든', '노말', '맥스'];
export function endingById(id) { return ENDINGS.find(e => e.id === id) || null; }

/* ---------- 일러스트 등급 카드 컬렉션 (노말 5 · 에픽 4 · 레전더리 3) ---------- */
export const CARDS = [
  { id: 'n1', tier: '노말', name: '첫 만남', src: 'assets/dj-haru-normal.png?v=geukya1', fx: 'fx-clear', hint: '스토리에 처음 입장하면 자동 해금' },
  { id: 'n2', tier: '노말', name: '복도의 아침', src: 'assets/dj-haru-normal.png?v=geukya1', fx: 'fx-morning', hint: '기억 체크(복숭아)를 성공하면' },
  { id: 'n3', tier: '노말', name: '티타임 브레이크', src: 'assets/dj-haru-normal.png?v=geukya1', fx: 'fx-peach', hint: '호감도 30%↑ 특수 아이템을 건네면' },
  { id: 'n4', tier: '노말', name: '비밀 메모', src: 'assets/dj-haru-normal.png?v=geukya1', fx: 'fx-violet', hint: '랜덤 히든 대사를 해금하면' },
  { id: 'n5', tier: '노말', name: '흐린 날의 스튜디오', src: 'assets/dj-haru-normal.png?v=geukya1', fx: 'fx-rain', hint: '배드엔딩 직전 장면까지 가면' },
  { id: 'e1', tier: '에픽', name: '노을빛 헤드폰', src: 'assets/dj-haru-secret.png?v=geukya1', fx: 'fx-dusk', hint: '히든 대사 해금 · 또는 엔딩 확률 획득' },
  { id: 'e2', tier: '에픽', name: '밤 10시 주파수', src: 'assets/dj-haru-secret.png?v=geukya1', fx: 'fx-night', hint: '엔딩 확률 획득' },
  { id: 'e3', tier: '에픽', name: '약속의 옥상', src: 'assets/dj-haru-secret.png?v=geukya1', fx: 'fx-rose', hint: '노말 엔딩 도달 시' },
  { id: 'e4', tier: '에픽', name: '빗소리 스튜디오', src: 'assets/dj-haru-secret.png?v=geukya1', fx: 'fx-cyan', hint: '엔딩 확률 획득 · 어려운 상성일 때 확률 ↑' },
  { id: 'l1', tier: '레전더리', name: '주파수 너머', src: 'assets/dj-haru-secret.png?v=geukya1', fx: 'fx-gold', hint: '호감도 MAX 엔딩 도달' },
  { id: 'l2', tier: '레전더리', name: '비밀 주파수 · 히든', src: 'assets/dj-haru-secret.png?v=geukya1', fx: 'fx-aurora', hint: '히든 엔딩 도달' },
  { id: 'l3', tier: '레전더리', name: '한정 · 겨울 스튜디오', src: 'assets/dj-haru-secret.png?v=geukya1', fx: 'fx-winter', hint: '한정 공지 기간 · 어려운 상성 성공 보상 확률 ↑' }
];
export const CARD_TIERS = ['노말', '에픽', '레전더리'];
export function cardById(id) { return CARDS.find(c => c.id === id) || null; }

export const LIMITED_NOTICE = {
  title: '한정 카드 「겨울 스튜디오」 해금 공지',
  body: '레전더리 한정 카드 「겨울 스튜디오」가 공개됐어요! 어려운 상성으로 도전할수록 고등급 확률이 올라가요. (프로토타입 예시값 · 기간 미확정)'
};

/* ---------- 보이스 샵 (10초당 슬레이트 1개 자동 계산) ---------- */
export const VOICE_CLIPS = [
  { id: 'haru_v1', title: '방과 후 첫 멘트', seconds: 12, src: 'assets/voice-short.mp3', caption: '…오늘도 스튜디오 문 열어 뒀어.' },
  { id: 'haru_v2', title: '밤 10시 비밀 주파수', seconds: 25, src: 'assets/voice-long.mp3', caption: '밤 10시, 너만 듣는 주파수에 맞춰.' },
  { id: 'haru_v3', title: '옥상에서의 한마디', seconds: 20, src: 'assets/voice-short.mp3', caption: '여기 바람이 좋아. 너도 한번 느껴 봐.', preview: true },
  { id: 'haru_v4', title: '생일 축하 멘트', seconds: 14, src: 'assets/voice-short.mp3', caption: '생일 축하해! 오늘만큼은 네가 주인공이야.', preview: true },
  { id: 'haru_v5', title: '30초 풀버전 · 오늘의 마무리', seconds: 30, src: 'assets/voice-long.mp3', caption: '오늘도 수고했어. 내일도 같은 자리에서 기다릴게.', preview: true }
];

/* ---------- 굿즈샵 (카드 수집 커트라인 게이트) ---------- */
export const GOODS_ITEMS = [
  { id: 'g_uniform_card', name: '봄 교복 포토카드', sub: '봄 시즌 클리어 연동 · 커트라인 달성 시 구매 가능', icon: '🌸' },
  { id: 'g_maple', name: '가을 한복 + 단풍잎 책갈피', sub: '가을 시즌 클리어 연동 · 커트라인 달성 시 구매 가능', icon: '🍁' },
  { id: 'g_acrylic', name: 'DJ 극야 아크릴 스탠드', sub: '상시 굿즈 · 커트라인 달성 시 구매 가능', icon: '🎤' },
  { id: 'g_voice_usb', name: '비공개 보이스 패키지', sub: '상시 굿즈 · 커트라인 달성 시 구매 가능', icon: '🎧' }
];

/* ---------- DLC / 시즌 (전부 출시 예정 · 예시 가격) ---------- */
export const DLC_ITEMS = [
  { id: 'dlc_diary', name: '잃어버린 일기장', sub: '어린 시절 체험 시나리오', price: 5, tag: '본편 노말 엔딩 클리어 연동', icon: '📔' },
  { id: 'dlc_married', name: '결혼생활 외전', sub: '《호감도 MAX》 이후의 이야기', price: 6, tag: '호감도 MAX 엔딩 클리어 연동', icon: '🏡' },
  { id: 'dlc_joseon', name: '조선 컨셉', sub: '한복 입은 스튜디오', price: 4, tag: '본편 클리어 연동', icon: '🏯' },
  { id: 'card_uniform_mar', name: '3월 학교 교복 카드', sub: '봄 시즌 한정 카드', price: 2, tag: '봄 시즌 클리어 연동', icon: '🎒' },
  { id: 'card_sea_jun', name: '6월 바다 수영복 카드', sub: '여름 시즌 한정 카드', price: 2, tag: '여름 시즌 클리어 연동', icon: '🌊' }
];

/* ---------- 캐릭터 시드 ---------- */
export const DEFAULT_CHARS = [
  {
    id: 'haru',
    name: '극야',
    mbti: HARU_MBTI,
    role: '2학년 스튜디오 · 밤 10시 DJ',
    tag: '가상 샘플 DJ',
    entryCost: 1,
    clueCost: 1,
    description: '조용한 방과 후 스튜디오에서 혼자 멘트를 적다 네가 오면 금방 웃어 버리는 다정한 선배 느낌의 DJ.',
    quote: '오늘 복도에서 너랑 눈 마주친 순간부터, 멘트 첫 줄을 못 적겠더라.',
    avatar: 'assets/dj-haru-normal.png?v=geukya1',
    normalBg: 'assets/bg-campus.png',
    rooftopBg: 'assets/bg-rooftop.png',
    clueText: '단서: 스튜디오 대본 맨 뒷장에 연필로 적힌 「방과 후 옥상, 네가 오면 트는 노래」 메모.',
    gallery: [
      { id: 'n1', title: '첫 만남', src: 'assets/dj-haru-normal.png?v=geukya1', cost: 1, desc: '기본 공개 프로필 컷' },
      { id: 'e1', title: '노을빛 헤드폰', src: 'assets/dj-haru-secret.png?v=geukya1', cost: 2, desc: '에픽 시크릿 CG' }
    ],
    voices: [
      { id: 'haru_v1', title: '방과 후 첫 멘트', seconds: 12, src: 'assets/voice-short.mp3' },
      { id: 'haru_v2', title: '밤 10시 비밀 주파수', seconds: 25, src: 'assets/voice-long.mp3' }
    ],
    scenes: [
      { bg: 'normal', place: '스튜디오 앞 복도', speaker: '극야', text: '어, 딱 맞춰 왔네! 마침 오늘 오프닝 멘트를 고치다가 네 생각이 났어.' },
      { bg: 'rooftop', place: '하늘빛 옥상', speaker: '극야', text: '오늘 이 순간, 편집하지 말고 그대로 남겨 두자.', isEnd: true }
    ],
    sortOrder: 1
  }
];
