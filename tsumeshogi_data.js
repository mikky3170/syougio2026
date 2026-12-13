// [稼働Ver 作業版 Rev.5] 詰将棋初期問題25問完全削除・ユーザー自作登録運用一本化モジュール
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   乾坤一擲・詰将棋 虎の巻データモジュール (tsumeshogi_data.js)
   【ユーザー盤面作製・自作登録運用 完全移行版】
   ========================================================= */

function createTsumeBoard(placements) {
  const b = Array.from({ length: 9 }, () => Array(9).fill(null));
  placements.forEach(p => {
    b[p.r][p.c] = { code: p.code, owner: p.owner };
  });
  return b;
}

// ユーザーが盤面作製エディタより登録した問題のみで運用するため、初期問題は完全空配列として管理
const TSUMESHOGI_PROBLEMS = [];

// グローバルスコープへの公開
if (typeof window !== "undefined") {
  window.TSUMESHOGI_PROBLEMS = TSUMESHOGI_PROBLEMS;
}
if (typeof self !== "undefined" && typeof window === "undefined") {
  self.TSUMESHOGI_PROBLEMS = TSUMESHOGI_PROBLEMS;
}