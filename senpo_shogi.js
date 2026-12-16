// [稼働Ver 作業版 Rev.12] 駒台プレート対局画面完全同期（board-hand-dock）・BGM紫小判札連動配備版
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   天下統一・戦法絵巻 統合モジュール (senpo_shogi.js)
   【定跡データ辞書 ＆ 戦法道場進行 ＆ 軍師兵法伝授・Gemini問答エンジン】
   ========================================================= */

/* =========================================================
   零、戦法・将棋用語の兵法手引辞書（SSOT）
   ========================================================= */
const SENPO_GLOSSARY_DICT = {
  '棒銀': {
    term: '棒銀（ぼうぎん）',
    ruby: 'ぼうぎん',
    summary: '銀将を棒のように真っ直ぐ敵陣へ突き進ませる、最も歴史が古く破壊力抜群の王道攻めじゃ！',
    detail: '銀を歩の後ろから前線へと繰り出し、端（1五）を経由して歩と協力し、2筋を真っ向から突破する戦法。単純明快ながら防ぐのが難しく、プロ公式戦でも愛用される基本にして最強の攻め技にござる。'
  },
  '角道': {
    term: '角道（かくみち）',
    ruby: 'かくみち',
    summary: '角行がナナメ四方に睨みを利かせるための射線（通り道）のことじゃ。',
    detail: '初手で▲7六歩（後手なら△3四歩）を突くことで角の前の道が開き、敵陣の角や銀を直接牽制できるようになる。将棋の戦いはこの「角道を開けるか、止めるか」から始まるのじゃ。'
  },
  '受ける手': {
    term: '受ける手（うけるて）',
    ruby: 'うけるて',
    summary: '相手の攻めや狙いに対して、守りを固めて先手を防ぐ手のことを指すぞ。',
    detail: '相手が飛車先の歩を伸ばしてきた時、放っておくとそのまま突破されてしまう。角を上がって歩の頭を守る（△3三角など）ように、相手の狙いを未然に防ぐ手を「受ける」「受ける手」と呼ぶのじゃ。'
  },
  '早繰り銀': {
    term: '早繰り銀（はやぐりぎん）',
    ruby: 'はやぐりぎん',
    summary: '銀を自陣中央からジグザグと電光石火の速さで前線へ繰り出す強襲戦法！',
    detail: 'まず▲4六歩と突いて銀の進路を空け、3八〜4七〜3六と相手が陣形を整え終わる前に銀を急行させる。相手の飛車先や中央に強烈なプレッシャーをかけ、速攻で主導権を握る機動戦術じゃ。'
  },
  '相掛かり': {
    term: '相掛かり（あいがかり）',
    ruby: 'あいがかり',
    summary: '互いに飛車先の歩を真っ直ぐ突き合い、激しく攻め合う空中戦の定跡！',
    detail: '居飛車同士の戦いで、互いに角道を止めたまま飛車先を突き進める。歩を交換して持ち駒を増やし、玉の薄い序盤から緊迫した斬り合いが繰り広げられるスリリングな戦法じゃ。'
  },
  '四間飛車': {
    term: '四間飛車（しけんびしゃ）',
    ruby: 'しけんびしゃ',
    summary: '飛車を左から4番目の筋（先手なら6筋）に振り、鉄壁の守りと反撃を狙う万能陣！',
    detail: '振り飛車の代表格。角道をしっかり閉じて相手の角交換を防ぎ、玉を美濃囲いに堅く囲ってから、6筋・7筋から敵陣を豪快に捌いてカウンターを狙う、攻守のバランスに最も優れた陣形じゃ。'
  },
  '美濃囲い': {
    term: '美濃囲い（みのがこい）',
    ruby: 'みのがこい',
    summary: '振り飛車の代名詞！ わずか数手で金銀三枚が玉をガッチリ守る快速の堅城。',
    detail: '玉を右下（先手なら2八や3九）に移動させ、金と銀でスクラムを組む囲い。手数がかからず素早く完成し、横からの攻めに対して無類の強さを誇るぞ。'
  },
  'ゴキゲン中飛車': {
    term: 'ゴキゲン中飛車（ごきげんなかびしゃ）',
    ruby: 'ごきげんなかびしゃ',
    summary: '角道を止めずに飛車を盤上ド真ん中（5筋）へ据える、現代的な超攻撃型戦法！',
    detail: '角を自由に働かせつつ、中央の歩を前進させて戦場を中央に持ち込む。近藤正和九段が考案し、豪快で積極的な攻めが指していて「ゴキゲン（愉快）」になることから名付けられた名陣じゃ。'
  },
  '三間飛車': {
    term: '三間飛車（さんけんびしゃ）',
    ruby: 'さんけんびしゃ',
    summary: '飛車を左から3番目の筋（7筋）に構え、軽快な捌きと猛攻を繰り出す奇襲・名陣！',
    detail: '石田流をはじめとする攻撃的な展開が得意な戦法。7筋の歩を伸ばして飛車を浮かせ（浮き飛車）、角と桂馬を連携させて敵陣の薄い急所を一気に食い破る切れ味鋭い兵法じゃ。'
  },
  '千鳥に歩け': {
    term: '銀は千鳥に歩け（ぎんはちどりにあるけ）',
    ruby: 'ぎんはちどりにあるけ',
    summary: '将棋の格言。銀将は前に真っ直ぐよりも、斜めにジグザグ進むのが急所！',
    detail: '銀は斜め後ろにも引ける柔軟な駒。真っ直ぐ進むと後退できなくなるが、斜め前・斜め後ろを駆使して「千鳥（ジグザグ）」に動かすことで、攻めにも守りにも変幻自在に活躍できるのじゃ。'
  },
  '突き捨て': {
    term: '突き捨ての歩（つきすてのふ）',
    ruby: 'つきすてのふ',
    summary: '相手に取られることを承知で歩を突っ込ませ、相手の陣形を崩す高等手筋！',
    detail: 'タダで歩を渡すように見えるが、相手がその歩を取った瞬間にマスが空き、そこへ自分の銀や飛車が突入できるようになる。敵の防壁に風穴を開ける決死の先鋒じゃ！'
  }
};

/* =========================================================
   一、戦法定跡データ辞書（単一情報源：SSOT・全移動物理完全合法版）
   将棋盤座標マッピング：
   筋（列 c）: 9筋=0, 8筋=1, 7筋=2, 6筋=3, 5筋=4, 4筋=5, 3筋=6, 2筋=7, 1筋=8
   段（行 r）: 一段=0, 二段=1, 三段=2, 四段=3, 五段=4, 六段=5, 七段=6, 八段=7, 九段=8
   ========================================================= */
