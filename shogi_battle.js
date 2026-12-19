// [稼働Ver 作業版 Rev.6] AI着手音声同期ゲート・二段階軍議ステート（サクッと助言➔軍議展開）・軍師/待った/投了武功記録完全版
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   合戦対局・進行統括スクリプト (shogi_battle.js)
   【将棋コアルール ＆ 手番タイマー ＆ 天下統一 ＆ 御前試合 ＆ 陣中軍議・音声認識連携】
   ========================================================= */

/* =========================================================
   【状態管理一元化アーキテクチャ（Single Source of Truth）】
   ========================================================= */
let currentMyWarlordId = 'sanada';
let currentAiLevel = 1;
let clearedProvinces = [];
let board = [];
let hands = { PLAYER: {}, AI: {} };
let turn = null;
let isGameOver = true;
let selectedPos = null;
let currentValidMoves = [];
let lastMove = null;
let hintSourceCell = null;
let hintTargetCell = null;
let pendingMove = null;
let isAiThinking = false;
let isHintThinking = false;

let historyStates = [];
let reviewingIndex = -1;

let hintUsedCount = 0;
let awakenedHintCount = 0;
let battleStartTurn = 'PLAYER';
let tacticsCandidates = [];
let currentTacticIndex = 0;
let isCurrentHintAwakened = false;

/* 武功・軍師手・待った追跡フラグ */
let lastHintRecommendedMove = null;
let isJustUndone = false;

let isExhibitionActive = false;
let exhibitionTimer = null;
let exhibitionSpeed = 'normal';
const EXHIBITION_DELAYS = { normal: 1200, fast: 650 };
const EXHIBITION_TIME_LIMITS = { normal: 8500, fast: 2500 };

let exhibitionSenteTarget = 'sanada';
let exhibitionGoteTarget = 'lvl_10';
let exhibitionMobileCurrentTab = 'sente';
let exhibitionAchievedDepth = 1;
let exhibitionTargetDepth = 3;
let exhibitionTotalNodes = 0;

let isExhibitionPaused = false;
let pendingExhibitionMove = null;

let isPieceAnimating = false;
let isFurigomaRunning = false;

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

let settledWinnerOwner = null;
let currentKifuVoicePromise = Promise.resolve();
let aiHardTimeoutTimer = null;

/* 陣中軍議・対話状態管理 */
let strategistDialogueHistory = [];
let isStrategistSpeakingActive = false;
let currentStrategistSpeechText = '';

/* 思考エンジン Worker インスタンス */
let aiWorker = null;
let externalAiWorker = null;

/* =========================================================
   【状態アクセサ・ゲッター関数群】
   ========================================================= */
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
   【将棋コアルール ＆ 合法手生成 ＆ 王手・詰み判定エンジン】
   ========================================================= */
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

/* =========================================================
   【ABEMA公式シグモイド勝率・合戦HP削り合いゲージ計算】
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

/* =========================================================
   【千日手 ＆ 連続王手の反則判定エンジン】
   ========================================================= */
function checkSennichite(targetNextTurn = turn) {
  if (historyStates.length < 4 || (typeof isTsumeShogiActive !== 'undefined' && isTsumeShogiActive) || (typeof isTsumeEditorActive !== 'undefined' && isTsumeEditorActive) || (typeof isSenpoActive !== 'undefined' && isSenpoActive) || (typeof isKakoiActive !== 'undefined' && isKakoiActive) || (typeof isStoryActive !== 'undefined' && isStoryActive)) return false;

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
    if (typeof clearAutoSaveState === 'function') clearAutoSaveState();
    clearBoardSelection();
    clearTacticsHint();
    closeStrategistModal();
    if (typeof playCheckSound === 'function') playCheckSound();
    if (typeof stopAutoReplay === 'function') stopAutoReplay();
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
        if (typeof saveBattleRecord === 'function') saveBattleRecord('exhibition', `御前${exhModeTxt}：${gData.name}反則勝`);
      } else {
        triggerCutin('連続王手の反則！ 敗戦に候！', true);
        setOrderMessage('連続王手の千日手は反則！ 陣を立て直されよ。', false, 'alert');
        showWarlordResultPlaque('AI');
        if (typeof saveBattleRecord === 'function') saveBattleRecord('lose', '反則負け');
      }
    } else if (stepsInCycle >= 6 && aiAlwaysChecking && !playerAlwaysChecking) {
      currentSnap.pPct = 95; currentSnap.aiPct = 5; currentSnap.evalScore = 90;
      currentSnap.pLossPct = 15; currentSnap.aiLossPct = 95;
      if (isExhibitionActive) {
        triggerCutin(`後手・${gData.name}の連続王手反則！ 先手の勝利！`, true);
        setOrderMessage({ line1: `【御前試合 決着】後手の連続王手千日手違反に候！`, line2: `先手・<b>${sData.name}</b>の反則勝ちとなりました！` }, false, 'settle');
        showWarlordResultPlaque('PLAYER');
        if (typeof saveBattleRecord === 'function') saveBattleRecord('exhibition', `御前${exhModeTxt}：${sData.name}反則勝`);
      } else {
        triggerCutin('敵将の反則！ 我が軍の勝利！', true);
        setOrderMessage('相手が連続王手の千日手を犯し候！ 勝利なり！', false, 'settle');
        saveProgress(currentAiLevel);
        if (typeof launchFireworksCelebration === 'function') launchFireworksCelebration();
        showWarlordResultPlaque('PLAYER');
        if (typeof saveBattleRecord === 'function') saveBattleRecord('win', '反則勝ち');
      }
    } else {
      currentSnap.pPct = 50; currentSnap.aiPct = 50; currentSnap.evalScore = 0;
      triggerCutin('千日手！ 痛み分けの引き分け！');
      setOrderMessage('同一局面四回にて引き分け（痛み分け）に候。', false, 'alert');
      clearWarlordResultPlaques();
      settledWinnerOwner = 'DRAW';
      if (typeof saveBattleRecord === 'function') saveBattleRecord(isExhibitionActive ? 'exhibition' : 'draw', isExhibitionActive ? `御前${exhModeTxt}(千日手)` : '千日手');
    }
    if (typeof renderBoard === 'function') renderBoard();
    if (typeof updateReviewModeUI === 'function') updateReviewModeUI();
    return true;
  }
  return false;
}

