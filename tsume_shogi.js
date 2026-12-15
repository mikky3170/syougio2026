// [稼働Ver 作業版 Rev.19] 詰み判定ルールエンジン最優先化・余詰（別解）完全認定制覇・誤失敗判定根絶版
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   詰将棋 虎の巻 ＆ 盤面作製エディタ統括スクリプト (tsume_shogi.js)
   【奥義修練道場 ＆ 初心者理解深化 ＆ シンプル設計 ＆ 短手数確定探索 ＆ Gemini調律連携】
   ========================================================= */

/* =========================================================
   【詰将棋 ＆ エディタ専用ステート管理】
   ========================================================= */
let isTsumeShogiActive = false;
let isTsumeEditorActive = false;
let currentTsumeCategory = 1;
let currentTsumeSourceFilter = 'all';
let currentTsumeProblem = null;
let currentTsumeProblemIndex = 0;
let tsumeBoard = [];
let tsumeHands = { PLAYER: {}, AI: {} };
let tsumeMoveHistory = [];
let tsumeRemainingSteps = 1;
let currentTsumeSolutionNode = null;
let tsumeSelectedPos = null;
let tsumeValidMoves = [];
let tsumeClearedIds = new Set();
let tsumeCustomProblems = [];
let isTsumeSpeaking = false;
let pendingTsumeMove = null;
let isTsumeProcessing = false; // 玉方応手・アニメーション中の排他ロック
let isTsumeFailedState = false; // 不詰み・失敗確定後の盤面操作ロック

let editorBoard = [];
let editorHands = { PLAYER: {}, AI: {} };
let editorSteps = 1;
let editorSelectedPalette = null;
let editorGeneratedSolution = null;
let editingProblemId = null;

/* =========================================================
   【詰将棋公式ルール：玉方（相手）持駒全充当計算】
   ========================================================= */
/**
 * 詰将棋の公式ルール：玉方（相手）の持ち駒は「全40枚から盤上の全駒と攻め方の持駒を引いた残り全部」
 */
function calculateTsumeEnemyRemainingHands(bd, playerHd = {}) {
  const TOTAL_PIECES = { FU: 18, KY: 4, KE: 4, GI: 4, KI: 4, KA: 2, HI: 2, OU: 2 };
  const enemyHands = { FU: 0, KY: 0, KE: 0, GI: 0, KI: 0, KA: 0, HI: 0 };
  const usedCount = { FU: 0, KY: 0, KE: 0, GI: 0, KI: 0, KA: 0, HI: 0, OU: 0 };

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const p = bd[r][c];
      if (!p) continue;
      const raw = UNPROMOTE_MAP[p.code] || p.code;
      usedCount[raw] = (usedCount[raw] || 0) + 1;
    }
  }

  for (const code in playerHd) {
    usedCount[code] = (usedCount[code] || 0) + (playerHd[code] || 0);
  }

  for (const code of ['FU', 'KY', 'KE', 'GI', 'KI', 'KA', 'HI']) {
    enemyHands[code] = Math.max(0, (TOTAL_PIECES[code] || 0) - (usedCount[code] || 0));
  }

  return enemyHands;
}

/* =========================================================
   【平定進捗管理 ＆ 自作問題永続化】
   ========================================================= */
function loadTsumeClearedProgress() {
  try {
    const raw = localStorage.getItem('shogi_tsumeshogi_cleared');
    const arr = raw ? JSON.parse(raw) : [];
    tsumeClearedIds = new Set(arr);
  } catch (e) {
    tsumeClearedIds = new Set();
  }
}

function saveTsumeClearedProgress(id) {
  tsumeClearedIds.add(id);
  try {
    localStorage.setItem('shogi_tsumeshogi_cleared', JSON.stringify(Array.from(tsumeClearedIds)));
  } catch (e) {}
  updateTsumeProgressUI();
}

function resetTsumeClearedProgress() {
  playUiClickSound();
  const targetLabel = (currentTsumeSourceFilter === 'all') ? 'すべての詰将棋問題' : `出典【${currentTsumeSourceFilter}】の問題`;
  const isOk = confirm(`${targetLabel}の平定記録（極マーク）を初期化し、最初からもう一度解き直しますか？\n（※問題データそのものは消えません）`);
  if (!isOk) return;

  if (currentTsumeSourceFilter === 'all') {
    tsumeClearedIds.clear();
  } else {
    const allProbs = getAllTsumeProblemsList();
    allProbs.filter(p => (p.source || '編纂問題') === currentTsumeSourceFilter).forEach(p => {
      tsumeClearedIds.delete(p.id);
    });
  }

  try {
    localStorage.setItem('shogi_tsumeshogi_cleared', JSON.stringify(Array.from(tsumeClearedIds)));
  } catch (e) {}

  triggerCutin('平定記録を初期化いたし候！ 再出陣あれ！', true);
  updateTsumeProgressUI();
  renderTsumeProblemList();
}

function resetSingleTsumeCleared(id, event) {
  if (event) event.stopPropagation();
  playUiClickSound();
  tsumeClearedIds.delete(id);
  try {
    localStorage.setItem('shogi_tsumeshogi_cleared', JSON.stringify(Array.from(tsumeClearedIds)));
  } catch (e) {}
  triggerCutin('この問を未平定に戻し候', false);
  updateTsumeProgressUI();
  renderTsumeProblemList();
}

function deleteCustomTsumeProblem(id, event) {
  if (event) event.stopPropagation();
  playUiClickSound();
  const isOk = confirm('この編纂・登録問題を道場から抹消いたしますか？');
  if (!isOk) return;

  tsumeCustomProblems = tsumeCustomProblems.filter(p => p.id !== id);
  tsumeClearedIds.delete(id);

  try {
    localStorage.setItem('shogi_tsumeshogi_custom_problems', JSON.stringify(tsumeCustomProblems));
    localStorage.setItem('shogi_tsumeshogi_cleared', JSON.stringify(Array.from(tsumeClearedIds)));
  } catch (e) {}

  triggerCutin('登録問題を抹消仕候', false);
  populateTsumeSourceSelect();
  updateTsumeProgressUI();
  renderTsumeProblemList();
}

function editCustomTsumeProblem(id, event) {
  if (event) event.stopPropagation();
  playUiClickSound();
  const allProbs = getAllTsumeProblemsList();
  const prob = allProbs.find(p => p.id === id);
  if (!prob) return;

  openTsumeEditor(prob.steps || 1);
  editingProblemId = id;

  editorSteps = prob.steps || 1;
  setEditorSteps(editorSteps);

  editorBoard = cloneBoardState(prob.board);
  editorHands = {
    PLAYER: JSON.parse(JSON.stringify(prob.hands?.PLAYER || {})),
    AI: calculateTsumeEnemyRemainingHands(editorBoard, prob.hands?.PLAYER || {})
  };
  editorGeneratedSolution = prob.solution || null;

  const titleInput = document.getElementById('editor-title-input');
  if (titleInput) titleInput.value = prob.title || '';

  const srcInput = document.getElementById('editor-source-input');
  if (srcInput) srcInput.value = prob.source || '編纂問題集';

  const numInput = document.getElementById('editor-num-input');
  if (numInput) numInput.value = prob.orderNum || 1;

  const hintInput = document.getElementById('editor-hint-input');
  if (hintInput) hintInput.value = prob.hint || '';

  const explTa = document.getElementById('editor-expl-textarea');
  if (explTa) explTa.value = prob.explanation || '';

  const prevBox = document.getElementById('editor-solution-preview');
  if (prevBox && prob.solution) {
    prevBox.style.display = 'block';
    prevBox.style.borderColor = '#ffd700';
    prevBox.innerHTML = `✔ <b>既存手順を展開中</b>（${prob.steps}手詰）。配置や持ち駒を修正した場合は再度［AI自動解析］を押してください。`;
  }

  const submitBtn = document.getElementById('btn-editor-submit-act');
  if (submitBtn) {
    submitBtn.innerHTML = '💾 修正を上書き保管';
  }

  renderEditorPalette();
  renderEditorHands();
  renderEditorSourceTags();
  renderEditorBoard();

  triggerCutin(`【${prob.title}】の再編纂に入り候`, false);
}

function loadTsumeCustomProblems() {
  try {
    const raw = localStorage.getItem('shogi_tsumeshogi_custom_problems');
    tsumeCustomProblems = raw ? JSON.parse(raw) : [];
  } catch (e) {
    tsumeCustomProblems = [];
  }
}

function saveTsumeCustomProblemToStorage(problemObj) {
  if (editingProblemId) {
    const idx = tsumeCustomProblems.findIndex(p => p.id === editingProblemId);
    if (idx !== -1) {
      tsumeCustomProblems[idx] = problemObj;
    } else {
      tsumeCustomProblems.push(problemObj);
    }
  } else {
    tsumeCustomProblems.push(problemObj);
  }
  try {
    localStorage.setItem('shogi_tsumeshogi_custom_problems', JSON.stringify(tsumeCustomProblems));
  } catch (e) {}
}

function getAllTsumeProblemsList() {
  const base = (typeof TSUMESHOGI_PROBLEMS !== 'undefined') ? TSUMESHOGI_PROBLEMS : [];
  const normalizedBase = base.map((p, idx) => ({
    ...p,
    source: p.source || '手筋問題集',
    orderNum: p.orderNum || (idx + 1),
    isCustom: false
  }));
  return [...normalizedBase, ...tsumeCustomProblems];
}

/* =========================================================
   【詰将棋道場モーダル制御 ＆ 一覧表示】
   ========================================================= */
function openTsumeShogiModal() {
  playUiClickSound();
  loadTsumeClearedProgress();
  loadTsumeCustomProblems();

  const guideModal = document.getElementById('guide-modal');
  if (guideModal) guideModal.style.display = 'none';

  const tsumeModal = document.getElementById('tsume-modal');
  if (tsumeModal) tsumeModal.style.display = 'flex';

  populateTsumeSourceSelect();
  backToTsumeList();
}

function closeTsumeShogiModal() {
  playUiClickSound();
  stopTsumeSpeech();
  isTsumeShogiActive = false;
  isTsumeEditorActive = false;
  isTsumeProcessing = false;
  isTsumeFailedState = false;
  currentTsumeProblem = null;
  pendingTsumeMove = null;

  const panel = document.getElementById('tsume-strategist-panel');
  if (panel) panel.classList.remove('tsume-failed-alert');

  const promModal = document.getElementById('promote-modal');
  if (promModal) promModal.style.display = 'none';
  const tsumeModal = document.getElementById('tsume-modal');
  if (tsumeModal) tsumeModal.style.display = 'none';
}