const SENPO_TACTICS_DATA = [
  /* ---------------------------------------------------------
     【居飛車・王道陣】
     --------------------------------------------------------- */
  {
    id: 'senpo_bogin',
    name: '真田の赤備え・原始棒銀',
    category: 'ibisha',
    warlordId: 'sanada',
    difficulty: 1,
    desc: '歩と銀が一直線に2筋を電撃強襲！ 敵陣の防壁を粉砕する王道攻め。',
    aim: '銀を２七から２六、１五へと進出させ、歩と協力して敵陣を突破する！',
    castleInfo: '【相性の良い囲い】カニ囲い・舟囲い。攻め足が速いため玉を深く囲う時間はなく、金銀を横に並べたカニ囲いや数手で組める舟囲いが王道じゃ。',
    keyTerm: '棒銀',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 7 }, to: { r: 5, c: 7 }, code: 'FU' }, // 1.▲2六歩
        guideText: 'まずは飛車の前の歩を進め、敵陣突破の道を切り開くのじゃ！',
        reason: '飛車は前方にどこまでも突き進める最強の攻め駒。その頭の歩を突いておくことで、飛車がいつでも敵陣へ直通できる発射台を作るのじゃ。',
        point: '初手は飛車先の歩を突いて敵陣2筋に圧力をかけ、突破の足掛かりを作るのが居飛車の第一歩じゃ。',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // 2.△3四歩
        enemyComment: '相手は△3四歩と角道を開けて参ったな。構わず飛車先を伸ばすべし！'
      },
      {
        player: { type: 'move', from: { r: 5, c: 7 }, to: { r: 4, c: 7 }, code: 'FU' }, // 3.▲2五歩
        guideText: '飛車先を伸ばし、相手に受ける手を強要するのじゃ！',
        reason: 'さらに歩を進めて敵陣の間合いに踏み込む！ 相手が何もしなければ次に▲2四歩と突っ込まれて決壊するため、相手に守りを強要できる一手じゃ。',
        point: '先手を取って歩を伸ばし、相手に角で受けさせる（△3三角）ことで相手の自由な展開を制限するぞ。',
        enemyReply: { type: 'move', from: { r: 1, c: 7 }, to: { r: 2, c: 6 }, code: 'KA' }, // 4.△3三角 (敵2二角が3三へ)
        enemyComment: '相手は△3三角と受けてきた。ここで我が軍の銀を出陣させるぞ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 6 }, code: 'GI' }, // 5.▲3八銀 (自3九銀が3八へ)
        guideText: '「銀は千鳥に歩け」。まずは銀を3八へ繰り出すべし！',
        reason: '銀を前線へ運ぶ第一歩！ 「銀は千鳥（斜め）に歩け」の格言通り、まず斜め前の3八へ進めることで、次に2七へ繰り出す進軍ルートを作るのじゃ。',
        point: '格言「銀は千鳥に歩け」。銀将は斜め前・斜め後ろへ自在に動かせるため、まず斜めに滑り込ませるのが要訣じゃ。',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // 6.△8四歩
        enemyComment: '敵も飛車先を伸ばしてきたが、我が攻め足の方が一歩速い！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 6 }, to: { r: 6, c: 7 }, code: 'GI' }, // 7.▲2七銀 (3八銀が2七へ)
        guideText: '銀を２七へ進め、棒銀の進軍ルートに乗せるのじゃ！',
        reason: '▲2七銀！ 歩を突いたことで空いた2七のマスへ銀を滑り込ませる。これで棒銀の槍先がセットされ、いよいよ突撃体制に入るぞ！',
        point: '飛車の頭の歩を突いた空間（2七）へ銀を据える！ これぞ棒銀特有の発射台セットじゃ。',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // 8.△8五歩
        enemyComment: '相手も8筋を進めてきた。恐れず銀を2六へと押し上げよ！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 7 }, to: { r: 5, c: 7 }, code: 'GI' }, // 9.▲2六銀 (2七銀が2六へ)
        guideText: '銀を２六へ押し上げ、仕掛けの準備を整えるのじゃ！',
        reason: '銀を2六へ押し上げる！ 飛車・銀・歩が連携し、次に端（1五）へ跳び出す準備を整える一手じゃ！',
        point: '銀を前進させて歩と並べる。相手の陣形にプレッシャーをかけ、端攻めの間合いを計るぞ。',
        enemyReply: { type: 'move', from: { r: 2, c: 5 }, to: { r: 3, c: 5 }, code: 'FU' }, // 10.△4四歩
        enemyComment: '相手は△4四歩と角の退路を作った。いざ、銀を端（1五）へ跳び出せ！'
      },
      {
        player: { type: 'move', from: { r: 5, c: 7 }, to: { r: 4, c: 8 }, code: 'GI' }, // 11.▲1五銀 (2六銀が1五へ斜め前進)
        guideText: '▲１五銀！ 銀を端へ繰り出し、２四への突入間合いを確保せよ！',
        reason: '【棒銀の急所・端銀】銀を1五へ繰り出す！ これにより2六から斜め前の1五へ進出し、次に２四へ斜め前に飛び込む突撃態勢が完全に整ったのじゃ！',
        point: '【棒銀の秘伝・端銀】真っ直ぐ進むと相手の歩にぶつかるが、端（1五）に避けてから2四へ斜めに飛び込むのが棒銀の極意じゃ！',
        enemyReply: { type: 'move', from: { r: 0, c: 2 }, to: { r: 1, c: 3 }, code: 'GI' }, // 12.△6二銀
        enemyComment: '相手が陣形を整えてきた。ここが決断の刻、2筋の歩を突き捨てよ！'
      },
      {
        player: { type: 'move', from: { r: 4, c: 7 }, to: { r: 3, c: 7 }, code: 'FU' }, // 13.▲2四歩 (突き捨て)
        guideText: '天下分水嶺の一撃！ ▲２四歩の突き捨て！ 敵の防壁を真っ向粉砕せよ！',
        reason: '【突き捨ての手筋】タダで取られるように見えるが、相手が△同歩と取ればマスが空き、1五の銀が2四へ突撃できるようになる！ 防壁に風穴を開ける一撃じゃ！',
        point: '【手筋・突き捨ての歩】タダで歩を取らせて相手の陣形を乱し、空いたマスに自軍の強力な銀を突入させる高等手筋じゃ！',
        enemyReply: { type: 'move', from: { r: 2, c: 7 }, to: { r: 3, c: 7 }, code: 'FU', isCap: true }, // 14.△同歩
        enemyComment: '相手が△同歩と取ったところ！ 迷わず1五の銀で▲２四同銀と踏み込むのじゃ！'
      },
      {
        player: { type: 'move', from: { r: 4, c: 8 }, to: { r: 3, c: 7 }, code: 'GI', isCap: true }, // 15.▲2四同銀 (1五銀が2四へ斜め突撃)
        guideText: '▲２四同銀！ 迷わず敵の歩を討ち取り、敵陣へ赤備え突入じゃ！',
        reason: '1五の銀が2四へ突入！ 相手の防壁を突破し、次に▲2三銀成や▲1三銀成で敵陣完全崩壊が確定。これぞ原始棒銀の必勝急所じゃ！',
        point: '【突破確定】2四の歩を取って銀が敵陣直前に到達！ 次に成銀を作れば敵陣は粉砕、棒銀の完全成功じゃ！',
        enemyReply: null,
        enemyComment: '天晴れ！ 敵の銀角を釘付けにし、飛車突破が確定いたし候！'
      }
    ]
  },
  {
    id: 'senpo_hayaguri',
    name: '本多忠勝・早繰り銀の陣',
    category: 'ibisha',
    warlordId: 'tadakatsu',
    difficulty: 2,
    desc: '無傷の猛将が魅せる鋭利な機動戦。銀を中央から繰り出し先制攻撃。',
    aim: '銀を4六歩〜3八〜4七〜3六と素早く前線へ運び、相手の布陣が完成する前に仕掛ける！',
    castleInfo: '【相性の良い囲い】中住まい・カニ囲い。銀が自陣中央（4七）を通過するため、玉を中央付近（5八や5九）で安定させて素早くバランスを取るのが急所じゃ。',
    keyTerm: '早繰り銀',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 7 }, to: { r: 5, c: 7 }, code: 'FU' }, // 1.▲2六歩
        guideText: 'まずは飛車先の歩を突いて間合いを詰めるべし！',
        reason: '居飛車の基本。敵陣2筋に圧力をかけ、相手がどう陣形を組むか様子を伺うのじゃ。',
        point: '飛車先を伸ばすことで、居飛車の意思表示をしつつ相手の陣形を牽制するぞ。',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // 2.△8四歩
        enemyComment: '相手も相掛かり・居飛車の構え。機先を制して角道を開けよ！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // 3.▲7六歩
        guideText: '▲７六歩！ 角道を開き、盤上全域に睨みを利かせるのじゃ！',
        reason: '角道を開けることで、斜めからの攻めと守りを同時に確立する。相手の8筋の歩が進んできても、角の利きで守る準備になるぞ。',
        point: '角道を開けることで、角の睨みを利かせながら中央の駒を進めやすくする。',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // 4.△8五歩
        enemyComment: '相手が8筋を伸ばしてきた。銀の進路を切り開くため、4筋の歩を突け！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 5 }, to: { r: 5, c: 5 }, code: 'FU' }, // 5.▲4六歩
        guideText: '▲４六歩！ 銀が進出するための足場（4七マス）を空けるのじゃ！',
        reason: '【早繰り銀の絶対要訣】4七の歩を4六へ突く！ これにより自陣の4七マスが綺麗に空き、3八の銀が4七へスムーズに跳び出せるようになるのじゃ！',
        point: '【早繰り銀の跳躍台】4筋の歩を1歩突くことで、銀が中央（4七）を駆け抜ける高速道路が開通するのじゃ！',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // 6.△3四歩
        enemyComment: '相手も角道を開けてきた。いざ、銀を3八へ繰り出せ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 6 }, code: 'GI' }, // 7.▲3八銀
        guideText: '早繰り銀の初動！ 銀を3八へと滑り込ませよ！',
        reason: '早繰り銀の第一歩。端に寄らず、中央から機動力を活かして前進させるための準備じゃ。',
        point: '銀を3八に上がって、次に空いた4七へ進軍させる態勢をとる。',
        enemyReply: { type: 'move', from: { r: 0, c: 2 }, to: { r: 1, c: 3 }, code: 'GI' }, // 8.△6二銀
        enemyComment: '敵が陣形を整える前に、空いた4七へ銀を進軍させよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 6 }, to: { r: 6, c: 5 }, code: 'GI' }, // 9.▲4七銀
        guideText: '▲４七銀！ 空いた４七へ銀を滑り込ませ、中央を厚くせよ！',
        reason: '▲4七銀！ 先ほど突いた歩のおかげで、銀がスムーズに4七へ進出！ これで自陣の中央を固めつつ、次に3六へ跳び出すスプリングが完成したぞ！',
        point: '自陣中央の4七に銀を据えることで、相手の中央突破を防ぎつつ前線への跳躍準備が整う。',
        enemyReply: { type: 'move', from: { r: 0, c: 6 }, to: { r: 1, c: 5 }, code: 'GI' }, // 10.△4二銀
        enemyComment: '敵も守りを固めてきた。いざ、銀を3六へ跳ね出せ！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 5 }, to: { r: 5, c: 6 }, code: 'GI' }, // 11.▲3六銀
        guideText: '銀を３六へ進出させ、早繰り銀の攻撃陣容を完成せしめよ！',
        reason: '▲3六銀！ これぞ早繰り銀の理想形！ 次に▲3五歩と突いて敵陣の歩をかすめ取り、電光石火の速攻を仕掛けられるぞ！',
        point: '【早繰り銀の布陣完成】3六に銀が堂々着座！ 次に3筋から電撃速攻を仕掛け、主導権を完全に掌握するぞ！',
        enemyReply: null,
        enemyComment: '見事なり！ 迅速果断なる進軍、蜻蛉切の如き鋭利な先制態勢にござる！'
      }
    ]
  },
  {
    id: 'senpo_aigakari',
    name: '伊達政宗・独眼竜相掛かり',
    category: 'ibisha',
    warlordId: 'masamune',
    difficulty: 3,
    desc: '電光石火の飛車先交換！ 互いの飛車先を突破し合う緊迫の空中戦。',
    aim: '互いに飛車先を突き合い、歩を交換して手駒を増やしながら主導権を握る！',
    castleInfo: '【相性の良い囲い】中住まい・イチゴ囲い。激しい空中戦になるため守りを固める暇がなく、玉を中央（5八や5九）に据えて金銀をバランスよく配置する中住まいが王道じゃ。',
    keyTerm: '相掛かり',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 7 }, to: { r: 5, c: 7 }, code: 'FU' }, // 1.▲2六歩
        guideText: '竜の進撃！ 飛車先の歩を威風堂々と前進させよ！',
        reason: '相掛かりの合戦は互いの飛車先を突き合う電撃戦。まずは2筋の歩を堂々と押し出す！',
        point: '飛車先を突いて真っ向勝負の宣戦布告。相掛かりの激闘がここから幕を開ける！',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // 2.△8四歩
        enemyComment: '相手も真っ向勝負！ 飛車先の歩を伸ばしてきたぞ！'
      },
      {
        player: { type: 'move', from: { r: 5, c: 7 }, to: { r: 4, c: 7 }, code: 'FU' }, // 3.▲2五歩
        guideText: '受けて立つのじゃ！ 更に歩を進めて先手を取れ！',
        reason: '飛車先を伸ばし合う緊迫の駆け引き。相手より先に2筋を突き進めて主導権を奪取する！',
        point: '歩をどんどん前進させ、相手陣地の喉元へ先制プレッシャーをかける。',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // 4.△8五歩
        enemyComment: '両軍互いに一歩も引かぬ相掛かりの激突！ ここで歩を突き捨てて突破口を開く！'
      },
      {
        player: { type: 'move', from: { r: 4, c: 7 }, to: { r: 3, c: 7 }, code: 'FU' }, // 5.▲2四歩
        guideText: '▲２四歩！ 飛車先交換の電撃戦を仕掛けるのじゃ！',
        reason: '歩をぶつけて【歩の交換】を要求！ 持ち駒に歩を収めることで、今後の攻めの幅が無限に広がるぞ。',
        point: '【歩の交換】相手の歩と自分の歩をぶつけて交換し、持ち駒を手に入れるのが序盤の最重要課題じゃ。',
        enemyReply: { type: 'move', from: { r: 2, c: 7 }, to: { r: 3, c: 7 }, code: 'FU', isCap: true }, // 6.△同歩
        enemyComment: '相手が取ってきた！ 飛車で豪快に食らいつくべし！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 3, c: 7 }, code: 'HI', isCap: true }, // 7.▲2四同飛
        guideText: '▲２四同飛！ 敵陣の歩をかすめ取り、持ち駒に歩を収めるべし！',
        reason: '飛車で歩を取り返す！ これで手駒に歩を1枚ゲットし、飛車が前線へ躍り出た瞬間じゃ。',
        point: '飛車が敵陣手前まで進出し、手駒に歩を獲得。攻めの主導権をがっちり確保した瞬間じゃ。',
        enemyReply: { type: 'drop', to: { r: 2, c: 7 }, code: 'FU' }, // 8.△2三歩打
        enemyComment: '相手は△2三歩と受けてきた。深追いせず飛車を元の位置（または2六）へ引き揚げよ！'
      },
      {
        player: { type: 'move', from: { r: 3, c: 7 }, to: { r: 5, c: 7 }, code: 'HI' }, // 9.▲2六飛
        guideText: '飛車を２六へ引き揚げて「浮き飛車」に構え、敵陣を牽制せよ！',
        reason: '【浮き飛車の手筋】飛車を完全に引かず2六で待機させることで、横方向（横利き）に睨みを利かせ、相手の△8六歩の攻めを自陣から防ぐ名手じゃ！',
        point: '【浮き飛車の絶妙】2六に飛車を浮かせておくことで、横からの守りと縦の攻めを両立できる相掛かりの理想形じゃ！',
        enemyReply: null,
        enemyComment: '天晴れ！ 独眼竜の電撃戦、相掛かりの基本定跡を完全体得いたし候！'
      }
    ]
  },

  /* ---------------------------------------------------------
     【振り飛車・変幻陣】
     --------------------------------------------------------- */
  {
    id: 'senpo_shiken',
    name: '直江兼続・愛と義の四間飛車',
    category: 'furibisha',
    warlordId: 'kanetsugu',
    difficulty: 1,
    desc: '守って良し攻めて良しの万能布陣。美濃囲いから反撃の狼煙を上げる！',
    aim: '飛車を左から4番目（6筋）に振り、美濃囲いに玉を収めてカウンターを狙う！',
    castleInfo: '【相性の良い囲い】美濃囲い（相性100点）。玉を戦場から最も遠い右下へ避難させ、金銀3枚でガッチリ組む美濃囲いは、手数がかからず横からの攻めに無類の強さを誇るぞ。',
    keyTerm: '四間飛車',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // 1.▲7六歩
        guideText: 'まずは角道を開いて相手の出方を伺うべし！',
        reason: '角道を開けて盤面全体を牽制。相手の指し手を見てから、居飛車にするか振り飛車にするか選べる万能の初手じゃ。',
        point: '角の射線を通しつつ、次の手で角道を閉じるかそのまま戦うかの選択肢を持つ。',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // 2.△3四歩
        enemyComment: '相手も角道を開けて参った。角交換を防ぐため、角道を止めるのじゃ！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 3 }, to: { r: 5, c: 3 }, code: 'FU' }, // 3.▲6六歩
        guideText: '▲６六歩！ これぞ四間飛車の要。角道をしっかり閉ざして守りを固める！',
        reason: '【角道を止める一手】四間飛車の生命線！ 角交換を拒否することで、相手からの急戦を封じ、安全に美濃囲いを築く時間を作るのじゃ。',
        point: '【四間飛車の鉄則】角道をピタリと止める！ 角交換を封じることで乱戦を防ぎ、じっくり城を築く時間を稼ぐぞ。',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // 4.△8四歩
        enemyComment: '敵は居飛車の構え。いざ、飛車を6筋へと振る刻が参った！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 7, c: 3 }, code: 'HI' }, // 5.▲6八飛
        guideText: '▲６八飛！ 四間飛車の旗揚げ！ 盤上の中央を鉄壁に制圧するのじゃ！',
        reason: '飛車を左から4番目（6筋）へスライド！ これぞ四間飛車！ 自陣の中央を守りつつ、将来の反撃ルートを6筋に定めるぞ！',
        point: '【四間飛車着陣】飛車を右から左へ移動！ これで右側に広大なスペースが空き、玉を安全に美濃囲いへ導けるのじゃ。',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // 6.△8五歩
        enemyComment: '敵が8筋を伸ばしてきた。ここは角を守るため銀を上がれ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 2 }, to: { r: 7, c: 2 }, code: 'GI' }, // 7.▲7八銀
        guideText: '▲７八銀！ 角の頭を銀でガッチリ補強。これで8筋の突破は完全に防いだぞ！',
        reason: '銀を角の真横に配し、8筋からの突破を鉄壁ガード！ これで自陣の左側はビクともしない防壁が完成した。',
        point: '銀で角の頭と飛車先を二重ガード！ 相手の速攻を完全にシャットアウトする手堅い守備じゃ。',
        enemyReply: { type: 'move', from: { r: 0, c: 2 }, to: { r: 1, c: 3 }, code: 'GI' }, // 8.△6二銀
        enemyComment: '陣形が安定した。ここから玉を右側へ避難させ、美濃囲いを築くのじゃ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 4 }, to: { r: 7, c: 5 }, code: 'OU' }, // 9.▲4八玉
        guideText: '玉を４八へ進め、美濃囲いへ向けて避難を開始せよ！',
        reason: '【玉の囲い】「玉飛接近すべからず」の格言通り、戦場となる左側（6・7筋）から玉を右側へ遠ざけ、美濃囲いの安住の地へ導くのじゃ！',
        point: '格言「玉飛接近すべからず」。戦火の起こる左側から玉を遠ざけ、右下の美濃囲いへ避難させる第一歩じゃ。',
        enemyReply: null,
        enemyComment: '見事！ 愛と義の四間飛車、基本布陣の完成にござる！'
      }
    ]
  },
  {
    id: 'senpo_gokigen',
    name: '前田慶次・豪快ゴキゲン中飛車',
    category: 'furibisha',
    warlordId: 'keiji',
    difficulty: 2,
    desc: '傾奇者の中央大突破！ 角道を開けたまま飛車を中央に据える超攻撃陣。',
    aim: '角道を止めずに飛車を5筋に振り、機動力を活かして盤上の中央を制圧する！',
    castleInfo: '【相性の良い囲い】片美濃囲い・美濃囲い。中央から豪快に攻め込むため、玉は素早く右側へ寄せて片美濃囲いや美濃囲いにサッと収めて即座に反撃態勢をとるのが急所じゃ。',
    keyTerm: 'ゴキゲン中飛車',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // 1.▲7六歩
        guideText: '天下の傾奇者、まずは豪快に角道を開けるぜ！',
        reason: '角道を開いて相手を挑発！ ゴキゲン中飛車は角道を止めずに攻め立てるのが最大の魅力じゃ。',
        point: '角道を開けたまま堂々と構える。角交換を恐れない超攻撃的な序盤じゃ！',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // 2.△3四歩
        enemyComment: '相手も角道を開けてきた。普通は角道を止めるが、ゴキゲンは中央の歩を突く！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 4 }, to: { r: 5, c: 4 }, code: 'FU' }, // 3.▲5六歩
        guideText: '▲５六歩！ 中央制圧の狼煙！ 飛車を振るための道を切り開く！',
        reason: '中央の歩を突いて飛車の通り道を作る！ 角の睨み合いを恐れず中央から制圧する傾奇者の呼吸じゃ！',
        point: '【中央突破の狼煙】角道を止めずに5筋の歩を突く！ これがゴキゲン中飛車最大の特徴じゃ。',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // 4.△8四歩
        enemyComment: '相手が飛車先を突いてきた。いざ、飛車をド真ん中へ据えるぜ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 7, c: 4 }, code: 'HI' }, // 5.▲5八飛
        guideText: '▲５八飛！ ゴキゲン中飛車、見参！ 中央の圧力で相手を圧倒するのじゃ！',
        reason: '飛車をド真ん中（5筋）へドカンと配備！ 角の利きと飛車の直射が盤上全体を支配し、相手を強烈に威圧するぞ！',
        point: '盤面の中央（5筋）に飛車を配備！ 相手の中央の隙を一気に食い破る大砲がセットされた瞬間じゃ。',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // 6.△8五歩
        enemyComment: '相手が8筋を突いてきた。ここで銀を5七へ向けて前進させるぞ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 6 }, code: 'GI' }, // 7.▲3八銀
        guideText: '銀を３八へ繰り出し、中央突破へ向けた陣容を固めるべし！',
        reason: '銀を3八へ繰り出す！ 将来的に4七〜5七へと中央へ補強し、中央突破の強力なエンジンにするための布石じゃ！',
        point: '銀を前線へ向けて始動。攻めと同時に玉の囲いへの足場を整える一手じゃ。',
        enemyReply: null,
        enemyComment: '大儀！ 豪快無比なるゴキゲン中飛車、天下を傾ける布陣の完成じゃ！'
      }
    ]
  },
  {
    id: 'senpo_sangen',
    name: '武田信玄・風林火山三間飛車',
    category: 'furibisha',
    warlordId: 'masamune',
    difficulty: 3,
    desc: '火の如き猛攻と風の如き軽快さ！ 7筋に飛車を配して敵の隙を突く鋭利な攻め。',
    aim: '飛車を7筋に振り、石田流の好形を目指して軽快に敵陣を翻弄する！',
    castleInfo: '【相性の良い囲い】美濃囲い・高美濃囲い。美濃囲いをさらに一段高く発展させた高美濃囲いに組むことで、上からの攻めにも強くなり、三間飛車の攻撃力と相乗効果を生むぞ。',
    keyTerm: '三間飛車',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // 1.▲7六歩
        guideText: '風林火山・動かざること山の如し！ まずは角道を開けよ！',
        reason: 'まずは7筋の歩を進めて角を利かせる。三間飛車の石田流はここから7筋の支配が始まるのじゃ。',
        point: '7筋の歩を進め、三間飛車の本舞台となる7筋の制圧を開始する。',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // 2.△3四歩
        enemyComment: '相手も角道を開けて参った。ここは三間飛車の急所、7筋の歩を伸ばす！'
      },
      {
        player: { type: 'move', from: { r: 5, c: 2 }, to: { r: 4, c: 2 }, code: 'FU' }, // 3.▲7五歩
        guideText: '▲７五歩！ これぞ石田流の急所！ 飛車を浮き飛車にするスペースを作る！',
        reason: '【石田流の急所】7筋の歩をさらに伸ばす！ 飛車を7六へ浮かせる（浮き飛車）ための空間を作り、7筋からの電撃突破を狙う鋭利な一手じゃ！',
        point: '【石田流の要訣】7筋の歩を早めに伸ばす！ 飛車を浮き飛車（7六）にするための空間を確保するぞ。',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // 4.△8四歩
        enemyComment: '相手が8筋を突いてきた。いざ、飛車を7筋へ振り入れるぞ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 7, c: 2 }, code: 'HI' }, // 5.▲7八飛
        guideText: '▲７八飛！ 三間飛車の構え！ 7筋から火の如き猛攻を仕掛ける準備完了じゃ！',
        reason: '飛車を左から3番目の7筋へ振る！ 伸ばした7五歩の真下に飛車を据え、いつでも7四からの仕掛けを狙える攻撃陣容じゃ！',
        point: '【三間飛車着陣】左から3番目の筋へ飛車を据え、伸ばした歩と連動して速攻を狙う！',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // 6.△8五歩
        enemyComment: '相手が8五まで伸ばしてきた。ここは角を守るため銀を上がれ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 6 }, code: 'GI' }, // 7.▲3八銀
        guideText: '銀を３八へ繰り出し、美濃囲いの準備を進めるべし！',
        reason: '攻めだけでなく守りも万全に！ 3八銀から美濃囲いを素早く築き、玉の安全を確保してから火の如き猛攻を仕掛けるのじゃ！',
        point: '攻めと守りのバランス。右側に美濃囲いを素早く組んでから本格的に仕掛けるのが名将の兵法じゃ。',
        enemyReply: null,
        enemyComment: '見事！ 風林火山の三間飛車、縦横無尽なる捌きの準備が整い候！'
      }
    ]
  }
];

