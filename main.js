// [稼働Ver 作業版 Rev.20] 詰将棋盤面エディタ・出典分類整列・平定印初期化・短手数AI探索・棋譜手動取込・指南高札3行化統合
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   メイン統括スクリプト (main.js)
   【将棋コアルール ＆ 対局進行 ＆ 詰将棋道場 ＆ 盤面エディタ ＆ VOICEVOX統合制御】
   ========================================================= */

/* =========================================================
   三大名盤（材質・色）着せ替えエンジン
   ========================================================= */
let currentBoardThemeIndex = 0;

function loadSavedBoardTheme() {
  try {
    const saved = localStorage.getItem('shogi_board_theme');
    if (saved) {
      const idx = BOARD_THEMES.findIndex(t => t.id === saved);
      if (idx !== -1) currentBoardThemeIndex = idx;
    }
  } catch (e) {}
  applyBoardTheme();
}

function applyBoardTheme() {
  const theme = BOARD_THEMES[currentBoardThemeIndex];
  document.body.setAttribute('data-board-theme', theme.id);
  const btn = document.getElementById('btn-theme-switch');
  if (btn) btn.innerHTML = `🏯 ${theme.name.split('・')[0]}`;
}

function cycleBoardTheme() {
  playUiClickSound();
  clearBoardSelection();
  currentBoardThemeIndex = (currentBoardThemeIndex + 1) % BOARD_THEMES.length;
  const theme = BOARD_THEMES[currentBoardThemeIndex];
  try {
    localStorage.setItem('shogi_board_theme', theme.id);
  } catch (e) {}
  applyBoardTheme();
  renderBoard();
  if (isTsumeShogiActive) renderTsumeBoard();
  if (isTsumeEditorActive) renderEditorBoard();
  triggerCutin(`名盤換装：【${theme.name}】`, false);
}

/* =========================================================
   【公式将棋記号（☗/☖）一本化エンジン：複雑なSVG描画を全廃】
   ========================================================= */
function getKomaMarkHtml(isSente, sizeType = 'normal') {
  if (isSente) {
    return `<span class="koma-symbol-sente" style="color:#ffd700; font-weight:900; margin-right:3px; display:inline-block;">☗</span>`;
  } else {
    return `<span class="koma-symbol-gote" style="color:#ffffff; font-weight:900; margin-right:3px; display:inline-block;">☖</span>`;
  }
}

/* =========================================================
   【視線誘導 ＆ 手番・思考タイマー・直前指し手管理エンジン】
   ========================================================= */
let turnStartTime = 0;
let turnTimerInterval = null;
let currentThinkingSide = 'PLAYER';
let currentThinkingName = '';

let totalTimeSpentMs = { PLAYER: 0, AI: 0 };
let movesCountBySide = { PLAYER: 0, AI: 0 };

let lastSettledMoveInfo = {
  PLAYER: null,
  AI: null
};

// 終局時の確定勝者（'PLAYER' または 'AI'、引き分けは 'DRAW'）
let settledWinnerOwner = null;

// 案C：現在再生中の棋譜読み上げPromise追跡
let currentKifuVoicePromise = Promise.resolve();

// 思考ハードタイムアウト・フェイルセーフタイマー
let aiHardTimeoutTimer = null;

function formatTimeMinutesSeconds(totalSec) {
  const m = Math.floor(totalSec / 60);
  const s = Math.floor(totalSec % 60);
  if (m === 0) return `${s}秒`;
  return `${m}分${s.toString().padStart(2, '0')}秒`;
}

function updateTurnFocus(activeTurn) {
  const pPanel = document.getElementById('player-panel');
  const aiPanel = document.getElementById('ai-panel');

  if (pPanel) pPanel.classList.remove('turn-focus-player');
  if (aiPanel) aiPanel.classList.remove('turn-focus-enemy');

  if (activeTurn === 'PLAYER') {
    if (pPanel) pPanel.classList.add('turn-focus-player');
  } else if (activeTurn === 'AI') {
    if (aiPanel) aiPanel.classList.add('turn-focus-enemy');
  }
}

function startTurnTimer(side, warlordName) {
  stopTurnTimer();
  currentThinkingSide = side;
  currentThinkingName = warlordName;
  turnStartTime = Date.now();

  const lastMoveDispId = (side === 'PLAYER') ? 'player-last-move-disp' : 'ai-last-move-disp';
  const lastMoveEl = document.getElementById(lastMoveDispId);
  if (lastMoveEl) lastMoveEl.style.display = 'none';

  updateTurnFocus(side);
  updateThinkingTimerDisplay();

  turnTimerInterval = setInterval(() => {
    updateThinkingTimerDisplay();
  }, 100);
}

function updateThinkingTimerDisplay() {
  if (isGameOver || isReviewingPast() || isTsumeShogiActive || isTsumeEditorActive) return;
  const elapsedSec = Math.max(0.1, (Date.now() - turnStartTime) / 1000).toFixed(1);
  const currentStep = getMoveCount() + 1;
  const isPlayer = (currentThinkingSide === 'PLAYER');

  const pThinkDisp = document.getElementById('player-thinking-disp');
  const aiThinkDisp = document.getElementById('ai-thinking-disp');

  if (isExhibitionActive) {
    updateExhibitionThinkingDisplay(true);
    return;
  }

  if (isPlayer) {
    if (pThinkDisp) {
      pThinkDisp.style.display = 'inline-flex';
      pThinkDisp.className = 'warlord-thinking-inline timer-gold-box';
      pThinkDisp.innerHTML = `🪭 采配 <b>${elapsedSec}秒</b>`;
    }
    if (aiThinkDisp) {
      if (lastSettledMoveInfo.AI) {
        aiThinkDisp.style.display = 'inline-flex';
        aiThinkDisp.className = 'warlord-thinking-inline timer-confirmed-box';
        const dStr = lastSettledMoveInfo.AI.targetDepth 
          ? ` (${lastSettledMoveInfo.AI.depth}/${lastSettledMoveInfo.AI.targetDepth})` 
          : ` (${lastSettledMoveInfo.AI.depth})`;
        aiThinkDisp.innerHTML = `✔ <b>${lastSettledMoveInfo.AI.timeSec}秒</b>${dStr}`;
      } else {
        aiThinkDisp.style.display = 'none';
      }
    }
  } else {
    if (aiThinkDisp) {
      aiThinkDisp.style.display = 'inline-flex';
      aiThinkDisp.className = 'warlord-thinking-inline timer-gold-box';
      const targetD = WARLORDS_DATA[currentAiLevel]?.targetDepth || 1;
      aiThinkDisp.innerHTML = `🧠 熟慮 <b>${elapsedSec}秒</b> (深さ${targetD})`;
    }
    if (pThinkDisp) {
      if (lastSettledMoveInfo.PLAYER) {
        pThinkDisp.style.display = 'inline-flex';
        pThinkDisp.className = 'warlord-thinking-inline timer-confirmed-box';
        pThinkDisp.innerHTML = `✔ <b>${lastSettledMoveInfo.PLAYER.timeSec}秒</b>`;
      } else {
        pThinkDisp.style.display = 'none';
      }
    }
  }

  const isPlayerSente = (battleStartTurn === 'PLAYER');
  if (isPlayer && !tacticsCandidates.length && !isHintThinking) {
    const pName = PLAYER_WARLORDS[currentMyWarlordId].name;
    const markHtml = getKomaMarkHtml(isPlayerSente);
    setOrderMessage({
      line1: `第${currentStep}手 ── ${markHtml} <b style="color:#ffd700;">${pName}公の手番に候</b>`,
      line2: '盤上の駒または持ち駒を選び、次の一手を指されよ！'
    }, true, 'player');
  } else if (!isPlayer) {
    const eName = WARLORDS_DATA[currentAiLevel].name;
    const markHtml = getKomaMarkHtml(!isPlayerSente);
    setOrderMessage({
      line1: `第${currentStep}手 ── ${markHtml} <b style="color:#ffe6aa;">${eName}が軍略を巡らせております…</b>`,
      line2: '敵の狙いを見定め、受けの構えを整えられよ。'
    }, false, 'enemy');
  }
}

function updateExhibitionThinkingDisplay(isThinking = true) {
  if (!isExhibitionActive) return;
  const elapsedSec = Math.max(0.1, (Date.now() - turnStartTime) / 1000).toFixed(1);
  const currentStep = getMoveCount() + 1;
  const isPlayerSide = (currentThinkingSide === 'PLAYER');
  const tagSide = isPlayerSide ? '先手' : '後手';
  
  const targetThinkingDisp = isPlayerSide
    ? document.getElementById('player-thinking-disp')
    : document.getElementById('ai-thinking-disp');
  const otherThinkingDisp = isPlayerSide
    ? document.getElementById('ai-thinking-disp')
    : document.getElementById('player-thinking-disp');

  if (otherThinkingDisp) {
    const oppSide = isPlayerSide ? 'AI' : 'PLAYER';
    if (lastSettledMoveInfo[oppSide]) {
      otherThinkingDisp.style.display = 'inline-flex';
      otherThinkingDisp.className = 'warlord-thinking-inline timer-confirmed-box';
      const dStr = lastSettledMoveInfo[oppSide].targetDepth 
        ? ` (${lastSettledMoveInfo[oppSide].depth}/${lastSettledMoveInfo[oppSide].targetDepth})` 
        : ` (${lastSettledMoveInfo[oppSide].depth})`;
      otherThinkingDisp.innerHTML = `✔ <b>${lastSettledMoveInfo[oppSide].timeSec}秒</b>${dStr}`;
    } else {
      otherThinkingDisp.style.display = 'none';
    }
  }

  const currentTargetKey = isPlayerSide ? exhibitionSenteTarget : exhibitionGoteTarget;
  const currentWarlordData = getTargetAIData(currentTargetKey);
  const isFast = (exhibitionSpeed === 'fast');
  let charTargetDepth = currentWarlordData.targetDepth || 3;
  if (isFast) charTargetDepth = Math.max(1, charTargetDepth - 1);

  if (targetThinkingDisp) {
    if (isThinking) {
      targetThinkingDisp.style.display = 'inline-flex';
      targetThinkingDisp.className = 'warlord-thinking-inline timer-gold-box';
      const pauseStatusStr = isExhibitionPaused ? ' ［⏸一時停止中］' : '';
      targetThinkingDisp.innerHTML = `🧠 熟慮 <b>${elapsedSec}秒</b> (深さ${charTargetDepth})${pauseStatusStr}`;
    } else {
      const mySide = isPlayerSide ? 'PLAYER' : 'AI';
      if (lastSettledMoveInfo[mySide]) {
        targetThinkingDisp.style.display = 'inline-flex';
        targetThinkingDisp.className = 'warlord-thinking-inline timer-confirmed-box';
        const dStr = lastSettledMoveInfo[mySide].targetDepth 
          ? ` (${lastSettledMoveInfo[mySide].depth}/${lastSettledMoveInfo[mySide].targetDepth})` 
          : ` (${lastSettledMoveInfo[mySide].depth})`;
        targetThinkingDisp.innerHTML = `✔ <b>${lastSettledMoveInfo[mySide].timeSec}秒</b>${dStr}`;
      } else {
        targetThinkingDisp.style.display = 'none';
      }
    }
  }

  const sData = getTargetAIData(exhibitionSenteTarget);
  const gData = getTargetAIData(exhibitionGoteTarget);
  const inCheck = isCheckState(turn, board);
  let commentatorLine1 = '', commentatorLine2 = '';
  const speedNotice = isFast ? '（※早指し戦につき即断即決・波乱あり）' : '';

  if (isExhibitionPaused) {
    commentatorLine1 = `第${currentStep}手 ── <b>【御前観戦 一時停止中】</b>`;
    commentatorLine2 = `「局面の呼吸を止めております。盤上を検分し、［▶ 再開］を押されよ。」`;
  } else if (inCheck) {
    commentatorLine1 = `第${currentStep}手 ── <b>【急転直下】王手の一撃が放たれましたぞ！</b>`;
    commentatorLine2 = `「本陣に迫る刃をどう凌ぐか、${currentThinkingName}の受けの妙手に刮目めされよ！」`;
  } else if (currentStep <= 12) {
    commentatorLine1 = `第${currentStep}手 ── <b>【序盤戦】両雄、堂々たる陣形構築の刻 ${speedNotice}</b>`;
    commentatorLine2 = `「${getKomaMarkHtml(true)}<b>${sData.name}</b> と ${getKomaMarkHtml(false)}<b>${gData.name}</b>、互いに隙のない布陣を敷き機を伺っております。」`;
  } else if (currentStep <= 30) {
    commentatorLine1 = `第${currentStep}手 ── <b>【中盤戦】前線にて火花散る白兵戦！</b>`;
    commentatorLine2 = `「駒の利きが交錯する天下分水嶺。${currentThinkingName}（${tagSide}）が急所を睨んでおります。」`;
  } else {
    commentatorLine1 = `第${currentStep}手 ── <b>【終盤決戦】敵玉を包囲する寄せ合い！</b>`;
    commentatorLine2 = `「一手の遅れが命取りとなる大激戦！ 一挙に勝負を決する神算の一撃や如何に！」`;
  }

  setOrderMessage({ line1: commentatorLine1, line2: commentatorLine2 }, isThinking, 'exhibition');
}

function stopTurnTimer() {
  if (turnTimerInterval) {
    clearInterval(turnTimerInterval);
    turnTimerInterval = null;
  }
}

function clearAiHardTimeout() {
  if (aiHardTimeoutTimer) {
    clearTimeout(aiHardTimeoutTimer);
    aiHardTimeoutTimer = null;
  }
}

function resumeTurnTimer() {
  if (!isGameOver && !isReviewingPast() && !isTsumeShogiActive && !isTsumeEditorActive && turn) {
    if (isExhibitionActive) {
      if (isAiThinking) {
        const isSenteTurn = (turn === 'PLAYER');
        const targetKey = isSenteTurn ? exhibitionSenteTarget : exhibitionGoteTarget;
        const targetData = getTargetAIData(targetKey);
        startTurnTimer(turn, targetData.name);
      }
    } else {
      const name = (turn === 'PLAYER') 
        ? PLAYER_WARLORDS[currentMyWarlordId].name
        : WARLORDS_DATA[currentAiLevel].name;
      startTurnTimer(turn, name);
    }
  }
}

function recordTurnTime(side, customElapsedMs = null) {
  stopTurnTimer();
  clearAiHardTimeout();
  const spentMs = (typeof customElapsedMs === 'number' && customElapsedMs > 0)
    ? customElapsedMs
    : Math.max(100, Date.now() - turnStartTime);
  totalTimeSpentMs[side] = (totalTimeSpentMs[side] || 0) + spentMs;
  movesCountBySide[side] = (movesCountBySide[side] || 0) + 1;
  const secStr = (spentMs / 1000).toFixed(1);
  return secStr;
}

/* =========================================================
   【状態管理一元化アーキテクチャ（Single Source of Truth）】
   ========================================================= */
let currentMyWarlordId = 'sanada', currentAiLevel = 1, clearedProvinces = [];
let board = [], hands = { PLAYER: {}, AI: {} }, turn = null, isGameOver = true;
let selectedPos = null, currentValidMoves = [], lastMove = null;
let hintSourceCell = null, hintTargetCell = null, pendingMove = null, isAiThinking = false, isHintThinking = false;

/* 一元管理配列：historyStates[0] は初期配置（0手目）、1手ごとに完全スナップショットを追加 */
let historyStates = [];
let reviewingIndex = -1;

function getMoveCount() {
  return Math.max(0, historyStates.length - 1);
}

function getMoveObjectsList() {
  return historyStates.slice(1).map(s => s.move).filter(Boolean);
}

function getMoveMetricsList() {
  return historyStates.slice(1).map(s => s.metrics || { timeSec: '1.0', depth: 1, targetDepth: 1 });
}

function getEvalScoresList() {
  return historyStates.map(s => s.evalScore || 0);
}

function getHashHistoryList() {
  return historyStates.map(s => s.hash);
}

function clearBoardSelection() {
  selectedPos = null;
  currentValidMoves = [];
}

/* =========================================================
   【過去合戦棋譜・完全シミュレーション再構築エンジン】
   ========================================================= */
function rebuildHistoryStatesFromMoves(moves = [], metrics = [], startTurn = 'PLAYER') {
  const rBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
  const rHands = { PLAYER: {}, AI: {} };

  rBoard[0] = [{code:'KY',owner:'AI'},{code:'KE',owner:'AI'},{code:'GI',owner:'AI'},{code:'KI',owner:'AI'},{code:'OU',owner:'AI'},{code:'KI',owner:'AI'},{code:'GI',owner:'AI'},{code:'KE',owner:'AI'},{code:'KY',owner:'AI'}];
  rBoard[1][1] = {code:'HI',owner:'AI'}; rBoard[1][7] = {code:'KA',owner:'AI'};
  for (let c = 0; c < 9; c++) rBoard[2][c] = {code:'FU',owner:'AI'};

  for (let c = 0; c < 9; c++) rBoard[6][c] = {code:'FU',owner:'PLAYER'};
  rBoard[7][1] = {code:'KA',owner:'PLAYER'}; rBoard[7][7] = {code:'HI',owner:'PLAYER'};
  rBoard[8] = [{code:'KY',owner:'PLAYER'},{code:'KE',owner:'PLAYER'},{code:'GI',owner:'PLAYER'},{code:'KI',owner:'PLAYER'},{code:'OU',owner:'PLAYER'},{code:'KI',owner:'PLAYER'},{code:'GI',owner:'PLAYER'},{code:'KE',owner:'PLAYER'},{code:'KY',owner:'PLAYER'}];

  const states = [];
  let curTurn = startTurn;

  states.push({
    step: 0,
    board: cloneBoardState(rBoard),
    hands: JSON.parse(JSON.stringify(rHands)),
    turn: curTurn,
    hash: getBoardHash(rBoard, rHands, curTurn),
    inCheck: false,
    move: null,
    metrics: { timeSec: '0.0', depth: 0, targetDepth: 0 },
    pPct: 50,
    aiPct: 50,
    evalScore: 0,
    pLossPct: 0,
    aiLossPct: 0
  });

  moves.forEach((m, idx) => {
    if (m.type === 'drop') {
      rHands[m.owner][m.code]--;
      rBoard[m.to.r][m.to.c] = { code: m.code, owner: m.owner };
    } else {
      const fp = rBoard[m.from.r][m.from.c], tp = rBoard[m.to.r][m.to.c];
      if (tp && tp.code !== 'OU') {
        const raw = UNPROMOTE_MAP[tp.code];
        rHands[m.owner][raw] = (rHands[m.owner][raw] || 0) + 1;
      }
      if (m.promote) fp.code = PROMOTE_MAP[fp.code];
      rBoard[m.to.r][m.to.c] = fp;
      rBoard[m.from.r][m.from.c] = null;
    }

    const nextTurn = (m.owner === 'PLAYER') ? 'AI' : 'PLAYER';
    curTurn = nextTurn;

    const currentStepNum = idx + 1;
    const { pPct, aiPct, pLossPct, aiLossPct } = calculateTroopsPercentages(rBoard, rHands, currentStepNum);
    const evalScore = pPct - aiPct;
    const hash = getBoardHash(rBoard, rHands, nextTurn);
    const inCheck = isCheckState(nextTurn, rBoard);
    const metric = metrics[idx] || { timeSec: '1.0', depth: 1, targetDepth: 1 };

    states.push({
      step: currentStepNum,
      board: cloneBoardState(rBoard),
      hands: JSON.parse(JSON.stringify(rHands)),
      turn: nextTurn,
      hash: hash,
      inCheck: inCheck,
      move: m,
      metrics: metric,
      pPct: pPct,
      aiPct: aiPct,
      evalScore: evalScore,
      pLossPct: pLossPct,
      aiLossPct: aiLossPct
    });
  });

  return states;
}

let hintUsedCount = 0, awakenedHintCount = 0, battleStartTurn = 'PLAYER';
let tacticsCandidates = [], currentTacticIndex = 0, isCurrentHintAwakened = false;

let autoReplayTimer = null, isAutoReplaying = false;
const REPLAY_SPEEDS = [1500, 750, 350], REPLAY_SPEED_LABELS = ['1x', '2x', '4x'];
let replaySpeedIndex = 0;

let isPastReplayActive = false, savedActiveBattle = null;
let isExhibitionActive = false, exhibitionTimer = null, exhibitionSpeed = 'normal';
const EXHIBITION_DELAYS = { normal: 1200, fast: 650 };
const EXHIBITION_TIME_LIMITS = { normal: 8500, fast: 2500 };

let exhibitionSenteTarget = 'sanada', exhibitionGoteTarget = 'lvl_10';
let exhibitionMobileCurrentTab = 'sente';
let exhibitionAchievedDepth = 1, exhibitionTargetDepth = 3, exhibitionTotalNodes = 0;

let isExhibitionPaused = false;
let pendingExhibitionMove = null;

let isPieceAnimating = false, currentHistoryTab = 'player';
let isFurigomaRunning = false;

/* =========================================================
   思考エンジン Worker初期化
   ========================================================= */
let aiWorker = null;
function initAiWorker() {
  if (aiWorker) {
    try { aiWorker.terminate(); } catch (e) {}
    aiWorker = null;
  }
  try {
    aiWorker = new Worker('shogi_worker.js');
    aiWorker.onmessage = onWorkerMessage;
  } catch (err) {
    aiWorker = null;
  }
}
initAiWorker();

let externalAiWorker = null;
function initExternalAiWorker() {
  if (externalAiWorker) {
    try { externalAiWorker.terminate(); } catch (e) {}
    externalAiWorker = null;
  }
  try {
    externalAiWorker = new Worker('external_ai.js');
    externalAiWorker.onmessage = handleExternalWorkerMessage;
  } catch (e) {
    externalAiWorker = null;
  }
}
initExternalAiWorker();

function formatOfficialKifuMove(m, idx, isKifFile = false) {
  if (!m) return '';
  const isSenteMove = (m.owner === (battleStartTurn === 'PLAYER' ? 'PLAYER' : 'AI'));
  const markChar = isSenteMove ? '☗' : '☖';
  
  const rawCode = m.code || 'FU';
  const pieceName = KIF_PIECE_NAMES[rawCode] || '歩';

  let isSameSquare = false;
  const moveList = getMoveObjectsList();
  if (idx > 0 && moveList[idx - 1]) {
    const prev = moveList[idx - 1];
    if (prev.to.r === m.to.r && prev.to.c === m.to.c) isSameSquare = true;
  }

  let squareTxt = '';
  if (isSameSquare) {
    squareTxt = '同　';
  } else {
    const fileTxt = ZENKAKU_NUMS[8 - m.to.c];
    const rankTxt = KANJI_NUMS[m.to.r];
    squareTxt = `${fileTxt}${rankTxt}`;
  }

  let actionTxt = '';
  if (m.type === 'drop') {
    actionTxt = `${pieceName}打`;
  } else {
    const fromCoord = `(${9 - m.from.c}${m.from.r + 1})`;
    if (m.promote) {
      actionTxt = `${pieceName}成${fromCoord}`;
    } else {
      const canP = PROMOTE_MAP[rawCode] && (m.owner === 'AI' ? (m.from.r >= 6 || m.to.r >= 6) : (m.from.r <= 2 || m.to.r <= 2));
      const unpromStr = canP ? '不成' : '';
      actionTxt = `${pieceName}${unpromStr}${fromCoord}`;
    }
  }

  if (isKifFile) return `${squareTxt}${actionTxt}`;
  return `${markChar}${squareTxt}${actionTxt}`;
}

/* =========================================================
   【最下部コマンドバー：フェーズ連動スマート切替】
   ========================================================= */
function updateButtonStates() {
  const isPlayingBattle = !isGameOver && !isReviewingPast() && !isExhibitionActive && !isTsumeShogiActive && !isTsumeEditorActive;
  const isStandby = isGameOver && !isReviewingPast() && !isExhibitionActive && !isTsumeShogiActive && !isTsumeEditorActive;

  const grpStandby = document.getElementById('cmd-group-standby');
  const grpPlaying = document.getElementById('cmd-group-playing');
  if (grpStandby && grpPlaying) {
    if (isPlayingBattle) {
      grpStandby.style.display = 'none';
      grpPlaying.style.display = 'grid';
    } else {
      grpStandby.style.display = 'grid';
      grpPlaying.style.display = 'none';
    }
  }

  const saveBattleBtn = document.getElementById('btn-save-battle-inline');
  if (saveBattleBtn) {
    saveBattleBtn.style.display = isPlayingBattle ? 'inline-block' : 'none';
  }

  const furigomaBtn = document.getElementById('furigoma-btn');
  if (furigomaBtn) furigomaBtn.disabled = !isStandby || isFurigomaRunning;

  const conquestCmdBtn = document.getElementById('btn-cmd-conquest');
  if (conquestCmdBtn) conquestCmdBtn.disabled = !isStandby;

  const exhBtn = document.getElementById('btn-cmd-exhibition');
  if (exhBtn) exhBtn.disabled = !isStandby;

  const hintBtn = document.getElementById('btn-master-hint');
  if (hintBtn) {
    if (isHintThinking) {
      hintBtn.disabled = true;
      hintBtn.textContent = '⏳ 策を思案中…';
    } else {
      hintBtn.disabled = !(isPlayingBattle && turn === 'PLAYER' && !isAiThinking);
      if (!hintBtn.classList.contains('awakened')) {
        hintBtn.textContent = '💡 軍師進言';
      }
    }
  }

  const undoBtn = document.getElementById('btn-cmd-undo');
  if (undoBtn) undoBtn.disabled = !(isPlayingBattle && turn === 'PLAYER' && getMoveCount() > 0 && !isAiThinking && !isHintThinking);

  const surrenderBtn = document.getElementById('btn-cmd-surrender');
  if (surrenderBtn) surrenderBtn.disabled = (!isPlayingBattle || isHintThinking);

  const enemyChangeBtn = document.getElementById('btn-enemy-change');
  const playerChangeBtn = document.getElementById('btn-player-change');
  if (enemyChangeBtn) enemyChangeBtn.style.display = isExhibitionActive ? 'none' : 'inline-flex';
  if (playerChangeBtn) playerChangeBtn.style.display = isExhibitionActive ? 'none' : 'inline-flex';
  if (enemyChangeBtn) enemyChangeBtn.disabled = !isStandby;
  if (playerChangeBtn) playerChangeBtn.disabled = !isStandby;

  const conquestConfirmBtn = document.getElementById('btn-conquest-confirm');
  const conquestPlayerLinkBtn = document.getElementById('btn-conquest-player-link');
  const playerWarlordConfirmBtn = document.getElementById('btn-player-warlord-confirm');
  if (conquestConfirmBtn) conquestConfirmBtn.disabled = !isStandby;
  if (conquestPlayerLinkBtn) conquestPlayerLinkBtn.disabled = !isStandby;
  if (playerWarlordConfirmBtn) playerWarlordConfirmBtn.disabled = !isStandby;
}

/* =========================================================
   【盤面武将パネル・駒台 先後ラベル更新】
   ========================================================= */
function updateTurnLabels() {
  const pDock = document.getElementById('player-dock-label');
  const aiDock = document.getElementById('ai-dock-label');
  const pNameEl = document.getElementById('player-name-disp');
  const aiNameEl = document.getElementById('ai-name-disp');

  if (isExhibitionActive) {
    const sData = getTargetAIData(exhibitionSenteTarget);
    const gData = getTargetAIData(exhibitionGoteTarget);
    const senteIcon = getKomaMarkHtml(true);
    const goteIcon = getKomaMarkHtml(false);
    if (pDock) pDock.innerHTML = `${senteIcon}先手陣`;
    if (aiDock) aiDock.innerHTML = `${goteIcon}後手陣`;
    if (pNameEl) pNameEl.innerHTML = `${senteIcon}${getWarlordDisplayNameHtml(sData)}`;
    if (aiNameEl) aiNameEl.innerHTML = `${goteIcon}${getWarlordDisplayNameHtml(gData)}`;
    updateStrategistUI();
    return;
  }

  const p = PLAYER_WARLORDS[currentMyWarlordId] || PLAYER_WARLORDS['sanada'];
  const w = WARLORDS_DATA[currentAiLevel] || WARLORDS_DATA[1];
  const isPlayerSente = (battleStartTurn === 'PLAYER');

  const pIcon = getKomaMarkHtml(isPlayerSente);
  const aiIcon = getKomaMarkHtml(!isPlayerSente);

  if (pDock) pDock.innerHTML = `${pIcon}自駒`;
  if (aiDock) aiDock.innerHTML = `${aiIcon}敵駒`;
  if (pNameEl) pNameEl.innerHTML = `${pIcon}${p.name}`;
  if (aiNameEl) aiNameEl.innerHTML = `${aiIcon}${w.name}`;
  updateStrategistUI();
}