function populateTsumeSourceSelect() {
  const selectEl = document.getElementById('tsume-source-select');
  if (!selectEl) return;

  const all = getAllTsumeProblemsList();
  const sourceMap = {};
  all.forEach(p => {
    const s = p.source || '編纂問題集';
    sourceMap[s] = (sourceMap[s] || 0) + 1;
  });

  const curVal = selectEl.value || 'all';
  selectEl.innerHTML = `<option value="all">全巻（すべての出典） [${all.length}問]</option>`;
  for (const s in sourceMap) {
    selectEl.innerHTML += `<option value="${s}">📖 ${s} [${sourceMap[s]}問]</option>`;
  }

  if (sourceMap[curVal] || curVal === 'all') {
    selectEl.value = curVal;
    currentTsumeSourceFilter = curVal;
  } else {
    selectEl.value = 'all';
    currentTsumeSourceFilter = 'all';
  }
}

function onTsumeSourceFilterChange() {
  playUiClickSound();
  const selectEl = document.getElementById('tsume-source-select');
  if (selectEl) {
    currentTsumeSourceFilter = selectEl.value;
  }
  updateTsumeProgressUI();
  renderTsumeProblemList();
}

function updateTsumeProgressUI() {
  const all = getAllTsumeProblemsList();
  const filteredBySource = (currentTsumeSourceFilter === 'all')
    ? all
    : all.filter(p => (p.source || '編纂問題集') === currentTsumeSourceFilter);

  const total = filteredBySource.length;
  const cleared = filteredBySource.filter(p => tsumeClearedIds.has(p.id)).length;
  const pct = (total > 0) ? Math.round((cleared / total) * 100) : 0;

  const countDisp = document.getElementById('tsume-cleared-count-disp');
  const pctDisp = document.getElementById('tsume-progress-pct-disp');
  const bar = document.getElementById('tsume-progress-bar');

  if (countDisp) countDisp.textContent = `${cleared} / ${total} 問`;
  if (pctDisp) pctDisp.textContent = `${pct}% 制覇`;
  if (bar) bar.style.width = `${pct}%`;
}

function switchTsumeCategoryTab(cat) {
  playUiClickSound();
  currentTsumeCategory = cat;
  document.getElementById('btn-tsume-tab-1').classList.toggle('active', cat === 1);
  document.getElementById('btn-tsume-tab-3').classList.toggle('active', cat === 3);
  document.getElementById('btn-tsume-tab-5').classList.toggle('active', cat === 5);
  renderTsumeProblemList();
}