/* =========================================================
   二、戦法絵巻 状態管理変数
   ========================================================= */
let isSenpoActive = false;                    // 戦法修練中フラグ（通常オートセーブ完全除外）
let currentSenpoCategory = 'ibisha';          // 選択中の陣営タブ ('ibisha' | 'furibisha')
let currentSenpoTactics = null;               // 現在挑戦中の戦法オブジェクト
let currentSenpoStepIndex = 0;                // 現在の定跡ステップ番号（0から開始）
let senpoBoard = null;                        // 戦法専用の9×9二次元盤面
let senpoHands = { PLAYER: {}, AI: {} };      // 戦法専用の持ち駒
let senpoSelectedPos = null;                  // 選択中のマス { r, c }
let senpoValidMoves = [];                     // 合法移動先リスト
let senpoMoveHistory = [];                    // 一手戻し用スナップショット
let senpoClearedIds = new Set();              // 平定・伝授済みの戦法ID
let isSenpoGuideActive = true;                // 黄金指南光彩の表示フラグ
let isSenpoAiAsking = false;                  // Gemini軍師問答通信中フラグ
let currentSenpoInlineTab = 'principle';      // インライン高札タブ ('principle' | 'why' | 'glossary' | 'qa')
let isSenpoSpeaking = false;                  // 朗読中フラグ

