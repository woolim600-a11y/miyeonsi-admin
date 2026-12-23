/* ============================================================
   팔레트 : 미연시 관리자 · 정산 센터
   Firebase Auth(atelier.select.kr@gmail.com 전용) + Firestore 실시간 DB
   + 프로토타입 v4: 실시간 실적·플레이 통계 패널 (progress.meta · unlocks 집계)
   ============================================================ */
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult,
  signInWithEmailAndPassword, signOut, GoogleAuthProvider, setPersistence, browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs,
  collection, runTransaction, writeBatch
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { DEFAULT_SETTINGS, DEFAULT_CHARS, SETTLE_UNIT_PRICE, emptyUnlocks, BRAND, safeTitle, ENDINGS, MBTI_LIST, HARU_MBTI, CARDS, GOODS_THRESHOLDS, GOODS_THRESHOLDS_NOTE, ITEM_PRICES, MBTI_CHANGE_MAX, MBTI_CHANGE_COST, COIN_JOB, ITEM_AFF_MIN, ITEM_COIN_COST, MONEY_ENDING_COINS, HIDDEN_LINE_COST, CARD_UNLOCK_COST, PACKS, DLC_ITEMS, VOICE_CLIPS, LIMITED_NOTICE } from "./defaults.js";

/* ---------- Firebase 프로젝트 (atelier-select · miyeonsi_* 네임스페이스만 사용) ---------- */
const firebaseConfig = {
  apiKey: "AIzaSyAOREa3LeiJUOWNmZ9IxvPck3CQTOZ-hhA",
  authDomain: "atelier-select.firebaseapp.com",
  projectId: "atelier-select",
  storageBucket: "atelier-select.firebasestorage.app",
  messagingSenderId: "962177254631",
  appId: "1:962177254631:web:300486c8f0617a5f67ce42"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
setPersistence(auth, browserLocalPersistence).catch(() => {});

const ADMIN_EMAIL = 'atelier.select.kr@gmail.com';
/* Google 제공업체로 로그인한 업무계정은 ID 토큰에 email 클레임이 없어 uid로도 관리자 판정 */
const ADMIN_UIDS = ['pC6oJL4JpHgakGgHDCCfXm5r0f22'];
function userDisplayEmail(user) {
  if (!user) return '';
  return user.email || (user.providerData && user.providerData[0] && user.providerData[0].email) || '';
}
function isAdminUser(user) {
  if (!user) return false;
  const email = (user.email || '').toLowerCase();
  return email === ADMIN_EMAIL || ADMIN_UIDS.includes(user.uid);
}

/* ---------- 데이터 상태 ---------- */
let currentUser = null;
let dash = {
  unitPrice: SETTLE_UNIT_PRICE,
  userSlates: 0,
  settings: { ...DEFAULT_SETTINGS },
  chars: [],
  orders: [],
  users: [],
  djStats: [],
  hallOfFame: [],
  settlements: [],
  feedback: [],
  adjustments: [],
  totals: { unsettledSlates: 0, unsettledAmount: 0, settledSlates: 0, settledAmount: 0, pendingOrders: 0 }
};
let activeTab = 'settlement';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const fmt = n => Number(n || 0).toLocaleString('ko-KR');
/* 금액 조정을 정산 단가로 환산한 참고 개수(소수 허용, 정수 개수는 건드리지 않음) */
const adjSlateEq = (amount, unitPrice) => {
  const v = Number(amount || 0) / Math.max(1, Number(unitPrice || SETTLE_UNIT_PRICE));
  return (v > 0 ? '+' : '') + Number(v.toFixed(2)) + '개';
};
const fmtTime = ms => {
  if (!ms) return '';
  try { return new Date(Number(ms)).toLocaleString('ko-KR'); } catch { return String(ms); }
};

function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 2200);
}

