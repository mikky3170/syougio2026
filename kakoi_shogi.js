// [稼働Ver 作業版 Rev.9] 駒台プレート対局画面完全同期（board-hand-dock）・BGM紫小判札連動配備版
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   難攻不落・城郭囲い録 統合モジュール (kakoi_shogi.js)
   【城郭データ辞書 ＆ 囲い道場進行 ＆ 軍師兵法伝授・Gemini問答エンジン】
   ========================================================= */

/* =========================================================
   零、城郭・囲い用語の兵法手引辞書（SSOT）
   ========================================================= */
const KAKOI_GLOSSARY_DICT = {
  '囲い': {
    term: '囲い（かこい）',
    ruby: 'かこい',
    summary: '玉将の周りに金銀を集めて築く、難攻不落の防壁・お城のことじゃ！',
    detail: '将棋は玉を討ち取られたら敗北となる合戦。「玉飛接近すべからず」の格言通り、玉を戦火から遠ざけ、金銀のスクラムで守りを固める陣形を「囲い（城）」と呼ぶのじゃ。'
  },
  '美濃囲い': {
    term: '美濃囲い（みのがこい）',
    ruby: 'みのがこい',
    summary: '振り飛車の代名詞！ わずか数手で完成し、横からの攻めに無類の強さを誇る快速名城。',
    detail: '玉を右下に避難させ、銀1枚と金2枚が連結して玉を守る。手数が短く素早く組める上、飛車や角の横からの直射に対して無類の防御力を発揮する、戦国屈指の人気城郭じゃ。'
  },
  '高美濃囲い': {
    term: '高美濃囲い（たかみのがこい）',
    ruby: 'たかみのがこい',
    summary: '美濃囲いの金を一段高く押し上げ、上部からの攻めに対する防壁を強化した発展城郭！',
    detail: '美濃囲いの弱点である「上からの攻め（頭への攻撃）」を克服するため、金を4七へと押し上げた陣形。三間飛車や四間飛車から自然に発展でき、中盤の押し合いに強いのが特徴じゃ。'
  },
  '銀冠': {
    term: '銀冠（ぎんかんむり）',
    ruby: 'ぎんかんむり',
    summary: '美濃囲いの最高峰！ 銀を玉の頭上に冠のように戴き、上からの猛攻を跳ね返す巨城。',
    detail: '高美濃囲いからさらに銀を2七へと引き上げ、玉の頭をガッチリ守る究極の美濃系城郭。手数はかかるが、完成すれば上からの攻めにも横からの攻めにも極めて堅牢な名城となるぞ。'
  },
  '矢倉囲い': {
    term: '金矢倉囲い（きんやぐら）',
    ruby: 'きんやぐら',
    summary: '「将棋の純文学」と称される居飛車伝統の堅城！ 上からの攻めを鉄壁に防ぎ切る。',
    detail: '相居飛車の戦いで最も愛されてきた王道の城。金2枚と銀1枚が玉の頭上と前方を取り囲み、上からの突撃に対して無類の強さを誇る。江戸時代より磨き抜かれた伝統の防壁じゃ。'
  },
  '舟囲い': {
    term: '舟囲い（ふながこい）',
    ruby: 'ふながこい',
    summary: 'わずか数手でサッと組める快速城！ 対振り飛車急戦で先手を取るための軽快陣。',
    detail: '玉を舟のような形に配置し、短手数で守りを形作る。堅牢さは控えめなれど、相手が陣形を整える前に棒銀や早繰り銀で速攻を仕掛ける（急戦）には最適な足場となるのじゃ。'
  },
  '穴熊囲い': {
    term: '穴熊囲い（あなぐま）',
    ruby: 'あなぐま',
    summary: '香車を上げて玉を盤の最深部（隅）へ潜らせる、現代将棋における絶対堅牢の要塞！',
    detail: '玉が隅（9九または1一）に完全に収まり、その前に金銀が幾重にもフタをする。「王手がかからない（ゼット）」局面を作りやすく、終盤に自玉の安全を信じて敵陣へ猛攻を叩き込める最強の城じゃ。'
  },
  '入城': {
    term: '入城（にゅうじょう）',
    ruby: 'にゅうじょう',
    summary: '初期位置の5筋から、完成した囲いの安全な中心マスへと玉将が足を踏み入れること。',
    detail: '金銀で城郭の骨組みを整えた後、玉がその中へスッと収まる瞬間を入城と呼ぶ。入城を果たして初めて、合戦を仕掛ける（開戦する）準備が完了するのじゃ。'
  },
  '玉のコビン': {
    term: '玉のコビン（こびん）',
    ruby: 'こびん',
    summary: '玉の斜め前（角の射線が直撃する急所）のこと。城郭崩しの最大の標的となる！',
    detail: '人間の首筋（急所）になぞらえて「コビン」と呼ばれる。例えば美濃囲いにおける3六や2六の斜めラインは角の睨みが直撃しやすく、ここを突破されると名城も一気に落城するぞ。'
  }
};

/* =========================================================
   一、六大名城囲いデータ辞書（単一情報源：SSOT・全移動物理完全合法版）
   将棋盤座標マッピング：
   筋（列 c）: 9筋=0, 8筋=1, 7筋=2, 6筋=3, 5筋=4, 4筋=5, 3筋=6, 2筋=7, 1筋=8
   段（行 r）: 一段=0, 二段=1, 三段=2, 四段=3, 五段=4, 六段=5, 七段=6, 八段=7, 九段=8
   ========================================================= */
