// [稼働Ver 作業版 Rev.33] 合戦絵巻武功棋譜バッジ（軍師/待った/投了）描画・KIF保存完全連動版
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   メイン統括スクリプト (main.js)
   【システム統括 ＆ 名盤着せ替え ＆ 合戦絵巻Canvasグラフ ＆ 軍令帳保存 ＆ 起動シーケンス】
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
  if (typeof isTsumeShogiActive !== 'undefined' && isTsumeShogiActive) renderTsumeBoard();
  if (typeof isTsumeEditorActive !== 'undefined' && isTsumeEditorActive) renderEditorBoard();
  if (typeof isSenpoActive !== 'undefined' && isSenpoActive) renderSenpoBoard();
  if (typeof isKakoiActive !== 'undefined' && isKakoiActive && typeof renderKakoiBoard === 'function') renderKakoiBoard();
  if (typeof isStoryActive !== 'undefined' && isStoryActive && typeof renderStoryBoard === 'function') renderStoryBoard();
  triggerCutin(`名盤換装：【${theme.name}】`, false);
}

/* =========================================================
   【公式将棋記号（☗/☖）一本化エンジン】
   ========================================================= */
function getKomaMarkHtml(isSente, sizeType = 'normal') {
  if (isSente) {
    return `<span class="koma-symbol-sente" style="color:#ffd700; font-weight:900; margin-right:3px; display:inline-block;">☗</span>`;
  } else {
    return `<span class="koma-symbol-gote" style="color:#ffffff; font-weight:900; margin-right:3px; display:inline-block;">☖</span>`;
  }
}

/* =========================================================
   【盤面マス実寸・駒文字スケーリング完全同期エンジン】
   共通基盤クラス .shogi-board-grid による一括自律走査アーキテクチャ
   ========================================================= */
function syncBoardPieceScale() {
  const boardElements = document.querySelectorAll('.shogi-board-grid');
  boardElements.forEach(bEl => {
    if (!bEl) return;
    const firstCell = bEl.querySelector('.cell');
    if (firstCell && firstCell.clientWidth > 0) {
      const cellSize = firstCell.clientWidth;
      const calcFontSize = Math.max(10, Math.round(cellSize * 0.38));
      bEl.style.setProperty('--piece-font-size', `${calcFontSize}px`);
    }
  });
}

window.addEventListener('resize', () => {
  syncBoardPieceScale();
});
window.addEventListener('orientationchange', () => {
  setTimeout(syncBoardPieceScale, 100);
});

/* =========================================================
   【修練モード判定共通述語関数 (SSOT)】
   詰将棋・エディタ・戦法・城郭・合戦絵巻のいずれかが稼働中かを判定
   ========================================================= */
function isAnyDojoModeActive() {
  return (
    (typeof isTsumeShogiActive !== 'undefined' && isTsumeShogiActive) ||
    (typeof isTsumeEditorActive !== 'undefined' && isTsumeEditorActive) ||
    (typeof isSenpoActive !== 'undefined' && isSenpoActive) ||
    (typeof isKakoiActive !== 'undefined' && isKakoiActive) ||
    (typeof isStoryActive !== 'undefined' && isStoryActive)
  );
}

/* =========================================================
   【公式棋譜表記フォーマッタ】
   ========================================================= */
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
   【盤面 ＆ 持ち駒レンダリングエンジン】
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
  syncBoardPieceScale();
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
  if (typeof updateWarlordBGM === 'function') updateWarlordBGM(currentAiLevel);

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

/* =========================================================
   【過去合戦・合戦絵巻レビューUI ＆ 再生制御】
   ========================================================= */
let autoReplayTimer = null, isAutoReplaying = false;
const REPLAY_SPEEDS = [1500, 750, 350], REPLAY_SPEED_LABELS = ['1x', '2x', '4x'];
let replaySpeedIndex = 0;
let isPastReplayActive = false, savedActiveBattle = null;
let currentHistoryTab = 'player';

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
   【合戦絵巻（全棋譜モーダル ＆ 武功バッジ ＆ Canvas前線領地グラフ）】
   ========================================================= */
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
    awakenedHintCount: awakenedHintCount,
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

/**
 * 合戦絵巻における単一手の行（DOM）を生成する共通ヘルパー
 */