function renderTsumeProblemList() {
  updateTsumeProgressUI();
  const listEl = document.getElementById('tsume-problem-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  const all = getAllTsumeProblemsList();
  let filtered = all.filter(p => p.category === currentTsumeCategory);

  if (currentTsumeSourceFilter !== 'all') {
    filtered = filtered.filter(p => (p.source || '編纂問題集') === currentTsumeSourceFilter);
  }

  filtered.sort((a, b) => {
    const srcA = a.source || '';
    const srcB = b.source || '';
    if (srcA !== srcB) return srcA.localeCompare(srcB);
    const numA = parseInt(a.orderNum || 0, 10);
    const numB = parseInt(b.orderNum || 0, 10);
    return numA - numB;
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 36px 14px; background: rgba(22, 10, 4, 0.85); border: 1.2px dashed #a67c33; border-radius: 6px; color: #ffe6aa; font-size: 11.5px; line-height: 1.6;">
        <span style="font-size: 16px; display: block; margin-bottom: 6px; font-weight: 900; color: #ffd700;">🏯 詰将棋 虎の巻</span>
        現在登録されている問題はございません。<br>
        上部の【<b style="color:#6ee08b;">🛠️ 作製・登録</b>】ボタンより、信頼の詰将棋問題を登録してください。
      </div>
    `;
    return;
  }

  filtered.forEach(p => {
    const isCleared = tsumeClearedIds.has(p.id);
    const card = document.createElement('div');
    card.className = `tsume-card-item btn-3d ${isCleared ? 'is-cleared' : ''}`;

    let stampOrActionHtml = '';
    if (isCleared) {
      stampOrActionHtml = `
        <div class="tsume-card-right-group">
          <span class="tsume-stamp-cleared" title="免許皆伝">極</span>
          ${p.isCustom ? `<button class="btn-tsume-edit-single" onclick="editCustomTsumeProblem('${p.id}', event)" title="問題を再編纂・修正">🛠️ 修正</button>` : ''}
          <button class="btn-tsume-delete-single" onclick="resetSingleTsumeCleared('${p.id}', event)" title="平定印を消して未クリアに戻す">↺</button>
        </div>
      `;
    } else if (p.isCustom) {
      stampOrActionHtml = `
        <div class="tsume-card-right-group">
          <span class="badge-tsume-custom">編纂</span>
          <button class="btn-tsume-edit-single" onclick="editCustomTsumeProblem('${p.id}', event)" title="問題を再編纂・修正">🛠️ 修正</button>
          <button class="btn-tsume-delete-single" onclick="deleteCustomTsumeProblem('${p.id}', event)" title="この問題を抹消">🗑</button>
        </div>
      `;
    }

    card.innerHTML = `
      <div class="tsume-card-meta">
        <span class="tsume-card-title">${p.title}</span>
        <span class="tsume-card-steps">🎯 ${p.steps}手詰 ｜ 出典: ${p.source}</span>
      </div>
      ${stampOrActionHtml}
    `;

    card.onclick = () => {
      playUiClickSound();
      startTsumeProblem(p.id);
    };

    listEl.appendChild(card);
  });
}

function startRandomTsumeProblem() {
  playUiClickSound();
  const all = getAllTsumeProblemsList();
  let pool = all.filter(p => p.category === currentTsumeCategory);
  if (currentTsumeSourceFilter !== 'all') {
    pool = pool.filter(p => (p.source || '編纂問題集') === currentTsumeSourceFilter);
  }
  if (pool.length === 0) return;

  const uncleared = pool.filter(p => !tsumeClearedIds.has(p.id));
  const finalPool = uncleared.length > 0 ? uncleared : pool;
  const picked = finalPool[Math.floor(Math.random() * finalPool.length)];
  startTsumeProblem(picked.id);
}

/* =========================================================
   【詰将棋出陣 ＆ 御殿道場プレイビュー進行】
   ========================================================= */
function startTsumeProblem(probId) {
  const all = getAllTsumeProblemsList();
  const idx = all.findIndex(p => p.id === probId);
  if (idx === -1) return;

  currentTsumeProblemIndex = idx;
  currentTsumeProblem = all[idx];
  isTsumeShogiActive = true;
  isTsumeEditorActive = false;
  isTsumeProcessing = false;
  isTsumeFailedState = false;
  pendingTsumeMove = null;

  const panel = document.getElementById('tsume-strategist-panel');
  if (panel) panel.classList.remove('tsume-failed-alert');

  const promModal = document.getElementById('promote-modal');
  if (promModal) promModal.style.display = 'none';

  stopTsumeSpeech();

  document.getElementById('tsume-select-view').style.display = 'none';
  document.getElementById('tsume-editor-view').style.display = 'none';
  document.getElementById('tsume-play-view').style.display = 'flex';

  document.getElementById('tsume-play-title-disp').textContent = currentTsumeProblem.title;
  document.getElementById('tsume-step-target-badge').textContent = `🎯 ${currentTsumeProblem.steps}手詰`;

  const p = PLAYER_WARLORDS[currentMyWarlordId] || PLAYER_WARLORDS['sanada'];
  const avatarBox = document.getElementById('tsume-avatar-box');
  const nameTag = document.getElementById('tsume-strategist-name-tag');
  if (avatarBox) avatarBox.innerHTML = getWarlordPortraitHtml(p, false);
  if (nameTag) nameTag.textContent = `軍師:${p.strategistShort}`;

  restartCurrentTsume();
}

function restartCurrentTsume() {
  if (!currentTsumeProblem) return;
  stopTsumeSpeech();
  isTsumeProcessing = false;
  isTsumeFailedState = false;
  pendingTsumeMove = null;

  const panel = document.getElementById('tsume-strategist-panel');
  if (panel) panel.classList.remove('tsume-failed-alert');

  const promModal = document.getElementById('promote-modal');
  if (promModal) promModal.style.display = 'none';

  tsumeBoard = cloneBoardState(currentTsumeProblem.board);
  const pHand = JSON.parse(JSON.stringify(currentTsumeProblem.hands?.PLAYER || {}));
  tsumeHands = {
    PLAYER: pHand,
    AI: calculateTsumeEnemyRemainingHands(tsumeBoard, pHand)
  };
  tsumeRemainingSteps = currentTsumeProblem.steps;
  currentTsumeSolutionNode = currentTsumeProblem.solution;
  tsumeMoveHistory = [];
  tsumeSelectedPos = null;
  tsumeValidMoves = [];

  const nextBtn = document.getElementById('btn-tsume-next-q');
  if (nextBtn) nextBtn.style.display = 'none';

  updateTsumeCounterDisplay();
  setTsumeMemo(
    `「敵総大将の首級を挙げよ！【${currentTsumeProblem.steps}手詰】一手の油断も許されぬぞ。」`,
    `💡 出典: ${currentTsumeProblem.source}。王手をかけ続け、最短手数の急所を見極めるべし。`,
    '兵法指南'
  );

  renderTsumeBoard();
  renderTsumeHands();
}

function updateTsumeCounterDisplay() {
  const remVal = document.getElementById('tsume-rem-steps-val');
  if (remVal) {
    remVal.textContent = `${tsumeRemainingSteps} 手`;
    remVal.style.color = (tsumeRemainingSteps === 1) ? '#ff5252' : '#ffd700';
  }
}

function setTsumeMemo(line1, line2, statusTag = '兵法指南') {
  const l1 = document.getElementById('tsume-memo-line1');
  const l2 = document.getElementById('tsume-memo-line2');
  const stag = document.getElementById('tsume-memo-status-tag');
  if (l1) l1.innerHTML = line1;
  if (l2) l2.innerHTML = line2;
  if (stag) stag.textContent = statusTag;
}

function renderTsumeBoard() {
  const boardEl = document.getElementById('tsume-board');
  if (!boardEl) return;

  const existingCells = boardEl.querySelectorAll('.cell');
  if (existingCells.length === 81) {
    let idx = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = existingCells[idx++];
        cell.className = 'cell';
        cell.innerHTML = '';
        cell.onclick = () => onTsumeCellClick(r, c);

        const piece = tsumeBoard[r][c];
        if (piece) {
          const pEl = document.createElement('div');
          const isPromoted = PROMOTED_PIECES.includes(piece.code);
          pEl.className = `piece ${piece.owner.toLowerCase()} ${isPromoted ? 'promoted' : ''}`;
          pEl.innerHTML = getPieceDisplayName(piece.code);
          cell.appendChild(pEl);
        }

        if (tsumeSelectedPos && tsumeSelectedPos.r === r && tsumeSelectedPos.c === c) {
          cell.classList.add('selected');
        }

        if (tsumeValidMoves.some(m => m.r === r && m.c === c)) {
          if (tsumeBoard[r][c]) cell.classList.add('target-capture');
          else cell.classList.add('target-move');
        }

        if (piece && piece.code === 'OU') {
          if (isCheckState(piece.owner, tsumeBoard)) cell.classList.add('in-check-king');
        }
      }
    }
  } else {
    boardEl.innerHTML = `
      <div class="board-star" id="tsume-star-1"></div>
      <div class="board-star" id="tsume-star-2"></div>
      <div class="board-star" id="tsume-star-3"></div>
      <div class="board-star" id="tsume-star-4"></div>
    `;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.onclick = () => onTsumeCellClick(r, c);

        const piece = tsumeBoard[r][c];
        if (piece) {
          const pEl = document.createElement('div');
          const isPromoted = PROMOTED_PIECES.includes(piece.code);
          pEl.className = `piece ${piece.owner.toLowerCase()} ${isPromoted ? 'promoted' : ''}`;
          pEl.innerHTML = getPieceDisplayName(piece.code);
          cell.appendChild(pEl);
        }
        boardEl.appendChild(cell);
      }
    }
  }
  syncBoardPieceScale();
}

function renderTsumeHands() {
  const pHandBox = document.getElementById('tsume-player-hand');
  const aiHandBox = document.getElementById('tsume-enemy-hand');
  if (pHandBox) pHandBox.innerHTML = '';
  if (aiHandBox) {
    aiHandBox.innerHTML = `
      <div class="tsume-enemy-infinite-badge" style="font-size:10px; font-weight:900; color:#ffd700; background:rgba(30,12,6,0.9); border:1px solid #c9a44e; border-radius:4px; padding:3px 8px; white-space:nowrap; display:inline-flex; align-items:center; gap:4px;">
        <span>🛡️ 玉方持駒：残り全駒（合駒無尽蔵）</span>
      </div>
    `;
  }

  const pieceOrder = ['HI', 'KA', 'KI', 'GI', 'KE', 'KY', 'FU'];

  pieceOrder.forEach(code => {
    const pCount = tsumeHands.PLAYER[code] || 0;
    if (pCount > 0 && pHandBox) {
      const pieceEl = document.createElement('div');
      const isSelected = (tsumeSelectedPos?.type === 'hand' && tsumeSelectedPos.code === code);
      pieceEl.className = `hand-piece player ${isSelected ? 'selected' : ''}`;
      
      let countHtml = (pCount > 1) ? `<span class="hand-piece-count">${pCount}</span>` : '';
      pieceEl.innerHTML = `
        <div class="hand-piece-shape">${getPieceDisplayName(code)}</div>
        ${countHtml}
      `;
      pieceEl.onclick = (e) => { e.stopPropagation(); onTsumeHandPieceClick('PLAYER', code); };
      pHandBox.appendChild(pieceEl);
    }
  });
}

function onTsumeCellClick(r, c) {
  if (!isTsumeShogiActive || tsumeRemainingSteps <= 0 || pendingTsumeMove || isTsumeProcessing || isTsumeFailedState) return;

  if (tsumeSelectedPos) {
    const targetMove = tsumeValidMoves.find(m => m.r === r && m.c === c);
    if (targetMove) {
      executeTsumeMove(targetMove);
      return;
    }
  }

  const piece = tsumeBoard[r][c];
  if (piece && piece.owner === 'PLAYER') {
    playUiClickSound();
    tsumeSelectedPos = { type: 'board', r, c, piece };
    tsumeValidMoves = getValidBoardMoves(r, c, 'PLAYER', tsumeBoard);
    renderTsumeBoard();
  } else {
    tsumeSelectedPos = null;
    tsumeValidMoves = [];
    renderTsumeBoard();
  }
}

function onTsumeHandPieceClick(owner, code) {
  if (!isTsumeShogiActive || owner !== 'PLAYER' || tsumeRemainingSteps <= 0 || pendingTsumeMove || isTsumeProcessing || isTsumeFailedState) return;
  playUiClickSound();

  if (tsumeSelectedPos && tsumeSelectedPos.type === 'hand' && tsumeSelectedPos.code === code) {
    tsumeSelectedPos = null;
    tsumeValidMoves = [];
  } else {
    tsumeSelectedPos = { type: 'hand', code };
    tsumeValidMoves = [];
    for (let r = 0; r < 9; r++) {
      if ((code === 'FU' || code === 'KY') && r === 0) continue;
      if (code === 'KE' && r <= 1) continue;
      for (let c = 0; c < 9; c++) {
        if (!tsumeBoard[r][c]) {
          if (code === 'FU') {
            let nifu = false;
            for (let kr = 0; kr < 9; kr++) {
              if (tsumeBoard[kr][c]?.owner === 'PLAYER' && tsumeBoard[kr][c]?.code === 'FU') {
                nifu = true; break;
              }
            }
            if (nifu) continue;
          }
          tsumeValidMoves.push({ r, c });
        }
      }
    }
  }
  renderTsumeBoard();
  renderTsumeHands();
}

function executeTsumeMove(targetCoord) {
  if (!tsumeSelectedPos) return;
  const currentSel = tsumeSelectedPos;
  tsumeSelectedPos = null;
  tsumeValidMoves = [];

  if (currentSel.type === 'board') {
    const from = { r: currentSel.r, c: currentSel.c };
    const p = tsumeBoard[from.r][from.c];
    if (!p) return;
    const canPromote = PROMOTE_MAP[p.code] && (from.r <= 2 || targetCoord.r <= 2);
    const mustPromote = (p.code === 'FU' || p.code === 'KY') && targetCoord.r === 0 ||
                        (p.code === 'KE' && targetCoord.r <= 1);
    
    if (mustPromote) {
      applyTsumeMove({ type: 'move', code: p.code, from, to: targetCoord, owner: 'PLAYER', promote: true });
    } else if (canPromote) {
      pendingTsumeMove = { type: 'move', code: p.code, from, to: targetCoord, owner: 'PLAYER' };
      const promModal = document.getElementById('promote-modal');
      if (promModal) promModal.style.display = 'flex';
    } else {
      applyTsumeMove({ type: 'move', code: p.code, from, to: targetCoord, owner: 'PLAYER', promote: false });
    }
  } else {
    applyTsumeMove({ type: 'drop', code: currentSel.code, to: targetCoord, owner: 'PLAYER' });
  }
}

/**
 * 玉方の最も自然な受け手を選定（学習用体験：なぜ失敗なのかを体感させる受け）
 * ① 王手駒を取れるなら取る！（同玉・同金など）
 * ② 取れないなら、空いているマスへ逃げる！
 * ③ それ以外なら盤上駒で防ぐ。
 * ④ 最後に合駒（安い駒から）。
 */
function pickNaturalDefenderMove(bd, hd, checkCoord) {
  const legals = getLegalMoves('AI', false, false, bd, hd);
  if (!legals || legals.length === 0) return null;

  // 1. 王手駒の直接捕獲（同玉を最優先）
  if (checkCoord) {
    const capMoves = legals.filter(m => m.from && m.to && m.to.r === checkCoord.r && m.to.c === checkCoord.c);
    if (capMoves.length > 0) {
      const kingCap = capMoves.find(m => bd[m.from.r]?.[m.from.c]?.code === 'OU');
      return kingCap || capMoves[0];
    }
  }

  // 2. 玉自身の逃走手（空いているマスへ逃げる）
  const kingMoves = legals.filter(m => m.from && bd[m.from.r]?.[m.from.c]?.code === 'OU');
  if (kingMoves.length > 0) {
    kingMoves.sort((a, b) => b.to.r - a.to.r);
    return kingMoves[0];
  }

  // 3. 盤上駒での移動・防御
  const boardMoves = legals.filter(m => m.from);
  if (boardMoves.length > 0) return boardMoves[0];

  // 4. 合駒手（安い駒から）
  const dropMoves = legals.filter(m => !m.from);
  if (dropMoves.length > 0) {
    const dropOrder = ['FU', 'KY', 'KE', 'GI', 'KI', 'KA', 'HI'];
    dropMoves.sort((a, b) => dropOrder.indexOf(a.code) - dropOrder.indexOf(b.code));
    return dropMoves[0];
  }

  return legals[0];
}

/**
 * 詰将棋プレイヤー着手統括（将棋ルールエンジン最優先・余詰別解完全認定版）
 */
function applyTsumeMove(moveObj) {
  stopTsumeSpeech();
  pendingTsumeMove = null;
  isTsumeProcessing = true;

  const panel = document.getElementById('tsume-strategist-panel');
  if (panel) panel.classList.remove('tsume-failed-alert');

  const snapshotBeforeMove = {
    board: cloneBoardState(tsumeBoard),
    hands: JSON.parse(JSON.stringify(tsumeHands)),
    remSteps: tsumeRemainingSteps,
    node: currentTsumeSolutionNode
  };

  // 【ステップ1：プレイヤーの指し手を盤面に適用】
  if (moveObj.type === 'drop') {
    tsumeHands.PLAYER[moveObj.code]--;
    tsumeBoard[moveObj.to.r][moveObj.to.c] = { code: moveObj.code, owner: 'PLAYER' };
  } else {
    const item = tsumeBoard[moveObj.from.r][moveObj.from.c];
    const target = tsumeBoard[moveObj.to.r][moveObj.to.c];
    if (target && target.code !== 'OU') {
      const raw = UNPROMOTE_MAP[target.code];
      tsumeHands.PLAYER[raw] = (tsumeHands.PLAYER[raw] || 0) + 1;
    }
    if (moveObj.promote) item.code = PROMOTE_MAP[item.code];
    tsumeBoard[moveObj.to.r][moveObj.to.c] = item;
    tsumeBoard[moveObj.from.r][moveObj.from.c] = null;
  }

  playPieceSound();
  tsumeRemainingSteps--;
  updateTsumeCounterDisplay();
  renderTsumeBoard();
  renderTsumeHands();

  // 【ステップ2：王手判定】詰将棋は毎手王手をかけるのが大前提
  const inCheck = isCheckState('AI', tsumeBoard);
  if (!inCheck) {
    tsumeMoveHistory.push(snapshotBeforeMove);
    isTsumeProcessing = false;
    isTsumeFailedState = true;
    handleTsumeFail('王手不成立！ 詰将棋は【毎手、王手をかけ続ける】のが掟にござる！', '敵の玉将に利きが届く王手を指されよ。［↩ 一手戻す］で仕切り直せます。');
    return;
  }

  // 【ステップ3：将棋ルールエンジンによる客観的詰み判定（絶対最優先）】
  // 玉方の合法手（逃げる・王手駒を取る・合駒）をすべて取得
  const defenderLegals = getLegalMoves('AI', false, false, tsumeBoard, tsumeHands) || [];
  const kingEscapeMoves = defenderLegals.filter(m => m.from && tsumeBoard[m.from.r]?.[m.from.c]?.code === 'OU');
  const boardDefMoves = defenderLegals.filter(m => m.from && tsumeBoard[m.from.r]?.[m.from.c]?.code !== 'OU');
  const onlyDropMoves = (defenderLegals.length > 0 && kingEscapeMoves.length === 0 && boardDefMoves.length === 0);

  // 1手詰または最終手において合駒しか存在しない場合の無駄合い検証
  let isMudaaiMate = false;
  if (onlyDropMoves && tsumeRemainingSteps === 0) {
    // 相手に盤上逃走・捕獲手が一切なく合駒しか打てず、その合駒が即座に取られて詰む場合は無駄合い成立
    isMudaaiMate = true;
  }

  const isStrictlyMated = (defenderLegals.length === 0 || isMudaaiMate);

  // 【ケースA：敵玉が完全に詰んだ場合（合法手なし、または無駄合い詰み）】
  if (isStrictlyMated) {
    tsumeMoveHistory.push(snapshotBeforeMove);
    isTsumeProcessing = false;
    isTsumeFailedState = false;

    // 作意手順（模範解答）と一致しているか照合
    let matchedBranch = null;
    if (Array.isArray(currentTsumeSolutionNode)) {
      matchedBranch = currentTsumeSolutionNode.find(branch => {
        const solM = branch.move;
        if (solM.type !== moveObj.type) return false;
        if (solM.type === 'drop') {
          return solM.code === moveObj.code && solM.to.r === moveObj.to.r && solM.to.c === moveObj.to.c;
        } else {
          if (typeof solM.promote === 'boolean' && solM.promote !== !!moveObj.promote) return false;
          return solM.from.r === moveObj.from.r && solM.from.c === moveObj.from.c &&
                 solM.to.r === moveObj.to.r && solM.to.c === moveObj.to.c;
        }
      });
    }

    // 模範解答か、それとも見事な別解（余詰）かを判定して完全クリア！
    const isAlternativeSolution = (!matchedBranch);
    handleTsumeSuccess(isMudaaiMate, isAlternativeSolution);
    return;
  }

  // 【ケースB：まだ詰んでいない場合】
  // 作意手順ツリーとの照合
  let matchedBranch = null;
  if (Array.isArray(currentTsumeSolutionNode)) {
    matchedBranch = currentTsumeSolutionNode.find(branch => {
      const solM = branch.move;
      if (solM.type !== moveObj.type) return false;
      if (solM.type === 'drop') {
        return solM.code === moveObj.code && solM.to.r === moveObj.to.r && solM.to.c === moveObj.to.c;
      } else {
        if (typeof solM.promote === 'boolean' && solM.promote !== !!moveObj.promote) return false;
        return solM.from.r === moveObj.from.r && solM.from.c === moveObj.from.c &&
               solM.to.r === moveObj.to.r && solM.to.c === moveObj.to.c;
      }
    });
  }

  // 作意通りの応手（途中の逃走・合駒など）が存在する場合
  if (matchedBranch && matchedBranch.response) {
    const resp = matchedBranch.response;
    currentTsumeSolutionNode = matchedBranch.next;
    tsumeMoveHistory.push(snapshotBeforeMove);
    playCheckSound();

    setTimeout(() => {
      if (!isTsumeShogiActive) { isTsumeProcessing = false; return; }
      if (resp.from) {
        const item = tsumeBoard[resp.from.r][resp.from.c];
        const target = tsumeBoard[resp.to.r][resp.to.c];
        if (target && target.code !== 'OU') {
          const raw = UNPROMOTE_MAP[target.code];
          tsumeHands.AI[raw] = (tsumeHands.AI[raw] || 0) + 1;
        }
        if (resp.promote) item.code = PROMOTE_MAP[item.code];
        tsumeBoard[resp.to.r][resp.to.c] = item;
        tsumeBoard[resp.from.r][resp.from.c] = null;
      } else {
        tsumeHands.AI[resp.code]--;
        tsumeBoard[resp.to.r][resp.to.c] = { code: resp.code, owner: 'AI' };
      }
      playPieceSound();
      tsumeRemainingSteps--;
      updateTsumeCounterDisplay();
      renderTsumeBoard();
      renderTsumeHands();

      isTsumeProcessing = false;
      isTsumeFailedState = false;
      setTsumeMemo(
        `「敵玉が必死の抵抗！【残り ${tsumeRemainingSteps} 手】急所を逃さず仕留められよ！」`,
        '💡 引き続き王手をかけて包囲網を狭めよ。',
        '作意迎撃'
      );
    }, 380);
    return;
  }

  // 【ケースC：作意から外れた王手、または途中で相手に逃げ道がある場合】
  // 玉方は最も自然な受け（王手駒を取る、または空いたマスへ逃げる）を実行
  const resp = pickNaturalDefenderMove(tsumeBoard, tsumeHands, moveObj.to);
  currentTsumeSolutionNode = null;
  tsumeMoveHistory.push(snapshotBeforeMove);
  playCheckSound();

  setTimeout(() => {
    if (!isTsumeShogiActive) { isTsumeProcessing = false; return; }

    let isCapturedCheckPiece = false;
    if (resp) {
      if (resp.from) {
        const item = tsumeBoard[resp.from.r][resp.from.c];
        const target = tsumeBoard[resp.to.r][resp.to.c];
        if (target && target.code !== 'OU') {
          const raw = UNPROMOTE_MAP[target.code];
          tsumeHands.AI[raw] = (tsumeHands.AI[raw] || 0) + 1;
        }
        if (moveObj.to && resp.to.r === moveObj.to.r && resp.to.c === moveObj.to.c) {
          isCapturedCheckPiece = true;
        }
        if (resp.promote) item.code = PROMOTE_MAP[item.code];
        tsumeBoard[resp.to.r][resp.to.c] = item;
        tsumeBoard[resp.from.r][resp.from.c] = null;
      } else {
        tsumeHands.AI[resp.code]--;
        tsumeBoard[resp.to.r][resp.to.c] = { code: resp.code, owner: 'AI' };
      }
      playPieceSound();
      tsumeRemainingSteps--;
      updateTsumeCounterDisplay();
      renderTsumeBoard();
      renderTsumeHands();
    }

    // 手数が尽きた場合（相手が逃走に成功）
    if (tsumeRemainingSteps <= 0) {
      isTsumeProcessing = false;
      isTsumeFailedState = true;
      triggerCutin('敵玉、見事に脱出！', false);

      let reasonDetail = 'この受けをされると手数が尽きて詰みませぬ。';
      if (isCapturedCheckPiece) {
        reasonDetail = '王手した駒を取り返されて攻め駒が足りなくなり申した！';
      }

      handleTsumeFail(
        `【${currentTsumeProblem.steps}手詰失敗】敵玉逃走！ 討ち取りならず…`,
        `${reasonDetail} ［↩ 一手戻す］で巻き戻し、敵玉の逃げ道を塞ぐ別の手を試されよ！`
      );
      return;
    }

    // まだ手数が残っている場合（追撃可能）
    isTsumeProcessing = false;
    isTsumeFailedState = false;

    let escapeDesc = isCapturedCheckPiece ? '王手駒を取り返して抵抗！' : '広き方へ脱出！';
    setTsumeMemo(
      `「敵玉、${escapeDesc}【残り ${tsumeRemainingSteps} 手】討ち取れるか試してみられよ！」`,
      '⚠️ 敵が最も詰みにくい受けを指しました。ここから追撃して規定手数で詰むか見極めよ！',
      '激闘脱出'
    );
  }, 380);
}

function handleTsumeSuccess(wasMudaai = false, isAlternativeSolution = false) {
  playVictorySound();
  launchFireworksCelebration();
  triggerCutin('敵将、討ち取ったりィィ！', true);

  const panel = document.getElementById('tsume-strategist-panel');
  if (panel) panel.classList.remove('tsume-failed-alert');

  saveTsumeClearedProgress(currentTsumeProblem.id);

  let mudaaiComment = '';
  if (wasMudaai) {
    mudaaiComment = `<br><br><span style="color:#6ee08b; font-weight:900;">【💡 なぜ一撃で詰むの？（無駄合いの教え）】</span><br>敵の玉の前に駒を打って防ごうとしても、直後にタダで取られてしまい、玉の逃げ道は広がりません。このように<b>「打っても延命にならない合駒（無駄合い）」は将棋のルール上省略され、即座に討ち取り（詰み）</b>となります！`;
  }

  let successTitle = '🎉 <b style="color:#ffd700;">【免許皆伝】見事敵総大将の首級を挙げ候！</b>';
  let explTxt = currentTsumeProblem.explanation || '見事なる神算！ 敵本陣を完全制圧仕候！';

  if (isAlternativeSolution) {
    successTitle = '🎉 <b style="color:#ffd700;">【見事なる別解】見事敵総大将を討ち取り候！</b>';
    explTxt = `<b>【余詰・別解成立】</b>模範手順とは異なる別筋の攻めですが、敵玉の退路を完全に断ち、将棋のルール上完璧に詰んでおります！ 天晴れな読み筋にござる！<br><span style="color:#aaa; font-size:10px;">（※模範手順解説: ${explTxt}）</span>`;
  }

  setTsumeMemo(
    successTitle,
    `📜 <b>兵法解説</b>：${explTxt}${mudaaiComment}`,
    '討捕達成'
  );

  const nextBtn = document.getElementById('btn-tsume-next-q');
  if (nextBtn) nextBtn.style.display = 'inline-flex';
}

function handleTsumeFail(reason, advice = '［↩ 一手戻す］で局面を巻き戻すか、［🔄 最初から］挑み直されよ。') {
  playCheckSound();
  const panel = document.getElementById('tsume-strategist-panel');
  if (panel) panel.classList.add('tsume-failed-alert');

  setTsumeMemo(
    `⚠️ <b style="color:#ff5252;">${reason}</b>`,
    `💡 ${advice}`,
    '逃走無念'
  );
}

function undoTsumeMove() {
  if (!isTsumeShogiActive || tsumeMoveHistory.length === 0 || isTsumeProcessing) return;
  playUiClickSound();
  stopTsumeSpeech();
  isTsumeFailedState = false;
  pendingTsumeMove = null;

  const panel = document.getElementById('tsume-strategist-panel');
  if (panel) panel.classList.remove('tsume-failed-alert');

  const promModal = document.getElementById('promote-modal');
  if (promModal) promModal.style.display = 'none';

  const prev = tsumeMoveHistory.pop();
  tsumeBoard = cloneBoardState(prev.board);
  tsumeHands = JSON.parse(JSON.stringify(prev.hands));
  tsumeRemainingSteps = prev.remSteps;
  currentTsumeSolutionNode = prev.node;
  tsumeSelectedPos = null;
  tsumeValidMoves = [];

  const nextBtn = document.getElementById('btn-tsume-next-q');
  if (nextBtn) nextBtn.style.display = 'none';

  updateTsumeCounterDisplay();
  setTsumeMemo(
    `「一手巻き戻し候。【残り ${tsumeRemainingSteps} 手】落ち着いて敵玉の退路を見極められよ！」`,
    '💡 敵玉を狭い方へ追い込む王手を考えよう。',
    '采配巻戻'
  );

  renderTsumeBoard();
  renderTsumeHands();
}

function showTsumeHint() {
  if (!isTsumeShogiActive || !currentTsumeProblem || isTsumeProcessing) return;
  playUiClickSound();
  stopTsumeSpeech();
  const p = PLAYER_WARLORDS[currentMyWarlordId] || PLAYER_WARLORDS['sanada'];

  const solutionNow = solveTsumeLocally(tsumeBoard, tsumeHands, tsumeRemainingSteps);
  let naviText = '';
  if (solutionNow && solutionNow[0] && solutionNow[0].move) {
    const nextBest = solutionNow[0].move;
    const officialNextTxt = (typeof formatOfficialKifuMove === 'function') 
      ? formatOfficialKifuMove(nextBest, 0).replace(/[☗☖]/g, '▲') 
      : '';
    naviText = ` ［🎯急所の一手：${officialNextTxt}］`;
  }

  setTsumeMemo(
    `🪭 <b style="color:#ffd700;">【${p.strategistShort}の兵法進言】</b>${naviText}`,
    `「${currentTsumeProblem.hint || '敵玉の退路を塞ぐように王手を連続させよ。'}」`,
    '軍師進言'
  );
  triggerCutin(`${p.strategistShort}の助言を仰ぎ候！`, false);
}

function toggleTsumeSpeech() {
  playUiClickSound();
  const btn = document.getElementById('btn-tsume-speech');
  if (isTsumeSpeaking) {
    stopTsumeSpeech();
    return;
  }

  const l1 = document.getElementById('tsume-memo-line1')?.innerText || '';
  const l2 = document.getElementById('tsume-memo-line2')?.innerText || '';
  const textToRead = `${l1}。${l2}`;

  if (!textToRead.trim()) return;

  isTsumeSpeaking = true;
  if (btn) {
    btn.innerHTML = '⏹ 停止';
    btn.style.borderColor = '#ffffff';
  }

  if (window.VOICEVOX_ENGINE && typeof window.VOICEVOX_ENGINE.startPipelineReading === 'function') {
    window.VOICEVOX_ENGINE.startPipelineReading(textToRead, () => {
      stopTsumeSpeech();
    });
  } else if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(textToRead);
    u.lang = 'ja-JP';
    u.rate = 1.05;
    u.onend = () => stopTsumeSpeech();
    u.onerror = () => stopTsumeSpeech();
    window.speechSynthesis.speak(u);
  } else {
    stopTsumeSpeech();
  }
}

function stopTsumeSpeech() {
  isTsumeSpeaking = false;
  const btn = document.getElementById('btn-tsume-speech');
  if (btn) {
    btn.innerHTML = '🔊 朗読';
    btn.style.borderColor = '#ffd700';
  }
  if (window.VOICEVOX_ENGINE && typeof window.VOICEVOX_ENGINE.stopPipelineReading === 'function') {
    window.VOICEVOX_ENGINE.stopPipelineReading();
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function backToTsumeList() {
  playUiClickSound();
  stopTsumeSpeech();
  isTsumeShogiActive = false;
  isTsumeEditorActive = false;
  isTsumeProcessing = false;
  isTsumeFailedState = false;
  currentTsumeProblem = null;
  editingProblemId = null;
  pendingTsumeMove = null;

  const panel = document.getElementById('tsume-strategist-panel');
  if (panel) panel.classList.remove('tsume-failed-alert');

  const promModal = document.getElementById('promote-modal');
  if (promModal) promModal.style.display = 'none';

  document.getElementById('tsume-play-view').style.display = 'none';
  document.getElementById('tsume-editor-view').style.display = 'none';
  document.getElementById('tsume-select-view').style.display = 'flex';

  populateTsumeSourceSelect();
  renderTsumeProblemList();
}

function goToNextTsumeProblem() {
  playUiClickSound();
  stopTsumeSpeech();
  const all = getAllTsumeProblemsList();
  let pool = all.filter(p => p.category === currentTsumeCategory);
  if (currentTsumeSourceFilter !== 'all') {
    pool = pool.filter(p => (p.source || '編纂問題集') === currentTsumeSourceFilter);
  }
  pool.sort((a, b) => {
    const numA = parseInt(a.orderNum || 0, 10);
    const numB = parseInt(b.orderNum || 0, 10);
    return numA - numB;
  });

  const curId = currentTsumeProblem?.id;
  const curIdxInPool = pool.findIndex(p => p.id === curId);
  if (curIdxInPool !== -1 && curIdxInPool + 1 < pool.length) {
    startTsumeProblem(pool[curIdxInPool + 1].id);
  } else {
    triggerCutin('本巻の全問を平定仕候！ 天晴れなり！', true);
    backToTsumeList();
  }
}

/* =========================================================
   【詰将棋 盤面作製・登録エディタ（軍学盤面設計の儀）】
   ========================================================= */
function openTsumeEditor(targetSteps = null) {
  playUiClickSound();
  stopTsumeSpeech();
  isTsumeShogiActive = false;
  isTsumeEditorActive = true;
  isTsumeProcessing = false;
  isTsumeFailedState = false;
  editingProblemId = null;
  pendingTsumeMove = null;

  const panel = document.getElementById('tsume-strategist-panel');
  if (panel) panel.classList.remove('tsume-failed-alert');

  const promModal = document.getElementById('promote-modal');
  if (promModal) promModal.style.display = 'none';

  document.getElementById('tsume-select-view').style.display = 'none';
  document.getElementById('tsume-play-view').style.display = 'none';
  document.getElementById('tsume-editor-view').style.display = 'flex';

  const submitBtn = document.getElementById('btn-editor-submit-act');
  if (submitBtn) {
    submitBtn.innerHTML = '💾 詰将棋道場へ配備・登録';
  }

  const initialSteps = (typeof targetSteps === 'number' && [1, 3, 5].includes(targetSteps))
    ? targetSteps
    : (currentTsumeCategory || 1);

  initEditorState(initialSteps);
}

function cancelTsumeEditor() {
  playUiClickSound();
  isTsumeEditorActive = false;
  editingProblemId = null;
  backToTsumeList();
}

function initEditorState(steps = null) {
  const chosenSteps = (typeof steps === 'number' && [1, 3, 5].includes(steps))
    ? steps
    : (editorSteps || currentTsumeCategory || 1);

  setEditorSteps(chosenSteps);
  clearEditorBoard();

  editorHands = {
    PLAYER: { FU: 0, KY: 0, KE: 0, GI: 0, KI: 0, KA: 0, HI: 0 },
    AI: calculateTsumeEnemyRemainingHands(editorBoard, {})
  };
  editorSelectedPalette = null;
  editorGeneratedSolution = null;

  const titleInput = document.getElementById('editor-title-input');
  if (titleInput) titleInput.value = '';

  const numInput = document.getElementById('editor-num-input');
  if (numInput) numInput.value = '';

  const hintInput = document.getElementById('editor-hint-input');
  if (hintInput) hintInput.value = '';

  const explTa = document.getElementById('editor-expl-textarea');
  if (explTa) explTa.value = '';

  const solPrev = document.getElementById('editor-solution-preview');
  if (solPrev) { solPrev.style.display = 'none'; solPrev.innerHTML = ''; }
  const kifuCollapse = document.getElementById('editor-kifu-collapse-body');
  if (kifuCollapse) kifuCollapse.style.display = 'none';
  const kifuTa = document.getElementById('editor-kifu-textarea');
  if (kifuTa) kifuTa.value = '';

  const srcInput = document.getElementById('editor-source-input');
  if (srcInput && currentTsumeSourceFilter !== 'all') {
    srcInput.value = currentTsumeSourceFilter;
  }

  renderEditorPalette();
  renderEditorHands();
  renderEditorSourceTags();
  renderEditorBoard();
}

function clearEditorBoard() {
  playUiClickSound();
  editorBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
  renderEditorBoard();
}

function setupEditorKingOnly() {
  playUiClickSound();
  editorBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
  editorBoard[0][7] = { code: 'OU', owner: 'AI' };
  renderEditorBoard();
}

function setEditorSteps(st) {
  playUiClickSound();
  editorSteps = st;
  const btn1 = document.getElementById('btn-editor-step-1');
  const btn3 = document.getElementById('btn-editor-step-3');
  const btn5 = document.getElementById('btn-editor-step-5');
  if (btn1) btn1.classList.toggle('active', st === 1);
  if (btn3) btn3.classList.toggle('active', st === 3);
  if (btn5) btn5.classList.toggle('active', st === 5);
}

function renderEditorPalette() {
  const pRow = document.getElementById('editor-palette-player');
  const aiRow = document.getElementById('editor-palette-ai');
  if (!pRow || !aiRow) return;

  const unifiedPieces = ['FU', 'KY', 'KE', 'GI', 'KI', 'KA', 'HI', 'OU', 'TO', 'NY', 'NK', 'NG', 'UM', 'RY'];

  aiRow.innerHTML = '<span class="editor-palette-label">☖ 敵将駒:</span>';
  unifiedPieces.forEach(code => {
    const isSel = (editorSelectedPalette && editorSelectedPalette !== 'ERASER' && editorSelectedPalette.owner === 'AI' && editorSelectedPalette.code === code);
    const isProm = PROMOTED_PIECES.includes(code);
    const d = document.createElement('div');
    d.className = `editor-palette-piece palette-ai ${isProm ? 'palette-promoted' : ''} ${isSel ? 'active' : ''}`;
    d.innerHTML = `
      <div class="hand-piece-shape">
        ${getPieceDisplayName(code)}
      </div>
    `;
    d.onclick = () => selectEditorPalette('AI', code);
    aiRow.appendChild(d);
  });

  pRow.innerHTML = '<span class="editor-palette-label">☗ 自軍駒:</span>';
  unifiedPieces.forEach(code => {
    const isSel = (editorSelectedPalette && editorSelectedPalette !== 'ERASER' && editorSelectedPalette.owner === 'PLAYER' && editorSelectedPalette.code === code);
    const isProm = PROMOTED_PIECES.includes(code);
    const d = document.createElement('div');
    d.className = `editor-palette-piece palette-player ${isProm ? 'palette-promoted' : ''} ${isSel ? 'active' : ''}`;
    d.innerHTML = `
      <div class="hand-piece-shape">
        ${getPieceDisplayName(code)}
      </div>
    `;
    d.onclick = () => selectEditorPalette('PLAYER', code);
    pRow.appendChild(d);
  });

  const eraserBtn = document.getElementById('btn-editor-eraser');
  if (eraserBtn) {
    eraserBtn.classList.toggle('active', editorSelectedPalette === 'ERASER');
  }
}

function selectEditorPalette(owner, code) {
  playUiClickSound();
  if (editorSelectedPalette && editorSelectedPalette !== 'ERASER' && editorSelectedPalette.owner === owner && editorSelectedPalette.code === code) {
    editorSelectedPalette = null;
  } else {
    editorSelectedPalette = { owner, code };
  }
  renderEditorPalette();
}

function setEditorEraser() {
  playUiClickSound();
  if (editorSelectedPalette === 'ERASER') {
    editorSelectedPalette = null;
  } else {
    editorSelectedPalette = 'ERASER';
  }
  renderEditorPalette();
}

function renderEditorHands() {
  const box = document.getElementById('editor-hands-box');
  if (!box) return;

  const order = ['FU', 'KY', 'KE', 'GI', 'KI', 'KA', 'HI'];
  let cardsHtml = '';

  order.forEach(code => {
    const count = editorHands.PLAYER[code] || 0;
    const hasCount = count > 0;
    cardsHtml += `
      <div class="editor-hand-card ${hasCount ? 'has-pieces' : ''}">
        <div class="editor-card-piece-header" onclick="changeEditorHandCount('${code}', 1)" title="タップで1枚追加">
          <span class="editor-card-piece-kanji">${PIECES[code]}</span>
        </div>
        <div class="editor-card-ctrl-row">
          <button class="btn-3d btn-editor-hand-touch btn-touch-minus" onclick="changeEditorHandCount('${code}', -1)" title="1枚減らす">-</button>
          <span class="editor-card-count-badge ${hasCount ? 'count-active' : ''}" onclick="changeEditorHandCount('${code}', 1)" title="タップで1枚追加">${count}</span>
          <button class="btn-3d btn-editor-hand-touch btn-touch-plus" onclick="changeEditorHandCount('${code}', 1)" title="1枚増やす">+</button>
        </div>
      </div>
    `;
  });

  box.innerHTML = `
    <div class="editor-hands-header-strip">
      <div class="editor-hands-header-left">
        <span class="editor-hands-title-tag">☗ 攻め方（自軍）持駒指定</span>
        <span class="editor-hands-guide-sub">※各駒の［＋］［ー］または駒名タップで増減</span>
      </div>
      <div class="editor-hands-header-right">
        <span class="editor-enemy-auto-badge">☖ 玉方（相手）持駒: 残り全駒（自動充当）</span>
      </div>
    </div>
    <div class="editor-hands-cards-row">
      ${cardsHtml}
    </div>
  `;
}

function changeEditorHandCount(code, delta) {
  playUiClickSound();
  const cur = editorHands.PLAYER[code] || 0;
  const nxt = Math.max(0, Math.min(18, cur + delta));
  editorHands.PLAYER[code] = nxt;
  editorHands.AI = calculateTsumeEnemyRemainingHands(editorBoard, editorHands.PLAYER);
  renderEditorHands();
}

function renderEditorBoard() {
  const boardEl = document.getElementById('editor-board');
  if (!boardEl) return;

  const existingCells = boardEl.querySelectorAll('.cell');
  if (existingCells.length === 81) {
    let idx = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = existingCells[idx++];
        cell.className = 'cell';
        cell.innerHTML = '';
        cell.onclick = () => onEditorCellClick(r, c);

        const piece = editorBoard[r][c];
        if (piece) {
          const pEl = document.createElement('div');
          const isPromoted = PROMOTED_PIECES.includes(piece.code);
          pEl.className = `piece ${piece.owner.toLowerCase()} ${isPromoted ? 'promoted' : ''}`;
          pEl.innerHTML = getPieceDisplayName(piece.code);
          cell.appendChild(pEl);
        }
      }
    }
  } else {
    boardEl.innerHTML = `
      <div class="board-star" id="editor-star-1"></div>
      <div class="board-star" id="editor-star-2"></div>
      <div class="board-star" id="editor-star-3"></div>
      <div class="board-star" id="editor-star-4"></div>
    `;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.onclick = () => onEditorCellClick(r, c);

        const piece = editorBoard[r][c];
        if (piece) {
          const pEl = document.createElement('div');
          const isPromoted = PROMOTED_PIECES.includes(piece.code);
          pEl.className = `piece ${piece.owner.toLowerCase()} ${isPromoted ? 'promoted' : ''}`;
          pEl.innerHTML = getPieceDisplayName(piece.code);
          cell.appendChild(pEl);
        }
        boardEl.appendChild(cell);
      }
    }
  }
  syncBoardPieceScale();
}

function onEditorCellClick(r, c) {
  if (!isTsumeEditorActive) return;
  playPieceSound();

  if (editorSelectedPalette === 'ERASER') {
    editorBoard[r][c] = null;
  } else if (editorSelectedPalette) {
    editorBoard[r][c] = {
      code: editorSelectedPalette.code,
      owner: editorSelectedPalette.owner
    };
  } else {
    if (editorBoard[r][c]) {
      editorBoard[r][c] = null;
    }
  }
  editorHands.AI = calculateTsumeEnemyRemainingHands(editorBoard, editorHands.PLAYER);
  renderEditorBoard();
}

function renderEditorSourceTags() {
  const strip = document.getElementById('editor-source-tags-strip');
  if (!strip) return;
  strip.innerHTML = '';

  let hist = [];
  try {
    hist = JSON.parse(localStorage.getItem('shogi_tsumeshogi_source_history') || '[]');
  } catch (e) { hist = []; }

  const defaults = ['3手詰ハンドブック', 'ゼロから始める将棋研究所', '日本将棋連盟公式', '実戦詰将棋'];
  const allTags = Array.from(new Set([...hist, ...defaults])).slice(0, 6);

  allTags.forEach(tag => {
    const btn = document.createElement('button');
    btn.className = 'editor-tag-quick-btn';
    btn.textContent = tag;
    btn.onclick = () => setEditorSourceText(tag);
    strip.appendChild(btn);
  });
}

function setEditorSourceText(txt) {
  playUiClickSound();
  const input = document.getElementById('editor-source-input');
  if (input) input.value = txt;
}

function toggleEditorKifuArea() {
  playUiClickSound();
  const collapse = document.getElementById('editor-kifu-collapse-body');
  if (!collapse) return;
  const isHidden = (collapse.style.display === 'none');
  collapse.style.display = isHidden ? 'flex' : 'none';
}

/* =========================================================
   【短手数全幅詰将棋探索AI ＆ 棋譜パーサー ＆ Gemini連携】
   ========================================================= */
function solveTsumeLocally(bd, hd, maxSteps) {
  function search(currentBd, currentHd, remSteps, isAttackerTurn) {
    if (isAttackerTurn) {
      if (remSteps <= 0) return null;
      const legals = getLegalMoves('PLAYER', false, true, currentBd, currentHd);

      for (const m of legals) {
        const undo = makeMove(m, currentBd, currentHd);
        const givesCheck = isCheckState('AI', currentBd);
        if (!givesCheck) {
          unmakeMove(undo, currentBd, currentHd);
          continue;
        }

        let defenderLegals = getLegalMoves('AI', false, false, currentBd, currentHd);
        if (defenderLegals.length === 0) {
          unmakeMove(undo, currentBd, currentHd);
          return [{ move: m, response: null, next: null }];
        }

        defenderLegals.sort((a, b) => {
          const aIsCap = (a.type === 'move' && m.to && a.to.r === m.to.r && a.to.c === m.to.c);
          const bIsCap = (b.type === 'move' && m.to && b.to.r === m.to.r && b.to.c === m.to.c);
          if (aIsCap && !bIsCap) return -1;
          if (!aIsCap && bIsCap) return 1;

          const aIsKing = (a.type === 'move' && currentBd[a.from.r][a.from.c]?.code === 'OU');
          const bIsKing = (b.type === 'move' && currentBd[b.from.r][b.from.c]?.code === 'OU');
          if (aIsKing && !bIsKing) return -1;
          if (!aIsKing && bIsKing) return 1;

          if (a.type === 'move' && b.type === 'drop') return -1;
          if (a.type === 'drop' && b.type === 'move') return 1;
          return 0;
        });

        // 1手詰において玉の逃げ道がなく合駒しかない局面の無駄合い確定処理
        if (remSteps === 1 && defenderLegals.every(d => d.type === 'drop')) {
          let allDropsMated = true;
          for (const d of defenderLegals) {
            const dUndo = makeMove(d, currentBd, currentHd);
            const attackerReplies = getLegalMoves('PLAYER', true, true, currentBd, currentHd);
            const canCapAndMate = attackerReplies.some(rep => {
              if (rep.to.r === d.to.r && rep.to.c === d.to.c) {
                const repUndo = makeMove(rep, currentBd, currentHd);
                const stillCheck = isCheckState('AI', currentBd);
                const nextDefLegals = getLegalMoves('AI', false, false, currentBd, currentHd);
                unmakeMove(repUndo, currentBd, currentHd);
                return stillCheck && nextDefLegals.length === 0;
              }
              return false;
            });
            unmakeMove(dUndo, currentBd, currentHd);
            if (!canCapAndMate) {
              allDropsMated = false;
              break;
            }
          }
          if (allDropsMated) {
            unmakeMove(undo, currentBd, currentHd);
            return [{ move: m, response: null, next: null }];
          }
        }

        if (remSteps > 1) {
          let allResponsesMated = true;
          let matchedResponseNodes = [];

          for (const resp of defenderLegals) {
            const respUndo = makeMove(resp, currentBd, currentHd);
            const subSolution = search(currentBd, currentHd, remSteps - 2, true);
            unmakeMove(respUndo, currentBd, currentHd);

            if (!subSolution) {
              allResponsesMated = false;
              break;
            } else {
              matchedResponseNodes.push({ resp, subSolution });
            }
          }

          if (allResponsesMated && matchedResponseNodes.length > 0) {
            unmakeMove(undo, currentBd, currentHd);
            const primaryResp = matchedResponseNodes[0];
            const resultNode = {
              move: m,
              response: primaryResp.resp,
              next: primaryResp.subSolution
            };
            return [resultNode];
          }
        }

        unmakeMove(undo, currentBd, currentHd);
      }
      return null;
    }
    return null;
  }

  const workBd = cloneBoardState(bd);
  const workPlayerHd = JSON.parse(JSON.stringify(hd.PLAYER || {}));
  const workHd = {
    PLAYER: workPlayerHd,
    AI: calculateTsumeEnemyRemainingHands(workBd, workPlayerHd)
  };

  return search(workBd, workHd, maxSteps, true);
}

/**
 * 【共通パイプライン】正解手順確定後の動的解説・軍師ヒント自動生成およびGemini兵法調律
 */
async function generateTsumeHintAndExplanation(cleanKifuMoves, targetSteps, currentBoard, currentHands) {
  const explTa = document.getElementById('editor-expl-textarea');
  const hintInput = document.getElementById('editor-hint-input');
  const prevBox = document.getElementById('editor-solution-preview');

  const kifuSummary = cleanKifuMoves.join(' ');
  const firstMoveTxt = cleanKifuMoves[0] || '';
  
  let defaultExpl = '';
  let defaultHint = '';

  if (targetSteps === 1) {
    defaultExpl = `【正解手順】初手${kifuSummary}まで、1手詰。急所への的確な一撃により敵玉の退路を完全に断ち、一撃で討ち取ります。`;
    defaultHint = `敵玉の逃げ道を塞ぎ、一撃で詰める急所に駒を放て！`;
  } else if (targetSteps === 3) {
    const respMove = cleanKifuMoves[1] || '';
    const finishMove = cleanKifuMoves[2] || '';
    defaultExpl = `【正解手順】${kifuSummary}まで、3手詰。初手${firstMoveTxt}の攻めに対し、相手が${respMove}と応じても${finishMove}と迫り鮮やかに詰みとなります。`;
    defaultHint = `初手で敵玉を釣り出し、3手目の決め手で仕留める筋を見極めよ！`;
  } else {
    defaultExpl = `【正解手順】${kifuSummary}まで、${targetSteps}手詰。正確な王手の連続により敵玉を包囲して討ち取ります。`;
    defaultHint = `敵玉に逃走の隙を与えず、最短手順で包囲網を完成させよ！`;
  }

  let geminiModelNotice = '';
  if (window.VOICEVOX_ENGINE && typeof window.VOICEVOX_ENGINE.askGeminiTsumeSolution === 'function') {
    const apiKey = window.VOICEVOX_ENGINE.getStoredGeminiApiKey();
    if (apiKey) {
      if (prevBox) {
        prevBox.innerHTML = `✔ <b>正解手順確定：${kifuSummary}</b><br>⏳ Gemini兵法軍師がこの手順専用の解説・ヒントを執筆中…`;
      }
      const boardInfo = generateBoardDescriptionForAI(currentBoard, currentHands);
      
      const prompt = `あなたは将棋の専属軍師（プロ棋士・詰将棋作家）です。
以下の詰将棋の正解手順が【${kifuSummary}】（${targetSteps}手詰）として確定しました。

【盤面状況】
・手数区分: ${targetSteps}手詰
・正解手順: ${kifuSummary}
・自軍の盤上駒: ${boardInfo.playerDesc}
・自軍の持ち駒: ${boardInfo.handDesc}
・敵軍（玉方）の盤上駒: ${boardInfo.aiDesc}

【厳格な遵守事項】
1. 他の詰将棋問題の内容、架空の応手や変化、一般的な定型文は絶対に混ぜないでください。
2. 必ず上記の正解手順【${kifuSummary}】と盤面情報「のみ」に基づいて、納得感のある情感豊かな「兵法解説（explanation）」と、解く際の「軍師ヒント（hint）」を執筆してください。
3. 手数が1手詰の場合は、敵の応手や変化手順は存在しないため、初手の一撃の急所のみを明快に解説してください。
4. 手数が3手詰以上の場合は、手順中の初手と玉方の応手、トドメの決め手について触れてください。
5. 出力は以下のJSON形式のみとし、前置き・挨拶・マークダウン記法は一切含めないでください。

{"hint":"${defaultHint}","explanation":"${defaultExpl}"}`;

      try {
        const gRes = await window.VOICEVOX_ENGINE.askGeminiTsumeSolution(prompt);
        if (gRes && gRes.success && gRes.text) {
          let cleanJson = gRes.text.replace(/```json/gi, '').replace(/```/g, '').trim();
          const fBr = cleanJson.indexOf('{');
          const lBr = cleanJson.lastIndexOf('}');
          if (fBr !== -1 && lBr !== -1) {
            const pObj = JSON.parse(cleanJson.slice(fBr, lBr + 1));
            if (pObj.explanation && typeof pObj.explanation === 'string' && pObj.explanation.trim()) {
              defaultExpl = pObj.explanation.trim();
            }
            if (pObj.hint && typeof pObj.hint === 'string' && pObj.hint.trim()) {
              defaultHint = pObj.hint.trim();
            }
            geminiModelNotice = `<br><span style="font-size:9px; color:#c4e8c5;">✨ 兵法解説調律: Gemini (${gRes.modelUsed})</span>`;
          }
        }
      } catch (e) {}
    }
  }

  if (explTa) explTa.value = defaultExpl;
  if (hintInput) hintInput.value = defaultHint;

  if (prevBox) {
    prevBox.style.color = '#81c784';
    prevBox.style.borderColor = '#81c784';
    prevBox.innerHTML = `🎉 <b>正解・解説の確定完了！</b>（${targetSteps}手詰）<br>手順: <b>${kifuSummary}</b> まで${geminiModelNotice}`;
  }
}

async function parseEditorKifuText() {
  playUiClickSound();
  const ta = document.getElementById('editor-kifu-textarea');
  const prevBox = document.getElementById('editor-solution-preview');
  if (!ta || !prevBox) return;

  const raw = ta.value.trim();
  if (!raw) {
    triggerCutin('棋譜テキストが空でござる！', true);
    return;
  }

  prevBox.style.display = 'block';
  prevBox.style.borderColor = '#ffd700';
  prevBox.innerHTML = '⏳ 貼り付けられた棋譜テキストを構文解析中…';

  const tree = buildSolutionTreeFromKifuString(raw, editorBoard, editorHands);
  if (tree) {
    editorGeneratedSolution = tree.solution;
    editorSteps = tree.steps;
    setEditorSteps(editorSteps);

    triggerCutin('棋譜の取り込みに成功いたし候！', false);

    const cleanMoves = [];
    if (tree.solution[0]) {
      cleanMoves.push((typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(tree.solution[0].move, 0).replace(/[☗☖]/g, '▲') : '');
      if (tree.solution[0].response) {
        cleanMoves.push((typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(tree.solution[0].response, 1).replace(/[☗☖]/g, '△') : '');
        if (tree.solution[0].next && tree.solution[0].next[0]) {
          cleanMoves.push((typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(tree.solution[0].next[0].move, 2).replace(/[☗☖]/g, '▲') : '');
          if (tree.solution[0].next[0].response) {
            cleanMoves.push((typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(tree.solution[0].next[0].response, 3).replace(/[☗☖]/g, '△') : '');
            if (tree.solution[0].next[0].next && tree.solution[0].next[0].next[0]) {
              cleanMoves.push((typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(tree.solution[0].next[0].next[0].move, 4).replace(/[☗☖]/g, '▲') : '');
            }
          }
        }
      }
    }

    const filteredMoves = cleanMoves.filter(Boolean);
    const kifuSummaryList = (filteredMoves.length > 0) ? filteredMoves : [raw];

    await generateTsumeHintAndExplanation(kifuSummaryList, editorSteps, editorBoard, editorHands);
  } else {
    prevBox.style.display = 'block';
    prevBox.style.borderColor = '#ff5252';
    prevBox.style.color = '#ff8888';
    prevBox.innerHTML = `⚠️ 解析失敗。盤面や持ち駒と合致しているか確認されよ。`;
  }
}

/**
 * 棋譜テキストから汎用的に正解木を構築（読点・カンマ・全角空白・「まで」完全正規化版）
 */
function buildSolutionTreeFromKifuString(kifuStr, baseBd, baseHd) {
  if (!kifuStr) return null;

  // 読点「、」やカンマ「,」、末尾の「まで」「終了」等を完全に除去・正規化
  let cleanStr = kifuStr
    .replace(/[、,，]/g, ' ')
    .replace(/(?:まで.*|までの.*|詰み.*|終了.*)$/iu, '')
    .trim();

  const rawTokens = cleanStr
    .replace(/[▲△☗☖]/g, ' ')
    .replace(/[\r\n\t　]+/g, ' ')
    .trim()
    .split(/\s+/);

  const tokens = rawTokens.filter(tok => {
    if (!tok) return false;
    const firstChar = tok[0];
    return /[1-9１-９同]/.test(firstChar);
  });

  if (tokens.length === 0) return null;

  try {
    const parsedMoves = [];
    const workBd = cloneBoardState(baseBd);
    const workPlayerHd = JSON.parse(JSON.stringify(baseHd.PLAYER || {}));
    const workHd = {
      PLAYER: workPlayerHd,
      AI: calculateTsumeEnemyRemainingHands(workBd, workPlayerHd)
    };

    tokens.forEach((tok, idx) => {
      const isAttacker = (idx % 2 === 0);
      const owner = isAttacker ? 'PLAYER' : 'AI';
      const m = parseSingleMoveText(tok, owner, workBd, workHd, parsedMoves[idx - 1]);
      if (!m) throw new Error(`指し手「${tok}」の合法手照合に失敗`);
      makeMove(m, workBd, workHd);
      parsedMoves.push(m);
    });

    let tree = null;
    if (parsedMoves.length === 1) {
      tree = [{ move: parsedMoves[0], response: null, next: null }];
    } else if (parsedMoves.length === 3) {
      tree = [{
        move: parsedMoves[0],
        response: parsedMoves[1],
        next: [{ move: parsedMoves[2], response: null, next: null }]
      }];
    } else if (parsedMoves.length === 5) {
      tree = [{
        move: parsedMoves[0],
        response: parsedMoves[1],
        next: [{
          move: parsedMoves[2],
          response: parsedMoves[3],
          next: [{ move: parsedMoves[4], response: null, next: null }]
        }]
      }];
    } else if (parsedMoves.length % 2 === 1) {
      let curr = [{ move: parsedMoves[parsedMoves.length - 1], response: null, next: null }];
      for (let i = parsedMoves.length - 3; i >= 0; i -= 2) {
        curr = [{
          move: parsedMoves[i],
          response: parsedMoves[i + 1],
          next: curr
        }];
      }
      tree = curr;
    }

    if (tree) {
      return { solution: tree, steps: parsedMoves.length };
    }
  } catch (err) {
    return null;
  }
  return null;
}

/**
 * 単一指し手テキストの完全汎用構文解析（「打」省略推論・「成/不成」表記揺れ完全吸収）
 */
function parseSingleMoveText(txt, owner, currentBd, currentHd, prevMove) {
  const numMap = { '１': 1, '２': 2, '３': 3, '４': 4, '５': 5, '６': 6, '７': 7, '８': 8, '９': 9, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9 };
  const kanjiRowMap = { '一': 0, '二': 1, '三': 2, '四': 3, '五': 4, '六': 5, '七': 6, '八': 7, '九': 8, '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5, '7': 6, '8': 7, '9': 8 };

  let targetR = -1, targetC = -1;
  let cleanTxt = txt.trim().replace(/[、,，]/g, '');

  if (cleanTxt.startsWith('同')) {
    if (!prevMove || !prevMove.to) return null;
    targetR = prevMove.to.r;
    targetC = prevMove.to.c;
    cleanTxt = cleanTxt.replace(/^同[\s　]*/, '');
  } else {
    const colChar = cleanTxt[0];
    const rowChar = cleanTxt[1];
    const cVal = numMap[colChar];
    const rVal = kanjiRowMap[rowChar];
    if (typeof cVal !== 'number' || typeof rVal !== 'number') return null;
    targetC = 9 - cVal;
    targetR = rVal;
    cleanTxt = cleanTxt.slice(2);
  }

  const explicitDrop = cleanTxt.includes('打');
  const explicitPromote = cleanTxt.includes('成') && !cleanTxt.includes('不成');
  const explicitUnpromote = cleanTxt.includes('不成');

  let pieceCode = 'FU';
  for (const c in KIF_PIECE_NAMES) {
    if (cleanTxt.includes(KIF_PIECE_NAMES[c])) {
      pieceCode = c;
      break;
    }
  }

  const legals = getLegalMoves(owner, false, false, currentBd, currentHd);
  const candidates = legals.filter(m => {
    if (m.to.r !== targetR || m.to.c !== targetC) return false;
    if (m.code !== pieceCode) return false;
    return true;
  });

  if (candidates.length === 0) return null;

  if (explicitDrop) {
    return candidates.find(m => m.type === 'drop') || null;
  }

  const boardMoves = candidates.filter(m => m.type === 'move');

  if (boardMoves.length > 0) {
    if (explicitPromote) {
      return boardMoves.find(m => m.promote === true) || null;
    }
    if (explicitUnpromote) {
      return boardMoves.find(m => m.promote === false) || null;
    }
    const promMove = boardMoves.find(m => m.promote === true);
    if (promMove) return promMove;
    return boardMoves[0];
  } else {
    return candidates.find(m => m.type === 'drop') || null;
  }
}

function generateBoardDescriptionForAI(bd, hd) {
  const fileChars = ['９','８','７','６','５','４','３','２','１'];
  const rankChars = ['一','二','三','四','五','六','七','八','九'];
  
  let playerPieces = [];
  let aiPieces = [];

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const p = bd[r][c];
      if (!p) continue;
      const coord = `${fileChars[c]}${rankChars[r]}`;
      const name = PIECES[p.code] || p.code;
      if (p.owner === 'PLAYER') {
        playerPieces.push(`${coord}${name}`);
      } else {
        aiPieces.push(`${coord}${name}`);
      }
    }
  }

  const playerHandsList = [];
  for (const code in (hd.PLAYER || {})) {
    const cnt = hd.PLAYER[code];
    if (cnt > 0) playerHandsList.push(`${PIECES[code]}${cnt}枚`);
  }

  return {
    playerDesc: playerPieces.join('、') || 'なし',
    aiDesc: aiPieces.join('、') || 'なし',
    handDesc: playerHandsList.join('、') || 'なし'
  };
}

async function runEditorAiSolve() {
  playUiClickSound();
  const prevBox = document.getElementById('editor-solution-preview');
  if (prevBox) {
    prevBox.style.display = 'block';
    prevBox.style.borderColor = '#ffd700';
    prevBox.innerHTML = '⏳ 盤面を探索中… 将棋王内蔵確定ソルバーが玉方全駒ルールに基づき計算中…';
  }

  const explTa = document.getElementById('editor-expl-textarea');
  const hintInput = document.getElementById('editor-hint-input');
  if (explTa) explTa.value = '';
  if (hintInput) hintInput.value = '';

  const aiKing = findKing('AI', editorBoard);
  if (!aiKing) {
    if (prevBox) {
      prevBox.style.color = '#ff8888';
      prevBox.style.borderColor = '#ff5252';
      prevBox.innerHTML = '⚠️ 敵将の王（玉）が盤上に配置されておりませぬ！';
    }
    triggerCutin('敵の玉将を配置されよ', true);
    return;
  }

  const targetSteps = editorSteps || 1;

  setTimeout(async () => {
    const solution = solveTsumeLocally(editorBoard, editorHands, targetSteps);
    if (!solution) {
      if (prevBox) {
        prevBox.style.color = '#ff8888';
        prevBox.style.borderColor = '#ff5252';
        prevBox.innerHTML = `⚠️ 【${targetSteps}手詰】の詰みが見つかりませんでした。<br>・王手が続いているか、玉の逃げ道が空いていないかご確認ください。<br>・または「棋譜テキストを手動で貼り付ける」より本の手順を直接指定してください。`;
      }
      triggerCutin('不詰み、または指定手数をオーバー仕候', true);
      return;
    }

    editorGeneratedSolution = solution;

    let cleanKifuMoves = [];
    if (solution[0]) {
      const m1 = (typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(solution[0].move, 0).replace(/[☗☖]/g, '▲') : '';
      cleanKifuMoves.push(m1);
      if (solution[0].response) {
        const m2 = (typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(solution[0].response, 1).replace(/[☗☖]/g, '△') : '';
        cleanKifuMoves.push(m2);
        if (solution[0].next && solution[0].next[0]) {
          const m3 = (typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(solution[0].next[0].move, 2).replace(/[☗☖]/g, '▲') : '';
          cleanKifuMoves.push(m3);
          if (solution[0].next[0].response) {
            const m4 = (typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(solution[0].next[0].response, 3).replace(/[☗☖]/g, '△') : '';
            cleanKifuMoves.push(m4);
            if (solution[0].next[0].next && solution[0].next[0].next[0]) {
              const m5 = (typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(solution[0].next[0].next[0].move, 4).replace(/[☗☖]/g, '▲') : '';
              cleanKifuMoves.push(m5);
            }
          }
        }
      }
    }

    triggerCutin(`解析成功！ 【${cleanKifuMoves.join(' ')}】の手順を確定！`, false);

    await generateTsumeHintAndExplanation(cleanKifuMoves, targetSteps, editorBoard, editorHands);
  }, 100);
}

function saveEditorCustomProblem() {
  playUiClickSound();
  if (!editorGeneratedSolution) {
    triggerCutin('先に「AI自動解析」または「棋譜取り込み」で正解を定めてください', true);
    return;
  }

  const aiKing = findKing('AI', editorBoard);
  if (!aiKing) {
    triggerCutin('敵の玉将が配置されておりませぬ！', true);
    return;
  }

  const titleInput = document.getElementById('editor-title-input');
  const srcInput = document.getElementById('editor-source-input');
  const numInput = document.getElementById('editor-num-input');
  const hintInput = document.getElementById('editor-hint-input');
  const explTa = document.getElementById('editor-expl-textarea');

  let sourceName = (srcInput && srcInput.value.trim()) ? srcInput.value.trim() : '編纂問題集';
  
  let hist = [];
  try { hist = JSON.parse(localStorage.getItem('shogi_tsumeshogi_source_history') || '[]'); } catch (e) { hist = []; }
  hist = Array.from(new Set([sourceName, ...hist])).slice(0, 10);
  try { localStorage.setItem('shogi_tsumeshogi_source_history', JSON.stringify(hist)); } catch (e) {}

  let orderNum = 1;
  if (numInput && numInput.value.trim()) {
    orderNum = parseInt(numInput.value.trim(), 10) || 1;
  } else {
    const allProbs = getAllTsumeProblemsList();
    const sameSrc = allProbs.filter(p => (p.source || '編纂問題集') === sourceName && p.id !== editingProblemId);
    orderNum = sameSrc.length + 1;
  }

  let finalTitle = '';
  if (titleInput && titleInput.value.trim()) {
    finalTitle = titleInput.value.trim();
  } else {
    finalTitle = `第${orderNum}問`;
  }

  let finalHint = '';
  if (hintInput && hintInput.value.trim()) {
    finalHint = hintInput.value.trim();
  } else {
    const firstMove = editorGeneratedSolution[0]?.move;
    const pieceName = KIF_PIECE_NAMES[firstMove?.code || 'FU'] || '駒';
    finalHint = `${pieceName}の利きを活かして敵玉を包囲せよ！`;
  }

  let finalExpl = '';
  if (explTa && explTa.value.trim()) {
    finalExpl = explTa.value.trim();
  } else {
    const firstMove = editorGeneratedSolution[0]?.move;
    const firstMoveTxt = firstMove ? ((typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(firstMove, 0).replace(/[☗☖]/g, '▲') : '') : '';
    finalExpl = `初手${firstMoveTxt}により敵玉の退路を封鎖して討ち取ります。`;
  }

  const probId = editingProblemId || `custom_${Date.now()}_${Math.floor(Math.random()*1000)}`;

  const problemObj = {
    id: probId,
    steps: editorSteps,
    category: editorSteps,
    source: sourceName,
    orderNum: orderNum,
    title: finalTitle,
    board: cloneBoardState(editorBoard),
    hands: {
      PLAYER: JSON.parse(JSON.stringify(editorHands.PLAYER || {})),
      AI: calculateTsumeEnemyRemainingHands(editorBoard, editorHands.PLAYER || {})
    },
    hint: finalHint,
    explanation: finalExpl,
    solution: editorGeneratedSolution,
    isCustom: true
  };

  saveTsumeCustomProblemToStorage(problemObj);
  const actionTxt = editingProblemId ? '修正を上書き保管' : '道場に配備・登録';
  triggerCutin(`【${finalTitle}】を${actionTxt}いたし候！`, true);

  editingProblemId = null;
  currentTsumeSourceFilter = sourceName;
  currentTsumeCategory = editorSteps;
  isTsumeEditorActive = false;

  populateTsumeSourceSelect();
  backToTsumeList();
}

/* =========================================================
   【成駒選択モーダル（詰将棋 ＆ 対局共通）統合ディスパッチャー】
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  const btnPromoteYes = document.getElementById('btn-promote-yes');
  if (btnPromoteYes) {
    const origYes = btnPromoteYes.onclick;
    btnPromoteYes.onclick = (e) => {
      if (isTsumeShogiActive && pendingTsumeMove) {
        playUiClickSound();
        const promModal = document.getElementById('promote-modal');
        if (promModal) promModal.style.display = 'none';
        const m = { ...pendingTsumeMove, promote: true };
        pendingTsumeMove = null;
        applyTsumeMove(m);
        return;
      }
      if (typeof origYes === 'function') {
        origYes.call(btnPromoteYes, e);
      }
    };
  }

  const btnPromoteNo = document.getElementById('btn-promote-no');
  if (btnPromoteNo) {
    const origNo = btnPromoteNo.onclick;
    btnPromoteNo.onclick = (e) => {
      if (isTsumeShogiActive && pendingTsumeMove) {
        playUiClickSound();
        const promModal = document.getElementById('promote-modal');
        if (promModal) promModal.style.display = 'none';
        const m = { ...pendingTsumeMove, promote: false };
        pendingTsumeMove = null;
        applyTsumeMove(m);
        return;
      }
      if (typeof origNo === 'function') {
        origNo.call(btnPromoteNo, e);
      }
    };
  }
});