function clearWarlordResultPlaques() {
  const pPlaque = document.getElementById('player-result-plaque');
  const aiPlaque = document.getElementById('ai-result-plaque');
  const pPanel = document.getElementById('player-panel');
  const aiPanel = document.getElementById('ai-panel');

  if (pPlaque) { pPlaque.style.display = 'none'; pPlaque.className = 'warlord-result-plaque'; }
  if (aiPlaque) { aiPlaque.style.display = 'none'; aiPlaque.className = 'warlord-result-plaque'; }
  if (pPanel) { pPanel.classList.remove('is-victor', 'is-vanquished'); }
  if (aiPanel) { aiPanel.classList.remove('is-victor', 'is-vanquished'); }
}

function showWarlordResultPlaque(winnerSide) {
  clearWarlordResultPlaques();
  settledWinnerOwner = winnerSide;
  const pPlaque = document.getElementById('player-result-plaque');
  const aiPlaque = document.getElementById('ai-result-plaque');
  const pPanel = document.getElementById('player-panel');
  const aiPanel = document.getElementById('ai-panel');

  const winTxt = isExhibitionActive ? '【勝者】' : '【大勝利】';
  const loseTxt = isExhibitionActive ? '【敗者】' : '【本陣陥落】';

  if (winnerSide === 'PLAYER') {
    if (pPlaque) { pPlaque.textContent = winTxt; pPlaque.className = 'warlord-result-plaque plaque-win'; pPlaque.style.display = 'inline-flex'; }
    if (aiPlaque) { aiPlaque.textContent = loseTxt; aiPlaque.className = 'warlord-result-plaque plaque-lose'; aiPlaque.style.display = 'inline-flex'; }
    if (pPanel) pPanel.classList.add('is-victor');
    if (aiPanel) aiPanel.classList.add('is-vanquished');
  } else {
    if (aiPlaque) { aiPlaque.textContent = winTxt; aiPlaque.className = 'warlord-result-plaque plaque-win'; aiPlaque.style.display = 'inline-flex'; }
    if (pPlaque) { pPlaque.textContent = loseTxt; pPlaque.className = 'warlord-result-plaque plaque-lose'; pPlaque.style.display = 'inline-flex'; }
    if (aiPanel) aiPanel.classList.add('is-victor');
    if (pPanel) pPanel.classList.add('is-vanquished');
  }
}

function getPlayerMaxTroops() {
  if (isExhibitionActive) {
    const data = getTargetAIData(exhibitionSenteTarget);
    return data.baseTroops || data.maxTroops || 10000;
  }
  const base = PLAYER_WARLORDS[currentMyWarlordId]?.baseTroops || 3000;
  let bonus = 0;
  clearedProvinces.forEach(lvl => {
    const enemyTroops = WARLORDS_DATA[lvl]?.maxTroops || 0;
    bonus += Math.round((enemyTroops * 0.40) / 500) * 500;
  });
  return base + bonus;
}

function getAiMaxTroops() {
  if (isExhibitionActive) {
    const data = getTargetAIData(exhibitionGoteTarget);
    return data.maxTroops || data.baseTroops || 10000;
  }
  return WARLORDS_DATA[currentAiLevel]?.maxTroops || 3000;
}

/* =========================================================
   【純粋関数化：過去資産継承 ＆ ABEMA公式シグモイド勝率・合戦HP削り合い統合エンジン】
   ========================================================= */
function calculateTroopsPercentages(bd, hd, stepNum = 0) {
  if (!bd || !hd) return { pPct: 50, aiPct: 50, pLossPct: 0, aiLossPct: 0 };

  let pLostMaterial = 0, aiLostMaterial = 0;
  for (const c in (hd.AI || {})) pLostMaterial += (hd.AI[c] || 0) * (PIECE_WEIGHTS[c] || 1.5);
  for (const c in (hd.PLAYER || {})) aiLostMaterial += (hd.PLAYER[c] || 0) * (PIECE_WEIGHTS[c] || 1.5);

  let pInfiltration = 0, aiInfiltration = 0;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const p = bd[r][c];
      if (!p) continue;
      if (p.owner === 'PLAYER') {
        if (p.code === 'RY') pInfiltration += 10;
        else if (p.code === 'UM') pInfiltration += 8;
        else if (r <= 2 && PROMOTED_PIECES.includes(p.code)) pInfiltration += 5;
        else if (r <= 3) pInfiltration += 2;
      } else {
        if (p.code === 'RY') aiInfiltration += 10;
        else if (p.code === 'UM') aiInfiltration += 8;
        else if (r >= 6 && PROMOTED_PIECES.includes(p.code)) aiInfiltration += 5;
        else if (r >= 5) aiInfiltration += 2;
      }
    }
  }

  const pKing = findKing('PLAYER', bd);
  const aiKing = findKing('AI', bd);
  let pKingPressure = 0, aiKingPressure = 0;

  if (pKing) {
    let escapes = 0, surroundingEnemies = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = pKing.r + dr, nc = pKing.c + dc;
        if (nr >= 0 && nr < 9 && nc >= 0 && nc < 9) {
          const occ = bd[nr][nc];
          if (!occ) escapes++;
          else if (occ.owner === 'AI') surroundingEnemies++;
        }
      }
    }
    pKingPressure = (surroundingEnemies * 4.5) + (escapes <= 1 ? 12 : (escapes <= 2 ? 6 : 0));
  }

  if (aiKing) {
    let escapes = 0, surroundingEnemies = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = aiKing.r + dr, nc = aiKing.c + dc;
        if (nr >= 0 && nr < 9 && nc >= 0 && nc < 9) {
          const occ = bd[nr][nc];
          if (!occ) escapes++;
          else if (occ.owner === 'PLAYER') surroundingEnemies++;
        }
      }
    }
    aiKingPressure = (surroundingEnemies * 4.5) + (escapes <= 1 ? 12 : (escapes <= 2 ? 6 : 0));
  }

  const pTotalDamage = (pLostMaterial * 1.3) + (pKingPressure * 0.8) + (aiInfiltration * 0.6);
  const aiTotalDamage = (aiLostMaterial * 1.3) + (aiKingPressure * 0.8) + (pInfiltration * 0.6);

  let pLossPct = Math.min(95, Math.round((pTotalDamage / 95.5) * 85));
  let aiLossPct = Math.min(95, Math.round((aiTotalDamage / 95.5) * 85));

  const netScore = (aiTotalDamage - pTotalDamage) * 35;
  
  let progressDamping = 0.50;
  if (stepNum > 50) progressDamping = 1.0;
  else if (stepNum > 30) progressDamping = 0.85;
  else if (stepNum > 15) progressDamping = 0.70;

  const abemaSigmoidWinRate = 1.0 / (1.0 + Math.exp(-(netScore * progressDamping) / 600.0));

  let pPct = Math.round(abemaSigmoidWinRate * 100);
  pPct = Math.max(5, Math.min(95, pPct));
  let aiPct = 100 - pPct;

  return { pPct, aiPct, pLossPct, aiLossPct };
}

function updateWarlordQuotes() {
  const pQuoteEl = document.getElementById('player-quote-disp');
  const aiQuoteEl = document.getElementById('ai-quote-disp');
  if (!pQuoteEl || !aiQuoteEl) return;

  const currentSnap = (reviewingIndex >= 0 && historyStates[reviewingIndex]) 
    ? historyStates[reviewingIndex] 
    : (historyStates[historyStates.length - 1] || null);

  const curBoard = currentSnap ? currentSnap.board : board;
  const pPct = currentSnap ? currentSnap.pPct : 50;
  const aiPct = currentSnap ? currentSnap.aiPct : 50;

  const playerInCheck = isCheckState('PLAYER', curBoard);
  const aiInCheck = isCheckState('AI', curBoard);
  const totalMoves = (reviewingIndex >= 0) ? reviewingIndex : getMoveCount();

  if (isExhibitionActive) {
    const sData = getTargetAIData(exhibitionSenteTarget);
    const gData = getTargetAIData(exhibitionGoteTarget);
    const sQuotes = sData.quotes || {};
    const gQuotes = gData.quotes || {};

    if (aiInCheck) {
      pQuoteEl.textContent = sQuotes.check || '「先手陣より王手！ 逃れられると思うなよ！」';
      aiQuoteEl.textContent = gQuotes.pinch || '「後手陣、この窮地を凌ぎ切る！」';
    } else if (playerInCheck) {
      aiQuoteEl.textContent = gQuotes.check || '「後手陣より王手！ 覚悟めされよ！」';
      pQuoteEl.textContent = sQuotes.pinch || '「先手陣、ここからが正念場ぞ！」';
    } else if (pPct >= 65 && aiPct <= 45) {
      pQuoteEl.textContent = sQuotes.adv || '「先手陣の優勢は盤石なり！」';
      aiQuoteEl.textContent = gQuotes.pinch || '「この劣勢、覆してみせる！」';
    } else if (aiPct >= 65 && pPct <= 45) {
      aiQuoteEl.textContent = gQuotes.adv || '「後手陣の勝機、ここに極まれり！」';
      pQuoteEl.textContent = sQuotes.pinch || '「焦るな、陣形を立て直すのだ！」';
    } else if (totalMoves >= 31) {
      pQuoteEl.textContent = sQuotes.endgame || sQuotes.default;
      aiQuoteEl.textContent = gQuotes.endgame || gQuotes.default;
    } else if (totalMoves >= 11) {
      pQuoteEl.textContent = sQuotes.midgame || sQuotes.default;
      aiQuoteEl.textContent = gQuotes.midgame || gQuotes.default;
    } else {
      pQuoteEl.textContent = sQuotes.opening || sQuotes.default;
      aiQuoteEl.textContent = gQuotes.opening || gQuotes.default;
    }
    return;
  }

  const pData = PLAYER_WARLORDS[currentMyWarlordId] || PLAYER_WARLORDS['sanada'];
  const wData = WARLORDS_DATA[currentAiLevel] || WARLORDS_DATA[1];
  const pQuotes = pData.quotes || {};
  const wQuotes = wData.quotes || {};

  if (aiInCheck) {
    pQuoteEl.textContent = pQuotes.check || pQuotes.default;
    aiQuoteEl.textContent = wQuotes.pinch || wQuotes.default;
  } else if (playerInCheck) {
    aiQuoteEl.textContent = wQuotes.check || wQuotes.default;
    pQuoteEl.textContent = pQuotes.pinch || pQuotes.default;
  } else if (pPct >= 65 && aiPct <= 45) {
    pQuoteEl.textContent = pQuotes.adv || pQuotes.default;
    aiQuoteEl.textContent = wQuotes.pinch || wQuotes.default;
  } else if (aiPct >= 65 && pPct <= 45) {
    aiQuoteEl.textContent = wQuotes.adv || wQuotes.default;
    pQuoteEl.textContent = pQuotes.pinch || pQuotes.default;
  } else if (totalMoves >= 31) {
    pQuoteEl.textContent = pQuotes.endgame || pQuotes.default;
    aiQuoteEl.textContent = wQuotes.endgame || wQuotes.default;
  } else if (totalMoves >= 11) {
    pQuoteEl.textContent = pQuotes.midgame || pQuotes.default;
    aiQuoteEl.textContent = wQuotes.midgame || wQuotes.default;
  } else {
    pQuoteEl.textContent = pQuotes.opening || pQuotes.default;
    aiQuoteEl.textContent = wQuotes.opening || wQuotes.default;
  }
}

function getValidBoardMoves(r, c, owner, targetBoard = board) {
  const item = targetBoard[r][c];
  if (!item) return [];
  const dir = owner === 'AI' ? 1 : -1, moves = [];
  const canT = (nr, nc) => !targetBoard[nr][nc] || targetBoard[nr][nc].owner !== owner;
  const ray = dirs => dirs.forEach(([dr, dc]) => {
    let nr = r + dr, nc = c + dc;
    while (nr >= 0 && nr < 9 && nc >= 0 && nc < 9) {
      if (!targetBoard[nr][nc]) moves.push({ r: nr, c: nc });
      else { if (canT(nr, nc)) moves.push({ r: nr, c: nc }); break; }
      nr += dr; nc += dc;
    }
  });
  const step = offs => offs.forEach(([dr, dc]) => {
    const nr = r + dr, nc = c + dc;
    if (nr >= 0 && nr < 9 && nc >= 0 && nc < 9 && canT(nr, nc)) moves.push({ r: nr, c: nc });
  });
  const gold = [[dir, -1], [dir, 0], [dir, 1], [0, -1], [0, 1], [-dir, 0]];
  switch (item.code) {
    case 'FU': step([[dir, 0]]); break;
    case 'KY': ray([[dir, 0]]); break;
    case 'KE': step([[dir * 2, -1], [dir * 2, 1]]); break;
    case 'GI': step([[dir, -1], [dir, 0], [dir, 1], [-dir, -1], [-dir, 1]]); break;
    case 'KI': case 'TO': case 'NY': case 'NK': case 'NG': step(gold); break;
    case 'OU': step([[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]); break;
    case 'HI': ray([[-1,0],[1,0],[0,-1],[0,1]]); break;
    case 'KA': ray([[-1,-1],[-1,1],[1,-1],[1,1]]); break;
    case 'RY': ray([[-1,0],[1,0],[0,-1],[0,1]]); step([[-1,-1],[-1,1],[1,-1],[1,1]]); break;
    case 'UM': ray([[-1,-1],[-1,1],[1,-1],[1,1]]); step([[-1,0],[1,0],[0,-1],[0,1]]); break;
  }
  return moves;
}

function findKing(owner, targetBoard = board) {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (targetBoard[r][c]?.owner === owner && targetBoard[r][c]?.code === 'OU') return { r, c };
    }
  }
  return null;
}

function isCheckState(owner, targetBoard = board) {
  const kp = findKing(owner, targetBoard);
  if (!kp) return false;
  const enemy = (owner === 'PLAYER') ? 'AI' : 'PLAYER';
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (targetBoard[r][c]?.owner === enemy) {
        const moves = getValidBoardMoves(r, c, enemy, targetBoard);
        if (moves.some(m => m.r === kp.r && m.c === kp.c)) return true;
      }
    }
  }
  return false;
}

function checkGameOverState(owner, targetBoard = board) {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (targetBoard[r][c]?.owner === owner && targetBoard[r][c]?.code === 'OU') return false;
    }
  }
  return true;
}

function makeMove(move, targetBoard = board, targetHands = hands) {
  const undo = { move };
  const owner = move.owner;
  if (move.type === 'drop') {
    targetHands[owner][move.code]--;
    targetBoard[move.to.r][move.to.c] = { code: move.code, owner };
  } else {
    const item = targetBoard[move.from.r][move.from.c], target = targetBoard[move.to.r][move.to.c];
    undo.fromCode = item.code;
    if (target) {
      undo.capturedCode = target.code;
      if (target.code !== 'OU') {
        const raw = UNPROMOTE_MAP[target.code];
        targetHands[owner][raw] = (targetHands[owner][raw] || 0) + 1;
      }
    }
    if (move.promote) item.code = PROMOTE_MAP[item.code];
    targetBoard[move.to.r][move.to.c] = item;
    targetBoard[move.from.r][move.from.c] = null;
  }
  return undo;
}

function unmakeMove(undo, targetBoard = board, targetHands = hands) {
  const move = undo.move, owner = move.owner;
  if (move.type === 'drop') {
    targetHands[owner][move.code]++;
    targetBoard[move.to.r][move.to.c] = null;
  } else {
    const item = targetBoard[move.to.r][move.to.c];
    item.code = undo.fromCode;
    targetBoard[move.from.r][move.from.c] = item;
    if (undo.capturedCode) {
      targetBoard[move.to.r][move.to.c] = { code: undo.capturedCode, owner: owner === 'AI' ? 'PLAYER' : 'AI' };
      if (undo.capturedCode !== 'OU') targetHands[owner][UNPROMOTE_MAP[undo.capturedCode]]--;
    } else {
      targetBoard[move.to.r][move.to.c] = null;
    }
  }
}

function isUchifuzume(move, targetBoard = board, targetHands = hands) {
  if (move.type !== 'drop' || move.code !== 'FU') return false;
  const enemy = move.owner === 'AI' ? 'PLAYER' : 'AI';
  const enemyKing = findKing(enemy, targetBoard);
  if (!enemyKing) return false;
  const fwd = move.owner === 'AI' ? 1 : -1;
  if (move.to.r !== enemyKing.r - fwd || move.to.c !== enemyKing.c) return false;

  const undo = makeMove(move, targetBoard, targetHands);
  const kingInCheck = isCheckState(enemy, targetBoard);
  if (!kingInCheck) { unmakeMove(undo, targetBoard, targetHands); return false; }

  const enemyLegals = getLegalMoves(enemy, false, false, targetBoard, targetHands);
  unmakeMove(undo, targetBoard, targetHands);
  return enemyLegals.length === 0;
}

function getLegalMoves(owner, capturesOnly = false, filterUchifuzume = true, targetBoard = board, targetHands = hands) {
  const pseudo = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (targetBoard[r][c]?.owner === owner) {
        const item = targetBoard[r][c];
        getValidBoardMoves(r, c, owner, targetBoard).forEach(m => {
          const target = targetBoard[m.r][m.c], isCap = (target && target.owner !== owner);
          const inCamp = (owner === 'AI' ? (r >= 6 || m.r >= 6) : (r <= 2 || m.r <= 2));
          const canP = PROMOTE_MAP[item.code] && inCamp;
          const mustP = owner === 'AI' ? ((item.code === 'FU' || item.code === 'KY') && m.r === 8 || (item.code === 'KE' && m.r >= 7))
                                       : ((item.code === 'FU' || item.code === 'KY') && m.r === 0 || (item.code === 'KE' && m.r <= 1));
          if (capturesOnly && !isCap && !canP && !mustP) return;

          if (mustP) pseudo.push({ type: 'move', code: item.code, from: { r, c }, to: m, owner, promote: true, isCap });
          else if (canP) {
            pseudo.push({ type: 'move', code: item.code, from: { r, c }, to: m, owner, promote: true, isCap });
            if (!capturesOnly) pseudo.push({ type: 'move', code: item.code, from: { r, c }, to: m, owner, promote: false, isCap });
          } else pseudo.push({ type: 'move', code: item.code, from: { r, c }, to: m, owner, promote: false, isCap });
        });
      }
    }
  }

  if (!capturesOnly) {
    for (const code in targetHands[owner]) if (targetHands[owner][code] > 0) {
      for (let r = 0; r < 9; r++) {
        if ((code === 'FU' || code === 'KY') && ((owner === 'AI' && r === 8) || (owner === 'PLAYER' && r === 0))) continue;
        if (code === 'KE' && ((owner === 'AI' && r >= 7) || (owner === 'PLAYER' && r <= 1))) continue;
        for (let c = 0; c < 9; c++) {
          if (!targetBoard[r][c]) {
            if (code === 'FU') {
              let nifu = false;
              for (let kr = 0; kr < 9; kr++) if (targetBoard[kr][c]?.owner === owner && targetBoard[kr][c]?.code === 'FU') { nifu = true; break; }
              if (nifu) continue;
            }
            pseudo.push({ type: 'drop', code, to: { r, c }, owner, isCap: false });
          }
        }
      }
    }
  }

  return pseudo.filter(m => {
    if (filterUchifuzume && m.type === 'drop' && m.code === 'FU' && isUchifuzume(m, targetBoard, targetHands)) return false;
    const undo = makeMove(m, targetBoard, targetHands);
    const safe = !isCheckState(owner, targetBoard);
    unmakeMove(undo, targetBoard, targetHands);
    return safe;
  });
}

function loadProgress() {
  try {
    const s = localStorage.getItem('shogi_cleared_provinces');
    clearedProvinces = s !== null ? JSON.parse(s) : [];
    clearedProvinces = clearedProvinces.filter(lvl => lvl <= 10);
    currentAiLevel = clearedProvinces.length > 0 ? Math.min(10, Math.max(...clearedProvinces) + 1) : 1;
    const mw = localStorage.getItem('shogi_my_warlord');
    if (mw && PLAYER_WARLORDS[mw]) currentMyWarlordId = mw;
  } catch (e) {
    clearedProvinces = [];
    currentAiLevel = 1;
  }
  updateConquestMapUI();
}

function saveProgress(clearedLvl) {
  if (isExhibitionActive || clearedLvl > 10) return;
  try {
    const s = localStorage.getItem('shogi_cleared_provinces');
    let stored = s !== null ? JSON.parse(s) : [];
    const mergedSet = new Set([...stored, ...clearedProvinces, clearedLvl]);
    clearedProvinces = Array.from(mergedSet).filter(lvl => lvl <= 10).sort((a, b) => a - b);
    localStorage.setItem('shogi_cleared_provinces', JSON.stringify(clearedProvinces));
  } catch (e) {}
  updateConquestMapUI();
}

window.addEventListener('storage', function(e) {
  if (e.key === 'shogi_cleared_provinces') {
    try {
      clearedProvinces = JSON.parse(e.newValue || '[]').filter(lvl => lvl <= 10);
      updateConquestMapUI();
      if (!isExhibitionActive && !isGameOver && !isTsumeShogiActive && !isTsumeEditorActive) {
        updateTroopsAndSituation();
      }
    } catch (err) {}
  } else if (e.key === 'shogi_battle_records_player' || e.key === 'shogi_battle_records_exhibition') {
    const histModal = document.getElementById('battle-history-modal');
    if (histModal && histModal.style.display === 'flex') {
      renderBattleHistoryList();
    }
  } else if (e.key === 'shogi_tsumeshogi_cleared' || e.key === 'shogi_tsumeshogi_custom_problems') {
    loadTsumeClearedProgress();
    loadTsumeCustomProblems();
    updateTsumeProgressUI();
    renderTsumeProblemList();
  }
});

function cloneBoardState(b) {
  return b.map(row => row.map(cell => cell ? { ...cell } : null));
}

function getBoardHash(b, h, t) {
  let s = (t || 'EMPTY') + ':';
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const p = b[r][c];
      if (p) s += `${r}${c}${p.code}${p.owner[0]}|`;
    }
  }
  for (const ow of ['PLAYER', 'AI']) {
    for (const k in h[ow]) {
      if (h[ow][k] > 0) s += `${ow[0]}${k}${h[ow][k]}`;
    }
  }
  return s;
}

/* =========================================================
   【一手ごと完全自動保存（オートセーブ）＆ 陣中一時保存エンジン】
   ========================================================= */
function saveAutoSaveState() {
  if (isGameOver || isReviewingPast() || isExhibitionActive || isTsumeShogiActive || isTsumeEditorActive) return;
  if (getMoveCount() === 0) return;

  try {
    const autoSaveData = {
      timestamp: Date.now(),
      currentMyWarlordId,
      currentAiLevel,
      battleStartTurn,
      turn,
      board: cloneBoardState(board),
      hands: JSON.parse(JSON.stringify(hands)),
      historyStates: JSON.parse(JSON.stringify(historyStates)),
      lastMove: lastMove ? { ...lastMove } : null,
      hintUsedCount,
      awakenedHintCount,
      totalTimeSpentMs: { ...totalTimeSpentMs },
      movesCountBySide: { ...movesCountBySide },
      lastSettledMoveInfo: JSON.parse(JSON.stringify(lastSettledMoveInfo))
    };
    localStorage.setItem('shogi_autosave_state', JSON.stringify(autoSaveData));
  } catch (e) {}
}

function manualSaveBattleState() {
  if (isGameOver || isReviewingPast() || isExhibitionActive || isTsumeShogiActive || isTsumeEditorActive) return;
  if (getMoveCount() === 0) {
    triggerCutin('初手を指してから保存されよ', false);
    return;
  }
  playUiClickSound();
  saveAutoSaveState();
  triggerCutin('現在の陣中局面を軍令帳へ保管いたし候！', true);
}

function clearAutoSaveState() {
  try {
    localStorage.removeItem('shogi_autosave_state');
  } catch (e) {}
}

function checkAutoSaveOnStartup() {
  try {
    const raw = localStorage.getItem('shogi_autosave_state');
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || !saved.historyStates || saved.historyStates.length <= 1) {
      clearAutoSaveState();
      return;
    }

    const modal = document.getElementById('resume-battle-modal');
    const stepDisp = document.getElementById('resume-step-disp');
    const infoTxt = document.getElementById('resume-info-txt');
    const pBox = document.getElementById('resume-player-avatar');
    const eBox = document.getElementById('resume-enemy-avatar');

    const pData = PLAYER_WARLORDS[saved.currentMyWarlordId] || PLAYER_WARLORDS['sanada'];
    const eData = WARLORDS_DATA[saved.currentAiLevel] || WARLORDS_DATA[1];

    if (stepDisp) stepDisp.textContent = saved.historyStates.length - 1;
    if (infoTxt) {
      infoTxt.innerHTML = `<b>${pData.name}</b>（自軍）<br>vs <b>${eData.name}</b>（Lv.${saved.currentAiLevel}）`;
    }
    if (pBox) pBox.innerHTML = getWarlordPortraitHtml(pData, false);
    if (eBox) eBox.innerHTML = getWarlordPortraitHtml(eData, false);

    if (modal) modal.style.display = 'flex';
  } catch (e) {
    clearAutoSaveState();
  }
}

function confirmResumeBattle() {
  playUiClickSound();
  const modal = document.getElementById('resume-battle-modal');
  if (modal) modal.style.display = 'none';

  try {
    const raw = localStorage.getItem('shogi_autosave_state');
    if (!raw) return;
    const saved = JSON.parse(raw);

    currentMyWarlordId = saved.currentMyWarlordId;
    currentAiLevel = saved.currentAiLevel;
    battleStartTurn = saved.battleStartTurn || 'PLAYER';
    turn = saved.turn;

    board = cloneBoardState(saved.board);
    hands = JSON.parse(JSON.stringify(saved.hands));
    historyStates = JSON.parse(JSON.stringify(saved.historyStates));
    reviewingIndex = historyStates.length - 1;

    lastMove = saved.lastMove;
    hintUsedCount = saved.hintUsedCount || 0;
    awakenedHintCount = saved.awakenedHintCount || 0;
    totalTimeSpentMs = saved.totalTimeSpentMs || { PLAYER: 0, AI: 0 };
    movesCountBySide = saved.movesCountBySide || { PLAYER: 0, AI: 0 };
    lastSettledMoveInfo = saved.lastSettledMoveInfo || { PLAYER: null, AI: null };

    isGameOver = false;
    isPastReplayActive = false;
    isExhibitionActive = false;
    isTsumeShogiActive = false;
    isTsumeEditorActive = false;

    setPlayerWarlord(currentMyWarlordId);
    selectConquestProvince(currentAiLevel);

    updateTurnLabels();
    updateTurnFocus(turn);
    renderBoard();
    updateTroopsAndSituation();
    updateWarlordQuotes();
    updateReviewModeUI();
    updateButtonStates();

    triggerCutin('前回の陣中へ復帰いたし候！', true);

    if (turn === 'AI') {
      const eName = WARLORDS_DATA[currentAiLevel].name;
      startTurnTimer('AI', eName);
      scheduleAiMove();
    } else {
      const pName = PLAYER_WARLORDS[currentMyWarlordId].name;
      startTurnTimer('PLAYER', pName);
    }
  } catch (e) {
    clearAutoSaveState();
  }
}

function dismissResumeBattle() {
  playUiClickSound();
  clearAutoSaveState();
  const modal = document.getElementById('resume-battle-modal');
  if (modal) modal.style.display = 'none';
  triggerCutin('前回の軍令帳を破棄し、新戦へ備え候', false);
}