/* =========================================================
   三、自立型・合法手算出エンジン（外部依存SPOF完全根絶）
   ========================================================= */
function getDojoSafeMoves(r, c, owner, board) {
  // 1. 外部の合法手生成関数が安全に利用できる場合は最優先利用
  if (typeof getValidBoardMoves === 'function') {
    try {
      const res = getValidBoardMoves(r, c, owner, board);
      if (Array.isArray(res) && res.length > 0) {
        return res;
      }
    } catch (e) {}
  }

  // 2. 外部関数が存在しない・空・例外時の自立型フォールバック（将棋物理移動ルールSSOT）
  const piece = board?.[r]?.[c];
  if (!piece || piece.owner !== owner) return [];

  const moves = [];
  const addMove = (tr, tc) => {
    if (tr < 0 || tr >= 9 || tc < 0 || tc >= 9) return false;
    const dest = board[tr][tc];
    if (dest && dest.owner === owner) return false; // 自軍の駒があるマスは不可
    moves.push({ r: tr, c: tc });
    return !dest; // 敵駒を取ったらそれ以上先には進めない
  };

  const code = piece.code;
  const isPlayer = (owner === 'PLAYER');
  const forward = isPlayer ? -1 : 1;

  if (code === 'FU') {
    addMove(r + forward, c);
  } else if (code === 'KY') {
    let step = 1;
    while (addMove(r + forward * step, c)) step++;
  } else if (code === 'KE') {
    addMove(r + forward * 2, c - 1);
    addMove(r + forward * 2, c + 1);
  } else if (code === 'GI') {
    addMove(r + forward, c);
    addMove(r + forward, c - 1);
    addMove(r + forward, c + 1);
    addMove(r - forward, c - 1);
    addMove(r - forward, c + 1);
  } else if (code === 'KI' || ['TO', 'NY', 'NK', 'NG'].includes(code)) {
    addMove(r + forward, c);
    addMove(r + forward, c - 1);
    addMove(r + forward, c + 1);
    addMove(r, c - 1);
    addMove(r, c + 1);
    addMove(r - forward, c);
  } else if (code === 'KA' || code === 'UM') {
    const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    dirs.forEach(([dr, dc]) => {
      let step = 1;
      while (addMove(r + dr * step, c + dc * step)) step++;
    });
    if (code === 'UM') {
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => addMove(r + dr, c + dc));
    }
  } else if (code === 'HI' || code === 'RY') {
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    dirs.forEach(([dr, dc]) => {
      let step = 1;
      while (addMove(r + dr * step, c + dc * step)) step++;
    });
    if (code === 'RY') {
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([dr, dc]) => addMove(r + dr, c + dc));
    }
  } else if (code === 'OU') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr !== 0 || dc !== 0) addMove(r + dr, c + dc);
      }
    }
  }

  // 3. 現在の定跡正解手が含まれていれば確実に追加（万一の判定漏れを完全救済）
  const targetStep = currentSenpoTactics?.moves?.[currentSenpoStepIndex];
  if (targetStep && targetStep.player && targetStep.player.type === 'move') {
    const exp = targetStep.player;
    if (exp.from.r === r && exp.from.c === c) {
      if (!moves.some(m => m.r === exp.to.r && m.c === exp.to.c)) {
        moves.push({ r: exp.to.r, c: exp.to.c });
      }
    }
  }

  return moves;
}