/* =========================================================
   【思考タイマー ＆ 手番フォーカス ＆ 考慮時間管理】
   ========================================================= */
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
  if (isGameOver || (typeof isReviewingPast === 'function' && isReviewingPast()) || (typeof isTsumeShogiActive !== 'undefined' && isTsumeShogiActive) || (typeof isTsumeEditorActive !== 'undefined' && isTsumeEditorActive) || (typeof isSenpoActive !== 'undefined' && isSenpoActive) || (typeof isKakoiActive !== 'undefined' && isKakoiActive) || (typeof isStoryActive !== 'undefined' && isStoryActive)) return;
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
  if (!isGameOver && (typeof isReviewingPast === 'function' && !isReviewingPast()) && (typeof isTsumeShogiActive === 'undefined' || !isTsumeShogiActive) && (typeof isTsumeEditorActive === 'undefined' || !isTsumeEditorActive) && (typeof isSenpoActive === 'undefined' || !isSenpoActive) && (typeof isKakoiActive === 'undefined' || !isKakoiActive) && (typeof isStoryActive === 'undefined' || !isStoryActive) && turn) {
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
   【最下部コマンドバー・UIステータス制御（二段階軍議対応）】
   ========================================================= */
function updateButtonStates() {
  const isPlayingBattle = !isGameOver && (typeof isReviewingPast === 'function' ? !isReviewingPast() : true) && !isExhibitionActive && (typeof isTsumeShogiActive === 'undefined' || !isTsumeShogiActive) && (typeof isTsumeEditorActive === 'undefined' || !isTsumeEditorActive) && (typeof isSenpoActive === 'undefined' || !isSenpoActive) && (typeof isKakoiActive === 'undefined' || !isKakoiActive) && (typeof isStoryActive === 'undefined' || !isStoryActive);
  const isStandby = isGameOver && (typeof isReviewingPast === 'function' ? !isReviewingPast() : true) && !isExhibitionActive && (typeof isTsumeShogiActive === 'undefined' || !isTsumeShogiActive) && (typeof isTsumeEditorActive === 'undefined' || !isTsumeEditorActive) && (typeof isSenpoActive === 'undefined' || !isSenpoActive) && (typeof isKakoiActive === 'undefined' || !isKakoiActive) && (typeof isStoryActive === 'undefined' || !isStoryActive);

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
  const surrenderBtn = document.getElementById('btn-cmd-surrender');
  const undoBtn = document.getElementById('btn-cmd-undo');

  const hasActiveTactics = (tacticsCandidates && tacticsCandidates.length > 0);

  if (hintBtn) {
    if (isHintThinking) {
      hintBtn.disabled = true;
      hintBtn.textContent = '⏳ 策を思案中…';
      hintBtn.classList.remove('awakened');
      hintBtn.onclick = showMasterHint;
    } else if (hasActiveTactics) {
      // 第2段階：軍議展開用ボタンへの動的切り替え
      hintBtn.disabled = false;
      hintBtn.textContent = '🪭 陣中軍議へ';
      hintBtn.classList.add('awakened');
      hintBtn.onclick = () => openStrategistModalWithTactic(currentTacticIndex);
    } else {
      hintBtn.disabled = !(isPlayingBattle && turn === 'PLAYER' && !isAiThinking);
      hintBtn.textContent = '💡 軍師進言';
      hintBtn.classList.remove('awakened');
      hintBtn.onclick = showMasterHint;
    }
  }

  if (surrenderBtn) {
    if (hasActiveTactics) {
      // 助言解除用ボタンへの切り替え
      surrenderBtn.textContent = '✕ 助言解除';
      surrenderBtn.disabled = false;
      surrenderBtn.onclick = () => {
        playUiClickSound();
        clearTacticsHint();
      };
    } else {
      surrenderBtn.textContent = '🏳 投了';
      surrenderBtn.disabled = (!isPlayingBattle || isHintThinking);
      surrenderBtn.onclick = surrenderGame;
    }
  }

  if (undoBtn) {
    undoBtn.disabled = !(isPlayingBattle && turn === 'PLAYER' && getMoveCount() > 0 && !isAiThinking && !isHintThinking);
  }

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
    if (typeof updateStrategistUI === 'function') updateStrategistUI();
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
  if (typeof updateStrategistUI === 'function') updateStrategistUI();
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

function updateTroopsAndSituation() {
  const currentSnap = ((typeof reviewingIndex !== 'undefined' && reviewingIndex >= 0) && historyStates[reviewingIndex]) 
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

  if (sitBadge && sitText && (typeof isReviewingPast === 'function' && !isReviewingPast())) {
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

function updateWarlordQuotes() {
  const pQuoteEl = document.getElementById('player-quote-disp');
  const aiQuoteEl = document.getElementById('ai-quote-disp');
  if (!pQuoteEl || !aiQuoteEl) return;

  const currentSnap = ((typeof reviewingIndex !== 'undefined' && reviewingIndex >= 0) && historyStates[reviewingIndex]) 
    ? historyStates[reviewingIndex] 
    : (historyStates[historyStates.length - 1] || null);

  const curBoard = currentSnap ? currentSnap.board : board;
  const pPct = currentSnap ? currentSnap.pPct : 50;
  const aiPct = currentSnap ? currentSnap.aiPct : 50;

  const playerInCheck = isCheckState('PLAYER', curBoard);
  const aiInCheck = isCheckState('AI', curBoard);
  const totalMoves = ((typeof reviewingIndex !== 'undefined' && reviewingIndex >= 0)) ? reviewingIndex : getMoveCount();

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
  lastHintRecommendedMove = null;

  const altBtn = document.getElementById('btn-alt-tactic');
  if (altBtn) altBtn.style.display = 'none';

  updateButtonStates();

  if (!isHintThinking) {
    const hintBtn = document.getElementById('btn-master-hint');
    if (hintBtn) {
      hintBtn.textContent = '💡 軍師進言';
      hintBtn.classList.remove('awakened');
    }
  }

  if (typeof renderBoard === 'function') renderBoard();
}

/* =========================================================
   【振り駒の儀 ＆ 合戦開始】
   ========================================================= */
function openFurigomaModal() {
  if (!isGameOver && (typeof isReviewingPast === 'function' && !isReviewingPast())) return;
  if (isFurigomaRunning) return;
  isFurigomaRunning = true;
  updateButtonStates();

  if (typeof initAudio === 'function') initAudio();
  playUiClickSound();
  clearBoardSelection();
  clearTacticsHint();
  closeStrategistModal();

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

  if (typeof playPieceSound === 'function') playPieceSound();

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
  if (typeof initBoardState === 'function') initBoardState();
  isGameOver = false;
  turn = firstTurn;
  isJustUndone = false;
  lastHintRecommendedMove = null;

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
   【プレイヤー着手 ＆ 駒操作イベント処理】
   ========================================================= */
function onCellClick(r, c) {
  if (isGameOver || (typeof isReviewingPast === 'function' && isReviewingPast()) || isAiThinking || isExhibitionActive || isPieceAnimating || isHintThinking || pendingMove || (typeof isTsumeShogiActive !== 'undefined' && isTsumeShogiActive) || (typeof isTsumeEditorActive !== 'undefined' && isTsumeEditorActive) || (typeof isSenpoActive !== 'undefined' && isSenpoActive) || (typeof isKakoiActive !== 'undefined' && isKakoiActive) || (typeof isStoryActive !== 'undefined' && isStoryActive)) return;
  if (turn !== 'PLAYER') return;

  closeStrategistModal();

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
    if (typeof renderBoard === 'function') renderBoard();
  } else {
    clearBoardSelection();
    if (typeof renderBoard === 'function') renderBoard();
  }
}

function onHandPieceClick(owner, code) {
  if (isGameOver || (typeof isReviewingPast === 'function' && isReviewingPast()) || isAiThinking || isExhibitionActive || isPieceAnimating || isHintThinking || pendingMove || (typeof isTsumeShogiActive !== 'undefined' && isTsumeShogiActive) || (typeof isTsumeEditorActive !== 'undefined' && isTsumeEditorActive) || (typeof isSenpoActive !== 'undefined' && isSenpoActive) || (typeof isKakoiActive !== 'undefined' && isKakoiActive) || (typeof isStoryActive !== 'undefined' && isStoryActive)) return;
  if (turn !== owner || owner !== 'PLAYER') return;

  closeStrategistModal();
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
  if (typeof renderBoard === 'function') renderBoard();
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
      const promModal = document.getElementById('promote-modal');
      if (promModal) promModal.style.display = 'flex';
    } else {
      applyMove({ type: 'move', code: piece.code, from, to: targetCoord, owner: 'PLAYER', promote: false }, { depth: 1, targetDepth: 1 });
    }
  } else if (currentSelection.type === 'hand') {
    applyMove({ type: 'drop', code: currentSelection.code, to: targetCoord, owner: 'PLAYER' }, { depth: 1, targetDepth: 1 });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const btnPromoteYes = document.getElementById('btn-promote-yes');
  if (btnPromoteYes) {
    btnPromoteYes.onclick = () => {
      playUiClickSound();
      document.getElementById('promote-modal').style.display = 'none';
      if (pendingMove) {
        const move = { ...pendingMove, promote: true };
        pendingMove = null;
        clearBoardSelection();
        applyMove(move, { depth: 1, targetDepth: 1 });
      }
    };
  }

  const btnPromoteNo = document.getElementById('btn-promote-no');
  if (btnPromoteNo) {
    btnPromoteNo.onclick = () => {
      playUiClickSound();
      document.getElementById('promote-modal').style.display = 'none';
      if (pendingMove) {
        const move = { ...pendingMove, promote: false };
        pendingMove = null;
        clearBoardSelection();
        applyMove(move, { depth: 1, targetDepth: 1 });
      }
    };
  }
});

/* =========================================================
   【指し手確定・適用（applyMove） ＆ 武功フラグ判定・勝敗決着】
   ========================================================= */
function isMovesIdentical(m1, m2) {
  if (!m1 || !m2) return false;
  if (m1.type !== m2.type || m1.code !== m2.code) return false;
  if (m1.to.r !== m2.to.r || m1.to.c !== m2.to.c) return false;
  if (m1.type === 'move') {
    if (m1.from.r !== m2.from.r || m1.from.c !== m2.from.c) return false;
    if (!!m1.promote !== !!m2.promote) return false;
  }
  return true;
}

function applyMove(moveObj, moveMetrics = {}) {
  clearBoardSelection();
  clearAiHardTimeout();
  closeStrategistModal();

  // 武功フラグ判定（軍師進言手の一致 ＆ 待った直後の指し直し）
  if (moveObj.owner === 'PLAYER') {
    if (lastHintRecommendedMove && isMovesIdentical(moveObj, lastHintRecommendedMove)) {
      moveObj.isStrategistMove = true;
    }
    if (isJustUndone) {
      moveObj.isUndoRecoveredMove = true;
      isJustUndone = false;
    }
  }

  // 指し手確定に伴い、助言・推奨手状態をクリーンアップ
  clearTacticsHint();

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
  const formattedKifu = (typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(moveObj, getMoveCount()) : '';
  if (lastMoveEl) {
    lastMoveEl.innerHTML = `${formattedKifu}`;
    lastMoveEl.style.display = 'inline-flex';
  }

  if (typeof playPieceSound === 'function') playPieceSound();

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
    if (typeof playCheckSound === 'function') playCheckSound();
    triggerCutin('王手！', false);
  }

  if (typeof renderBoard === 'function') renderBoard();
  updateTroopsAndSituation();
  updateWarlordQuotes();

  if (typeof saveAutoSaveState === 'function') saveAutoSaveState();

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
  if (typeof clearAutoSaveState === 'function') clearAutoSaveState();
  clearBoardSelection();
  clearTacticsHint();
  closeStrategistModal();
  stopTurnTimer();
  clearAiHardTimeout();
  if (typeof stopAutoReplay === 'function') stopAutoReplay();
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

    if (typeof saveBattleRecord === 'function') saveBattleRecord('exhibition', `御前${modeTxt}：${winnerData.name}勝`);
  } else {
    if (isPlayerWin) {
      if (typeof playVictorySound === 'function') playVictorySound();
      if (typeof launchFireworksCelebration === 'function') launchFireworksCelebration();
      triggerCutin('大勝利！ 敵本陣を完全平定！', true);
      saveProgress(currentAiLevel);
      if (typeof saveBattleRecord === 'function') saveBattleRecord('win', '大勝利');
      setOrderMessage({
        line1: `【大勝利】${WARLORDS_DATA[currentAiLevel].name}を討ち取り候！`,
        line2: '天下平定の栄光が刻まれました！ 「天下絵巻」より次の国へ進軍されよ。'
      }, false, 'settle');
    } else {
      if (typeof playCheckSound === 'function') playCheckSound();
      triggerCutin('本陣陥落… 敗戦に候！', true);
      if (typeof saveBattleRecord === 'function') saveBattleRecord('lose', '本陣陥落');
      setOrderMessage({
        line1: `【本陣陥落】${WARLORDS_DATA[currentAiLevel].name}の軍略に屈し申した…`,
        line2: '陣形を立て直し、「対局開始」にて雪辱戦を挑まれよ！'
      }, false, 'alert');
    }
  }

  if (typeof renderBoard === 'function') renderBoard();
  updateTroopsAndSituation();
  if (typeof updateReviewModeUI === 'function') updateReviewModeUI();
}

function undoMove() {
  if (isGameOver || (typeof isReviewingPast === 'function' && isReviewingPast()) || isAiThinking || isHintThinking || turn !== 'PLAYER' || getMoveCount() === 0 || (typeof isTsumeShogiActive !== 'undefined' && isTsumeShogiActive) || (typeof isTsumeEditorActive !== 'undefined' && isTsumeEditorActive) || (typeof isSenpoActive !== 'undefined' && isSenpoActive) || (typeof isKakoiActive !== 'undefined' && isKakoiActive) || (typeof isStoryActive !== 'undefined' && isStoryActive)) return;
  playUiClickSound();

  stopTurnTimer();
  clearAiHardTimeout();
  clearBoardSelection();
  clearTacticsHint();
  closeStrategistModal();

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

  // 待った直後フラグをセット（次回指し直し時に武功バッジ記録）
  isJustUndone = true;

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
      if (pLast) { pLast.innerHTML = (typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(lastSnap.move, getMoveCount() - 1) : ''; pLast.style.display = 'inline-flex'; }
      if (aiLast) aiLast.style.display = 'none';
    } else {
      if (aiLast) { aiLast.innerHTML = (typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(lastSnap.move, getMoveCount() - 1) : ''; aiLast.style.display = 'inline-flex'; }
      if (pLast) pLast.style.display = 'none';
    }
  } else {
    if (pLast) pLast.style.display = 'none';
    if (aiLast) aiLast.style.display = 'none';
  }

  reviewingIndex = historyStates.length - 1;
  triggerCutin('待った！ 局面を巻き戻し候');

  if (typeof renderBoard === 'function') renderBoard();
  updateTroopsAndSituation();
  updateWarlordQuotes();
  updateButtonStates();

  if (typeof saveAutoSaveState === 'function') saveAutoSaveState();

  const pName = PLAYER_WARLORDS[currentMyWarlordId].name;
  startTurnTimer('PLAYER', pName);
}

function surrenderGame() {
  if (isGameOver || (typeof isReviewingPast === 'function' && isReviewingPast()) || isAiThinking || isHintThinking || (typeof isTsumeShogiActive !== 'undefined' && isTsumeShogiActive) || (typeof isTsumeEditorActive !== 'undefined' && isTsumeEditorActive) || (typeof isSenpoActive !== 'undefined' && isSenpoActive) || (typeof isKakoiActive !== 'undefined' && isKakoiActive) || (typeof isStoryActive !== 'undefined' && isStoryActive)) return;
  playUiClickSound();

  isGameOver = true;
  if (typeof clearAutoSaveState === 'function') clearAutoSaveState();
  clearBoardSelection();
  clearTacticsHint();
  closeStrategistModal();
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
  if (typeof saveBattleRecord === 'function') saveBattleRecord('lose', '投了');

  triggerCutin('無念の投了… 陣を退き申す！', true);
  setOrderMessage({
    line1: '【投了】形勢覆し難く、潔く陣を引かれました。',
    line2: '「対局開始」を押して新たな合戦へ出陣されよ！'
  }, false, 'settle');

  if (typeof renderBoard === 'function') renderBoard();
  updateTroopsAndSituation();
  if (typeof updateReviewModeUI === 'function') updateReviewModeUI();
}

/* =========================================================
   【天下統一・国盗り絵巻 ＆ 主役武将選定】
   ========================================================= */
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

function openConquestMapModal() {
  playUiClickSound();
  if (typeof stopAutoReplay === 'function') stopAutoReplay();
  clearBoardSelection();
  closeStrategistModal();
  updateConquestMapUI();
  updateButtonStates();
  document.getElementById('conquest-modal').style.display = 'flex';
}

function closeConquestMapModal() {
  playUiClickSound();
  document.getElementById('conquest-modal').style.display = 'none';
}

function confirmConquestTarget() {
  if (!isGameOver && (typeof isReviewingPast === 'function' && !isReviewingPast())) return;
  playUiClickSound();
  selectConquestProvince(currentAiLevel);
  closeConquestMapModal();
}

function selectConquestProvince(lvl) {
  if (!isGameOver && (typeof isReviewingPast === 'function' && !isReviewingPast())) return;
  const safeLvl = Math.min(10, lvl);
  const clearedCount = clearedProvinces.length;
  const maxAvailableLevel = clearedCount > 0 ? Math.min(10, Math.max(...clearedProvinces) + 1) : 1;
  
  if (!clearedProvinces.includes(safeLvl) && safeLvl > maxAvailableLevel) return;

  currentAiLevel = safeLvl;
  const w = WARLORDS_DATA[safeLvl];
  const p = PLAYER_WARLORDS[currentMyWarlordId];

  if (typeof initBoardState === 'function') initBoardState();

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
  if (typeof updateWarlordBGM === 'function') updateWarlordBGM(safeLvl);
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
  if (typeof stopAutoReplay === 'function') stopAutoReplay();
  clearBoardSelection();
  closeStrategistModal();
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
  if (!isGameOver && (typeof isReviewingPast === 'function' && !isReviewingPast())) return;
  playUiClickSound();
  setPlayerWarlord(currentMyWarlordId);
  closePlayerWarlordModal();
}

function setPlayerWarlord(k) {
  if (!isGameOver && (typeof isReviewingPast === 'function' && !isReviewingPast())) return;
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
  if (typeof updateStrategistUI === 'function') updateStrategistUI();
  updateButtonStates();
  selectConquestProvince(currentAiLevel);
}

function updateRivalryButton() {
  const btn = document.getElementById('btn-rivalry-story');
  if (!btn) return;
  const rivalKey = `${currentMyWarlordId}_${currentAiLevel}`;
  const isPastReplay = (typeof isPastReplayActive !== 'undefined') ? isPastReplayActive : false;
  btn.style.display = (RIVALRIES[rivalKey] && !isPastReplay && !isExhibitionActive && (typeof isTsumeShogiActive === 'undefined' || !isTsumeShogiActive) && (typeof isTsumeEditorActive === 'undefined' || !isTsumeEditorActive) && (typeof isSenpoActive === 'undefined' || !isSenpoActive) && (typeof isKakoiActive === 'undefined' || !isKakoiActive) && (typeof isStoryActive === 'undefined' || !isStoryActive)) ? 'inline-block' : 'none';
}

/* =========================================================
   【思考エンジン Worker ＆ AI着手進行（音声同期ゲート）】
   ========================================================= */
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

function scheduleAiMove() {
  if (isGameOver || turn !== 'AI' || (typeof isTsumeShogiActive !== 'undefined' && isTsumeShogiActive) || (typeof isTsumeEditorActive !== 'undefined' && isTsumeEditorActive) || (typeof isSenpoActive !== 'undefined' && isSenpoActive) || (typeof isKakoiActive !== 'undefined' && isKakoiActive) || (typeof isStoryActive !== 'undefined' && isStoryActive)) return;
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
    if (isGameOver || (typeof isTsumeShogiActive !== 'undefined' && isTsumeShogiActive) || (typeof isTsumeEditorActive !== 'undefined' && isTsumeEditorActive) || (typeof isSenpoActive !== 'undefined' && isSenpoActive) || (typeof isKakoiActive !== 'undefined' && isKakoiActive) || (typeof isStoryActive !== 'undefined' && isStoryActive)) { isAiThinking = false; return; }

    const now = Date.now();
    const elapsed = now - turnStartTime;
    const minWait = 1100;
    const remainWait = Math.max(0, minWait - elapsed);

    // 棋譜読み上げ完了まで着手を待機（最大3.5秒で安全弁脱出）
    const safeKifuVoicePromise = Promise.race([
      currentKifuVoicePromise,
      new Promise(res => setTimeout(res, 3500))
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

function handleExternalWorkerMessage(e) {
  const data = e.data;
  clearAiHardTimeout();
  if (!isExhibitionActive || isGameOver) return;

  // 棋譜読み上げ完了まで着手を待機（最大3.5秒で安全弁脱出）
  const safeKifuVoicePromise = Promise.race([
    currentKifuVoicePromise,
    new Promise(res => setTimeout(res, 3500))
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

/* =========================================================
   【軍師進言（二段階UI：サクッと助言 ➔ じっくり軍議）】
   ========================================================= */
function showMasterHint() {
  if (isGameOver || (typeof isReviewingPast === 'function' && isReviewingPast()) || isAiThinking || isHintThinking || turn !== 'PLAYER' || (typeof isTsumeShogiActive !== 'undefined' && isTsumeShogiActive) || (typeof isTsumeEditorActive !== 'undefined' && isTsumeEditorActive) || (typeof isSenpoActive !== 'undefined' && isSenpoActive) || (typeof isKakoiActive !== 'undefined' && isKakoiActive) || (typeof isStoryActive !== 'undefined' && isStoryActive)) return;
  if (typeof initAudio === 'function') initAudio();
  playUiClickSound();
  clearBoardSelection();
  
  isHintThinking = true;
  hintUsedCount++;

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

/**
 * 軍師進言の計算完了ハンドラ（第1段階：サクッと助言）
 * ※軍議ゾーンは開かず、盤面光彩＋コマンドバー動的切り替えのみを行う
 */
function handleMasterHintDone(data) {
  isHintThinking = false;

  if (!data.allScoredMoves || data.allScoredMoves.length === 0) {
    updateButtonStates();
    setOrderMessage('進言できる妙手が見当たらぬご様子… 玉将の逃げ道を確保されよ！', false, 'alert');
    return;
  }

  tacticsCandidates = data.allScoredMoves.slice(0, 3);
  currentTacticIndex = 0;

  // 第1候補手を武功判定用として保持
  lastHintRecommendedMove = tacticsCandidates[0]?.move || null;

  // 第1段階（盤面点滅＋1行助言）を表示
  displayTacticsHint(0);

  // コマンドバーを「🪭 陣中軍議へ」「✕ 助言解除」へ切り替え
  updateButtonStates();
}

function displayTacticsHint(idx) {
  const candidate = tacticsCandidates[idx];
  if (!candidate) return;
  const m = candidate.move;

  hintSourceCell = (m.type === 'move') ? m.from : null;
  hintTargetCell = m.to;

  const tacticTitles = ['【王道の進軍】', '【強襲の急所】', '【堅陣の受け】'];
  const p = PLAYER_WARLORDS[currentMyWarlordId];
  const officialTxt = (typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(m, getMoveCount()) : '';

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

  if (typeof renderBoard === 'function') renderBoard();
}

function cycleNextTacticsHint() {
  playUiClickSound();
  if (tacticsCandidates.length <= 1) return;
  currentTacticIndex = (currentTacticIndex + 1) % tacticsCandidates.length;
  lastHintRecommendedMove = tacticsCandidates[currentTacticIndex]?.move || null;
  displayTacticsHint(currentTacticIndex);

  const modal = document.getElementById('strategist-modal');
  if (modal && modal.style.display === 'flex') {
    openStrategistModalWithTactic(currentTacticIndex);
  }
}

/**
 * 盤面完全可視化・陣中軍議シートの展開 ＆ Gemini深掘り解説生成（第2段階）
 * （※自動朗読は行わず、ユーザーが「🔊 朗読」を押した時のみ再生する仕様）
 */
async function openStrategistModalWithTactic(idx) {
  const candidate = tacticsCandidates[idx];
  if (!candidate) return;
  const m = candidate.move;
  const p = PLAYER_WARLORDS[currentMyWarlordId];
  const w = WARLORDS_DATA[currentAiLevel];

  const tacticTitles = ['【王道の進軍】', '【強襲の急所】', '【堅陣の受け】'];
  const tacticTitle = tacticTitles[idx] || '【進言の一手】';
  const officialTxt = (typeof formatOfficialKifuMove === 'function') ? formatOfficialKifuMove(m, getMoveCount()) : '';

  const modal = document.getElementById('strategist-modal');
  const avatarBox = document.getElementById('strategist-sheet-avatar');
  const titleEl = document.getElementById('strategist-sheet-title');
  const subEl = document.getElementById('strategist-sheet-sub');
  const tacticBadge = document.getElementById('strategist-tactic-badge');
  const moveHighlight = document.getElementById('strategist-move-highlight');
  const reasonText = document.getElementById('strategist-reason-text');
  const dialogueTimeline = document.getElementById('strategist-dialogue-timeline');
  const bubbleSpeaker = document.getElementById('bubble-speaker-name');
  const speechBtn = document.getElementById('btn-strategist-speech');

  if (!modal) return;

  // 以前の音声再生を即座に安全停止
  if (typeof VOICEVOX_ENGINE !== 'undefined') {
    VOICEVOX_ENGINE.stopAllAudio();
  }
  isStrategistSpeakingActive = false;
  if (speechBtn) speechBtn.innerHTML = '🔊 朗読';

  if (avatarBox) avatarBox.innerHTML = getStrategistFaceHtml(p.strategistImgId);
  if (titleEl) titleEl.textContent = `🏯 陣中軍議（軍師：${p.strategistShort}）`;
  if (subEl) subEl.textContent = `${p.name}公の懐刀・深慮なる采配`;
  if (tacticBadge) tacticBadge.textContent = tacticTitle;
  if (moveHighlight) moveHighlight.textContent = `👉 ${officialTxt}`;
  if (bubbleSpeaker) bubbleSpeaker.textContent = p.strategistShort;

  if (reasonText) reasonText.innerHTML = `「大名様、盤上を精査し、妙手の狙いを策定中でござる…」`;

  // 軍議タイムラインの初期化
  strategistDialogueHistory = [];
  if (dialogueTimeline) {
    dialogueTimeline.innerHTML = `
      <div class="strategist-msg-bubble bubble-strategist">
        <span class="bubble-speaker-tag">${p.strategistShort}</span>
        <div class="bubble-txt">
          「我が大名様、此度は【${officialTxt}】が急所にござる。音声（マイク）にて下問くだされば、その先の狙いや変化も余さずお答え申す！」
        </div>
      </div>
    `;
  }

  // 軍議中フラグ付与＆垂直吸着レイアウトの同期
  document.body.classList.add('strategist-active');
  modal.style.display = 'flex';
  if (typeof syncBoardPieceScale === 'function') syncBoardPieceScale();

  // Gemini深掘り解説のリクエスト
  const currentSnap = historyStates[historyStates.length - 1];
  const pPct = currentSnap ? currentSnap.pPct : 50;
  const aiPct = currentSnap ? currentSnap.aiPct : 50;
  const sitDesc = (pPct - aiPct >= 12) ? '自軍優勢' : ((pPct - aiPct <= -12) ? '敵軍優勢' : '互角の白兵戦');
  const troopsDiff = `${getPlayerMaxTroops()} 対 ${getAiMaxTroops()}`;

  let moveDesc = '盤上への前進';
  if (m.promote) moveDesc = '敵陣突破・成駒覚醒';
  else if (m.isCap) moveDesc = '敵駒の捕獲・戦力削ぎ落とし';
  else if (m.type === 'drop') moveDesc = '手駒の急所打ち込み';

  const contextData = {
    strategistName: p.strategistShort,
    enemyName: w.name,
    level: currentAiLevel,
    situationDesc: sitDesc,
    troopsDiff: troopsDiff,
    moveTxt: officialTxt,
    tacticTitle: tacticTitle,
    moveDetails: moveDesc,
    pvDesc: `候補手深さ${candidate.depth || 1} 評価値${candidate.score || 0}`
  };

  const adviceRes = await VOICEVOX_ENGINE.askStrategistTacticsAdvice(contextData);
  const adviceText = adviceRes.text || `「【${officialTxt}】を指し、前線を制圧されよ！」`;

  currentStrategistSpeechText = adviceText;
  if (reasonText) reasonText.textContent = adviceText;

  // ※自動朗読は行わず、待機状態とする（ボタンは「🔊 朗読」のまま）
  if (speechBtn) speechBtn.innerHTML = '🔊 朗読';
}

function closeStrategistModal() {
  const modal = document.getElementById('strategist-modal');
  if (modal) modal.style.display = 'none';

  document.body.classList.remove('strategist-active');
  if (typeof syncBoardPieceScale === 'function') syncBoardPieceScale();

  if (typeof VOICEVOX_ENGINE !== 'undefined') {
    VOICEVOX_ENGINE.stopSpeechRecognition();
    VOICEVOX_ENGINE.stopAllAudio();
  }
  isStrategistSpeakingActive = false;
  const micBtn = document.getElementById('btn-strategist-mic');
  if (micBtn) micBtn.classList.remove('is-recording');

  const speechBtn = document.getElementById('btn-strategist-speech');
  if (speechBtn) speechBtn.innerHTML = '🔊 朗読';
}

/**
 * 朗読トグル（［🔊 朗読］⇔［⏹ 停止］）
 */
function toggleStrategistSpeech() {
  const speechBtn = document.getElementById('btn-strategist-speech');
  if (isStrategistSpeakingActive) {
    if (typeof VOICEVOX_ENGINE !== 'undefined') VOICEVOX_ENGINE.stopAllAudio();
    isStrategistSpeakingActive = false;
    if (speechBtn) speechBtn.innerHTML = '🔊 朗読';
  } else {
    if (!currentStrategistSpeechText) return;
    if (speechBtn) speechBtn.innerHTML = '⏹ 停止';
    isStrategistSpeakingActive = true;
    VOICEVOX_ENGINE.speakStrategistSpeech(currentStrategistSpeechText, () => {
      isStrategistSpeakingActive = false;
      if (speechBtn) speechBtn.innerHTML = '🔊 朗読';
    });
  }
}

/**
 * 音声認識（マイク入力）トグル
 * （※マイク起動時はクリック音SEを鳴らさず音響衝突を完全に防止）
 */
function toggleStrategistVoiceRecognition() {
  const micBtn = document.getElementById('btn-strategist-mic');
  const micLabel = document.getElementById('strategist-mic-label');
  const queryInput = document.getElementById('strategist-query-input');
  const speechBtn = document.getElementById('btn-strategist-speech');

  // 再生中の音声があれば即座に停止
  if (typeof VOICEVOX_ENGINE !== 'undefined') {
    VOICEVOX_ENGINE.stopAllAudio();
  }
  isStrategistSpeakingActive = false;
  if (speechBtn) speechBtn.innerHTML = '🔊 朗読';

  if (VOICEVOX_ENGINE.isSpeechRecognitionActive()) {
    VOICEVOX_ENGINE.stopSpeechRecognition();
    if (micBtn) micBtn.classList.remove('is-recording');
    if (micLabel) micLabel.textContent = '声で問う';
    return;
  }

  if (micBtn) micBtn.classList.add('is-recording');
  if (micLabel) micLabel.textContent = '拝聴中…';

  VOICEVOX_ENGINE.startSpeechRecognition(
    // 逐次＆確定結果コールバック
    (transcript, isFinal) => {
      if (queryInput) {
        queryInput.value = transcript;
        if (isFinal) {
          queryInput.focus();
        }
      }
    },
    // エラーコールバック
    (err) => {
      if (micBtn) micBtn.classList.remove('is-recording');
      if (micLabel) micLabel.textContent = '声で問う';
      if (err === 'NOT_SUPPORTED') {
        triggerCutin('お使いの環境は音声入力未対応にござる。手動入力を活用されよ。', true);
      } else {
        triggerCutin('陣中の声が聞き取れず候。もう一度お話しくだされ。', false);
      }
    },
    // 終了コールバック
    () => {
      if (micBtn) micBtn.classList.remove('is-recording');
      if (micLabel) micLabel.textContent = '声で問う';
      if (queryInput && queryInput.value.trim()) {
        queryInput.focus();
      }
    }
  );
}

function handleStrategistInputKey(event) {
  if (event.key === 'Enter') {
    submitStrategistUserQuery();
  }
}

/**
 * ユーザーからの下問（質問）送信と軍師の返答
 * （※自動朗読は行わず、ユーザーが「🔊 朗読」を押した時のみ再生する仕様）
 */
async function submitStrategistUserQuery() {
  const queryInput = document.getElementById('strategist-query-input');
  if (!queryInput) return;
  const userText = queryInput.value.trim();
  if (!userText) return;

  queryInput.value = '';
  playUiClickSound();

  const dialogueTimeline = document.getElementById('dialogueTimeline' in window ? 'dialogueTimeline' : 'strategist-dialogue-timeline');
  const p = PLAYER_WARLORDS[currentMyWarlordId];
  const w = WARLORDS_DATA[currentAiLevel];
  const speechBtn = document.getElementById('btn-strategist-speech');

  // 以前の音声再生を即座に安全停止
  if (typeof VOICEVOX_ENGINE !== 'undefined') {
    VOICEVOX_ENGINE.stopAllAudio();
  }
  isStrategistSpeakingActive = false;
  if (speechBtn) speechBtn.innerHTML = '🔊 朗読';

  // 1. ユーザーの質問吹き出し追加
  if (dialogueTimeline) {
    const userBubble = document.createElement('div');
    userBubble.className = 'strategist-msg-bubble bubble-user';
    userBubble.innerHTML = `
      <span class="bubble-speaker-tag">あなた</span>
      <div class="bubble-txt">${userText}</div>
    `;
    dialogueTimeline.appendChild(userBubble);
    dialogueTimeline.scrollTop = dialogueTimeline.scrollHeight;
  }

  // 2. 軍師の思案中吹き出し追加
  let strategistBubble = null;
  if (dialogueTimeline) {
    strategistBubble = document.createElement('div');
    strategistBubble.className = 'strategist-msg-bubble bubble-strategist';
    strategistBubble.innerHTML = `
      <span class="bubble-speaker-tag">${p.strategistShort}</span>
      <div class="bubble-txt">「ふむ… 熟慮中なれば暫しお待ちを…」</div>
    `;
    dialogueTimeline.appendChild(strategistBubble);
    dialogueTimeline.scrollTop = dialogueTimeline.scrollHeight;
  }

  strategistDialogueHistory.push({ role: 'user', text: userText });

  const candidate = tacticsCandidates[currentTacticIndex] || {};
  const officialTxt = (typeof formatOfficialKifuMove === 'function' && candidate.move) 
    ? formatOfficialKifuMove(candidate.move, getMoveCount()) 
    : '此度の一手';

  const contextData = {
    strategistName: p.strategistShort,
    enemyName: w.name,
    moveTxt: officialTxt,
    situationDesc: '主君と軍師の陣中軍議'
  };

  const replyRes = await VOICEVOX_ENGINE.askStrategistFollowUpQuestion(contextData, userText, strategistDialogueHistory);
  const replyText = replyRes.text || `「案ずることはござらぬ、我が軍の構えに隙はありませぬぞ！」`;

  strategistDialogueHistory.push({ role: 'strategist', text: replyText });

  // 吹き出し本文の差し替え
  if (strategistBubble) {
    const bubbleTxt = strategistBubble.querySelector('.bubble-txt');
    if (bubbleTxt) bubbleTxt.textContent = replyText;
    if (dialogueTimeline) dialogueTimeline.scrollTop = dialogueTimeline.scrollHeight;
  }

  // 軍師の返答テキストを保持（自動朗読はせず、ボタンは「🔊 朗読」待機）
  currentStrategistSpeechText = replyText;
  if (speechBtn) speechBtn.innerHTML = '🔊 朗読';
}

/* =========================================================
   【御前試合（武芸観戦・AI対AIモード）】
   ========================================================= */
function openExhibitionModal() {
  if (!isGameOver && (typeof isReviewingPast === 'function' && !isReviewingPast())) return;
  playUiClickSound();
  if (typeof stopAutoReplay === 'function') stopAutoReplay();
  clearBoardSelection();
  closeStrategistModal();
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
  if (typeof initBoardState === 'function') initBoardState();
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
  if (typeof renderMainPortraits === 'function') renderMainPortraits();
  updateTurnFocus(turn);
  if (typeof renderBoard === 'function') renderBoard();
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

function stopExhibition() {
  playUiClickSound();
  stopExhibitionTimer();
  stopTurnTimer();
  clearAiHardTimeout();
  clearBoardSelection();
  clearTacticsHint();
  closeStrategistModal();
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
  if (typeof initBoardState === 'function') initBoardState();

  triggerCutin('御前試合を終了し、平時へ復帰');
}

function stopExhibitionTimer() {
  if (exhibitionTimer) {
    clearTimeout(exhibitionTimer);
    exhibitionTimer = null;
  }
}