/* =========================================================
   【対戦データ・軍令帳の一括保存（エクスポート）＆読込（インポート）】
   ========================================================= */
function generateFullBackupObject() {
  const backup = {
    schemaVersion: 1,
    appVersion: (typeof APP_VERSION_CONFIG !== 'undefined') ? APP_VERSION_CONFIG.version : '1.3.2',
    exportDate: new Date().toISOString(),
    data: {
      clearedProvinces: JSON.parse(localStorage.getItem('shogi_cleared_provinces') || '[]'),
      recordsPlayer: JSON.parse(localStorage.getItem('shogi_battle_records_player') || '[]'),
      recordsExhibition: JSON.parse(localStorage.getItem('shogi_battle_records_exhibition') || '[]'),
      tsumeCleared: JSON.parse(localStorage.getItem('shogi_tsumeshogi_cleared') || '[]'),
      tsumeCustomProblems: JSON.parse(localStorage.getItem('shogi_tsumeshogi_custom_problems') || '[]'),
      tsumeSourceHistory: JSON.parse(localStorage.getItem('shogi_tsumeshogi_source_history') || '[]'),
      myWarlord: localStorage.getItem('shogi_my_warlord') || 'sanada',
      boardTheme: localStorage.getItem('shogi_board_theme') || 'kaya',
      voicevoxRoles: JSON.parse(localStorage.getItem('shogi_voicevox_roles') || '{}'),
      voicevoxCustomUrl: localStorage.getItem('shogi_voicevox_custom_url') || '',
      geminiApiKey: localStorage.getItem('shogi_gemini_api_key') || ''
    }
  };
  return backup;
}

function exportBackupDataFile() {
  playUiClickSound();
  const backup = generateFullBackupObject();
  const jsonStr = JSON.stringify(backup, null, 2);
  const now = new Date();
  const dateStr = `${now.getFullYear()}${(now.getMonth()+1).toString().padStart(2,'0')}${now.getDate().toString().padStart(2,'0')}_${now.getHours().toString().padStart(2,'0')}${now.getMinutes().toString().padStart(2,'0')}`;
  const filename = `将棋王2026_軍令帳バックアップ_${dateStr}.json`;

  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  triggerCutin('軍令帳を保存（書き出し）いたし候！', true);
}

function triggerImportFileInput() {
  playUiClickSound();
  const fileInput = document.getElementById('backup-file-input');
  if (fileInput) fileInput.click();
}

function handleBackupFileSelect(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const parsed = JSON.parse(e.target.result);
      restoreFromBackupObject(parsed);
    } catch (err) {
      triggerCutin('軍令帳の読み込みに失敗仕候（ファイル破損）', true);
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function restoreFromBackupObject(backupObj) {
  if (!backupObj || (!backupObj.data && !backupObj.clearedProvinces)) {
    triggerCutin('軍令帳の形式が異なります！', true);
    return;
  }

  const d = backupObj.data || backupObj;
  try {
    if (Array.isArray(d.clearedProvinces)) {
      localStorage.setItem('shogi_cleared_provinces', JSON.stringify(d.clearedProvinces));
    }
    if (Array.isArray(d.recordsPlayer)) {
      localStorage.setItem('shogi_battle_records_player', JSON.stringify(d.recordsPlayer));
    }
    if (Array.isArray(d.recordsExhibition)) {
      localStorage.setItem('shogi_battle_records_exhibition', JSON.stringify(d.recordsExhibition));
    }
    if (Array.isArray(d.tsumeCleared)) {
      localStorage.setItem('shogi_tsumeshogi_cleared', JSON.stringify(d.tsumeCleared));
      loadTsumeClearedProgress();
    }
    if (Array.isArray(d.tsumeCustomProblems)) {
      localStorage.setItem('shogi_tsumeshogi_custom_problems', JSON.stringify(d.tsumeCustomProblems));
      loadTsumeCustomProblems();
    }
    if (Array.isArray(d.tsumeSourceHistory)) {
      localStorage.setItem('shogi_tsumeshogi_source_history', JSON.stringify(d.tsumeSourceHistory));
    }
    if (d.myWarlord) {
      localStorage.setItem('shogi_my_warlord', d.myWarlord);
    }
    if (d.boardTheme) {
      localStorage.setItem('shogi_board_theme', d.boardTheme);
    }
    if (d.voicevoxRoles && typeof d.voicevoxRoles === 'object') {
      localStorage.setItem('shogi_voicevox_roles', JSON.stringify(d.voicevoxRoles));
    }
    if (d.voicevoxCustomUrl) {
      localStorage.setItem('shogi_voicevox_custom_url', d.voicevoxCustomUrl);
    }
    if (d.geminiApiKey) {
      localStorage.setItem('shogi_gemini_api_key', d.geminiApiKey);
    }

    loadProgress();
    loadSavedBoardTheme();
    if (window.VOICEVOX_ENGINE && typeof window.VOICEVOX_ENGINE.checkVoicevoxConnection === 'function') {
      window.VOICEVOX_ENGINE.checkVoicevoxConnection();
    }
    renderBattleHistoryList();
    syncVoiceConfigUI();
    updateTsumeProgressUI();
    populateTsumeSourceSelect();
    renderTsumeProblemList();

    triggerCutin('御意！ 軍令帳の継承が完了いたし候！', true);
  } catch (err) {
    triggerCutin('軍令帳復元中に不具合が生じ候', true);
  }
}

function copyBackupTextFromInput(type = 'history') {
  playUiClickSound();
  const backup = generateFullBackupObject();
  const jsonStr = JSON.stringify(backup);
  const targetInput = document.getElementById(`backup-text-input-${type}`);
  if (targetInput) targetInput.value = jsonStr;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(jsonStr).then(() => {
      triggerCutin('軍令帳の呪文を写本（複製）いたし候！', false);
    }).catch(() => {
      triggerCutin('枠内の呪文を直接複写されよ', false);
    });
  } else {
    triggerCutin('枠内の呪文を直接複写されよ', false);
  }
}

function importFromTextInput(type = 'history') {
  playUiClickSound();
  const targetInput = document.getElementById(`backup-text-input-${type}`);
  if (!targetInput || !targetInput.value.trim()) {
    triggerCutin('貼り付ける呪文が空にござる！', true);
    return;
  }
  try {
    const parsed = JSON.parse(targetInput.value.trim());
    restoreFromBackupObject(parsed);
  } catch (e) {
    triggerCutin('呪文の解読に失敗仕候（構文不正）', true);
  }
}

/* =========================================================
   【無矛盾千日手判定エンジン】
   ========================================================= */
function checkSennichite(targetNextTurn = turn) {
  if (historyStates.length < 4 || isTsumeShogiActive || isTsumeEditorActive) return false;

  const currentSnap = historyStates[historyStates.length - 1];
  const curHash = currentSnap.hash;

  const matchingIndices = [];
  for (let i = 0; i < historyStates.length; i++) {
    if (historyStates[i].hash === curHash) matchingIndices.push(i);
  }

  if (matchingIndices.length >= 4) {
    const firstIdx = matchingIndices[0];
    const lastIdx = matchingIndices[matchingIndices.length - 1];

    let playerAlwaysChecking = true, aiAlwaysChecking = true, stepsInCycle = 0;
    for (let i = firstIdx; i < lastIdx; i++) {
      const snap = historyStates[i];
      if (snap) {
        stepsInCycle++;
        if (snap.turn === 'AI' && !snap.inCheck) playerAlwaysChecking = false;
        if (snap.turn === 'PLAYER' && !snap.inCheck) aiAlwaysChecking = false;
      }
    }

    isGameOver = true;
    clearAutoSaveState();
    clearBoardSelection();
    clearTacticsHint();
    playCheckSound();
    stopAutoReplay();
    stopTurnTimer();
    clearAiHardTimeout();
    if (isExhibitionActive) stopExhibitionTimer();
    updateTurnFocus(null);
    updateButtonStates();

    const exhModeTxt = (exhibitionSpeed === 'fast') ? '早指し戦' : '本将棋';
    const sData = isExhibitionActive ? getTargetAIData(exhibitionSenteTarget) : null;
    const gData = isExhibitionActive ? getTargetAIData(exhibitionGoteTarget) : null;

    if (stepsInCycle >= 6 && playerAlwaysChecking && !aiAlwaysChecking) {
      currentSnap.pPct = 5; currentSnap.aiPct = 95; currentSnap.evalScore = -90;
      currentSnap.pLossPct = 95; currentSnap.aiLossPct = 15;
      if (isExhibitionActive) {
        triggerCutin(`先手・${sData.name}の連続王手反則！ 後手の勝利！`, true);
        setOrderMessage({ line1: `【御前試合 決着】先手の連続王手千日手違反に候！`, line2: `後手・<b>${gData.name}</b>の反則勝ちとなりました！` }, false, 'settle');
        showWarlordResultPlaque('AI');
        saveBattleRecord('exhibition', `御前${exhModeTxt}：${gData.name}反則勝`);
      } else {
        triggerCutin('連続王手の反則！ 敗戦に候！', true);
        setOrderMessage('連続王手の千日手は反則！ 陣を立て直されよ。', false, 'alert');
        showWarlordResultPlaque('AI');
        saveBattleRecord('lose', '反則負け');
      }
    } else if (stepsInCycle >= 6 && aiAlwaysChecking && !playerAlwaysChecking) {
      currentSnap.pPct = 95; currentSnap.aiPct = 5; currentSnap.evalScore = 90;
      currentSnap.pLossPct = 15; currentSnap.aiLossPct = 95;
      if (isExhibitionActive) {
        triggerCutin(`後手・${gData.name}の連続王手反則！ 先手の勝利！`, true);
        setOrderMessage({ line1: `【御前試合 決着】後手の連続王手千日手違反に候！`, line2: `先手・<b>${sData.name}</b>の反則勝ちとなりました！` }, false, 'settle');
        showWarlordResultPlaque('PLAYER');
        saveBattleRecord('exhibition', `御前${exhModeTxt}：${sData.name}反則勝`);
      } else {
        triggerCutin('敵将の反則！ 我が軍の勝利！', true);
        setOrderMessage('相手が連続王手の千日手を犯し候！ 勝利なり！', false, 'settle');
        saveProgress(currentAiLevel);
        launchFireworksCelebration();
        showWarlordResultPlaque('PLAYER');
        saveBattleRecord('win', '反則勝ち');
      }
    } else {
      currentSnap.pPct = 50; currentSnap.aiPct = 50; currentSnap.evalScore = 0;
      triggerCutin('千日手！ 痛み分けの引き分け！');
      setOrderMessage('同一局面四回にて引き分け（痛み分け）に候。', false, 'alert');
      clearWarlordResultPlaques();
      settledWinnerOwner = 'DRAW';
      saveBattleRecord(isExhibitionActive ? 'exhibition' : 'draw', isExhibitionActive ? `御前${exhModeTxt}(千日手)` : '千日手');
    }
    renderBoard();
    updateReviewModeUI();
    return true;
  }
  return false;
}

function initBoardState() {
  stopAutoReplay();
  stopTurnTimer();
  clearAiHardTimeout();
  stopExhibitionTimer();
  if (!isExhibitionActive) isPastReplayActive = false;
  board = Array.from({ length: 9 }, () => Array(9).fill(null));
  hands = { PLAYER: {}, AI: {} };
  historyStates = [];
  reviewingIndex = -1;
  lastMove = null;
  hintSourceCell = null;
  hintTargetCell = null;
  selectedPos = null;
  currentValidMoves = [];
  isAiThinking = false;
  isHintThinking = false;
  isPieceAnimating = false;
  tacticsCandidates = [];
  currentTacticIndex = 0;
  totalTimeSpentMs = { PLAYER: 0, AI: 0 };
  movesCountBySide = { PLAYER: 0, AI: 0 };
  exhibitionAchievedDepth = 1;
  exhibitionTargetDepth = 3;
  lastSettledMoveInfo = { PLAYER: null, AI: null };
  settledWinnerOwner = null;
  currentKifuVoicePromise = Promise.resolve();

  isExhibitionPaused = false;
  pendingExhibitionMove = null;

  const pauseBtn = document.getElementById('btn-exhibition-pause');
  if (pauseBtn) {
    pauseBtn.innerHTML = '⏸ 一時停止';
    pauseBtn.classList.remove('paused');
  }

  const pLastMove = document.getElementById('player-last-move-disp');
  const aiLastMove = document.getElementById('ai-last-move-disp');
  if (pLastMove) pLastMove.style.display = 'none';
  if (aiLastMove) aiLastMove.style.display = 'none';

  clearWarlordResultPlaques();
  updateTurnFocus(null);
  updateStrategistUI();
  updateWarlordBGM(currentAiLevel);

  const pThinkDisp = document.getElementById('player-thinking-disp');
  const aiThinkDisp = document.getElementById('ai-thinking-disp');
  if (pThinkDisp) pThinkDisp.style.display = 'none';
  if (aiThinkDisp) aiThinkDisp.style.display = 'none';

  const enemyChangeBtn = document.getElementById('btn-enemy-change');
  const playerChangeBtn = document.getElementById('btn-player-change');
  if (enemyChangeBtn) enemyChangeBtn.style.display = isExhibitionActive ? 'none' : 'inline-flex';
  if (playerChangeBtn) playerChangeBtn.style.display = isExhibitionActive ? 'none' : 'inline-flex';

  if (!isExhibitionActive) {
    const p = PLAYER_WARLORDS[currentMyWarlordId] || PLAYER_WARLORDS['sanada'];
    const w = WARLORDS_DATA[currentAiLevel] || WARLORDS_DATA[1];
    const pMax = getPlayerMaxTroops();

    document.getElementById('player-name-disp').textContent = p.name;
    document.getElementById('player-clan-disp').textContent = p.clan;
    document.getElementById('player-quote-disp').textContent = p.quotes.default;
    document.getElementById('player-troops-disp').textContent = `${pMax.toLocaleString()} / ${pMax.toLocaleString()} 兵`;

    document.getElementById('ai-name-disp').textContent = w.name;
    document.getElementById('ai-clan-disp').textContent = `${w.clan} (Lv.${currentAiLevel})`;
    document.getElementById('ai-quote-disp').textContent = w.quotes.default;
    document.getElementById('ai-troops-disp').textContent = `${w.maxTroops.toLocaleString()} / ${w.maxTroops.toLocaleString()} 兵`;
  }

  updateTurnLabels();
  renderMainPortraits();
  updateRivalryButton();
  updateReviewModeUI();
  updateButtonStates();

  board[0] = [{code:'KY',owner:'AI'},{code:'KE',owner:'AI'},{code:'GI',owner:'AI'},{code:'KI',owner:'AI'},{code:'OU',owner:'AI'},{code:'KI',owner:'AI'},{code:'GI',owner:'AI'},{code:'KE',owner:'AI'},{code:'KY',owner:'AI'}];
  board[1][1] = {code:'HI',owner:'AI'}; board[1][7] = {code:'KA',owner:'AI'};
  for (let c = 0; c < 9; c++) board[2][c] = {code:'FU',owner:'AI'};
  
  for (let c = 0; c < 9; c++) board[6][c] = {code:'FU',owner:'PLAYER'};
  board[7][1] = {code:'KA',owner:'PLAYER'}; board[7][7] = {code:'HI',owner:'PLAYER'};
  board[8] = [{code:'KY',owner:'PLAYER'},{code:'KE',owner:'PLAYER'},{code:'GI',owner:'PLAYER'},{code:'KI',owner:'PLAYER'},{code:'OU',owner:'PLAYER'},{code:'KI',owner:'PLAYER'},{code:'GI',owner:'PLAYER'},{code:'KE',owner:'PLAYER'},{code:'KY',owner:'PLAYER'}];

  historyStates.push({
    step: 0,
    board: cloneBoardState(board),
    hands: JSON.parse(JSON.stringify(hands)),
    turn: turn || 'START',
    hash: getBoardHash(board, hands, turn || 'START'),
    inCheck: false,
    move: null,
    metrics: { timeSec: '0.0', depth: 0, targetDepth: 0 },
    pPct: 50,
    aiPct: 50,
    evalScore: 0,
    pLossPct: 0,
    aiLossPct: 0
  });

  renderBoard();
  updateTroopsAndSituation();
}

function renderMainPortraits() {
  const pBox = document.getElementById('player-avatar-container');
  const aiBox = document.getElementById('ai-avatar-container');
  if (isExhibitionActive) {
    const sData = getTargetAIData(exhibitionSenteTarget);
    const gData = getTargetAIData(exhibitionGoteTarget);
    if (pBox) pBox.innerHTML = getWarlordPortraitHtml(sData, false);
    if (aiBox) aiBox.innerHTML = getWarlordPortraitHtml(gData, false);
    return;
  }
  const p = PLAYER_WARLORDS[currentMyWarlordId];
  const w = WARLORDS_DATA[currentAiLevel];
  if (pBox) pBox.innerHTML = getWarlordPortraitHtml(p, true, 'player');
  if (aiBox) aiBox.innerHTML = getWarlordPortraitHtml(w, true, 'ai');
}

function updateStrategistUI() {
  const pBadge = document.getElementById('player-strategist-badge');
  const aiBadge = document.getElementById('ai-strategist-badge');

  if (isExhibitionActive) {
    const sData = getTargetAIData(exhibitionSenteTarget);
    const gData = getTargetAIData(exhibitionGoteTarget);

    if (pBadge) {
      if (sData.strategistShort) {
        pBadge.style.display = 'inline-block';
        pBadge.textContent = `軍師:${sData.strategistShort}`;
      } else {
        pBadge.style.display = 'none';
      }
    }
    if (aiBadge) {
      if (gData.strategistShort) {
        aiBadge.style.display = 'inline-block';
        aiBadge.textContent = `軍師:${gData.strategistShort}`;
      } else {
        aiBadge.style.display = 'none';
      }
    }
    return;
  }

  const p = PLAYER_WARLORDS[currentMyWarlordId];
  if (pBadge) {
    pBadge.style.display = 'inline-block';
    pBadge.textContent = `軍師:${p.strategistShort}`;
  }
  if (aiBadge) {
    aiBadge.style.display = 'none';
  }

  const hintBtn = document.getElementById('btn-master-hint');
  if (hintBtn) {
    hintBtn.classList.remove('awakened');
    if (!isHintThinking) hintBtn.textContent = '💡 軍師進言';
  }
}

function updateRivalryButton() {
  const btn = document.getElementById('btn-rivalry-story');
  if (!btn) return;
  const rivalKey = `${currentMyWarlordId}_${currentAiLevel}`;
  btn.style.display = (RIVALRIES[rivalKey] && !isPastReplayActive && !isExhibitionActive && !isTsumeShogiActive && !isTsumeEditorActive) ? 'inline-block' : 'none';
}

function isReviewingPast() {
  return isPastReplayActive || (reviewingIndex !== -1 && reviewingIndex !== historyStates.length - 1);
}

function updateReviewModeUI() {
  const sitBadge = document.getElementById('situation-badge');
  const sitText = document.getElementById('situation-text');
  const isReplay = isReviewingPast();
  const shouldShow = (isReplay || (isExhibitionActive && isGameOver));

  const repCtrlTablet = document.getElementById('replay-controls-tablet');
  const repCtrlMobile = document.getElementById('replay-controls-mobile');

  if (repCtrlTablet) {
    repCtrlTablet.classList.toggle('is-hidden-slot', !shouldShow);
  }
  if (repCtrlMobile) {
    repCtrlMobile.classList.toggle('is-hidden-slot', !shouldShow);
  }

  if (sitBadge && sitText && isReplay) {
    sitBadge.className = 'situation-badge badge-gokaku';
    sitBadge.textContent = '【鑑賞】';
    const curStep = (reviewingIndex >= 0) ? reviewingIndex : (historyStates.length - 1);
    const curSnap = (reviewingIndex >= 0 && historyStates[reviewingIndex]) ? historyStates[reviewingIndex] : (historyStates[historyStates.length - 1] || null);
    const pMax = getPlayerMaxTroops();
    const aiMax = getAiMaxTroops();
    const pLoss = curSnap ? (curSnap.pLossPct || 0) : 0;
    const aiLoss = curSnap ? (curSnap.aiLossPct || 0) : 0;
    const pCur = Math.max(100, Math.round(pMax * ((100 - pLoss) / 100)));
    const aiCur = Math.max(100, Math.round(aiMax * ((100 - aiLoss) / 100)));
    sitText.textContent = `第${curStep}手 ［残存兵力：我が軍 ${pCur.toLocaleString()} 兵 vs 敵軍 ${aiCur.toLocaleString()} 兵］`;
  }
  updateButtonStates();
}

function updateReplayStepDisplay(stepIdx, shouldPlaySound = false) {
  if (stepIdx < 0 || stepIdx >= historyStates.length) return;
  clearBoardSelection();
  clearTacticsHint();

  reviewingIndex = stepIdx;
  const snap = historyStates[stepIdx];

  board = cloneBoardState(snap.board);
  hands = JSON.parse(JSON.stringify(snap.hands));
  lastMove = snap.move || null;

  renderBoard();
  updateTroopsAndSituation();
  updateWarlordQuotes();
  updateReviewModeUI();

  if (shouldPlaySound && stepIdx > 0) {
    playPieceSound();
  }

  const pLast = document.getElementById('player-last-move-disp');
  const aiLast = document.getElementById('ai-last-move-disp');
  const pThink = document.getElementById('player-thinking-disp');
  const aiThink = document.getElementById('ai-thinking-disp');

  if (stepIdx === 0) {
    if (pLast) pLast.style.display = 'none';
    if (aiLast) aiLast.style.display = 'none';
    if (pThink) pThink.style.display = 'none';
    if (aiThink) aiThink.style.display = 'none';
    updateTurnFocus(null);
    clearWarlordResultPlaques();

    setOrderMessage({
      line1: `【合戦絵巻鑑賞】第0手 ── 初期陣形の構えに候`,
      line2: '［▶］または［▶ 自動］を押して初手より開戦されよ。'
    }, false, 'replay');
    return;
  }

  const m = snap.move;
  const isPlayerMove = (m.owner === 'PLAYER');
  const officialMoveTxt = formatOfficialKifuMove(m, stepIdx - 1);
  const metric = snap.metrics || { timeSec: '1.0', depth: 1, targetDepth: 1 };

  updateTurnFocus(m.owner);

  if (isPlayerMove) {
    if (pLast) { pLast.innerHTML = `${officialMoveTxt}`; pLast.style.display = 'inline-flex'; }
    if (aiLast) aiLast.style.display = 'none';
    if (pThink) {
      pThink.innerHTML = `✔ <b>${metric.timeSec}秒</b> (深さ${metric.depth})`;
      pThink.className = 'warlord-thinking-inline timer-confirmed-box';
      pThink.style.display = 'inline-flex';
    }
    if (aiThink) aiThink.style.display = 'none';
  } else {
    if (aiLast) { aiLast.innerHTML = `${officialMoveTxt}`; aiLast.style.display = 'inline-flex'; }
    if (pLast) pLast.style.display = 'none';
    if (aiThink) {
      aiThink.innerHTML = `✔ <b>${metric.timeSec}秒</b> (深さ${metric.depth})`;
      aiThink.className = 'warlord-thinking-inline timer-confirmed-box';
      aiThink.style.display = 'inline-flex';
    }
    if (pThink) pThink.style.display = 'none';
  }

  const isEndStep = (stepIdx === historyStates.length - 1);
  const pMax = getPlayerMaxTroops();
  const aiMax = getAiMaxTroops();
  const pLoss = snap.pLossPct || 0;
  const aiLoss = snap.aiLossPct || 0;
  const pCur = Math.max(100, Math.round(pMax * ((100 - pLoss) / 100)));
  const aiCur = Math.max(100, Math.round(aiMax * ((100 - aiLoss) / 100)));

  let actionNotice = '';
  if (m.promote) actionNotice = ' 🔥成駒覚醒！';
  else if (m.isCap) actionNotice = ' ⚔敵駒討捕！';

  if (isEndStep) {
    const isPlayerWinner = (settledWinnerOwner === 'PLAYER') || (snap.pPct > snap.aiPct);
    const winnerName = isPlayerWinner 
      ? (isExhibitionActive ? getTargetAIData(exhibitionSenteTarget).name : PLAYER_WARLORDS[currentMyWarlordId].name)
      : (isExhibitionActive ? getTargetAIData(exhibitionGoteTarget).name : WARLORDS_DATA[currentAiLevel].name);

    showWarlordResultPlaque(isPlayerWinner ? 'PLAYER' : 'AI');
    setOrderMessage({
      line1: `【終局結び】第${stepIdx}手にて <b>${winnerName}</b> の勝ち！`,
      line2: `最後まで一手乱れぬ名局にござる。［⏮］で初手へ、［⚔ 対局へ戻る］で平時へ。`
    }, false, 'settle');
  } else {
    clearWarlordResultPlaques();
    setOrderMessage({
      line1: `第${stepIdx}手 ── <b style="color:#ffd700;">${officialMoveTxt}</b>${actionNotice}`,
      line2: `⏱ 考慮 ${metric.timeSec}秒 ｜ ［残存兵力：我が軍 ${pCur.toLocaleString()} 兵 vs 敵軍 ${aiCur.toLocaleString()} 兵］`
    }, false, isPlayerMove ? 'player' : 'enemy');
  }
}