/* =========================================================
   四、音響（奏楽）ボタンUI同期パイプライン
   ========================================================= */
function updateSenpoBgmButton() {
  if (typeof window.syncAllSoundButtonsUI === 'function') {
    window.syncAllSoundButtonsUI();
    return;
  }
  const bgmBtn = document.getElementById('btn-senpo-bgm');
  if (!bgmBtn) return;
  const isPlaying = (typeof window.isBgmActive === 'function') ? window.isBgmActive() : true;
  bgmBtn.textContent = isPlaying ? '♪ 奏楽入' : '♪ 奏楽切';
  bgmBtn.classList.toggle('is-off', !isPlaying);
}

/* =========================================================
   五、平定進捗 ＆ LocalStorage永続化管理
   ========================================================= */
function loadSenpoClearedProgress() {
  try {
    const raw = localStorage.getItem('shogi_senpo_cleared');
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        senpoClearedIds = new Set(arr);
      }
    }
  } catch (e) {
    senpoClearedIds = new Set();
  }
}

function saveSenpoClearedProgress(tacticsId) {
  senpoClearedIds.add(tacticsId);
  try {
    localStorage.setItem('shogi_senpo_cleared', JSON.stringify(Array.from(senpoClearedIds)));
  } catch (e) {}
  updateSenpoProgressUI();
}

function resetSenpoClearedProgress() {
  if (!confirm('戦法絵巻の平定印（皆伝の証）を初期化して、もう一周学び直しますか？')) return;
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  senpoClearedIds.clear();
  try {
    localStorage.removeItem('shogi_senpo_cleared');
  } catch (e) {}
  updateSenpoProgressUI();
  renderSenpoTacticsList();
  if (typeof triggerCutin === 'function') {
    triggerCutin('戦法絵巻の記録を初期化いたし候', false);
  }
}

function updateSenpoProgressUI() {
  const countEl = document.getElementById('senpo-cleared-count-disp');
  const barEl = document.getElementById('senpo-progress-bar');
  const pctEl = document.getElementById('senpo-progress-pct-disp');

  const total = SENPO_TACTICS_DATA.length;
  const cleared = SENPO_TACTICS_DATA.filter(t => senpoClearedIds.has(t.id)).length;
  const pct = total > 0 ? Math.round((cleared / total) * 100) : 0;

  if (countEl) countEl.textContent = `${cleared} / ${total} 戦法`;
  if (barEl) barEl.style.width = `${pct}%`;
  if (pctEl) pctEl.textContent = `${pct}% 皆伝`;
}

/* =========================================================
   六、戦法道場モーダル・一覧制御
   ========================================================= */
function openSenpoShogiModal() {
  try { if (typeof initAudio === 'function') initAudio(); } catch (e) {}
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  loadSenpoClearedProgress();

  const modalEl = document.getElementById('senpo-modal');
  const selectView = document.getElementById('senpo-select-view');
  const playView = document.getElementById('senpo-play-view');
  if (modalEl) modalEl.style.display = 'flex';
  if (selectView) selectView.style.display = 'flex';
  if (playView) playView.style.display = 'none';

  updateSenpoProgressUI();
  updateSenpoBgmButton();
  updateSenpoGuideButton();
  switchSenpoCategoryTab(currentSenpoCategory);
}

function closeSenpoShogiModal() {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  if (isSenpoActive) {
    isSenpoActive = false;
  }
  stopSenpoAudio();

  const modalEl = document.getElementById('senpo-modal');
  if (modalEl) modalEl.style.display = 'none';
}

function switchSenpoCategoryTab(cat) {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  currentSenpoCategory = cat;

  const btnIbisha = document.getElementById('btn-senpo-tab-ibisha');
  const btnFuribisha = document.getElementById('btn-senpo-tab-furibisha');
  if (btnIbisha) btnIbisha.classList.toggle('active', cat === 'ibisha');
  if (btnFuribisha) btnFuribisha.classList.toggle('active', cat === 'furibisha');

  renderSenpoTacticsList();
}