function createKifuRowElement(m, idx, metric, onClickHandler) {
  const d = document.createElement('div');
  d.className = 'kifu-row-item';
  
  const officialMoveTxt = formatOfficialKifuMove(m, idx, false);
  const moveStr = `${idx + 1}手目：${officialMoveTxt}`;

  const metricObj = metric || { timeSec: '0.1', depth: 1 };
  const metricHtml = `<span class="kifu-metric-pill">⏱ ${metricObj.timeSec}秒 ｜ 深さ${metricObj.depth}</span>`;

  let badgesHtml = '';
  // 武功バッジ：軍師進言手
  if (m.isStrategistMove) {
    badgesHtml += `<span class="kifu-badge-critical" style="background: linear-gradient(135deg, #ffd700, #b8860b); color: #000; font-weight: 900; border: 1px solid #ffffff; box-shadow: 0 0 6px rgba(255,215,0,0.7);">🪭 軍師</span>`;
  }
  // 武功バッジ：待った指し直し手
  if (m.isUndoRecoveredMove) {
    badgesHtml += `<span class="kifu-badge-critical" style="background: linear-gradient(135deg, #c62828, #7f0000); color: #ffffff; border: 1px solid #ff8a80;">↩ 待った</span>`;
  }
  // 通常戦況バッジ
  if (m.isCap) {
    badgesHtml += `<span class="kifu-badge-critical badge-tennozan">⚔ 敵駒討捕</span>`;
  } else if (m.promote) {
    badgesHtml += `<span class="kifu-badge-critical badge-shock">🔥 成駒覚醒！</span>`;
  }

  d.innerHTML = `
    <span class="kifu-move-txt">${moveStr}</span>
    <div class="kifu-row-right-group">
      ${badgesHtml}
      ${metricHtml}
    </div>
  `;

  if (onClickHandler) d.onclick = onClickHandler;
  return d;
}

/**
 * 終局行（投了／詰み）の行DOMを生成する共通ヘルパー
 */
function createKifuEndingRowElement(endStepNum, winnerOwner, resultLabel) {
  const d = document.createElement('div');
  d.className = 'kifu-row-item kifu-ending-row';
  d.style.background = 'rgba(0, 0, 0, 0.45)';
  d.style.borderTop = '1px dashed rgba(255, 215, 0, 0.4)';

  let endTitle = '投了';
  let endReason = '';
  let badgeHtml = '';

  const isPlayerSente = (battleStartTurn === 'PLAYER');

  if (settledWinnerOwner === 'DRAW') {
    endTitle = '千日手';
    endReason = '同一局面四回による痛み分けの引き分け';
    badgeHtml = `<span class="kifu-badge-critical" style="background:#546e7a; color:#fff;">⚖ 引き分け</span>`;
  } else if (settledWinnerOwner === 'PLAYER') {
    endTitle = '投了';
    const loserName = isExhibitionActive ? getTargetAIData(exhibitionGoteTarget).name : WARLORDS_DATA[currentAiLevel].name;
    endReason = `敵将・${loserName}無念の投了（主君の大勝利）`;
    badgeHtml = `<span class="kifu-badge-critical" style="background:#2e7d32; color:#fff; font-weight:bold;">🏆 我が大勝</span>`;
  } else if (settledWinnerOwner === 'AI') {
    endTitle = '投了';
    const loserName = isExhibitionActive ? getTargetAIData(exhibitionSenteTarget).name : PLAYER_WARLORDS[currentMyWarlordId].name;
    endReason = `${loserName}無念の投了（本陣陥落）`;
    badgeHtml = `<span class="kifu-badge-critical" style="background:#c62828; color:#fff;">⚔ 本陣陥落</span>`;
  } else {
    endTitle = '終局';
    endReason = '合戦の結び';
    badgeHtml = `<span class="kifu-badge-critical" style="background:#ffd700; color:#000;">決着</span>`;
  }

  d.innerHTML = `
    <span class="kifu-move-txt" style="color:#ffd700; font-weight:bold;">${endStepNum}手目：${endTitle} <span style="font-size:11px; color:#ddd; font-weight:normal;">(${endReason})</span></span>
    <div class="kifu-row-right-group">
      ${badgeHtml}
    </div>
  `;
  return d;
}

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

  if (l) {
    // 既存の手を同期描画
    if (l.children.length < moveList.length) {
      for (let idx = l.children.length; idx < moveList.length; idx++) {
        const m = moveList[idx];
        const metric = metricList[idx];
        const rowEl = createKifuRowElement(m, idx, metric, () => {
          playUiClickSound();
          reviewingIndex = idx + 1;
          updateReplayStepDisplay(reviewingIndex, true);
          closeKifuModal();
        });
        l.appendChild(rowEl);
      }
      l.scrollTop = l.scrollHeight;
    }

    // 終局行（投了）の描画判定
    const existingEndingRow = l.querySelector('.kifu-ending-row');
    if (isGameOver && moveList.length > 0 && !existingEndingRow) {
      const endStepNum = moveList.length + 1;
      const endingEl = createKifuEndingRowElement(endStepNum, settledWinnerOwner);
      l.appendChild(endingEl);
      l.scrollTop = l.scrollHeight;
    } else if (!isGameOver && existingEndingRow) {
      existingEndingRow.remove();
    }
  }
}