const KAKOI_CASTLE_DATA = [
  /* ---------------------------------------------------------
     【居飛車・王道城郭】
     --------------------------------------------------------- */
  {
    id: 'kakoi_yagura',
    name: '徳川家康・鉄壁の金矢倉',
    category: 'ibisha',
    warlordId: 'tadakatsu',
    difficulty: 2,
    desc: '上からの攻めに無類の強さを誇る居飛車の伝統堅城。引き角で玉を天守閣へ迎え入れる！',
    aim: '銀と金を組み上げ、引き角で本丸を空けて8八の奥深き天守閣へと玉を入城させる！',
    feature: '【長所と短所】上からの攻めには最強の耐久力を誇るが、横からの攻めや端攻め（9筋）、雀刺しには注意が必要じゃ。',
    keyTerm: '矢倉囲い',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // 1.▲7六歩
        guideText: '角道を開け、金矢倉の骨組みを整える第一歩を踏み出すのじゃ！',
        reason: '角道を開いて盤面を牽制しつつ、将来銀が7七へ進出するための道を切り開く一手じゃ。',
        point: '矢倉の基礎は角道から。銀をせり上げるスペースを作りつつ局面の主導権を握る。',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // 2.△8四歩
        enemyComment: '相手も居飛車、飛車先を伸ばして真っ向勝負の構えじゃな！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 2 }, to: { r: 7, c: 3 }, code: 'GI' }, // 3.▲6八銀
        guideText: '銀を６八へ進め、矢倉の屋根を支える柱とするべし！',
        reason: '「矢倉は銀から」。まずは銀を6八へ繰り出し、次に7七へ上がるための足場を固めるのじゃ。',
        point: '格言「矢倉は銀から」。銀を素早く中央寄りに配備して屋根の骨組みを形作る。',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // 4.△3四歩
        enemyComment: '相手も角道を開けてきた。ここで銀を7七へ押し上げるのじゃ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 3 }, to: { r: 6, c: 2 }, code: 'GI' }, // 5.▲7七銀
        guideText: '▲７七銀！ 角の後ろから銀がせり上がり、上部防壁の要となる！',
        reason: '【矢倉の要・7七銀】銀が7七へ進出することで、相手の8筋突破を未然に防ぎ、強固な防壁を築く！',
        point: '7七銀が矢倉の屋根！ 8筋からの敵飛車の直射を完全にブロックする。',
        enemyReply: { type: 'move', from: { r: 0, c: 2 }, to: { r: 1, c: 3 }, code: 'GI' }, // 6.△6二銀
        enemyComment: '相手も矢倉の構え。ここは金を7八へ上がって守りを固めよ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 3 }, to: { r: 7, c: 2 }, code: 'KI' }, // 7.▲7八金
        guideText: '金が７八へ進出！ 銀と金が美しく連結し、矢倉の胸壁が完成す！',
        reason: '金を7八へ寄せることで、銀の真横を鉄壁にサポート！ これで上からの攻めはビクともせぬぞ。',
        point: '金と銀が斜めにがっちりスクラム！ 上部からの突撃を跳ね返す城壁となる。',
        enemyReply: { type: 'move', from: { r: 2, c: 4 }, to: { r: 3, c: 4 }, code: 'FU' }, // 8.△5四歩
        enemyComment: 'ここが矢倉の伝統手筋！ 8八の角を7九へ引いて、玉の通り道を空けよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 1 }, to: { r: 8, c: 2 }, code: 'KA' }, // 9.▲7九角
        guideText: '▲７九角！ これぞ矢倉の奥義「引き角」！ 本丸（8八）を空ける妙手じゃ！',
        reason: '【矢倉の絶対手筋・引き角】8八の角を7九へ引くことで、玉が将来8八へ入城するためのスペースを確保する！',
        point: '【矢倉の奥義・引き角】角を引くことで玉の通り道を開通させる伝統の職人技じゃ。',
        enemyReply: { type: 'move', from: { r: 0, c: 6 }, to: { r: 1, c: 5 }, code: 'GI' }, // 10.△4二銀
        enemyComment: '相手が銀を進める間に、角をさらに6八へ転回させよ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 2 }, to: { r: 7, c: 3 }, code: 'KA' }, // 11.▲6八角
        guideText: '角を６八へ！ 玉の通路（7九）を開放し、角の利きを中央へ通すべし！',
        reason: '角を6八へ配備することで、玉が7九を経由して8八へ歩みを進める完全なる通路が整った！',
        point: '角を6八に収め、中央に睨みを利かせながら玉の進入路を完全開放する。',
        enemyReply: { type: 'move', from: { r: 0, c: 5 }, to: { r: 1, c: 6 }, code: 'KI' }, // 12.△3二金
        enemyComment: 'いざ、玉を本丸へ向けて親征させよ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 4 }, to: { r: 8, c: 3 }, code: 'OU' }, // 13.▲6九玉
        guideText: '玉を６九へ進め、戦火から遠ざかる入城の旅へ出立せよ！',
        reason: '玉を初期位置の中央（5九）から安全地帯の左下へ移動開始！ 「玉飛接近すべからず」じゃ。',
        point: '玉を戦火から遠ざけ、城壁の内側へと一歩ずつ歩みを進める。',
        enemyReply: { type: 'move', from: { r: 0, c: 3 }, to: { r: 1, c: 4 }, code: 'KI' }, // 14.△5二金
        enemyComment: '玉を7九へ！ 天守閣は目の前じゃ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 3 }, to: { r: 8, c: 2 }, code: 'OU' }, // 15.▲7九玉
        guideText: '玉が７九へ！ 金銀の防壁の懐深くへと歩を進めるべし！',
        reason: '玉が7九へ移動！ 金と銀の守備ラインの内側に入り、王手の危険が大幅に遠のいたぞ。',
        point: '城郭の門をくぐり、金銀の防壁の真裏へと滑り込む。',
        enemyReply: { type: 'move', from: { r: 2, c: 3 }, to: { r: 3, c: 3 }, code: 'FU' }, // 16.△4四歩
        enemyComment: 'いざ、空いたる天守閣（8八）へ！ 金矢倉を完全落成せしめよ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 2 }, to: { r: 7, c: 1 }, code: 'OU' }, // 17.▲8八玉
        guideText: '▲８八玉！ 堂々の入城！ 難攻不落・金矢倉城の完成じゃ！',
        reason: '【祝・金矢倉完成】玉が8八の天守閣へ無傷で着座！ 金2枚・銀1枚が玉の前方を完全に遮蔽する鉄壁の名城じゃ！',
        point: '【金矢倉落成】8八の天守閣に入城！ 上からのあらゆる猛攻を跳ね返す天下の堅城が完成した！',
        enemyReply: null,
        enemyComment: '天晴れ！ 泰平の世を築くが如き不抜の金矢倉、見事落成いたし候！'
      }
    ]
  },
  {
    id: 'kakoi_funagakoi',
    name: '真田幸村・電撃出陣の舟囲い',
    category: 'ibisha',
    warlordId: 'sanada',
    difficulty: 1,
    desc: 'わずか数手でサッと組める快速城！ 対振り飛車急戦で先手を取るための軽快陣。',
    aim: '銀と金を素早く配置して玉を7八へ寄せ、棒銀や早繰り銀の速攻へ繋ぐ！',
    feature: '【長所と短所】組む手数が極めて短く速攻に向くが、横からの攻めや竜の侵入には脆いため、素早く攻め切る決断が肝要じゃ。',
    keyTerm: '舟囲い',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 7 }, to: { r: 5, c: 7 }, code: 'FU' }, // 1.▲2六歩
        guideText: 'まずは飛車先を突き、敵の振り飛車を牽制するのじゃ！',
        reason: '居飛車の基本。敵が飛車を振ってくるのを見越し、速攻の足場を固める。',
        point: '速攻の準備。飛車先を突いて相手に守りを強要しつつ舟囲いを目指す。',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // 2.△3四歩
        enemyComment: '相手は角道を開けてきた。まずは銀を4八へ繰り出せ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 5 }, code: 'GI' }, // 3.▲4八銀
        guideText: '銀を４八へ上げ、中央の守りと速攻の準備を両立せよ！',
        reason: '銀を4八へ上げることで、舟囲いの船首を形作りつつ、棒銀や早繰り銀への発展余地を残す！',
        point: '銀を4八へ配備。舟囲いの船首を固めながら攻めの機動力をキープする。',
        enemyReply: { type: 'move', from: { r: 2, c: 3 }, to: { r: 3, c: 3 }, code: 'FU' }, // 4.△4四歩
        enemyComment: '敵は角道を止めて四間飛車の構えじゃな。金を5八へ寄せよ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 5 }, to: { r: 7, c: 4 }, code: 'KI' }, // 5.▲5八金右
        guideText: '▲５八金右！ 玉の右隣に金を配し、舟の底板を築くべし！',
        reason: '金を5八に配備！ これにより玉の周りを金銀がガードし、舟囲いの骨格が組み上がる。',
        point: '金を5八に寄せて玉の護衛を強化。舟の底のように安定感を出す。',
        enemyReply: { type: 'move', from: { r: 1, c: 1 }, to: { r: 1, c: 5 }, code: 'HI' }, // 6.△4二飛
        enemyComment: '敵が四間飛車に振ってきた！ 恐れず玉を6八へ退避させよ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 4 }, to: { r: 7, c: 3 }, code: 'OU' }, // 7.▲6八玉
        guideText: '玉を６八へ進め、戦火の予想される2筋から遠ざけるのじゃ！',
        reason: '玉を中央から左へ移動！ 舟囲いの中へと乗り込む第一歩じゃ。',
        point: '玉を戦火から遠ざける第一歩。舟の中にスッと乗り込む。',
        enemyReply: { type: 'move', from: { r: 0, c: 6 }, to: { r: 1, c: 6 }, code: 'GI' }, // 8.△3二銀
        enemyComment: '相手が陣形を整える前に、玉を7八へ収めて舟囲いを完成せよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 3 }, to: { r: 7, c: 2 }, code: 'OU' }, // 9.▲7八玉
        guideText: '▲７八玉！ これぞ快速舟囲い！ 電撃速攻への出撃準備完了じゃ！',
        reason: '【祝・舟囲い完成】わずか数手で玉が安全な7八へ避難完了！ ここから原始棒銀などで一気に敵陣粉砕へ突撃できるぞ！',
        point: '【舟囲い落成】わずか数手で完成！ 守りをサッと済ませ、電光石火の速攻へ撃って出る！',
        enemyReply: null,
        enemyComment: '見事！ 赤備えの速攻に相応しき快速の舟城、堂々の落成にござる！'
      }
    ]
  },
  {
    id: 'kakoi_ibisha_anaguma',
    name: '本多忠勝・無傷の居飛車穴熊',
    category: 'ibisha',
    warlordId: 'tadakatsu',
    difficulty: 3,
    desc: '角を上げて本丸を空け、玉を最深部の隅に埋める！ 「絶対に王手がかからない」現代最強の要塞。',
    aim: '7七角で8八を空けて入城し、9八香から9九玉と潜り、銀でフタをして絶対安全地帯を築く！',
    feature: '【長所と短所】王手がかからないため終盤の猛攻が絶対に間に合うが、手数が多く組む途中に急襲されるリスクがある。',
    keyTerm: '穴熊囲い',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // 1.▲7六歩
        guideText: '角道を開いて相手の出方を伺いつつ、穴熊の築城準備を始めるべし！',
        reason: '居飛車の第一手。角の利きを通しつつ、将来の角交換や穴熊のスペースを確保する。',
        point: '角道を開け、穴熊へ向けたスペースを確保する第一手。',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // 2.△3四歩
        enemyComment: '相手も角道を開けてきた。まずは玉を6八へ寄せるのじゃ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 4 }, to: { r: 7, c: 3 }, code: 'OU' }, // 3.▲6八玉
        guideText: '穴熊への親征！ 玉を６八へ進め、一気に左隅を目指す！',
        reason: '穴熊は玉が盤の最深部（9九）へ向かう長旅。早めに玉を動かし始めるのが急所じゃ。',
        point: '手数を惜しまず玉を隅へと急行させる。',
        enemyReply: { type: 'move', from: { r: 2, c: 4 }, to: { r: 3, c: 4 }, code: 'FU' }, // 4.△5四歩
        enemyComment: '敵は中央を突いてきた。玉をさらに7八へ進めよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 3 }, to: { r: 7, c: 2 }, code: 'OU' }, // 5.▲7八玉
        guideText: '玉を７八へ前進！ 穴熊の入り口が視界に入ってきたぞ！',
        reason: '着実に左隅へと玉を近づける。手数を無駄にせずサッサと潜り込ませるのが要訣じゃ。',
        point: '着実に左隅へ。穴熊への入り口に着実に近づける。',
        enemyReply: { type: 'move', from: { r: 1, c: 1 }, to: { r: 1, c: 4 }, code: 'HI' }, // 6.△5二飛
        enemyComment: '敵は中飛車で中央突破の構え。ここが急所！ 8八の角を7七へ上がって本丸を空けよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 1 }, to: { r: 6, c: 2 }, code: 'KA' }, // 7.▲7七角
        guideText: '▲７七角！ 角を進出させ、玉が入城する８八のマスを堂々開放せよ！',
        reason: '【居飛車穴熊の最重要手筋】角を7七へ上げることで、玉が8八を通って奥深く潜り込むための本丸を開放する！',
        point: '【穴熊の最重要手筋】角を上げて本丸（8八）を空ける！ これがなければ穴熊へ潜ることはできぬ。',
        enemyReply: { type: 'move', from: { r: 0, c: 6 }, to: { r: 1, c: 5 }, code: 'GI' }, // 8.△4二銀
        enemyComment: '本丸が空いた！ 玉を空いたる8八へ進めよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 2 }, to: { r: 7, c: 1 }, code: 'OU' }, // 9.▲8八玉
        guideText: '▲８八玉！ 穴熊の入り口に到着！ いよいよ穴を掘る準備を整えるべし！',
        reason: '玉が8八へ到達！ 次に香車を吊り上げて最深部（9九）の穴を掘る準備が整った！',
        point: '穴熊の入り口に着座。次の一手で最深部の穴を掘る。',
        enemyReply: { type: 'move', from: { r: 1, c: 5 }, to: { r: 2, c: 4 }, code: 'GI' }, // 10.△5三銀
        enemyComment: '香車を9八へ吊り上げ、最深部の穴を掘れ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 0 }, to: { r: 7, c: 0 }, code: 'KY' }, // 11.▲9八香
        guideText: '▲９八香！ これぞ穴熊の象徴！ 最深部の穴（9九）を空ける手筋じゃ！',
        reason: '【穴熊の絶対手筋】香車を9八へ上げる！ これにより9九のマスが綺麗に空き、玉が完全に潜り込めるようになる！',
        point: '【穴を掘る手筋】香車を吊り上げて9九を完全開放！ これぞ穴熊の象徴的手順じゃ。',
        enemyReply: { type: 'move', from: { r: 0, c: 5 }, to: { r: 1, c: 6 }, code: 'KI' }, // 12.△3二金
        enemyComment: '敵の動きは意に介さず！ 玉を穴の底へ潜らせよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 1 }, to: { r: 8, c: 0 }, code: 'OU' }, // 13.▲9九玉
        guideText: '▲９九玉！ ついに穴の底へ潜入！ 玉が絶対の安住地へ入城したぞ！',
        reason: '玉が盤上最も遠い9九の奥深くに埋まった！ どんな大駒もここまで直接王手をかけることはできぬ！',
        point: '最深部の9九に玉が完全埋没！ 王手が直接届かない絶対安全地帯じゃ。',
        enemyReply: { type: 'move', from: { r: 0, c: 4 }, to: { r: 1, c: 3 }, code: 'OU' }, // 14.△6二玉
        enemyComment: '仕上げじゃ！ 8八の穴の入り口を銀でガッチリ塞げ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 2 }, to: { r: 7, c: 1 }, code: 'GI' }, // 15.▲8八銀
        guideText: '▲８八銀！ 穴の入り口に銀のフタ！ 難攻不落・居飛車穴熊の落成じゃ！',
        reason: '【祝・穴熊完成】銀でフタをして絶対要塞が完成！ 王手すら一切かからぬ「ゼット」の力で、恐れず敵陣を蹂躙せよ！',
        point: '【居飛車穴熊落成】銀のフタをして完成！ 王手がかからない無敵の状態で敵陣を攻略せよ！',
        enemyReply: null,
        enemyComment: '天晴れ！ 蜻蛉切の如き無傷を誇る居飛車穴熊、天下無双の要塞にござる！'
      }
    ]
  },

  /* ---------------------------------------------------------
     【振り飛車・堅城変幻】
     --------------------------------------------------------- */
  {
    id: 'kakoi_mino',
    name: '直江兼続・愛と義の本美濃囲い',
    category: 'furibisha',
    warlordId: 'kanetsugu',
    difficulty: 1,
    desc: '振り飛車愛好家の絶対基本！ 数手で金銀三枚がガッチリ組まれる横撃無敵の名城。',
    aim: '玉を2八へ収め、銀を3八、金を4九・5八に配置して美しいスクラムを組む！',
    feature: '【長所と短所】横からの攻めには極めて堅く手数も短いが、上からの攻めや玉のコビン（斜め）を狙われると脆い面がある。',
    keyTerm: '美濃囲い',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // 1.▲7六歩
        guideText: '角道を開いて相手を牽制しつつ、振り飛車と美濃囲いを目指すべし！',
        reason: '美濃囲いを築くための第一歩。戦場となる左側と、玉の避難所となる右側を分ける。',
        point: '振り飛車と美濃囲いを目指す初手。',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // 2.△3四歩
        enemyComment: '相手も角道を開けてきた。角交換を防ぐため角道を閉ざせ！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 3 }, to: { r: 5, c: 3 }, code: 'FU' }, // 3.▲6六歩
        guideText: '▲６六歩！ 角道をしっかり止め、安全に美濃囲いを築く時間を稼ぐ！',
        reason: '四間飛車・三間飛車の要訣。角交換を拒否することで、相手からの急戦を封じる。',
        point: '角道を閉じて相手の急戦を防ぎ、じっくり美濃を組む時間を確保する。',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // 4.△8四歩
        enemyComment: '敵は居飛車の構え。いざ、飛車を6筋へ振って合戦準備じゃ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 7, c: 3 }, code: 'HI' }, // 5.▲6八飛
        guideText: '飛車を６八へ！ これで右側が完全に空き、美濃囲いを組む舞台が整った！',
        reason: '飛車を左側へ振ることで、右側に広大なスペースが生まれ、玉が安全に避難できるようになる！',
        point: '飛車を左へ振ることで、右陣全体が美濃囲いの広大な敷地となる。',
        enemyReply: { type: 'move', from: { r: 0, c: 2 }, to: { r: 1, c: 3 }, code: 'GI' }, // 6.△6二銀
        enemyComment: '敵が陣形を整えてきた。いざ、玉を右側の安住地へ進軍させよ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 4 }, to: { r: 7, c: 5 }, code: 'OU' }, // 7.▲4八玉
        guideText: '▲４八玉！ 美濃の城下町へ向けて玉の避難を開始するのじゃ！',
        reason: '「玉飛接近すべからず」！ 戦火が起きる左側から、玉を右側へと遠ざける第一歩じゃ。',
        point: '格言「玉飛接近すべからず」。玉を戦火から遠ざける第一歩。',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // 8.△8五歩
        enemyComment: '敵が飛車先を伸ばしてきたが慌てるでない。玉をさらに3八へ進めよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 5 }, to: { r: 7, c: 6 }, code: 'OU' }, // 9.▲3八玉
        guideText: '玉を３八へ前進！ 美濃囲いの本丸へあと一歩じゃ！',
        reason: '玉をさらに右へ。3八〜2八のラインは戦場から最も遠く、安全な隠れ家となる。',
        point: '玉をさらに右へ。本丸へ向けて歩みを止めない。',
        enemyReply: { type: 'move', from: { r: 0, c: 4 }, to: { r: 1, c: 5 }, code: 'OU' }, // 10.△4二玉
        enemyComment: '敵も玉を移動させている。ここで玉を2八へ収めて入城を果たせ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 6 }, to: { r: 7, c: 7 }, code: 'OU' }, // 11.▲2八玉
        guideText: '▲２八玉！ 見事な入城！ ここから金銀の城壁で玉を囲い込むぞ！',
        reason: '玉が2八の本丸へ到着！ ここから銀と金を寄せて鉄壁のスクラムを組むのじゃ。',
        point: '玉が2八の本丸に入城！ あとは金銀でスクラムを組むだけじゃ。',
        enemyReply: { type: 'move', from: { r: 0, c: 6 }, to: { r: 1, c: 6 }, code: 'GI' }, // 12.△3二銀
        enemyComment: '敵も守りを固めている。まずは銀を3八へ引き連れよ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 6 }, code: 'GI' }, // 13.▲3八銀
        guideText: '▲３八銀！ 玉の斜め前を守る銀の防壁！ 「片美濃囲い」の完成じゃ！',
        reason: '銀が3八へ進出！ これだけでも「片美濃」と呼ばれる頑丈な城じゃが、さらに金を寄せて本美濃にするぞ！',
        point: '【片美濃囲い完成】銀が玉の斜め前をガード。これだけでも十分に堅い城じゃ。',
        enemyReply: { type: 'move', from: { r: 0, c: 5 }, to: { r: 1, c: 4 }, code: 'KI' }, // 14.△5二金右
        enemyComment: 'さあ仕上げじゃ！ 4九の金を5八へ寄せて鉄壁のスクラムを組め！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 5 }, to: { r: 7, c: 4 }, code: 'KI' }, // 15.▲5八金左
        guideText: '▲５八金左！ 金銀三枚が美しく連結！ 難攻不落・本美濃囲いの落成じゃ！',
        reason: '【祝・本美濃囲い完成】銀1枚と金2枚が連結して玉を守る黄金陣形！ 横からの攻めには無類の強さを誇るぞ！',
        point: '【本美濃囲い落成】金銀3枚が連携した美しいスクラム！ 横からの攻めに無敵の強さを誇るぞ。',
        enemyReply: null,
        enemyComment: '見事！ 愛と義の心宿る本美濃囲い、完璧なる落成にござる！'
      }
    ]
  },
  {
    id: 'kakoi_takamino',
    name: '武田信玄・風林火山の高美濃囲い',
    category: 'furibisha',
    warlordId: 'masamune',
    difficulty: 2,
    desc: '美濃囲いから金を一段高く押し上げ、上部からの猛攻を跳ね返す実戦名城！',
    aim: '本美濃囲いからさらに4七金と押し上げ、敵の頭上からの攻めをシャットアウトする！',
    feature: '【長所と短所】美濃囲いの弱点である「上からの攻め」を大幅に強化。攻守のバランスに優れ、持久戦に極めて強い。',
    keyTerm: '高美濃囲い',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // 1.▲7六歩
        guideText: 'まずは角道を開き、三間飛車と美濃囲いの基礎を築くのじゃ！',
        reason: '振り飛車の基本。角の利きを通し、局面の主導権を握る。',
        point: '三間飛車と高美濃囲いの基礎となる角道オープン。',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // 2.△3四歩
        enemyComment: '相手も角道を開けてきた。角道を止めずに7五歩と伸ばせ！'
      },
      {
        player: { type: 'move', from: { r: 5, c: 2 }, to: { r: 4, c: 2 }, code: 'FU' }, // 3.▲7五歩
        guideText: '▲７五歩！ 石田流の急所を突き、敵陣を牽制せよ！',
        reason: '7筋を制圧し、飛車を浮き飛車にするスペースを作る一手じゃ。',
        point: '7筋の歩を伸ばして石田流の攻撃スペースを作る。',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // 4.△8四歩
        enemyComment: '敵が飛車先を突いてきた。いざ、飛車を7筋へ振れ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 7, c: 2 }, code: 'HI' }, // 5.▲7八飛
        guideText: '▲７八飛！ 三間飛車の構え！ これで右側に美濃を組む準備完了じゃ！',
        reason: '飛車を7筋に配備！ これで右陣が完全にフリーとなり、悠々と美濃囲いを築ける。',
        point: '飛車を7筋に振り、右側に美濃を組むスペースを確保。',
        enemyReply: { type: 'move', from: { r: 0, c: 2 }, to: { r: 1, c: 3 }, code: 'GI' }, // 6.△6二銀
        enemyComment: '玉を右側へ避難開始！ まずは4八へ上がれ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 4 }, to: { r: 7, c: 5 }, code: 'OU' }, // 7.▲4八玉
        guideText: '玉を４八へ進め、高美濃への長い道程を進み始めるべし！',
        reason: '美濃囲いのルートに乗せる。焦らず一手ずつ右へ玉を運ぶ。',
        point: '玉を右側へ移動開始。',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // 8.△8五歩
        enemyComment: '敵が進軍してきたが構わず玉を3八へ進めよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 5 }, to: { r: 7, c: 6 }, code: 'OU' }, // 9.▲3八玉
        guideText: '玉を３八へ前進！ 銀の支えを待つべし！',
        reason: '美濃囲いの本陣へ向けてさらに前進。',
        point: '本丸へ向けてさらに前進。',
        enemyReply: { type: 'move', from: { r: 0, c: 4 }, to: { r: 1, c: 5 }, code: 'OU' }, // 10.△4二玉
        enemyComment: '玉を2八の本丸へ収めよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 6 }, to: { r: 7, c: 7 }, code: 'OU' }, // 11.▲2八玉
        guideText: '▲２八玉！ 本丸へ入城！ ここから銀と金を組んでいくぞ！',
        reason: '玉が入城完了！ ここから高美濃へ向けた金銀の配置に入る。',
        point: '玉が入城！ ここから金銀の骨組みを組む。',
        enemyReply: { type: 'move', from: { r: 0, c: 6 }, to: { r: 1, c: 6 }, code: 'GI' }, // 12.△3二銀
        enemyComment: '銀を3八へ引き寄せて片美濃を完成せよ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 6 }, code: 'GI' }, // 13.▲3八銀
        guideText: '銀を３八へ！ 玉の盾となりて敵の斜め攻めを阻むべし！',
        reason: '銀を玉の隣に据え、守りの要とする。',
        point: '銀を据えて片美濃の骨格を作る。',
        enemyReply: { type: 'move', from: { r: 0, c: 5 }, to: { r: 1, c: 4 }, code: 'KI' }, // 14.△5二金右
        enemyComment: '金を5八へ寄せてまずは本美濃囲いを築け！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 5 }, to: { r: 7, c: 4 }, code: 'KI' }, // 15.▲5八金左
        guideText: '金を５八へ寄せ、まずは基本の本美濃囲いを落成せよ！',
        reason: '金が連結して本美濃囲いが完成！ ここから金をさらに高く押し上げるのが「高美濃」じゃ！',
        point: 'まずは本美濃囲いを完成させ、ここからさらに金を押し上げる。',
        enemyReply: { type: 'move', from: { r: 2, c: 3 }, to: { r: 3, c: 3 }, code: 'FU' }, // 16.△4四歩
        enemyComment: 'ここが進化の刻！ 4筋の歩を突いて金が進む道を空けよ！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 5 }, to: { r: 5, c: 5 }, code: 'FU' }, // 17.▲4六歩
        guideText: '▲４六歩！ 金が高く進出するための足場（4七マス）を空けるのじゃ！',
        reason: '【高美濃への跳躍台】歩を4六へ突くことで、5八の金が4七へスムーズに進出できるようになる！',
        point: '【高美濃の跳躍台】歩を突いて金を前進させるスペースを確保する！',
        enemyReply: { type: 'move', from: { r: 1, c: 5 }, to: { r: 2, c: 6 }, code: 'OU' }, // 18.△3三玉
        enemyComment: '敵が仕掛けてくる前に、金を4七へと堂々押し上げよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 4 }, to: { r: 6, c: 5 }, code: 'KI' }, // 19.▲4七金
        guideText: '▲４七金！ 高美濃囲い、見参！ 上からの攻めをも完封する巨城の完成じゃ！',
        reason: '【祝・高美濃囲い完成】金が一段高く4七に君臨！ 美濃囲いの横の堅さに加え、頭上からの攻めをも完全にシャットアウトする名陣じゃ！',
        point: '【高美濃囲い落成】金が高く君臨！ 上からの攻めをシャットアウトする名城が完成した！',
        enemyReply: null,
        enemyComment: '見事！ 動かざること山の如し、風林火山の高美濃囲い落成いたし候！'
      }
    ]
  },
  {
    id: 'kakoi_furi_anaguma',
    name: '前田慶次・傾奇者の振り飛車穴熊',
    category: 'furibisha',
    warlordId: 'keiji',
    difficulty: 3,
    desc: '振り飛車から玉を1九へ潜らせる！ 敵の猛攻を物ともせず大逆転を狙う最強要塞。',
    aim: '1八香から1九玉と潜り、金銀を隙間なく詰め込んで絶対無敵の城郭を築く！',
    feature: '【長所と短所】玉が戦場から最も遠い右隅（1九）に位置するため、敵の攻めを完全に無視して自分だけ敵陣を破れる無双の堅城じゃ。',
    keyTerm: '穴熊囲い',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // 1.▲7六歩
        guideText: '天下の傾奇者、まずは豪快に角道を開けて参るぜ！',
        reason: '振り飛車穴熊の初手。相手の出方を見つつ、飛車を振る準備をする。',
        point: '振り飛車穴熊の第一歩。',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // 2.△3四歩
        enemyComment: '相手も角道を開けてきた。角道を止めて守りを固めるぜ！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 3 }, to: { r: 5, c: 3 }, code: 'FU' }, // 3.▲6六歩
        guideText: '▲６六歩！ 角道をしっかり止め、穴熊の築城時間を確保するぜ！',
        reason: '角道を閉ざすことで相手の急戦を防ぎ、じっくり穴熊を組む態勢に入る。',
        point: '角道を止めて乱戦を防ぎ、穴熊を組む時間を確保する。',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // 4.△8四歩
        enemyComment: '敵は居飛車の構え。いざ、飛車を振るぜ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 7, c: 3 }, code: 'HI' }, // 5.▲6八飛
        guideText: '飛車を６八へ！ これで右陣はすべて穴熊のための城郭用地じゃ！',
        reason: '飛車を振って右側を完全解放！ ここから右隅の穴熊へ玉を親征させる！',
        point: '飛車を左へ振って、右陣を穴熊のための用地として解放。',
        enemyReply: { type: 'move', from: { r: 0, c: 2 }, to: { r: 1, c: 3 }, code: 'GI' }, // 6.△6二銀
        enemyComment: 'さあ玉の行軍じゃ！ まずは4八へ上がれ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 4 }, to: { r: 7, c: 5 }, code: 'OU' }, // 7.▲4八玉
        guideText: '玉を４八へ！ 1筋の最深部（1九）を目指して突き進むぜ！',
        reason: '玉を右側へ移動開始。穴熊への大行軍じゃ。',
        point: '最深部の1九を目指して玉を移動開始。',
        enemyReply: { type: 'move', from: { r: 2, c: 3 }, to: { r: 3, c: 3 }, code: 'FU' }, // 8.△4四歩
        enemyComment: '相手も守りを固めている。玉をさらに3八へ進めよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 5 }, to: { r: 7, c: 6 }, code: 'OU' }, // 9.▲3八玉
        guideText: '玉を３八へ！ 穴熊の入り口が近づいてきたぜ！',
        reason: '歩みを止めず右へ。美濃ならここで止まるが、穴熊はさらに奥へ潜る！',
        point: '美濃の定位置を通り過ぎ、さらに奥深くへ潜る。',
        enemyReply: { type: 'move', from: { r: 0, c: 6 }, to: { r: 1, c: 6 }, code: 'GI' }, // 10.△3二銀
        enemyComment: '玉を2八へ進め、香車を上げる準備をせよ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 6 }, to: { r: 7, c: 7 }, code: 'OU' }, // 11.▲2八玉
        guideText: '▲２八玉！ ここで香車を上げて最深部の穴を掘るぜ！',
        reason: '玉が2八へ到着！ 次に1八香と上げて1九のマスを空けるのが急所じゃ！',
        point: '穴熊の入り口に到着。香車を吊り上げる準備が整った。',
        enemyReply: { type: 'move', from: { r: 0, c: 5 }, to: { r: 1, c: 4 }, code: 'KI' }, // 12.△5二金右
        enemyComment: 'ここが穴熊の極意！ 香車を1八へ吊り上げろ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 8 }, to: { r: 7, c: 8 }, code: 'KY' }, // 13.▲1八香
        guideText: '▲１八香！ 傾奇者の穴掘り！ １九のマスを美しく開放するぜ！',
        reason: '【振り飛車穴熊の手筋】香車を1八へ上げる！ これにより1九のマスが空き、玉が隅の底へ潜れるようになる！',
        point: '【穴を掘る手筋】香車を上げて1九のスペースを完全開放する！',
        enemyReply: { type: 'move', from: { r: 1, c: 4 }, to: { r: 2, c: 3 }, code: 'KI' }, // 14.△4三金
        enemyComment: '敵が陣形を整えようと構わん！ 玉を穴の底（1九）へ潜らせろ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 8, c: 8 }, code: 'OU' }, // 15.▲1九玉
        guideText: '▲１九玉！ 穴の最深部へ完全潜入！ これぞ傾奇者の安住の地じゃ！',
        reason: '玉が右隅（1九）へ完全に潜り込んだ！ 戦場から最も遠い無敵のポジションじゃ！',
        point: '右隅の最深部に玉が完全着座！ 戦火から最も遠い絶対安全地帯じゃ。',
        enemyReply: { type: 'move', from: { r: 1, c: 6 }, to: { r: 2, c: 6 }, code: 'GI' }, // 16.△3三銀
        enemyComment: '仕上げじゃ！ 2八の穴の入り口を銀でガッチリ塞げ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 7 }, code: 'GI' }, // 17.▲2八銀
        guideText: '▲２八銀！ 穴の入り口に銀のフタ！ 振り飛車穴熊、堂々の落成じゃ！',
        reason: '【祝・振り飛車穴熊完成】銀でフタをして無敵要塞が完成！ 玉に王手がかからぬ間に、盤上をド派手に傾き倒せ！',
        point: '【振り飛車穴熊落成】銀のフタで要塞完成！ 王手がかからない無双状態で反撃開始じゃ！',
        enemyReply: null,
        enemyComment: '大儀！ 豪快無比なる振り飛車穴熊、天下を傾ける要塞の落成じゃ！'
      }
    ]
  }
];

