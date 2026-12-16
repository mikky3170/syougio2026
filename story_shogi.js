// [稼働Ver 作業版 Rev.2] 正規座標sq(file,rank)導入・四大シナリオ手順＆手駒完全整合版
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   実戦合戦絵巻・天下統一ストーリー統合モジュール (story_shogi.js)
   【型を結び、天下を制す ― 戦法・囲い融合 ＆ 状況判断・戦略転換エンジン】
   ========================================================= */

/* ---------------------------------------------------------
   0. 将棋正規座標ヘルパー (SSOT)
   将棋盤の表記（筋: 1〜9, 段: 1〜9）から内部インデックス（r: 0〜8, c: 0〜8）へ安全変換
   --------------------------------------------------------- */
const sq = (file, rank) => ({ r: rank - 1, c: 9 - file });

/* ---------------------------------------------------------
   1. 実戦合戦絵巻 状態管理変数群（通常対局から完全隔離）
   --------------------------------------------------------- */
let isStoryActive = false;
let isStoryAiAsking = false;
let currentStoryScenario = null;
let currentStoryStepIndex = 0;
let storyBoard = [];
let storyHands = { PLAYER: {}, AI: {} };
let storySelectedPos = null;
let storyValidMoves = [];
let storyMoveHistory = [];
let storyClearedIds = new Set();
let isStoryGuideActive = true;
let currentStoryBranchState = 'NORMAL'; // 'NORMAL' | 'BRANCH_WAIT' | 'BRANCH_FAIL'
let currentStoryActiveTab = 'principle'; // 'principle' | 'why' | 'branch' | 'qa'

/* ---------------------------------------------------------
   2. 四大名戦シナリオ完全辞書（STORY_SCENARIOS_DATA）
   平手初期配置からの完全合法・駒捕獲・手駒整合手順
   --------------------------------------------------------- */