function exitReplayMode() {
  playUiClickSound();
  stopAutoReplay();
  stopTurnTimer();
  clearAiHardTimeout();
  stopExhibitionTimer();
  clearBoardSelection();
  clearTacticsHint();

  if (savedActiveBattle) {
    const isSavedExhibition = !!savedActiveBattle.isExhibitionActive;

    if (isSavedExhibition) {
      isExhibitionActive = true;
      isPastReplayActive = false;
      exhibitionSenteTarget = savedActiveBattle.exhibitionSenteTarget;
      exhibitionGoteTarget = savedActiveBattle.exhibitionGoteTarget;
      exhibitionSpeed = savedActiveBattle.exhibitionSpeed || 'normal';

      board = cloneBoardState(savedActiveBattle.board);
      hands = JSON.parse(JSON.stringify(savedActiveBattle.hands));
      turn = savedActiveBattle.turn;
      battleStartTurn = savedActiveBattle.battleStartTurn || 'PLAYER';
      isGameOver = false;

      historyStates = JSON.parse(JSON.stringify(savedActiveBattle.historyStates));
      lastMove = savedActiveBattle.lastMove;
      reviewingIndex = historyStates.length - 1;
      totalTimeSpentMs = savedActiveBattle.totalTimeSpentMs || { PLAYER: 0, AI: 0 };
      movesCountBySide = savedActiveBattle.movesCountBySide || { PLAYER: 0, AI: 0 };
      exhibitionAchievedDepth = savedActiveBattle.exhibitionAchievedDepth || 1;
      exhibitionTargetDepth = savedActiveBattle.exhibitionTargetDepth || 4;
      exhibitionTotalNodes = savedActiveBattle.exhibitionTotalNodes || 0;
      settledWinnerOwner = savedActiveBattle.settledWinnerOwner || null;

      const sData = getTargetAIData(exhibitionSenteTarget);
      const gData = getTargetAIData(exhibitionGoteTarget);
      const sTroops = sData.baseTroops || sData.maxTroops || 10000;
      const gTroops = gData.maxTroops || gData.baseTroops || 10000;

      document.getElementById('player-name-disp').innerHTML = `${getKomaMarkHtml(true)}${getWarlordDisplayNameHtml(sData)}`;
      document.getElementById('player-clan-disp').textContent = sData.clan;
      document.getElementById('player-troops-disp').textContent = `${sTroops.toLocaleString()} / ${sTroops.toLocaleString()} 兵`;

      document.getElementById('ai-name-disp').innerHTML = `${getKomaMarkHtml(false)}${getWarlordDisplayNameHtml(gData)}`;
      document.getElementById('ai-clan-disp').textContent = gData.clan;
      document.getElementById('ai-troops-disp').textContent = `${gTroops.toLocaleString()} / ${gTroops.toLocaleString()} 兵`;

      const enemyChangeBtn = document.getElementById('btn-enemy-change');
      const playerChangeBtn = document.getElementById('btn-player-change');
      if (enemyChangeBtn) enemyChangeBtn.style.display = 'none';
      if (playerChangeBtn) playerChangeBtn.style.display = 'none';

      updateTurnLabels();
      renderMainPortraits();
      updateTurnFocus(turn);
      renderBoard();
      updateTroopsAndSituation();
      updateWarlordQuotes();
      updateReviewModeUI();
      updateButtonStates();

      savedActiveBattle = null;
      triggerCutin('御前試合を再開いたし候！', true);
      scheduleNextExhibitionTurn();

    } else {
      currentMyWarlordId = savedActiveBattle.currentMyWarlordId;
      currentAiLevel = savedActiveBattle.currentAiLevel;
      setPlayerWarlord(currentMyWarlordId);
      selectConquestProvince(currentAiLevel);

      board = cloneBoardState(savedActiveBattle.board);
      hands = JSON.parse(JSON.stringify(savedActiveBattle.hands));
      turn = savedActiveBattle.turn;
      battleStartTurn = savedActiveBattle.battleStartTurn || 'PLAYER';
      isGameOver = false;

      historyStates = JSON.parse(JSON.stringify(savedActiveBattle.historyStates));
      lastMove = savedActiveBattle.lastMove;
      reviewingIndex = historyStates.length - 1;
      hintUsedCount = savedActiveBattle.hintUsedCount;
      awakenedHintCount = savedActiveBattle.awakenedHintCount;
      totalTimeSpentMs = savedActiveBattle.totalTimeSpentMs || { PLAYER: 0, AI: 0 };
      movesCountBySide = savedActiveBattle.movesCountBySide || { PLAYER: 0, AI: 0 };
      settledWinnerOwner = savedActiveBattle.settledWinnerOwner || null;

      savedActiveBattle = null;
      isPastReplayActive = false;
      isExhibitionActive = false;

      const enemyChangeBtn = document.getElementById('btn-enemy-change');
      const playerChangeBtn = document.getElementById('btn-player-change');
      if (enemyChangeBtn) enemyChangeBtn.style.display = 'inline-flex';
      if (playerChangeBtn) playerChangeBtn.style.display = 'inline-flex';

      updateTurnLabels();
      updateTurnFocus(turn);
      renderBoard();
      updateTroopsAndSituation();
      updateWarlordQuotes();
      updateReviewModeUI();
      updateButtonStates();

      triggerCutin('真剣勝負へ復帰！', true);
      startTurnTimer(turn, (turn === 'PLAYER' ? PLAYER_WARLORDS[currentMyWarlordId].name : WARLORDS_DATA[currentAiLevel].name));
    }

  } else {
    isPastReplayActive = false;
    isExhibitionActive = false;
    isGameOver = true;
    turn = null;
    reviewingIndex = -1;
    settledWinnerOwner = null;
    
    const enemyChangeBtn = document.getElementById('btn-enemy-change');
    const playerChangeBtn = document.getElementById('btn-player-change');
    if (enemyChangeBtn) enemyChangeBtn.style.display = 'inline-flex';
    if (playerChangeBtn) playerChangeBtn.style.display = 'inline-flex';

    setPlayerWarlord(currentMyWarlordId);
    selectConquestProvince(currentAiLevel);
    initBoardState();

    const sitBadge = document.getElementById('situation-badge');
    const sitText = document.getElementById('situation-text');
    if (sitBadge) {
      sitBadge.className = 'situation-badge badge-gokaku';
      sitBadge.textContent = '【互角】';
    }
    if (sitText) {
      sitText.textContent = '両軍ともに布陣堅牢、白兵戦の機を伺っております。';
    }

    const pMax = getPlayerMaxTroops();
    const aiMax = getAiMaxTroops();
    const pBar = document.getElementById('player-troops-bar');
    const aiBar = document.getElementById('ai-troops-bar');
    const pDisp = document.getElementById('player-troops-disp');
    const aiDisp = document.getElementById('ai-troops-disp');
    if (pBar) pBar.style.width = '100%';
    if (aiBar) aiBar.style.width = '100%';
    if (pDisp) pDisp.textContent = `${pMax.toLocaleString()} / ${pMax.toLocaleString()} 兵`;
    if (aiDisp) aiDisp.textContent = `${aiMax.toLocaleString()} / ${aiMax.toLocaleString()} 兵`;

    updateButtonStates();
    triggerCutin('初期布陣へと立ち返り候', false);
    setOrderMessage({
      line1: '合戦絵巻の鑑賞が結びとなり候。',
      line2: '「対局開始」を押して新たな合戦を始められよ！'
    }, false, 'player');
  }
}

function generateStrategistEvaluationText() {
  let pData = null, eData = null;

  if (isExhibitionActive) {
    pData = getTargetAIData(exhibitionSenteTarget);
    eData = getTargetAIData(exhibitionGoteTarget);
  } else {
    pData = PLAYER_WARLORDS[currentMyWarlordId] || PLAYER_WARLORDS['sanada'];
    eData = WARLORDS_DATA[currentAiLevel] || WARLORDS_DATA[1];
  }

  const currentSnap = (reviewingIndex >= 0 && historyStates[reviewingIndex]) 
    ? historyStates[reviewingIndex] 
    : (historyStates[historyStates.length - 1] || null);

  const curBoard = currentSnap ? currentSnap.board : board;
  const pPct = currentSnap ? currentSnap.pPct : 50;
  const aiPct = currentSnap ? currentSnap.aiPct : 50;
  const totalMoves = (reviewingIndex >= 0) ? reviewingIndex : getMoveCount();
  const diffPct = pPct - aiPct;

  if (isGameOver) {
    const isPlayerWin = (settledWinnerOwner === 'PLAYER') || (!settledWinnerOwner && pPct > aiPct);
    const isDraw = (settledWinnerOwner === 'DRAW');

    if (isDraw) {
      return `【軍師総括】互いに一歩も譲らぬ名局！ 同一局面四回の千日手により、痛み分けの引き分けにござる。`;
    }

    if (isPlayerWin) {
      if (isExhibitionActive) {
        return `【御前総括】先手・${pData.name}の怒涛の攻勢が実を結び、後手陣の急所を的確に突いて本陣壊滅に至り候。見事なる棋芸にござる。`;
      } else {
        const moveList = getMoveObjectsList();
        const lastMoveObj = moveList[moveList.length - 1];
        const lastActionStr = lastMoveObj?.promote ? '成駒の電撃突破' : (lastMoveObj?.isCap ? '敵防壁の討捕' : '包囲網の狭撃');
        return `【軍師総括】我が軍の快勝！ ${lastActionStr}が見事に奏功し、${eData.name}の本陣を完全包囲して討ち取り候。天晴れなる采配にござる！`;
      }
    } else {
      if (isExhibitionActive) {
        return `【御前総括】後手・${eData.name}の鉄壁の受けと鋭利なる反撃が冴え渡り、先手陣を圧倒して勝勢を築き上げ候。`;
      } else {
        return `【軍師総括】無念の本陣陥落… ${eData.name}の執拗な攻めに対し、受けの手筋が一歩遅れを取り候。再起の陣形再建を期すべし。`;
      }
    }
  }

  if (totalMoves <= 12) {
    return `【序盤布陣評定】第${totalMoves}手。両軍陣容を整える刻。大駒（飛車・角行）の道を開きつつ、金銀による玉囲いの構築を急ぐべし。`;
  } else if (totalMoves <= 32) {
    if (diffPct >= 20) {
      return `【中盤戦況評定】我が軍の前線部隊が敵の防衛線を突破し、好拠点を確保。敵の浮き駒を狙い撃つ強襲の好機に候。`;
    } else if (diffPct <= -20) {
      return `【中盤戦況評定】敵軍の圧力が自陣へ迫りつつあり候。無理な攻めは自重し、まずは金銀の連結を強めて防壁を固められよ。`;
    } else {
      return `【中盤白兵評定】第${totalMoves}手。天下分水嶺の激突。歩の叩き合いと拠点争奪が勝敗の分かれ目となっております。`;
    }
  } else {
    if (isCheckState('PLAYER', curBoard)) {
      return `【終盤危急評定】我が本陣に王手の急襲！ 玉の逃げ道を確保し、持ち駒による合駒（あいごま）で急場を凌ぐべし！`;
    } else if (isCheckState('AI', curBoard)) {
      return `【終盤勝機評定】敵玉へ王手の一撃！ 逃げ道を桂馬や香車で確実に断ち、玉を包むように寄せ切るべし！`;
    } else if (diffPct >= 25) {
      return `【終盤寄せ評定】敵玉は包囲網の中にあり。駒の損得に囚われず、最短の手数で詰めろを連続して仕掛けるべし。`;
    } else if (diffPct <= -25) {
      return `【終盤防戦評定】敵の寄せ足が極めて速し。一手の遅れが命取りとなる局面、自玉の安全度を再点検されよ。`;
    } else {
      return `【終盤激戦評定】両軍玉将が接近する一手争いの死闘。自玉が詰まないか冷静に見極め、敵陣の喉首を狙われよ。`;
    }
  }
}

function openConquestMapModal() {
  playUiClickSound();
  stopAutoReplay();
  clearBoardSelection();
  updateConquestMapUI();
  updateButtonStates();
  document.getElementById('conquest-modal').style.display = 'flex';
}

function closeConquestMapModal() {
  playUiClickSound();
  document.getElementById('conquest-modal').style.display = 'none';
}

function confirmConquestTarget() {
  if (!isGameOver && !isReviewingPast()) return;
  playUiClickSound();
  selectConquestProvince(currentAiLevel);
  closeConquestMapModal();
}

function selectConquestProvince(lvl) {
  if (!isGameOver && !isReviewingPast()) return;
  const safeLvl = Math.min(10, lvl);
  const clearedCount = clearedProvinces.length;
  const maxAvailableLevel = clearedCount > 0 ? Math.min(10, Math.max(...clearedProvinces) + 1) : 1;
  
  if (!clearedProvinces.includes(safeLvl) && safeLvl > maxAvailableLevel) return;

  currentAiLevel = safeLvl;
  const w = WARLORDS_DATA[safeLvl];
  const p = PLAYER_WARLORDS[currentMyWarlordId];

  initBoardState();

  const pMax = getPlayerMaxTroops();
  document.getElementById('ai-name-disp').textContent = w.name;
  document.getElementById('ai-clan-disp').textContent = `${w.clan} (Lv.${safeLvl})`;
  document.getElementById('ai-quote-disp').textContent = w.quotes.opening || w.quotes.default;
  document.getElementById('ai-troops-disp').textContent = `${w.maxTroops.toLocaleString()} / ${w.maxTroops.toLocaleString()} 兵`;
  document.getElementById('player-troops-disp').textContent = `${pMax.toLocaleString()} / ${pMax.toLocaleString()} 兵`;

  const aiBox = document.getElementById('ai-avatar-container');
  if (aiBox) aiBox.innerHTML = getWarlordPortraitHtml(w, true, 'ai');

  const enemyChangeBtn = document.getElementById('btn-enemy-change');
  if (enemyChangeBtn && !isExhibitionActive) {
    enemyChangeBtn.textContent = '⚔ 敵将変更';
    enemyChangeBtn.style.display = 'inline-flex';
  }
  
  const sitBadge = document.getElementById('situation-badge');
  const sitText = document.getElementById('situation-text');
  if (sitBadge) {
    sitBadge.className = 'situation-badge badge-gokaku';
    sitBadge.textContent = '【互角】';
  }
  if (sitText) {
    sitText.textContent = '両軍ともに布陣堅牢、白兵戦の機を伺っております。';
  }

  updateTurnLabels();
  updateWarlordBGM(safeLvl);
  updateConquestMapUI();
  updateButtonStates();

  const rivalKey = `${currentMyWarlordId}_${currentAiLevel}`;
  const levelHint = w.tacticsHint ? `【${p.strategistShort}の兵法】${w.tacticsHint}` : '';

  if (RIVALRIES[rivalKey]) {
    setOrderMessage({
      line1: RIVALRIES[rivalKey].title,
      line2: `${levelHint} 「対局開始」を押して雌雄を決されよ！`
    }, true, 'alert');
  } else {
    setOrderMessage({
      line1: `${w.province}・「${w.name}」との決戦に候！`,
      line2: `${levelHint} 「対局開始」を押されよ。`
    }, false, 'player');
  }
  updateRivalryButton();
}

function updateConquestMapUI() {
  const clearedCount = clearedProvinces.length;
  const pct = Math.round((clearedCount / 10) * 100);

  const pctDisp = document.getElementById('conquest-pct-disp');
  const pctBar = document.getElementById('conquest-pct-bar');
  const clrCount = document.getElementById('conquest-cleared-count');
  if (pctDisp) pctDisp.textContent = `${pct}%`;
  if (pctBar) pctBar.style.width = `${pct}%`;
  if (clrCount) clrCount.textContent = `${clearedCount} / 10 将平定`;

  const totalTroops = getPlayerMaxTroops();
  const baseTroops = PLAYER_WARLORDS[currentMyWarlordId]?.baseTroops || 3000;
  const bonusTroops = totalTroops - baseTroops;
  const growthDisp = document.getElementById('conquest-total-troops-disp');
  const bonusDisp = document.getElementById('conquest-troops-bonus-disp');
  if (growthDisp) growthDisp.textContent = `${totalTroops.toLocaleString()} 兵`;
  if (bonusDisp) bonusDisp.textContent = `（平定ボーナス：+${bonusTroops.toLocaleString()} 兵）`;

  const maxAvailableLevel = clearedCount > 0 ? Math.min(10, Math.max(...clearedProvinces) + 1) : 1;

  for (let i = 1; i <= 10; i++) {
    const n = document.getElementById(`map-node-${i}`);
    if (n) {
      n.classList.remove('cleared', 'current', 'locked');
      if (clearedProvinces.includes(i)) n.classList.add('cleared');
      else if (i === currentAiLevel) n.classList.add('current');
      else if (i > maxAvailableLevel) n.classList.add('locked');
    }
  }

  const l = document.getElementById('conquest-warlord-list');
  if (!l) return;
  l.innerHTML = '';
  for (let i = 1; i <= 10; i++) {
    const w = WARLORDS_DATA[i];
    const isCleared = clearedProvinces.includes(i);
    const isLocked = !isCleared && (i > maxAvailableLevel);
    const isCurrent = (i === currentAiLevel);

    const d = document.createElement('div');
    d.className = `conquest-card-item btn-3d ${isCurrent ? 'selected' : ''} ${isCleared ? 'cleared' : ''} ${isLocked ? 'locked' : ''}`;
    
    let badgeHtml = '';
    if (isCleared) badgeHtml = `<span class="conquest-status-badge badge-conquered">平定済</span>`;
    else if (isLocked) badgeHtml = `<span class="conquest-status-badge badge-locked">未開放</span>`;
    else badgeHtml = `<span class="conquest-status-badge badge-challenge">進軍可</span>`;

    d.innerHTML = `
      <div class="conquest-card-left">
        <div class="conquest-avatar-thumb">${getWarlordPortraitHtml(w, false)}</div>
        <div class="conquest-card-info">
          <div class="conquest-card-title">Lv.${i} ${w.province} ｜ ${w.name}</div>
          <div class="conquest-card-clan">${w.clan} （動員 ${w.maxTroops.toLocaleString()} 兵）</div>
          <div class="conquest-card-feature">⚔ ${w.featureShort}</div>
        </div>
      </div>
      <div>${badgeHtml}</div>`;

    if (!isLocked) d.onclick = () => { playUiClickSound(); selectConquestProvince(i); closeConquestMapModal(); };
    l.appendChild(d);
  }
}

function openPlayerWarlordModal() {
  playUiClickSound();
  stopAutoReplay();
  clearBoardSelection();
  const l = document.getElementById('player-warlord-list');
  if (!l) return;
  l.innerHTML = '';
  const currentTotalTroops = getPlayerMaxTroops();

  for (let k in PLAYER_WARLORDS) {
    const p = PLAYER_WARLORDS[k];
    const d = document.createElement('div');
    d.className = `warlord-select-card btn-3d ${k === currentMyWarlordId ? 'active' : ''}`;
    d.innerHTML = `
      <div class="card-avatar-mini" style="background:${p.bgGrad};">${getWarlordPortraitHtml(p, false)}</div>
      <div class="card-info-col">
        <div class="card-name-title">${p.name}</div>
        <div class="card-clan-tag">${p.clan}（総動員 ${currentTotalTroops.toLocaleString()} 兵）</div>
        <div class="card-strategist-tag">軍師: ${p.strategistName} (${p.strategistTitle})</div>
      </div>`;
    d.onclick = () => {
      playUiClickSound();
      setPlayerWarlord(k);
      closePlayerWarlordModal();
      const conquestModal = document.getElementById('conquest-modal');
      if (conquestModal && conquestModal.style.display === 'flex') updateConquestMapUI();
    };
    l.appendChild(d);
  }
  updateButtonStates();
  document.getElementById('player-warlord-modal').style.display = 'flex';
}

function closePlayerWarlordModal() {
  playUiClickSound();
  document.getElementById('player-warlord-modal').style.display = 'none';
}

function confirmPlayerWarlord() {
  if (!isGameOver && !isReviewingPast()) return;
  playUiClickSound();
  setPlayerWarlord(currentMyWarlordId);
  closePlayerWarlordModal();
}

function setPlayerWarlord(k) {
  if (!isGameOver && !isReviewingPast()) return;
  currentMyWarlordId = k;
  try { localStorage.setItem('shogi_my_warlord', k); } catch (e) {}
  const p = PLAYER_WARLORDS[k];
  const pMax = getPlayerMaxTroops();

  document.documentElement.style.setProperty('--player-theme-color', p.themeColor);
  document.getElementById('player-name-disp').textContent = p.name;
  document.getElementById('player-clan-disp').textContent = p.clan;
  document.getElementById('player-quote-disp').textContent = p.quotes.opening || p.quotes.default;
  document.getElementById('player-troops-disp').textContent = `${pMax.toLocaleString()} / ${pMax.toLocaleString()} 兵`;
  
  const pBox = document.getElementById('player-avatar-container');
  if (pBox) pBox.innerHTML = getWarlordPortraitHtml(p, true, 'player');

  const playerChangeBtn = document.getElementById('btn-player-change');
  if (playerChangeBtn && !isExhibitionActive) {
    playerChangeBtn.style.display = 'inline-flex';
  }

  updateTurnLabels();
  updateStrategistUI();
  updateButtonStates();
  selectConquestProvince(currentAiLevel);
}