/* =========================================================
   二、城郭絵巻 状態管理変数
   ========================================================= */
let isKakoiActive = false;                    // 城郭修練中フラグ（通常オートセーブ完全除外）
let currentKakoiCategory = 'ibisha';          // 選択中の陣営タブ ('ibisha' | 'furibisha')
let currentKakoiCastle = null;                // 現在挑戦中の囲いオブジェクト
let currentKakoiStepIndex = 0;                // 現在の手順ステップ番号（0から開始）
let kakoiBoard = null;                        // 城郭専用の9×9二次元盤面
let kakoiHands = { PLAYER: {}, AI: {} };      // 城郭専用の持ち駒
let kakoiSelectedPos = null;                  // 選択中のマス { r, c }
let kakoiValidMoves = [];                     // 合法移動先リスト
let kakoiMoveHistory = [];                    // 一手戻し用スナップショット
let kakoiClearedIds = new Set();              // 平定・伝授済みの囲いID
let isKakoiGuideActive = true;                // 黄金指南光彩の表示フラグ
let isKakoiAiAsking = false;                  // Gemini軍師問答通信中フラグ
let currentKakoiInlineTab = 'principle';      // インライン高札タブ ('principle' | 'why' | 'glossary' | 'qa')
let isKakoiSpeaking = false;                  // 朗読中フラグ