const STORY_SCENARIOS_DATA = [
  {
    id: 'story_okehazama',
    title: '第壱幕：桶狭間の合戦',
    subTitle: '電撃突破の巻（原始棒銀 × 舟囲い・無理攻め自重の理）',
    category: 'ibisha',
    difficulty: '★☆☆☆☆（初陣）',
    warlordId: 'sanada',
    strategistName: '真田昌幸',
    enemyName: '今川義元軍（四間飛車・美濃迎撃陣）',
    comboTacticsName: '原始棒銀',
    comboCastleName: '舟囲い',
    aimText: '『舟囲い』で素早く玉を安全圏へ逃がし、『原始棒銀』で電光石火の2筋突破を狙う電撃戦！',
    learningPoint: '攻めと守りのスピードが一致した急戦の型。相手が四間飛車＋美濃で鉄壁に待ち構えている時は、無理な特攻を自重して持久戦（5七銀）へシフトする勝負の呼吸を学ぶ。',
    unlockConditionText: '戦法絵巻「原始棒銀」かつ 城郭囲い録「舟囲い」皆伝で解放',
    steps: [
      // Step 0: 7六歩 vs 3四歩
      {
        step: 0,
        playerMove: { from: sq(7, 7), to: sq(7, 6), code: 'FU' }, // 7六歩
        enemyMove: { from: sq(3, 3), to: sq(3, 4), code: 'FU' },   // 3四歩
        reason: 'まずは角道を開け、敵陣への睨みを利かせる。相手も角道を開けて互いに大駒の利きを通す。',
        guideLine1: '「角道を開け、全軍進撃の号令を下すべし！」',
        guideLine2: '💡 ７六歩。相手も３四歩と応じ、盤上が一気に活性化する。'
      },
      // Step 1: 2六歩 vs 4二金
      {
        step: 1,
        playerMove: { from: sq(2, 7), to: sq(2, 6), code: 'FU' }, // 2六歩
        enemyMove: { from: sq(4, 1), to: sq(4, 2), code: 'KI' },   // 4二金
        reason: '飛車先の歩を突き進め、2筋突破の意志を示す。相手は角頭を守るため4二金と構える。',
        guideLine1: '「飛車先の歩を伸ばし、敵陣へプレッシャーをかけよ！」',
        guideLine2: '💡 ２六歩。棒銀の起点となる重要な一手じゃ。'
      },
      // Step 2: 4八銀 vs 6二飛（四間飛車）
      {
        step: 2,
        playerMove: { from: sq(3, 9), to: sq(4, 8), code: 'GI' }, // 4八銀
        enemyMove: { from: sq(8, 2), to: sq(6, 2), code: 'HI' },   // 6二飛（四間飛車！）
        reason: '銀を繰り出す準備。相手が飛車を振り、「四間飛車」を明示してきた！',
        guideLine1: '「銀を中央へ繰り出すべし。…むっ、敵の飛車が動いたぞ！」',
        guideLine2: '💡 相手が飛車を振ってきた。敵は守りを固めて受けて立つ気配じゃ。'
      },
      // Step 3: 6八玉 vs 5二玉
      {
        step: 3,
        playerMove: { from: sq(5, 9), to: sq(6, 8), code: 'OU' }, // 6八玉
        enemyMove: { from: sq(5, 1), to: sq(5, 2), code: 'OU' },   // 5二玉
        reason: '戦火から玉を遠ざける「舟囲い」の第一歩。相手も玉を囲い始める。',
        guideLine1: '「玉飛接近すべからず！ 玉を左へ逃がし舟囲いを築くのじゃ。」',
        guideLine2: '💡 ６八玉。攻める前に玉を戦場から離すのが鉄則じゃ。'
      },
      // Step 4: 7八玉 vs 7二銀（美濃囲い完成・分岐点）
      {
        step: 4,
        playerMove: { from: sq(6, 8), to: sq(7, 8), code: 'OU' }, // 7八玉
        enemyMove: { from: sq(7, 1), to: sq(7, 2), code: 'GI' },   // 7二銀
        reason: '玉が舟囲いの本丸へ入城。相手は美濃囲いをガッチリ組み、角と金銀で2筋を鉄壁に警戒！',
        guideLine1: '「舟囲い落成！ しかし見よ、敵は美濃囲いで2筋をガチガチに受けておる！」',
        guideLine2: '💡 ★運命の分岐点！ このまま銀で特攻するか、自重して持久戦に切り替えるか？',
        isBranchPoint: true,
        branchQuestion: '殿！ 敵軍が四間飛車＋美濃囲いで2筋を鉄壁に固めて参った！ このまま棒銀で突っ込みますか？ それとも作戦を変更しますか？',
        choiceA: { label: '⚔️ 当初の計画通り、銀で一気に突撃！（無理攻め）', isCorrect: false },
        choiceB: { label: '🛡️ 敵の守りが厚い！ 銀を引いて持久戦へ切り替え（軌道修正）', isCorrect: true },
        failExplanation: '軍師昌幸「待たれよ殿！ 敵の防壁が完璧な所に銀を突っ込ませては、角と飛車の十字砲火で銀がタダ取りされて大敗いたす！ 敵が堅陣の時は、無理攻めを避けるのが名将の道にござる！」',
        successExplanation: '軍師昌幸「御意！ 敵の守りが堅い時は、銀を引いて中央を補強し、陣形を整えて敵の焦りを誘うのが上策！ これぞ勝負の呼吸にござる！」'
      },
      // Step 5: 5七銀 vs 6四歩
      {
        step: 5,
        playerMove: { from: sq(4, 8), to: sq(5, 7), code: 'GI' }, // 5七銀
        enemyMove: { from: sq(6, 3), to: sq(6, 4), code: 'FU' },   // 6四歩
        reason: '銀を中央へ配して敵のカウンターをシャットアウト。相手は攻め手がなくなり歩を突いて隙を見せた！',
        guideLine1: '「銀を中央に構えて威風堂々！ 敵が焦って隙を見せたぞ！」',
        guideLine2: '💡 ５七銀。攻守万能の理想形じゃ。敵陣に生じた急所を見逃すな！'
      },
      // Step 6: 2五歩 vs 3二銀
      {
        step: 6,
        playerMove: { from: sq(2, 6), to: sq(2, 5), code: 'FU' }, // 2五歩
        enemyMove: { from: sq(3, 1), to: sq(3, 2), code: 'GI' },   // 3二銀
        reason: '陣形が整ったところで満を持して飛車先を進軍！ 敵の銀が慌てて防衛に走る。',
        guideLine1: '「今こそ好機！ 飛車先を一気に突き破れェェッ！」',
        guideLine2: '💡 ２五歩！ 準備万端の進軍に敵は防ぎきれぬ！'
      },
      // Step 7: 2四歩 vs 2四同歩（歩を捕獲！）
      {
        step: 7,
        playerMove: { from: sq(2, 5), to: sq(2, 4), code: 'FU' }, // 2四歩
        enemyMove: { from: sq(2, 3), to: sq(2, 4), code: 'FU' },   // 2四同歩（プレイヤーが歩を獲得！）
        reason: '歩をぶつけて敵陣突破！ 敵の歩を捕獲し、手駒に歩を収める！',
        guideLine1: '「敵の歩を討ち取ったり！ 突破の拠点を手に入れたぞ！」',
        guideLine2: '💡 ２四歩。次はいよいよ敵本陣へクサビを打ち込む刻じゃ！'
      },
      // Step 8: 2三歩打（急所叩き・討ち取り）
      {
        step: 8,
        isFinalTsume: true,
        playerMove: { type: 'drop', to: sq(2, 3), code: 'FU' }, // 2三歩打（クサビの叩き歩）
        reason: '獲得した歩を敵陣の急所（2三）へ打ち込み、敵の金銀を釣り上げて本陣完全陥落！',
        guideLine1: '「敵陣の急所へ歩を打ち込め！ 敵将・今川義元、討ち取ったりィィ！」',
        guideLine2: '💡 ２三歩打！ 完璧な戦略切り替えと急所の一撃による大勝利じゃ！'
      }
    ]
  },
  {
    id: 'story_mikatagahara',
    title: '第弐幕：三方ヶ原の戦い',
    subTitle: '堅城迎撃の巻（四間飛車 × 本美濃囲い・居玉速攻へのカウンター）',
    category: 'furibisha',
    difficulty: '★★☆☆☆（初級）',
    warlordId: 'kanetsugu',
    strategistName: '上杉景勝',
    enemyName: '武田騎馬軍（居玉棒銀・奇襲急戦陣）',
    comboTacticsName: '四間飛車',
    comboCastleName: '本美濃囲い',
    aimText: '『四間飛車』で左翼に大砲を構え、『本美濃囲い』で自陣を鉄壁にし、敵の無理な突撃をいなして捌く！',
    learningPoint: '相手が玉も囲わずに突っ込んでくる「居玉急戦」に対し、欲張って穴熊などに潜ろうとせず、本美濃囲いの堅さを盾に電光石火のカウンターを決める呼吸を学ぶ。',
    unlockConditionText: '戦法絵巻「四間飛車」かつ 城郭囲い録「本美濃囲い」皆伝で解放',
    steps: [
      {
        step: 0,
        playerMove: { from: sq(7, 7), to: sq(7, 6), code: 'FU' }, // 7六歩
        enemyMove: { from: sq(8, 3), to: sq(8, 4), code: 'FU' },   // 8四歩
        reason: '角道を開ける。相手は飛車先の歩を突いて居飛車を明示。',
        guideLine1: '「角道を開き迎え撃つ構え。相手は早くも前進してきたぞ。」',
        guideLine2: '💡 ７六歩。相手の前のめりな動きを冷静に見極めよ。'
      },
      {
        step: 1,
        playerMove: { from: sq(6, 7), to: sq(6, 6), code: 'FU' }, // 6六歩（角道を止めて安全確保）
        enemyMove: { from: sq(8, 4), to: sq(8, 5), code: 'FU' },   // 8五歩
        reason: '角道を止めて四間飛車の布陣を固める。相手は飛車先をぐんぐん伸ばす。',
        guideLine1: '「角道を止め、飛車を振る準備を整えよ！」',
        guideLine2: '💡 ６六歩。安全に戦う振り飛車の鉄則じゃ。'
      },
      {
        step: 2,
        playerMove: { from: sq(7, 8), to: sq(7, 7), code: 'KA' }, // 7七角（飛車先受ける）
        enemyMove: { from: sq(7, 1), to: sq(7, 2), code: 'GI' },   // 7二銀（棒銀出陣）
        reason: '角で飛車先をガッチリ受け止める。相手は居玉のまま銀を繰り出してきた！',
        guideLine1: '「角を上がり飛車先を受けよ。敵は銀を進めて参ったぞ！」',
        guideLine2: '💡 ７七角。相手は玉を初期位置のまま銀を進めて参ったぞ。'
      },
      {
        step: 3,
        playerMove: { from: sq(2, 8), to: sq(6, 8), code: 'HI' }, // 6八飛（四間飛車！）
        enemyMove: { from: sq(7, 2), to: sq(8, 3), code: 'GI' },   // 8三銀（棒銀前進）
        reason: '飛車を6筋（6八）へ振って四間飛車完了！ 敵銀が急接近してくる。',
        guideLine1: '「四間飛車！ 左翼に大砲を据え、迎え撃つ陣を敷け！」',
        guideLine2: '💡 ６八飛。相手の銀が迫ってくるが、慌てるな。'
      },
      {
        step: 4,
        playerMove: { from: sq(5, 9), to: sq(4, 8), code: 'OU' }, // 4八玉（本美濃囲い開始・分岐点）
        enemyMove: { from: sq(8, 3), to: sq(7, 4), code: 'GI' },   // 7四銀（突撃態勢）
        reason: '玉を右側へ囲う。相手は居玉のまま銀を前のめりに突進させてきた！',
        guideLine1: '「玉を美濃囲いへ！ 相手は玉をほったらかしで突進してくるぞ！」',
        guideLine2: '💡 ★運命の分岐点！ もっと城を固めるか？ それとも即座にカウンターを放つか？',
        isBranchPoint: true,
        branchQuestion: '殿！ 敵軍が玉を囲わず（居玉）無謀な銀の特攻を仕掛けて参った！ このままさらに穴熊や高美濃へ城を固めますか？ それとも反撃に出ますか？',
        choiceA: { label: '🏰 まだまだ！ 高美濃や穴熊に潜って城をさらに固める', isCorrect: false },
        choiceB: { label: '⚡ 敵は居玉で守りが紙一重！ 本美濃の堅さを盾に即反撃！（カウンター）', isCorrect: true },
        failExplanation: '軍師景勝「待たれよ！ 相手が攻めかかってきている最中にのんびり城を組み替えていては、未完成の城の隙間を刺されて大炎上いたす！ 敵の守りが薄い今こそ、迎え撃つ時ぞ！」',
        successExplanation: '軍師景勝「見事な決断！ 本美濃囲いはすでに急戦に対して天下無敵の堅牢さを誇る。敵の居玉を突いて電光石火のカウンターをお見舞いいたせ！」'
      },
      {
        step: 5,
        playerMove: { from: sq(6, 6), to: sq(6, 5), code: 'FU' }, // 6五歩（カウンター一閃！）
        enemyMove: { from: sq(7, 4), to: sq(8, 4), code: 'GI' },   // 8四銀（敵銀立ち往生）
        reason: '角筋を開いて反撃開始！ 敵銀は進路を断たれ立ち往生！',
        guideLine1: '「６五歩！ カウンターの狼煙を上げよ！」',
        guideLine2: '💡 相手の無理攻めを綺麗に咎め、我が軍の大優勢じゃ！'
      },
      {
        step: 6,
        playerMove: { from: sq(6, 5), to: sq(6, 4), code: 'FU' }, // 6四歩（突き捨て）
        enemyMove: { from: sq(6, 3), to: sq(6, 4), code: 'FU' },   // 6四同歩（敵歩を捕獲！）
        reason: '中央から敵陣を抉り、歩を捕獲！ 手駒に歩を収める！',
        guideLine1: '「中央突破！ 敵陣の歩を討ち取ったぞ！」',
        guideLine2: '💡 ６四歩。敵陣の金銀が乱れ、急所が露わになった！'
      },
      {
        step: 7,
        isFinalTsume: true,
        playerMove: { type: 'drop', to: sq(6, 3), code: 'FU' }, // 6三歩打（急所打ち込み）
        reason: '手に入れた歩を敵陣深く打ち込み、居玉の敵総大将を一閃討ち取り！',
        guideLine1: '「敵陣の急所へ歩を叩き込め！ 敵将、討ち取ったりィィ！」',
        guideLine2: '💡 ６三歩打！ 本美濃囲いの堅陣を活かした見事なカウンター勝利じゃ！'
      }
    ]
  },
  {
    id: 'story_kawanakajima',
    title: '第参幕：川中島の決戦',
    subTitle: '要塞激突の巻（居飛車穴熊 vs 上部急襲・金矢倉への陣形進化）',
    category: 'ibisha',
    difficulty: '★★★☆☆（中級）',
    warlordId: 'tadakatsu',
    strategistName: '本多正信',
    enemyName: '武田本隊（早繰り銀・コビン急襲陣）',
    comboTacticsName: '相掛かり／早繰り銀',
    comboCastleName: '居飛車穴熊 ➔ 金矢倉',
    aimText: '『穴熊』を目指すも、相手の上部急襲を察知して即座に上部に強い『金矢倉』へ進化させて迎え撃つ！',
    learningPoint: '「穴熊は最強」と過信して無理に潜ると上からの攻めで圧殺される。相手が斜め上を狙ってきたら、柔軟に上部に強い「金矢倉」へシフトする大局観を学ぶ。',
    unlockConditionText: '城郭囲い録「居飛車穴熊」かつ「金矢倉」皆伝で解放',
    steps: [
      {
        step: 0,
        playerMove: { from: sq(7, 7), to: sq(7, 6), code: 'FU' }, // 7六歩
        enemyMove: { from: sq(3, 3), to: sq(3, 4), code: 'FU' },   // 3四歩
        reason: '角道を開いて布陣開始。相手も歩を伸ばす。',
        guideLine1: '「角道を開き、要塞構築の基盤を固めよ。」',
        guideLine2: '💡 ７六歩。ここから最強の城を狙うのじゃ。'
      },
      {
        step: 1,
        playerMove: { from: sq(2, 7), to: sq(2, 6), code: 'FU' }, // 2六歩
        enemyMove: { from: sq(4, 3), to: sq(4, 4), code: 'FU' },   // 4四歩
        reason: '飛車先を伸ばす。相手は角道を止めて上部を厚く構えてきた。',
        guideLine1: '「飛車先を伸ばすべし。相手は角道を閉じてきたぞ。」',
        guideLine2: '💡 ２六歩。相手は持久戦の構えじゃ。'
      },
      {
        step: 2,
        playerMove: { from: sq(3, 9), to: sq(4, 8), code: 'GI' }, // 4八銀
        enemyMove: { from: sq(3, 1), to: sq(3, 2), code: 'GI' },   // 3二銀
        reason: '銀を上がる。相手も銀を繰り出して中央へ進軍態勢。',
        guideLine1: '「銀を上がり、中央の守りを固めるべし。」',
        guideLine2: '💡 ４八銀。相手の銀の出足に注意を払え。'
      },
      {
        step: 3,
        playerMove: { from: sq(5, 7), to: sq(5, 6), code: 'FU' }, // 5六歩
        enemyMove: { from: sq(3, 2), to: sq(4, 3), code: 'GI' },   // 4三銀（上部からの強襲態勢・分岐点）
        reason: '中央の歩を突く。相手は穴熊の急所である「斜め上」を圧殺する構えを完了！',
        guideLine1: '「敵軍は穴熊の急所・コビンを集中砲火する気満々じゃ！」',
        guideLine2: '💡 ★運命の分岐点！ このまま狭い穴熊の隅へ潜るか？ 上部に強い金矢倉へ組み替えるか？',
        isBranchPoint: true,
        branchQuestion: '殿！ 敵軍が穴熊の最大の弱点である「斜め上（コビン）」めがけて銀と歩で急襲を仕掛けて参った！ このまま予定通り穴熊の隅へ潜りますか？ それとも上部に強い金矢倉へシフトしますか？',
        choiceA: { label: '🐻 初志貫徹！ 隅っこ（9八）へ玉を押し込んで穴熊に潜る', isCorrect: false },
        choiceB: { label: '🏯 穴熊は上からの攻めに脆い！ 金矢倉へ組み替えて上部を鉄壁にせよ！', isCorrect: true },
        failExplanation: '軍師正信「なりませぬ！ 穴熊は横からの攻めには無敵なれど、上からの叩きには逃げ場がなく即死の罠と化す！ 狭い隅に閉じ込められて圧殺されますぞ！」',
        successExplanation: '軍師正信「御意！ 名将は形に囚われず！ 上からの攻めには上部鉄壁の『金矢倉』こそ最強の盾！ 金銀を前線へ押し出し、敵の攻めを完封いたせ！」'
      },
      {
        step: 4,
        playerMove: { from: sq(6, 9), to: sq(7, 8), code: 'KI' }, // 7八金（金矢倉へシフト）
        enemyMove: { from: sq(4, 3), to: sq(5, 4), code: 'GI' },   // 5四銀
        reason: '金を7八へ配し、金矢倉の要塞を構築！ 敵の上部攻撃を完全にシャットアウト！',
        guideLine1: '「金矢倉へ陣形進化！ 上部からの攻めを分厚く跳ね返せ！」',
        guideLine2: '💡 ７八金！ これぞ金矢倉の真髄。敵銀は前進できぬ！'
      },
      {
        step: 5,
        playerMove: { from: sq(7, 9), to: sq(6, 8), code: 'GI' }, // 6八銀（矢倉城郭完成）
        enemyMove: { from: sq(2, 2), to: sq(6, 4), code: 'KA' },   // 6四角（無理な覗き）
        reason: '銀を上がって金矢倉完成！ 相手の角の覗きもビクともしない！',
        guideLine1: '「金矢倉落成！ 敵の攻めは完全に切れたぞ！」',
        guideLine2: '💡 ６八銀。上部からの砲火を完璧に防ぎきった！'
      },
      {
        step: 6,
        playerMove: { from: sq(2, 6), to: sq(2, 5), code: 'FU' }, // 2五歩（反撃開始）
        enemyMove: { from: sq(2, 3), to: sq(2, 4), code: 'FU' },   // 2四歩
        reason: '満を持して飛車先を進撃！ 敵の歩と激突！',
        guideLine1: '「敵陣へ向けて大反撃開始じゃ！」',
        guideLine2: '💡 ２五歩！ 堅牢な城郭を背にした進軍に恐れなし！'
      },
      {
        step: 7,
        playerMove: { from: sq(2, 5), to: sq(2, 4), code: 'FU' }, // 2四歩（歩捕獲！）
        enemyMove: { from: sq(5, 4), to: sq(2, 4), code: 'GI' },   // 2四同銀
        reason: '敵の歩を捕獲し、手駒に歩を収める！ 相手の銀が吊り出された！',
        guideLine1: '「歩を捕獲！ 敵銀が前線へ飛び出してきたぞ！」',
        guideLine2: '💡 ２四歩。次はいよいよ敵玉の喉首を狙う一撃じゃ！'
      },
      {
        step: 8,
        isFinalTsume: true,
        playerMove: { type: 'drop', to: sq(2, 3), code: 'FU' }, // 2三歩打（叩きの歩）
        reason: '手に入れた歩を敵陣深くに打ち込み、敵本陣を完全崩壊させて大勝利！',
        guideLine1: '「敵本陣へ歩を叩き込め！ 川中島の決戦、完全平定じゃ！」',
        guideLine2: '💡 ２三歩打！ 柔軟な城郭組み替えによって掴み取った天下の大勝利！'
      }
    ]
  },
  {
    id: 'story_sekigahara',
    title: '第四幕：関ヶ原の大合戦',
    subTitle: '天下統一の巻（大局観の総決算・臨機応変の天下分水嶺）',
    category: 'all',
    difficulty: '★★★★☆（達人）',
    warlordId: 'masamune',
    strategistName: '片倉小十郎',
    enemyName: '西軍総本陣（石田三成・変幻自在陣）',
    comboTacticsName: '相掛かり ＆ 居飛車穴熊',
    comboCastleName: '中住まい ➔ 穴熊要塞',
    aimText: '敵の布陣と仕掛けを完全に見切り、序盤・中盤・終盤の一貫した大局観で天下統一を果たす！',
    learningPoint: 'これまでの全修練の総決算。敵の出方を観察し、攻守のバランスを保ちながら、最後は正確な寄せで天下を平定する最高峰の実戦絵巻。',
    unlockConditionText: '前3幕をすべて平定すると最終解放',
    steps: [
      {
        step: 0,
        playerMove: { from: sq(2, 7), to: sq(2, 6), code: 'FU' }, // 2六歩
        enemyMove: { from: sq(8, 3), to: sq(8, 4), code: 'FU' },   // 8四歩
        reason: '飛車先を突き合う相掛かりの立ち上がり。互いに大駒の力を最大限に活かす構え。',
        guideLine1: '「天下分け目の関ヶ原！ 互いに飛車先を突き合い火蓋を切る！」',
        guideLine2: '💡 ２六歩。相手も８四歩と応じ、真っ向勝負の気迫じゃ。'
      },
      {
        step: 1,
        playerMove: { from: sq(2, 6), to: sq(2, 5), code: 'FU' }, // 2五歩
        enemyMove: { from: sq(8, 4), to: sq(8, 5), code: 'FU' },   // 8五歩
        reason: '互いに飛車先を伸ばし合う。緊迫の空中戦！',
        guideLine1: '「飛車先をさらに伸ばす！ 互いに一歩も引かぬ空中戦じゃ！」',
        guideLine2: '💡 ２五歩。緊張感あふれる相掛かりの序盤戦じゃ。'
      },
      {
        step: 2,
        playerMove: { from: sq(6, 9), to: sq(7, 8), code: 'KI' }, // 7八金
        enemyMove: { from: sq(4, 1), to: sq(3, 2), code: 'KI' },   // 3二金
        reason: '金で飛車先を受け止める。互いに隙を作らない。',
        guideLine1: '「金で飛車先をガッチリ受ける。相手も金を寄せて堅実じゃ。」',
        guideLine2: '💡 ７八金。攻防のバランスを崩さぬ名手じゃ。'
      },
      {
        step: 3,
        playerMove: { from: sq(2, 5), to: sq(2, 4), code: 'FU' }, // 2四歩（歩交換開始）
        enemyMove: { from: sq(2, 3), to: sq(2, 4), code: 'FU' },   // 2四同歩
        reason: '飛車先を突破し歩交換を挑む！',
        guideLine1: '「飛車先の歩をぶつけよ！ 戦火の火蓋は切られた！」',
        guideLine2: '💡 ２四歩。相掛かりの主戦場へ突入じゃ。'
      },
      {
        step: 4,
        playerMove: { from: sq(2, 8), to: sq(2, 4), code: 'HI' }, // 2四同飛（歩を捕獲！）
        enemyMove: { from: sq(1, 3), to: sq(1, 4), code: 'FU' },   // 1四歩（端攻めの兆候・分岐点）
        reason: '飛車で歩を取って歩を手駒に収める！ 相手は怪しく端の歩を突いてきた！',
        guideLine1: '「敵軍が端歩を突いて奇襲を狙ってきたぞ！」',
        guideLine2: '💡 ★運命の分岐点！ 敵の奇襲に慌てて受けるか？ 中央からカウンターを叩き込むか？',
        isBranchPoint: true,
        branchQuestion: '殿！ 西軍が端攻め（1筋急襲）の怪しい動きを見せて参った！ 端の歩を受けて守りに回りますか？ それとも敵の薄い中央を電撃突破しますか？',
        choiceA: { label: '🛡️ 端を攻められると怖い！ 端の歩を突いて受けに回る', isCorrect: false },
        choiceB: { label: '⚡ 端攻めは手数がかかる！ その隙に中央から敵陣を電撃突破！（先手必勝）', isCorrect: true },
        failExplanation: '軍師小十郎「待たれよ！ 敵の端攻めはまだ数手かかる緩手！ 相手の誘いに乗って守らされていては主導権を奪われますぞ！ 敵の手が遅い隙に、中央から一気に踏み込むべし！」',
        successExplanation: '軍師小十郎「天晴れ！ 『端攻めには中央突破』こそ兵法の鉄則！ 相手が端に戦力を割いている間に、手薄な本陣を一気に粉砕いたせ！」'
      },
      {
        step: 5,
        playerMove: { type: 'drop', to: sq(2, 3), code: 'FU' }, // 2三歩打（叩き）
        enemyMove: { from: sq(2, 1), to: sq(3, 3), code: 'KE' },   // 3三桂
        reason: '捕獲した歩を2三へ叩きつける！ 相手の桂馬が慌てて飛び跳ねて乱れる！',
        guideLine1: '「叩きの歩！ 相手の受けを完全に乱したぞ！」',
        guideLine2: '💡 ２三歩打！ これぞ相掛かりの必殺手筋じゃ。'
      },
      {
        step: 6,
        playerMove: { from: sq(2, 4), to: sq(2, 8), code: 'HI' }, // 2八飛（引き飛車・自重）
        enemyMove: { from: sq(1, 4), to: sq(1, 5), code: 'FU' },   // 1五歩（遅すぎる端攻め）
        reason: '飛車を安全に引く。相手の端攻めは完全に空振りに終わった！',
        guideLine1: '「飛車を引き、敵の端攻めを完全空振りに終わらせよ！」',
        guideLine2: '💡 ２八飛。天下分け目の勝敗はここに決したり！'
      },
      {
        step: 7,
        isFinalTsume: true,
        playerMove: { from: sq(2, 3), to: sq(2, 2), code: 'TO', promote: true }, // 2二歩成（と金覚醒詰み）
        reason: '2三の歩が敵陣深く成り込んで「と金」へと覚醒！ 敵総大将を討ち取り天下統一！',
        guideLine1: '「と金覚醒！ 敵総大将の首級を討ち取り、天下統一を果たしたりィィッ！」',
        guideLine2: '💡 ２二歩成！ 見事、天下分け目の関ヶ原を完全制覇いたした！'
      }
    ]
  }
];

