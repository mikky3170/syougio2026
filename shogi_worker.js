// [稼働Ver 作業版 Rev.3] 思考探索タイムアウト判定高感度化・時間超過即時安全脱出・御前試合時間制限厳格遵守
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   通常対局・軍師思考エンジン統合モジュール (shogi_worker.js)
   【Web Worker ＆ メインスレッド・ダイレクト非同期両対応ハイブリッド設計】
   ========================================================= */

(function(global) {
  'use strict';

  const PIECE_CODES = ['OU','HI','KA','KI','GI','KE','KY','FU','RY','UM','NG','NK','NY','TO'];
  const VALUES = {
    OU: 30000, HI: 1050, KA: 880, KI: 580, GI: 480, KE: 380, KY: 280, FU: 100,
    RY: 1450, UM: 1250, NG: 570, NK: 490, NY: 430, TO: 430
  };
  const UNPROMOTE_MAP = {
    RY: 'HI', UM: 'KA', NG: 'GI', NK: 'KE', NY: 'KY', TO: 'FU',
    HI: 'HI', KA: 'KA', KI: 'KI', GI: 'GI', KE: 'KE', KY: 'KY', FU: 'FU', OU: 'OU'
  };
  const PROMOTE_MAP = {
    HI: 'RY', KA: 'UM', GI: 'NG', KE: 'NK', KY: 'NY', FU: 'TO'
  };
  const MATE_SCORE = 100000;

  let board = [];
  let hands = { PLAYER: {}, AI: {} };
  let searchStartTime = 0;
  let searchTimeLimit = 5000;
  let isSearchTimeout = false;
  let nodeCount = 0;
  let moveHistory = [];
  let pastHashes = [];
  let timeoutMask = 7; // 8ノード間隔（高感度タイムアウト監視）

  const ttWorker = new Map();
  const TT_EXACT = 0, TT_ALPHA = 1, TT_BETA = 2;
  let workerKillerMoves = Array.from({ length: 60 }, () => [null, null]);

  const LEVEL_CFG = {
    1:  { depth: 1, qDepth: 1 },
    2:  { depth: 1, qDepth: 2 },
    3:  { depth: 2, qDepth: 2 },
    4:  { depth: 2, qDepth: 3 },
    5:  { depth: 3, qDepth: 3 },
    6:  { depth: 3, qDepth: 4 },
    7:  { depth: 4, qDepth: 3 },
    8:  { depth: 4, qDepth: 3 },
    9:  { depth: 4, qDepth: 4 },
    10: { depth: 5, qDepth: 4 }
  };

  function checkTimeout() {
    if (isSearchTimeout) return true;
    if ((Date.now() - searchStartTime) >= searchTimeLimit) {
      isSearchTimeout = true;
      return true;
    }
    return false;
  }

  function getBoardHash(b, h, t) {
    let s = (t || 'EMPTY') + ':';
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const p = b[r][c];
        if (p) s += r + '' + c + p.code + p.owner[0] + '|';
      }
    }
    for (const ow of ['PLAYER', 'AI']) {
      for (const k in h[ow]) {
        if (h[ow][k] > 0) s += ow[0] + k + h[ow][k];
      }
    }
    return s;
  }

  function getValidBoardMoves(r, c, owner) {
    const item = board[r][c];
    if (!item) return [];
    const dir = owner === 'AI' ? 1 : -1;
    const moves = [];
    const canT = (nr, nc) => !board[nr][nc] || board[nr][nc].owner !== owner;

    const ray = dirs => dirs.forEach(([dr, dc]) => {
      let nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr < 9 && nc >= 0 && nc < 9) {
        if (!board[nr][nc]) moves.push({ r: nr, c: nc });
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

  function getControlSquares(r, c, owner) {
    const item = board[r][c];
    if (!item) return [];
    const dir = owner === 'AI' ? 1 : -1;
    const squares = [];

    const ray = dirs => dirs.forEach(([dr, dc]) => {
      let nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr < 9 && nc >= 0 && nc < 9) {
        squares.push({ r: nr, c: nc });
        if (board[nr][nc]) break;
        nr += dr; nc += dc;
      }
    });

    const step = offs => offs.forEach(([dr, dc]) => {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < 9 && nc >= 0 && nc < 9) squares.push({ r: nr, c: nc });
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
    return squares;
  }

  function findKing(owner) {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c]?.owner === owner && board[r][c]?.code === 'OU') return { r, c };
      }
    }
    return null;
  }

  function isCheckState(owner) {
    const kp = findKing(owner);
    if (!kp) return true;
    const kr = kp.r, kc = kp.c, enemy = (owner === 'PLAYER') ? 'AI' : 'PLAYER';
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c]?.owner === enemy) {
          const moves = getValidBoardMoves(r, c, enemy);
          if (moves.some(m => m.r === kr && m.c === kc)) return true;
        }
      }
    }
    return false;
  }

  function makeMove(move) {
    const undo = { move };
    const owner = move.owner;
    if (move.type === 'drop') {
      hands[owner][move.code]--;
      board[move.to.r][move.to.c] = { code: move.code, owner };
    } else {
      const item = board[move.from.r][move.from.c], target = board[move.to.r][move.to.c];
      undo.fromCode = item.code;
      if (target) {
        undo.capturedCode = target.code;
        if (target.code !== 'OU') {
          const raw = UNPROMOTE_MAP[target.code];
          hands[owner][raw] = (hands[owner][raw] || 0) + 1;
        }
      }
      if (move.promote) item.code = PROMOTE_MAP[item.code];
      board[move.to.r][move.to.c] = item;
      board[move.from.r][move.from.c] = null;
    }
    return undo;
  }

  function unmakeMove(undo) {
    const move = undo.move, owner = move.owner;
    if (move.type === 'drop') {
      hands[owner][move.code]++;
      board[move.to.r][move.to.c] = null;
    } else {
      const item = board[move.to.r][move.to.c];
      item.code = undo.fromCode;
      board[move.from.r][move.from.c] = item;
      if (undo.capturedCode) {
        board[move.to.r][move.to.c] = { code: undo.capturedCode, owner: owner === 'AI' ? 'PLAYER' : 'AI' };
        if (undo.capturedCode !== 'OU') hands[owner][UNPROMOTE_MAP[undo.capturedCode]]--;
      } else board[move.to.r][move.to.c] = null;
    }
  }

  function isUchifuzume(move) {
    if (move.type !== 'drop' || move.code !== 'FU') return false;
    const enemy = move.owner === 'AI' ? 'PLAYER' : 'AI';
    const enemyKing = findKing(enemy);
    if (!enemyKing) return false;
    const fwd = move.owner === 'AI' ? 1 : -1;
    if (move.to.r !== enemyKing.r - fwd || move.to.c !== enemyKing.c) return false;

    const undo = makeMove(move);
    const kingInCheck = isCheckState(enemy);
    if (!kingInCheck) { unmakeMove(undo); return false; }

    const enemyLegals = genLegalMoves(enemy, false, false);
    unmakeMove(undo);
    return enemyLegals.length === 0;
  }

  function evaluatePosition(evalPerspective, evalLevel) {
    let score = 0;
    const oppOwner = (evalPerspective === 'PLAYER') ? 'AI' : 'PLAYER';
    let myKing = null, oppKing = null;
    const defenseCount = {
      PLAYER: Array.from({ length: 9 }, () => Array(9).fill(0)),
      AI: Array.from({ length: 9 }, () => Array(9).fill(0))
    };

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const p = board[r][c];
        if (!p) continue;
        const ctrl = getControlSquares(r, c, p.owner);
        ctrl.forEach(m => { defenseCount[p.owner][m.r][m.c]++; });
        if (p.code === 'OU') {
          if (p.owner === evalPerspective) myKing = { r, c };
          else oppKing = { r, c };
        }
      }
    }

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const p = board[r][c];
        if (!p) continue;
        let val = VALUES[p.code] || 0;
        const sign = (p.owner === evalPerspective) ? 1 : -1;
        const relativeRank = (p.owner === 'AI') ? r : (8 - r);

        if (p.owner === evalPerspective) {
          if (evalLevel === 1) {
            if (p.code === 'FU') { val += relativeRank * 24; if (relativeRank >= 5) val += 60; }
            if (p.code === 'TO') val += 120;
          }
          if (evalLevel === 2) {
            if (c === 4) val += 35;
            if (p.code === 'GI' || p.code === 'FU') { val += relativeRank * 20; if (c >= 3 && c <= 5) val += 30; }
            if (p.code === 'HI' || p.code === 'RY') val *= 1.20;
          }
          if (evalLevel === 3 && (p.code === 'GI' || p.code === 'FU')) val += relativeRank * 22;
          if (evalLevel === 4 && p.code === 'HI' && c === 2) score += 45;
          if (evalLevel === 5 && p.code === 'FU' && relativeRank >= 5) score += 25;
          if (evalLevel === 6 && (p.code === 'KA' || p.code === 'UM')) val *= 1.25;
          if (evalLevel === 7 && ['KI', 'GI'].includes(p.code) && relativeRank <= 2) score += 30;
          if (evalLevel === 8 && ['RY', 'UM'].includes(p.code)) val *= 1.35;
          if (evalLevel === 9 && ['KI', 'GI'].includes(p.code) && relativeRank >= 5) score += 35;
          if (evalLevel >= 10 && ['RY', 'UM', 'KE'].includes(p.code)) val *= 1.35;
        }

        score += sign * val;

        if (p.code !== 'OU') {
          const myDefs = defenseCount[p.owner][r][c];
          const otherSide = (p.owner === 'AI') ? 'PLAYER' : 'AI';
          const oppAttacks = defenseCount[otherSide][r][c];
          if (myDefs > 0) score += sign * 25;
          if (oppAttacks > myDefs) {
            const penaltyRate = (evalLevel === 1) ? 0.12 : ((evalLevel === 2) ? 0.22 : 0.42);
            score -= sign * (val * penaltyRate);
          }
        }

        if (p.code === 'FU' || p.code === 'GI') {
          const advBonus = (evalLevel === 1) ? 14 : ((evalLevel === 2) ? 16 : 10);
          score += sign * (relativeRank * advBonus);
          if (c >= 2 && c <= 6) score += sign * 15;
        }
      }
    }

    if (oppKing && myKing) {
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const p = board[r][c];
          if (p && p.owner === evalPerspective && ['FU', 'GI', 'KE', 'HI', 'KA', 'RY', 'UM'].includes(p.code)) {
            const distToOpp = Math.abs(r - oppKing.r) + Math.abs(c - oppKing.c);
            if (distToOpp <= 3) score += 25;
          }
        }
      }
    }

    const kingGuardBonus = (evalLevel >= 10) ? 85 : ((evalLevel === 7) ? 95 : 45);
    if (myKing) {
      let myG = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nr = myKing.r + dr, nc = myKing.c + dc;
        if (nr >= 0 && nr < 9 && nc >= 0 && nc < 9) {
          const occ = board[nr][nc];
          if (occ?.owner === evalPerspective && ['KI', 'GI', 'NG', 'NK', 'NY', 'TO'].includes(occ.code)) myG++;
        }
      }
      score += myG * kingGuardBonus;
    }
    if (oppKing) {
      let oppG = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nr = oppKing.r + dr, nc = oppKing.c + dc;
        if (nr >= 0 && nr < 9 && nc >= 0 && nc < 9) {
          const occ = board[nr][nc];
          if (occ?.owner === oppOwner && ['KI', 'GI', 'NG', 'NK', 'NY', 'TO'].includes(occ.code)) oppG++;
        }
      }
      score -= oppG * kingGuardBonus;
    }

    const handMul = (evalLevel >= 9) ? 1.30 : 1.15;
    for (const hCode in hands[evalPerspective]) score += (hands[evalPerspective][hCode] || 0) * (VALUES[hCode] || 0) * handMul;
    for (const hCode in hands[oppOwner])        score -= (hands[oppOwner][hCode] || 0) * (VALUES[hCode] || 0) * 1.15;
    return score;
  }

  function genLegalMoves(owner, capturesOnly = false, filterUchifuzume = true) {
    const pseudo = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c]?.owner === owner) {
          const item = board[r][c];
          getValidBoardMoves(r, c, owner).forEach(m => {
            const target = board[m.r][m.c], isCap = (target && target.owner !== owner);
            const inCamp = (owner === 'AI' ? (r >= 6 || m.r >= 6) : (r <= 2 || m.r <= 2));
            const canP = PROMOTE_MAP[item.code] && inCamp;
            const mustP = owner === 'AI' ? ((item.code === 'FU' || item.code === 'KY') && m.r === 8 || (item.code === 'KE' && m.r >= 7))
                                         : ((item.code === 'FU' || item.code === 'KY') && m.r === 0 || (item.code === 'KE' && m.r <= 1));
            if (capturesOnly && !isCap && !canP && !mustP) return;

            let capVal = isCap ? (VALUES[target.code] || 0) : 0;
            let attackerVal = VALUES[item.code] || 0;

            if (mustP) pseudo.push({ type: 'move', code: item.code, from: { r, c }, to: m, owner, promote: true, isCap, capVal, attackerVal });
            else if (canP) {
              pseudo.push({ type: 'move', code: item.code, from: { r, c }, to: m, owner, promote: true, isCap, capVal, attackerVal });
              if (!capturesOnly) pseudo.push({ type: 'move', code: item.code, from: { r, c }, to: m, owner, promote: false, isCap, capVal, attackerVal });
            } else pseudo.push({ type: 'move', code: item.code, from: { r, c }, to: m, owner, promote: false, isCap, capVal, attackerVal });
          });
        }
      }
    }

    if (!capturesOnly) {
      for (const code in hands[owner]) if (hands[owner][code] > 0) {
        for (let r = 0; r < 9; r++) {
          if ((code === 'FU' || code === 'KY') && ((owner === 'AI' && r === 8) || (owner === 'PLAYER' && r === 0))) continue;
          if (code === 'KE' && ((owner === 'AI' && r >= 7) || (owner === 'PLAYER' && r <= 1))) continue;
          for (let c = 0; c < 9; c++) {
            if (!board[r][c]) {
              if (code === 'FU') {
                let nifu = false;
                for (let kr = 0; kr < 9; kr++) if (board[kr][c]?.owner === owner && board[kr][c]?.code === 'FU') { nifu = true; break; }
                if (nifu) continue;
              }
              pseudo.push({ type: 'drop', code, to: { r, c }, owner, isCap: false, capVal: 0, attackerVal: VALUES[code] || 0 });
            }
          }
        }
      }
    }

    const legals = [];
    for (let i = 0; i < pseudo.length; i++) {
      const m = pseudo[i];
      if (filterUchifuzume && m.type === 'drop' && m.code === 'FU') {
        if (isUchifuzume(m)) continue;
      }
      const undo = makeMove(m);
      const safe = !isCheckState(owner);
      unmakeMove(undo);
      if (safe) legals.push(m);
    }

    legals.sort((a, b) => {
      let sa = (a.isCap ? 20000 + a.capVal * 16 - a.attackerVal * 0.1 : 0) + (a.promote ? 6000 : 0);
      let sb = (b.isCap ? 20000 + b.capVal * 16 - b.attackerVal * 0.1 : 0) + (b.promote ? 6000 : 0);
      return sb - sa;
    });

    return legals;
  }

  function quiescence(alpha, beta, owner, qDepth, maxQ, rootPerspective, evalLevel) {
    nodeCount++;
    if ((nodeCount & timeoutMask) === 0 && checkTimeout()) return alpha;

    const inCheck = isCheckState(owner);
    if (!inCheck) {
      const standPat = (owner === rootPerspective ? 1 : -1) * evaluatePosition(rootPerspective, evalLevel);
      if (qDepth >= maxQ) return standPat;
      if (standPat >= beta) return beta;
      if (alpha < standPat) alpha = standPat;
    }
    const moves = inCheck ? genLegalMoves(owner, false, true) : genLegalMoves(owner, true, true);
    if (inCheck && moves.length === 0) return -MATE_SCORE + qDepth;

    const nextOwner = (owner === 'PLAYER') ? 'AI' : 'PLAYER';
    for (let i = 0; i < moves.length; i++) {
      const undo = makeMove(moves[i]);
      const score = -quiescence(-beta, -alpha, nextOwner, qDepth + 1, maxQ, rootPerspective, evalLevel);
      unmakeMove(undo);
      if (isSearchTimeout) break;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function negamax(depth, alpha, beta, owner, ply, maxQ, rootPerspective, evalLevel) {
    nodeCount++;
    if ((nodeCount & timeoutMask) === 0 && checkTimeout()) return alpha;

    const hashKey = getBoardHash(board, hands, owner);
    const ttEntry = ttWorker.get(hashKey);
    let ttMove = null;
    if (ttEntry) {
      ttMove = ttEntry.bestMove;
      if (ttEntry.depth >= depth) {
        if (ttEntry.flag === TT_EXACT) return ttEntry.score;
        if (ttEntry.flag === TT_ALPHA && ttEntry.score <= alpha) return alpha;
        if (ttEntry.flag === TT_BETA  && ttEntry.score >= beta)  return beta;
      }
    }

    if (depth <= 0) return quiescence(alpha, beta, owner, 0, maxQ, rootPerspective, evalLevel);

    const inCheck = isCheckState(owner);
    const moves = genLegalMoves(owner, false, true);
    if (moves.length === 0) return inCheck ? (-MATE_SCORE + ply) : 0;

    const k1 = workerKillerMoves[ply] ? workerKillerMoves[ply][0] : null;
    const k2 = workerKillerMoves[ply] ? workerKillerMoves[ply][1] : null;

    moves.sort((a, b) => {
      if (ttMove) {
        const matchA = (a.type === ttMove.type && a.to.r === ttMove.to.r && a.to.c === ttMove.to.c);
        const matchB = (b.type === ttMove.type && b.to.r === ttMove.to.r && b.to.c === ttMove.to.c);
        if (matchA) return -1;
        if (matchB) return 1;
      }
      let sa = (a.isCap ? 20000 + a.capVal * 16 - a.attackerVal * 0.1 : 0) + (a.promote ? 6000 : 0);
      let sb = (b.isCap ? 20000 + b.capVal * 16 - b.attackerVal * 0.1 : 0) + (b.promote ? 6000 : 0);
      if (k1 && a.type === k1.type && a.to.r === k1.to.r && a.to.c === k1.to.c) sa += 8000;
      if (k1 && b.type === k1.type && b.to.r === k1.to.r && b.to.c === k1.to.c) sb += 8000;
      if (k2 && a.type === k2.type && a.to.r === k2.to.r && a.to.c === k2.to.c) sa += 4000;
      if (k2 && b.type === k2.type && b.to.r === k2.to.r && b.to.c === k2.to.c) sb += 4000;
      return sb - sa;
    });

    let bestVal = -Infinity;
    let bestM = null;
    const origAlpha = alpha;
    const nextOwner = (owner === 'PLAYER') ? 'AI' : 'PLAYER';

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const undo = makeMove(m);
      let score = -negamax(depth - 1, -beta, -alpha, nextOwner, ply + 1, maxQ, rootPerspective, evalLevel);
      unmakeMove(undo);
      if (isSearchTimeout) break;

      if (moveHistory.length >= 2) {
        const last = moveHistory[moveHistory.length - 2];
        if (m.type === 'move' && last.type === 'move' &&
            m.to.r === last.from.r && m.to.c === last.from.c &&
            m.from.r === last.to.r && m.from.c === last.to.c) {
          score -= 900;
        }
      }

      if (score > bestVal) {
        bestVal = score;
        bestM = m;
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (!m.isCap && ply < 60) {
          workerKillerMoves[ply][1] = workerKillerMoves[ply][0];
          workerKillerMoves[ply][0] = m;
        }
        break;
      }
    }

    let flag = TT_EXACT;
    if (bestVal <= origAlpha) flag = TT_ALPHA;
    else if (bestVal >= beta) flag = TT_BETA;
    if (ttWorker.size > 25000) ttWorker.clear();
    ttWorker.set(hashKey, { depth, score: bestVal, flag, bestMove: bestM });

    return bestVal;
  }

  // 統合探索エンジン本体（反復深化 ＆ 高感度タイムアウト監視 ＆ 実績深度返却）
  function executeNormalAiSearch(params) {
    const {
      board: bD,
      hands: hD,
      level = 1,
      isHintRequest = false,
      isAwakened = false,
      history = [],
      hashHistory = [],
      isExhibition = false,
      targetOwner = 'AI',
      timeLimit = 5000,
      speedMode = 'normal'
    } = params;

    board = bD;
    hands = hD;
    moveHistory = history || [];
    pastHashes = hashHistory || [];
    searchStartTime = Date.now();
    isSearchTimeout = false;
    nodeCount = 0;

    searchTimeLimit = (typeof timeLimit === 'number' && timeLimit > 0) ? timeLimit : (isExhibition ? 8500 : 9000);
    const isFastMode = (speedMode === 'fast' || searchTimeLimit <= 3000);
    timeoutMask = isFastMode ? 3 : 7; // 早指し戦時は4ノード毎、通常時も8ノード毎の高頻度監視

    const searchOwner = isHintRequest ? 'PLAYER' : targetOwner;
    const enemyOwner = (searchOwner === 'AI') ? 'PLAYER' : 'AI';
    const effectiveLevel = isHintRequest ? (isAwakened ? 10 : 8) : level;
    const curEval = evaluatePosition(searchOwner, effectiveLevel);

    let cfg = isHintRequest ? (isAwakened ? { depth: 5, qDepth: 4 } : { depth: 4, qDepth: 3 })
                            : (LEVEL_CFG[level] || LEVEL_CFG[1]);

    let targetD = cfg.depth;
    if (isFastMode && !isHintRequest) {
      targetD = Math.max(1, targetD - 1);
    }

    const legals = genLegalMoves(searchOwner, false, true);
    if (legals.length === 0) {
      return {
        type: isHintRequest ? 'hintDone' : 'done',
        bestMove: null,
        candidateMoves: [],
        evalScore: curEval,
        depth: 0,
        targetDepth: targetD,
        nodes: 0,
        timeSpentMs: 10
      };
    }

    const calcPenalty = (m) => {
      let penalty = 0;
      const undo = makeMove(m);
      const nextHash = getBoardHash(board, hands, enemyOwner);
      const hashOccurrences = pastHashes.filter(h => h === nextHash).length;
      if (hashOccurrences >= 2) penalty += 5500;
      else if (hashOccurrences === 1) penalty += 2000;

      if (moveHistory.length >= 2) {
        const lastOwnerMove = moveHistory[moveHistory.length - 2];
        if (m.type === 'move' && lastOwnerMove?.type === 'move') {
          if (m.to.r === lastOwnerMove.from.r && m.to.c === lastOwnerMove.from.c &&
              m.from.r === lastOwnerMove.to.r && m.from.c === lastOwnerMove.to.c) {
            penalty += 3500;
          }
        }
      }

      if (m.type === 'move' && ['KI', 'GI'].includes(m.code)) {
        const fwd = (m.owner === 'AI') ? (m.to.r - m.from.r) : (m.from.r - m.to.r);
        if (fwd < 0 && ((m.owner === 'AI' && m.from.r <= 2) || (m.owner === 'PLAYER' && m.from.r >= 6))) {
          penalty += 40;
        }
      }

      unmakeMove(undo);
      return penalty;
    };

    let scoredMoves = legals.map(m => ({ move: m, score: 0 }));
    let confirmedBestMove = legals[0];
    let confirmedBestScore = curEval;
    let achievedDepth = 1;

    for (let d = 1; d <= targetD; d++) {
      if (checkTimeout()) break;

      let alpha = -Infinity, beta = Infinity;

      if (d > 1 && confirmedBestMove) {
        scoredMoves.sort((a, b) => {
          const isABest = (a.move.type === confirmedBestMove.type &&
                           a.move.to.r === confirmedBestMove.to.r && a.move.to.c === confirmedBestMove.to.c &&
                           (a.move.type === 'drop' ? a.move.code === confirmedBestMove.code : (a.move.from.r === confirmedBestMove.from.r && a.move.from.c === confirmedBestMove.from.c)));
          const isBBest = (b.move.type === confirmedBestMove.type &&
                           b.move.to.r === confirmedBestMove.to.r && b.move.to.c === confirmedBestMove.to.c &&
                           (b.move.type === 'drop' ? b.move.code === confirmedBestMove.code : (b.move.from.r === confirmedBestMove.from.r && b.move.from.c === confirmedBestMove.from.c)));
          if (isABest) return -1;
          if (isBBest) return 1;
          return b.score - a.score;
        });
      }

      let currentIterationMoves = scoredMoves.map(item => ({ move: item.move, score: item.score }));
      let iterationCompleted = true;

      for (let i = 0; i < currentIterationMoves.length; i++) {
        if (checkTimeout()) { iterationCompleted = false; break; }
        const m = currentIterationMoves[i].move;
        const penalty = calcPenalty(m);
        const undo = makeMove(m);
        let s = -negamax(d - 1, -beta, -alpha, enemyOwner, 1, cfg.qDepth, searchOwner, effectiveLevel) - penalty;
        unmakeMove(undo);

        currentIterationMoves[i].score = s;
        if (isSearchTimeout) { iterationCompleted = false; break; }
        if (s > alpha) alpha = s;
      }

      if (iterationCompleted && !isSearchTimeout) {
        achievedDepth = d;
        currentIterationMoves.sort((a, b) => b.score - a.score);
        scoredMoves = currentIterationMoves;
        confirmedBestMove = scoredMoves[0].move;
        confirmedBestScore = scoredMoves[0].score;
      }

      if (checkTimeout()) break;
    }

    let finalBestMove = confirmedBestMove || legals[0];
    if (!isHintRequest && !isExhibition && level === 1 && scoredMoves.length > 1) {
      if (Math.random() < 0.35) {
        const subIdx = Math.min(scoredMoves.length - 1, Math.floor(Math.random() * 3) + 1);
        finalBestMove = scoredMoves[subIdx].move;
      }
    }

    const elapsedMs = Math.max(50, Date.now() - searchStartTime);

    return {
      type: isHintRequest ? 'hintDone' : 'done',
      bestMove: finalBestMove,
      allScoredMoves: scoredMoves,
      evalScore: confirmedBestScore,
      depth: achievedDepth,
      targetDepth: targetD,
      nodes: nodeCount,
      isAwakened,
      timeSpentMs: elapsedMs
    };
  }

  // メインスレッド向けダイレクト実行関数の公開
  if (typeof window !== 'undefined') {
    window.thinkNormalAiDirect = executeNormalAiSearch;
  }

  // Web Worker メッセージハンドラ
  if (typeof self !== 'undefined' && typeof window === 'undefined') {
    self.onmessage = function(e) {
      const result = executeNormalAiSearch(e.data);
      self.postMessage(result);
    };
  }

})(typeof self !== 'undefined' ? self : this);