/* ---------- 데이터 로드 + 집계 ---------- */
async function loadData() {
  const [setSnap, charsSnap, logsSnap, settleSnap, ordersSnap, usersSnap, feedbackSnap] = await Promise.all([
    getDoc(doc(db, 'miyeonsi_settings', 'global')),
    getDocs(collection(db, 'miyeonsi_chars')),
    getDocs(collection(db, 'miyeonsi_spend_logs')),
    getDocs(collection(db, 'miyeonsi_settlements')),
    getDocs(collection(db, 'miyeonsi_orders')),
    getDocs(collection(db, 'miyeonsi_users')),
    getDocs(collection(db, 'miyeonsi_feedback'))
  ]);

  const settings = setSnap.exists() ? { ...DEFAULT_SETTINGS, ...setSnap.data() } : { ...DEFAULT_SETTINGS };
  const unitPrice = Number(settings.settleUnitPrice || SETTLE_UNIT_PRICE);
  const chars = charsSnap.docs.map(d => ({ ...d.data(), id: d.data().id || d.id }))
    .sort((a, b) => ((a.sortOrder ?? 0) - (b.sortOrder ?? 0)) || String(a.id).localeCompare(String(b.id)));
  const logs = logsSnap.docs.map(d => ({ ...d.data(), id: d.id }));
  const settlements = settleSnap.docs.map(d => ({ ...d.data(), id: d.id }))
    .sort((a, b) => (b.settledAt || 0) - (a.settledAt || 0));
  const orders = ordersSnap.docs.map(d => ({ ...d.data(), id: d.id }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const users = usersSnap.docs.map(d => ({ ...d.data(), uid: d.id }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const feedback = feedbackSnap.docs.map(d => {
    const v = d.data() || {};
    return {
      id: d.id,
      type: String(v.type || '자유 의견'),
      status: String(v.status || '접수'),
      author: String(v.author || '익명 테스터'),
      uid: String(v.uid || ''),
      sceneRef: String(v.sceneRef || ''),
      title: String(v.title || ''),
      body: String(v.body || ''),
      adminReply: String(v.adminReply || ''),
      createdAt: Number(v.createdAt || 0),
      updatedAt: Number(v.updatedAt || 0),
      userAgent: String(v.userAgent || '')
    };
  }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  /* 미정산 집계 */
  const unsettledMap = {};
  let totalSpentAll = 0;
  for (const log of logs) {
    totalSpentAll += Number(log.slates || 0);
    if (log.settled) continue;
    const cid = log.charId;
    if (!unsettledMap[cid]) unsettledMap[cid] = { char_name: log.charName || cid, total: 0, route: 0, clue: 0, gallery: 0, voice: 0 };
    unsettledMap[cid].total += Number(log.slates || 0);
    const cat = log.category;
    if (cat in unsettledMap[cid]) unsettledMap[cid][cat] += Number(log.slates || 0);
  }
  /* 정산 완료 누적 */
  const settledMap = {};
  for (const s of settlements) {
    const cid = s.charId;
    if (!settledMap[cid]) settledMap[cid] = { char_name: s.charName || cid, slates: 0, amount: 0 };
    settledMap[cid].slates += Number(s.slates || 0);
    settledMap[cid].amount += Number(s.amount || 0);
  }

  /* 수동 정산금 조정 (miyeonsi_settings/global.settlementAdjustments) */
  const adjustments = (Array.isArray(settings.settlementAdjustments) ? settings.settlementAdjustments : [])
    .map(a => ({
      id: String(a.id || ''),
      type: a.type === 'sub' ? 'sub' : 'add',
      amount: Math.max(0, Number(a.amount || 0)),
      reason: String(a.reason || ''),
      createdAt: Number(a.createdAt || 0),
      createdBy: String(a.createdBy || ''),
      /* 대상: targetDjId가 있으면 해당 DJ(명예의 전당 + KPI), 없으면 전체(공통)·KPI만 (기존 항목은 targetDjId 없음 → 전체로 하위 호환) */
      targetDjId: a.targetDjId ? String(a.targetDjId) : null,
      targetDjName: a.targetDjName ? String(a.targetDjName) : null
    }))
    .filter(a => a.id && a.amount > 0)
    .sort((a, b) => (b.createdAt - a.createdAt));

  /* 대상별 조정 합계 — 특정 DJ 조정은 그 DJ 누적 금액에도, 전체(공통)는 누적 정산 완료 KPI에만 반영 */
  const adjDelta = a => (a.type === 'sub' ? -a.amount : a.amount);
  const adjustmentByDj = {};
  let adjustmentAllSum = 0;
  for (const a of adjustments) {
    if (a.targetDjId) adjustmentByDj[a.targetDjId] = (adjustmentByDj[a.targetDjId] || 0) + adjDelta(a);
    else adjustmentAllSum += adjDelta(a);
  }
  const adjustmentTotal = adjustments.reduce((sum, a) => sum + adjDelta(a), 0);
  const adjByChar = cid => adjustmentByDj[cid] || 0;

  const djStats = [];
  const seen = new Set();
  for (const c of chars) {
    const cid = c.id; seen.add(cid);
    const u = unsettledMap[cid] || { total: 0, route: 0, clue: 0, gallery: 0, voice: 0 };
    const s = settledMap[cid] || { slates: 0, amount: 0 };
    const djAdj = adjByChar(cid);
    djStats.push({
      charId: cid, name: c.name, role: c.role || '',
      unsettledSlates: u.total, unsettledAmount: u.total * unitPrice,
      breakdown: { route: u.route, clue: u.clue, gallery: u.gallery, voice: u.voice },
      settledSlates: s.slates, settledAmount: s.amount,
      settledAmountAdjusted: Math.max(0, s.amount + djAdj), settledAdjustment: djAdj,
      grandSlates: u.total + s.slates
    });
  }
  for (const cid of Object.keys(unsettledMap)) {
    if (seen.has(cid)) continue;
    seen.add(cid);
    const u = unsettledMap[cid];
    const s = settledMap[cid] || { slates: 0, amount: 0 };
    const djAdj = adjByChar(cid);
    djStats.push({
      charId: cid, name: u.char_name || cid, role: '(삭제된 DJ)',
      unsettledSlates: u.total, unsettledAmount: u.total * unitPrice,
      breakdown: { route: u.route, clue: u.clue, gallery: u.gallery, voice: u.voice },
      settledSlates: s.slates, settledAmount: s.amount,
      settledAmountAdjusted: Math.max(0, s.amount + djAdj), settledAdjustment: djAdj,
      grandSlates: u.total + s.slates
    });
  }

  /* 명예의 전당 · 전체 실적 TOP 3 — 정산 완료 누적 금액 + 대상 DJ 지정 수동 조정 반영(0원 하한 클램프) 후 자동 재정렬 */
  const charNameById = {};
  for (const c of chars) charNameById[c.id] = c.name;
  const adjTargetNameById = {};
  for (const a of adjustments) {
    if (a.targetDjId && a.targetDjName && !adjTargetNameById[a.targetDjId]) adjTargetNameById[a.targetDjId] = a.targetDjName;
  }
  const hallIds = new Set([...Object.keys(settledMap), ...Object.keys(adjustmentByDj)]);
  const hallOfFame = [...hallIds]
    .map(cid => {
      const base = settledMap[cid] || { slates: 0, amount: 0 };
      const delta = adjByChar(cid);
      const raw = base.amount + delta;
      return {
        charId: cid,
        name: base.char_name || charNameById[cid] || adjTargetNameById[cid] || cid,
        slates: base.slates || 0,
        amount: Math.max(0, raw),
        baseAmount: base.amount,
        adjustment: delta,
        clamped: raw < 0
      };
    })
    .filter(h => h.slates > 0 || h.amount > 0 || h.adjustment !== 0)
    .sort((a, b) => (b.amount - a.amount) || (b.slates - a.slates) || String(a.name).localeCompare(String(b.name)))
    .slice(0, 3);

  const totalUnsettled = djStats.reduce((a, d) => a + d.unsettledSlates, 0);
  const totalSettled = djStats.reduce((a, d) => a + d.settledSlates, 0);
  const totalSettledAmount = djStats.reduce((a, d) => a + d.settledAmount, 0);
  /* 누적 정산 완료 KPI 금액(수동 조정 반영) — DJ별 0원 하한 클램프 금액 합 + 전체(공통) 조정, 0원 하한 */
  const totalSettledAmountAdjusted = Math.max(0,
    [...new Set([...Object.keys(settledMap), ...Object.keys(adjustmentByDj)])]
      .reduce((sum, cid) => sum + Math.max(0, Number(settledMap[cid]?.amount || 0) + adjByChar(cid)), 0) + adjustmentAllSum
  );

  /* ---------- 실시간 플레이 통계 (progress.meta · unlocks 집계) ---------- */
  const stats = {
    userCount: users.length,
    totalSlatesHeld: users.reduce((a, u) => a + Number(u.slates || 0), 0),
    totalCoins: 0, endings: {}, endingUsers: 0,
    cards: 0, cardsByTier: { '노말': 0, '에픽': 0, '레전더리': 0 }, voices: 0, hiddenLines: 0,
    mbti: {}, mbtiSet: 0, invSave: 0, invQuestion: 0, savesSlots: 0, wishes: 0,
    applications: [], storyStarted: 0
  };
  users.forEach(u => {
    const p = u.progress || {};
    const m = p.meta || {};
    const ul = u.unlocks || {};
    stats.totalCoins += Number(m.coins || 0);
    const ends = m.endings || {};
    Object.keys(ends).forEach(k => { stats.endings[k] = (stats.endings[k] || 0) + 1; });
    if (Object.keys(ends).length) stats.endingUsers++;
    Object.keys(ul.gallery || {}).forEach(k => {
      stats.cards++;
      const card = CARDS.find(x => x.id === k);
      if (card && stats.cardsByTier[card.tier] !== undefined) stats.cardsByTier[card.tier]++;
    });
    stats.voices += Object.keys(ul.voices || {}).length;
    stats.hiddenLines += Object.keys(ul.clues || {}).filter(k => k.startsWith('hl_')).length;
    if (m.mbti) { stats.mbti[m.mbti] = (stats.mbti[m.mbti] || 0) + 1; stats.mbtiSet++; }
    const inv = m.inv || {};
    stats.invSave += Number(inv.save || 0);
    stats.invQuestion += Number(inv.question || 0);
    stats.savesSlots += Object.keys(m.saves || {}).filter(k => m.saves[k]).length;
    if (m.djApplication) stats.applications.push({ uid: u.uid, ...m.djApplication });
    if (p.haru && typeof p.haru === 'object') stats.storyStarted++;
    stats.wishes += Object.keys(m.dlcWish || {}).filter(k => m.dlcWish[k]).length;
  });
  stats.applications.sort((a, b) => (b.at || 0) - (a.at || 0));

  const spendByCat = { route: 0, clue: 0, gallery: 0, voice: 0, total: 0 };
  logs.forEach(l => {
    const cat = l.category;
    if (cat in spendByCat) spendByCat[cat] += Number(l.slates || 0);
    spendByCat.total += Number(l.slates || 0);
  });
  const approvedOrders = orders.filter(o => o.status === 'approved');
  const approvedRevenue = approvedOrders.reduce((a, o) => a + Number(o.price || 0), 0);
  const approvedSlates = approvedOrders.reduce((a, o) => a + Number(o.count || 0), 0);

  dash = {
    unitPrice,
    adjustments,
    stats,
    spendByCat,
    approvedRevenue,
    approvedSlates,
    userSlates: users.reduce((a, u) => a + Number(u.slates || 0), 0),
    settings,
    chars,
    orders,
    users,
    feedback,
    logs,
    djStats,
    hallOfFame,
    settlements,
    totals: {
      unsettledSlates: totalUnsettled,
      unsettledAmount: totalUnsettled * unitPrice,
      settledSlates: totalSettled,
      settledAmount: totalSettledAmountAdjusted,
      settledAmountBase: totalSettledAmount,
      settledAdjustment: adjustmentTotal,
      pendingOrders: orders.filter(o => o.status === 'pending').length
    }
  };
}

async function refresh(showToast) {
  try {
    await loadData();
    renderAll();
    if (showToast) toast('최신 실적을 불러왔어요.');
  } catch (e) {
    console.error(e);
    toast('불러오기에 실패했어요.');
  }
}

/* ---------- 렌더 ---------- */
function renderAll() {
  const pCount = dash.totals?.pendingOrders || 0;
  const badge = $('pendingBadge');
  badge.style.display = pCount > 0 ? 'inline-block' : 'none';
  badge.textContent = pCount;

  const fbUnhandled = (dash.feedback || []).filter(f => f.status !== '수정 완료').length;
  const fbBadge = $('feedbackBadge');
  if (fbBadge) { fbBadge.style.display = fbUnhandled > 0 ? 'inline-block' : 'none'; fbBadge.textContent = fbUnhandled; }

  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === activeTab));
  $('secSettlement').classList.toggle('active', activeTab === 'settlement');
  $('secStats').classList.toggle('active', activeTab === 'stats');
  $('secOrders').classList.toggle('active', activeTab === 'orders');
  $('secFeedback').classList.toggle('active', activeTab === 'feedback');
  $('secChars').classList.toggle('active', activeTab === 'chars');
  $('secSettings').classList.toggle('active', activeTab === 'settings');

  if (activeTab === 'settlement') renderSettlement();
  if (activeTab === 'stats') renderStats();
  if (activeTab === 'orders') renderOrders();
  if (activeTab === 'feedback') renderFeedback();
  if (activeTab === 'chars') renderChars();
  if (activeTab === 'settings') {
    $('settingTitle').value = safeTitle(dash.settings?.title || '');
    $('settingBank').value = dash.settings?.bank || '';
    renderUserSelect();
  }
}

function renderSettlement() {
  const t = dash.totals || {};
  const unitPrice = Number(dash.unitPrice || SETTLE_UNIT_PRICE);
  $('kpiUnsettledSlates').textContent = `${fmt(t.unsettledSlates)}개`;
  $('kpiUnsettledAmount').textContent = `${fmt(t.unsettledAmount)}원`;
  $('kpiSettledSlates').textContent = `${fmt(t.settledSlates)}개`;
  const settledAdj = Number(t.settledAdjustment || 0);
  $('kpiSettledSlates').title = settledAdj
    ? `정산 완료 슬레이트 수는 그대로예요. 금액에 수동 조정 ${settledAdj > 0 ? '+' : ''}${fmt(settledAdj)}원(단가 환산 ${adjSlateEq(settledAdj, unitPrice)})이 반영돼요.`
    : '';
  if (settledAdj) {
    $('kpiSettledAmount').innerHTML = `${fmt(t.settledAmount)}원 <span class="kpi-adj-note">자동 ${fmt(t.settledAmountBase)}원 · 조정 ${settledAdj > 0 ? '+' : ''}${fmt(settledAdj)}원</span>`;
  } else {
    $('kpiSettledAmount').textContent = `${fmt(t.settledAmount)}원`;
  }
  $('kpiPending').textContent = `${fmt(t.pendingOrders)}건`;
  $('kpiUserSlates').textContent = `유저 보유 ${fmt(dash.userSlates)}개`;

  const hofEl = $('hofGrid');
  const medals = ['🥇', '🥈', '🥉'];
  const hall = dash.hallOfFame || [];
  if (!hall.length) {
    hofEl.innerHTML = '<p class="muted" style="grid-column:1/-1;">아직 정산 완료된 실적이 없어요. DJ 그래프 아래 「정산 완료」를 누르면 상위 3명이 금·은·동메달로 올라가요.</p>';
  } else {
    hofEl.innerHTML = [0, 1, 2].map(i => {
      const h = hall[i];
      if (!h) return `<div class="hof-item"><div class="medal">${medals[i]}</div><div><div class="hof-name" style="color:var(--ink-soft);">공석</div><div class="hof-stat">정산 완료 집계 대기</div></div></div>`;
      const adjNote = h.adjustment
        ? ` <span class="hof-adj">${h.adjustment > 0 ? '+' : ''}${fmt(h.adjustment)}원 조정${h.clamped ? ' · 0원 하한' : ''}</span>`
        : '';
      return `<div class="hof-item rank-${i + 1}"><div class="medal">${medals[i]}</div><div><div class="hof-name">${esc(h.name)}</div><div class="hof-stat">${fmt(h.slates)}개 · ${fmt(h.amount)}원${adjNote}</div></div></div>`;
    }).join('');
  }

  renderAdjustments();

  const listEl = $('djChartList');
  const stats = dash.djStats || [];
  if (!stats.length) { listEl.innerHTML = '<p class="muted">등록된 DJ가 없어요.</p>'; return; }
  const maxSlates = Math.max(1, ...stats.map(d => d.unsettledSlates));

  listEl.innerHTML = '';
  stats.forEach(d => {
    const b = d.breakdown || {};
    const pRoute = (b.route / maxSlates) * 100;
    const pClue = (b.clue / maxSlates) * 100;
    const pGallery = (b.gallery / maxSlates) * 100;
    const pVoice = (b.voice / maxSlates) * 100;
    const card = document.createElement('div');
    card.className = 'dj-chart-card';
    card.innerHTML = `
      <div class="dj-chart-head">
        <div>
          <div class="dj-name">${esc(d.name)}</div>
          <div class="dj-role">${esc(d.role || '')} · 누적 정산 완료 ${fmt(d.settledSlates)}개 (${fmt(d.settledAmountAdjusted)}원${d.settledAdjustment ? ` · 수동 조정 ${d.settledAdjustment > 0 ? '+' : ''}${fmt(d.settledAdjustment)}원` : ''})</div>
        </div>
        <div style="text-align:right;">
          <div class="dj-money">${fmt(d.unsettledAmount)}원</div>
          <div class="muted" style="font-size:12px;">미정산 ${fmt(d.unsettledSlates)}개 × ${fmt(dash.unitPrice)}원</div>
        </div>
      </div>
      <div class="bar-track" aria-label="${esc(d.name)} 미정산 소모 막대 차트">
        <div class="bar-seg seg-route" style="width:${pRoute}%"></div>
        <div class="bar-seg seg-clue" style="width:${pClue}%"></div>
        <div class="bar-seg seg-gallery" style="width:${pGallery}%"></div>
        <div class="bar-seg seg-voice" style="width:${pVoice}%"></div>
      </div>
      <div class="legend">
        <span>입장 <strong>${b.route}</strong></span>
        <span>단서 <strong>${b.clue}</strong></span>
        <span>비공개컷 <strong>${b.gallery}</strong></span>
        <span>보이스 <strong>${b.voice}</strong></span>
      </div>
      <button class="btn primary full sm" data-settle="${esc(d.charId)}" ${d.unsettledSlates <= 0 ? 'disabled' : ''}>
        ${d.unsettledSlates > 0 ? `${esc(d.name)} 정산 완료 (${fmt(d.unsettledAmount)}원 기록)` : '정산할 미정산 슬레이트 없음'}
      </button>
    `;
    const btn = card.querySelector('[data-settle]');
    if (btn && d.unsettledSlates > 0) {
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          await settleDJ(d.charId);
        } catch (e) {
          console.error(e);
          btn.disabled = false;
          toast('정산 처리에 실패했어요.');
        }
      };
    }
    listEl.appendChild(card);
  });

  const histEl = $('settlementHistory');
  const hist = dash.settlements || [];
  if (!hist.length) {
    histEl.innerHTML = '<p class="muted">아직 정산 이력이 없어요.</p>';
  } else {
    histEl.innerHTML = `
      <table>
        <thead><tr><th>일시</th><th>DJ</th><th class="num">슬레이트</th><th class="num">정산 금액</th></tr></thead>
        <tbody>
          ${hist.map(s => `<tr><td>${esc(fmtTime(s.settledAt))}</td><td><strong>${esc(s.charName)}</strong></td><td class="num">${fmt(s.slates)}개</td><td class="num">${fmt(s.amount)}원</td></tr>`).join('')}
        </tbody>
      </table>
    `;
  }
}

/* ---------- 정산금 수동 조정 ---------- */
function adjustmentSum(list) {
  return (list || []).reduce((a, x) => a + (x.type === 'sub' ? -x.amount : x.amount), 0);
}
function adjTargetLabel(a) {
  if (!a.targetDjId) return '전체(공통)';
  const c = (dash.chars || []).find(x => x.id === a.targetDjId);
  return c ? c.name : (a.targetDjName || a.targetDjId);
}
function renderAdjTargetSelect() {
  const sel = $('adjTarget');
  if (!sel) return;
  const prev = sel.value;
  const chars = dash.chars || [];
  sel.innerHTML = [
    '<option value="all">전체(공통) · 누적 정산 완료 KPI에만 반영</option>',
    ...chars.map(c => `<option value="${esc(c.id)}">${esc(c.name)} · 누적 정산 완료 KPI + 명예의 전당 반영</option>`)
  ].join('');
  const valid = prev && (prev === 'all' || chars.some(c => c.id === prev));
  /* 기본값: 등록된 첫 번째 DJ (없으면 전체(공통)) */
  sel.value = valid ? prev : (chars.length ? chars[0].id : 'all');
}
function renderAdjustments() {
  renderAdjTargetSelect();
  const base = Number(dash.totals?.unsettledAmount || 0);
  const list = dash.adjustments || [];
  const manual = adjustmentSum(list);
  const finalAmt = base + manual;
  const unit = Number(dash.unitPrice || SETTLE_UNIT_PRICE);
  const elBase = $('adjBase'), elMan = $('adjManual'), elFin = $('adjFinal'), elCnt = $('adjCountNote');
  if (!elBase) return;
  elBase.textContent = `${fmt(base)}원`;
  elMan.textContent = `${manual > 0 ? '+' : ''}${fmt(manual)}원`;
  elMan.className = 'val' + (manual > 0 ? ' pos' : manual < 0 ? ' neg' : '');
  elCnt.textContent = `추가 ${list.filter(x => x.type === 'add').length}건 · 차감 ${list.filter(x => x.type === 'sub').length}건 · 총 ${list.length}건` +
    (manual !== 0 ? ` · 단가 환산 ${adjSlateEq(manual, unit)}` : '');
  elFin.textContent = `${finalAmt < 0 ? '-' : ''}${fmt(Math.abs(finalAmt))}원`;

  const logEl = $('adjLogList');
  if (!logEl) return;
  if (!list.length) {
    logEl.innerHTML = '<p class="muted" style="margin-top:8px;">아직 수동 조정 내역이 없어요.</p>';
    return;
  }
  logEl.innerHTML = `
    <table>
      <thead><tr><th>일시</th><th>대상</th><th>구분</th><th class="num">금액</th><th>사유</th><th></th></tr></thead>
      <tbody>
        ${list.map(a => `<tr>
          <td>${esc(fmtTime(a.createdAt))}</td>
          <td>${a.targetDjId
            ? `<span class="chip adj-target-dj" title="누적 정산 완료 KPI + 명예의 전당 반영">${esc(adjTargetLabel(a))}</span>`
            : '<span class="chip adj-target-all" title="누적 정산 완료 KPI에만 반영">전체(공통)</span>'}</td>
          <td><span class="chip ${a.type === 'add' ? 'adj-type-add' : 'adj-type-sub'}">${a.type === 'add' ? '추가' : '차감'}</span></td>
          <td class="num ${a.type === 'add' ? 'adj-amt-add' : 'adj-amt-sub'}">${a.type === 'add' ? '+' : '-'}${fmt(a.amount)}원</td>
          <td>${esc(a.reason || '-')}</td>
          <td class="num"><button class="btn danger sm" type="button" data-adj-del="${esc(a.id)}">삭제</button></td>
        </tr>`).join('')}
      </tbody>
    </table>`;
  logEl.querySelectorAll('[data-adj-del]').forEach(btn => {
    btn.onclick = () => deleteAdjustment(btn.dataset.adjDel);
  });
}

async function saveAdjustments(nextList, msg) {
  /* 기존 관리자 쓰기 허용 문서(miyeonsi_settings/global)만 merge로 갱신 → 규칙 변경 불필요 */
  await setDoc(doc(db, 'miyeonsi_settings', 'global'), {
    settlementAdjustments: nextList,
    updatedAt: Date.now()
  }, { merge: true });
  await refresh(false);
  if (msg) toast(msg);
}

async function addAdjustment(sign) {
  const raw = String($('adjAmount').value || '').replace(/[^0-9]/g, '');
  const amount = Number(raw);
  const reason = String($('adjReason').value || '').trim();
  if (!raw || !Number.isFinite(amount) || amount <= 0) { toast('1원 이상의 금액을 숫자로 입력해 주세요.'); return; }
  if (amount > 1000000000) { toast('1회 조정 금액은 10억원 이하로 입력해 주세요.'); return; }
  const targetVal = $('adjTarget')?.value || 'all';
  const targetChar = (dash.chars || []).find(c => c.id === targetVal) || null;
  const targetDjId = targetChar ? targetChar.id : null;
  const targetDjName = targetChar ? targetChar.name : null;
  const targetLabel = targetChar ? targetChar.name : '전체(공통)';
  const list = [...(dash.adjustments || [])];
  const base = Number(dash.totals?.unsettledAmount || 0);
  const after = base + adjustmentSum(list) + (sign === 'sub' ? -amount : amount);
  if (amount >= 1000000 && !confirm(`금액이 큽니다: ${sign === 'sub' ? '-' : '+'}${fmt(amount)}원\n대상: ${targetLabel}\n사유: ${reason || '(없음)'}\n최종 정산금: ${fmt(after)}원\n계속할까요?`)) return;
  if (after < 0 && !confirm(`최종 정산금이 음수가 돼요 (${fmt(after)}원).\n그래도 ${sign === 'sub' ? '차감' : '추가'}할까요?`)) return;
  list.unshift({
    id: 'adj_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    type: sign === 'sub' ? 'sub' : 'add',
    amount,
    reason: reason.slice(0, 80),
    createdAt: Date.now(),
    createdBy: currentUser?.email || ADMIN_EMAIL,
    targetDjId,
    targetDjName
  });
  try {
    await saveAdjustments(list, `${sign === 'sub' ? '차감' : '추가'} ${fmt(amount)}원을 반영했어요.`);
    $('adjAmount').value = '';
    $('adjReason').value = '';
  } catch (e) {
    console.error(e);
    toast('조정 저장에 실패했어요.');
  }
}

async function deleteAdjustment(id) {
  const list = (dash.adjustments || []).filter(a => a.id !== id);
  if (list.length === (dash.adjustments || []).length) return;
  if (!confirm('이 조정 항목을 삭제할까요? 최종 정산금 · 누적 정산 완료 · 명예의 전당이 즉시 다시 계산돼요.')) return;
  try {
    await saveAdjustments(list, '조정 항목을 삭제했어요.');
  } catch (e) {
    console.error(e);
    toast('삭제에 실패했어요.');
  }
}

function renderStats() {
  const s = dash.stats || {};
  const price = Number(dash.unitPrice || SETTLE_UNIT_PRICE);
  const kpi = (lbl, val, sub) => `<div class="kpi"><div class="lbl">${esc(lbl)}</div><div class="val">${val}</div><div class="sub">${esc(sub || '')}</div></div>`;
  const sk = $('statsKpi');
  if (sk) sk.innerHTML = [
    kpi('유저 수', fmt(s.userCount || 0) + '명', `스토리 시작 ${fmt(s.storyStarted || 0)}명`),
    kpi('승인 충전 매출', fmt(dash.approvedRevenue || 0) + '원', `승인 슬레이트 ${fmt(dash.approvedSlates || 0)}개`),
    kpi('슬레이트 사용(누적)', fmt(dash.spendByCat?.total || 0) + '개', `환산 ${fmt((dash.spendByCat?.total || 0) * price)}원`),
    kpi('유저 보유 슬레이트', fmt(s.totalSlatesHeld || 0) + '개', `인게임 코인 합계 ${fmt(s.totalCoins || 0)}개`),
    kpi('엔딩 해금 유저', fmt(s.endingUsers || 0) + '명', `엔딩 기록 ${fmt(Object.values(s.endings || {}).reduce((a, b) => a + b, 0))}건`),
    kpi('카드 해금', fmt(s.cards || 0) + '장', `노말 ${s.cardsByTier?.['노말'] || 0} · 에픽 ${s.cardsByTier?.['에픽'] || 0} · 레전더리 ${s.cardsByTier?.['레전더리'] || 0}`),
    kpi('보이스 · 히든 대사', `${fmt(s.voices || 0)} / ${fmt(s.hiddenLines || 0)}`, '보이스 해금 / 히든 대사 해금'),
    kpi('입점 신청', fmt((s.applications || []).length) + '건', `MBTI 선택 ${fmt(s.mbtiSet || 0)}명 · DLC 관심 ${fmt(s.wishes || 0)}`)
  ].join('');

  const up = $('statsUnitPrice'); if (up) up.textContent = fmt(price) + '원';
  const c = dash.spendByCat || {};
  const st = $('statsSpendTable');
  if (st) {
    const rows = [
      ['입장 (route)', c.route || 0], ['단서 · 해금 (clue · 히든 대사 / MBTI 변경)', c.clue || 0],
      ['카드 · 아이템 (gallery)', c.gallery || 0], ['보이스 (voice)', c.voice || 0]
    ];
    st.innerHTML = `<table><thead><tr><th>카테고리</th><th class="num">슬레이트</th><th class="num">환산 금액</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r[0])}</td><td class="num">${fmt(r[1])}개</td><td class="num">${fmt(r[1] * price)}원</td></tr>`).join('')}
      <tr><td><strong>합계</strong></td><td class="num"><strong>${fmt(c.total || 0)}개</strong></td><td class="num"><strong>${fmt((c.total || 0) * price)}원</strong></td></tr>
      </tbody></table>`;
  }

  const et = $('statsEndingTable');
  if (et) {
    const maxE = Math.max(1, ...ENDINGS.map(e => Number((s.endings || {})[e.id] || 0)));
    et.innerHTML = `<table><thead><tr><th>유형</th><th>엔딩</th><th class="num">달성</th><th style="width:34%;">분포</th></tr></thead><tbody>
      ${ENDINGS.map(e => {
        const n = Number((s.endings || {})[e.id] || 0);
        return `<tr><td><span class="chip ${e.type === '배드' ? 'rejected' : e.type === '히든' ? 'pending' : 'approved'}">${esc(e.type)}</span></td><td>${esc(e.icon)} ${esc(e.name)}</td><td class="num">${fmt(n)}</td><td><div class="bar-track" style="height:10px;margin:0;"><div class="bar-seg seg-gallery" style="width:${Math.round((n / maxE) * 100)}%"></div></div></td></tr>`;
      }).join('')}
      </tbody></table>`;
  }

  const mb = $('statsMbti');
  if (mb) {
    const dist = s.mbti || {};
    const total = Math.max(1, s.mbtiSet || 0);
    const keys = MBTI_LIST.filter(k => dist[k]);
    mb.innerHTML = keys.length ? `<div class="legend" style="margin-top:6px;"><span>극야(${HARU_MBTI}) 기준 — ENFJ·ENFP·ENTP·INFP·INFJ·INTP: 선호(쉬움) · ESTJ·ISTJ·ESFJ·ISFJ: 혐오(어려움)</span></div>` +
      keys.map(k => `<div style="margin-top:8px;"><div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;"><span>${esc(k)}</span><span>${fmt(dist[k])}명 (${Math.round((dist[k] / total) * 100)}%)</span></div><div class="bar-track" style="height:10px;margin:4px 0 0;"><div class="bar-seg seg-route" style="width:${Math.round((dist[k] / total) * 100)}%"></div></div></div>`).join('')
      : '<p class="muted" style="margin-top:8px;">아직 MBTI를 선택한 유저가 없어요.</p>';
    mb.innerHTML += `<p class="muted" style="margin-top:10px;">MBTI 미선택 ${fmt(Math.max(0, (s.userCount || 0) - (s.mbtiSet || 0)))}명 · 변경 규칙: 최대 ${MBTI_CHANGE_MAX}회 · 회당 슬레이트 ${MBTI_CHANGE_COST}개 (프로토타입 예시값)</p>`;
  }

  const un = $('statsUnlock');
  if (un) {
    un.innerHTML = `<table><thead><tr><th>항목</th><th class="num">해금 합계</th></tr></thead><tbody>
      <tr><td>노말 카드</td><td class="num">${fmt(s.cardsByTier?.['노말'] || 0)}장</td></tr>
      <tr><td>에픽 카드</td><td class="num">${fmt(s.cardsByTier?.['에픽'] || 0)}장</td></tr>
      <tr><td>레전더리 카드</td><td class="num">${fmt(s.cardsByTier?.['레전더리'] || 0)}장</td></tr>
      <tr><td>보이스 클립</td><td class="num">${fmt(s.voices || 0)}개</td></tr>
      <tr><td>히든 대사</td><td class="num">${fmt(s.hiddenLines || 0)}개</td></tr>
      <tr><td>보유 세이브 아이템 / 질문권</td><td class="num">${fmt(s.invSave || 0)} / ${fmt(s.invQuestion || 0)}</td></tr>
      <tr><td>저장된 세이브 슬롯</td><td class="num">${fmt(s.savesSlots || 0)}</td></tr>
      </tbody></table>`;
  }

  const ap = $('statsApplications');
  if (ap) {
    const list = s.applications || [];
    ap.innerHTML = list.length ? list.map(a => `<div class="list-item"><div><strong>${esc(a.name)}</strong> · ${esc(a.field || '분야 미입력')} · ${esc(a.contact)}<div class="muted" style="font-size:12px;">${esc(fmtTime(a.at))} · ${esc(a.intro || '')} · uid ${esc(String(a.uid || '').slice(0, 8))}…</div></div><span class="chip pending">접수 (프리뷰)</span></div>`).join('')
      : '<p class="muted" style="margin-top:8px;">아직 입점 신청이 없어요.</p>';
  }

  const ex = $('statsExampleValues');
  if (ex) {
    const rows = [
      ['슬레이트 패키지 가격', PACKS.map(p => `${p.count}개 ${fmt(p.price)}원`).join(' · ')],
      ['보이스 단가', '10초당 슬레이트 1개 (14초=1 · 20초=2 · 30초=3 자동 계산)'],
      ['세이브 아이템 / 질문권', `슬레이트 ${ITEM_PRICES.save}개 / ${ITEM_PRICES.question}개`],
      ['MBTI 변경', `최대 ${MBTI_CHANGE_MAX}회 · 회당 슬레이트 ${MBTI_CHANGE_COST}개`],
      ['출근 알바(인게임 코인)', `${COIN_JOB.seconds}초 동안 초당 ${COIN_JOB.perTick}코인 (강제 과금 없음)`],
      ['호감도 조건 아이템', `호감도 ${ITEM_AFF_MIN}% 이상 · 인게임 코인 ${ITEM_COIN_COST}개`],
      ['돈으로 굴복 엔딩', `인게임 코인 ${MONEY_ENDING_COINS}개`],
      ['랜덤 히든 대사 해금', `슬레이트 ${HIDDEN_LINE_COST}개 · 등장 확률 65%`],
      ['카드 직접 소장', `노말 ${CARD_UNLOCK_COST['노말']} · 에픽 ${CARD_UNLOCK_COST['에픽']} · 레전더리 ${CARD_UNLOCK_COST['레전더리']} 슬레이트`],
      ['굿즈샵 커트라인', GOODS_THRESHOLDS_NOTE],
      ['DLC · 시즌 예시 가격', DLC_ITEMS.map(d => `${d.name} ${d.price}개`).join(' · ')],
      ['정산 단가', `${fmt(price)}원 / 슬레이트 1개`],
      ['입점 가입비 · 정산 비율', '미확정 (예시: 가입비 0원 · 정산 70%)'],
      ['한정 카드 공지', LIMITED_NOTICE.title]
    ];
    ex.innerHTML = `<table><thead><tr><th>항목</th><th>프로토타입 예시값 (미확정)</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>`;
  }
}