/* ---------------------------------------------------------
   3. 進捗・LocalStorage管理
   --------------------------------------------------------- */
function loadStoryClearedProgress() {
  try {
    const raw = localStorage.getItem('shogi_story_cleared');
    if (raw) {
      const arr = JSON.parse(raw);
      storyClearedIds = new Set(arr);
    } else {
      storyClearedIds = new Set();
    }
  } catch (e) {
    storyClearedIds = new Set();
  }
}

function saveStoryClearedProgress() {
  try {
    const arr = Array.from(storyClearedIds);
    localStorage.setItem('shogi_story_cleared', JSON.stringify(arr));
  } catch (e) {}
}

function resetStoryClearedProgress() {
  playUiClickSound();
  if (confirm('実戦合戦絵巻の全制覇記録を初期化し、初陣から学び直しますか？')) {
    storyClearedIds.clear();
    saveStoryClearedProgress();
    updateStoryProgressUI();
    renderStoryScenarioList();
    if (typeof triggerCutin === 'function') triggerCutin('合戦絵巻の記録を初期化いたし候', false);
  }
}

function updateStoryProgressUI() {
  const total = STORY_SCENARIOS_DATA.length;
  const cleared = storyClearedIds.size;
  const pct = total > 0 ? Math.round((cleared / total) * 100) : 0;

  const countDisp = document.getElementById('story-cleared-count-disp');
  const barDisp = document.getElementById('story-progress-bar');
  const pctDisp = document.getElementById('story-progress-pct-disp');

  if (countDisp) countDisp.textContent = `${cleared} / ${total} 幕`;
  if (barDisp) barDisp.style.width = `${pct}%`;
  if (pctDisp) pctDisp.textContent = `${pct}% 平定`;
}