function openKifuModal() {
  if (typeof initAudio === 'function') initAudio();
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
      const metric = metricList[idx];
      const rowEl = createKifuRowElement(m, idx, metric, () => {
        playUiClickSound();
        reviewingIndex = idx + 1;
        updateReplayStepDisplay(reviewingIndex, true);
        closeKifuModal();
      });
      l.appendChild(rowEl);
    });

    // 終局時（投了）は最終行を正規追加
    if (isGameOver && moveList.length > 0) {
      const endStepNum = moveList.length + 1;
      const endingEl = createKifuEndingRowElement(endStepNum, settledWinnerOwner);
      l.appendChild(endingEl);
    }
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
   【オートセーブ（一手ごと自動退避） ＆ 陣中復帰の儀】
   ========================================================= */
function saveAutoSaveState() {
  if (isGameOver || isReviewingPast() || isExhibitionActive || isAnyDojoModeActive()) return;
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
  if (isGameOver || isReviewingPast() || isExhibitionActive || isAnyDojoModeActive()) return;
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
    if (typeof isTsumeShogiActive !== 'undefined') isTsumeShogiActive = false;
    if (typeof isTsumeEditorActive !== 'undefined') isTsumeEditorActive = false;
    if (typeof isSenpoActive !== 'undefined') isSenpoActive = false;
    if (typeof isKakoiActive !== 'undefined') isKakoiActive = false;
    if (typeof isStoryActive !== 'undefined') isStoryActive = false;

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
   【軍令帳の一括保存・継承（完全バックアップ＆復元）】
   ========================================================= */
function generateFullBackupObject() {
  const backup = {
    schemaVersion: 1,
    appVersion: (typeof APP_VERSION_CONFIG !== 'undefined') ? APP_VERSION_CONFIG.version : '1.8.2',
    exportDate: new Date().toISOString(),
    data: {
      clearedProvinces: JSON.parse(localStorage.getItem('shogi_cleared_provinces') || '[]'),
      recordsPlayer: JSON.parse(localStorage.getItem('shogi_battle_records_player') || '[]'),
      recordsExhibition: JSON.parse(localStorage.getItem('shogi_battle_records_exhibition') || '[]'),
      tsumeCleared: JSON.parse(localStorage.getItem('shogi_tsumeshogi_cleared') || '[]'),
      tsumeCustomProblems: JSON.parse(localStorage.getItem('shogi_tsumeshogi_custom_problems') || '[]'),
      tsumeSourceHistory: JSON.parse(localStorage.getItem('shogi_tsumeshogi_source_history') || '[]'),
      senpoCleared: JSON.parse(localStorage.getItem('shogi_senpo_cleared') || '[]'),
      kakoiCleared: JSON.parse(localStorage.getItem('shogi_kakoi_cleared') || '[]'),
      storyCleared: JSON.parse(localStorage.getItem('shogi_story_cleared') || '[]'),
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
      if (typeof loadTsumeClearedProgress === 'function') loadTsumeClearedProgress();
    }
    if (Array.isArray(d.tsumeCustomProblems)) {
      localStorage.setItem('shogi_tsumeshogi_custom_problems', JSON.stringify(d.tsumeCustomProblems));
      if (typeof loadTsumeCustomProblems === 'function') loadTsumeCustomProblems();
    }
    if (Array.isArray(d.tsumeSourceHistory)) {
      localStorage.setItem('shogi_tsumeshogi_source_history', JSON.stringify(d.tsumeSourceHistory));
    }
    if (Array.isArray(d.senpoCleared)) {
      localStorage.setItem('shogi_senpo_cleared', JSON.stringify(d.senpoCleared));
      if (typeof loadSenpoClearedProgress === 'function') loadSenpoClearedProgress();
    }
    if (Array.isArray(d.kakoiCleared)) {
      localStorage.setItem('shogi_kakoi_cleared', JSON.stringify(d.kakoiCleared));
      if (typeof loadKakoiClearedProgress === 'function') loadKakoiClearedProgress();
    }
    if (Array.isArray(d.storyCleared)) {
      localStorage.setItem('shogi_story_cleared', JSON.stringify(d.storyCleared));
      if (typeof loadStoryClearedProgress === 'function') loadStoryClearedProgress();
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
    if (typeof updateTsumeProgressUI === 'function') updateTsumeProgressUI();
    if (typeof populateTsumeSourceSelect === 'function') populateTsumeSourceSelect();
    if (typeof renderTsumeProblemList === 'function') renderTsumeProblemList();
    if (typeof updateSenpoProgressUI === 'function') updateSenpoProgressUI();
    if (typeof renderSenpoTacticsList === 'function') renderSenpoTacticsList();
    if (typeof updateKakoiProgressUI === 'function') updateKakoiProgressUI();
    if (typeof renderKakoiCastleList === 'function') renderKakoiCastleList();
    if (typeof updateStoryProgressUI === 'function') updateStoryProgressUI();
    if (typeof renderStoryScenarioList === 'function') renderStoryScenarioList();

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
   【指南書 ＆ VOICEVOX/Gemini 音声設定】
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
   【ストレージ同期 ＆ 終了時ライフサイクル保護】
   ========================================================= */
window.addEventListener('storage', function(e) {
  if (e.key === 'shogi_cleared_provinces') {
    try {
      clearedProvinces = JSON.parse(e.newValue || '[]').filter(lvl => lvl <= 10);
      updateConquestMapUI();
      if (!isExhibitionActive && !isGameOver && !isAnyDojoModeActive()) {
        updateTroopsAndSituation();
      }
    } catch (err) {}
  } else if (e.key === 'shogi_battle_records_player' || e.key === 'shogi_battle_records_exhibition') {
    const histModal = document.getElementById('battle-history-modal');
    if (histModal && histModal.style.display === 'flex') {
      renderBattleHistoryList();
    }
  } else if (e.key === 'shogi_tsumeshogi_cleared' || e.key === 'shogi_tsumeshogi_custom_problems') {
    if (typeof loadTsumeClearedProgress === 'function') loadTsumeClearedProgress();
    if (typeof loadTsumeCustomProblems === 'function') loadTsumeCustomProblems();
    if (typeof updateTsumeProgressUI === 'function') updateTsumeProgressUI();
    if (typeof renderTsumeProblemList === 'function') renderTsumeProblemList();
  } else if (e.key === 'shogi_senpo_cleared') {
    if (typeof loadSenpoClearedProgress === 'function') loadSenpoClearedProgress();
    if (typeof updateSenpoProgressUI === 'function') updateSenpoProgressUI();
    if (typeof renderSenpoTacticsList === 'function') renderSenpoTacticsList();
  } else if (e.key === 'shogi_kakoi_cleared') {
    if (typeof loadKakoiClearedProgress === 'function') loadKakoiClearedProgress();
    if (typeof updateKakoiProgressUI === 'function') updateKakoiProgressUI();
    if (typeof renderKakoiCastleList === 'function') renderKakoiCastleList();
  } else if (e.key === 'shogi_story_cleared') {
    if (typeof loadStoryClearedProgress === 'function') loadStoryClearedProgress();
    if (typeof updateStoryProgressUI === 'function') updateStoryProgressUI();
    if (typeof renderStoryScenarioList === 'function') renderStoryScenarioList();
  }
});

window.addEventListener('beforeunload', () => {
  saveAutoSaveState();
});

/* =========================================================
   【起動初期化シーケンス】
   ========================================================= */
document.addEventListener('click', () => { if (typeof initAudio === 'function') initAudio(); }, { once: true });
document.addEventListener('touchstart', () => { if (typeof initAudio === 'function') initAudio(); }, { once: true });

loadProgress();
loadSavedBoardTheme();
setPlayerWarlord(currentMyWarlordId);
initVoicevoxConnectionCheck();
if (typeof loadTsumeClearedProgress === 'function') loadTsumeClearedProgress();
if (typeof loadTsumeCustomProblems === 'function') loadTsumeCustomProblems();
if (typeof loadSenpoClearedProgress === 'function') loadSenpoClearedProgress();
if (typeof loadKakoiClearedProgress === 'function') loadKakoiClearedProgress();
if (typeof loadStoryClearedProgress === 'function') loadStoryClearedProgress();

if (typeof renderAppVersionUI === 'function') {
  renderAppVersionUI();
}

window.addEventListener('DOMContentLoaded', () => {
  checkAutoSaveOnStartup();
  setTimeout(syncBoardPieceScale, 50);
});
setTimeout(() => {
  checkAutoSaveOnStartup();
  syncBoardPieceScale();
}, 250);