/* =========================================================
   三、自立型・合法手算出エンジン（外部依存SPOF完全根絶）
   ========================================================= */
function getKakoiSafeMoves(r, c, owner, board) {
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
    if (dest && dest.owner === owner) return false;
    moves.push({ r: tr, c: tc });
    return !dest;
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

  // 3. 現在の城郭普請正解手が含まれていれば確実に追加（万一の判定漏れを完全救済）
  const targetStep = currentKakoiCastle?.moves?.[currentKakoiStepIndex];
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
function updateKakoiBgmButton() {
  if (typeof window.syncAllSoundButtonsUI === 'function') {
    window.syncAllSoundButtonsUI();
    return;
  }
  const bgmBtn = document.getElementById('btn-kakoi-bgm');
  if (!bgmBtn) return;
  const isPlaying = (typeof window.isBgmActive === 'function') ? window.isBgmActive() : true;
  bgmBtn.textContent = isPlaying ? '♪ 奏楽入' : '♪ 奏楽切';
  bgmBtn.classList.toggle('is-off', !isPlaying);
}

/* =========================================================
   五、平定進捗 ＆ LocalStorage永続化管理
   ========================================================= */
function loadKakoiClearedProgress() {
  try {
    const raw = localStorage.getItem('shogi_kakoi_cleared');
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        kakoiClearedIds = new Set(arr);
      }
    }
  } catch (e) {
    kakoiClearedIds = new Set();
  }
}