function renderOrders() {
  const el = $('orderList');
  const orders = dash.orders || [];
  if (!orders.length) { el.innerHTML = '<p class="muted" style="margin-top:8px;">들어온 입금 확인 요청이 없어요.</p>'; return; }
  el.innerHTML = '';
  orders.forEach(o => {
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `
      <div>
        <strong>${esc(o.depositor)}</strong> · 슬레이트 ${o.count}개 (${fmt(o.price)}원)
        <div class="muted" style="font-size:12px;">${esc(fmtTime(o.createdAt))} · 유저 ${esc(String(o.uid || '').slice(0, 8))}…</div>
      </div>
      <div class="row">
        ${o.status === 'pending'
          ? `<button class="btn ok sm" data-ap="${esc(o.id)}">승인 (+${o.count})</button><button class="btn danger sm" data-rj="${esc(o.id)}">거절</button>`
          : `<span class="chip ${esc(o.status)}">${o.status === 'approved' ? '충전 완료' : '거절됨'}</span>`}
      </div>
    `;
    const ap = div.querySelector('[data-ap]');
    if (ap) ap.onclick = () => orderAct(o.id, 'approve');
    const rj = div.querySelector('[data-rj]');
    if (rj) rj.onclick = () => orderAct(o.id, 'reject');
    el.appendChild(div);
  });
}