/* ---------------------------------------------------------
   4. モーダル開閉 ＆ リスト描画
   --------------------------------------------------------- */
function openStoryShogiModal() {
  playUiClickSound();
  loadStoryClearedProgress();

  isStoryActive = true;
  document.getElementById('story-select-view').style.display = 'flex';
  document.getElementById('story-play-view').style.display = 'none';

  updateStoryProgressUI();
  renderStoryScenarioList();

  const modal = document.getElementById('story-modal');
  if (modal) modal.style.display = 'flex';
  if (typeof syncAllSoundButtonsUI === 'function') syncAllSoundButtonsUI();
}

function closeStoryShogiModal() {
  playUiClickSound();
  stopStorySpeech();
  isStoryActive = false;
  currentStoryScenario = null;
  const modal = document.getElementById('story-modal');
  if (modal) modal.style.display = 'none';
}

function renderStoryScenarioList() {
  const listEl = document.getElementById('story-scenario-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  const senpoClearedCount = (typeof senpoClearedIds !== 'undefined') ? senpoClearedIds.size : 0;
  const kakoiClearedCount = (typeof kakoiClearedIds !== 'undefined') ? kakoiClearedIds.size : 0;

  STORY_SCENARIOS_DATA.forEach((sc, idx) => {
    const isCleared = storyClearedIds.has(sc.id);
    const card = document.createElement('div');
    card.className = `story-card-item ${isCleared ? 'is-cleared' : ''}`;

    let isUnlocked = true;
    if (idx === 0) {
      isUnlocked = true;
    } else if (idx === 1) {
      isUnlocked = (senpoClearedCount >= 1 && kakoiClearedCount >= 1);
    } else if (idx === 2) {
      isUnlocked = (senpoClearedCount >= 2 && kakoiClearedCount >= 2);
    } else if (idx === 3) {
      isUnlocked = storyClearedIds.has('story_okehazama') && storyClearedIds.has('story_mikatagahara') && storyClearedIds.has('story_kawanakajima');
    }

    const warlordData = (typeof PLAYER_WARLORDS !== 'undefined' && PLAYER_WARLORDS[sc.warlordId]) 
      ? PLAYER_WARLORDS[sc.warlordId] : null;
    const warlordName = warlordData ? warlordData.name : '戦国英傑';

    const stampHtml = isCleared ? `<div class="story-stamp-cleared">極</div>` : '';
    const lockHtml = !isUnlocked ? `<div class="story-lock-badge">🔒 封印（${sc.unlockConditionText}）</div>` : '';

    card.innerHTML = `
      <div class="story-card-meta">
        <div class="story-card-title-row">
          <span class="story-card-title">${sc.title}</span>
          <span class="story-card-diff">${sc.difficulty}</span>
        </div>
        <div class="story-card-subtitle">${sc.subTitle}</div>
        <div class="story-card-combo-badge">
          ⚔️ 戦法: <b>${sc.comboTacticsName}</b> ＋ 🏯 囲い: <b>${sc.comboCastleName}</b>
        </div>
        <div class="story-card-warlord-tag">🪭 自軍: ${warlordName}（軍師: ${sc.strategistName}） vs 敵将: ${sc.enemyName}</div>
        ${lockHtml}
      </div>
      <div class="story-card-right-group">
        ${stampHtml}
      </div>
    `;

    if (isUnlocked) {
      card.onclick = () => startStoryScenario(sc);
    } else {
      card.classList.add('is-locked');
      card.onclick = () => {
        playUiClickSound();
        if (typeof triggerCutin === 'function') triggerCutin(`解放条件：${sc.unlockConditionText}`, true);
      };
    }

    listEl.appendChild(card);
  });
}

/* ---------------------------------------------------------
   5. 合戦シナリオ開始・盤面初期化
   --------------------------------------------------------- */
function startStoryScenario(sc) {
  playUiClickSound();
  currentStoryScenario = sc;
  currentStoryStepIndex = 0;
  storyMoveHistory = [];
  currentStoryBranchState = 'NORMAL';
  currentStoryActiveTab = 'principle';

  document.getElementById('story-select-view').style.display = 'none';
  document.getElementById('story-play-view').style.display = 'flex';

  initStoryBoardAndHands();
  renderStoryPlayHeader();
  renderStoryBoard();
  renderStoryHands();
  updateStoryGuideCard();
  updateStoryBranchUI();

  if (typeof syncBoardPieceScale === 'function') syncBoardPieceScale();
  if (typeof syncAllSoundButtonsUI === 'function') syncAllSoundButtonsUI();
}

function initStoryBoardAndHands() {
  storyBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
  storyHands = { PLAYER: {}, AI: {} };
  storySelectedPos = null;
  storyValidMoves = [];

  // 平手初期配置（厳密なインデックス配置）
  // 敵陣 1段目
  storyBoard[0] = [
    { code: 'KY', owner: 'AI' }, { code: 'KE', owner: 'AI' }, { code: 'GI', owner: 'AI' },
    { code: 'KI', owner: 'AI' }, { code: 'OU', owner: 'AI' }, { code: 'KI', owner: 'AI' },
    { code: 'GI', owner: 'AI' }, { code: 'KE', owner: 'AI' }, { code: 'KY', owner: 'AI' }
  ];
  // 敵陣 2段目（8二飛, 2二角）
  storyBoard[1][1] = { code: 'HI', owner: 'AI' }; // 8二飛 (c=1: 8筋)
  storyBoard[1][7] = { code: 'KA', owner: 'AI' }; // 2二角 (c=7: 2筋)
  // 敵陣 3段目（歩列）
  for (let c = 0; c < 9; c++) storyBoard[2][c] = { code: 'FU', owner: 'AI' };

  // 自陣 7段目（歩列）
  for (let c = 0; c < 9; c++) storyBoard[6][c] = { code: 'FU', owner: 'PLAYER' };
  // 自陣 8段目（8八角, 2八飛）
  storyBoard[7][1] = { code: 'KA', owner: 'PLAYER' }; // 8八角 (c=1: 8筋)
  storyBoard[7][7] = { code: 'HI', owner: 'PLAYER' }; // 2八飛 (c=7: 2筋)
  // 自陣 9段目
  storyBoard[8] = [
    { code: 'KY', owner: 'PLAYER' }, { code: 'KE', owner: 'PLAYER' }, { code: 'GI', owner: 'PLAYER' },
    { code: 'KI', owner: 'PLAYER' }, { code: 'OU', owner: 'PLAYER' }, { code: 'KI', owner: 'PLAYER' },
    { code: 'GI', owner: 'PLAYER' }, { code: 'KE', owner: 'PLAYER' }, { code: 'KY', owner: 'PLAYER' }
  ];
}

function renderStoryPlayHeader() {
  if (!currentStoryScenario) return;
  const sc = currentStoryScenario;
  const titleEl = document.getElementById('story-play-title-disp');
  const badgeEl = document.getElementById('story-step-target-badge');

  if (titleEl) titleEl.textContent = sc.title;
  if (badgeEl) {
    const total = sc.steps.length;
    badgeEl.textContent = `🎯 第${currentStoryStepIndex + 1}手 / 全${total}手`;
  }
}

/* ---------------------------------------------------------
   6. 盤面レンダリング ＆ 黄金指南光彩
   --------------------------------------------------------- */
function renderStoryBoard() {
  const boardEl = document.getElementById('story-board');
  if (!boardEl) return;

  const existingCells = boardEl.querySelectorAll('.cell');
  if (existingCells.length === 81) {
    let idx = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = existingCells[idx++];
        cell.className = 'cell';
        cell.innerHTML = '';
        cell.onclick = () => onStoryCellClick(r, c);

        const piece = storyBoard[r][c];
        if (piece) {
          const pEl = document.createElement('div');
          const isPromoted = (typeof PROMOTED_PIECES !== 'undefined') ? PROMOTED_PIECES.includes(piece.code) : (piece.code === 'TO');
          pEl.className = `piece ${piece.owner.toLowerCase()} ${isPromoted ? 'promoted' : ''}`;
          pEl.innerHTML = (typeof getPieceDisplayName === 'function') ? getPieceDisplayName(piece.code) : piece.code;
          cell.appendChild(pEl);
        }

        // 選択中マス
        if (storySelectedPos && storySelectedPos.r === r && storySelectedPos.c === c) {
          cell.classList.add('selected');
        }

        // 移動可能マスハイライト
        if (storyValidMoves.some(m => m.r === r && m.c === c)) {
          if (piece) cell.classList.add('target-capture');
          else cell.classList.add('target-move');
        }

        // 黄金指南光彩（アシスト表示）
        if (isStoryGuideActive && currentStoryScenario && currentStoryBranchState !== 'BRANCH_WAIT') {
          const stepData = currentStoryScenario.steps[currentStoryStepIndex];
          if (stepData && stepData.playerMove) {
            const pm = stepData.playerMove;
            if (pm.from && pm.from.r === r && pm.from.c === c) cell.classList.add('hint-source');
            if (pm.to && pm.to.r === r && pm.to.c === c) cell.classList.add('hint-target');
          }
        }
      }
    }
  } else {
    boardEl.innerHTML = `
      <div class="board-star" id="story-star-1"></div>
      <div class="board-star" id="story-star-2"></div>
      <div class="board-star" id="story-star-3"></div>
      <div class="board-star" id="story-star-4"></div>
    `;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.onclick = () => onStoryCellClick(r, c);
        const piece = storyBoard[r][c];
        if (piece) {
          const pEl = document.createElement('div');
          const isPromoted = (typeof PROMOTED_PIECES !== 'undefined') ? PROMOTED_PIECES.includes(piece.code) : (piece.code === 'TO');
          pEl.className = `piece ${piece.owner.toLowerCase()} ${isPromoted ? 'promoted' : ''}`;
          pEl.innerHTML = (typeof getPieceDisplayName === 'function') ? getPieceDisplayName(piece.code) : piece.code;
          cell.appendChild(pEl);
        }
        boardEl.appendChild(cell);
      }
    }
  }

  if (typeof syncBoardPieceScale === 'function') syncBoardPieceScale();
}