function renderSenpoTacticsList() {
  const listEl = document.getElementById('senpo-tactics-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  const filtered = SENPO_TACTICS_DATA.filter(t => t.category === currentSenpoCategory);

  filtered.forEach(t => {
    const isCleared = senpoClearedIds.has(t.id);
    const card = document.createElement('div');
    card.className = `senpo-card-item ${isCleared ? 'is-cleared' : ''}`;
    card.onclick = () => startSenpoTactics(t.id);

    const wData = (typeof PLAYER_WARLORDS !== 'undefined' && PLAYER_WARLORDS[t.warlordId]) 
      ? PLAYER_WARLORDS[t.warlordId] 
      : { name: '名軍師', clan: '天下' };

    const starsHtml = '★'.repeat(t.difficulty) + '☆'.repeat(3 - t.difficulty);
    const stampHtml = isCleared ? `<div class="senpo-stamp-cleared" title="伝授皆伝">極</div>` : '';

    card.innerHTML = `
      <div class="senpo-card-meta">
        <div class="senpo-card-title-row">
          <span class="senpo-card-title">${t.name}</span>
          <span class="senpo-card-diff">${starsHtml}</span>
        </div>
        <div class="senpo-card-desc">${t.desc}</div>
        <div class="senpo-card-warlord-tag">🪭 伝授武将: ${wData.name}（${wData.clan}）</div>
      </div>
      <div class="senpo-card-right-group">
        ${stampHtml}
        <button class="btn-3d btn-start-hero" style="font-size:9.5px; padding:3px 8px;">修練</button>
      </div>
    `;
    listEl.appendChild(card);
  });
}

/* =========================================================
   七、戦法修練プレイ進行（一体化高札 ＆ 盤面制御）
   ========================================================= */
function startSenpoTactics(tacticsId) {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  const tactics = SENPO_TACTICS_DATA.find(t => t.id === tacticsId);
  if (!tactics) return;

  currentSenpoTactics = tactics;
  currentSenpoStepIndex = 0;
  isSenpoActive = true;
  senpoMoveHistory = [];
  senpoSelectedPos = null;
  senpoValidMoves = [];
  currentSenpoInlineTab = 'principle';

  // 平手初期配置の構築（9×9）
  senpoBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
  senpoHands = { PLAYER: {}, AI: {} };

  // 上陣（敵軍）
  senpoBoard[0] = [
    { code: 'KY', owner: 'AI' }, { code: 'KE', owner: 'AI' }, { code: 'GI', owner: 'AI' }, { code: 'KI', owner: 'AI' },
    { code: 'OU', owner: 'AI' }, { code: 'KI', owner: 'AI' }, { code: 'GI', owner: 'AI' }, { code: 'KE', owner: 'AI' }, { code: 'KY', owner: 'AI' }
  ];
  senpoBoard[1][1] = { code: 'HI', owner: 'AI' }; // 8二飛
  senpoBoard[1][7] = { code: 'KA', owner: 'AI' }; // 2二角
  for (let c = 0; c < 9; c++) senpoBoard[2][c] = { code: 'FU', owner: 'AI' }; // 3段目歩

  // 下陣（自軍）
  for (let c = 0; c < 9; c++) senpoBoard[6][c] = { code: 'FU', owner: 'PLAYER' }; // 7段目歩
  senpoBoard[7][1] = { code: 'KA', owner: 'PLAYER' }; // 8八角
  senpoBoard[7][7] = { code: 'HI', owner: 'PLAYER' }; // 2八飛
  senpoBoard[8] = [
    { code: 'KY', owner: 'PLAYER' }, { code: 'KE', owner: 'PLAYER' }, { code: 'GI', owner: 'PLAYER' }, { code: 'KI', owner: 'PLAYER' },
    { code: 'OU', owner: 'PLAYER' }, { code: 'KI', owner: 'PLAYER' }, { code: 'GI', owner: 'PLAYER' }, { code: 'KE', owner: 'PLAYER' }, { code: 'KY', owner: 'PLAYER' }
  ];

  // 画面切り替え
  const selectView = document.getElementById('senpo-select-view');
  const playView = document.getElementById('senpo-play-view');
  if (selectView) selectView.style.display = 'none';
  if (playView) playView.style.display = 'flex';

  // タイトルと軍師肖像画の更新
  const titleDisp = document.getElementById('senpo-play-title-disp');
  if (titleDisp) titleDisp.textContent = tactics.name;

  const wData = (typeof PLAYER_WARLORDS !== 'undefined' && PLAYER_WARLORDS[tactics.warlordId])
    ? PLAYER_WARLORDS[tactics.warlordId]
    : PLAYER_WARLORDS['sanada'];

  const avatarBox = document.getElementById('senpo-avatar-box');
  if (avatarBox && typeof getWarlordPortraitHtml === 'function') {
    avatarBox.innerHTML = getWarlordPortraitHtml(wData, false);
  }

  const stratNameTag = document.getElementById('senpo-strategist-name-tag');
  if (stratNameTag) {
    stratNameTag.textContent = `軍師:${wData.strategistShort || '昌幸'}`;
  }

  // ステップ高札・UI・盤面初期化
  stopSenpoAudio();
  updateSenpoBgmButton();
  updateSenpoGuideButton();
  switchSenpoInlineTab('principle');
  updateSenpoStepUI();
  renderSenpoBoard();
  renderSenpoHands();
  syncSenpoPieceScale();

  if (typeof triggerCutin === 'function') {
    triggerCutin(`【${tactics.name}】の伝授を開帳！`, false);
  }
}

function updateSenpoStepUI() {
  if (!currentSenpoTactics) return;

  const totalSteps = currentSenpoTactics.moves.length;
  const curStep = currentSenpoStepIndex + 1;

  const stepBadge = document.getElementById('senpo-step-target-badge');
  if (stepBadge) {
    stepBadge.textContent = ` 🎯 第${curStep}手 / 全${totalSteps}手`;
  }

  // インライン高札の内容を現在のタブに合わせて描画
  renderSenpoInlineContent();

  // 次へ進むボタンの非表示保証
  const nextBtn = document.getElementById('btn-senpo-next-tactics');
  if (nextBtn) nextBtn.style.display = 'none';
}

function updateSenpoGuideButton() {
  const btn = document.getElementById('btn-senpo-guide-toggle');
  if (!btn) return;
  btn.textContent = isSenpoGuideActive ? '💡 指南光彩: 入' : '💡 指南光彩: 切';
  btn.classList.toggle('is-off', !isSenpoGuideActive);
}

/* =========================================================
   八、インライン高札タブ切り替え ＆ コンテンツ描画（不倒アーキテクチャ）
   ========================================================= */
function switchSenpoInlineTab(tabKey) {
  try {
    if (typeof playUiClickSound === 'function') playUiClickSound();
  } catch (e) {}

  currentSenpoInlineTab = tabKey;

  const tabs = ['principle', 'why', 'glossary', 'qa'];
  tabs.forEach(k => {
    const btn = document.getElementById(`btn-senpo-tab-${k}`);
    if (btn) {
      if (k === tabKey) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    }
  });

  renderSenpoInlineContent();
}

function renderSenpoInlineContent() {
  const container = document.getElementById('senpo-guide-content-slot');
  if (!container || !currentSenpoTactics) return;

  // コンテナスクロール位置の安全リセット
  container.scrollTop = 0;

  const stepData = currentSenpoTactics.moves[currentSenpoStepIndex] || currentSenpoTactics.moves[currentSenpoTactics.moves.length - 1];
  const curStepNum = Math.min(currentSenpoStepIndex + 1, currentSenpoTactics.moves.length);

  // ① 型の急所（3大要素常時表示：型の目的 / 今の手の急所 / 覚えるポイント）
  if (currentSenpoInlineTab === 'principle') {
    container.innerHTML = `
      <div class="dojo-principle-card card-aim">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-gold">🎯 型の目的・大局観</span>
          <span style="font-size:8px; color:#ffd700;" id="senpo-tactic-castle-link">${(currentSenpoTactics.castleInfo || '').slice(0, 16)}…</span>
        </div>
        <div class="dojo-card-text-primary">${currentSenpoTactics.aim || '定跡の急所を突くのじゃ！'}</div>
      </div>

      <div class="dojo-principle-card card-focus">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-focus">⚡ 第${curStepNum}手の急所</span>
        </div>
        <div class="dojo-card-text-primary" id="senpo-memo-line1">${stepData?.guideText || '定跡の急所を突くのじゃ！'}</div>
        <div class="dojo-card-text-sub" id="senpo-memo-line2">💡 ${stepData?.reason || currentSenpoTactics.aim}</div>
      </div>

      <div class="dojo-principle-card card-point">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-green">🧠 覚えるポイント</span>
        </div>
        <div class="dojo-card-text-sub">${stepData?.point || '一手一手の意味を理解し、実戦で迷わず指せるよう指先に刻み込むべし。'}</div>
      </div>
    `;
    return;
  }

  // ② なぜこの手？（この手の深い狙いと相性の良い囲い）
  if (currentSenpoInlineTab === 'why') {
    container.innerHTML = `
      <div class="dojo-principle-card card-focus">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-focus">💡 第${curStepNum}手【なぜこの手？】</span>
        </div>
        <div class="dojo-card-text-primary" style="margin:2px 0;">
          ${stepData?.reason || currentSenpoTactics.aim}
        </div>
      </div>
      <div class="dojo-principle-card card-aim" style="margin-top:2px;">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-gold">🏯 城郭（囲い）との相性</span>
        </div>
        <div class="dojo-card-text-sub">
          ${currentSenpoTactics.castleInfo || '相性の良い囲いと組み合わせて堅牢なる本陣を築かれよ。'}
        </div>
      </div>
    `;
    return;
  }

  // ③ 兵法用語手引
  if (currentSenpoInlineTab === 'glossary') {
    const termKey = currentSenpoTactics.keyTerm || '棒銀';
    const glossary = SENPO_GLOSSARY_DICT[termKey] || SENPO_GLOSSARY_DICT['棒銀'];

    let otherBtns = Object.keys(SENPO_GLOSSARY_DICT).map(k => `
      <button class="btn-3d" onclick="switchSenpoGlossaryInline('${k}')" style="font-size:8.5px; padding:2px 6px; border-radius:3px; background:#200d04; color:#d6be89; border:0.8px solid #73511f;">${k}</button>
    `).join('');

    container.innerHTML = `
      <div class="dojo-principle-card card-point">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-green">📖 兵法用語：${glossary.term}</span>
        </div>
        <div class="dojo-card-text-primary" style="color:#ffd700; margin:2px 0;">
          ${glossary.summary}
        </div>
        <div class="dojo-card-text-sub">
          ${glossary.detail}
        </div>
      </div>
      <div style="margin-top:4px;">
        <div style="font-size:8.5px; color:#ffd700; font-weight:900; margin-bottom:2px;">他の兵法用語を紐解く:</div>
        <div style="display:flex; flex-wrap:wrap; gap:3px;">${otherBtns}</div>
      </div>
    `;
    return;
  }

  // ④ 軍師問答（Gemini AI相談室・インライン配置）
  if (currentSenpoInlineTab === 'qa') {
    const quickQuestions = [
      `この手は何を狙っていますか？`,
      `なぜ相手はこう受けてきたのですか？`,
      `相性の良い囲いは何ですか？`
    ];
    let qBtns = quickQuestions.map(q => `
      <button class="btn-3d" onclick="runSenpoAiAskInline('${q.replace(/'/g, "\\'")}')" style="font-size:8.5px; padding:2.5px 6px; text-align:left; border-radius:3px; background:#1b3a57; color:#d8ecff; border:1px solid #4da6ff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
        💬 ${q}
      </button>
    `).join('');

    container.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:4px;">
        <div style="display:grid; grid-template-columns:1fr; gap:3px;">
          ${qBtns}
        </div>
        <div style="display:flex; gap:3px; margin-top:1px;">
          <input type="text" id="senpo-qa-inline-input" placeholder="軍師へのご下問（例: なんで歩を取るの？）" style="flex:1; height:26px; background:#0c0502; border:1px solid #ffd700; border-radius:3px; color:#fff8e7; font-size:9.5px; padding:2px 6px; outline:none;" onkeydown="if(event.key==='Enter') runSenpoAiAskInline();">
          <button class="btn-3d btn-start-hero" onclick="runSenpoAiAskInline()" style="font-size:9.5px; padding:0 8px; height:26px; white-space:nowrap;">問う</button>
        </div>
        <div id="senpo-qa-inline-response" style="min-height:48px; max-height:100px; overflow-y:auto; background:rgba(0,0,0,0.6); border:1px solid #73511f; border-radius:3px; padding:5px 6px; font-size:9.5px; line-height:1.5; color:#ffe699;">
          軍師が主君のご下問をお待ち申し上げております。
        </div>
      </div>
    `;
  }
}

function switchSenpoGlossaryInline(termKey) {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  const glossary = SENPO_GLOSSARY_DICT[termKey];
  if (!glossary) return;

  const container = document.getElementById('senpo-guide-content-slot');
  if (!container) return;
  container.scrollTop = 0;

  let otherBtns = Object.keys(SENPO_GLOSSARY_DICT).map(k => `
    <button class="btn-3d" onclick="switchSenpoGlossaryInline('${k}')" style="font-size:8.5px; padding:2px 6px; border-radius:3px; background:#200d04; color:#d6be89; border:0.8px solid #73511f;">${k}</button>
  `).join('');

  container.innerHTML = `
    <div class="dojo-principle-card card-point">
      <div class="dojo-card-title-row">
        <span class="dojo-card-badge badge-green">📖 兵法用語：${glossary.term}</span>
      </div>
      <div class="dojo-card-text-primary" style="color:#ffd700; margin:2px 0;">
        ${glossary.summary}
      </div>
      <div class="dojo-card-text-sub">
        ${glossary.detail}
      </div>
    </div>
    <div style="margin-top:4px;">
      <div style="font-size:8.5px; color:#ffd700; font-weight:900; margin-bottom:2px;">他の兵法用語を紐解く:</div>
      <div style="display:flex; flex-wrap:wrap; gap:3px;">${otherBtns}</div>
    </div>
  `;
}

// インラインGemini軍師問答の実行（gemini-3.5-flash-lite / gemini-flash-lite-latest 厳格固定）
async function runSenpoAiAskInline(customQuestion) {
  if (isSenpoAiAsking) return;
  const inputEl = document.getElementById('senpo-qa-inline-input');
  const question = customQuestion || (inputEl ? inputEl.value.trim() : '');
  if (!question) return;

  const respBox = document.getElementById('senpo-qa-inline-response');
  if (respBox) {
    respBox.innerHTML = '🪭 軍師が兵法書を紐解き、思案中にて候…';
  }

  isSenpoAiAsking = true;
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}

  const apiKey = localStorage.getItem('shogi_gemini_api_key');
  const tactics = currentSenpoTactics;
  const curStep = tactics?.moves[currentSenpoStepIndex];
  const curStepNum = currentSenpoStepIndex + 1;

  if (!apiKey) {
    setTimeout(() => {
      let fallbackText = `「主君、よいご下問にござる！ ${tactics?.name || 'この戦法'}の第${curStepNum}手は、【${curStep?.reason || tactics?.aim || '局面の優位'}】を狙う定跡の急所じゃ。」`;
      if (respBox) respBox.innerHTML = fallbackText;
      isSenpoAiAsking = false;
    }, 350);
    return;
  }

  const systemPrompt = `あなたは安土桃山時代の戦国軍師です。将棋初心者である主君に対し、現在修練中の将棋戦法について分かりやすく、戦国風の威厳と親しみのある口調（「〜にござる」「〜じゃ」等）で教えてください。
現在の戦法: ${tactics?.name || '定跡'}
手番ステップ: 第${curStepNum}手
現在の手の狙い: ${curStep?.reason || tactics?.aim || '敵陣突破'}
質問者への回答条件:
1. 専門用語は必ず平易に噛み砕くこと。
2. 120文字以内で要点をズバッと親切に解説すること。`;

  const payload = {
    contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n主君からの質問: ${question}` }] }],
    generationConfig: { temperature: 0.5, maxOutputTokens: 180 }
  };

  const models = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest'];
  let answer = '';

  for (const m of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) continue;
      const data = await res.json();
      const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (txt) { answer = txt.trim(); break; }
    } catch (err) {}
  }

  if (!answer) {
    answer = `「主君、兵法の理は明快！ この手は【${curStep?.reason || tactics?.aim}】を狙う定跡の王道。迷わず前進されよ！」`;
  }

  if (respBox) respBox.innerHTML = answer.replace(/\n/g, '<br>');
  isSenpoAiAsking = false;
}