function saveKakoiClearedProgress(castleId) {
  kakoiClearedIds.add(castleId);
  try {
    localStorage.setItem('shogi_kakoi_cleared', JSON.stringify(Array.from(kakoiClearedIds)));
  } catch (e) {}
  updateKakoiProgressUI();
}

function resetKakoiClearedProgress() {
  if (!confirm('城郭囲い録の平定印（皆伝の証）を初期化して、もう一周学び直しますか？')) return;
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  kakoiClearedIds.clear();
  try {
    localStorage.removeItem('shogi_kakoi_cleared');
  } catch (e) {}
  updateKakoiProgressUI();
  renderKakoiCastleList();
  if (typeof triggerCutin === 'function') {
    triggerCutin('城郭囲い録の記録を初期化いたし候', false);
  }
}

function updateKakoiProgressUI() {
  const countEl = document.getElementById('kakoi-cleared-count-disp');
  const barEl = document.getElementById('kakoi-progress-bar');
  const pctEl = document.getElementById('kakoi-progress-pct-disp');

  const total = KAKOI_CASTLE_DATA.length;
  const cleared = KAKOI_CASTLE_DATA.filter(c => kakoiClearedIds.has(c.id)).length;
  const pct = total > 0 ? Math.round((cleared / total) * 100) : 0;

  if (countEl) countEl.textContent = `${cleared} / ${total} 城郭`;
  if (barEl) barEl.style.width = `${pct}%`;
  if (pctEl) pctEl.textContent = `${pct}% 皆伝`;
}

/* =========================================================
   六、城郭道場モーダル・一覧制御
   ========================================================= */
function openKakoiShogiModal() {
  try { if (typeof initAudio === 'function') initAudio(); } catch (e) {}
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  loadKakoiClearedProgress();

  const modalEl = document.getElementById('kakoi-modal');
  const selectView = document.getElementById('kakoi-select-view');
  const playView = document.getElementById('kakoi-play-view');
  if (modalEl) modalEl.style.display = 'flex';
  if (selectView) selectView.style.display = 'flex';
  if (playView) playView.style.display = 'none';

  updateKakoiProgressUI();
  updateKakoiBgmButton();
  updateKakoiGuideButton();
  switchKakoiCategoryTab(currentKakoiCategory);
}

function closeKakoiShogiModal() {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  if (isKakoiActive) {
    isKakoiActive = false;
  }
  stopKakoiAudio();

  const modalEl = document.getElementById('kakoi-modal');
  if (modalEl) modalEl.style.display = 'none';
}

function switchKakoiCategoryTab(cat) {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  currentKakoiCategory = cat;

  const btnIbisha = document.getElementById('btn-kakoi-tab-ibisha');
  const btnFuribisha = document.getElementById('btn-kakoi-tab-furibisha');
  if (btnIbisha) btnIbisha.classList.toggle('active', cat === 'ibisha');
  if (btnFuribisha) btnFuribisha.classList.toggle('active', cat === 'furibisha');

  renderKakoiCastleList();
}