function downloadKifu() {
  playUiClickSound();
  const isPlayerSente = (battleStartTurn === 'PLAYER');
  let senteName = '', goteName = '';

  if (isExhibitionActive) {
    senteName = getTargetAIData(exhibitionSenteTarget).name;
    goteName = getTargetAIData(exhibitionGoteTarget).name;
  } else {
    senteName = isPlayerSente ? PLAYER_WARLORDS[currentMyWarlordId].name : WARLORDS_DATA[currentAiLevel].name;
    goteName = isPlayerSente ? WARLORDS_DATA[currentAiLevel].name : PLAYER_WARLORDS[currentMyWarlordId].name;
  }

  const now = new Date();
  const dateStr = `${now.getFullYear()}/${(now.getMonth()+1).toString().padStart(2,'0')}/${now.getDate().toString().padStart(2,'0')} ${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}`;

  let txt = `#KIF version=2.0 encoding=UTF-8\n開始日時：${dateStr}\n棋戦：将棋王 2026 〜 天下統一・戦国決戦 〜\n手合割：平手\n先手：${senteName}\n後手：${goteName}\n手数----指手---------消費時間--\n`;

  let totalSec = { SENTE: 0, GOTE: 0 };
  const moveList = getMoveObjectsList();
  const metricList = getMoveMetricsList();

  moveList.forEach((m, i) => {
    const isSenteMove = (i % 2 === 0);
    const sideKey = isSenteMove ? 'SENTE' : 'GOTE';
    const metric = metricList[i] || { timeSec: '1', depth: 1 };
    const stepSec = Math.max(1, Math.round(parseFloat(metric.timeSec) || 1));
    totalSec[sideKey] += stepSec;

    const mMin = Math.floor(stepSec / 60);
    const mSec = stepSec % 60;
    const timeStepStr = `${mMin}:${mSec.toString().padStart(2, '0')}`;

    const tHour = Math.floor(totalSec[sideKey] / 3600);
    const tMin = Math.floor((totalSec[sideKey] % 3600) / 60);
    const tSec = totalSec[sideKey] % 60;
    const timeTotalStr = `${tHour.toString().padStart(2,'0')}:${tMin.toString().padStart(2,'0')}:${tSec.toString().padStart(2,'0')}`;

    const officialKifMove = formatOfficialKifuMove(m, i, true);
    const stepNumStr = (i + 1).toString().padStart(4, ' ');
    const paddedMove = officialKifMove.padEnd(7, '　');

    txt += `${stepNumStr} ${paddedMove} ( ${timeStepStr}/${timeTotalStr})\n`;
  });

  if (isGameOver) {
    const totalMoves = getMoveCount();
    txt += `${(totalMoves + 1).toString().padStart(4, ' ')} 投了         ( 0:01/00:00:00)\n`;
    const lastWinner = (totalMoves % 2 === 1) ? '先手' : '後手';
    txt += `まで${totalMoves}手にて${lastWinner}の勝ち\n`;
  }

  const b = new Blob([txt], { type: 'text/plain;charset=UTF-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = `将棋王_公式合戦棋譜_${senteName}対${goteName}.kif`;
  a.click();
}

function saveBattleRecord(resultType, resultLabel) {
  const moveCount = getMoveCount();
  if (moveCount < 5) return;
  const now = new Date();
  const dateStr = `${now.getFullYear()}/${(now.getMonth()+1).toString().padStart(2,'0')}/${now.getDate().toString().padStart(2,'0')} ${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}`;
  
  let pName = '', eName = '', eProvince = '';
  if (isExhibitionActive) {
    pName = getTargetAIData(exhibitionSenteTarget).name;
    eName = getTargetAIData(exhibitionGoteTarget).name;
    eProvince = '御前試合';
  } else {
    pName = PLAYER_WARLORDS[currentMyWarlordId].name;
    eName = WARLORDS_DATA[currentAiLevel].name;
    eProvince = WARLORDS_DATA[currentAiLevel].province;
  }

  const pTotalSec = Math.round((totalTimeSpentMs.PLAYER || 0) / 1000);
  const aiTotalSec = Math.round((totalTimeSpentMs.AI || 0) / 1000);
  const pAvgSec = movesCountBySide.PLAYER > 0 ? ((pTotalSec / movesCountBySide.PLAYER).toFixed(1)) : '0.0';
  const aiAvgSec = movesCountBySide.AI > 0 ? ((aiTotalSec / movesCountBySide.AI).toFixed(1)) : '0.0';

  const effectiveResult = (resultType === 'exhibition' && resultLabel?.includes('千日手')) ? 'draw' : resultType;

  const record = {
    id: Date.now(),
    date: dateStr,
    playerWarlordId: isExhibitionActive ? exhibitionSenteTarget : currentMyWarlordId,
    playerWarlordName: pName,
    playerTroops: getPlayerMaxTroops(),
    enemyLevel: currentAiLevel,
    enemyName: eName,
    enemyProvince: eProvince,
    enemyTroops: getAiMaxTroops(),
    result: effectiveResult,
    resultLabel: resultLabel,
    movesCount: moveCount,
    sente: (battleStartTurn === 'PLAYER') ? '先手' : '後手',
    battleStartTurn: battleStartTurn,
    hintUsed: hintUsedCount,
    awakenedHintUsed: awakenedHintCount,
    isExhibition: !!isExhibitionActive,
    exhibitionSpeed: isExhibitionActive ? exhibitionSpeed : null,
    timeStats: { playerTotalSec: pTotalSec, playerAvgSec: pAvgSec, aiTotalSec: aiTotalSec, aiAvgSec: aiAvgSec },
    historyStates: JSON.parse(JSON.stringify(historyStates)),
    moveObjectsHistory: JSON.parse(JSON.stringify(getMoveObjectsList())),
    moveMetricsHistory: JSON.parse(JSON.stringify(getMoveMetricsList())),
    exhibitionSenteTarget: isExhibitionActive ? exhibitionSenteTarget : null,
    exhibitionGoteTarget: isExhibitionActive ? exhibitionGoteTarget : null
  };

  try {
    const storageKey = isExhibitionActive ? 'shogi_battle_records_exhibition' : 'shogi_battle_records_player';
    let records = JSON.parse(localStorage.getItem(storageKey) || '[]');
    records.unshift(record);
    if (records.length > 50) records = records.slice(0, 50);
    localStorage.setItem(storageKey, JSON.stringify(records));
  } catch (e) {}
}

function openHistoryModal() {
  playUiClickSound();
  stopAutoReplay();
  clearBoardSelection();
  renderBattleHistoryList();
  document.getElementById('battle-history-modal').style.display = 'flex';
}

function closeHistoryModal() {
  playUiClickSound();
  document.getElementById('battle-history-modal').style.display = 'none';
}

function switchHistoryTab(tab) {
  playUiClickSound();
  currentHistoryTab = tab;
  document.getElementById('tab-btn-history-player').classList.toggle('active', tab === 'player');
  document.getElementById('tab-btn-history-exhibition').classList.toggle('active', tab === 'exhibition');
  
  const wSelect = document.getElementById('filter-warlord');
  const eSelect = document.getElementById('filter-level');
  const enemyLabel = document.getElementById('filter-enemy-label');

  if (tab === 'player') {
    if (enemyLabel) enemyLabel.textContent = '敵将:';
    if (wSelect) {
      wSelect.innerHTML = `
        <option value="all">すべて</option>
        <option value="sanada">真田幸村</option>
        <option value="keiji">前田慶次</option>
        <option value="masamune">伊達政宗</option>
        <option value="kanetsugu">直江兼続</option>
        <option value="tadakatsu">本多忠勝</option>
      `;
    }
    if (eSelect) {
      eSelect.innerHTML = `
        <option value="all">すべての敵将</option>
        <option value="1">Lv.1 木下藤吉郎</option>
        <option value="2">Lv.2 前田利家</option>
        <option value="3">Lv.3 柴田勝家</option>
        <option value="4">Lv.4 浅井長政</option>
        <option value="5">Lv.5 明智光秀</option>
        <option value="6">Lv.6 上杉謙信</option>
        <option value="7">Lv.7 武田信玄</option>
        <option value="8">Lv.8 織田信長</option>
        <option value="9">Lv.9 豊臣秀吉</option>
        <option value="10">Lv.10 徳川家康</option>
      `;
    }
  } else {
    if (enemyLabel) enemyLabel.textContent = '方式:';
    if (wSelect) {
      wSelect.innerHTML = `
        <option value="all">すべての対陣</option>
        <option value="lvl_1">Lv.1 木下藤吉郎</option>
        <option value="lvl_2">Lv.2 前田利家</option>
        <option value="lvl_3">Lv.3 柴田勝家</option>
        <option value="lvl_4">Lv.4 浅井長政</option>
        <option value="lvl_5">Lv.5 明智光秀</option>
        <option value="lvl_6">Lv.6 上杉謙信</option>
        <option value="lvl_7">Lv.7 武田信玄</option>
        <option value="lvl_8">Lv.8 織田信長</option>
        <option value="lvl_9">Lv.9 豊臣秀吉</option>
        <option value="lvl_10">Lv.10 徳川家康</option>
        <option value="nanban">蒲生氏郷 [MicroMax系]</option>
        <option value="kenshi">柳生石舟斎 [Sunfish系]</option>
        <option value="inja">黒田如水 [Bonanza系]</option>
        <option value="sokei">大橋宗桂 [Apery系]</option>
        <option value="sanada">真田幸村 (軍師AI)</option>
        <option value="keiji">前田慶次 (軍師AI)</option>
        <option value="masamune">伊達政宗 (軍師AI)</option>
        <option value="kanetsugu">直江兼続 (軍師AI)</option>
        <option value="tadakatsu">本多忠勝 (軍師AI)</option>
      `;
    }
    if (eSelect) {
      eSelect.innerHTML = `
        <option value="all">すべての方式</option>
        <option value="normal">通常本将棋</option>
        <option value="fast">早指し戦</option>
      `;
    }
  }
  renderBattleHistoryList();
}

function renderBattleHistoryList() {
  const isPlayerTab = (currentHistoryTab === 'player');
  const storageKey = isPlayerTab ? 'shogi_battle_records_player' : 'shogi_battle_records_exhibition';
  let records = [];
  try { records = JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch (e) { records = []; }

  if (records.length === 0 && isPlayerTab) {
    try {
      const old = JSON.parse(localStorage.getItem('shogi_battle_records') || '[]');
      if (old.length > 0) records = old.filter(r => !r.isExhibition);
    } catch (e) {}
  }

  const resF = document.getElementById('filter-result')?.value || 'all';
  const warF = document.getElementById('filter-warlord')?.value || 'all';
  const lvlF = document.getElementById('filter-level')?.value || 'all';
  const summaryStripEl = document.getElementById('history-summary-strip');

  if (isPlayerTab) {
    const pTotal = records.length;
    const pWins = records.filter(r => r.result === 'win').length;
    const pLoses = records.filter(r => r.result === 'lose').length;
    const pDraws = records.filter(r => r.result === 'draw').length;
    const pWinRate = pTotal > 0 ? Math.round((pWins / (pTotal - pDraws || 1)) * 100) : 0;

    let rankTitle = '初陣の若武者';
    if (pTotal >= 10 && pWinRate >= 80) rankTitle = '天下無双';
    else if (pTotal >= 5 && pWinRate >= 60) rankTitle = '歴戦の覇者';
    else if (pWins >= 3) rankTitle = '一騎当千';

    if (summaryStripEl) {
      summaryStripEl.innerHTML = `
        <span class="summary-rank-tag">🏆 ${rankTitle}</span>
        <span class="summary-stats-txt">通算 <b>${pTotal}</b>戦 <b>${pWins}</b>勝 <b>${pLoses}</b>敗 <b>${pDraws}</b>分（勝率 <b>${pWinRate}%</b>）</span>
      `;
    }
  } else {
    const exhTotal = records.length;
    let instWins = 0, warlordWins = 0;
    records.forEach(r => {
      if (r.resultLabel && r.resultLabel.includes('勝')) {
        const match = r.resultLabel.match(/：(.+)勝/);
        if (match) {
          const wName = match[1];
          if (wName.includes('蒲生') || wName.includes('柳生') || wName.includes('如水') || wName.includes('宗桂') || wName.includes('南蛮') || wName.includes('剣士') || wName.includes('隠者')) instWins++;
          else warlordWins++;
        }
      }
    });

    if (summaryStripEl) {
      summaryStripEl.innerHTML = `
        <span class="summary-rank-tag">⚔ 御前武芸録</span>
        <span class="summary-stats-txt">通算 <b>${exhTotal}</b>戦 ｜ 客分英傑 <b>${instWins}</b>勝 vs 戦国武将 <b>${warlordWins}</b>勝</span>
      `;
    }
  }

  const filtered = records.filter(r => {
    if (resF !== 'all' && r.result !== resF) return false;
    if (isPlayerTab) {
      if (warF !== 'all' && r.playerWarlordId !== warF) return false;
      if (lvlF !== 'all' && r.enemyLevel !== parseInt(lvlF, 10)) return false;
    } else {
      if (warF !== 'all' && r.playerWarlordId !== warF && r.exhibitionSenteTarget !== warF) return false;
      if (lvlF !== 'all' && r.exhibitionSpeed !== lvlF) return false;
    }
    return true;
  });

  const listEl = document.getElementById('history-records-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  if (filtered.length === 0) {
    listEl.innerHTML = `<div style="text-align:center; padding:30px 10px; color:#c4aa76; font-size:12px;">条件に合致する合戦記録はござらぬ。</div>`;
    return;
  }

  filtered.forEach(r => {
    const card = document.createElement('div');
    card.className = 'history-record-card';

    let badgeClass = 'badge-lose';
    if (r.result === 'win') badgeClass = 'badge-win';
    else if (r.result === 'draw') badgeClass = 'badge-draw';
    else if (r.result === 'exhibition') {
      badgeClass = (r.exhibitionSpeed === 'fast') ? 'badge-exhibition-hayazashi' : 'badge-exhibition-honshogi';
    }

    let isPlayerWinner = false, isEnemyWinner = false;
    if (r.result === 'win') isPlayerWinner = true;
    else if (r.result === 'lose') isEnemyWinner = true;
    else if (r.result === 'exhibition' && r.resultLabel?.includes('勝')) {
      const match = r.resultLabel.match(/：(.+)勝/);
      if (match && match[1] === r.playerWarlordName) isPlayerWinner = true;
      else isEnemyWinner = true;
    }

    let playerAvatarData = null, enemyAvatarData = null;
    if (r.isExhibition) {
      playerAvatarData = getTargetAIData(r.exhibitionSenteTarget || r.playerWarlordId);
      enemyAvatarData = getTargetAIData(r.exhibitionGoteTarget || `lvl_${r.enemyLevel}`);
    } else {
      playerAvatarData = PLAYER_WARLORDS[r.playerWarlordId] || PLAYER_WARLORDS['sanada'];
      enemyAvatarData = WARLORDS_DATA[r.enemyLevel] || WARLORDS_DATA[1];
    }

    const tStats = r.timeStats || { playerTotalSec: 0, aiTotalSec: 0 };
    const totalBattleSec = (tStats.playerTotalSec || 0) + (tStats.aiTotalSec || 0);
    const durationStr = formatTimeMinutesSeconds(totalBattleSec);

    let honorBadgeHtml = '';
    if (r.isExhibition) {
      const modeTxt = (r.exhibitionSpeed === 'fast') ? '⚡ 早指し戦' : '⚔ 通常本将棋';
      honorBadgeHtml = `<span class="footer-stat-pill" style="border-color:#ffd700; color:#ffd700;">${modeTxt}</span>`;
    } else if (r.hintUsed === 0) {
      honorBadgeHtml = `<span class="footer-stat-pill footer-stat-selfwin">✨ 完全自力勝利(助言無)</span>`;
    } else {
      honorBadgeHtml = `<span class="footer-stat-pill">💡 軍師助言: ${r.hintUsed}回</span>`;
    }

    const isSenteWin = (r.sente === '先手');
    const senteIconHtml = getKomaMarkHtml(isSenteWin);

    card.innerHTML = `
      <div class="card-tier-header">
        <div class="tier-header-left">
          <span class="history-res-badge ${badgeClass}">【${r.resultLabel}】</span>
          <span class="tier-header-meta">第${r.movesCount}手 結び</span>
        </div>
        <div style="display:flex; align-items:center; gap:5px;">
          <span class="tier-header-meta">📅 ${r.date}</span>
          <button class="btn-delete-card-mini" onclick="deleteSingleHistoryRecord(${r.id}, '${storageKey}')" title="この記録を抹消">🗑</button>
        </div>
      </div>

      <div class="card-tier-clash">
        <div class="clash-side ${isPlayerWinner ? 'is-winner' : (isEnemyWinner ? 'is-loser' : '')}">
          <div class="clash-avatar-box">${getWarlordPortraitHtml(playerAvatarData, false)}</div>
          <span class="clash-name-txt">${getWarlordDisplayNameHtml(playerAvatarData)}</span>
          <span class="clash-tag-sente">${senteIconHtml}${r.sente}</span>
        </div>
        <span class="clash-vs-mark">⚔</span>
        <div class="clash-side clash-side-enemy ${isEnemyWinner ? 'is-winner' : (isPlayerWinner ? 'is-loser' : '')}">
          <div class="clash-avatar-box">${getWarlordPortraitHtml(enemyAvatarData, false)}</div>
          <span class="clash-name-txt">${getWarlordDisplayNameHtml(enemyAvatarData)}</span>
        </div>
      </div>

      <div class="card-tier-footer">
        <div class="tier-footer-stats">
          <span class="footer-stat-pill">⏱ 合戦刻: <b>${durationStr}</b></span>
          ${honorBadgeHtml}
        </div>
        <button class="btn-replay-card-main btn-3d" onclick="replayFromHistory(${r.id}, '${storageKey}')">盤上再現</button>
      </div>
    `;
    listEl.appendChild(card);
  });
}

function deleteSingleHistoryRecord(recordId, storageKey) {
  playUiClickSound();
  try {
    let records = JSON.parse(localStorage.getItem(storageKey) || '[]');
    records = records.filter(r => r.id !== recordId);
    localStorage.setItem(storageKey, JSON.stringify(records));
    triggerCutin('合戦記録を抹消いたし候');
    renderBattleHistoryList();
  } catch (e) {}
}

/* =========================================================
   【過去合戦再現エントリー】
   ========================================================= */
function replayFromHistory(recordId, storageKey) {
  let records = [];
  try { records = JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch (e) { records = []; }
  
  const rec = records.find(r => r.id === recordId);
  if (!rec) return;

  if (!isGameOver && getMoveCount() > 0) {
    savedActiveBattle = {
      isExhibitionActive: !!isExhibitionActive,
      exhibitionSenteTarget: isExhibitionActive ? exhibitionSenteTarget : null,
      exhibitionGoteTarget: isExhibitionActive ? exhibitionGoteTarget : null,
      exhibitionSpeed: isExhibitionActive ? exhibitionSpeed : 'normal',
      exhibitionAchievedDepth, exhibitionTargetDepth, exhibitionTotalNodes,
      currentMyWarlordId, currentAiLevel,
      board: cloneBoardState(board),
      hands: JSON.parse(JSON.stringify(hands)),
      turn, battleStartTurn,
      historyStates: JSON.parse(JSON.stringify(historyStates)),
      lastMove, hintUsedCount, awakenedHintCount,
      totalTimeSpentMs: JSON.parse(JSON.stringify(totalTimeSpentMs)),
      movesCountBySide: JSON.parse(JSON.stringify(movesCountBySide)),
      settledWinnerOwner
    };
  }

  stopAutoReplay();
  stopExhibitionTimer();
  stopTurnTimer();
  clearAiHardTimeout();
  clearBoardSelection();
  clearTacticsHint();
  playUiClickSound();
  closeHistoryModal();

  isPastReplayActive = true;
  isExhibitionActive = !!rec.isExhibition;
  battleStartTurn = rec.battleStartTurn || (rec.sente === '先手' ? 'PLAYER' : 'AI');

  const enemyChangeBtn = document.getElementById('btn-enemy-change');
  const playerChangeBtn = document.getElementById('btn-player-change');
  if (enemyChangeBtn) enemyChangeBtn.style.display = 'none';
  if (playerChangeBtn) playerChangeBtn.style.display = 'none';

  if (isExhibitionActive) {
    exhibitionSenteTarget = rec.exhibitionSenteTarget || rec.playerWarlordId;
    exhibitionGoteTarget = rec.exhibitionGoteTarget || `lvl_${rec.enemyLevel}`;
    renderMainPortraits();
  } else {
    currentMyWarlordId = rec.playerWarlordId;
    currentAiLevel = Math.min(10, rec.enemyLevel);
    setPlayerWarlord(currentMyWarlordId);
    selectConquestProvince(currentAiLevel);
  }

  if (rec.historyStates && rec.historyStates.length > 0) {
    historyStates = JSON.parse(JSON.stringify(rec.historyStates));
  } else {
    const moves = rec.moveObjectsHistory || [];
    const metrics = rec.moveMetricsHistory || [];
    historyStates = rebuildHistoryStatesFromMoves(moves, metrics, battleStartTurn);
  }

  isGameOver = true;
  if (rec.result === 'win') settledWinnerOwner = 'PLAYER';
  else if (rec.result === 'lose') settledWinnerOwner = 'AI';
  else if (rec.result === 'draw') settledWinnerOwner = 'DRAW';
  else if (rec.result === 'exhibition') {
    if (rec.resultLabel?.includes('勝')) {
      const match = rec.resultLabel.match(/：(.+)勝/);
      if (match && match[1] === rec.playerWarlordName) settledWinnerOwner = 'PLAYER';
      else settledWinnerOwner = 'AI';
    } else settledWinnerOwner = 'DRAW';
  }

  updateTurnLabels();
  updateReplayStepDisplay(0, false);
  updateButtonStates();
  
  const pauseNotice = savedActiveBattle ? '（※進行中の対戦は一時中断中。［⚔ 対局へ戻る］でいつでも再開できます）' : '';
  setOrderMessage({
    line1: `【${rec.playerWarlordName} vs ${rec.enemyName}の合戦を再現中】`,
    line2: `［▶ 自動］で初手から開戦。［◀］［▶］で一手ずつ鑑賞可能。${pauseNotice}`
  }, false, 'replay');
}

function clearBattleHistory() {
  playUiClickSound();
  const isPlayerTab = (currentHistoryTab === 'player');
  const storageKey = isPlayerTab ? 'shogi_battle_records_player' : 'shogi_battle_records_exhibition';
  localStorage.removeItem(storageKey);
  if (isPlayerTab) localStorage.removeItem('shogi_battle_records');
  triggerCutin(`${isPlayerTab ? '我が合戦録' : '御前試合録'}の全記録を消去いたし候`);
  renderBattleHistoryList();
}

/* =========================================================
   盤面描画・駒操作レンダラー
   ========================================================= */
function getPieceDisplayName(code) {
  const name = PIECES[code] || '';
  if (name.length === 2) {
    return `<span class="piece-char-top">${name[0]}</span><span class="piece-char-bottom">${name[1]}</span>`;
  }
  return name;
}

function renderBoard() {
  const boardEl = document.getElementById('board');
  if (!boardEl) return;

  const curBoard = (reviewingIndex >= 0 && historyStates[reviewingIndex]) ? historyStates[reviewingIndex].board : board;
  const curHands = (reviewingIndex >= 0 && historyStates[reviewingIndex]) ? historyStates[reviewingIndex].hands : hands;

  const existingCells = boardEl.querySelectorAll('.cell');
  if (existingCells.length === 81) {
    let idx = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = existingCells[idx++];
        cell.className = 'cell';
        cell.innerHTML = '';
        cell.onclick = () => onCellClick(r, c);

        const piece = curBoard[r][c];
        if (piece) {
          const pEl = document.createElement('div');
          const isPromoted = PROMOTED_PIECES.includes(piece.code);
          pEl.className = `piece ${piece.owner.toLowerCase()} ${isPromoted ? 'promoted' : ''}`;
          pEl.innerHTML = getPieceDisplayName(piece.code);
          cell.appendChild(pEl);
        }

        if (selectedPos && selectedPos.r === r && selectedPos.c === c) cell.classList.add('selected');
        if (lastMove && lastMove.to && lastMove.to.r === r && lastMove.to.c === c) cell.classList.add('last-move-to');

        if (currentValidMoves.some(m => m.r === r && m.c === c)) {
          if (curBoard[r][c]) cell.classList.add('target-capture');
          else cell.classList.add('target-move');
        }

        if (hintSourceCell && hintSourceCell.r === r && hintSourceCell.c === c) cell.classList.add('hint-source');
        if (hintTargetCell && hintTargetCell.r === r && hintTargetCell.c === c) cell.classList.add('hint-target');

        if (piece && piece.code === 'OU') {
          if (isCheckState(piece.owner, curBoard)) cell.classList.add('in-check-king');
        }
      }
    }
  } else {
    boardEl.innerHTML = `
      <div class="board-star" id="star-1"></div>
      <div class="board-star" id="star-2"></div>
      <div class="board-star" id="star-3"></div>
      <div class="board-star" id="star-4"></div>
    `;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.onclick = () => onCellClick(r, c);

        const piece = curBoard[r][c];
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

  renderHands(curHands);
}

function renderHands(curHands = hands) {
  const pHandBox = document.getElementById('player-hand');
  const aiHandBox = document.getElementById('ai-hand');
  if (pHandBox) pHandBox.innerHTML = '';
  if (aiHandBox) aiHandBox.innerHTML = '';

  const pieceOrder = ['HI', 'KA', 'KI', 'GI', 'KE', 'KY', 'FU'];
  const hintDropCode = (tacticsCandidates[currentTacticIndex]?.move?.type === 'drop') 
    ? tacticsCandidates[currentTacticIndex].move.code : null;

  pieceOrder.forEach(code => {
    const pCount = curHands.PLAYER[code] || 0;
    if (pCount > 0 && pHandBox) {
      const pieceEl = document.createElement('div');
      const isHintPiece = (hintDropCode === code);
      const isSelected = (selectedPos?.type === 'hand' && selectedPos.code === code);
      
      pieceEl.className = `hand-piece player ${isSelected ? 'selected' : ''} ${isHintPiece ? 'hint-hand-pulse' : ''}`;
      
      let countHtml = (pCount > 1) ? `<span class="hand-piece-count">${pCount}</span>` : '';
      pieceEl.innerHTML = `
        <div class="hand-piece-shape">${getPieceDisplayName(code)}</div>
        ${countHtml}
      `;
      
      pieceEl.onclick = (e) => { e.stopPropagation(); onHandPieceClick('PLAYER', code); };
      pHandBox.appendChild(pieceEl);
    }

    const aiCount = curHands.AI[code] || 0;
    if (aiCount > 0 && aiHandBox) {
      const pieceEl = document.createElement('div');
      pieceEl.className = 'hand-piece ai';
      
      let countHtml = (aiCount > 1) ? `<span class="hand-piece-count">${aiCount}</span>` : '';
      pieceEl.innerHTML = `
        <div class="hand-piece-shape">${getPieceDisplayName(code)}</div>
        ${countHtml}
      `;
      
      aiHandBox.appendChild(pieceEl);
    }
  });
}

function onCellClick(r, c) {
  if (isGameOver || isReviewingPast() || isAiThinking || isExhibitionActive || isPieceAnimating || isHintThinking || isTsumeShogiActive || isTsumeEditorActive) return;
  if (turn !== 'PLAYER') return;

  clearTacticsHint();

  if (selectedPos) {
    const targetMove = currentValidMoves.find(m => m.r === r && m.c === c);
    if (targetMove) {
      executePlayerMove(targetMove);
      return;
    }
  }

  const piece = board[r][c];
  if (piece && piece.owner === 'PLAYER') {
    playUiClickSound();
    selectedPos = { type: 'board', r, c, piece };
    const allLegals = getLegalMoves('PLAYER');
    currentValidMoves = allLegals
      .filter(m => m.type === 'move' && m.from.r === r && m.from.c === c)
      .map(m => m.to);
    renderBoard();
  } else {
    clearBoardSelection();
    renderBoard();
  }
}

function onHandPieceClick(owner, code) {
  if (isGameOver || isReviewingPast() || isAiThinking || isExhibitionActive || isPieceAnimating || isHintThinking || isTsumeShogiActive || isTsumeEditorActive) return;
  if (turn !== owner || owner !== 'PLAYER') return;

  clearTacticsHint();
  playUiClickSound();

  if (selectedPos && selectedPos.type === 'hand' && selectedPos.code === code) {
    clearBoardSelection();
  } else {
    selectedPos = { type: 'hand', code };
    const allLegals = getLegalMoves('PLAYER');
    currentValidMoves = allLegals
      .filter(m => m.type === 'drop' && m.code === code)
      .map(m => m.to);
  }
  renderBoard();
}

function executePlayerMove(targetCoord) {
  if (!selectedPos) return;

  const currentSelection = selectedPos;
  clearBoardSelection();

  if (currentSelection.type === 'board') {
    const from = { r: currentSelection.r, c: currentSelection.c };
    const piece = board[from.r][from.c];
    if (!piece) return;

    const canPromote = PROMOTE_MAP[piece.code] && (from.r <= 2 || targetCoord.r <= 2);
    const mustPromote = (piece.code === 'FU' || piece.code === 'KY') && targetCoord.r === 0 ||
                        (piece.code === 'KE' && targetCoord.r <= 1);

    if (mustPromote) {
      applyMove({ type: 'move', code: piece.code, from, to: targetCoord, owner: 'PLAYER', promote: true }, { depth: 1, targetDepth: 1 });
    } else if (canPromote) {
      pendingMove = { type: 'move', code: piece.code, from, to: targetCoord, owner: 'PLAYER' };
      document.getElementById('promote-modal').style.display = 'flex';
    } else {
      applyMove({ type: 'move', code: piece.code, from, to: targetCoord, owner: 'PLAYER', promote: false }, { depth: 1, targetDepth: 1 });
    }
  } else if (currentSelection.type === 'hand') {
    applyMove({ type: 'drop', code: currentSelection.code, to: targetCoord, owner: 'PLAYER' }, { depth: 1, targetDepth: 1 });
  }
}

document.getElementById('btn-promote-yes').onclick = () => {
  playUiClickSound();
  document.getElementById('promote-modal').style.display = 'none';
  if (pendingMove) {
    const move = { ...pendingMove, promote: true };
    pendingMove = null;
    clearBoardSelection();
    applyMove(move, { depth: 1, targetDepth: 1 });
  }
};

document.getElementById('btn-promote-no').onclick = () => {
  playUiClickSound();
  document.getElementById('promote-modal').style.display = 'none';
  if (pendingMove) {
    const move = { ...pendingMove, promote: false };
    pendingMove = null;
    clearBoardSelection();
    applyMove(move, { depth: 1, targetDepth: 1 });
  }
};

/* =========================================================
   【指し手適用エンジン】
   ========================================================= */
function applyMove(moveObj, moveMetrics = {}) {
  clearBoardSelection();
  clearAiHardTimeout();

  const spentSec = recordTurnTime(moveObj.owner, moveMetrics.timeSpentMs);

  const appliedDepth = moveMetrics.depth || 1;
  const appliedTargetDepth = moveMetrics.targetDepth || appliedDepth;

  lastSettledMoveInfo[moveObj.owner] = {
    timeSec: spentSec,
    depth: appliedDepth,
    targetDepth: appliedTargetDepth
  };

  const isPlayerMove = (moveObj.owner === 'PLAYER');
  const lastMoveDispId = isPlayerMove ? 'player-last-move-disp' : 'ai-last-move-disp';
  const lastMoveEl = document.getElementById(lastMoveDispId);
  const formattedKifu = formatOfficialKifuMove(moveObj, getMoveCount());
  if (lastMoveEl) {
    lastMoveEl.innerHTML = `${formattedKifu}`;
    lastMoveEl.style.display = 'inline-flex';
  }

  playPieceSound();

  if (typeof speakKifuMoveVoicevox === 'function') {
    currentKifuVoicePromise = speakKifuMoveVoicevox(formattedKifu);
  } else {
    currentKifuVoicePromise = Promise.resolve();
  }

  makeMove(moveObj);
  lastMove = moveObj;

  const nextTurn = (moveObj.owner === 'PLAYER') ? 'AI' : 'PLAYER';
  turn = nextTurn;

  const nextStepNum = historyStates.length;
  const { pPct, aiPct, pLossPct, aiLossPct } = calculateTroopsPercentages(board, hands, nextStepNum);
  const evalScore = pPct - aiPct;
  const hash = getBoardHash(board, hands, nextTurn);
  const inCheck = isCheckState(nextTurn, board);

  const newSnapshot = {
    step: nextStepNum,
    board: cloneBoardState(board),
    hands: JSON.parse(JSON.stringify(hands)),
    turn: nextTurn,
    hash: hash,
    inCheck: inCheck,
    move: moveObj,
    metrics: { timeSec: spentSec, depth: appliedDepth, targetDepth: appliedTargetDepth },
    pPct: pPct,
    aiPct: aiPct,
    evalScore: evalScore,
    pLossPct: pLossPct,
    aiLossPct: aiLossPct
  };
  historyStates.push(newSnapshot);
  reviewingIndex = historyStates.length - 1;

  if (moveObj.promote) triggerCutin('成駒覚醒！', false);
  if (inCheck) {
    playCheckSound();
    triggerCutin('王手！', false);
  }

  renderBoard();
  updateTroopsAndSituation();
  updateWarlordQuotes();

  saveAutoSaveState();

  if (checkSennichite(nextTurn)) return;

  const nextLegals = getLegalMoves(nextTurn);
  if (nextLegals.length === 0) {
    handleCheckmate(moveObj.owner);
    return;
  }

  updateButtonStates();

  if (isExhibitionActive) {
    scheduleNextExhibitionTurn();
  } else {
    if (turn === 'AI') {
      const eName = WARLORDS_DATA[currentAiLevel].name;
      startTurnTimer('AI', eName);
      scheduleAiMove();
    } else {
      const pName = PLAYER_WARLORDS[currentMyWarlordId].name;
      startTurnTimer('PLAYER', pName);
    }
  }
}

function handleCheckmate(winnerOwner) {
  isGameOver = true;
  clearAutoSaveState();
  clearBoardSelection();
  clearTacticsHint();
  stopTurnTimer();
  clearAiHardTimeout();
  stopAutoReplay();
  stopExhibitionTimer();
  updateTurnFocus(null);
  updateButtonStates();

  settledWinnerOwner = winnerOwner;
  const isPlayerWin = (winnerOwner === 'PLAYER');

  if (historyStates.length > 0) {
    const finalSnap = historyStates[historyStates.length - 1];
    if (isPlayerWin) {
      finalSnap.pPct = Math.max(90, Math.min(95, (finalSnap.pPct || 50) + 10));
      finalSnap.aiPct = 100 - finalSnap.pPct;
      finalSnap.evalScore = finalSnap.pPct - finalSnap.aiPct;
      finalSnap.aiLossPct = Math.max(90, (finalSnap.aiLossPct || 70) + 15);
    } else {
      finalSnap.aiPct = Math.max(90, Math.min(95, (finalSnap.aiPct || 50) + 10));
      finalSnap.pPct = 100 - finalSnap.aiPct;
      finalSnap.evalScore = finalSnap.pPct - finalSnap.aiPct;
      finalSnap.pLossPct = Math.max(90, (finalSnap.pLossPct || 70) + 15);
    }
  }

  showWarlordResultPlaque(winnerOwner);

  if (isExhibitionActive) {
    const sData = getTargetAIData(exhibitionSenteTarget);
    const gData = getTargetAIData(exhibitionGoteTarget);
    const winnerData = isPlayerWin ? sData : gData;
    const modeTxt = (exhibitionSpeed === 'fast') ? '早指し戦' : '本将棋';

    triggerCutin(`【勝者】${winnerData.name}！ 御前試合決着！`, true);
    setOrderMessage({
      line1: `【御前試合 決着】${winnerData.name}が見事に本陣を討ち破りました！`,
      line2: '「合戦絵巻」にて名勝負の全棋譜と陣地支配グラフを鑑賞できます。'
    }, false, 'settle');

    saveBattleRecord('exhibition', `御前${modeTxt}：${winnerData.name}勝`);
  } else {
    if (isPlayerWin) {
      playVictorySound();
      launchFireworksCelebration();
      triggerCutin('大勝利！ 敵本陣を完全平定！', true);
      saveProgress(currentAiLevel);
      saveBattleRecord('win', '大勝利');
      setOrderMessage({
        line1: `【大勝利】${WARLORDS_DATA[currentAiLevel].name}を討ち取り候！`,
        line2: '天下平定の栄光が刻まれました！ 「天下絵巻」より次の国へ進軍されよ。'
      }, false, 'settle');
    } else {
      playCheckSound();
      triggerCutin('本陣陥落… 敗戦に候！', true);
      saveBattleRecord('lose', '本陣陥落');
      setOrderMessage({
        line1: `【本陣陥落】${WARLORDS_DATA[currentAiLevel].name}の軍略に屈し申した…`,
        line2: '陣形を立て直し、「対局開始」にて雪辱戦を挑まれよ！'
      }, false, 'alert');
    }
  }

  renderBoard();
  updateTroopsAndSituation();
  updateReviewModeUI();
}

function updateTroopsAndSituation() {
  const currentSnap = (reviewingIndex >= 0 && historyStates[reviewingIndex]) 
    ? historyStates[reviewingIndex] 
    : (historyStates[historyStates.length - 1] || null);

  const pMax = getPlayerMaxTroops();
  const aiMax = getAiMaxTroops();

  const pLoss = currentSnap ? (currentSnap.pLossPct || 0) : 0;
  const aiLoss = currentSnap ? (currentSnap.aiLossPct || 0) : 0;

  const pRemPct = Math.max(5, Math.min(100, 100 - pLoss));
  const aiRemPct = Math.max(5, Math.min(100, 100 - aiLoss));

  const pCur = Math.round(pMax * (pRemPct / 100));
  const aiCur = Math.round(aiMax * (aiRemPct / 100));

  const pBar = document.getElementById('player-troops-bar');
  const aiBar = document.getElementById('ai-troops-bar');
  const pDisp = document.getElementById('player-troops-disp');
  const aiDisp = document.getElementById('ai-troops-disp');

  if (pBar) pBar.style.width = `${pRemPct}%`;
  if (aiBar) aiBar.style.width = `${aiRemPct}%`;
  if (pDisp) pDisp.textContent = `${pCur.toLocaleString()} / ${pMax.toLocaleString()} 兵`;
  if (aiDisp) aiDisp.textContent = `${aiCur.toLocaleString()} / ${aiMax.toLocaleString()} 兵`;

  const sitBadge = document.getElementById('situation-badge');
  const sitText = document.getElementById('situation-text');
  const pPct = currentSnap ? (currentSnap.pPct || 50) : 50;
  const aiPct = currentSnap ? (currentSnap.aiPct || 50) : 50;
  const diff = pPct - aiPct;

  if (sitBadge && sitText && !isReviewingPast()) {
    if (diff >= 30) {
      sitBadge.className = 'situation-badge badge-player-win';
      sitBadge.textContent = '【勝勢】';
      sitText.textContent = '我が軍怒涛の進撃！ 敵本陣を包囲し追い詰めております！';
    } else if (diff >= 12) {
      sitBadge.className = 'situation-badge badge-player-adv';
      sitBadge.textContent = '【優勢】';
      sitText.textContent = '我が軍有利！ 前線を押し上げ敵の隙を突いております。';
    } else if (diff <= -30) {
      sitBadge.className = 'situation-badge badge-enemy-win';
      sitBadge.textContent = '【敗勢】';
      sitText.textContent = '本陣危急！ 敵の大軍が包囲網を狭めてきております！';
    } else if (diff <= -12) {
      sitBadge.className = 'situation-badge badge-enemy-adv';
      sitBadge.textContent = '【劣勢】';
      sitText.textContent = '敵軍の圧迫激し！ 守りを固め反撃の機を待つべし。';
    } else {
      sitBadge.className = 'situation-badge badge-gokaku';
      sitBadge.textContent = '【互角】';
      sitText.textContent = '両軍ともに布陣堅牢、白兵戦の機を伺っております。';
    }
  }
}

function setOrderMessage(msg, isInteractive = false, badgeType = 'player') {
  const line1 = document.getElementById('order-line-primary');
  const line2 = document.getElementById('order-line-sub');
  const banner = document.getElementById('order-message-banner');
  const badge = document.getElementById('order-tag-badge');
  const row1 = document.getElementById('tag-badge-row1');
  const row2 = document.getElementById('tag-badge-row2');

  const faceBox = document.getElementById('order-strategist-face');
  const imgBox = document.getElementById('strategist-face-img-box');
  const nameTag = document.getElementById('strategist-face-name-tag');

  if (typeof msg === 'string') {
    if (line1) line1.innerHTML = msg;
    if (line2) line2.innerHTML = '';
  } else if (msg) {
    if (line1) line1.innerHTML = msg.line1 || '';
    if (line2) line2.innerHTML = msg.line2 || '';
  }

  if (banner) banner.className = `order-message-banner ${isInteractive ? 'hint-focus' : ''}`;
  if (badge) {
    badge.className = `order-tag-badge badge-tag-${badgeType}`;

    if (badgeType === 'hint' || badgeType === 'hint-awakened' || badgeType === 'hint-thinking') {
      badge.style.display = 'none';
      if (faceBox) {
        faceBox.style.display = 'flex';
        const p = PLAYER_WARLORDS[currentMyWarlordId];
        if (imgBox) imgBox.innerHTML = getStrategistFaceHtml(p.strategistImgId);
        if (nameTag) nameTag.textContent = p.strategistShort;
      }
    } else {
      if (faceBox) faceBox.style.display = 'none';
      badge.style.display = 'flex';

      if (badgeType === 'player') {
        row1.textContent = '自軍';
        row2.textContent = '手番';
      } else if (badgeType === 'enemy') {
        row1.textContent = '敵将';
        row2.textContent = '思案';
      } else if (badgeType === 'exhibition') {
        row1.textContent = '公儀';
        row2.textContent = '観戦';
      } else if (badgeType === 'alert') {
        row1.textContent = '危急';
        row2.textContent = '伝令';
      } else if (badgeType === 'settle') {
        row1.textContent = '合戦';
        row2.textContent = '決着';
      } else if (badgeType === 'replay') {
        row1.textContent = '合戦';
        row2.textContent = '再現';
      } else {
        row1.textContent = '伝令';
        row2.textContent = '高札';
      }
    }
  }
}

function clearTacticsHint() {
  hintSourceCell = null;
  hintTargetCell = null;
  tacticsCandidates = [];
  const altBtn = document.getElementById('btn-alt-tactic');
  if (altBtn) altBtn.style.display = 'none';

  if (!isHintThinking) {
    const hintBtn = document.getElementById('btn-master-hint');
    if (hintBtn && !hintBtn.classList.contains('awakened')) {
      hintBtn.textContent = '💡 軍師進言';
    }
  }

  renderBoard();
}

function openFurigomaModal() {
  if (!isGameOver && !isReviewingPast()) return;
  if (isFurigomaRunning) return;
  isFurigomaRunning = true;
  updateButtonStates();

  initAudio();
  playUiClickSound();
  clearBoardSelection();
  clearTacticsHint();

  const modal = document.getElementById('furigoma-modal');
  const row = document.getElementById('furigoma-pieces-row');
  const resText = document.getElementById('furigoma-result-text');
  if (!modal || !row || !resText) {
    isFurigomaRunning = false;
    return;
  }

  row.innerHTML = '';
  resText.textContent = '天運を見届けております…';
  modal.style.display = 'flex';

  for (let i = 0; i < 5; i++) {
    const pBox = document.createElement('div');
    pBox.className = 'furigoma-piece-box';
    pBox.innerHTML = `
      <div class="furigoma-card spinning">
        <div class="furigoma-face furigoma-front">
          <span class="piece-char-top">歩</span><span class="piece-char-bottom">兵</span>
        </div>
        <div class="furigoma-face furigoma-back">
          <span class="piece-char-top">と</span><span class="piece-char-bottom">金</span>
        </div>
      </div>
    `;
    row.appendChild(pBox);
  }

  setTimeout(() => executeFurigoma(), 1200);
}

function executeFurigoma() {
  const cards = document.querySelectorAll('.furigoma-card');
  let fuCount = 0;

  cards.forEach(card => {
    const isFu = Math.random() < 0.5;
    card.className = `furigoma-card ${isFu ? 'settled-fu' : 'settled-to'}`;
    if (isFu) fuCount++;
  });

  const resText = document.getElementById('furigoma-result-text');
  const isPlayerSente = (fuCount >= 3);
  battleStartTurn = isPlayerSente ? 'PLAYER' : 'AI';

  const pName = PLAYER_WARLORDS[currentMyWarlordId].name;
  const eName = WARLORDS_DATA[currentAiLevel].name;

  playPieceSound();

  if (resText) {
    resText.innerHTML = `歩兵 ${fuCount}枚 ── <b style="color:#ffd700;">【${isPlayerSente ? pName : eName}】の先手！</b>`;
  }

  setTimeout(() => {
    const modal = document.getElementById('furigoma-modal');
    if (modal) modal.style.display = 'none';
    isFurigomaRunning = false;
    startBattleAfterFurigoma(battleStartTurn);
  }, 1600);
}

function startBattleAfterFurigoma(firstTurn) {
  initBoardState();
  isGameOver = false;
  turn = firstTurn;

  updateTurnLabels();
  updateTurnFocus(firstTurn);
  updateButtonStates();

  const isPlayerSente = (firstTurn === 'PLAYER');
  const p = PLAYER_WARLORDS[currentMyWarlordId];
  const w = WARLORDS_DATA[currentAiLevel];

  triggerCutin(`合戦開始！ 先手：${isPlayerSente ? p.name : w.name}`, true);

  if (isPlayerSente) {
    startTurnTimer('PLAYER', p.name);
    setOrderMessage({
      line1: `第1手 ── ${getKomaMarkHtml(true)} <b style="color:#ffd700;">${p.name}公の先手番に候！</b>`,
      line2: '歩を突いて飛車・角の道を開き、堂々たる布陣を敷かれよ！'
    }, true, 'player');
  } else {
    startTurnTimer('AI', w.name);
    setOrderMessage({
      line1: `第1手 ── ${getKomaMarkHtml(false)} <b style="color:#ffe6aa;">敵将・${w.name}の先手番！</b>`,
      line2: '敵の初手を見極め、堅固な受けの構えを整えられよ。'
    }, false, 'enemy');
    scheduleAiMove();
  }
}

/* =========================================================
   【AI思考エンジン連携制御】
   ========================================================= */
function scheduleAiMove() {
  if (isGameOver || turn !== 'AI' || isTsumeShogiActive || isTsumeEditorActive) return;
  isAiThinking = true;
  updateButtonStates();

  const payload = {
    board, hands, level: currentAiLevel,
    isHintRequest: false, isAwakened: false,
    history: getMoveObjectsList(),
    hashHistory: getHashHistoryList(),
    isExhibition: false, targetOwner: 'AI', timeLimit: 8500
  };

  clearAiHardTimeout();
  aiHardTimeoutTimer = setTimeout(() => {
    if (!isGameOver && turn === 'AI' && isAiThinking) {
      const legals = getLegalMoves('AI');
      if (legals.length > 0) {
        onWorkerMessage({ data: { type: 'done', bestMove: legals[0], depth: 1, targetDepth: 1 } });
      }
    }
  }, 9500);

  if (aiWorker) {
    aiWorker.postMessage(payload);
  } else if (typeof window.thinkNormalAiDirect === 'function') {
    setTimeout(() => {
      if (isGameOver || turn !== 'AI') return;
      const res = window.thinkNormalAiDirect(payload);
      onWorkerMessage({ data: res });
    }, 16);
  }
}

function onWorkerMessage(e) {
  const data = e.data;
  if (data.type === 'done') {
    clearAiHardTimeout();
    if (isGameOver || isTsumeShogiActive || isTsumeEditorActive) { isAiThinking = false; return; }

    const now = Date.now();
    const elapsed = now - turnStartTime;
    const minWait = 1100;
    const remainWait = Math.max(0, minWait - elapsed);

    const safeKifuVoicePromise = Promise.race([
      currentKifuVoicePromise,
      new Promise(res => setTimeout(res, 1800))
    ]);

    Promise.all([
      safeKifuVoicePromise,
      new Promise(res => setTimeout(res, remainWait))
    ]).then(() => {
      isAiThinking = false;

      const isLegitimateAiTurn = isExhibitionActive ? (!isGameOver) : (!isGameOver && turn === 'AI');
      if (!isLegitimateAiTurn) return;

      if (data.bestMove) {
        if (isExhibitionActive && isExhibitionPaused) {
          pendingExhibitionMove = {
            move: data.bestMove,
            metrics: { depth: data.depth, targetDepth: data.targetDepth, timeSpentMs: Date.now() - turnStartTime }
          };
          updateExhibitionThinkingDisplay(false);
          return;
        }
        applyMove(data.bestMove, { depth: data.depth, targetDepth: data.targetDepth, timeSpentMs: Date.now() - turnStartTime });
      } else {
        handleCheckmate((turn === 'PLAYER') ? 'AI' : 'PLAYER');
      }
    });

  } else if (data.type === 'hintDone') {
    isHintThinking = false;
    handleMasterHintDone(data);
  }
}

function showMasterHint() {
  if (isGameOver || isReviewingPast() || isAiThinking || isHintThinking || turn !== 'PLAYER' || isTsumeShogiActive || isTsumeEditorActive) return;
  initAudio();
  playUiClickSound();
  clearBoardSelection();
  
  isHintThinking = true;
  hintUsedCount++;

  const hintBtn = document.getElementById('btn-master-hint');
  if (hintBtn) {
    hintBtn.disabled = true;
    hintBtn.textContent = '⏳ 策を思案中…';
  }
  updateButtonStates();

  const p = PLAYER_WARLORDS[currentMyWarlordId];
  setOrderMessage({
    line1: `🪭 <b style="color:#ffd700;">【軍師思案中】${p.strategistShort}が盤上を精査中…</b>`,
    line2: '「敵陣の急所と我が軍の活路を読み切るまで、暫しお待ちあれ…」'
  }, true, 'hint-thinking');

  triggerCutin(`${p.strategistShort}進言！ 策を練っております…`, false);

  const payload = {
    board, hands, level: currentAiLevel,
    isHintRequest: true, isAwakened: false,
    history: getMoveObjectsList(),
    hashHistory: getHashHistoryList(),
    isExhibition: false, targetOwner: 'PLAYER', timeLimit: 8500
  };

  if (aiWorker) {
    aiWorker.postMessage(payload);
  } else if (typeof window.thinkNormalAiDirect === 'function') {
    setTimeout(() => {
      const res = window.thinkNormalAiDirect(payload);
      onWorkerMessage({ data: res });
    }, 16);
  }
}

function handleMasterHintDone(data) {
  isHintThinking = false;
  updateButtonStates();

  if (!data.allScoredMoves || data.allScoredMoves.length === 0) {
    setOrderMessage('進言できる妙手が見当たらぬご様子… 玉将の逃げ道を確保されよ！', false, 'alert');
    return;
  }

  tacticsCandidates = data.allScoredMoves.slice(0, 3);
  currentTacticIndex = 0;
  displayTacticsHint(0);
}

function displayTacticsHint(idx) {
  const candidate = tacticsCandidates[idx];
  if (!candidate) return;
  const m = candidate.move;

  hintSourceCell = (m.type === 'move') ? m.from : null;
  hintTargetCell = m.to;

  const tacticTitles = ['【王道の進軍】', '【強襲の急所】', '【堅陣の受け】'];
  const p = PLAYER_WARLORDS[currentMyWarlordId];
  const officialTxt = formatOfficialKifuMove(m, getMoveCount());

  const altBtn = document.getElementById('btn-alt-tactic');
  if (altBtn) altBtn.style.display = (tacticsCandidates.length > 1) ? 'inline-block' : 'none';

  let tacticReason = '盤上のマスへ進められよ。敵陣の隙を突く好手なり。';
  if (m.promote) tacticReason = '敵陣突破！ 龍や馬へと成り込み、圧倒的優勢を築かれよ。';
  else if (m.isCap) tacticReason = '敵の防壁を討ち取り、戦局の主導権を握る一撃に候。';
  else if (m.type === 'drop') tacticReason = '持ち駒を急所へ打ち込み、包囲網を狭められよ。';

  setOrderMessage({
    line1: `${p.strategistShort}進言：<b style="color:#ffd700;">${tacticTitles[idx] || '【進言の一手】'}</b> <span class="tactics-highlight-move-box">👉 ${officialTxt}</span>`,
    line2: `「${tacticReason}」`
  }, true, 'hint');

  renderBoard();
}

function cycleNextTacticsHint() {
  playUiClickSound();
  if (tacticsCandidates.length <= 1) return;
  currentTacticIndex = (currentTacticIndex + 1) % tacticsCandidates.length;
  displayTacticsHint(currentTacticIndex);
}

function undoMove() {
  if (isGameOver || isReviewingPast() || isAiThinking || isHintThinking || turn !== 'PLAYER' || getMoveCount() === 0 || isTsumeShogiActive || isTsumeEditorActive) return;
  playUiClickSound();

  stopTurnTimer();
  clearAiHardTimeout();
  clearBoardSelection();
  clearTacticsHint();

  const stepsToUndo = (historyStates.length > 2) ? 2 : 1;
  for (let i = 0; i < stepsToUndo; i++) {
    if (historyStates.length > 1) {
      historyStates.pop();
    }
  }

  const lastSnap = historyStates[historyStates.length - 1];
  board = cloneBoardState(lastSnap.board);
  hands = JSON.parse(JSON.stringify(lastSnap.hands));
  turn = 'PLAYER';
  lastMove = lastSnap.move || null;

  lastSettledMoveInfo = { PLAYER: null, AI: null };
  const pLast = document.getElementById('player-last-move-disp');
  const aiLast = document.getElementById('ai-last-move-disp');
  
  if (lastSnap.move) {
    const prevSide = lastSnap.move.owner;
    lastSettledMoveInfo[prevSide] = {
      timeSec: lastSnap.metrics.timeSec,
      depth: lastSnap.metrics.depth,
      targetDepth: lastSnap.metrics.targetDepth
    };
    if (prevSide === 'PLAYER') {
      if (pLast) { pLast.innerHTML = formatOfficialKifuMove(lastSnap.move, getMoveCount() - 1); pLast.style.display = 'inline-flex'; }
      if (aiLast) aiLast.style.display = 'none';
    } else {
      if (aiLast) { aiLast.innerHTML = formatOfficialKifuMove(lastSnap.move, getMoveCount() - 1); aiLast.style.display = 'inline-flex'; }
      if (pLast) pLast.style.display = 'none';
    }
  } else {
    if (pLast) pLast.style.display = 'none';
    if (aiLast) aiLast.style.display = 'none';
  }

  reviewingIndex = historyStates.length - 1;
  triggerCutin('待った！ 局面を巻き戻し候');

  renderBoard();
  updateTroopsAndSituation();
  updateWarlordQuotes();
  updateButtonStates();

  saveAutoSaveState();

  const pName = PLAYER_WARLORDS[currentMyWarlordId].name;
  startTurnTimer('PLAYER', pName);
}

function surrenderGame() {
  if (isGameOver || isReviewingPast() || isAiThinking || isHintThinking || isTsumeShogiActive || isTsumeEditorActive) return;
  playUiClickSound();

  isGameOver = true;
  clearAutoSaveState();
  clearBoardSelection();
  clearTacticsHint();
  stopTurnTimer();
  clearAiHardTimeout();
  stopExhibitionTimer();
  updateTurnFocus(null);
  updateButtonStates();

  settledWinnerOwner = 'AI';

  if (historyStates.length > 0) {
    const finalSnap = historyStates[historyStates.length - 1];
    finalSnap.aiPct = Math.max(90, Math.min(95, (finalSnap.aiPct || 50) + 10));
    finalSnap.pPct = 100 - finalSnap.aiPct;
    finalSnap.evalScore = finalSnap.pPct - finalSnap.aiPct;
    finalSnap.pLossPct = Math.max(90, (finalSnap.pLossPct || 70) + 15);
  }

  showWarlordResultPlaque('AI');
  saveBattleRecord('lose', '投了');

  triggerCutin('無念の投了… 陣を退き申す！', true);
  setOrderMessage({
    line1: '【投了】形勢覆し難く、潔く陣を引かれました。',
    line2: '「対局開始」を押して新たな合戦へ出陣されよ！'
  }, false, 'settle');

  renderBoard();
  updateTroopsAndSituation();
  updateReviewModeUI();
}

function stepReview(dir, fromAuto = false) {
  if (!fromAuto) {
    playUiClickSound();
    stopAutoReplay();
  }
  if (historyStates.length === 0) return;

  let targetIdx = (reviewingIndex >= 0 ? reviewingIndex : historyStates.length - 1) + dir;
  targetIdx = Math.max(0, Math.min(historyStates.length - 1, targetIdx));

  const shouldPlaySound = !fromAuto || (replaySpeedIndex === 0);
  updateReplayStepDisplay(targetIdx, shouldPlaySound);
}

function stepReviewToStart(fromAuto = false) {
  if (!fromAuto) {
    playUiClickSound();
    stopAutoReplay();
  }
  updateReplayStepDisplay(0, false);
}

function stepReviewToEnd() {
  playUiClickSound();
  stopAutoReplay();
  updateReplayStepDisplay(historyStates.length - 1, true);
}

function toggleAutoReplay() {
  playUiClickSound();
  if (isAutoReplaying) {
    stopAutoReplay();
  } else {
    isAutoReplaying = true;
    document.querySelectorAll('.kifu-auto-btn').forEach(b => {
      b.classList.add('is-playing');
      b.innerHTML = '⏹ 停止';
    });
    if (reviewingIndex >= historyStates.length - 1) {
      updateReplayStepDisplay(0, false);
    }
    runAutoReplayLoop();
  }
}

function stopAutoReplay() {
  isAutoReplaying = false;
  if (autoReplayTimer) { clearTimeout(autoReplayTimer); autoReplayTimer = null; }
  document.querySelectorAll('.kifu-auto-btn').forEach(b => {
    b.classList.remove('is-playing');
    b.innerHTML = '▶ 自動';
  });
}

function runAutoReplayLoop() {
  if (!isAutoReplaying) return;
  if (reviewingIndex < historyStates.length - 1) {
    stepReview(1, true);
    autoReplayTimer = setTimeout(runAutoReplayLoop, REPLAY_SPEEDS[replaySpeedIndex]);
  } else {
    stopAutoReplay();
  }
}

function cycleReplaySpeed() {
  playUiClickSound();
  replaySpeedIndex = (replaySpeedIndex + 1) % REPLAY_SPEEDS.length;
  const label = REPLAY_SPEED_LABELS[replaySpeedIndex];
  document.querySelectorAll('.kifu-speed-btn').forEach(b => b.textContent = label);
}

/* =========================================================
   【合戦絵巻モーダル】
   ========================================================= */
function updateKifuModalLive() {
  const isPlayerSente = (battleStartTurn === 'PLAYER');
  let bottomData = null, topData = null;
  let isBottomSente = true;

  if (isExhibitionActive) {
    bottomData = getTargetAIData(exhibitionSenteTarget);
    topData = getTargetAIData(exhibitionGoteTarget);
    isBottomSente = true;
  } else {
    bottomData = PLAYER_WARLORDS[currentMyWarlordId] || PLAYER_WARLORDS['sanada'];
    topData = WARLORDS_DATA[currentAiLevel] || WARLORDS_DATA[1];
    isBottomSente = isPlayerSente;
  }

  const pMax = getPlayerMaxTroops();
  const aiMax = getAiMaxTroops();

  const finalSnap = historyStates[historyStates.length - 1] || historyStates[0];
  const pLoss = (finalSnap && typeof finalSnap.pLossPct === 'number') ? finalSnap.pLossPct : 0;
  const aiLoss = (finalSnap && typeof finalSnap.aiLossPct === 'number') ? finalSnap.aiLossPct : 0;

  const bottomCurrentTroops = Math.max(100, Math.round(pMax * ((100 - pLoss) / 100)));
  const topCurrentTroops = Math.max(100, Math.round(aiMax * ((100 - aiLoss) / 100)));

  const pAvatarBox = document.getElementById('kifu-player-avatar-box');
  const eAvatarBox = document.getElementById('kifu-enemy-avatar-box');
  if (pAvatarBox) pAvatarBox.innerHTML = getWarlordPortraitHtml(bottomData, false);
  if (eAvatarBox) eAvatarBox.innerHTML = getWarlordPortraitHtml(topData, false);

  const pTurnTag = document.getElementById('kifu-player-turn-tag');
  const eTurnTag = document.getElementById('kifu-enemy-turn-tag');
  const pNameTag = document.getElementById('kifu-player-tag');
  const eNameTag = document.getElementById('kifu-enemy-tag');

  if (pTurnTag) pTurnTag.textContent = isBottomSente ? '☗ 先手陣' : '☖ 後手陣';
  if (eTurnTag) eTurnTag.textContent = !isBottomSente ? '☗ 先手陣' : '☖ 後手陣';

  if (pNameTag) pNameTag.innerHTML = `${getWarlordDisplayNameHtml(bottomData)}`;
  if (eNameTag) eNameTag.innerHTML = `${getWarlordDisplayNameHtml(topData)}`;

  const pOutcomePlaque = document.getElementById('kifu-player-outcome-plaque');
  const eOutcomePlaque = document.getElementById('kifu-enemy-outcome-plaque');
  if (pOutcomePlaque) pOutcomePlaque.style.display = 'none';
  if (eOutcomePlaque) eOutcomePlaque.style.display = 'none';

  const pPct = finalSnap ? (finalSnap.pPct || 50) : 50;
  const aiPct = finalSnap ? (finalSnap.aiPct || 50) : 50;
  const isBottomWin = (settledWinnerOwner === 'PLAYER') || (!settledWinnerOwner && pPct > aiPct);
  const isDraw = (settledWinnerOwner === 'DRAW');

  const statusBadgeEl = document.getElementById('kifu-modal-status-badge');
  const troopsDiff = bottomCurrentTroops - topCurrentTroops;

  if (statusBadgeEl) {
    if (isGameOver) {
      if (isDraw) {
        statusBadgeEl.textContent = '⚖【千日手】痛み分けの引き分け';
        statusBadgeEl.style.color = '#ffeb3b';
      } else if (isExhibitionActive) {
        const winnerData = isBottomWin ? bottomData : topData;
        statusBadgeEl.textContent = `🏆【決着】${winnerData.name}の御前栄誉`;
        statusBadgeEl.style.color = '#ffd700';
      } else if (isBottomWin) {
        statusBadgeEl.textContent = '🏆【大勝】天下平定の凱歌';
        statusBadgeEl.style.color = '#ffd700';
      } else {
        statusBadgeEl.textContent = '⚔【無念】本陣陥落の刻';
        statusBadgeEl.style.color = '#ff5252';
      }
    } else {
      if (Math.abs(troopsDiff) <= 500) {
        statusBadgeEl.textContent = '五分五分の総力戦';
        statusBadgeEl.style.color = '#ffeb3b';
      } else if (troopsDiff > 0) {
        statusBadgeEl.textContent = troopsDiff >= 3000 ? '🔥【勝勢】我が軍怒涛の包囲網' : '⚔【優勢】我が軍前線へ進撃';
        statusBadgeEl.style.color = '#ffd700';
      } else {
        statusBadgeEl.textContent = Math.abs(troopsDiff) >= 3000 ? '⚠️【勝勢】敵本陣包囲網完成' : '🛡【優勢】敵軍の圧迫激し';
        statusBadgeEl.style.color = '#a5d6a7';
      }
    }
  }

  if (isGameOver && !isDraw) {
    const winTxt = isExhibitionActive ? '🏆【勝者】' : '🏆【大勝利】';
    const loseTxt = isExhibitionActive ? '⚔【敗者】' : '⚔【本陣陥落】';

    if (isBottomWin) {
      if (pOutcomePlaque) {
        pOutcomePlaque.textContent = winTxt;
        pOutcomePlaque.className = 'kifu-outcome-crown-plaque crown-win';
        pOutcomePlaque.style.display = 'inline-flex';
      }
      if (eOutcomePlaque) {
        eOutcomePlaque.textContent = loseTxt;
        eOutcomePlaque.className = 'kifu-outcome-crown-plaque crown-lose';
        eOutcomePlaque.style.display = 'inline-flex';
      }
    } else {
      if (eOutcomePlaque) {
        eOutcomePlaque.textContent = winTxt;
        eOutcomePlaque.className = 'kifu-outcome-crown-plaque crown-win';
        eOutcomePlaque.style.display = 'inline-flex';
      }
      if (pOutcomePlaque) {
        pOutcomePlaque.textContent = loseTxt;
        pOutcomePlaque.className = 'kifu-outcome-crown-plaque crown-lose';
        pOutcomePlaque.style.display = 'inline-flex';
      }
    }
  }

  const pVal = document.getElementById('kifu-player-troops-val');
  const eVal = document.getElementById('kifu-enemy-troops-val');
  if (pVal) pVal.textContent = `${bottomCurrentTroops.toLocaleString()} 兵`;
  if (eVal) eVal.textContent = `${topCurrentTroops.toLocaleString()} 兵`;

  const diffBadge = document.getElementById('kifu-troops-diff-disp');
  if (diffBadge) {
    if (troopsDiff >= 0) {
      const bSymbol = isBottomSente ? '☗' : '☖';
      const bSideStr = isBottomSente ? '先手' : '後手';
      diffBadge.innerHTML = `<span style="font-weight:900;">${bSymbol}</span> ${bSideStr} +${troopsDiff.toLocaleString()} 兵優勢`;
      diffBadge.style.color = isBottomSente ? '#ffd700' : '#ffffff';
    } else {
      const tSymbol = !isBottomSente ? '☗' : '☖';
      const tSideStr = !isBottomSente ? '先手' : '後手';
      diffBadge.innerHTML = `<span style="font-weight:900;">${tSymbol}</span> ${tSideStr} +${Math.abs(troopsDiff).toLocaleString()} 兵優勢`;
      diffBadge.style.color = !isBottomSente ? '#ffd700' : '#ffffff';
    }
  }

  const modalSit = document.getElementById('kifu-modal-situation-text');
  if (modalSit) modalSit.textContent = generateStrategistEvaluationText();

  drawTerritoryChart();

  const l = document.getElementById('kifu-list');
  const moveList = getMoveObjectsList();
  const metricList = getMoveMetricsList();

  if (l && moveList.length > 0) {
    const idx = moveList.length - 1;
    if (l.children.length < moveList.length) {
      const m = moveList[idx];
      const d = document.createElement('div');
      d.className = 'kifu-row-item';
      
      const officialMoveTxt = formatOfficialKifuMove(m, idx, false);
      const moveStr = `${idx + 1}手目：${officialMoveTxt}`;

      const metric = metricList[idx] || { timeSec: '0.1', depth: 1 };
      const metricHtml = `<span class="kifu-metric-pill">⏱ ${metric.timeSec}秒 ｜ 深さ${metric.depth}</span>`;

      let badgeHtml = '';
      if (m.isCap) {
        badgeHtml = `<span class="kifu-badge-critical badge-tennozan">⚔ 敵駒討捕</span>`;
      } else if (m.promote) {
        badgeHtml = `<span class="kifu-badge-critical badge-shock">🔥 成駒覚醒！</span>`;
      }

      d.innerHTML = `
        <span class="kifu-move-txt">${moveStr}</span>
        <div class="kifu-row-right-group">
          ${badgeHtml}
          ${metricHtml}
        </div>
      `;

      d.onclick = () => {
        playUiClickSound();
        reviewingIndex = idx + 1;
        updateReplayStepDisplay(reviewingIndex, true);
        closeKifuModal();
      };

      l.appendChild(d);
      l.scrollTop = l.scrollHeight;
    }
  }
}

function openKifuModal() {
  initAudio();
  playUiClickSound();
  stopAutoReplay();
  clearBoardSelection();

  if (!isReviewingPast() && historyStates.length > 0) {
    reviewingIndex = historyStates.length - 1;
  }

  const l = document.getElementById('kifu-list');
  const moveList = getMoveObjectsList();
  const metricList = getMoveMetricsList();

  if (l) {
    l.innerHTML = '';
    moveList.forEach((m, idx) => {
      const d = document.createElement('div');
      d.className = 'kifu-row-item';
      
      const officialMoveTxt = formatOfficialKifuMove(m, idx, false);
      const moveStr = `${idx + 1}手目：${officialMoveTxt}`;

      const metric = metricList[idx] || { timeSec: '0.1', depth: 1 };
      const metricHtml = `<span class="kifu-metric-pill">⏱ ${metric.timeSec}秒 ｜ 深さ${metric.depth}</span>`;

      let badgeHtml = '';
      if (m.isCap) {
        badgeHtml = `<span class="kifu-badge-critical badge-tennozan">⚔ 敵駒討捕</span>`;
      } else if (m.promote) {
        badgeHtml = `<span class="kifu-badge-critical badge-shock">🔥 成駒覚醒！</span>`;
      }

      d.innerHTML = `
        <span class="kifu-move-txt">${moveStr}</span>
        <div class="kifu-row-right-group">
          ${badgeHtml}
          ${metricHtml}
        </div>
      `;

      d.onclick = () => {
        playUiClickSound();
        reviewingIndex = idx + 1;
        updateReplayStepDisplay(reviewingIndex, true);
        closeKifuModal();
      };
      l.appendChild(d);
    });
    l.scrollTop = l.scrollHeight;
  }

  updateKifuModalLive();

  const modalEl = document.getElementById('kifu-modal');
  if (modalEl) modalEl.style.display = 'flex';
  setTimeout(drawTerritoryChart, 50);
}

function closeKifuModal() {
  playUiClickSound();
  const modalEl = document.getElementById('kifu-modal');
  if (modalEl) modalEl.style.display = 'none';
}

/* =========================================================
   【戦況グラフ描画】
   ========================================================= */
function drawTerritoryChart() {
  const cvs = document.getElementById('chart-canvas');
  if (!cvs) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = cvs.getBoundingClientRect();
  cvs.width = (rect.width || 450) * dpr;
  cvs.height = (rect.height || 115) * dpr;
  const ctx = cvs.getContext('2d');
  const w = cvs.width, h = cvs.height;
  ctx.clearRect(0, 0, w, h);

  const midY = h / 2;
  const enemyTerritoryGrad = ctx.createLinearGradient(0, 0, 0, h);
  enemyTerritoryGrad.addColorStop(0, '#060a12');
  enemyTerritoryGrad.addColorStop(0.5, '#0e1726');
  enemyTerritoryGrad.addColorStop(1, '#1b2a42');
  ctx.fillStyle = enemyTerritoryGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255, 215, 0, 0.2)';
  ctx.lineWidth = 1 * dpr;
  ctx.setLineDash([3 * dpr, 3 * dpr]);
  [h * 0.2, h * 0.35, h * 0.65, h * 0.8].forEach(y => {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  });

  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.85)';
  ctx.lineWidth = 1.5 * dpr;
  ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(w, midY); ctx.stroke();

  if (historyStates.length < 2) return;

  const count = historyStates.length;
  const step = w / Math.max(1, count - 1);

  const rawPoints = historyStates.map((snap, idx) => {
    const bottomPct = (typeof snap.pPct === 'number') ? snap.pPct : 50;
    const topPct = 100 - bottomPct;
    return { bottomPct, topPct, idx };
  });

  const points = rawPoints.map((pt, idx) => {
    let sumBottom = 0, weightSum = 0;
    const windowRadius = 2;
    for (let di = -windowRadius; di <= windowRadius; di++) {
      const targetI = idx + di;
      if (targetI >= 0 && targetI < rawPoints.length) {
        const weight = (di === 0) ? 2.5 : (Math.abs(di) === 1 ? 1.5 : 1.0);
        sumBottom += rawPoints[targetI].bottomPct * weight;
        weightSum += weight;
      }
    }
    const smoothBottomPct = Math.round(sumBottom / weightSum);
    const smoothTopPct = 100 - smoothBottomPct;
    
    const diff = smoothBottomPct - smoothTopPct;
    const clampedDiff = Math.max(-75, Math.min(75, diff));
    const y = midY - (clampedDiff / 75) * (midY * 0.85);
    const x = idx * step;

    return { x, y, bottomPct: smoothBottomPct, topPct: smoothTopPct, diff, idx };
  });

  ctx.beginPath();
  ctx.moveTo(points[0].x, h);
  ctx.lineTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.lineTo(points[points.length - 1].x, h);
  ctx.closePath();

  const playerTerritoryGrad = ctx.createLinearGradient(0, 0, 0, h);
  playerTerritoryGrad.addColorStop(0, 'rgba(255, 215, 0, 0.95)');
  playerTerritoryGrad.addColorStop(0.2, 'rgba(212, 35, 35, 0.90)');
  playerTerritoryGrad.addColorStop(0.65, 'rgba(128, 18, 18, 0.95)');
  playerTerritoryGrad.addColorStop(1, '#300505');
  ctx.fillStyle = playerTerritoryGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.lineWidth = 3.0 * dpr;
  ctx.strokeStyle = '#fff8b3';
  ctx.shadowColor = '#ffd700';
  ctx.shadowBlur = 8 * dpr;
  points.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();
  ctx.shadowBlur = 0;

  const activeIdx = (reviewingIndex >= 0 && reviewingIndex < points.length) ? reviewingIndex : (points.length - 1);
  const activePt = points[activeIdx];

  ctx.beginPath();
  ctx.arc(activePt.x, activePt.y, 5 * dpr, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffd700';
  ctx.lineWidth = 2.5 * dpr;
  ctx.fill();
  ctx.stroke();

  const topEl = document.getElementById('chart-eval-num-top');
  const btmEl = document.getElementById('chart-eval-num-bottom');

  const bottomDominancePct = Math.max(5, Math.min(95, activePt.bottomPct));
  const topDominancePct = 100 - bottomDominancePct;

  const isBottomWin = (settledWinnerOwner === 'PLAYER') || (!settledWinnerOwner && activePt.bottomPct > activePt.topPct);

  if (topEl) {
    let topNotice = '';
    if (isGameOver && activeIdx === points.length - 1) {
      topNotice = !isBottomWin ? '（天下平定！）' : '（本陣陥落）';
    }
    topEl.textContent = `敵軍支配 ${topDominancePct}% ${topNotice}`;
  }

  if (btmEl) {
    let bottomNotice = '';
    if (isGameOver && activeIdx === points.length - 1) {
      bottomNotice = isBottomWin ? '（天下平定！）' : '（本陣陥落）';
    } else {
      bottomNotice = bottomDominancePct >= 65 ? '（敵陣へ進撃！）' : (bottomDominancePct <= 35 ? '（本陣防衛急務！）' : '（互角）');
    }
    btmEl.textContent = `自軍支配 ${bottomDominancePct}% ${bottomNotice}`;
  }
}

/* =========================================================
   御前試合（武芸観戦モード）全統制システム
   ========================================================= */
function openExhibitionModal() {
  if (!isGameOver && !isReviewingPast()) return;
  playUiClickSound();
  stopAutoReplay();
  clearBoardSelection();
  renderExhibitionLists();
  document.getElementById('exhibition-modal').style.display = 'flex';
}

function closeExhibitionModal() {
  playUiClickSound();
  document.getElementById('exhibition-modal').style.display = 'none';
}

function switchExhibitionMobileTab(tab) {
  playUiClickSound();
  exhibitionMobileCurrentTab = tab;
  document.getElementById('btn-exh-tab-sente').classList.toggle('active', tab === 'sente');
  document.getElementById('btn-exh-tab-gote').classList.toggle('active', tab === 'gote');
  document.getElementById('exhibition-col-sente').classList.toggle('mobile-active-col', tab === 'sente');
  document.getElementById('exhibition-col-gote').classList.toggle('mobile-active-col', tab === 'gote');
}

function setExhibitionModalSpeed(speed) {
  playUiClickSound();
  exhibitionSpeed = speed;
  document.getElementById('btn-speed-normal').classList.toggle('active', speed === 'normal');
  document.getElementById('btn-speed-fast').classList.toggle('active', speed === 'fast');
}

function renderExhibitionLists() {
  const senteListEl = document.getElementById('exhibition-sente-pick-list');
  const goteListEl = document.getElementById('exhibition-gote-pick-list');
  if (!senteListEl || !goteListEl) return;

  senteListEl.innerHTML = '';
  goteListEl.innerHTML = '';

  const tabSenteBtn = document.getElementById('btn-exh-tab-sente');
  const tabGoteBtn = document.getElementById('btn-exh-tab-gote');
  const sCurrentData = getTargetAIData(exhibitionSenteTarget);
  const gCurrentData = getTargetAIData(exhibitionGoteTarget);
  if (tabSenteBtn) tabSenteBtn.innerHTML = `☗ 先手陣：<b>${sCurrentData.name}</b>`;
  if (tabGoteBtn) tabGoteBtn.innerHTML = `☖ 後手陣：<b>${gCurrentData.name}</b>`;

  ALL_EXHIBITION_AI_KEYS.forEach(key => {
    const data = getTargetAIData(key);

    const isSenteActive = (exhibitionSenteTarget === key);
    const isSenteDisabled = (exhibitionGoteTarget === key);
    const sItem = createExhibitionPickItem(data, key, isSenteActive, isSenteDisabled, 'sente');
    senteListEl.appendChild(sItem);

    const isGoteActive = (exhibitionGoteTarget === key);
    const isGoteDisabled = (exhibitionSenteTarget === key);
    const gItem = createExhibitionPickItem(data, key, isGoteActive, isGoteDisabled, 'gote');
    goteListEl.appendChild(gItem);
  });
}

function createExhibitionPickItem(data, key, isActive, isDisabled, side) {
  const item = document.createElement('div');
  item.className = `pick-avatar-item btn-3d ${isActive ? 'active' : ''} ${isDisabled ? 'is-selected-other' : ''}`;

  let badgeDanHtml = '';
  if (data.rank) {
    if (data.rank.includes('段')) badgeDanHtml = `<span class="badge-ai-dan">${data.rank}</span>`;
    else badgeDanHtml = `<span class="badge-ai-level">${data.rank}</span>`;
  }
  let engineTagHtml = data.engineTag ? `<span class="badge-engine-tag">${data.engineTag}</span>` : '';

  item.innerHTML = `
    <div class="pick-thumb-box">${getWarlordPortraitHtml(data, false)}</div>
    <div class="pick-info-col">
      <div class="pick-name-row">
        <span class="pick-name-txt">${getWarlordDisplayNameHtml(data)}</span>
        <div class="pick-badges-group">
          ${badgeDanHtml}
          ${engineTagHtml}
        </div>
      </div>
      <div class="pick-stats-row">
        <span class="badge-ai-troops">兵力 ${(data.baseTroops || data.maxTroops || 10000).toLocaleString()}</span>
        <span class="badge-ai-depth">${data.depthSpec || '探索'}</span>
      </div>
      <div class="pick-desc-txt">${data.featureShort || ''}</div>
    </div>
    ${isActive ? '<span class="badge-active-stamp">出陣中</span>' : (isDisabled ? '<span class="badge-other-stamp">対陣側選定済</span>' : '')}
  `;

  if (!isDisabled) {
    item.onclick = () => {
      playUiClickSound();
      if (side === 'sente') exhibitionSenteTarget = key;
      else exhibitionGoteTarget = key;
      renderExhibitionLists();
    };
  }
  return item;
}

function startExhibitionFromModal() {
  if (exhibitionSenteTarget === exhibitionGoteTarget) {
    triggerCutin('同武将による対局は選べませぬ！');
    return;
  }
  playUiClickSound();
  closeExhibitionModal();
  startExhibitionMatch();
}

function startExhibitionMatch() {
  initBoardState();
  isExhibitionActive = true;
  isGameOver = false;
  isExhibitionPaused = false;
  pendingExhibitionMove = null;
  turn = 'PLAYER';
  battleStartTurn = 'PLAYER';

  const sData = getTargetAIData(exhibitionSenteTarget);
  const gData = getTargetAIData(exhibitionGoteTarget);
  const sTroops = sData.baseTroops || sData.maxTroops || 10000;
  const gTroops = gData.maxTroops || gData.baseTroops || 10000;

  document.getElementById('player-name-disp').innerHTML = `${getKomaMarkHtml(true)}${getWarlordDisplayNameHtml(sData)}`;
  document.getElementById('player-clan-disp').textContent = sData.clan;
  document.getElementById('player-troops-disp').textContent = `${sTroops.toLocaleString()} / ${sTroops.toLocaleString()} 兵`;

  document.getElementById('ai-name-disp').innerHTML = `${getKomaMarkHtml(false)}${getWarlordDisplayNameHtml(gData)}`;
  document.getElementById('ai-clan-disp').textContent = gData.clan;
  document.getElementById('ai-troops-disp').textContent = `${gTroops.toLocaleString()} / ${gTroops.toLocaleString()} 兵`;

  const enemyChangeBtn = document.getElementById('btn-enemy-change');
  const playerChangeBtn = document.getElementById('btn-player-change');
  if (enemyChangeBtn) enemyChangeBtn.style.display = 'none';
  if (playerChangeBtn) playerChangeBtn.style.display = 'none';

  const pauseBtn = document.getElementById('btn-exhibition-pause');
  const quitBtn = document.getElementById('btn-exhibition-quit');
  if (pauseBtn) {
    pauseBtn.style.display = 'inline-block';
    pauseBtn.innerHTML = '⏸ 一時停止';
    pauseBtn.classList.remove('paused');
  }
  if (quitBtn) quitBtn.style.display = 'inline-block';

  updateTurnLabels();
  renderMainPortraits();
  updateTurnFocus(turn);
  renderBoard();
  updateTroopsAndSituation();
  updateWarlordQuotes();
  updateButtonStates();

  triggerCutin(`御前試合！ 【${sData.name}】対【${gData.name}】`, true);
  scheduleNextExhibitionTurn();
}

function toggleExhibitionPause() {
  if (!isExhibitionActive || isGameOver) return;
  playUiClickSound();

  const pauseBtn = document.getElementById('btn-exhibition-pause');

  if (isExhibitionPaused) {
    isExhibitionPaused = false;
    if (pauseBtn) {
      pauseBtn.innerHTML = '⏸ 一時停止';
      pauseBtn.classList.remove('paused');
    }
    triggerCutin('御前試合を再開いたし候！', false);

    if (pendingExhibitionMove) {
      const pm = pendingExhibitionMove;
      pendingExhibitionMove = null;
      applyMove(pm.move, pm.metrics);
    } else if (!isAiThinking) {
      scheduleNextExhibitionTurn();
    }
    updateExhibitionThinkingDisplay(isAiThinking);
  } else {
    isExhibitionPaused = true;
    stopExhibitionTimer();
    stopTurnTimer();
    if (pauseBtn) {
      pauseBtn.innerHTML = '▶ 再開';
      pauseBtn.classList.add('paused');
    }
    triggerCutin('御前試合を一時停止仕候', false);
    updateExhibitionThinkingDisplay(isAiThinking);
  }
}

function scheduleNextExhibitionTurn() {
  if (isGameOver || !isExhibitionActive || isExhibitionPaused) return;
  stopExhibitionTimer();
  const delay = EXHIBITION_DELAYS[exhibitionSpeed] || 1200;
  exhibitionTimer = setTimeout(executeExhibitionStep, delay);
}

function executeExhibitionStep() {
  if (isGameOver || !isExhibitionActive || isExhibitionPaused) return;

  const isSenteTurn = (turn === 'PLAYER');
  const currentTargetKey = isSenteTurn ? exhibitionSenteTarget : exhibitionGoteTarget;
  const warlordData = getTargetAIData(currentTargetKey);

  startTurnTimer(turn, warlordData.name);
  isAiThinking = true;

  const timeLimit = EXHIBITION_TIME_LIMITS[exhibitionSpeed] || 8500;

  clearAiHardTimeout();
  aiHardTimeoutTimer = setTimeout(() => {
    if (isExhibitionActive && !isGameOver && isAiThinking && !isExhibitionPaused) {
      const legals = getLegalMoves(turn);
      if (legals.length > 0) {
        if (INSTRUCTORS_DATA[currentTargetKey]) {
          handleExternalWorkerMessage({ data: { type: 'done', bestMove: legals[0], depth: 1, targetDepth: 1, timeSpentMs: timeLimit } });
        } else {
          onWorkerMessage({ data: { type: 'done', bestMove: legals[0], depth: 1, targetDepth: 1, timeSpentMs: timeLimit } });
        }
      }
    }
  }, timeLimit + 1200);

  if (INSTRUCTORS_DATA[currentTargetKey]) {
    const inst = INSTRUCTORS_DATA[currentTargetKey];
    if (externalAiWorker) {
      externalAiWorker.postMessage({
        board, hands, engineType: inst.engineType,
        owner: turn,
        history: getMoveObjectsList(),
        hashHistory: getHashHistoryList(),
        timeLimit, speedMode: exhibitionSpeed
      });
    } else if (typeof window.thinkInstructorMoveDirect === 'function') {
      setTimeout(() => {
        if (!isExhibitionActive || isGameOver) return;
        const res = window.thinkInstructorMoveDirect({
          board, hands, engineType: inst.engineType,
          owner: turn,
          history: getMoveObjectsList(),
          hashHistory: getHashHistoryList(),
          timeLimit, speedMode: exhibitionSpeed
        });
        handleExternalWorkerMessage({ data: res });
      }, 16);
    }
  } else {
    let effectiveLevel = 5;
    if (currentTargetKey.startsWith('lvl_')) {
      effectiveLevel = parseInt(currentTargetKey.replace('lvl_', ''), 10);
    } else if (PLAYER_WARLORDS[currentTargetKey]) {
      effectiveLevel = 10;
    }

    const payload = {
      board, hands, level: effectiveLevel,
      isHintRequest: false, isAwakened: false,
      history: getMoveObjectsList(),
      hashHistory: getHashHistoryList(),
      isExhibition: true, targetOwner: turn, timeLimit,
      speedMode: exhibitionSpeed
    };

    if (aiWorker) {
      aiWorker.postMessage(payload);
    } else if (typeof window.thinkNormalAiDirect === 'function') {
      setTimeout(() => {
        if (!isExhibitionActive || isGameOver) return;
        const res = window.thinkNormalAiDirect(payload);
        onWorkerMessage({ data: res });
      }, 16);
    }
  }
}

function handleExternalWorkerMessage(e) {
  const data = e.data;
  clearAiHardTimeout();
  if (!isExhibitionActive || isGameOver) return;

  const safeKifuVoicePromise = Promise.race([
    currentKifuVoicePromise,
    new Promise(res => setTimeout(res, 1800))
  ]);

  safeKifuVoicePromise.then(() => {
    isAiThinking = false;
    if (!isExhibitionActive || isGameOver) return;

    if (data.bestMove) {
      if (isExhibitionPaused) {
        pendingExhibitionMove = {
          move: data.bestMove,
          metrics: { depth: data.depth, targetDepth: data.targetDepth, timeSpentMs: data.timeSpentMs }
        };
        updateExhibitionThinkingDisplay(false);
        return;
      }
      applyMove(data.bestMove, { depth: data.depth, targetDepth: data.targetDepth, timeSpentMs: data.timeSpentMs });
    } else {
      handleCheckmate((turn === 'PLAYER') ? 'AI' : 'PLAYER');
    }
  });
}

function stopExhibition() {
  playUiClickSound();
  stopExhibitionTimer();
  stopTurnTimer();
  clearAiHardTimeout();
  clearBoardSelection();
  clearTacticsHint();
  isAiThinking = false;
  isExhibitionPaused = false;
  pendingExhibitionMove = null;

  initAiWorker();
  initExternalAiWorker();

  isExhibitionActive = false;
  isGameOver = true;
  turn = null;

  const pauseBtn = document.getElementById('btn-exhibition-pause');
  const quitBtn = document.getElementById('btn-exhibition-quit');
  if (pauseBtn) pauseBtn.style.display = 'none';
  if (quitBtn) quitBtn.style.display = 'none';

  setPlayerWarlord(currentMyWarlordId);
  selectConquestProvince(currentAiLevel);
  initBoardState();

  triggerCutin('御前試合を終了し、平時へ復帰');
}

function stopExhibitionTimer() {
  if (exhibitionTimer) {
    clearTimeout(exhibitionTimer);
    exhibitionTimer = null;
  }
}

/* =========================================================
   【指南書モーダル ＆ 音声設定ポップアップ分離制御】
   ========================================================= */
function renderDynamicTactics() {
  const container = document.getElementById('dynamic-tactics-content');
  if (!container) return;

  const w = WARLORDS_DATA[currentAiLevel] || WARLORDS_DATA[1];
  const p = PLAYER_WARLORDS[currentMyWarlordId] || PLAYER_WARLORDS['sanada'];

  let tabTitleTxt = '🔰 初陣指南';
  let sectionBadgeTxt = '🔰 入門軍略';
  if (currentAiLevel >= 8) {
    tabTitleTxt = '👑 覇者決戦';
    sectionBadgeTxt = '👑 天下分水嶺の秘策';
  } else if (currentAiLevel >= 4) {
    tabTitleTxt = '⚔ 敵陣攻略';
    sectionBadgeTxt = '⚔ 敵陣急所撃破';
  }

  const tab0Btn = document.getElementById('guide-tab-btn-0');
  if (tab0Btn) tab0Btn.textContent = tabTitleTxt;

  container.innerHTML = `
    <div class="guide-card-box beginner-highlight-box" id="guide-card-dynamic-1">
      <div class="guide-card-header-row">
        <h4>${sectionBadgeTxt} 【Lv.${currentAiLevel} ${w.province}｜${w.name}】を討ち破る兵法</h4>
        <button class="card-speech-btn btn-3d" onclick="toggleCardSpeech('guide-card-dynamic-1')">🔊 朗読</button>
      </div>
      専属軍師・<b>${p.strategistName}</b>による、対「${w.name}」専用の極意に候！<br><br>
      <b class="kw-gold">一、敵将の気風と弱点を見抜け！</b><br>
      ・${w.tacticsHint}<br><br>
      <b class="kw-crimson">二、大駒（飛車・角行）を敵陣へ突入させて成れ！</b><br>
      ・飛車と角は自軍最強の矛。敵陣へ飛び込み、必ず<span class="kw-crimson">「成る」</span>べし！<br><br>
      <b class="kw-blue">三、玉将（大将）の守りを固めよ！</b><br>
      ・金銀を玉の周りに配し、堅牢な陣形を築いてから出撃されよ！
    </div>

    <div class="guide-card-box" id="guide-card-dynamic-2">
      <div class="guide-card-header-row">
        <h4>💡 ${w.name}戦おすすめの「開戦五手」</h4>
        <button class="card-speech-btn btn-3d" onclick="toggleCardSpeech('guide-card-dynamic-2')">🔊 朗読</button>
      </div>
      対局が始まったら、まずはこの手順で盤面を有利に進められよ！<br>
      1. <b>７六歩</b>（角の道を開く）<br>
      2. <b>２六歩</b>（飛車の前の歩を進める）<br>
      3. <b>４八銀</b> または <b>６八玉</b>（玉を少し避難させ、銀を前線へ）<br>
      4. <b>２五歩</b>（飛車先を伸ばす）<br>
      5. 敵の隙を突き、飛車を敵陣へ突撃させて<b>【龍王】</b>へ覚醒せよ！
    </div>
  `;
}

function initVoicevoxConnectionCheck() {
  if (window.VOICEVOX_ENGINE && typeof window.VOICEVOX_ENGINE.checkVoicevoxConnection === 'function') {
    window.VOICEVOX_ENGINE.checkVoicevoxConnection();
  }
}

function syncVoiceConfigUI() {
  if (!window.VOICEVOX_ENGINE) return;
  if (typeof window.VOICEVOX_ENGINE.updateVoiceConfigPreviewUI === 'function') {
    window.VOICEVOX_ENGINE.updateVoiceConfigPreviewUI();
  }
  if (typeof window.VOICEVOX_ENGINE.renderVoicevoxCardsUI === 'function') {
    window.VOICEVOX_ENGINE.renderVoicevoxCardsUI();
  }
  const keyInput = document.getElementById('gemini-guide-api-key');
  if (keyInput) {
    const key = window.VOICEVOX_ENGINE.getStoredGeminiApiKey();
    keyInput.value = key;
    if (key && window.VOICEVOX_ENGINE.updateGeminiStatusUI) {
      window.VOICEVOX_ENGINE.updateGeminiStatusUI('checking', '交信確認待機中');
    }
  }
}

function saveGeminiKeyFromGuide() {
  const input = document.getElementById('gemini-guide-api-key');
  if (input && window.VOICEVOX_ENGINE) {
    const key = input.value.trim();
    window.VOICEVOX_ENGINE.setStoredGeminiApiKey(key);
    playUiClickSound();
    triggerCutin('Gemini API Key を登録いたし候', false);
    runGeminiConnectivityTest();
  }
}

async function runGeminiConnectivityTest() {
  if (!window.VOICEVOX_ENGINE || typeof window.VOICEVOX_ENGINE.testGeminiConnection !== 'function') return;
  playUiClickSound();
  const res = await window.VOICEVOX_ENGINE.testGeminiConnection();
  if (typeof triggerCutin === 'function') {
    triggerCutin(`Gemini交信：${res.message}`, !res.success);
  }
}

function openVoiceConfigModal() {
  playUiClickSound();
  syncVoiceConfigUI();
  initVoicevoxConnectionCheck();
  const modal = document.getElementById('voicevox-config-modal');
  if (modal) modal.style.display = 'flex';
}

function closeVoiceConfigModal() {
  playUiClickSound();
  const modal = document.getElementById('voicevox-config-modal');
  if (modal) modal.style.display = 'none';
}

function openGuideModal() {
  playUiClickSound();
  stopGuideSpeech();
  stopAutoReplay();
  clearBoardSelection();
  renderDynamicTactics();
  initVoicevoxConnectionCheck();
  if (typeof renderAppVersionUI === 'function') {
    renderAppVersionUI();
  }
  document.getElementById('guide-modal').style.display = 'flex';
}

function closeGuideModal() {
  playUiClickSound();
  stopGuideSpeech();
  document.getElementById('guide-modal').style.display = 'none';
}

function switchGuideTab(tabIdx) {
  playUiClickSound();
  stopGuideSpeech();
  document.querySelectorAll('.guide-tab-btn').forEach((b, idx) => b.classList.toggle('active', idx === tabIdx));
  for (let i = 0; i <= 4; i++) {
    const pane = document.getElementById(`guide-pane-${i}`);
    if (pane) pane.classList.toggle('active', i === tabIdx);
  }
}

function openRivalryInGuide() {
  playUiClickSound();
  openGuideModal();
  switchGuideTab(4);
  const rivalKey = `${currentMyWarlordId}_${currentAiLevel}`;
  const cardId = `rivalry-card-${rivalKey}`;
  const cardEl = document.getElementById(cardId);
  if (cardEl) {
    cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    cardEl.classList.add('highlight-rivalry-card');
    setTimeout(() => cardEl.classList.remove('highlight-rivalry-card'), 2500);
  }
}

/* =========================================================
   【奥義修練・詰将棋 虎の巻統括エンジン ＆ 盤面作製エディタ】
   ========================================================= */
let isTsumeShogiActive = false;
let isTsumeEditorActive = false;
let currentTsumeCategory = 1; // 1 | 3 | 5
let currentTsumeSourceFilter = 'all'; // 'all' または 出典名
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
let tsumeCustomProblems = []; // ユーザー自作・登録問題配列
let isTsumeSpeaking = false;

// エディタ専用ステート
let editorBoard = [];
let editorHands = { PLAYER: {}, AI: {} };
let editorSteps = 1;
let editorSelectedPalette = null; // { owner, code } または 'ERASER'
let editorGeneratedSolution = null;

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
    allProbs.filter(p => (p.source || 'ゼロから始める将棋研究所') === currentTsumeSourceFilter).forEach(p => {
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
  const isOk = confirm('この自作・登録問題を道場から抹消いたしますか？');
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

function loadTsumeCustomProblems() {
  try {
    const raw = localStorage.getItem('shogi_tsumeshogi_custom_problems');
    tsumeCustomProblems = raw ? JSON.parse(raw) : [];
  } catch (e) {
    tsumeCustomProblems = [];
  }
}

function saveTsumeCustomProblemToStorage(problemObj) {
  tsumeCustomProblems.push(problemObj);
  try {
    localStorage.setItem('shogi_tsumeshogi_custom_problems', JSON.stringify(tsumeCustomProblems));
  } catch (e) {}
}

function getAllTsumeProblemsList() {
  const base = (typeof TSUMESHOGI_PROBLEMS !== 'undefined') ? TSUMESHOGI_PROBLEMS : [];
  // 公式問題に出典プロパティを付与
  const normalizedBase = base.map((p, idx) => ({
    ...p,
    source: p.source || 'ゼロから始める将棋研究所',
    orderNum: p.orderNum || (idx + 1),
    isCustom: false
  }));
  return [...normalizedBase, ...tsumeCustomProblems];
}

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
  currentTsumeProblem = null;
  const tsumeModal = document.getElementById('tsume-modal');
  if (tsumeModal) tsumeModal.style.display = 'none';
}

function populateTsumeSourceSelect() {
  const selectEl = document.getElementById('tsume-source-select');
  if (!selectEl) return;

  const all = getAllTsumeProblemsList();
  const sourceMap = {};
  all.forEach(p => {
    const s = p.source || 'ゼロから始める将棋研究所';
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
    : all.filter(p => (p.source || 'ゼロから始める将棋研究所') === currentTsumeSourceFilter);

  const total = filteredBySource.length;
  const cleared = filteredBySource.filter(p => tsumeClearedIds.has(p.id)).length;
  const pct = total > 0 ? Math.round((cleared / total) * 100) : 0;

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
    filtered = filtered.filter(p => (p.source || 'ゼロから始める将棋研究所') === currentTsumeSourceFilter);
  }

  // 出典ごと ＆ 問題番号順で整列
  filtered.sort((a, b) => {
    const srcA = a.source || '';
    const srcB = b.source || '';
    if (srcA !== srcB) return srcA.localeCompare(srcB);
    const numA = parseInt(a.orderNum || 0, 10);
    const numB = parseInt(b.orderNum || 0, 10);
    return numA - numB;
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 30px 10px; color: #c4aa76; font-size: 11px;">該当する修練題はござらぬ。［🛠️ 作製・登録］より新問を配備されよ。</div>`;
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
          <button class="btn-tsume-delete-single" onclick="resetSingleTsumeCleared('${p.id}', event)" title="この問題の平定印を消して未クリアに戻す">↺</button>
        </div>
      `;
    } else if (p.isCustom) {
      stampOrActionHtml = `
        <div class="tsume-card-right-group">
          <span style="font-size:8px; font-weight:900; color:#ffd700; background:#381a0b; border:0.8px solid #a67c33; border-radius:2px; padding:1px 4px;">自作</span>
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
    pool = pool.filter(p => (p.source || 'ゼロから始める将棋研究所') === currentTsumeSourceFilter);
  }
  if (pool.length === 0) return;

  const uncleared = pool.filter(p => !tsumeClearedIds.has(p.id));
  const finalPool = uncleared.length > 0 ? uncleared : pool;
  const picked = finalPool[Math.floor(Math.random() * finalPool.length)];
  startTsumeProblem(picked.id);
}

function startTsumeProblem(probId) {
  const all = getAllTsumeProblemsList();
  const idx = all.findIndex(p => p.id === probId);
  if (idx === -1) return;

  currentTsumeProblemIndex = idx;
  currentTsumeProblem = all[idx];
  isTsumeShogiActive = true;
  isTsumeEditorActive = false;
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
  tsumeBoard = cloneBoardState(currentTsumeProblem.board);
  tsumeHands = JSON.parse(JSON.stringify(currentTsumeProblem.hands));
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
    `💡 出典: ${currentTsumeProblem.source || '手筋問題集'}。王手をかけ続け、最短手数で討ち取るべし。`,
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
}

function renderTsumeHands() {
  const pHandBox = document.getElementById('tsume-player-hand');
  const aiHandBox = document.getElementById('tsume-enemy-hand');
  if (pHandBox) pHandBox.innerHTML = '';
  if (aiHandBox) aiHandBox.innerHTML = '';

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

    const aiCount = tsumeHands.AI[code] || 0;
    if (aiCount > 0 && aiHandBox) {
      const pieceEl = document.createElement('div');
      pieceEl.className = 'hand-piece ai';
      let countHtml = (aiCount > 1) ? `<span class="hand-piece-count">${aiCount}</span>` : '';
      pieceEl.innerHTML = `
        <div class="hand-piece-shape">${getPieceDisplayName(code)}</div>
        ${countHtml}
      `;
      aiHandBox.appendChild(pieceEl);
    }
  });
}

function onTsumeCellClick(r, c) {
  if (!isTsumeShogiActive || tsumeRemainingSteps <= 0) return;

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
  if (!isTsumeShogiActive || owner !== 'PLAYER' || tsumeRemainingSteps <= 0) return;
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

  let moveObj = null;
  if (currentSel.type === 'board') {
    const from = { r: currentSel.r, c: currentSel.c };
    const p = tsumeBoard[from.r][from.c];
    if (!p) return;
    const canPromote = PROMOTE_MAP[p.code] && (from.r <= 2 || targetCoord.r <= 2);
    const mustPromote = (p.code === 'FU' || p.code === 'KY') && targetCoord.r === 0 ||
                        (p.code === 'KE' && targetCoord.r <= 1);
    
    const shouldPromote = mustPromote || canPromote;
    moveObj = { type: 'move', code: p.code, from, to: targetCoord, owner: 'PLAYER', promote: shouldPromote };
  } else {
    moveObj = { type: 'drop', code: currentSel.code, to: targetCoord, owner: 'PLAYER' };
  }

  applyTsumeMove(moveObj);
}

function applyTsumeMove(moveObj) {
  stopTsumeSpeech();

  tsumeMoveHistory.push({
    board: cloneBoardState(tsumeBoard),
    hands: JSON.parse(JSON.stringify(tsumeHands)),
    remSteps: tsumeRemainingSteps,
    node: currentTsumeSolutionNode
  });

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

  const inCheck = isCheckState('AI', tsumeBoard);
  if (!inCheck) {
    handleTsumeFail('王手不成立！ 敵玉に隙を与えて取り逃がし申した…');
    return;
  }

  let matchedBranch = null;
  if (Array.isArray(currentTsumeSolutionNode)) {
    matchedBranch = currentTsumeSolutionNode.find(branch => {
      const solM = branch.move;
      if (solM.type !== moveObj.type) return false;
      if (solM.type === 'drop') {
        return solM.code === moveObj.code && solM.to.r === moveObj.to.r && solM.to.c === moveObj.to.c;
      } else {
        return solM.from.r === moveObj.from.r && solM.from.c === moveObj.from.c &&
               solM.to.r === moveObj.to.r && solM.to.c === moveObj.to.c;
      }
    });
  }

  if (!matchedBranch) {
    handleTsumeFail('無念！ 敵玉に逃走の活路を許してしまい申した…');
    return;
  }

  if (!matchedBranch.next || tsumeRemainingSteps <= 0) {
    handleTsumeSuccess();
  } else {
    playCheckSound();
    currentTsumeSolutionNode = matchedBranch.next;
    const resp = matchedBranch.response;

    if (resp) {
      setTimeout(() => {
        if (!isTsumeShogiActive) return;
        if (resp.type === 'move') {
          const item = tsumeBoard[resp.from.r][resp.from.c];
          const target = tsumeBoard[resp.to.r][resp.to.c];
          if (target && target.code !== 'OU') {
            const raw = UNPROMOTE_MAP[target.code];
            tsumeHands.AI[raw] = (tsumeHands.AI[raw] || 0) + 1;
          }
          if (resp.promote) item.code = PROMOTE_MAP[item.code];
          tsumeBoard[resp.to.r][resp.to.c] = item;
          tsumeBoard[resp.from.r][resp.from.c] = null;
        } else if (resp.type === 'drop') {
          tsumeHands.AI[resp.code]--;
          tsumeBoard[resp.to.r][resp.to.c] = { code: resp.code, owner: 'AI' };
        }
        playPieceSound();
        tsumeRemainingSteps--;
        updateTsumeCounterDisplay();
        renderTsumeBoard();
        renderTsumeHands();

        setTsumeMemo(
          `「敵玉が逃亡を図り候！【残り ${tsumeRemainingSteps} 手】急所を逃さず討ち取られよ！」`,
          '💡 引き続き王手をかけて包囲網を狭めよ。',
          '迎撃応手'
        );
      }, 300);
    }
  }
}

function handleTsumeSuccess() {
  playVictorySound();
  launchFireworksCelebration();
  triggerCutin('敵将、討ち取ったりィィ！', true);

  saveTsumeClearedProgress(currentTsumeProblem.id);

  const explTxt = currentTsumeProblem.explanation || '見事なる神算！ 敵本陣を完全制圧仕候！';
  setTsumeMemo(
    '🎉 <b style="color:#ffd700;">【免許皆伝】見事敵総大将の首級を挙げ候！</b>',
    `📜 <b>兵法解説</b>：${explTxt}`,
    '討捕達成'
  );

  const nextBtn = document.getElementById('btn-tsume-next-q');
  if (nextBtn) nextBtn.style.display = 'inline-flex';
}

function handleTsumeFail(reason) {
  playCheckSound();
  triggerCutin('無念… 敵将逃亡！', false);
  setTsumeMemo(
    `⚠️ <b style="color:#ff5252;">${reason}</b>`,
    '［↩ 一手戻す］で局面を巻き戻すか、［🔄 最初から］挑み直されよ。',
    '無念失敗'
  );
}

function undoTsumeMove() {
  if (!isTsumeShogiActive || tsumeMoveHistory.length === 0) return;
  playUiClickSound();
  stopTsumeSpeech();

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
    `「一手巻き戻し候。【残り ${tsumeRemainingSteps} 手】仕切り直して急所を突かれよ！」`,
    '💡 落ち着いて敵玉の退路を見極めるべし。',
    '采配巻戻'
  );

  renderTsumeBoard();
  renderTsumeHands();
}

function showTsumeHint() {
  if (!isTsumeShogiActive || !currentTsumeProblem) return;
  playUiClickSound();
  stopTsumeSpeech();
  const p = PLAYER_WARLORDS[currentMyWarlordId] || PLAYER_WARLORDS['sanada'];
  setTsumeMemo(
    `🪭 <b style="color:#ffd700;">【${p.strategistShort}の兵法進言】</b>`,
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
  currentTsumeProblem = null;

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
    pool = pool.filter(p => (p.source || 'ゼロから始める将棋研究所') === currentTsumeSourceFilter);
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
   【新設】：詰将棋 盤面作製・登録エディタ（軍学盤面設計の儀）
   ========================================================= */
function openTsumeEditor() {
  playUiClickSound();
  stopTsumeSpeech();
  isTsumeShogiActive = false;
  isTsumeEditorActive = true;

  document.getElementById('tsume-select-view').style.display = 'none';
  document.getElementById('tsume-play-view').style.display = 'none';
  document.getElementById('tsume-editor-view').style.display = 'flex';

  initEditorState();
}

function cancelTsumeEditor() {
  playUiClickSound();
  isTsumeEditorActive = false;
  backToTsumeList();
}

function initEditorState() {
  editorSteps = 1;
  setEditorSteps(1);
  setupEditorKingOnly();

  editorHands = {
    PLAYER: { FU: 0, KY: 0, KE: 0, GI: 0, KI: 0, KA: 0, HI: 0 },
    AI: { FU: 0, KY: 0, KE: 0, GI: 0, KI: 0, KA: 0, HI: 0 }
  };
  editorSelectedPalette = null;
  editorGeneratedSolution = null;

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
  // 敵玉（後手玉）を標準的な２一の位置に仮配置
  editorBoard[0][7] = { code: 'OU', owner: 'AI' };
  renderEditorBoard();
}

function setEditorSteps(st) {
  playUiClickSound();
  editorSteps = st;
  document.getElementById('btn-editor-step-1')?.classList.toggle('active', st === 1);
  document.getElementById('btn-editor-step-3')?.classList.toggle('active', st === 3);
  document.getElementById('btn-editor-step-5')?.classList.toggle('active', st === 5);
}

function renderEditorPalette() {
  const pRow = document.getElementById('editor-palette-player');
  const aiRow = document.getElementById('editor-palette-ai');
  if (!pRow || !aiRow) return;

  const playerPieces = ['FU', 'KY', 'KE', 'GI', 'KI', 'KA', 'HI', 'TO', 'NY', 'NK', 'NG', 'UM', 'RY', 'OU'];
  const aiPieces = ['OU', 'FU', 'KY', 'KE', 'GI', 'KI', 'KA', 'HI', 'TO', 'NY', 'NK', 'NG', 'UM', 'RY'];

  pRow.innerHTML = '<span class="editor-palette-label">☗ 自軍駒:</span>';
  playerPieces.forEach(code => {
    const isSel = (editorSelectedPalette && editorSelectedPalette !== 'ERASER' && editorSelectedPalette.owner === 'PLAYER' && editorSelectedPalette.code === code);
    const d = document.createElement('div');
    d.className = `editor-palette-piece ${isSel ? 'active' : ''}`;
    d.innerHTML = `
      <div class="hand-piece-shape">
        ${getPieceDisplayName(code)}
      </div>
    `;
    d.onclick = () => selectEditorPalette('PLAYER', code);
    pRow.appendChild(d);
  });

  aiRow.innerHTML = '<span class="editor-palette-label">☖ 敵将駒:</span>';
  aiPieces.forEach(code => {
    const isSel = (editorSelectedPalette && editorSelectedPalette !== 'ERASER' && editorSelectedPalette.owner === 'AI' && editorSelectedPalette.code === code);
    const d = document.createElement('div');
    d.className = `editor-palette-piece ${isSel ? 'active' : ''}`;
    d.innerHTML = `
      <div class="hand-piece-shape" style="color:var(--ai-color); transform:rotate(180deg);">
        ${getPieceDisplayName(code)}
      </div>
    `;
    d.onclick = () => selectEditorPalette('AI', code);
    aiRow.appendChild(d);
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
  box.innerHTML = '';

  const order = ['FU', 'KY', 'KE', 'GI', 'KI', 'KA', 'HI'];
  order.forEach(code => {
    const count = editorHands.PLAYER[code] || 0;
    const item = document.createElement('div');
    item.className = 'editor-hand-counter-item';
    item.innerHTML = `
      <span class="editor-counter-piece-name">${PIECES[code]}</span>
      <div class="editor-counter-ctrls">
        <button class="btn-3d btn-counter-ctrl" onclick="changeEditorHandCount('${code}', -1)">-</button>
        <span class="editor-counter-val-badge">${count}</span>
        <button class="btn-3d btn-counter-ctrl" onclick="changeEditorHandCount('${code}', 1)">+</button>
      </div>
    `;
    box.appendChild(item);
  });
}

function changeEditorHandCount(code, delta) {
  playUiClickSound();
  const cur = editorHands.PLAYER[code] || 0;
  const nxt = Math.max(0, Math.min(18, cur + delta));
  editorHands.PLAYER[code] = nxt;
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
    // パレット未選択時はクリックで空マス化、または消去
    if (editorBoard[r][c]) {
      editorBoard[r][c] = null;
    }
  }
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
   【詰将棋ソルバー＆棋譜パーサー（1手・3手・5手対応）】
   ========================================================= */
function solveTsumeLocally(bd, hd, maxSteps) {
  // 深さ優先全幅探索で連続王手による詰み手順木を算出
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

        const defenderLegals = getLegalMoves('AI', false, false, currentBd, currentHd);
        if (defenderLegals.length === 0) {
          // 詰み成立！
          unmakeMove(undo, currentBd, currentHd);
          return [{ move: m, response: null, next: null }];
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
            // 代表的な応手（王手解消手）を1つ、またはツリーとして構築
            const primaryResp = matchedResponseNodes[0];
            return [{
              move: m,
              response: primaryResp.resp,
              next: primaryResp.subSolution
            }];
          }
        }

        unmakeMove(undo, currentBd, currentHd);
      }
      return null;
    }
    return null;
  }

  const workBd = cloneBoardState(bd);
  const workHd = JSON.parse(JSON.stringify(hd));
  return search(workBd, workHd, maxSteps, true);
}

function parseEditorKifuText() {
  playUiClickSound();
  const ta = document.getElementById('editor-kifu-textarea');
  const prevBox = document.getElementById('editor-solution-preview');
  if (!ta || !prevBox) return;

  const raw = ta.value.trim();
  if (!raw) {
    triggerCutin('棋譜テキストが空でござる！', true);
    return;
  }

  // 例: "▲５二金", "▲3一銀 △同玉 ▲3二金" などの指し手をトークン化
  const tokens = raw.replace(/[▲△☗☖]/g, ' ').replace(/\s+/g, ' ').trim().split(' ');
  if (tokens.length === 0) {
    triggerCutin('指し手を読み取れませぬでした', true);
    return;
  }

  // 1手、3手、5手の構造にマッピング
  try {
    const parsedMoves = [];
    const workBd = cloneBoardState(editorBoard);
    const workHd = JSON.parse(JSON.stringify(editorHands));

    tokens.forEach((tok, idx) => {
      const isAttacker = (idx % 2 === 0);
      const owner = isAttacker ? 'PLAYER' : 'AI';
      const m = parseSingleMoveText(tok, owner, workBd, workHd, parsedMoves[idx - 1]);
      if (!m) throw new Error(`「${tok}」の解析に失敗仕候`);
      makeMove(m, workBd, workHd);
      parsedMoves.push(m);
    });

    // 手順木への変換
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
    }

    if (tree) {
      editorGeneratedSolution = tree;
      editorSteps = parsedMoves.length;
      setEditorSteps(editorSteps);

      prevBox.style.display = 'block';
      prevBox.innerHTML = `✔ <b>棋譜解析成功</b>：${raw}（${parsedMoves.length}手詰として認識）`;
      triggerCutin('棋譜の取り込みに成功いたし候！', false);
    }
  } catch (err) {
    prevBox.style.display = 'block';
    prevBox.style.borderColor = '#ff5252';
    prevBox.style.color = '#ff8888';
    prevBox.innerHTML = `⚠️ 解析失敗: ${err.message}。盤面や持ち駒と合致しているか確認されよ。`;
  }
}

function parseSingleMoveText(txt, owner, currentBd, currentHd, prevMove) {
  // 筋・段・駒種を抽出（全角・半角数字両対応）
  const numMap = { '１': 1, '２': 2, '３': 3, '４': 4, '５': 5, '６': 6, '７': 7, '８': 8, '９': 9, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9 };
  const kanjiRowMap = { '一': 0, '二': 1, '三': 2, '四': 3, '五': 4, '六': 5, '七': 6, '八': 7, '九': 8, '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5, '7': 6, '8': 7, '9': 8 };

  let targetR = -1, targetC = -1;
  let cleanTxt = txt;

  if (cleanTxt.startsWith('同')) {
    if (!prevMove) return null;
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

  const isDrop = cleanTxt.includes('打');
  const isPromote = cleanTxt.includes('成') && !cleanTxt.includes('不成');
  
  // 駒コードの特定
  let pieceCode = 'FU';
  for (const c in KIF_PIECE_NAMES) {
    if (cleanTxt.includes(KIF_PIECE_NAMES[c])) {
      pieceCode = c;
      break;
    }
  }

  const legals = getLegalMoves(owner, false, false, currentBd, currentHd);
  const matched = legals.find(m => {
    if (m.to.r !== targetR || m.to.c !== targetC) return false;
    if (isDrop && m.type !== 'drop') return false;
    if (!isDrop && m.type === 'drop') return false;
    if (m.code !== pieceCode) return false;
    if (m.type === 'move' && m.promote !== isPromote) return false;
    return true;
  });

  return matched || null;
}

async function runEditorAiSolve() {
  playUiClickSound();
  const prevBox = document.getElementById('editor-solution-preview');
  if (prevBox) {
    prevBox.style.display = 'block';
    prevBox.style.borderColor = '#ffd700';
    prevBox.style.color = '#fff3aa';
    prevBox.innerHTML = '⏳ 盤面を探索中… 連続王手による詰み手順を計算しております…';
  }

  const aiKing = findKing('AI', editorBoard);
  if (!aiKing) {
    if (prevBox) {
      prevBox.style.color = '#ff8888';
      prevBox.innerHTML = '⚠️ 敵将の王（玉）が盤上に配置されておりませぬ！';
    }
    triggerCutin('敵の玉将を配置されよ', true);
    return;
  }

  setTimeout(async () => {
    const solution = solveTsumeLocally(editorBoard, editorHands, editorSteps);
    if (!solution) {
      if (prevBox) {
        prevBox.style.color = '#ff8888';
        prevBox.style.borderColor = '#ff5252';
        prevBox.innerHTML = `⚠️ 【${editorSteps}手詰】の詰みが見つかりませんでした。<br>・王手が続いているか、玉の逃げ道が空いていないかご確認ください。<br>・または上の「棋譜手動貼り付け」より本の手順を直接指定してください。`;
      }
      triggerCutin('不詰み、または指定手数をオーバー仕候', true);
      return;
    }

    editorGeneratedSolution = solution;

    let kifuSummary = '';
    if (solution[0]) {
      kifuSummary = formatOfficialKifuMove(solution[0].move, 0);
      if (solution[0].response) {
        kifuSummary += ' ' + formatOfficialKifuMove(solution[0].response, 1);
        if (solution[0].next && solution[0].next[0]) {
          kifuSummary += ' ' + formatOfficialKifuMove(solution[0].next[0].move, 2);
        }
      }
    }

    if (prevBox) {
      prevBox.style.color = '#81c784';
      prevBox.style.borderColor = '#81c784';
      prevBox.innerHTML = `🎉 <b>詰み手順を発見！</b>（${editorSteps}手詰）<br>手順: <b>${kifuSummary}</b> まで`;
    }
    triggerCutin(`AI解析成功！ ${editorSteps}手詰の手順を確定！`, false);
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

  const srcInput = document.getElementById('editor-source-input');
  const numInput = document.getElementById('editor-num-input');

  let sourceName = (srcInput && srcInput.value.trim()) ? srcInput.value.trim() : '自作修練題';
  
  // 出典履歴の更新
  let hist = [];
  try { hist = JSON.parse(localStorage.getItem('shogi_tsumeshogi_source_history') || '[]'); } catch (e) { hist = []; }
  hist = Array.from(new Set([sourceName, ...hist])).slice(0, 10);
  try { localStorage.setItem('shogi_tsumeshogi_source_history', JSON.stringify(hist)); } catch (e) {}

  // 番号の決定
  let orderNum = 1;
  if (numInput && numInput.value.trim()) {
    orderNum = parseInt(numInput.value.trim(), 10) || 1;
  } else {
    const allProbs = getAllTsumeProblemsList();
    const sameSrc = allProbs.filter(p => (p.source || 'ゼロから始める将棋研究所') === sourceName);
    orderNum = sameSrc.length + 1;
  }

  const probId = `custom_${Date.now()}_${Math.floor(Math.random()*1000)}`;
  const title = `第${orderNum}問「${sourceName}」`;

  // 手筋に基づく解説の自動作成
  const firstMove = editorGeneratedSolution[0]?.move;
  const pieceName = KIF_PIECE_NAMES[firstMove?.code || 'FU'] || '駒';
  const hintText = `${pieceName}の利きを活かして敵玉を包囲せよ！`;
  const explText = `初手▲${firstMove ? formatOfficialKifuMove(firstMove, 0) : ''}により敵玉の退路を封鎖して討ち取ります。`;

  const newProblem = {
    id: probId,
    steps: editorSteps,
    category: editorSteps,
    source: sourceName,
    orderNum: orderNum,
    title: title,
    board: cloneBoardState(editorBoard),
    hands: JSON.parse(JSON.stringify(editorHands)),
    hint: hintText,
    explanation: explText,
    solution: editorGeneratedSolution,
    isCustom: true
  };

  saveTsumeCustomProblemToStorage(newProblem);
  triggerCutin(`【${title}】を道場に配備いたし候！`, true);

  currentTsumeSourceFilter = sourceName;
  currentTsumeCategory = editorSteps;
  isTsumeEditorActive = false;

  populateTsumeSourceSelect();
  backToTsumeList();
}

/* =========================================================
   ブラウザ終了時ライフサイクル保護
   ========================================================= */
window.addEventListener('beforeunload', () => {
  saveAutoSaveState();
});

/* =========================================================
   起動初期化シーケンス
   ========================================================= */
document.addEventListener('click', () => initAudio(), { once: true });
document.addEventListener('touchstart', () => initAudio(), { once: true });

loadProgress();
loadSavedBoardTheme();
setPlayerWarlord(currentMyWarlordId);
initVoicevoxConnectionCheck();
loadTsumeClearedProgress();
loadTsumeCustomProblems();

if (typeof renderAppVersionUI === 'function') {
  renderAppVersionUI();
}

window.addEventListener('DOMContentLoaded', () => {
  checkAutoSaveOnStartup();
});
setTimeout(() => {
  checkAutoSaveOnStartup();
}, 250);