function syncSenpoPieceScale() {
  const bEl = document.getElementById('senpo-board');
  if (!bEl) return;
  const firstCell = bEl.querySelector('.cell');
  if (firstCell && firstCell.clientWidth > 0) {
    const cellSize = firstCell.clientWidth;
    const calcFontSize = Math.max(10, Math.round(cellSize * 0.38));
    bEl.style.setProperty('--piece-font-size', `${calcFontSize}px`);
  }
}

/* =========================================================
   九、戦法盤面レンダリング ＆ タップ着手
   ========================================================= */
function renderSenpoBoard() {
  const boardEl = document.getElementById('senpo-board');
  if (!boardEl || !senpoBoard) return;

  const existingCells = boardEl.querySelectorAll('.cell');
  const targetStep = currentSenpoTactics?.moves[currentSenpoStepIndex];
  const targetMove = targetStep ? targetStep.player : null;

  if (existingCells.length === 81) {
    let idx = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = existingCells[idx++];
        cell.className = 'cell';
        cell.innerHTML = '';
        cell.onclick = () => onSenpoCellClick(r, c);

        const piece = senpoBoard[r][c];
        if (piece) {
          const pEl = document.createElement('div');
          const isPromoted = (typeof PROMOTED_PIECES !== 'undefined' && PROMOTED_PIECES.includes(piece.code));
          pEl.className = `piece ${piece.owner.toLowerCase()} ${isPromoted ? 'promoted' : ''}`;
          pEl.innerHTML = typeof getPieceDisplayName === 'function' ? getPieceDisplayName(piece.code) : piece.code;
          cell.appendChild(pEl);
        }

        // 選択中ハイライト
        if (senpoSelectedPos && senpoSelectedPos.r === r && senpoSelectedPos.c === c) {
          cell.classList.add('selected');
        }

        // 合法移動先ハイライト
        if (senpoValidMoves.some(m => m.r === r && m.c === c)) {
          if (piece) cell.classList.add('target-capture');
          else cell.classList.add('target-move');
        }

        // 黄金指南ガイド（次に動かすべき駒と移動先）
        if (isSenpoGuideActive && targetMove) {
          if (targetMove.type === 'move' && targetMove.from.r === r && targetMove.from.c === c) {
            cell.classList.add('hint-source');
          }
          if (targetMove.to.r === r && targetMove.to.c === c) {
            cell.classList.add('hint-target');
          }
        }
      }
    }
  } else {
    boardEl.innerHTML = `
      <div class="board-star" id="senpo-star-1"></div>
      <div class="board-star" id="senpo-star-2"></div>
      <div class="board-star" id="senpo-star-3"></div>
      <div class="board-star" id="senpo-star-4"></div>
    `;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.onclick = () => onSenpoCellClick(r, c);

        const piece = senpoBoard[r][c];
        if (piece) {
          const pEl = document.createElement('div');
          const isPromoted = (typeof PROMOTED_PIECES !== 'undefined' && PROMOTED_PIECES.includes(piece.code));
          pEl.className = `piece ${piece.owner.toLowerCase()} ${isPromoted ? 'promoted' : ''}`;
          pEl.innerHTML = typeof getPieceDisplayName === 'function' ? getPieceDisplayName(piece.code) : piece.code;
          cell.appendChild(pEl);
        }
        boardEl.appendChild(cell);
      }
    }
  }

  syncSenpoPieceScale();
}

function renderSenpoHands() {
  const pHandBox = document.getElementById('senpo-player-hand');
  const aiHandBox = document.getElementById('senpo-enemy-hand');
  if (pHandBox) pHandBox.innerHTML = '';
  if (aiHandBox) aiHandBox.innerHTML = '';

  const pieceOrder = ['HI', 'KA', 'KI', 'GI', 'KE', 'KY', 'FU'];
  pieceOrder.forEach(code => {
    const pCount = senpoHands.PLAYER[code] || 0;
    if (pCount > 0 && pHandBox) {
      const pieceEl = document.createElement('div');
      pieceEl.className = 'hand-piece player';
      let countHtml = (pCount > 1) ? `<span class="hand-piece-count">${pCount}</span>` : '';
      pieceEl.innerHTML = `
        <div class="hand-piece-shape">${typeof getPieceDisplayName === 'function' ? getPieceDisplayName(code) : code}</div>
        ${countHtml}
      `;
      pHandBox.appendChild(pieceEl);
    }

    const aiCount = senpoHands.AI[code] || 0;
    if (aiCount > 0 && aiHandBox) {
      const pieceEl = document.createElement('div');
      pieceEl.className = 'hand-piece ai';
      let countHtml = (aiCount > 1) ? `<span class="hand-piece-count">${aiCount}</span>` : '';
      pieceEl.innerHTML = `
        <div class="hand-piece-shape">${typeof getPieceDisplayName === 'function' ? getPieceDisplayName(code) : code}</div>
        ${countHtml}
      `;
      aiHandBox.appendChild(pieceEl);
    }
  });
}

function onSenpoCellClick(r, c) {
  if (!isSenpoActive || !currentSenpoTactics) return;

  const piece = senpoBoard[r][c];

  // 1. すでに駒を選択しており、移動先をクリックした場合
  if (senpoSelectedPos) {
    if (senpoValidMoves.some(m => m.r === r && m.c === c)) {
      executeSenpoPlayerMove({
        type: 'move',
        from: { r: senpoSelectedPos.r, c: senpoSelectedPos.c },
        to: { r, c },
        code: senpoBoard[senpoSelectedPos.r][senpoSelectedPos.c].code
      });
      senpoSelectedPos = null;
      senpoValidMoves = [];
      renderSenpoBoard();
      return;
    }
  }

  // 2. 自軍の駒をクリックして選択（自立型フォールバック完全配備）
  if (piece && piece.owner === 'PLAYER') {
    try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
    senpoSelectedPos = { r, c };
    senpoValidMoves = getDojoSafeMoves(r, c, 'PLAYER', senpoBoard);
    renderSenpoBoard();
    return;
  }

  // 3. 空白マス等のクリックで選択解除
  senpoSelectedPos = null;
  senpoValidMoves = [];
  renderSenpoBoard();
}