/* ---------- 오류 제보 · 게시판 (miyeonsi_feedback 관리) ---------- */
const FB_ADMIN_TYPES = ['전체', '오타·대사 오류', '버그·작동 오류', '이미지·소리', '아이디어·건의', '자유 의견'];
const FB_ADMIN_STATUSES = ['전체', '접수', '확인 중', '수정 완료'];
const FB_ADMIN_STATUS_OPTS = ['접수', '확인 중', '수정 완료'];
const FB_TYPE_KEY = { '오타·대사 오류': 'typo', '버그·작동 오류': 'bug', '이미지·소리': 'media', '아이디어·건의': 'idea', '자유 의견': 'free' };
const FB_ST_KEY = { '접수': 1, '확인 중': 2, '수정 완료': 3 };
let fbAdminType = '전체';
let fbAdminStatus = '전체';

function fbTypeKey(t) { return FB_TYPE_KEY[t] || 'free'; }
function fbStKey(s) { return FB_ST_KEY[s] || 1; }

function renderFeedback() {
  const all = dash.feedback || [];
  const unhandled = all.filter(f => f.status !== '수정 완료');
  const done = all.filter(f => f.status === '수정 완료').length;
  const received = all.filter(f => f.status === '접수').length;
  const checking = all.filter(f => f.status === '확인 중').length;
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const today = all.filter(f => f.createdAt >= d0.getTime()).length;

  $('feedbackKpi').innerHTML = `
    <div class="kpi"><div class="lbl">전체 제보</div><div class="val">${fmt(all.length)}건</div><div class="sub">오늘 접수 ${fmt(today)}건</div></div>
    <div class="kpi"><div class="lbl">미처리 (접수 + 확인 중)</div><div class="val gold">${fmt(unhandled.length)}건</div><div class="sub">접수 ${fmt(received)} · 확인 중 ${fmt(checking)}</div></div>
    <div class="kpi"><div class="lbl">수정 완료</div><div class="val ok">${fmt(done)}건</div><div class="sub">답변 등록 ${fmt(all.filter(f => f.adminReply).length)}건</div></div>`;

  const tf = $('feedbackTypeFilter');
  tf.innerHTML = '';
  FB_ADMIN_TYPES.forEach(t => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fb-chip' + (fbAdminType === t ? ' active' : '');
    b.textContent = t;
    b.onclick = () => { fbAdminType = t; renderFeedback(); };
    tf.appendChild(b);
  });
  const sf = $('feedbackStatusFilter');
  sf.innerHTML = '';
  FB_ADMIN_STATUSES.forEach(s => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fb-chip' + (fbAdminStatus === s ? ' active' : '');
    b.textContent = s;
    b.onclick = () => { fbAdminStatus = s; renderFeedback(); };
    sf.appendChild(b);
  });

  const list = all.filter(f => (fbAdminType === '전체' || f.type === fbAdminType) && (fbAdminStatus === '전체' || f.status === fbAdminStatus));
  $('feedbackFilterCount').textContent = `표시 ${fmt(list.length)}건 / 전체 ${fmt(all.length)}건`;

  const el = $('feedbackList');
  if (!all.length) { el.innerHTML = '<p class="fb-empty">아직 접수된 제보가 없어요. 유저 사이트 「제보 · 게시판」에서 글이 올라오면 여기에 나타나요.</p>'; return; }
  if (!list.length) { el.innerHTML = '<p class="fb-empty">이 필터에 해당하는 제보가 없어요.</p>'; return; }
  el.innerHTML = '';
  list.forEach(it => el.appendChild(buildFeedbackAdminItem(it)));
}