function renderKakoiCastleList() {
  const listEl = document.getElementById('kakoi-castle-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  const filtered = KAKOI_CASTLE_DATA.filter(c => c.category === currentKakoiCategory);

  filtered.forEach(c => {
    const isCleared = kakoiClearedIds.has(c.id);
    const card = document.createElement('div');
    card.className = `kakoi-card-item ${isCleared ? 'is-cleared' : ''}`;
    card.onclick = () => startKakoiCastle(c.id);

    const wData = (typeof PLAYER_WARLORDS !== 'undefined' && PLAYER_WARLORDS[c.warlordId]) 
      ? PLAYER_WARLORDS[c.warlordId] 
      : { name: '名軍師', clan: '天下' };

    const starsHtml = '★'.repeat(c.difficulty) + '☆'.repeat(3 - c.difficulty);
    const stampHtml = isCleared ? `<div class="kakoi-stamp-cleared" title="普請皆伝">極</div>` : '';

    card.innerHTML = `
      <div class="kakoi-card-meta">
        <div class="kakoi-card-title-row">
          <span class="kakoi-card-title">${c.name}</span>
          <span class="kakoi-card-diff">${starsHtml}</span>
        </div>
        <div class="kakoi-card-desc">${c.desc}</div>
        <div class="kakoi-card-warlord-tag">🏯 築城武将: ${wData.name}（${wData.clan}）</div>
      </div>
      <div class="kakoi-card-right-group">
        ${stampHtml}
        <button class="btn-3d btn-start-hero" style="font-size:9.5px; padding:3px 8px;">普請</button>
      </div>
    `;
    listEl.appendChild(card);
  });
}

/* =========================================================
   七、城郭修練プレイ進行（一体化高札 ＆ 盤面制御）
   ========================================================= */
function startKakoiCastle(castleId) {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  const castle = KAKOI_CASTLE_DATA.find(c => c.id === castleId);
  if (!castle) return;

  currentKakoiCastle = castle;
  currentKakoiStepIndex = 0;
  isKakoiActive = true;
  kakoiMoveHistory = [];
  kakoiSelectedPos = null;
  kakoiValidMoves = [];
  currentKakoiInlineTab = 'principle';

  // 平手初期配置の構築（9×9）
  kakoiBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
  kakoiHands = { PLAYER: {}, AI: {} };

  // 上陣（敵軍）
  kakoiBoard[0] = [
    { code: 'KY', owner: 'AI' }, { code: 'KE', owner: 'AI' }, { code: 'GI', owner: 'AI' }, { code: 'KI', owner: 'AI' },
    { code: 'OU', owner: 'AI' }, { code: 'KI', owner: 'AI' }, { code: 'GI', owner: 'AI' }, { code: 'KE', owner: 'AI' }, { code: 'KY', owner: 'AI' }
  ];
  kakoiBoard[1][1] = { code: 'HI', owner: 'AI' }; // 8二飛
  kakoiBoard[1][7] = { code: 'KA', owner: 'AI' }; // 2二角
  for (let c = 0; c < 9; c++) kakoiBoard[2][c] = { code: 'FU', owner: 'AI' }; // 3段目歩

  // 下陣（自軍）
  for (let c = 0; c < 9; c++) kakoiBoard[6][c] = { code: 'FU', owner: 'PLAYER' }; // 7段目歩
  kakoiBoard[7][1] = { code: 'KA', owner: 'PLAYER' }; // 8八角
  kakoiBoard[7][7] = { code: 'HI', owner: 'PLAYER' }; // 2八飛
  kakoiBoard[8] = [
    { code: 'KY', owner: 'PLAYER' }, { code: 'KE', owner: 'PLAYER' }, { code: 'GI', owner: 'PLAYER' }, { code: 'KI', owner: 'PLAYER' },
    { code: 'OU', owner: 'PLAYER' }, { code: 'KI', owner: 'PLAYER' }, { code: 'GI', owner: 'PLAYER' }, { code: 'KE', owner: 'PLAYER' }, { code: 'KY', owner: 'PLAYER' }
  ];

  // 画面切り替え
  const selectView = document.getElementById('kakoi-select-view');
  const playView = document.getElementById('kakoi-play-view');
  if (selectView) selectView.style.display = 'none';
  if (playView) playView.style.display = 'flex';

  // タイトルと軍師肖像画の更新
  const titleDisp = document.getElementById('kakoi-play-title-disp');
  if (titleDisp) titleDisp.textContent = castle.name;

  const wData = (typeof PLAYER_WARLORDS !== 'undefined' && PLAYER_WARLORDS[castle.warlordId])
    ? PLAYER_WARLORDS[castle.warlordId]
    : PLAYER_WARLORDS['sanada'];

  const avatarBox = document.getElementById('kakoi-avatar-box');
  if (avatarBox && typeof getWarlordPortraitHtml === 'function') {
    avatarBox.innerHTML = getWarlordPortraitHtml(wData, false);
  }

  const stratNameTag = document.getElementById('kakoi-strategist-name-tag');
  if (stratNameTag) {
    stratNameTag.textContent = `軍師:${wData.strategistShort || '昌幸'}`;
  }

  // ステップ高札・UI・盤面初期化
  stopKakoiAudio();
  updateKakoiBgmButton();
  updateKakoiGuideButton();
  switchKakoiInlineTab('principle');
  updateKakoiStepUI();
  renderKakoiBoard();
  renderKakoiHands();
  syncKakoiPieceScale();

  if (typeof triggerCutin === 'function') {
    triggerCutin(`【${castle.name}】の普請を開帳！`, false);
  }
}

function updateKakoiStepUI() {
  if (!currentKakoiCastle) return;

  const totalSteps = currentKakoiCastle.moves.length;
  const curStep = currentKakoiStepIndex + 1;

  const stepBadge = document.getElementById('kakoi-step-target-badge');
  if (stepBadge) {
    stepBadge.textContent = ` 🎯 第${curStep}手 / 全${totalSteps}手`;
  }

  // インライン高札の内容を現在のタブに合わせて描画
  renderKakoiInlineContent();

  // 次へ進むボタンの非表示保証
  const nextBtn = document.getElementById('btn-kakoi-next-castle');
  if (nextBtn) nextBtn.style.display = 'none';
}

function updateKakoiGuideButton() {
  const btn = document.getElementById('btn-kakoi-guide-toggle');
  if (!btn) return;
  btn.textContent = isKakoiGuideActive ? '💡 指南光彩: 入' : '💡 指南光彩: 切';
  btn.classList.toggle('is-off', !isKakoiGuideActive);
}

/* =========================================================
   八、インライン高札タブ切り替え ＆ コンテンツ描画（不倒アーキテクチャ）
   ========================================================= */
function switchKakoiInlineTab(tabKey) {
  try {
    if (typeof playUiClickSound === 'function') playUiClickSound();
  } catch (e) {}

  currentKakoiInlineTab = tabKey;

  const tabs = ['principle', 'why', 'glossary', 'qa'];
  tabs.forEach(k => {
    const btn = document.getElementById(`btn-kakoi-tab-${k}`);
    if (btn) {
      if (k === tabKey) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    }
  });

  renderKakoiInlineContent();
}

function renderKakoiInlineContent() {
  const container = document.getElementById('kakoi-guide-content-slot');
  if (!container || !currentKakoiCastle) return;

  // コンテナスクロール位置の安全リセット
  container.scrollTop = 0;

  const stepData = currentKakoiCastle.moves[currentKakoiStepIndex] || currentKakoiCastle.moves[currentKakoiCastle.moves.length - 1];
  const curStepNum = Math.min(currentKakoiStepIndex + 1, currentKakoiCastle.moves.length);

  // ① 城郭の要訣（3大要素常時表示：築城大綱 / 今の手の急所 / 特徴と弱点）
  if (currentKakoiInlineTab === 'principle') {
    container.innerHTML = `
      <div class="dojo-principle-card card-aim">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-gold">🏯 築城大綱・狙い</span>
        </div>
        <div class="dojo-card-text-primary">${currentKakoiCastle.aim || '城郭の骨組みを整えるのじゃ！'}</div>
      </div>

      <div class="dojo-principle-card card-focus">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-focus">⚡ 第${curStepNum}手の急所</span>
        </div>
        <div class="dojo-card-text-primary" id="kakoi-memo-line1">${stepData?.guideText || '城郭の骨組みを整えるのじゃ！'}</div>
        <div class="dojo-card-text-sub" id="kakoi-memo-line2">💡 ${stepData?.reason || currentKakoiCastle.aim}</div>
      </div>

      <div class="dojo-principle-card card-point">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-green">🛡 特徴と弱点</span>
        </div>
        <div class="dojo-card-text-sub">${stepData?.point || currentKakoiCastle.feature}</div>
      </div>
    `;
    return;
  }

  // ② なぜこの手？（この手の深い狙いと城郭特徴）
  if (currentKakoiInlineTab === 'why') {
    container.innerHTML = `
      <div class="dojo-principle-card card-focus">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-focus">💡 第${curStepNum}手【なぜこの手？】</span>
        </div>
        <div class="dojo-card-text-primary" style="margin:2px 0;">
          ${stepData?.reason || currentKakoiCastle.aim}
        </div>
      </div>
      <div class="dojo-principle-card card-point" style="margin-top:2px;">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-green">🏯 城郭の特性</span>
        </div>
        <div class="dojo-card-text-sub">
          ${currentKakoiCastle.feature || '城郭の特性を理解し、敵の攻め筋を封じ込めよ。'}
        </div>
      </div>
    `;
    return;
  }

  // ③ 城郭用語手引
  if (currentKakoiInlineTab === 'glossary') {
    const termKey = currentKakoiCastle.keyTerm || '囲い';
    const glossary = KAKOI_GLOSSARY_DICT[termKey] || KAKOI_GLOSSARY_DICT['囲い'];

    let otherBtns = Object.keys(KAKOI_GLOSSARY_DICT).map(k => `
      <button class="btn-3d" onclick="switchKakoiGlossaryInline('${k}')" style="font-size:8.5px; padding:2px 6px; border-radius:3px; background:#200d04; color:#d6be89; border:0.8px solid #73511f;">${k}</button>
    `).join('');

    container.innerHTML = `
      <div class="dojo-principle-card card-point">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-green">📖 城郭用語：${glossary.term}</span>
        </div>
        <div class="dojo-card-text-primary" style="color:#ffd700; margin:2px 0;">
          ${glossary.summary}
        </div>
        <div class="dojo-card-text-sub">
          ${glossary.detail}
        </div>
      </div>
      <div style="margin-top:4px;">
        <div style="font-size:8.5px; color:#ffd700; font-weight:900; margin-bottom:2px;">他の城郭用語を紐解く:</div>
        <div style="display:flex; flex-wrap:wrap; gap:3px;">${otherBtns}</div>
      </div>
    `;
    return;
  }

  // ④ 軍師問答（Gemini AI相談室・インライン配置）
  if (currentKakoiInlineTab === 'qa') {
    const quickQuestions = [
      `この手は何を狙っていますか？`,
      `この囲いの弱点は何ですか？`,
      `相性の良い戦法は何ですか？`
    ];
    let qBtns = quickQuestions.map(q => `
      <button class="btn-3d" onclick="runKakoiAiAskInline('${q.replace(/'/g, "\\'")}')" style="font-size:8.5px; padding:2.5px 6px; text-align:left; border-radius:3px; background:#1f3a57; color:#d8ecff; border:1px solid #4da6ff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
        💬 ${q}
      </button>
    `).join('');

    container.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:4px;">
        <div style="display:grid; grid-template-columns:1fr; gap:3px;">
          ${qBtns}
        </div>
        <div style="display:flex; gap:3px; margin-top:1px;">
          <input type="text" id="kakoi-qa-inline-input" placeholder="軍師へのご下問（例: なんで香車を上げるの？）" style="flex:1; height:26px; background:#0c0502; border:1px solid #ffd700; border-radius:3px; color:#fff8e7; font-size:9.5px; padding:2px 6px; outline:none;" onkeydown="if(event.key==='Enter') runKakoiAiAskInline();">
          <button class="btn-3d btn-start-hero" onclick="runKakoiAiAskInline()" style="font-size:9.5px; padding:0 8px; height:26px; white-space:nowrap;">問う</button>
        </div>
        <div id="kakoi-qa-inline-response" style="min-height:48px; max-height:100px; overflow-y:auto; background:rgba(0,0,0,0.6); border:1px solid #73511f; border-radius:3px; padding:5px 6px; font-size:9.5px; line-height:1.5; color:#ffe699;">
          軍師が主君のご下問をお待ち申し上げております。
        </div>
      </div>
    `;
  }
}

function switchKakoiGlossaryInline(termKey) {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  const glossary = KAKOI_GLOSSARY_DICT[termKey];
  if (!glossary) return;

  const container = document.getElementById('kakoi-guide-content-slot');
  if (!container) return;
  container.scrollTop = 0;

  let otherBtns = Object.keys(KAKOI_GLOSSARY_DICT).map(k => `
    <button class="btn-3d" onclick="switchKakoiGlossaryInline('${k}')" style="font-size:8.5px; padding:2px 6px; border-radius:3px; background:#200d04; color:#d6be89; border:0.8px solid #73511f;">${k}</button>
  `).join('');

  container.innerHTML = `
    <div class="dojo-principle-card card-point">
      <div class="dojo-card-title-row">
        <span class="dojo-card-badge badge-green">📖 城郭用語：${glossary.term}</span>
      </div>
      <div class="dojo-card-text-primary" style="color:#ffd700; margin:2px 0;">
        ${glossary.summary}
      </div>
      <div class="dojo-card-text-sub">
        ${glossary.detail}
      </div>
    </div>
    <div style="margin-top:4px;">
      <div style="font-size:8.5px; color:#ffd700; font-weight:900; margin-bottom:2px;">他の城郭用語を紐解く:</div>
      <div style="display:flex; flex-wrap:wrap; gap:3px;">${otherBtns}</div>
    </div>
  `;
}

// インラインGemini軍師問答の実行（gemini-3.5-flash-lite / gemini-flash-lite-latest 厳格固定）
async function runKakoiAiAskInline(customQuestion) {
  if (isKakoiAiAsking) return;
  const inputEl = document.getElementById('kakoi-qa-inline-input');
  const question = customQuestion || (inputEl ? inputEl.value.trim() : '');
  if (!question) return;

  const respBox = document.getElementById('kakoi-qa-inline-response');
  if (respBox) {
    respBox.innerHTML = '🪭 軍師が築城書を紐解き、思案中にて候…';
  }

  isKakoiAiAsking = true;
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}

  const apiKey = localStorage.getItem('shogi_gemini_api_key');
  const castle = currentKakoiCastle;
  const curStep = castle?.moves[currentKakoiStepIndex];
  const curStepNum = currentKakoiStepIndex + 1;

  if (!apiKey) {
    setTimeout(() => {
      let fallbackText = `「主君、よいご下問にござる！ ${castle?.name || 'この城郭'}の第${curStepNum}手は、【${curStep?.reason || castle?.aim || '陣形の防壁強化'}】を狙う普請の要訣じゃ。」`;
      if (respBox) respBox.innerHTML = fallbackText;
      isKakoiAiAsking = false;
    }, 350);
    return;
  }

  const systemPrompt = `あなたは安土桃山時代の戦国軍師です。将棋初心者である主君に対し、現在修練中の将棋の囲い（城郭・守りの陣形）について分かりやすく、戦国風の威厳と親しみのある口調（「〜にござる」「〜じゃ」等）で教えてください。
現在の城郭: ${castle?.name || '囲い'}
手番ステップ: 第${curStepNum}手
現在の手の狙い: ${curStep?.reason || castle?.aim || '玉の保護'}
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
    answer = `「主君、築城の理は明快！ この手は【${curStep?.reason || castle?.aim}】を狙う城郭の急所。迷わず堅城を築かれよ！」`;
  }

  if (respBox) respBox.innerHTML = answer.replace(/\n/g, '<br>');
  isKakoiAiAsking = false;
}

function syncKakoiPieceScale() {
  const bEl = document.getElementById('kakoi-board');
  if (!bEl) return;
  const firstCell = bEl.querySelector('.cell');
  if (firstCell && firstCell.clientWidth > 0) {
    const cellSize = firstCell.clientWidth;
    const calcFontSize = Math.max(10, Math.round(cellSize * 0.38));
    bEl.style.setProperty('--piece-font-size', `${calcFontSize}px`);
  }
}

/* =========================================================
   九、城郭盤面レンダリング ＆ タップ着手
   ========================================================= */
function renderKakoiBoard() {
  const boardEl = document.getElementById('kakoi-board');
  if (!boardEl || !kakoiBoard) return;

  const existingCells = boardEl.querySelectorAll('.cell');
  const targetStep = currentKakoiCastle?.moves[currentKakoiStepIndex];
  const targetMove = targetStep ? targetStep.player : null;

  if (existingCells.length === 81) {
    let idx = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = existingCells[idx++];
        cell.className = 'cell';
        cell.innerHTML = '';
        cell.onclick = () => onKakoiCellClick(r, c);

        const piece = kakoiBoard[r][c];
        if (piece) {
          const pEl = document.createElement('div');
          const isPromoted = (typeof PROMOTED_PIECES !== 'undefined' && PROMOTED_PIECES.includes(piece.code));
          pEl.className = `piece ${piece.owner.toLowerCase()} ${isPromoted ? 'promoted' : ''}`;
          pEl.innerHTML = typeof getPieceDisplayName === 'function' ? getPieceDisplayName(piece.code) : piece.code;
          cell.appendChild(pEl);
        }

        // 選択中ハイライト
        if (kakoiSelectedPos && kakoiSelectedPos.r === r && kakoiSelectedPos.c === c) {
          cell.classList.add('selected');
        }

        // 合法移動先ハイライト
        if (kakoiValidMoves.some(m => m.r === r && m.c === c)) {
          if (piece) cell.classList.add('target-capture');
          else cell.classList.add('target-move');
        }

        // 黄金指南ガイド（次に動かすべき駒と移動先）
        if (isKakoiGuideActive && targetMove) {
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
      <div class="board-star" id="kakoi-star-1"></div>
      <div class="board-star" id="kakoi-star-2"></div>
      <div class="board-star" id="kakoi-star-3"></div>
      <div class="board-star" id="kakoi-star-4"></div>
    `;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.onclick = () => onKakoiCellClick(r, c);

        const piece = kakoiBoard[r][c];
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

  syncKakoiPieceScale();
}

function renderKakoiHands() {
  const pHandBox = document.getElementById('kakoi-player-hand');
  const aiHandBox = document.getElementById('kakoi-enemy-hand');
  if (pHandBox) pHandBox.innerHTML = '';
  if (aiHandBox) aiHandBox.innerHTML = '';

  const pieceOrder = ['HI', 'KA', 'KI', 'GI', 'KE', 'KY', 'FU'];
  pieceOrder.forEach(code => {
    const pCount = kakoiHands.PLAYER[code] || 0;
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

    const aiCount = kakoiHands.AI[code] || 0;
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

function onKakoiCellClick(r, c) {
  if (!isKakoiActive || !currentKakoiCastle) return;

  const piece = kakoiBoard[r][c];

  // 1. すでに駒を選択しており、移動先をクリックした場合
  if (kakoiSelectedPos) {
    if (kakoiValidMoves.some(m => m.r === r && m.c === c)) {
      executeKakoiPlayerMove({
        type: 'move',
        from: { r: kakoiSelectedPos.r, c: kakoiSelectedPos.c },
        to: { r, c },
        code: kakoiBoard[kakoiSelectedPos.r][kakoiSelectedPos.c].code
      });
      kakoiSelectedPos = null;
      kakoiValidMoves = [];
      renderKakoiBoard();
      return;
    }
  }

  // 2. 自軍の駒をクリックして選択（自立型フォールバック完全配備）
  if (piece && piece.owner === 'PLAYER') {
    try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
    kakoiSelectedPos = { r, c };
    kakoiValidMoves = getKakoiSafeMoves(r, c, 'PLAYER', kakoiBoard);
    renderKakoiBoard();
    return;
  }

  // 3. 空白マス等のクリックで選択解除
  kakoiSelectedPos = null;
  kakoiValidMoves = [];
  renderKakoiBoard();
}

function executeKakoiPlayerMove(moveObj) {
  const stepData = currentKakoiCastle.moves[currentKakoiStepIndex];
  if (!stepData) return;

  const exp = stepData.player;

  // 普請手順との照合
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
      triggerCutin('築城の手順と異なります！ 再考されよ', false);
    }
    return;
  }

  // 正解着手の適用
  if (typeof playPieceSound === 'function') playPieceSound();

  // スナップショット退避
  kakoiMoveHistory.push({
    board: JSON.parse(JSON.stringify(kakoiBoard)),
    hands: JSON.parse(JSON.stringify(kakoiHands)),
    stepIndex: currentKakoiStepIndex
  });

  applyKakoiMoveInternal(moveObj, 'PLAYER');
  renderKakoiBoard();
  renderKakoiHands();

  // 相手の応手がある場合
  if (stepData.enemyReply) {
    setTimeout(() => {
      if (typeof playPieceSound === 'function') playPieceSound();
      applyKakoiMoveInternal(stepData.enemyReply, 'AI');
      currentKakoiStepIndex++;
      updateKakoiStepUI();
      renderKakoiBoard();
      renderKakoiHands();
    }, 600);
  } else {
    // 最終手達成！ 落成皆伝
    currentKakoiStepIndex++;
    handleKakoiSuccess();
  }
}

function applyKakoiMoveInternal(m, owner) {
  if (m.type === 'move') {
    const movingPiece = kakoiBoard[m.from.r][m.from.c];
    const targetPiece = kakoiBoard[m.to.r][m.to.c];

    // 駒討捕
    if (targetPiece) {
      let capturedCode = targetPiece.code;
      if (typeof UNPROMOTE_MAP !== 'undefined' && UNPROMOTE_MAP[capturedCode]) {
        capturedCode = UNPROMOTE_MAP[capturedCode];
      }
      kakoiHands[owner][capturedCode] = (kakoiHands[owner][capturedCode] || 0) + 1;
    }

    kakoiBoard[m.to.r][m.to.c] = movingPiece;
    kakoiBoard[m.from.r][m.from.c] = null;

    if (m.promote && typeof PROMOTE_MAP !== 'undefined' && PROMOTE_MAP[movingPiece.code]) {
      movingPiece.code = PROMOTE_MAP[movingPiece.code];
    }
  } else if (m.type === 'drop') {
    kakoiBoard[m.to.r][m.to.c] = { code: m.code, owner };
    kakoiHands[owner][m.code] = Math.max(0, (kakoiHands[owner][m.code] || 1) - 1);
  }
}

function handleKakoiSuccess() {
  saveKakoiClearedProgress(currentKakoiCastle.id);

  if (typeof playVictoryFanfare === 'function') playVictoryFanfare();
  if (typeof startCelebrationFireworks === 'function') startCelebrationFireworks();

  if (typeof triggerCutin === 'function') {
    triggerCutin(`【${currentKakoiCastle.name}】完全落成！`, true);
  }

  const container = document.getElementById('kakoi-guide-content-slot');
  if (container) {
    container.innerHTML = `
      <div class="dojo-principle-card card-aim" style="border-color:#ffd700; background:linear-gradient(180deg,#4a2500 0%,#241100 100%);">
        <div class="dojo-card-title-row">
          <span class="dojo-card-badge badge-focus">🏆 落成皆伝</span>
        </div>
        <div class="dojo-card-text-primary" style="font-size:12px; color:#ffd700; margin:3px 0;">
          見事なり！ ${currentKakoiCastle.name}を完全落成！
        </div>
        <div class="dojo-card-text-sub" style="color:#ffe6aa;">
          この堅城の普請手順を胸に刻み、天下分け目の本戦合戦でも存分に築かれよ！
        </div>
      </div>
    `;
  }

  const nextBtn = document.getElementById('btn-kakoi-next-castle');
  if (nextBtn) nextBtn.style.display = 'inline-flex';
}

function undoKakoiMove() {
  if (kakoiMoveHistory.length === 0) return;
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}

  const prev = kakoiMoveHistory.pop();
  kakoiBoard = prev.board;
  kakoiHands = prev.hands;
  currentKakoiStepIndex = prev.stepIndex;
  kakoiSelectedPos = null;
  kakoiValidMoves = [];

  const nextBtn = document.getElementById('btn-kakoi-next-castle');
  if (nextBtn) nextBtn.style.display = 'none';

  updateKakoiStepUI();
  renderKakoiBoard();
  renderKakoiHands();
}

function restartCurrentKakoi() {
  if (!currentKakoiCastle) return;
  startKakoiCastle(currentKakoiCastle.id);
}

function backToKakoiList() {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  isKakoiActive = false;
  stopKakoiAudio();

  const selectView = document.getElementById('kakoi-select-view');
  const playView = document.getElementById('kakoi-play-view');
  if (selectView) selectView.style.display = 'flex';
  if (playView) playView.style.display = 'none';
  renderKakoiCastleList();
  updateKakoiProgressUI();
}

function goToNextKakoiCastle() {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  const nextBtn = document.getElementById('btn-kakoi-next-castle');
  if (nextBtn) nextBtn.style.display = 'none';

  const list = KAKOI_CASTLE_DATA.filter(c => c.category === currentKakoiCategory);
  const curIdx = list.findIndex(c => c.id === currentKakoiCastle?.id);

  if (curIdx !== -1 && curIdx + 1 < list.length) {
    startKakoiCastle(list[curIdx + 1].id);
  } else {
    backToKakoiList();
  }
}

function toggleKakoiGuide() {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}
  isKakoiGuideActive = !isKakoiGuideActive;
  updateKakoiGuideButton();
  renderKakoiBoard();
}

/* =========================================================
   十、朗読 ＆ 停止トグル完全同期パイプライン
   ========================================================= */
function toggleKakoiSpeech() {
  try { if (typeof playUiClickSound === 'function') playUiClickSound(); } catch (e) {}

  if (isKakoiSpeaking) {
    stopKakoiAudio();
    return;
  }

  const container = document.getElementById('kakoi-guide-content-slot');
  if (!container) return;
  const plainText = container.textContent.replace(/\s+/g, ' ').trim();
  speakKakoiAudio(plainText);
}

function setKakoiSpeechButtonState(isPlaying) {
  isKakoiSpeaking = isPlaying;
  const btn = document.getElementById('btn-kakoi-speech');
  if (!btn) return;
  if (isPlaying) {
    btn.textContent = '⏹ 停止';
    btn.classList.add('is-playing');
    btn.title = '朗読を停止する';
  } else {
    btn.textContent = '🔊 朗読';
    btn.classList.remove('is-playing');
    btn.title = '築城内容を音声朗読';
  }
}

function stopKakoiAudio() {
  setKakoiSpeechButtonState(false);

  // VOICEVOX停止
  if (typeof window !== 'undefined' && window.VOICEVOX_ENGINE && typeof window.VOICEVOX_ENGINE.stopPipelineReading === 'function') {
    window.VOICEVOX_ENGINE.stopPipelineReading();
  }

  // Web Speech API停止
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

// 汎用音声読み上げパイプライン（VOICEVOX先行合成・標準音声完全フォールバック両立版）
function speakKakoiAudio(textToSpeak) {
  if (!textToSpeak) return;
  const plainText = textToSpeak.replace(/<[^>]+>/g, '').trim();
  if (!plainText) return;

  try { if (typeof initAudio === 'function') initAudio(); } catch (e) {}

  // 停止実行
  stopKakoiAudio();
  setKakoiSpeechButtonState(true);

  // ① VOICEVOXエンジン稼働確認
  if (
    typeof window !== 'undefined' &&
    window.VOICEVOX_ENGINE &&
    typeof window.VOICEVOX_ENGINE.startPipelineReading === 'function' &&
    typeof window.VOICEVOX_ENGINE.isConnected === 'function' &&
    window.VOICEVOX_ENGINE.isConnected()
  ) {
    window.VOICEVOX_ENGINE.startPipelineReading(plainText, () => {
      setKakoiSpeechButtonState(false);
    });
    return;
  }

  // ② Web Speech APIフォールバック
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(plainText);
    u.lang = 'ja-JP';
    u.rate = 1.0;
    u.onend = () => { setKakoiSpeechButtonState(false); };
    u.onerror = () => { setKakoiSpeechButtonState(false); };
    window.speechSynthesis.speak(u);
  } else {
    setKakoiSpeechButtonState(false);
  }
}

/* =========================================================
   十一、グローバルスコープ明示アタッチ（HTMLインライン/外部アクセス完全保証）
   ========================================================= */
if (typeof window !== 'undefined') {
  window.openKakoiShogiModal = openKakoiShogiModal;
  window.closeKakoiShogiModal = closeKakoiShogiModal;
  window.switchKakoiCategoryTab = switchKakoiCategoryTab;
  window.startKakoiCastle = startKakoiCastle;
  window.switchKakoiInlineTab = switchKakoiInlineTab;
  window.switchKakoiGlossaryInline = switchKakoiGlossaryInline;
  window.runKakoiAiAskInline = runKakoiAiAskInline;
  window.undoKakoiMove = undoKakoiMove;
  window.restartCurrentKakoi = restartCurrentKakoi;
  window.backToKakoiList = backToKakoiList;
  window.goToNextKakoiCastle = goToNextKakoiCastle;
  window.toggleKakoiGuide = toggleKakoiGuide;
  window.toggleKakoiSpeech = toggleKakoiSpeech;
  window.stopKakoiAudio = stopKakoiAudio;
  window.updateKakoiBgmButton = updateKakoiBgmButton;
  window.updateKakoiGuideButton = updateKakoiGuideButton;
  window.resetKakoiClearedProgress = resetKakoiClearedProgress;
}