function executeSenpoPlayerMove(moveObj) {
  const stepData = currentSenpoTactics.moves[currentSenpoStepIndex];
  if (!stepData) return;

  const exp = stepData.player;

  // 定跡手順との照合
  const isMatch = (
    exp.type === moveObj.type &&
    exp.from.r === moveObj.from.r &&
    exp.from.c === moveObj.from.c &&
    exp.to.r === moveObj.to.r &&
    exp.to.c === moveObj.to.c
  );

  if (!isMatch) {
    if (typeof playPieceSound === 'function') playPieceSound();
    if (typeof triggerCutin === 'function') {
      triggerCutin('定跡の手と異なります！ 再考されよ', false);
    }
    return;
  }

  // 正解着手の適用
  if (typeof playPieceSound === 'function') playPieceSound();

  // スナップショット退避
  senpoMoveHistory.push({
    board: JSON.parse(JSON.stringify(senpoBoard)),
    hands: JSON.parse(JSON.stringify(senpoHands)),
    stepIndex: currentSenpoStepIndex
  });

  applySenpoMoveInternal(moveObj, 'PLAYER');
  renderSenpoBoard();
  renderSenpoHands();

  // 相手の応手がある場合
  if (stepData.enemyReply) {
    setTimeout(() => {
      if (typeof playPieceSound === 'function') playPieceSound();
      applySenpoMoveInternal(stepData.enemyReply, 'AI');
      currentSenpoStepIndex++;
      updateSenpoStepUI();
      renderSenpoBoard();
      renderSenpoHands();
    }, 600);
  } else {
    // 最終手達成！ 免許皆伝
    currentSenpoStepIndex++;
    handleSenpoSuccess();
  }
}

function applySenpoMoveInternal(m, owner) {
  if (m.type === 'move') {
    const movingPiece = senpoBoard[m.from.r][m.from.c];
    const targetPiece = senpoBoard[m.to.r][m.to.c];

    // 駒討捕
    if (targetPiece) {
      let capturedCode = targetPiece.code;
      if (typeof UNPROMOTE_MAP !== 'undefined' && UNPROMOTE_MAP[capturedCode]) {
        capturedCode = UNPROMOTE_MAP[capturedCode];
      }
      senpoHands[owner][capturedCode] = (senpoHands[owner][capturedCode] || 0) + 1;
    }

    senpoBoard[m.to.r][m.to.c] = movingPiece;
    senpoBoard[m.from.r][m.from.c] = null;

    if (m.promote && typeof PROMOTE_MAP !== 'undefined' && PROMOTE_MAP[movingPiece.code]) {
      movingPiece.code = PROMOTE_MAP[movingPiece.code];
    }
  } else if (m.type === 'drop') {
    senpoBoard[m.to.r][m.to.c] = { code: m.code, owner };
    senpoHands[owner][m.code] = Math.max(0, (senpoHands[owner][m.code] || 1) - 1);
  }
}

function handleSenpoSuccess() {
  saveSenpoClearedProgress(currentSenpoTactics.id);

  if (typeof playVictoryFanfare === 'function') playVictoryFanfare();
  if (typeof startCelebrationFireworks === 'function') startCelebrationFireworks();

  if (typeof triggerCutin === 'function') {
    triggerCutin(`【${currentSenpoTactics.name}】完全伝授！`, true);
  }

  const container = document.getElementById('senpo-guide-content-slot');
  if (container) {
    container.innerHTML = `
      <div class="dojo-principle-card card-aim" style="border-color:#ffd700; background:linear-gradient(180deg,#4a2500 0%,#241100 100%);">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-focus">🏆 免許皆伝</span>
        </div>
        <div class="dojo-card-text-primary" style="font-size:12px; color:#ffd700; margin:3px 0;">
          見事なり！ ${currentSenpoTactics.name}を完全体得！
        </div>
        <div class="dojo-card-text-sub" style="color:#ffe6aa;">
          この型の急所を胸に刻み、天下分け目の本戦合戦でも存分に振るわれよ！
        </div>
      </div>
    `;
  }

  const nextBtn = document.getElementById('btn-senpo-next-tactics');
  if (nextBtn) nextBtn.style.display = 'inline-flex';
}

function undoSenpoMove() {
  if (senpoMoveHistory.length === 0) return;
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}

  const prev = senpoMoveHistory.pop();
  senpoBoard = prev.board;
  senpoHands = prev.hands;
  currentSenpoStepIndex = prev.stepIndex;
  senpoSelectedPos = null;
  senpoValidMoves = [];

  const nextBtn = document.getElementById('btn-senpo-next-tactics');
  if (nextBtn) nextBtn.style.display = 'none';

  updateSenpoStepUI();
  renderSenpoBoard();
  renderSenpoHands();
}

function restartCurrentSenpo() {
  if (!currentSenpoTactics) return;
  startSenpoTactics(currentSenpoTactics.id);
}

function backToSenpoList() {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  isSenpoActive = false;
  stopSenpoAudio();

  const selectView = document.getElementById('senpo-select-view');
  const playView = document.getElementById('senpo-play-view');
  if (selectView) selectView.style.display = 'flex';
  if (playView) playView.style.display = 'none';
  renderSenpoTacticsList();
  updateSenpoProgressUI();
}

function goToNextSenpoTactics() {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  const nextBtn = document.getElementById('btn-senpo-next-tactics');
  if (nextBtn) nextBtn.style.display = 'none';

  const list = SENPO_TACTICS_DATA.filter(t => t.category === currentSenpoCategory);
  const curIdx = list.findIndex(t => t.id === currentSenpoTactics?.id);

  if (curIdx !== -1 && curIdx + 1 < list.length) {
    startSenpoTactics(list[curIdx + 1].id);
  } else {
    backToSenpoList();
  }
}

function toggleSenpoGuide() {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  isSenpoGuideActive = !isSenpoGuideActive;
  updateSenpoGuideButton();
  renderSenpoBoard();
}

/* =========================================================
   十、朗読 ＆ 停止トグル完全同期パイプライン
   ========================================================= */
function toggleSenpoSpeech() {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}

  if (isSenpoSpeaking) {
    stopSenpoAudio();
    return;
  }

  const container = document.getElementById('senpo-guide-content-slot');
  if (!container) return;
  const plainText = container.textContent.replace(/\s+/g, ' ').trim();
  speakSenpoAudio(plainText);
}

function setSenpoSpeechButtonState(isPlaying) {
  isSenpoSpeaking = isPlaying;
  const btn = document.getElementById('btn-senpo-speech');
  if (!btn) return;
  if (isPlaying) {
    btn.textContent = '⏹ 停止';
    btn.classList.add('is-playing');
    btn.title = '朗読を停止する';
  } else {
    btn.textContent = '🔊 朗読';
    btn.classList.remove('is-playing');
    btn.title = '指南内容を音声朗読';
  }
}

function stopSenpoAudio() {
  setSenpoSpeechButtonState(false);

  // VOICEVOX停止
  if (typeof window !== 'undefined' && window.VOICEVOX_ENGINE && typeof window.VOICEVOX_ENGINE.stopPipelineReading === 'function') {
    window.VOICEVOX_ENGINE.stopPipelineReading();
  }

  // Web Speech API停止
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakSenpoAudio(textToSpeak) {
  if (!textToSpeak) return;
  const plainText = textToSpeak.replace(/<[^>]+>/g, '').trim();
  if (!plainText) return;

  try { if (typeof initAudio === 'function') initAudio(); } catch (e) {}

  // 停止実行
  stopSenpoAudio();
  setSenpoSpeechButtonState(true);

  // ① VOICEVOXエンジン稼働確認
  if (
    typeof window !== 'undefined' &&
    window.VOICEVOX_ENGINE &&
    typeof window.VOICEVOX_ENGINE.startPipelineReading === 'function' &&
    typeof window.VOICEVOX_ENGINE.isConnected === 'function' &&
    window.VOICEVOX_ENGINE.isConnected()
  ) {
    window.VOICEVOX_ENGINE.startPipelineReading(plainText, () => {
      setSenpoSpeechButtonState(false);
    });
    return;
  }

  // ② Web Speech APIフォールバック
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(plainText);
    u.lang = 'ja-JP';
    u.rate = 1.0;
    u.onend = () => { setSenpoSpeechButtonState(false); };
    u.onerror = () => { setSenpoSpeechButtonState(false); };
    window.speechSynthesis.speak(u);
  } else {
    setSenpoSpeechButtonState(false);
  }
}

/* =========================================================
   十一、グローバルスコープ明示アタッチ（HTMLインライン/外部アクセス完全保証）
   ========================================================= */
if (typeof window !== 'undefined') {
  window.openSenpoShogiModal = openSenpoShogiModal;
  window.closeSenpoShogiModal = closeSenpoShogiModal;
  window.switchSenpoCategoryTab = switchSenpoCategoryTab;
  window.startSenpoTactics = startSenpoTactics;
  window.switchSenpoInlineTab = switchSenpoInlineTab;
  window.switchSenpoGlossaryInline = switchSenpoGlossaryInline;
  window.runSenpoAiAskInline = runSenpoAiAskInline;
  window.undoSenpoMove = undoSenpoMove;
  window.restartCurrentSenpo = restartCurrentSenpo;
  window.backToSenpoList = backToSenpoList;
  window.goToNextSenpoTactics = goToNextSenpoTactics;
  window.toggleSenpoGuide = toggleSenpoGuide;
  window.toggleSenpoSpeech = toggleSenpoSpeech;
  window.stopSenpoAudio = stopSenpoAudio;
  window.updateSenpoBgmButton = updateSenpoBgmButton;
  window.updateSenpoGuideButton = updateSenpoGuideButton;
  window.resetSenpoClearedProgress = resetSenpoClearedProgress;
}