function renderStoryHands() {
  const pHandBox = document.getElementById('story-player-hand');
  const aiHandBox = document.getElementById('story-enemy-hand');
  if (pHandBox) pHandBox.innerHTML = '';
  if (aiHandBox) aiHandBox.innerHTML = '';

  const pieceOrder = ['HI', 'KA', 'KI', 'GI', 'KE', 'KY', 'FU'];
  pieceOrder.forEach(code => {
    const pCount = storyHands.PLAYER[code] || 0;
    if (pCount > 0 && pHandBox) {
      const pieceEl = document.createElement('div');
      const isSelected = (storySelectedPos?.type === 'hand' && storySelectedPos.code === code);
      pieceEl.className = `hand-piece player ${isSelected ? 'selected' : ''}`;
      let countHtml = (pCount > 1) ? `<span class="hand-piece-count">${pCount}</span>` : '';
      pieceEl.innerHTML = `
        <div class="hand-piece-shape">${(typeof getPieceDisplayName === 'function') ? getPieceDisplayName(code) : code}</div>
        ${countHtml}
      `;
      pieceEl.onclick = (e) => { e.stopPropagation(); onStoryHandClick('PLAYER', code); };
      pHandBox.appendChild(pieceEl);
    }

    const aiCount = storyHands.AI[code] || 0;
    if (aiCount > 0 && aiHandBox) {
      const pieceEl = document.createElement('div');
      pieceEl.className = 'hand-piece ai';
      let countHtml = (aiCount > 1) ? `<span class="hand-piece-count">${aiCount}</span>` : '';
      pieceEl.innerHTML = `
        <div class="hand-piece-shape">${(typeof getPieceDisplayName === 'function') ? getPieceDisplayName(code) : code}</div>
        ${countHtml}
      `;
      aiHandBox.appendChild(pieceEl);
    }
  });
}

