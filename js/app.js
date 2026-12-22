/* ============================================================
   EDIT 관리자 · 정산 센터 — 팔레트 : 미연시 (독립 관리자 사이트)
   Firebase Auth(atelier.select.kr@gmail.com 전용) + Firestore 실시간 DB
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
import { DEFAULT_SETTINGS, DEFAULT_CHARS, SETTLE_UNIT_PRICE, emptyUnlocks } from "./defaults.js";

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
  totals: { unsettledSlates: 0, unsettledAmount: 0, settledSlates: 0, settledAmount: 0, pendingOrders: 0 }
};
let activeTab = 'settlement';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const fmt = n => Number(n || 0).toLocaleString('ko-KR');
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
  const [setSnap, charsSnap, logsSnap, settleSnap, ordersSnap, usersSnap] = await Promise.all([
    getDoc(doc(db, 'miyeonsi_settings', 'global')),
    getDocs(collection(db, 'miyeonsi_chars')),
    getDocs(collection(db, 'miyeonsi_spend_logs')),
    getDocs(collection(db, 'miyeonsi_settlements')),
    getDocs(collection(db, 'miyeonsi_orders')),
    getDocs(collection(db, 'miyeonsi_users'))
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

  const djStats = [];
  const seen = new Set();
  for (const c of chars) {
    const cid = c.id; seen.add(cid);
    const u = unsettledMap[cid] || { total: 0, route: 0, clue: 0, gallery: 0, voice: 0 };
    const s = settledMap[cid] || { slates: 0, amount: 0 };
    djStats.push({
      charId: cid, name: c.name, role: c.role || '',
      unsettledSlates: u.total, unsettledAmount: u.total * unitPrice,
      breakdown: { route: u.route, clue: u.clue, gallery: u.gallery, voice: u.voice },
      settledSlates: s.slates, settledAmount: s.amount,
      grandSlates: u.total + s.slates
    });
  }
  for (const cid of Object.keys(unsettledMap)) {
    if (seen.has(cid)) continue;
    seen.add(cid);
    const u = unsettledMap[cid];
    const s = settledMap[cid] || { slates: 0, amount: 0 };
    djStats.push({
      charId: cid, name: u.char_name || cid, role: '(삭제된 DJ)',
      unsettledSlates: u.total, unsettledAmount: u.total * unitPrice,
      breakdown: { route: u.route, clue: u.clue, gallery: u.gallery, voice: u.voice },
      settledSlates: s.slates, settledAmount: s.amount,
      grandSlates: u.total + s.slates
    });
  }

  const hallOfFame = Object.keys(settledMap)
    .map(cid => ({ charId: cid, name: settledMap[cid].char_name, slates: settledMap[cid].slates, amount: settledMap[cid].amount }))
    .filter(h => h.slates > 0)
    .sort((a, b) => (b.amount - a.amount) || (b.slates - a.slates) || String(a.name).localeCompare(String(b.name)))
    .slice(0, 3);

  const totalUnsettled = djStats.reduce((a, d) => a + d.unsettledSlates, 0);
  const totalSettled = djStats.reduce((a, d) => a + d.settledSlates, 0);
  const totalSettledAmount = djStats.reduce((a, d) => a + d.settledAmount, 0);

  dash = {
    unitPrice,
    userSlates: users.reduce((a, u) => a + Number(u.slates || 0), 0),
    settings,
    chars,
    orders,
    users,
    logs,
    djStats,
    hallOfFame,
    settlements,
    totals: {
      unsettledSlates: totalUnsettled,
      unsettledAmount: totalUnsettled * unitPrice,
      settledSlates: totalSettled,
      settledAmount: totalSettledAmount,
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

  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === activeTab));
  $('secSettlement').classList.toggle('active', activeTab === 'settlement');
  $('secOrders').classList.toggle('active', activeTab === 'orders');
  $('secChars').classList.toggle('active', activeTab === 'chars');
  $('secSettings').classList.toggle('active', activeTab === 'settings');

  if (activeTab === 'settlement') renderSettlement();
  if (activeTab === 'orders') renderOrders();
  if (activeTab === 'chars') renderChars();
  if (activeTab === 'settings') {
    $('settingTitle').value = dash.settings?.title || '';
    $('settingBank').value = dash.settings?.bank || '';
    renderUserSelect();
  }
}

function renderSettlement() {
  const t = dash.totals || {};
  $('kpiUnsettledSlates').textContent = `${fmt(t.unsettledSlates)}개`;
  $('kpiUnsettledAmount').textContent = `${fmt(t.unsettledAmount)}원`;
  $('kpiSettledSlates').textContent = `${fmt(t.settledSlates)}개`;
  $('kpiSettledAmount').textContent = `${fmt(t.settledAmount)}원`;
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
      return `<div class="hof-item rank-${i + 1}"><div class="medal">${medals[i]}</div><div><div class="hof-name">${esc(h.name)}</div><div class="hof-stat">${fmt(h.slates)}개 · ${fmt(h.amount)}원</div></div></div>`;
    }).join('');
  }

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
          <div class="dj-role">${esc(d.role || '')} · 누적 정산 완료 ${fmt(d.settledSlates)}개 (${fmt(d.settledAmount)}원)</div>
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
    card.className = 'char-edit-card';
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
    role: 'EDIT 크루 · 신입 DJ',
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
      title: $('settingTitle').value,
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

$('refreshBtn').onclick = () => refresh(true);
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