function buildFeedbackAdminItem(it) {
  const div = document.createElement('div');
  div.className = 'fb-item' + (it.status !== '수정 완료' ? ' unhandled' : '');
  div.dataset.fbId = it.id;
  div.innerHTML = `
    <div class="fb-item-head">
      <span class="fb-type-chip fb-t-${fbTypeKey(it.type)}">${esc(it.type)}</span>
      <span class="fb-st fb-st-${fbStKey(it.status)}">${esc(it.status)}</span>
      ${it.adminReply ? '<span class="fb-gold-note">💬 답변 등록됨</span>' : ''}
    </div>
    <div class="fb-item-title">${esc(it.title)}</div>
    <div class="fb-item-meta">
      <span>✍ ${esc(it.author)}</span>
      ${it.sceneRef ? `<span>🎬 ${esc(it.sceneRef)}</span>` : ''}
      <span>🕘 ${esc(fmtTime(it.createdAt))}</span>
      <span>· uid ${esc(it.uid ? it.uid.slice(0, 8) + '…' : '-')}</span>
      ${it.userAgent ? `<span>· ${esc(it.userAgent)}</span>` : ''}
    </div>
    <div class="fb-item-body">${esc(it.body)}</div>
    <div class="fb-item-actions">
      <label class="fb-fl" for="fbSt-${esc(it.id)}">상태 변경</label>
      <select class="fb-select" id="fbSt-${esc(it.id)}" data-fb-status-sel>
        ${FB_ADMIN_STATUS_OPTS.map(s => `<option value="${esc(s)}" ${s === it.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}
      </select>
      <button class="btn sm danger" data-fb-del>삭제</button>
    </div>
    <div class="fb-reply-area">
      <div class="field" style="margin:0;">
        <label for="fbRe-${esc(it.id)}">관리자 답변 (유저 게시글 상세에 실시간 표시)</label>
        <textarea id="fbRe-${esc(it.id)}" maxlength="2000" placeholder="예: 제보 감사합니다! 다음 업데이트에서 수정했어요."></textarea>
      </div>
      <div class="row" style="margin-top:8px;">
        <button class="btn sm primary" data-fb-reply-save>답변 저장</button>
        <span class="muted" data-fb-saved style="font-size:11.5px;"></span>
      </div>
    </div>`;

  const sel = div.querySelector('[data-fb-status-sel]');
  sel.onchange = async () => {
    const next = sel.value;
    sel.disabled = true;
    try {
      await updateDoc(doc(db, 'miyeonsi_feedback', it.id), { status: next, updatedAt: Date.now() });
      await refresh(false);
      toast(`상태를 「${next}」로 바꿨어요.`);
    } catch (e) {
      console.error(e);
      toast('상태 변경에 실패했어요.');
      sel.disabled = false;
      await refresh(false);
    }
  };

  const ta = div.querySelector('textarea');
  ta.value = it.adminReply || '';
  const note = div.querySelector('[data-fb-saved]');
  if (note) note.textContent = it.adminReply ? `마지막 변경 ${fmtTime(it.updatedAt)}` : '아직 답변 없음';

  div.querySelector('[data-fb-reply-save]').onclick = async () => {
    const text = ta.value.trim();
    if (!text && !confirm('답변을 비워 둘까요? 유저 게시글에서 답변이 사라져요.')) return;
    if (text.length > 2000) { toast('답변은 2,000자까지 쓸 수 있어요.'); return; }
    const btn = div.querySelector('[data-fb-reply-save]');
    btn.disabled = true;
    try {
      await updateDoc(doc(db, 'miyeonsi_feedback', it.id), { adminReply: text, updatedAt: Date.now() });
      await refresh(false);
      toast(text ? '답변을 저장했어요 — 유저 게시글에 바로 보여요.' : '답변을 비웠어요.');
    } catch (e) {
      console.error(e);
      btn.disabled = false;
      toast('답변 저장에 실패했어요.');
    }
  };

  div.querySelector('[data-fb-del]').onclick = async () => {
    if (!confirm(`이 제보를 삭제할까요?\n\n「${it.title}」\n삭제 후에는 되돌릴 수 없어요.`)) return;
    try {
      await deleteDoc(doc(db, 'miyeonsi_feedback', it.id));
      await refresh(false);
      toast('제보를 삭제했어요.');
    } catch (e) {
      console.error(e);
      toast('삭제에 실패했어요.');
    }
  };

  return div;
}

function renderUserSelect() {
  const sel = $('testUserSelect');
  if (!sel) return;
  const prev = sel.value;
  const users = dash.users || [];
  if (!users.length) { sel.innerHTML = '<option value="">(유저 없음)</option>'; return; }
  sel.innerHTML = users.map(u => `<option value="${esc(u.uid)}">${esc(u.uid.slice(0, 10))}… · 슬레이트 ${fmt(u.slates)}개 · ${esc(fmtTime(u.createdAt))}</option>`).join('');
  if (prev && users.some(u => u.uid === prev)) sel.value = prev;
}

function renderChars() {
  $('seedCard').style.display = (dash.chars || []).length ? 'none' : 'block';
  const el = $('charList'); el.innerHTML = '';
  (dash.chars || []).forEach((c, i) => {
    const card = document.createElement('div');
    card.className = 'char-form-card';
    card.innerHTML = `
      <div class="row" style="justify-content:space-between;margin-bottom:8px;">
        <strong>#${i + 1} ${esc(c.name)}</strong>
        ${(dash.chars.length > 1) ? `<button class="btn danger sm" data-del="${esc(c.id)}">삭제</button>` : ''}
      </div>
      <div class="field"><label>활동명</label><input type="text" data-k="name" value="${esc(c.name)}"></div>
      <div class="field"><label>역할 · 소개 한 줄</label><input type="text" data-k="role" value="${esc(c.role || '')}"></div>
      <div class="field"><label>대표 멘트</label><input type="text" data-k="quote" value="${esc(c.quote || '')}"></div>
      <div class="field"><label>상세 설명</label><textarea data-k="description">${esc(c.description || '')}</textarea></div>
      <div class="field"><label>입장 슬레이트 개수</label><input type="number" min="0" data-k="entryCost" value="${c.entryCost ?? 1}"></div>
      <div class="field"><label>히든 루트 단서 문구</label><textarea data-k="clueText">${esc(c.clueText || '')}</textarea></div>
      <button class="btn primary sm full" data-save="${esc(c.id)}">저장 (게임에 바로 반영)</button>
    `;
    card.querySelector('[data-save]').onclick = async () => {
      const updated = {
        ...c,
        name: card.querySelector('[data-k="name"]').value.trim() || c.name,
        role: card.querySelector('[data-k="role"]').value.trim(),
        quote: card.querySelector('[data-k="quote"]').value.trim(),
        description: card.querySelector('[data-k="description"]').value.trim(),
        entryCost: Math.max(0, Number(card.querySelector('[data-k="entryCost"]').value) || 0),
        clueText: card.querySelector('[data-k="clueText"]').value.trim()
      };
      try {
        await setDoc(doc(db, 'miyeonsi_chars', updated.id), { ...updated, updatedAt: Date.now() });
        await refresh(false);
        toast(`${updated.name} 저장 완료!`);
      } catch (e) { console.error(e); toast('저장에 실패했어요.'); }
    };
    const del = card.querySelector('[data-del]');
    if (del) del.onclick = async () => {
      try {
        await deleteDoc(doc(db, 'miyeonsi_chars', c.id));
        await refresh(false);
        toast('삭제했어요.');
      } catch (e) { console.error(e); toast('삭제에 실패했어요.'); }
    };
    el.appendChild(card);
  });
}

/* ---------- 동작 ---------- */
async function orderAct(id, action) {
  try {
    if (action === 'approve') {
      await runTransaction(db, async (tx) => {
        const oref = doc(db, 'miyeonsi_orders', id);
        const osnap = await tx.get(oref);
        if (!osnap.exists()) throw new Error('order_not_found');
        const o = osnap.data();
        if (o.status !== 'pending') throw new Error('already_handled');
        const uref = doc(db, 'miyeonsi_users', o.uid);
        const usnap = await tx.get(uref);
        if (!usnap.exists()) throw new Error('user_not_found');
        const ud = usnap.data();
        tx.update(oref, { status: 'approved', decidedAt: Date.now(), decidedBy: currentUser?.email || ADMIN_EMAIL });
        tx.update(uref, { slates: Number(ud.slates || 0) + Number(o.count || 0), updatedAt: Date.now() });
      });
      toast('승인 완료! 슬레이트가 지급됐어요.');
    } else {
      await updateDoc(doc(db, 'miyeonsi_orders', id), { status: 'rejected', decidedAt: Date.now(), decidedBy: currentUser?.email || ADMIN_EMAIL });
      toast('거절 처리했어요.');
    }
    await refresh(false);
  } catch (e) {
    console.error(e);
    toast('처리 실패: ' + (e.message || ''));
    await refresh(false);
  }
}

async function settleDJ(charId) {
  const logs = (dash.logs || []).filter(l => l.charId === charId && !l.settled);
  if (!logs.length) { toast('정산할 미정산 슬레이트가 없어요.'); return; }
  const slates = logs.reduce((a, l) => a + Number(l.slates || 0), 0);
  const amount = slates * Number(dash.unitPrice || SETTLE_UNIT_PRICE);
  const charName = logs[0].charName || charId;
  const sref = doc(collection(db, 'miyeonsi_settlements'));
  const batch = writeBatch(db);
  batch.set(sref, {
    charId, charName, slates, amount,
    settledLogIds: logs.map(l => l.id),
    settledAt: Date.now(),
    settledBy: currentUser?.email || ADMIN_EMAIL
  });
  logs.forEach(l => batch.update(doc(db, 'miyeonsi_spend_logs', l.id), { settled: true, settlementId: sref.id }));
  await batch.commit();
  await refresh(false);
  toast(`${charName} 정산 완료! (${fmt(amount)}원)`);
}

$('addCharBtn').onclick = async () => {
  const num = (dash.chars?.length || 0) + 1;
  const nc = {
    id: 'dj_' + Date.now(),
    name: `새 DJ ${num}`,
    role: '가상 크리에이터 · 신입 DJ',
    tag: '신규 멤버',
    entryCost: 1,
    clueCost: 1,
    description: '관리자 페이지에서 소개와 멘트를 채워 주세요.',
    quote: '오늘 방송에서도 네 사연 기다리고 있을게.',
    avatar: 'assets/dj-haru-normal.png',
    normalBg: 'assets/bg-campus.png',
    rooftopBg: 'assets/bg-rooftop.png',
    clueText: '단서: 숨겨진 히든 루트 메모를 발견했다!',
    gallery: [{ id: 'g_' + Date.now(), title: '비공개 컷', src: 'assets/dj-haru-secret.png', cost: 2, desc: '편집 가능' }],
    voices: [{ id: 'v_' + Date.now(), title: '인사 음성 샘플', seconds: 19, src: 'assets/voice-short.mp3', note: '19초 · 슬레이트 1개' }],
    scenes: [
      { bg: 'normal', place: '고등학교 교실', speaker: `새 DJ ${num}`, text: '반가워! 방과 후에 방송실로 놀러 올래?' },
      { bg: 'rooftop', place: '옥상', speaker: `새 DJ ${num}`, text: '여기서 같이 듣는 노을빛 음악이 제일 좋아.', isEnd: true }
    ],
    sortOrder: num,
    updatedAt: Date.now()
  };
  try {
    await setDoc(doc(db, 'miyeonsi_chars', nc.id), nc);
    await refresh(false);
    toast('새 DJ를 추가했어요!');
  } catch (e) { console.error(e); toast('추가에 실패했어요.'); }
};

$('seedBtn').onclick = async () => {
  try {
    const now = Date.now();
    await setDoc(doc(db, 'miyeonsi_settings', 'global'), { ...DEFAULT_SETTINGS, updatedAt: now }, { merge: true });
    for (let i = 0; i < DEFAULT_CHARS.length; i++) {
      const c = { ...DEFAULT_CHARS[i], sortOrder: DEFAULT_CHARS[i].sortOrder ?? (i + 1), updatedAt: now };
      await setDoc(doc(db, 'miyeonsi_chars', c.id), c);
    }
    await refresh(false);
    toast('샘플 DJ와 기본 설정을 불러왔어요!');
  } catch (e) { console.error(e); toast('초기 데이터 반영에 실패했어요.'); }
};

$('saveSettingsBtn').onclick = async () => {
  try {
    await setDoc(doc(db, 'miyeonsi_settings', 'global'), {
      ...(dash.settings || {}),
      title: safeTitle($('settingTitle').value),
      bank: $('settingBank').value,
      settleUnitPrice: Number(dash.unitPrice || SETTLE_UNIT_PRICE),
      updatedAt: Date.now()
    }, { merge: true });
    await refresh(false);
    toast('설정을 저장했어요!');
  } catch (e) { console.error(e); toast('설정 저장에 실패했어요.'); }
};

$('testAddSlateBtn').onclick = async () => {
  const uid = $('testUserSelect').value;
  if (!uid) { toast('대상 유저가 없어요.'); return; }
  try {
    await runTransaction(db, async (tx) => {
      const uref = doc(db, 'miyeonsi_users', uid);
      const usnap = await tx.get(uref);
      if (!usnap.exists()) throw new Error('user_not_found');
      tx.update(uref, { slates: Number(usnap.data().slates || 0) + 5, updatedAt: Date.now() });
    });
    await refresh(false);
    toast('유저 슬레이트 +5개 지급!');
  } catch (e) { console.error(e); toast('지급에 실패했어요.'); }
};

$('testResetUnlocksBtn').onclick = async () => {
  const uid = $('testUserSelect').value;
  if (!uid) { toast('대상 유저가 없어요.'); return; }
  try {
    await updateDoc(doc(db, 'miyeonsi_users', uid), { unlocks: emptyUnlocks(), progress: {}, updatedAt: Date.now() });
    await refresh(false);
    toast('잠금과 진행도를 초기화했어요.');
  } catch (e) { console.error(e); toast('초기화에 실패했어요.'); }
};

$('adjAddBtn').onclick = () => addAdjustment('add');
$('adjSubBtn').onclick = () => addAdjustment('sub');
$('adjAmount').addEventListener('input', () => { $('adjAmount').value = $('adjAmount').value.replace(/[^0-9]/g, '').slice(0, 10); });
$('refreshBtn').onclick = () => refresh(true);
$('statsRefreshBtn').onclick = () => refresh(true);
$('feedbackRefreshBtn').onclick = () => refresh(true);
$('logoutBtn').onclick = () => signOut(auth);
document.querySelectorAll('.tab').forEach(t => t.onclick = () => { activeTab = t.dataset.tab; renderAll(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && currentUser) refresh(false); });

/* ---------- 로그인 게이트 (atelier.select.kr@gmail.com 전용) ---------- */
function showGate(msg) {
  $('loginGate').classList.remove('hidden');
  $('adminApp').classList.add('hidden');
  if (msg) $('loginMsg').textContent = msg;
}

function showApp(user) {
  $('loginGate').classList.add('hidden');
  $('adminApp').classList.remove('hidden');
  $('whoami').textContent = userDisplayEmail(user) || user.uid;
}

$('googleLoginBtn').onclick = async () => {
  $('loginMsg').textContent = '';
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    console.warn(e);
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/cancelled-popup-request' || e.code === 'auth/popup-closed-by-user') {
      $('loginMsg').textContent = '팝업이 닫혔어요. 다시 시도해 주세요.';
    } else if (e.code === 'auth/operation-not-supported-in-this-environment' || e.code === 'auth/unauthorized-domain') {
      if (e.code === 'auth/unauthorized-domain') {
        $('loginMsg').textContent = '이 도메인이 Firebase 승인된 도메인에 없어요. (관리자 설정 필요)';
      } else {
        try { await signInWithRedirect(auth, provider); } catch (e2) { $('loginMsg').textContent = 'Google 로그인에 실패했어요.'; }
      }
    } else {
      $('loginMsg').textContent = 'Google 로그인에 실패했어요: ' + (e.code || e.message || '');
    }
  }
};

$('emailLoginBtn').onclick = async () => {
  const em = $('loginEmail').value.trim();
  const pw = $('loginPw').value;
  $('loginMsg').textContent = '';
  if (!em || !pw) { $('loginMsg').textContent = '이메일과 비밀번호를 입력해 주세요.'; return; }
  try {
    await signInWithEmailAndPassword(auth, em, pw);
    $('loginPw').value = '';
  } catch (e) {
    console.warn(e);
    const code = e.code || '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      $('loginMsg').textContent = '이메일 또는 비밀번호가 올바르지 않아요.';
    } else if (code === 'auth/too-many-requests') {
      $('loginMsg').textContent = '시도가 너무 많아요. 잠시 후 다시 시도해 주세요.';
    } else if (code === 'auth/invalid-email') {
      $('loginMsg').textContent = '이메일 형식을 확인해 주세요.';
    } else {
      $('loginMsg').textContent = '로그인에 실패했어요: ' + code;
    }
  }
};
$('loginPw').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('emailLoginBtn').click(); });
$('loginEmail').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('loginPw').focus(); });

/* ---------- 부팅 ---------- */
showGate();
getRedirectResult(auth).catch(() => {});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    currentUser = null;
    showGate();
    return;
  }
  if (!isAdminUser(user)) {
    currentUser = null;
    showGate(`현재 로그인: ${userDisplayEmail(user) || user.uid} — 관리자 계정(${ADMIN_EMAIL})이 아니에요.`);
    const other = $('loginOther');
    other.style.display = 'block';
    other.innerHTML = '';
    const btn = document.createElement('button');
    btn.className = 'btn sm';
    btn.textContent = '로그아웃하고 다른 계정으로 로그인';
    btn.onclick = () => signOut(auth);
    other.appendChild(btn);
    return;
  }
  $('loginOther').style.display = 'none';
  currentUser = user;
  showApp(user);
  await refresh(false);
});