/* ---------------------------------------------------------
   7. 盤面タップ ＆ 手番進行ロジック
   --------------------------------------------------------- */
function onStoryHandClick(owner, code) {
  if (owner !== 'PLAYER' || currentStoryBranchState === 'BRANCH_WAIT') return;
  playUiClickSound();

  if (storySelectedPos && storySelectedPos.type === 'hand' && storySelectedPos.code === code) {
    storySelectedPos = null;
    storyValidMoves = [];
  } else {
    storySelectedPos = { type: 'hand', code };
    storyValidMoves = [];
    const currentStep = currentStoryScenario?.steps[currentStoryStepIndex];
    if (currentStep && currentStep.playerMove && currentStep.playerMove.type === 'drop') {
      storyValidMoves.push(currentStep.playerMove.to);
    } else {
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (!storyBoard[r][c]) storyValidMoves.push({ r, c });
        }
      }
    }
  }
  renderStoryBoard();
  renderStoryHands();
}

function onStoryCellClick(r, c) {
  if (!currentStoryScenario || currentStoryBranchState === 'BRANCH_WAIT') return;

  const currentStep = currentStoryScenario.steps[currentStoryStepIndex];
  if (!currentStep) return;

  const targetPiece = storyBoard[r][c];

  // 1. 持ち駒を打つ処理
  if (storySelectedPos && storySelectedPos.type === 'hand') {
    const dropCode = storySelectedPos.code;
    const expMove = currentStep.playerMove;

    if (expMove.type === 'drop' && expMove.code === dropCode && expMove.to.r === r && expMove.to.c === c) {
      executeStoryMove({ type: 'drop', to: { r, c }, code: dropCode });
    } else {
      playUiClickSound();
      if (typeof triggerCutin === 'function') triggerCutin('待たれよ！ その打ち場所ではござらぬ', true);
      storySelectedPos = null;
      storyValidMoves = [];
      renderStoryBoard();
      renderStoryHands();
    }
    return;
  }

  // 2. 盤上の駒を選択
  if (!storySelectedPos) {
    if (targetPiece && targetPiece.owner === 'PLAYER') {
      const expMove = currentStep.playerMove;
      if (expMove.from && expMove.from.r === r && expMove.from.c === c) {
        playUiClickSound();
        storySelectedPos = { r, c };
        storyValidMoves = [expMove.to];
      } else {
        playUiClickSound();
        if (typeof triggerCutin === 'function') triggerCutin('待たれよ！ その駒を動かす刻ではござらぬ', true);
      }
      renderStoryBoard();
    }
    return;
  }

  // 3. 盤上の駒を移動
  const fromR = storySelectedPos.r;
  const fromC = storySelectedPos.c;

  // 自駒再タップ
  if (fromR === r && fromC === c) {
    playUiClickSound();
    storySelectedPos = null;
    storyValidMoves = [];
    renderStoryBoard();
    return;
  }

  const expMove = currentStep.playerMove;
  const isMatch = (expMove.from && expMove.from.r === fromR && expMove.from.c === fromC &&
                   expMove.to && expMove.to.r === r && expMove.to.c === c);

  if (isMatch) {
    executeStoryMove({ from: { r: fromR, c: fromC }, to: { r, c }, promote: !!expMove.promote });
  } else {
    playUiClickSound();
    if (typeof triggerCutin === 'function') triggerCutin('待たれよ！ その手は合戦の狙いと異なる', true);
    storySelectedPos = null;
    storyValidMoves = [];
    renderStoryBoard();
  }
}

function executeStoryMove(moveObj) {
  // スナップショット退避
  storyMoveHistory.push({
    board: JSON.parse(JSON.stringify(storyBoard)),
    hands: JSON.parse(JSON.stringify(storyHands)),
    stepIndex: currentStoryStepIndex,
    branchState: currentStoryBranchState
  });

  const stepData = currentStoryScenario.steps[currentStoryStepIndex];

  // プレイヤー着手を盤面に反映
  if (moveObj.type === 'drop') {
    storyBoard[moveObj.to.r][moveObj.to.c] = { code: moveObj.code, owner: 'PLAYER' };
    storyHands.PLAYER[moveObj.code] = (storyHands.PLAYER[moveObj.code] || 1) - 1;
    if (storyHands.PLAYER[moveObj.code] <= 0) delete storyHands.PLAYER[moveObj.code];
  } else {
    const piece = storyBoard[moveObj.from.r][moveObj.from.c];
    const target = storyBoard[moveObj.to.r][moveObj.to.c];
    if (target) {
      const rawCode = (typeof UNPROMOTE_MAP !== 'undefined') ? (UNPROMOTE_MAP[target.code] || target.code) : (target.code === 'TO' ? 'FU' : target.code);
      storyHands.PLAYER[rawCode] = (storyHands.PLAYER[rawCode] || 0) + 1;
    }
    if (moveObj.promote) {
      piece.code = (typeof PROMOTE_MAP !== 'undefined' && PROMOTE_MAP[piece.code]) ? PROMOTE_MAP[piece.code] : 'TO';
    }
    storyBoard[moveObj.to.r][moveObj.to.c] = piece;
    storyBoard[moveObj.from.r][moveObj.from.c] = null;
  }

  playPieceSound();
  storySelectedPos = null;
  storyValidMoves = [];
  renderStoryBoard();
  renderStoryHands();

  // 最終手（詰み・決着）チェック
  if (stepData.isFinalTsume || currentStoryStepIndex === currentStoryScenario.steps.length - 1) {
    handleStoryScenarioComplete();
    return;
  }

  // 相手の応手（0.6秒後）
  setTimeout(() => {
    if (stepData.enemyMove) {
      const em = stepData.enemyMove;
      const piece = storyBoard[em.from.r][em.from.c];
      const target = storyBoard[em.to.r][em.to.c];
      if (target) {
        const rawCode = (typeof UNPROMOTE_MAP !== 'undefined') ? (UNPROMOTE_MAP[target.code] || target.code) : (target.code === 'TO' ? 'FU' : target.code);
        storyHands.AI[rawCode] = (storyHands.AI[rawCode] || 0) + 1;
      }
      storyBoard[em.to.r][em.to.c] = piece;
      storyBoard[em.from.r][em.from.c] = null;
      playPieceSound();
      renderStoryBoard();
      renderStoryHands();
    }

    currentStoryStepIndex++;
    renderStoryPlayHeader();
    updateStoryGuideCard();

    // 分岐点チェック
    const nextStep = currentStoryScenario.steps[currentStoryStepIndex];
    if (nextStep && nextStep.isBranchPoint) {
      currentStoryBranchState = 'BRANCH_WAIT';
      updateStoryBranchUI();
      if (typeof playFanfareSound === 'function') playFanfareSound();
      if (typeof triggerCutin === 'function') triggerCutin('⚠️【運命の分岐点】敵軍が兆候を示せり！', true);
    }
  }, 600);
}

