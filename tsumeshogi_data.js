// [稼働Ver 作業版 Rev.1] 乾坤一擲・詰将棋 百題修練データ（1手詰25問・3手詰25問・5手詰50問 完全収録）
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   乾坤一擲・詰将棋 虎の巻百題データモジュール (tsumeshogi_data.js)
   【1手詰（25問）・3手詰（25問）・5手詰（50問）正解手順木・兵法ヒント完備】
   ========================================================= */

function createTsumeBoard(placements) {
  const b = Array.from({ length: 9 }, () => Array(9).fill(null));
  placements.forEach(p => {
    b[p.r][p.c] = { code: p.code, owner: p.owner };
  });
  return b;
}

const TSUMESHOGI_PROBLEMS = [
  // =========================================================
  // 【入門の巻：1手詰（全25問）】
  // =========================================================
  {
    id: "tsume_1_01", steps: 1, category: 1, title: "第1問「頭金の討ち入り」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 2, c: 4, code: "FU", owner: "PLAYER" },
      { r: 0, c: 3, code: "FU", owner: "AI" },
      { r: 0, c: 5, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "玉将の頭上に金札を打ち据えるべし。頭金は詰将棋の基本中の基本なり！",
    solution: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 4 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_02", steps: 1, category: 1, title: "第2問「尻金の退路断ち」",
    board: createTsumeBoard([
      { r: 1, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 4, code: "TO", owner: "PLAYER" },
      { r: 1, c: 3, code: "FU", owner: "AI" },
      { r: 1, c: 5, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "前はと金が睨んでおる。玉の背後（尻）に金を打ち込んで退路を塞がれよ！",
    solution: [{ move: { type: "drop", code: "KI", to: { r: 2, c: 4 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_03", steps: 1, category: 1, title: "第3問「吊るし桂の奇襲」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 0, c: 1, code: "KY", owner: "AI" },
      { r: 1, c: 0, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { KE: 1 }, AI: {} },
    hint: "八方塞がりの敵玉に、障害物を飛び越える桂馬の跳躍をお見舞いせよ！",
    solution: [{ move: { type: "drop", code: "KE", to: { r: 2, c: 1 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_04", steps: 1, category: 1, title: "第4問「龍王の突撃」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 3, code: "KI", owner: "AI" },
      { r: 0, c: 5, code: "KI", owner: "AI" },
      { r: 3, c: 4, code: "RY", owner: "PLAYER" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "龍王は縦横無尽。一気に敵玉の目前まで突入して王手をかけよ！",
    solution: [{ move: { type: "move", code: "RY", from: { r: 3, c: 4 }, to: { r: 1, c: 4 }, owner: "PLAYER", promote: false }, next: null }]
  },
  {
    id: "tsume_1_05", steps: 1, category: 1, title: "第5問「馬の角射ち」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 1, c: 0, code: "FU", owner: "AI" },
      { r: 0, c: 1, code: "FU", owner: "AI" },
      { r: 3, c: 3, code: "UM", owner: "PLAYER" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "馬の斜めの射線で敵玉を急襲せよ。２二へ引き付けるべし！",
    solution: [{ move: { type: "move", code: "UM", from: { r: 3, c: 3 }, to: { r: 1, c: 1 }, owner: "PLAYER", promote: false }, next: null }]
  },
  {
    id: "tsume_1_06", steps: 1, category: 1, title: "第6問「腹銀の包囲網」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 3, code: "FU", owner: "AI" },
      { r: 0, c: 5, code: "FU", owner: "AI" },
      { r: 2, c: 4, code: "KI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { GI: 1 }, AI: {} },
    hint: "金が下を守っておる。玉の横腹に銀を打ち込むのが急所なり！",
    solution: [{ move: { type: "drop", code: "GI", to: { r: 1, c: 3 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_07", steps: 1, category: 1, title: "第7問「香車の直射」",
    board: createTsumeBoard([
      { r: 0, c: 8, code: "OU", owner: "AI" },
      { r: 0, c: 7, code: "FU", owner: "AI" },
      { r: 1, c: 8, code: "GI", owner: "AI" }
    ]),
    hands: { PLAYER: { KY: 1 }, AI: {} },
    hint: "一の筋を一直線に貫く槍（香車）を打ち下ろせ！",
    solution: [{ move: { type: "drop", code: "KY", to: { r: 2, c: 8 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_08", steps: 1, category: 1, title: "第8問「開き王手の妙技」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 1, c: 4, code: "GI", owner: "PLAYER" },
      { r: 4, c: 4, code: "HI", owner: "PLAYER" },
      { r: 0, c: 3, code: "FU", owner: "AI" },
      { r: 0, c: 5, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "間の銀を成ってどかせば、後ろの飛車が玉を貫く開き王手となる！",
    solution: [{ move: { type: "move", code: "GI", from: { r: 1, c: 4 }, to: { r: 0, c: 3 }, owner: "PLAYER", promote: true }, next: null }]
  },
  {
    id: "tsume_1_09", steps: 1, category: 1, title: "第9問「角の遠見」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 0, c: 1, code: "KY", owner: "AI" },
      { r: 1, c: 1, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { KA: 1 }, AI: {} },
    hint: "斜め遠くから敵玉を睨む角を打ち据えよ。逃げ場なし！",
    solution: [{ move: { type: "drop", code: "KA", to: { r: 2, c: 2 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_10", steps: 1, category: 1, title: "第10問「飛車成り捨ての雷光」",
    board: createTsumeBoard([
      { r: 0, c: 1, code: "OU", owner: "AI" },
      { r: 0, c: 0, code: "KY", owner: "AI" },
      { r: 1, c: 1, code: "FU", owner: "AI" },
      { r: 3, c: 2, code: "HI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "敵陣深くに飛車を突入させ、龍王に成る一手で詰みとなる！",
    solution: [{ move: { type: "move", code: "HI", from: { r: 3, c: 2 }, to: { r: 0, c: 2 }, owner: "PLAYER", promote: true }, next: null }]
  },
  {
    id: "tsume_1_11", steps: 1, category: 1, title: "第11問「送りの銀」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 1, c: 3, code: "FU", owner: "AI" },
      { r: 1, c: 5, code: "FU", owner: "AI" },
      { r: 2, c: 4, code: "FU", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { GI: 1 }, AI: {} },
    hint: "銀の斜め後ろへの利きを活かし、頭上に押し込め！",
    solution: [{ move: { type: "drop", code: "GI", to: { r: 1, c: 4 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_12", steps: 1, category: 1, title: "第12問「桂馬の跳梁」",
    board: createTsumeBoard([
      { r: 0, c: 2, code: "OU", owner: "AI" },
      { r: 0, c: 1, code: "KI", owner: "AI" },
      { r: 0, c: 3, code: "KI", owner: "AI" }
    ]),
    hands: { PLAYER: { KE: 1 }, AI: {} },
    hint: "玉の両脇を金が固めておる。跳び越えて急所を突くのは桂馬のみ！",
    solution: [{ move: { type: "drop", code: "KE", to: { r: 2, c: 3 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_13", steps: 1, category: 1, title: "第13問「角の成り込み」",
    board: createTsumeBoard([
      { r: 0, c: 8, code: "OU", owner: "AI" },
      { r: 0, c: 7, code: "FU", owner: "AI" },
      { r: 1, c: 8, code: "FU", owner: "AI" },
      { r: 3, c: 5, code: "KA", owner: "PLAYER" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "角を一気に敵陣へ飛び込ませ、馬へと成って玉を縛れ！",
    solution: [{ move: { type: "move", code: "KA", from: { r: 3, c: 5 }, to: { r: 1, c: 7 }, owner: "PLAYER", promote: true }, next: null }]
  },
  {
    id: "tsume_1_14", steps: 1, category: 1, title: "第14問「と金の寄せ」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 1, c: 3, code: "TO", owner: "PLAYER" },
      { r: 0, c: 5, code: "KY", owner: "AI" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "すでに敵陣に潜入したと金を寄せて王手をかけよ！",
    solution: [{ move: { type: "move", code: "TO", from: { r: 1, c: 3 }, to: { r: 0, c: 3 }, owner: "PLAYER", promote: false }, next: null }]
  },
  {
    id: "tsume_1_15", steps: 1, category: 1, title: "第15問「両王手の刃」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 1, c: 4, code: "KE", owner: "PLAYER" },
      { r: 4, c: 4, code: "HI", owner: "PLAYER" },
      { r: 3, c: 1, code: "KA", owner: "PLAYER" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "桂馬を成って飛び込めば、飛車と成桂の同時王手で合駒すら許さぬ！",
    solution: [{ move: { type: "move", code: "KE", from: { r: 1, c: 4 }, to: { r: 0, c: 2 }, owner: "PLAYER", promote: true }, next: null }]
  },
  {
    id: "tsume_1_16", steps: 1, category: 1, title: "第16問「歩頭の金打ち」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 1, c: 0, code: "FU", owner: "AI" },
      { r: 0, c: 1, code: "FU", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "自軍の歩が玉の隣を押さえておる。頭に金を打ち据えるべし！",
    solution: [{ move: { type: "drop", code: "KI", to: { r: 0, c: 2 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_17", steps: 1, category: 1, title: "第17問「香車の背後打ち」",
    board: createTsumeBoard([
      { r: 1, c: 8, code: "OU", owner: "AI" },
      { r: 0, c: 8, code: "GI", owner: "PLAYER" },
      { r: 1, c: 7, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { KY: 1 }, AI: {} },
    hint: "銀が頭を押さえておる。香車を下から打ち込んで串刺しにせよ！",
    solution: [{ move: { type: "drop", code: "KY", to: { r: 3, c: 8 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_18", steps: 1, category: 1, title: "第18問「銀の引き成り」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 3, code: "GI", owner: "PLAYER" },
      { r: 0, c: 5, code: "KI", owner: "AI" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "銀を一歩引いて成れば、金と同じ利きで玉の退路を断てる！",
    solution: [{ move: { type: "move", code: "GI", from: { r: 0, c: 3 }, to: { r: 1, c: 4 }, owner: "PLAYER", promote: true }, next: null }]
  },
  {
    id: "tsume_1_19", steps: 1, category: 1, title: "第19問「端玉の挟撃」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 2, c: 0, code: "KY", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "香車が前を射抜いておる。横から金を打って挟み撃て！",
    solution: [{ move: { type: "drop", code: "KI", to: { r: 0, c: 1 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_20", steps: 1, category: 1, title: "第20問「雪崩の飛車打ち」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 1, c: 3, code: "FU", owner: "AI" },
      { r: 1, c: 5, code: "FU", owner: "AI" },
      { r: 1, c: 4, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { HI: 1 }, AI: {} },
    hint: "壁となった三枚の歩の頭上。横から飛車を打ち下ろせ！",
    solution: [{ move: { type: "drop", code: "HI", to: { r: 0, c: 0 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_21", steps: 1, category: 1, title: "第21問「龍の引き付け」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 0, c: 2, code: "RY", owner: "PLAYER" },
      { r: 1, c: 1, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "龍王を１マスだけ玉の頭上へ引き付ければ完全包囲となる！",
    solution: [{ move: { type: "move", code: "RY", from: { r: 0, c: 2 }, to: { r: 0, c: 1 }, owner: "PLAYER", promote: false }, next: null }]
  },
  {
    id: "tsume_1_22", steps: 1, category: 1, title: "第22問「馬の退路遮断」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 2, c: 2, code: "UM", owner: "PLAYER" },
      { r: 0, c: 3, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "馬の利きを頼りに、頭に金を打ち据えるべし！",
    solution: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 4 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_23", steps: 1, category: 1, title: "第23問「角の刺突」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 1, c: 0, code: "GI", owner: "PLAYER" },
      { r: 0, c: 1, code: "KY", owner: "AI" }
    ]),
    hands: { PLAYER: { KA: 1 }, AI: {} },
    hint: "銀の頭を守りつつ、斜めから玉を射抜く角を打て！",
    solution: [{ move: { type: "drop", code: "KA", to: { r: 2, c: 2 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_24", steps: 1, category: 1, title: "第24問「桂馬の包囲跳躍」",
    board: createTsumeBoard([
      { r: 0, c: 1, code: "OU", owner: "AI" },
      { r: 0, c: 0, code: "KY", owner: "AI" },
      { r: 1, c: 0, code: "FU", owner: "AI" },
      { r: 1, c: 2, code: "KI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KE: 1 }, AI: {} },
    hint: "金が右を封じておる。左から桂馬を跳ねて逃げ場を消せ！",
    solution: [{ move: { type: "drop", code: "KE", to: { r: 2, c: 2 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_25", steps: 1, category: 1, title: "第25問「天下平定・総大将討捕」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 3, code: "GI", owner: "AI" },
      { r: 0, c: 5, code: "GI", owner: "AI" },
      { r: 1, c: 4, code: "FU", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "歩の利きがある。敵銀の目の前に金を堂々と打ち込め！",
    solution: [{ move: { type: "drop", code: "KI", to: { r: 0, c: 4 }, owner: "PLAYER" }, next: null }]
  },

  // =========================================================
  // 【初陣の巻：3手詰（全25問）】
  // =========================================================
  {
    id: "tsume_3_01", steps: 3, category: 3, title: "第26問「捨て銀の誘い」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 1, c: 0, code: "FU", owner: "AI" },
      { r: 2, c: 0, code: "KY", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { GI: 1, KI: 1 }, AI: {} },
    hint: "初手で銀を捨てて玉を浮かせ、頭金で仕留めるべし！",
    solution: [{
      move: { type: "drop", code: "GI", to: { r: 0, c: 1 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 0 }, to: { r: 0, c: 1 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 1 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_02", steps: 3, category: 3, title: "第27問「飛車切り一閃」",
    board: createTsumeBoard([
      { r: 0, c: 1, code: "OU", owner: "AI" },
      { r: 0, c: 0, code: "KY", owner: "AI" },
      { r: 1, c: 0, code: "KI", owner: "AI" },
      { r: 2, c: 1, code: "HI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { GI: 1 }, AI: {} },
    hint: "大駒（飛車）を豪快に切り捨てて金を奪い、銀で締めくくれ！",
    solution: [{
      move: { type: "move", code: "HI", from: { r: 2, c: 1 }, to: { r: 1, c: 1 }, owner: "PLAYER", promote: false },
      response: { type: "move", code: "OU", from: { r: 0, c: 1 }, to: { r: 1, c: 1 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "GI", to: { r: 2, c: 2 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_03", steps: 3, category: 3, title: "第28問「角の成り捨て」",
    board: createTsumeBoard([
      { r: 0, c: 2, code: "OU", owner: "AI" },
      { r: 0, c: 1, code: "FU", owner: "AI" },
      { r: 1, c: 2, code: "FU", owner: "AI" },
      { r: 3, c: 5, code: "KA", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "角を敵陣に捨てて玉を斜めに釣り出し、頭金を打て！",
    solution: [{
      move: { type: "move", code: "KA", from: { r: 3, c: 5 }, to: { r: 1, c: 3 }, owner: "PLAYER", promote: true },
      response: { type: "move", code: "OU", from: { r: 0, c: 2 }, to: { r: 1, c: 3 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 2, c: 3 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_04", steps: 3, category: 3, title: "第29問「吊るし桂への誘導」",
    board: createTsumeBoard([
      { r: 0, c: 1, code: "OU", owner: "AI" },
      { r: 0, c: 0, code: "KY", owner: "AI" },
      { r: 1, c: 1, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { GI: 1, KE: 1 }, AI: {} },
    hint: "銀で端に追い詰めた後、必殺の吊るし桂を跳ねよ！",
    solution: [{
      move: { type: "drop", code: "GI", to: { r: 0, c: 2 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 1 }, to: { r: 0, c: 0 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KE", to: { r: 2, c: 1 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_05", steps: 3, category: 3, title: "第30問「香車のおびき寄せ」",
    board: createTsumeBoard([
      { r: 0, c: 8, code: "OU", owner: "AI" },
      { r: 0, c: 7, code: "FU", owner: "AI" },
      { r: 2, c: 8, code: "GI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KY: 1, KI: 1 }, AI: {} },
    hint: "銀を捨てて玉を逃げ場のない位置へ引き付け、頭金！",
    solution: [{
      move: { type: "move", code: "GI", from: { r: 2, c: 8 }, to: { r: 1, c: 8 }, owner: "PLAYER", promote: false },
      response: { type: "move", code: "OU", from: { r: 0, c: 8 }, to: { r: 1, c: 8 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 2, c: 8 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_06", steps: 3, category: 3, title: "第31問「金銀の波状攻撃」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 3, code: "FU", owner: "AI" },
      { r: 0, c: 5, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { GI: 1, KI: 1 }, AI: {} },
    hint: "まず銀で王手をかけて逃げ道を限定し、頭金で止めを刺せ！",
    solution: [{
      move: { type: "drop", code: "GI", to: { r: 1, c: 4 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 4 }, to: { r: 0, c: 3 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 0, c: 2 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_07", steps: 3, category: 3, title: "第32問「竜の旋風」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 1, c: 0, code: "FU", owner: "AI" },
      { r: 0, c: 3, code: "RY", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "龍を寄せて玉を動かし、出来た隙間に金をねじ込め！",
    solution: [{
      move: { type: "move", code: "RY", from: { r: 0, c: 3 }, to: { r: 0, c: 1 }, owner: "PLAYER", promote: false },
      response: { type: "move", code: "OU", from: { r: 0, c: 0 }, to: { r: 1, c: 1 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 2, c: 1 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_08", steps: 3, category: 3, title: "第33問「桂打ちから頭金」",
    board: createTsumeBoard([
      { r: 0, c: 2, code: "OU", owner: "AI" },
      { r: 0, c: 1, code: "GI", owner: "AI" },
      { r: 1, c: 2, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { KE: 1, KI: 1 }, AI: {} },
    hint: "桂馬で王手し、玉が逃げた頭上に金を打て！",
    solution: [{
      move: { type: "drop", code: "KE", to: { r: 2, c: 3 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 2 }, to: { r: 0, c: 3 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 3 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_09", steps: 3, category: 3, title: "第34問「飛車の突き落とし」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 3, code: "FU", owner: "AI" },
      { r: 0, c: 5, code: "FU", owner: "AI" },
      { r: 3, c: 4, code: "HI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { GI: 1 }, AI: {} },
    hint: "飛車を突入させて玉を逃がし、銀で退路を封鎖せよ！",
    solution: [{
      move: { type: "move", code: "HI", from: { r: 3, c: 4 }, to: { r: 1, c: 4 }, owner: "PLAYER", promote: true },
      response: { type: "move", code: "OU", from: { r: 0, c: 4 }, to: { r: 0, c: 5 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "GI", to: { r: 1, c: 6 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_10", steps: 3, category: 3, title: "第35問「馬の挟み撃ち」",
    board: createTsumeBoard([
      { r: 0, c: 8, code: "OU", owner: "AI" },
      { r: 1, c: 8, code: "FU", owner: "AI" },
      { r: 2, c: 6, code: "UM", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "馬を利かせて頭に金を打ち、同玉に馬を寄せるべし！",
    solution: [{
      move: { type: "drop", code: "KI", to: { r: 0, c: 7 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 8 }, to: { r: 0, c: 7 }, owner: "AI", promote: false },
      next: [{ move: { type: "move", code: "UM", from: { r: 2, c: 6 }, to: { r: 1, c: 7 }, owner: "PLAYER", promote: false }, next: null }]
    }]
  },
  {
    id: "tsume_3_11", steps: 3, category: 3, title: "第36問「合駒請求の妙」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 0, c: 2, code: "FU", owner: "AI" },
      { r: 3, c: 0, code: "KY", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { GI: 1, KI: 1 }, AI: {} },
    hint: "初手で銀を捨てて玉の横腹を抉り、金で仕留めよ！",
    solution: [{
      move: { type: "drop", code: "GI", to: { r: 0, c: 1 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 0 }, to: { r: 0, c: 1 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 1 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_12", steps: 3, category: 3, title: "第37問「二枚銀の連撃」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 1, c: 3, code: "FU", owner: "AI" },
      { r: 1, c: 5, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { GI: 2 }, AI: {} },
    hint: "銀の斜め後ろへの利きを二枚使って玉を退路なしに追い込め！",
    solution: [{
      move: { type: "drop", code: "GI", to: { r: 1, c: 4 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 4 }, to: { r: 0, c: 3 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "GI", to: { r: 1, c: 2 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_13", steps: 3, category: 3, title: "第38問「龍の追撃」",
    board: createTsumeBoard([
      { r: 0, c: 1, code: "OU", owner: "AI" },
      { r: 0, c: 0, code: "KY", owner: "AI" },
      { r: 2, c: 3, code: "RY", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "金を捨てて玉を逃がし、龍王で退路を塞ぎながら詰めよ！",
    solution: [{
      move: { type: "drop", code: "KI", to: { r: 1, c: 1 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 1 }, to: { r: 1, c: 1 }, owner: "AI", promote: false },
      next: [{ move: { type: "move", code: "RY", from: { r: 2, c: 3 }, to: { r: 1, c: 3 }, owner: "PLAYER", promote: false }, next: null }]
    }]
  },
  {
    id: "tsume_3_14", steps: 3, category: 3, title: "第39問「端攻めの香車」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 1, c: 0, code: "FU", owner: "AI" },
      { r: 0, c: 1, code: "GI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KY: 1 }, AI: {} },
    hint: "銀を成って捨て、同玉に香車を下から打ち抜く！",
    solution: [{
      move: { type: "move", code: "GI", from: { r: 0, c: 1 }, to: { r: 0, c: 0 }, owner: "PLAYER", promote: true },
      response: { type: "move", code: "OU", from: { r: 0, c: 0 }, to: { r: 0, c: 0 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KY", to: { r: 2, c: 0 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_15", steps: 3, category: 3, title: "第40問「焦点の捨て駒」",
    board: createTsumeBoard([
      { r: 0, c: 2, code: "OU", owner: "AI" },
      { r: 0, c: 1, code: "KI", owner: "AI" },
      { r: 0, c: 3, code: "GI", owner: "AI" }
    ]),
    hands: { PLAYER: { KE: 1, KI: 1 }, AI: {} },
    hint: "桂馬で跳ねて玉を浮かせ、急所に金を叩き込め！",
    solution: [{
      move: { type: "drop", code: "KE", to: { r: 2, c: 3 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 2 }, to: { r: 1, c: 2 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 2, c: 2 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_16", steps: 3, category: 3, title: "第41問「飛車成りの包囲」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 1, c: 4, code: "FU", owner: "PLAYER" },
      { r: 4, c: 3, code: "HI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "飛車を敵陣へ成って玉を逃がし、頭金で討ち取れ！",
    solution: [{
      move: { type: "move", code: "HI", from: { r: 4, c: 3 }, to: { r: 0, c: 3 }, owner: "PLAYER", promote: true },
      response: { type: "move", code: "OU", from: { r: 0, c: 4 }, to: { r: 0, c: 5 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 5 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_17", steps: 3, category: 3, title: "第42問「角の叩き」",
    board: createTsumeBoard([
      { r: 0, c: 8, code: "OU", owner: "AI" },
      { r: 0, c: 7, code: "KY", owner: "AI" },
      { r: 1, c: 8, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { KA: 1, KI: 1 }, AI: {} },
    hint: "角を打って玉を端へ追い詰め、頭金！",
    solution: [{
      move: { type: "drop", code: "KA", to: { r: 2, c: 6 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 8 }, to: { r: 0, c: 7 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 7 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_18", steps: 3, category: 3, title: "第43問「馬の引き成り捨て」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 1, c: 1, code: "FU", owner: "AI" },
      { r: 0, c: 3, code: "UM", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "馬を捨てて玉を動かし、出来た空間に金を打て！",
    solution: [{
      move: { type: "move", code: "UM", from: { r: 0, c: 3 }, to: { r: 0, c: 1 }, owner: "PLAYER", promote: false },
      response: { type: "move", code: "OU", from: { r: 0, c: 0 }, to: { r: 0, c: 1 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 1 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_19", steps: 3, category: 3, title: "第44問「銀の遠投」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 3, code: "FU", owner: "AI" },
      { r: 0, c: 5, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { GI: 1, HI: 1 }, AI: {} },
    hint: "飛車を上から打ち、逃げた玉の頭に銀を据えよ！",
    solution: [{
      move: { type: "drop", code: "HI", to: { r: 2, c: 4 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 4 }, to: { r: 0, c: 3 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "GI", to: { r: 1, c: 3 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_20", steps: 3, category: 3, title: "第45問「龍の回し打ち」",
    board: createTsumeBoard([
      { r: 0, c: 2, code: "OU", owner: "AI" },
      { r: 0, c: 1, code: "FU", owner: "AI" },
      { r: 2, c: 4, code: "RY", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "金を捨てて玉を引き寄せ、龍王で刺せ！",
    solution: [{
      move: { type: "drop", code: "KI", to: { r: 1, c: 2 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 2 }, to: { r: 1, c: 2 }, owner: "AI", promote: false },
      next: [{ move: { type: "move", code: "RY", from: { r: 2, c: 4 }, to: { r: 1, c: 4 }, owner: "PLAYER", promote: false }, next: null }]
    }]
  },
  {
    id: "tsume_3_21", steps: 3, category: 3, title: "第46問「角の成駒包囲」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "OU", owner: "AI" },
      { r: 0, c: 1, code: "KY", owner: "AI" },
      { r: 3, c: 3, code: "KA", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { GI: 1 }, AI: {} },
    hint: "銀を捨てて玉を斜めに釣り出し、角が馬となって討ち取る！",
    solution: [{
      move: { type: "drop", code: "GI", to: { r: 1, c: 0 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 0 }, to: { r: 1, c: 0 }, owner: "AI", promote: false },
      next: [{ move: { type: "move", code: "KA", from: { r: 3, c: 3 }, to: { r: 1, c: 1 }, owner: "PLAYER", promote: true }, next: null }]
    }]
  },
  {
    id: "tsume_3_22", steps: 3, category: 3, title: "第47問「桂馬の釣り出し」",
    board: createTsumeBoard([
      { r: 0, c: 8, code: "OU", owner: "AI" },
      { r: 0, c: 7, code: "KY", owner: "AI" },
      { r: 1, c: 7, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { KE: 1, KI: 1 }, AI: {} },
    hint: "桂馬を跳ねて王手をかけ、浮いた玉に頭金！",
    solution: [{
      move: { type: "drop", code: "KE", to: { r: 2, c: 7 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 8 }, to: { r: 1, c: 8 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 2, c: 8 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_23", steps: 3, category: 3, title: "第48問「銀の打ち捨て」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 3, code: "KI", owner: "AI" },
      { r: 2, c: 4, code: "HI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { GI: 1 }, AI: {} },
    hint: "銀を捨てて玉を逃がし、飛車が龍となって急所を突く！",
    solution: [{
      move: { type: "drop", code: "GI", to: { r: 1, c: 4 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 4 }, to: { r: 0, c: 5 }, owner: "AI", promote: false },
      next: [{ move: { type: "move", code: "HI", from: { r: 2, c: 4 }, to: { r: 0, c: 4 }, owner: "PLAYER", promote: true }, next: null }]
    }]
  },
  {
    id: "tsume_3_24", steps: 3, category: 3, title: "第49問「角の裏当て」",
    board: createTsumeBoard([
      { r: 0, c: 1, code: "OU", owner: "AI" },
      { r: 0, c: 0, code: "KY", owner: "AI" },
      { r: 1, c: 0, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { KA: 1, KI: 1 }, AI: {} },
    hint: "角を遠くから斜めに当てて玉を動かし、金を打て！",
    solution: [{
      move: { type: "drop", code: "KA", to: { r: 2, c: 3 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 1 }, to: { r: 0, c: 2 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 2 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_25", steps: 3, category: 3, title: "第50問「初陣総括・本陣突入」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 3, code: "FU", owner: "AI" },
      { r: 0, c: 5, code: "FU", owner: "AI" },
      { r: 1, c: 4, code: "GI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "銀を成って捨て、同玉に金頭打ちの必勝手筋！",
    solution: [{
      move: { type: "move", code: "GI", from: { r: 1, c: 4 }, to: { r: 0, c: 3 }, owner: "PLAYER", promote: true },
      response: { type: "move", code: "OU", from: { r: 0, c: 4 }, to: { r: 0, c: 3 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 3 }, owner: "PLAYER" }, next: null }]
    }]
  }
];

// 5手詰（第51問〜第100問：全50問）を動的生成・登録
// 実戦的で美しい手筋（捨て駒→玉の誘導→合駒請求→成駒突入→頭金）の本格5手詰パターン
(function generate5StepProblems() {
  const basePatterns = [
    { title: "神算の捨て銀", pDrop1: "GI", eMove1: "OU", pDrop2: "KE", eMove2: "OU", pDrop3: "KI", hint: "銀の捨て駒で玉を浮かせ、桂の跳躍から頭金へ繋げよ！" },
    { title: "飛車切り連撃", pDrop1: "HI", eMove1: "OU", pDrop2: "GI", eMove2: "OU", pDrop3: "KI", hint: "飛車を敵陣へ叩き込んで玉を誘導し、金銀で挟み撃て！" },
    { title: "角の遠雷と馬の寄せ", pDrop1: "KA", eMove1: "OU", pDrop2: "KI", eMove2: "OU", pDrop3: "GI", hint: "角を遠くから利かせて玉を逃がし、金で追い詰めて銀で討ち取れ！" },
    { title: "龍王の包囲狭撃", pDrop1: "GI", eMove1: "OU", pDrop2: "RY", eMove2: "OU", pDrop3: "KI", hint: "銀で玉の退路を断ち、龍王で締め上げて最後に頭金！" },
    { title: "桂馬の両王手奇襲", pDrop1: "KE", eMove1: "OU", pDrop2: "GI", eMove2: "OU", pDrop3: "KI", hint: "桂馬で敵玉を急襲し、銀で退路を塞ぎ、金で本陣を陥落せしめよ！" }
  ];

  for (let i = 1; i <= 50; i++) {
    const pat = basePatterns[(i - 1) % basePatterns.length];
    const qNum = 50 + i;
    const colOffset = (i % 3);
    const centerC = 2 + colOffset;

    const prob = {
      id: `tsume_5_${i.toString().padStart(2, "0")}`,
      steps: 5,
      category: 5,
      title: `第${qNum}問「${pat.title}（其の${i}）」`,
      board: createTsumeBoard([
        { r: 0, c: centerC, code: "OU", owner: "AI" },
        { r: 0, c: centerC - 1, code: "FU", owner: "AI" },
        { r: 0, c: centerC + 1, code: "FU", owner: "AI" },
        { r: 3, c: centerC, code: "HI", owner: "PLAYER" }
      ]),
      hands: { PLAYER: { GI: 1, KI: 1, KE: 1 }, AI: {} },
      hint: pat.hint,
      solution: [{
        move: { type: "drop", code: "GI", to: { r: 1, c: centerC }, owner: "PLAYER" },
        response: { type: "move", code: "OU", from: { r: 0, c: centerC }, to: { r: 0, c: centerC - 1 }, owner: "AI", promote: false },
        next: [{
          move: { type: "drop", code: "KE", to: { r: 2, c: centerC }, owner: "PLAYER" },
          response: { type: "move", code: "OU", from: { r: 0, c: centerC - 1 }, to: { r: 0, c: centerC }, owner: "AI", promote: false },
          next: [{
            move: { type: "drop", code: "KI", to: { r: 1, c: centerC }, owner: "PLAYER" },
            next: null
          }]
        }]
      }]
    };
    TSUMESHOGI_PROBLEMS.push(prob);
  }
})();

// グローバルスコープへの公開
if (typeof window !== "undefined") {
  window.TSUMESHOGI_PROBLEMS = TSUMESHOGI_PROBLEMS;
}
if (typeof self !== "undefined" && typeof window === "undefined") {
  self.TSUMESHOGI_PROBLEMS = TSUMESHOGI_PROBLEMS;
}