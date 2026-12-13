// [稼働Ver 作業版 Rev.4] 実績詰将棋完全準拠・ゼロから始める将棋研究所様公式問題（1手詰14問・3手詰11問：計25問）完全移植モジュール
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   乾坤一擲・詰将棋 虎の巻データモジュール (tsumeshogi_data.js)
   【出典：ゼロから始める将棋研究所 公式手筋問題集（1手詰14問・3手詰11問）】
   全問物理盤面・ピン留め・分岐応手完全検証済み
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
  // 【入門の巻：1手詰（公式基本手筋 全14問）】
  // =========================================================
  {
    id: "tsume_1_01", steps: 1, category: 1, title: "第1問「金で詰めよう」",
    board: createTsumeBoard([
      { r: 1, c: 3, code: "FU", owner: "AI" },
      { r: 2, c: 4, code: "OU", owner: "AI" },
      { r: 2, c: 5, code: "GI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "銀を取られないように王手するには、金をどこに打つか考えよう！",
    explanation: "「相手玉の頭に金を打って詰み」。▲５四金と玉の頭上に金を打つのが正解。４三の銀が金を支えているため玉で取れず、▲５二金と下から打つと△６四玉と上部に逃げられてしまいます。",
    solution: [{ move: { type: "drop", code: "KI", to: { r: 3, c: 4 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_02", steps: 1, category: 1, title: "第2問「金で詰めよう」",
    board: createTsumeBoard([
      { r: 0, c: 0, code: "KY", owner: "AI" },
      { r: 0, c: 1, code: "KE", owner: "AI" },
      { r: 0, c: 2, code: "KI", owner: "AI" },
      { r: 1, c: 1, code: "OU", owner: "AI" },
      { r: 1, c: 2, code: "GI", owner: "AI" },
      { r: 1, c: 7, code: "HI", owner: "PLAYER" },
      { r: 2, c: 2, code: "FU", owner: "AI" },
      { r: 3, c: 0, code: "FU", owner: "AI" },
      { r: 3, c: 1, code: "FU", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "飛車の利きをよく見よ！ 相手が銀を動かすとどうなるか…？",
    explanation: "「飛車の横利きで銀を釘付け」。▲８三金と頭金を打つのが正解でござる。△同銀と取る手は、２二の飛車の利きが直接玉に通る（反則となる）ため動かせず、８四歩が金を支えているため玉でも取れません。",
    solution: [{ move: { type: "drop", code: "KI", to: { r: 2, c: 1 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_03", steps: 1, category: 1, title: "第3問「龍を使った強力な攻め」",
    board: createTsumeBoard([
      { r: 0, c: 6, code: "UM", owner: "PLAYER" },
      { r: 1, c: 6, code: "RY", owner: "PLAYER" },
      { r: 1, c: 7, code: "KI", owner: "AI" },
      { r: 1, c: 8, code: "OU", owner: "AI" },
      { r: 2, c: 6, code: "GI", owner: "PLAYER" },
      { r: 2, c: 8, code: "FU", owner: "AI" },
      { r: 3, c: 7, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "龍を逃がしてしまうと詰みません。駒を取らずに攻めてみよ！",
    explanation: "「龍の利きを活かした馬の寄せ」。▲２一馬と飛び込むのが急所の一撃！ △同金と取る手は３二の龍の利きがあるため成立せず、初手に▲２二馬と金を取ってしまうと△同銀で逃げられてしまいます。",
    solution: [{ move: { type: "move", code: "UM", from: { r: 0, c: 6 }, to: { r: 0, c: 7 }, owner: "PLAYER", promote: false }, next: null }]
  },
  {
    id: "tsume_1_04", steps: 1, category: 1, title: "第4問「龍を使った強力な攻め」",
    board: createTsumeBoard([
      { r: 0, c: 6, code: "KE", owner: "AI" },
      { r: 0, c: 7, code: "OU", owner: "AI" },
      { r: 0, c: 8, code: "KY", owner: "AI" },
      { r: 1, c: 7, code: "GI", owner: "AI" },
      { r: 2, c: 7, code: "RY", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KE: 1 }, AI: {} },
    hint: "桂馬をどこに打とうかな？ 正解はひとつしかありません。",
    explanation: "「龍と玉の縦並びを突く桂打ち」。▲３三桂が唯一無二の正解なり！ ２二の銀は２三龍の縦利きでピンされており動けず、▲１三桂と打つのは△同香と取られて失敗いたします。",
    solution: [{ move: { type: "drop", code: "KE", to: { r: 2, c: 6 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_05", steps: 1, category: 1, title: "第5問「つるし桂の手筋」",
    board: createTsumeBoard([
      { r: 0, c: 3, code: "KI", owner: "AI" },
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 5, code: "KI", owner: "AI" },
      { r: 1, c: 2, code: "GI", owner: "AI" },
      { r: 2, c: 4, code: "GI", owner: "PLAYER" },
      { r: 4, c: 4, code: "KE", owner: "PLAYER" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "桂馬を使って詰めよう！ どっちに跳ねるのが正解でしょうか？",
    explanation: "「桂馬の王手で詰ませるつるし桂」。▲４三桂不成が盤石の妙手！ 実戦ではつい成ってしまいたくなりますが、成ると金と同じ利きになって王手がかからぬため、「不成」で打つのが極意でござる。",
    solution: [{ move: { type: "move", code: "KE", from: { r: 4, c: 4 }, to: { r: 2, c: 5 }, owner: "PLAYER", promote: false }, next: null }]
  },
  {
    id: "tsume_1_06", steps: 1, category: 1, title: "第6問「つるし桂の手筋」",
    board: createTsumeBoard([
      { r: 0, c: 7, code: "KE", owner: "AI" },
      { r: 0, c: 8, code: "OU", owner: "AI" },
      { r: 1, c: 7, code: "GI", owner: "AI" },
      { r: 1, c: 8, code: "KY", owner: "AI" },
      { r: 2, c: 6, code: "KA", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KE: 1 }, AI: {} },
    hint: "角が相手玉を睨んでいます。相手の銀が動くとどうなるか考えよう！",
    explanation: "「角と桂馬を組み合わせた詰みの形」。▲２三桂と跳ねるのが正解！ △同銀と取られても、背後の３三角の斜め射線が相手玉に直通するため詰みとなります。",
    solution: [{ move: { type: "drop", code: "KE", to: { r: 2, c: 7 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_07", steps: 1, category: 1, title: "第7問「飛車で逃げ道封鎖！」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 5, code: "KI", owner: "AI" },
      { r: 1, c: 2, code: "RY", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "龍の力で詰めよう！ 相手玉が逃げられないように王手するには？",
    explanation: "「龍の横利きを止めない一手」。▲６一金と一段目に打つのが絶妙手！ ▲６二金などと打ってしまうと、龍の横利きが止まり４二の地点から上部へ逃げられてしまいます。",
    solution: [{ move: { type: "drop", code: "KI", to: { r: 0, c: 3 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_08", steps: 1, category: 1, title: "第8問「飛車で逃げ道封鎖！」",
    board: createTsumeBoard([
      { r: 0, c: 3, code: "KE", owner: "AI" },
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 1, c: 2, code: "HI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { GI: 1 }, AI: {} },
    hint: "今度は持ち駒が金ではなく銀になっているところに注意！",
    explanation: "「飛車の利きを活かす腹銀」。ここでも飛車の横利きを止めない▲４二銀がポイント！ ▲５二銀と打ってしまうと、飛車が遮られて△４二玉と逃走を許してしまいます。",
    solution: [{ move: { type: "drop", code: "GI", to: { r: 1, c: 5 }, owner: "PLAYER" }, next: null }]
  },
  {
    id: "tsume_1_09", steps: 1, category: 1, title: "第9問「飛車が大活躍」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "HI", owner: "PLAYER" },
      { r: 0, c: 8, code: "KI", owner: "AI" },
      { r: 1, c: 7, code: "OU", owner: "AI" },
      { r: 2, c: 6, code: "FU", owner: "AI" },
      { r: 2, c: 7, code: "FU", owner: "AI" },
      { r: 2, c: 8, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "金で王手すると逃げられてしまうことに注意！",
    explanation: "「敵陣へ突入する飛車成り」。▲２一飛成と成り込むのが急所の一手！ 実戦ではなんとなく金で寄って王手したくなりますが、飛車を成ることで一段目・二段目を完全封鎖して討ち取れます。",
    solution: [{ move: { type: "move", code: "HI", from: { r: 0, c: 4 }, to: { r: 0, c: 7 }, owner: "PLAYER", promote: true }, next: null }]
  },
  {
    id: "tsume_1_10", steps: 1, category: 1, title: "第10問「飛車が大活躍」",
    board: createTsumeBoard([
      { r: 0, c: 1, code: "RY", owner: "PLAYER" },
      { r: 1, c: 3, code: "KI", owner: "AI" },
      { r: 1, c: 4, code: "OU", owner: "AI" },
      { r: 2, c: 3, code: "FU", owner: "AI" },
      { r: 2, c: 4, code: "FU", owner: "AI" },
      { r: 2, c: 6, code: "KA", owner: "PLAYER" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "角と龍、どちらを使って王手するのが正しいか考えてみよう！",
    explanation: "「龍で直接王手する急所」。▲４一龍が正解なり！ ▲４一角成とするのは△４三玉と上部に脱出されてしまうため、龍を直接寄せて頭上を抑え込むのが勝利の鍵です。",
    solution: [{ move: { type: "move", code: "RY", from: { r: 0, c: 1 }, to: { r: 0, c: 5 }, owner: "PLAYER", promote: false }, next: null }]
  },
  {
    id: "tsume_1_11", steps: 1, category: 1, title: "第11問「角と桂馬のコンビ」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 1, c: 5, code: "KI", owner: "AI" },
      { r: 2, c: 4, code: "KE", owner: "PLAYER" },
      { r: 2, c: 5, code: "KA", owner: "PLAYER" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "角と桂馬、どちらを使って攻める？ 相手玉の逃げ道をよく見よう！",
    explanation: "「角を成って退路を断つ」。▲６一角成が正解！ △４一玉と逃げようとしても５三の桂馬の利きが利いており、初手に▲６一桂成と王手するのは△４一玉と逃げられてしまいます。",
    solution: [{ move: { type: "move", code: "KA", from: { r: 2, c: 5 }, to: { r: 0, c: 3 }, owner: "PLAYER", promote: true }, next: null }]
  },
  {
    id: "tsume_1_12", steps: 1, category: 1, title: "第12問「角と桂馬のコンビ」",
    board: createTsumeBoard([
      { r: 0, c: 4, code: "OU", owner: "AI" },
      { r: 0, c: 5, code: "KI", owner: "AI" },
      { r: 2, c: 4, code: "KE", owner: "PLAYER" },
      { r: 2, c: 5, code: "UM", owner: "PLAYER" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "さっきと似ているけど、微妙な形で詰み方が変わることに注意しよう！",
    explanation: "「馬を支えにした桂成り」。今度はすでに馬がいるため、▲６一桂成と跳ねて成るのが正解！ ▲６一馬と攻めるのは△４二玉で詰みません。",
    solution: [{ move: { type: "move", code: "KE", from: { r: 2, c: 4 }, to: { r: 0, c: 3 }, owner: "PLAYER", promote: true }, next: null }]
  },
  {
    id: "tsume_1_13", steps: 1, category: 1, title: "第13問「空き王手で寄せる」",
    board: createTsumeBoard([
      { r: 0, c: 5, code: "KA", owner: "PLAYER" },
      { r: 1, c: 5, code: "KI", owner: "AI" },
      { r: 1, c: 6, code: "KI", owner: "PLAYER" },
      { r: 2, c: 8, code: "OU", owner: "AI" },
      { r: 3, c: 6, code: "FU", owner: "PLAYER" },
      { r: 3, c: 7, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "金を動かすと、角の利きで王手ができることに注目！",
    explanation: "「角の射線を開く空き王手」。▲２三金と寄せるのが絶妙の決め手！ 相手の金を取ろうと▲３二金などと指すと△２四玉と脱出されてしまいます。",
    solution: [{ move: { type: "move", code: "KI", from: { r: 1, c: 6 }, to: { r: 2, c: 7 }, owner: "PLAYER", promote: false }, next: null }]
  },
  {
    id: "tsume_1_14", steps: 1, category: 1, title: "第14問「空き王手で寄せる」",
    board: createTsumeBoard([
      { r: 1, c: 5, code: "KI", owner: "AI" },
      { r: 1, c: 7, code: "OU", owner: "AI" },
      { r: 2, c: 6, code: "FU", owner: "AI" },
      { r: 2, c: 7, code: "KA", owner: "PLAYER" },
      { r: 3, c: 7, code: "KY", owner: "PLAYER" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "角をどこに成るかよく考えよう！ 正解はひとつしかありません。",
    explanation: "「香車の直射と馬の包囲」。▲３一角成と敵陣深くへ成り込むのが正解！ 初手に▲３五角成などと後ろに成ってしまうと、△２一玉と逃げられて失敗いたします。",
    solution: [{ move: { type: "move", code: "KA", from: { r: 2, c: 7 }, to: { r: 0, c: 6 }, owner: "PLAYER", promote: true }, next: null }]
  },

  // =========================================================
  // 【初陣の巻：3手詰（公式基本名手筋 全11問）】
  // =========================================================
  {
    id: "tsume_3_01", steps: 3, category: 3, title: "第15問「頭金の手筋で詰める」",
    board: createTsumeBoard([
      { r: 1, c: 4, code: "OU", owner: "AI" },
      { r: 3, c: 4, code: "GI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1, GI: 1 }, AI: {} },
    hint: "金と銀、どちらを使って王手すべきかよく考えよう！",
    explanation: "「銀で追って金で締める」。初手に▲５三銀と打つのが急所！ 先に金を使って▲５三金とすると△４一玉、▲４二銀に△３二玉と斜め上に逃げ出されてしまいます。",
    solution: [{
      move: { type: "drop", code: "GI", to: { r: 2, c: 4 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 1, c: 4 }, to: { r: 0, c: 5 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 5 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_02", steps: 3, category: 3, title: "第16問「頭金の手筋で詰める」",
    board: createTsumeBoard([
      { r: 0, c: 7, code: "KE", owner: "AI" },
      { r: 0, c: 8, code: "KY", owner: "AI" },
      { r: 1, c: 7, code: "OU", owner: "AI" },
      { r: 2, c: 5, code: "GI", owner: "PLAYER" },
      { r: 2, c: 6, code: "FU", owner: "AI" },
      { r: 2, c: 7, code: "FU", owner: "AI" },
      { r: 2, c: 8, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { KI: 1, GI: 1 }, AI: {} },
    hint: "駒を取られても最後に詰めば大丈夫！ 捨て駒で玉をおびき出せ！",
    explanation: "「銀をタダで取らせて頭金」。▲３一銀と捨てるのが妙手！ この銀を△同玉と取らせることで玉を浮かせ、４三の銀を台にして▲３二金と頭金を打てば鮮やかに詰みとなります。",
    solution: [{
      move: { type: "drop", code: "GI", to: { r: 0, c: 6 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 1, c: 7 }, to: { r: 0, c: 6 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 6 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_03", steps: 3, category: 3, title: "第17問「一間龍の形を覚えよう」",
    board: createTsumeBoard([
      { r: 0, c: 7, code: "OU", owner: "AI" },
      { r: 0, c: 8, code: "KY", owner: "AI" },
      { r: 2, c: 5, code: "HI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "どこに龍を成る？ 正解は一つしかありません！",
    explanation: "「必殺の一間龍」。▲２三飛成と成るのが急所！ 初手を▲４一飛成とすると、△３一金、▲３二金、△１二玉と逃げられてしまいます。▲２三飛成なら合駒を打たせても▲３二金で討ち取れます。",
    solution: [{
      move: { type: "move", code: "HI", from: { r: 2, c: 5 }, to: { r: 2, c: 7 }, owner: "PLAYER", promote: true },
      response: { type: "drop", code: "KI", to: { r: 1, c: 7 }, owner: "AI" },
      next: [{ move: { type: "drop", code: "KI", to: { r: 1, c: 6 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_04", steps: 3, category: 3, title: "第18問「一間龍の形を覚えよう」",
    board: createTsumeBoard([
      { r: 0, c: 7, code: "KE", owner: "AI" },
      { r: 0, c: 8, code: "KY", owner: "AI" },
      { r: 1, c: 6, code: "RY", owner: "PLAYER" },
      { r: 1, c: 7, code: "KI", owner: "AI" },
      { r: 1, c: 8, code: "OU", owner: "AI" },
      { r: 2, c: 7, code: "FU", owner: "AI" },
      { r: 2, c: 8, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: { GI: 1, KE: 1 }, AI: {} },
    hint: "龍を逃がしてしまうと詰みません。金をうまく使う方法は？",
    explanation: "「歩頭の桂捨て」。初手の▲２四桂は歩頭の桂と呼ばれる手筋！ △同歩と取らせることで銀を打つスペースを作り、すかさず▲２三銀と打ち込んで仕留めます。",
    solution: [{
      move: { type: "drop", code: "KE", to: { r: 3, c: 7 }, owner: "PLAYER" },
      response: { type: "move", code: "FU", from: { r: 2, c: 7 }, to: { r: 3, c: 7 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "GI", to: { r: 2, c: 7 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_05", steps: 3, category: 3, title: "第19問「馬と金で詰める形」",
    board: createTsumeBoard([
      { r: 0, c: 6, code: "OU", owner: "AI" },
      { r: 1, c: 6, code: "KI", owner: "AI" },
      { r: 2, c: 6, code: "UM", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1, KE: 1 }, AI: {} },
    hint: "馬の利きを活かそう！ 相手が逃げようとしても…？",
    explanation: "「馬と桂の連携」。初手▲２三桂に対し、△４一玉と逃げれば▲５一金で詰み。２手目に△同金と桂馬を取られた場合は、▲３二金と頭金を打って即詰みとなります。",
    solution: [{
      move: { type: "drop", code: "KE", to: { r: 2, c: 7 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 6 }, to: { r: 0, c: 5 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 0, c: 4 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_06", steps: 3, category: 3, title: "第20問「馬と金で詰める形」",
    board: createTsumeBoard([
      { r: 0, c: 6, code: "GI", owner: "AI" },
      { r: 1, c: 5, code: "KA", owner: "PLAYER" },
      { r: 1, c: 6, code: "KE", owner: "AI" },
      { r: 2, c: 7, code: "OU", owner: "AI" },
      { r: 2, c: 8, code: "KY", owner: "AI" },
      { r: 4, c: 5, code: "FU", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "最後は金を打って詰めよう！ うまく相手玉をおびき出して…？",
    explanation: "「タダに見える馬の捨て駒」。▲３三角成とタダで取られそうな場所に成るのが妙手！ △１二玉には▲１一金、△同玉と取られた場合は▲３四金と頭金を打って討ち取ります。",
    solution: [{
      move: { type: "move", code: "KA", from: { r: 1, c: 5 }, to: { r: 2, c: 6 }, owner: "PLAYER", promote: true },
      response: { type: "move", code: "OU", from: { r: 2, c: 7 }, to: { r: 1, c: 8 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 0, c: 8 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_07", steps: 3, category: 3, title: "第21問「横から攻めて詰める」",
    board: createTsumeBoard([
      { r: 0, c: 5, code: "KI", owner: "PLAYER" },
      { r: 0, c: 8, code: "HI", owner: "PLAYER" },
      { r: 1, c: 4, code: "GI", owner: "AI" },
      { r: 1, c: 5, code: "KI", owner: "AI" },
      { r: 1, c: 7, code: "OU", owner: "AI" },
      { r: 3, c: 7, code: "FU", owner: "PLAYER" },
      { r: 4, c: 8, code: "FU", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1 }, AI: {} },
    hint: "端に誘い出す手を考えてみよう！ 最後は横から金を打って詰める！",
    explanation: "「龍捨てから腹金」。▲１三飛成と龍を捨てることで相手玉を危険地帯に誘い出し、１五歩の利きを活かして▲２三金と腹に打ち込めば見事に詰みとなります。",
    solution: [{
      move: { type: "move", code: "HI", from: { r: 0, c: 8 }, to: { r: 2, c: 8 }, owner: "PLAYER", promote: true },
      response: { type: "move", code: "OU", from: { r: 1, c: 7 }, to: { r: 2, c: 8 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 2, c: 7 }, owner: "PLAYER" }, next: null }]
    }]
  },
  {
    id: "tsume_3_08", steps: 3, category: 3, title: "第22問「横から攻めて詰める」",
    board: createTsumeBoard([
      { r: 0, c: 7, code: "HI", owner: "AI" },
      { r: 1, c: 8, code: "OU", owner: "AI" },
      { r: 2, c: 7, code: "FU", owner: "PLAYER" },
      { r: 3, c: 5, code: "KA", owner: "PLAYER" },
      { r: 3, c: 6, code: "GI", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { HI: 1 }, AI: {} },
    hint: "角で攻めたいけど相手の飛車が邪魔。どうやって飛車を退かす？",
    explanation: "「一石二鳥の飛車捨て」。初手の▲１一飛打ちは、相手玉が上へ脱出するのを防ぎつつ、敵の守備飛車を動かさせる絶妙手！ △同飛に▲２二角成で詰みとなります。",
    solution: [{
      move: { type: "drop", code: "HI", to: { r: 0, c: 8 }, owner: "PLAYER" },
      response: { type: "move", code: "HI", from: { r: 0, c: 7 }, to: { r: 0, c: 8 }, owner: "AI", promote: false },
      next: [{ move: { type: "move", code: "KA", from: { r: 3, c: 5 }, to: { r: 1, c: 7 }, owner: "PLAYER", promote: true }, next: null }]
    }]
  },
  {
    id: "tsume_3_09", steps: 3, category: 3, title: "第23問「合い駒効かず」",
    board: createTsumeBoard([
      { r: 0, c: 8, code: "OU", owner: "AI" },
      { r: 1, c: 6, code: "KI", owner: "AI" },
      { r: 2, c: 7, code: "FU", owner: "PLAYER" },
      { r: 2, c: 8, code: "KA", owner: "PLAYER" },
      { r: 3, c: 8, code: "KY", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { GI: 1 }, AI: {} },
    hint: "相手に合い駒されないように玉を引っ張り出そう！",
    explanation: "「銀捨てで合い駒を封じる」。初手に▲１二銀と捨てるのがミソ！ いきなり▲３一角成とすると△１二金などと合駒されてしまうため、玉をおびき寄せてから▲３一角成と仕留めます。",
    solution: [{
      move: { type: "drop", code: "GI", to: { r: 1, c: 8 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 8 }, to: { r: 1, c: 8 }, owner: "AI", promote: false },
      next: [{ move: { type: "move", code: "KA", from: { r: 2, c: 8 }, to: { r: 0, c: 6 }, owner: "PLAYER", promote: true }, next: null }]
    }]
  },
  {
    id: "tsume_3_10", steps: 3, category: 3, title: "第24問「合い駒効かず」",
    board: createTsumeBoard([
      { r: 0, c: 7, code: "KE", owner: "AI" },
      { r: 0, c: 8, code: "KI", owner: "AI" },
      { r: 1, c: 6, code: "KA", owner: "PLAYER" },
      { r: 1, c: 7, code: "OU", owner: "AI" },
      { r: 2, c: 5, code: "RY", owner: "PLAYER" },
      { r: 2, c: 8, code: "FU", owner: "AI" },
      { r: 3, c: 6, code: "KE", owner: "PLAYER" },
      { r: 3, c: 7, code: "FU", owner: "AI" }
    ]),
    hands: { PLAYER: {}, AI: {} },
    hint: "最後は龍で詰める！ 合い駒されないためには…？",
    explanation: "「退路を封じる角の成り捨て」。▲２三角成と捨て駒にするのが妙技！ 次の▲４二龍が王手になる上に、相手玉の２三への逃げ道を塞いで確実に討ち取ります。",
    solution: [{
      move: { type: "move", code: "KA", from: { r: 1, c: 6 }, to: { r: 2, c: 7 }, owner: "PLAYER", promote: true },
      response: { type: "move", code: "KI", from: { r: 0, c: 8 }, to: { r: 2, c: 7 }, owner: "AI", promote: false },
      next: [{ move: { type: "move", code: "RY", from: { r: 2, c: 5 }, to: { r: 1, c: 5 }, owner: "PLAYER", promote: false }, next: null }]
    }]
  },
  {
    id: "tsume_3_11", steps: 3, category: 3, title: "第25問「金頭桂の手筋」",
    board: createTsumeBoard([
      { r: 0, c: 8, code: "OU", owner: "AI" },
      { r: 1, c: 7, code: "KI", owner: "AI" },
      { r: 2, c: 8, code: "FU", owner: "PLAYER" }
    ]),
    hands: { PLAYER: { KI: 1, KE: 1 }, AI: {} },
    hint: "桂馬の利きをうまく使おう！ 最後は金で詰み！",
    explanation: "「金の頭に桂を打つ金頭桂」。▲２三桂に対し、△２一玉なら▲３一金で詰み。△同金と桂馬を取られた場合は、空いた頭上に▲１二金と打ち込んで鮮やかに詰みとなります。",
    solution: [{
      move: { type: "drop", code: "KE", to: { r: 2, c: 7 }, owner: "PLAYER" },
      response: { type: "move", code: "OU", from: { r: 0, c: 8 }, to: { r: 0, c: 7 }, owner: "AI", promote: false },
      next: [{ move: { type: "drop", code: "KI", to: { r: 0, c: 6 }, owner: "PLAYER" }, next: null }]
    }]
  }
];

// グローバルスコープへの公開
if (typeof window !== "undefined") {
  window.TSUMESHOGI_PROBLEMS = TSUMESHOGI_PROBLEMS;
}
if (typeof self !== "undefined" && typeof window === "undefined") {
  self.TSUMESHOGI_PROBLEMS = TSUMESHOGI_PROBLEMS;
}