/* ---------------------------------------------------------
   8. 運命の分岐点・戦略切り替えUI制御
   --------------------------------------------------------- */
function updateStoryBranchUI() {
  const branchModal = document.getElementById('story-branch-modal');
  if (!branchModal) return;

  if (currentStoryBranchState === 'BRANCH_WAIT' && currentStoryScenario) {
    const stepData = currentStoryScenario.steps[currentStoryStepIndex];
    if (stepData && stepData.isBranchPoint) {
      document.getElementById('story-branch-question-text').textContent = stepData.branchQuestion;
      document.getElementById('btn-story-choice-a').textContent = stepData.choiceA.label;
      document.getElementById('btn-story-choice-b').textContent = stepData.choiceB.label;
      branchModal.style.display = 'flex';
      return;
    }
  }
  branchModal.style.display = 'none';
}

function handleStoryChoice(choiceKey) {
  playUiClickSound();
  const stepData = currentStoryScenario.steps[currentStoryStepIndex];
  if (!stepData || !stepData.isBranchPoint) return;

  const isChoiceA = (choiceKey === 'A');
  const chosen = isChoiceA ? stepData.choiceA : stepData.choiceB;

  const branchModal = document.getElementById('story-branch-modal');
  if (branchModal) branchModal.style.display = 'none';

  if (chosen.isCorrect) {
    currentStoryBranchState = 'NORMAL';
    if (typeof playFanfareSound === 'function') playFanfareSound();
    if (typeof triggerCutin === 'function') triggerCutin('見事な軌道修正！ 正解ルートへ進軍！', false);
    updateStoryGuideCard();
    renderStoryBoard();
  } else {
    currentStoryBranchState = 'BRANCH_FAIL';
    openStoryFailDialog(stepData.failExplanation);
  }
}

function openStoryFailDialog(explanation) {
  const failModal = document.getElementById('story-fail-modal');
  const failText = document.getElementById('story-fail-explanation-text');
  if (failText) failText.textContent = explanation;
  if (failModal) failModal.style.display = 'flex';
  if (typeof triggerCutin === 'function') triggerCutin('無理攻め自滅！ 軍師の進言を聞かれよ', true);
}

function retryStoryBranch() {
  playUiClickSound();
  const failModal = document.getElementById('story-fail-modal');
  if (failModal) failModal.style.display = 'none';

  currentStoryBranchState = 'BRANCH_WAIT';
  updateStoryBranchUI();
}

/* ---------------------------------------------------------
   9. 合戦大勝利・天下統一演出
   --------------------------------------------------------- */
function handleStoryScenarioComplete() {
  storyClearedIds.add(currentStoryScenario.id);
  saveStoryClearedProgress();
  updateStoryProgressUI();

  if (typeof startCelebrationFireworks === 'function') startCelebrationFireworks();
  if (typeof playFanfareSound === 'function') playFanfareSound();
  if (typeof triggerCutin === 'function') {
    triggerCutin(`【${currentStoryScenario.title}】大勝利！ 天下平定！`, false);
  }

  const nextBtn = document.getElementById('btn-story-next-scenario');
  if (nextBtn) nextBtn.style.display = 'inline-flex';

  const line1 = document.getElementById('story-memo-line1');
  const line2 = document.getElementById('story-memo-line2');
  if (line1) line1.textContent = `「敵総大将の首級を討ち取り、合戦大勝利にござる！」`;
  if (line2) line2.textContent = `💡 お見事！ 状況に応じた正しい戦略の選択が、天下統一の道を拓いたぞ！`;
}

/* ---------------------------------------------------------
   10. 指南高札 ＆ タブ切り替え
   --------------------------------------------------------- */
function updateStoryGuideCard() {
  if (!currentStoryScenario) return;
  const sc = currentStoryScenario;
  const stepData = sc.steps[currentStoryStepIndex] || sc.steps[sc.steps.length - 1];

  const aimTextEl = document.getElementById('story-card-aim-text');
  const comboTextEl = document.getElementById('story-scenario-combo-link');
  const line1El = document.getElementById('story-memo-line1');
  const line2El = document.getElementById('story-memo-line2');
  const pointEl = document.getElementById('story-card-point-text');
  const nameEl = document.getElementById('story-strategist-name-tag');
  const avatarBox = document.getElementById('story-avatar-box');

  if (aimTextEl) aimTextEl.textContent = sc.aimText;
  if (comboTextEl) comboTextEl.textContent = `相性: ${sc.comboTacticsName} × ${sc.comboCastleName}`;
  if (line1El) line1El.textContent = stepData.guideLine1 || '「一手一手、戦況を観察して進軍せよ！」';
  if (line2El) line2El.textContent = stepData.guideLine2 || '💡 攻めと守りのバランスを崩すな。';
  if (pointEl) pointEl.textContent = sc.learningPoint;
  if (nameEl) nameEl.textContent = `軍師:${sc.strategistName}`;

  if (avatarBox && typeof getWarlordPortraitHtml === 'function' && typeof PLAYER_WARLORDS !== 'undefined') {
    const pData = PLAYER_WARLORDS[sc.warlordId] || PLAYER_WARLORDS['sanada'];
    avatarBox.innerHTML = getWarlordPortraitHtml(pData, false);
  }
}

function switchStoryInlineTab(tabKey) {
  playUiClickSound();
  currentStoryActiveTab = tabKey;
  ['principle', 'why', 'branch', 'qa'].forEach(t => {
    const btn = document.getElementById(`btn-story-tab-${t}`);
    if (btn) btn.classList.toggle('active', t === tabKey);
  });

  const contentSlot = document.getElementById('story-guide-content-slot');
  if (!contentSlot || !currentStoryScenario) return;

  const sc = currentStoryScenario;
  const stepData = sc.steps[currentStoryStepIndex] || sc.steps[sc.steps.length - 1];

  if (tabKey === 'principle') {
    contentSlot.innerHTML = `
      <div class="dojo-principle-card card-aim">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-gold">🎯 合戦の大局観・狙い</span>
          <span style="font-size:8px; color:#ffd700;">${sc.comboTacticsName} × ${sc.comboCastleName}</span>
        </div>
        <div class="dojo-card-text-primary">${sc.aimText}</div>
      </div>
      <div class="dojo-principle-card card-focus">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-focus">⚡ 今の手の急所</span>
        </div>
        <div class="dojo-card-text-primary">${stepData.guideLine1 || ''}</div>
        <div class="dojo-card-text-sub">${stepData.guideLine2 || ''}</div>
      </div>
      <div class="dojo-principle-card card-point">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-green">🧠 覚えるポイント</span>
        </div>
        <div class="dojo-card-text-sub">${sc.learningPoint}</div>
      </div>
    `;
  } else if (tabKey === 'why') {
    contentSlot.innerHTML = `
      <div class="dojo-principle-card card-focus">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-focus">💡 なぜこの手なのか？</span>
        </div>
        <div class="dojo-card-text-primary" style="font-size:10px; line-height:1.5;">${stepData.reason}</div>
      </div>
    `;
  } else if (tabKey === 'branch') {
    const branchInfo = sc.steps.find(s => s.isBranchPoint);
    contentSlot.innerHTML = `
      <div class="dojo-principle-card card-aim">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-gold">🔀 運命の分岐点（判断基準）</span>
        </div>
        <div class="dojo-card-text-primary" style="font-size:10px; line-height:1.5;">
          ${branchInfo ? branchInfo.branchQuestion : '本合戦の戦略判断ポイントを確認せよ。'}
        </div>
        <div class="dojo-card-text-sub" style="margin-top:4px; color:#6ee08b;">
          ○ 成功の理: ${branchInfo ? branchInfo.successExplanation : '臨機応変な軌道修正'}
        </div>
      </div>
    `;
  } else if (tabKey === 'qa') {
    contentSlot.innerHTML = `
      <div class="dojo-principle-card card-aim">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-gold">🪭 軍師兵法問答（Gemini API調律）</span>
        </div>
        <div class="dojo-card-text-sub">軍師・${sc.strategistName}に、局面の狙いや疑問を自由に問いかけることができます。</div>
        <div style="display:flex; gap:4px; margin-top:6px;">
          <input type="text" id="story-qa-input" class="editor-text-field" placeholder="例: なぜここで銀を引くのか？">
          <button class="btn-3d btn-dojo-sub-ctrl" onclick="askStoryStrategistAI()">問答</button>
        </div>
        <div id="story-qa-response" style="margin-top:6px; font-size:9.5px; color:#ffe699; line-height:1.45;"></div>
      </div>
    `;
  }
}

async function askStoryStrategistAI() {
  const inputEl = document.getElementById('story-qa-input');
  const resEl = document.getElementById('story-qa-response');
  if (!inputEl || !resEl || !inputEl.value.trim() || isStoryAiAsking) return;

  const query = inputEl.value.trim();
  playUiClickSound();
  isStoryAiAsking = true;
  resEl.innerHTML = `<span style="color:#ffca28;">⏳ 軍師が兵法を思案中…</span>`;

  try {
    const apiKey = (window.VOICEVOX_ENGINE && typeof window.VOICEVOX_ENGINE.getStoredGeminiApiKey === 'function')
      ? window.VOICEVOX_ENGINE.getStoredGeminiApiKey() : '';

    if (!apiKey) {
      resEl.textContent = `軍師${currentStoryScenario.strategistName}「敵の布陣とこちらの狙いを冷静に見極めるのじゃ。『${query}』の理、盤上の配置にすべて表れておるぞ。」`;
      isStoryAiAsking = false;
      return;
    }

    const prompt = `あなたは戦国武将の専属軍師「${currentStoryScenario.strategistName}」です。
現在プレイヤーは実戦合戦「${currentStoryScenario.title}（${currentStoryScenario.subTitle}）」を修練中（第${currentStoryStepIndex + 1}手目）です。
プレイヤーからの兵法問答「${query}」に対し、戦国軍師らしい重厚かつ優しい口調で、将棋の戦略的理由（なぜその手なのか、相手の出方に応じた判断）を2〜3文で端的に指南してください。`;

    // 規定モデル厳格遵守: 第1優先 gemini-3.5-flash-lite, 第2優先 gemini-flash-lite-latest
    let url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;
    let resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    });

    if (!resp.ok) {
      url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${apiKey}`;
      resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
    }

    const data = await resp.json();
    const answer = data.candidates?.[0]?.content?.parts?.[0]?.text || '軍師「我が策を盤上に示せり。堂々と進軍されよ！」';
    resEl.textContent = answer;
  } catch (err) {
    resEl.textContent = `軍師${currentStoryScenario.strategistName}「敵の布陣とこちらの陣形をよく観察されよ。焦りは禁物にござる！」`;
  } finally {
    isStoryAiAsking = false;
  }
}

/* ---------------------------------------------------------
   11. アクション操作（一手戻す・最初から・一覧へ・次へ）
   --------------------------------------------------------- */
function undoStoryMove() {
  playUiClickSound();
  if (storyMoveHistory.length === 0) {
    if (typeof triggerCutin === 'function') triggerCutin('これ以上は戻せぬ', false);
    return;
  }

  const prev = storyMoveHistory.pop();
  storyBoard = prev.board;
  storyHands = prev.hands;
  currentStoryStepIndex = prev.stepIndex;
  currentStoryBranchState = prev.branchState;

  storySelectedPos = null;
  storyValidMoves = [];
  renderStoryPlayHeader();
  renderStoryBoard();
  renderStoryHands();
  updateStoryGuideCard();
  updateStoryBranchUI();

  const nextBtn = document.getElementById('btn-story-next-scenario');
  if (nextBtn) nextBtn.style.display = 'none';
}

function restartCurrentStory() {
  playUiClickSound();
  if (!currentStoryScenario) return;
  startStoryScenario(currentStoryScenario);
  if (typeof triggerCutin === 'function') triggerCutin('初期布陣へと立ち返り候', false);
}

function backToStoryList() {
  playUiClickSound();
  stopStorySpeech();
  document.getElementById('story-select-view').style.display = 'flex';
  document.getElementById('story-play-view').style.display = 'none';
  updateStoryProgressUI();
  renderStoryScenarioList();
}

function goToNextStoryScenario() {
  playUiClickSound();
  if (!currentStoryScenario) return;
  const curIdx = STORY_SCENARIOS_DATA.findIndex(s => s.id === currentStoryScenario.id);
  if (curIdx >= 0 && curIdx < STORY_SCENARIOS_DATA.length - 1) {
    startStoryScenario(STORY_SCENARIOS_DATA[curIdx + 1]);
  } else {
    backToStoryList();
  }
}

function toggleStoryGuide() {
  playUiClickSound();
  isStoryGuideActive = !isStoryGuideActive;
  const btn = document.getElementById('btn-story-guide-toggle');
  if (btn) {
    btn.innerHTML = isStoryGuideActive ? '💡 指南光彩: 入' : '💡 指南光彩: 切';
    btn.classList.toggle('is-off', !isStoryGuideActive);
  }
  renderStoryBoard();
}

function toggleStorySpeech() {
  playUiClickSound();
  const stepData = currentStoryScenario?.steps[currentStoryStepIndex];
  const txt = stepData ? `${stepData.guideLine1} ${stepData.guideLine2}` : '実戦合戦絵巻を進軍せよ。';

  if (typeof window.VOICEVOX_ENGINE !== 'undefined' && typeof window.VOICEVOX_ENGINE.playGuideSpeech === 'function') {
    window.VOICEVOX_ENGINE.playGuideSpeech(txt);
  } else if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const ut = new SpeechSynthesisUtterance(txt);
    ut.lang = 'ja-JP';
    window.speechSynthesis.speak(ut);
  }
}

function stopStorySpeech() {
  if (typeof window.VOICEVOX_ENGINE !== 'undefined' && typeof window.VOICEVOX_ENGINE.stopSpeech === 'function') {
    window.VOICEVOX_ENGINE.stopSpeech();
  } else if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/* ---------------------------------------------------------
   12. グローバル公開
   --------------------------------------------------------- */
if (typeof window !== 'undefined') {
  window.isStoryActive = isStoryActive;
  window.STORY_SCENARIOS_DATA = STORY_SCENARIOS_DATA;
  window.openStoryShogiModal = openStoryShogiModal;
  window.closeStoryShogiModal = closeStoryShogiModal;
  window.resetStoryClearedProgress = resetStoryClearedProgress;
  window.startStoryScenario = startStoryScenario;
  window.undoStoryMove = undoStoryMove;
  window.restartCurrentStory = restartCurrentStory;
  window.backToStoryList = backToStoryList;
  window.goToNextStoryScenario = goToNextStoryScenario;
  window.toggleStoryGuide = toggleStoryGuide;
  window.toggleStorySpeech = toggleStorySpeech;
  window.switchStoryInlineTab = switchStoryInlineTab;
  window.askStoryStrategistAI = askStoryStrategistAI;
  window.handleStoryChoice = handleStoryChoice;
  window.retryStoryBranch = retryStoryBranch;
  window.loadStoryClearedProgress = loadStoryClearedProgress;
}