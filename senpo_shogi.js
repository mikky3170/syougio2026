// [稼働Ver 作業版 Rev.1] 天下統一・戦法絵巻（定跡データ・道場UI・手順判定・軍師兵法解説）統合モジュール
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   天下統一・戦法絵巻 統合モジュール (senpo_shogi.js)
   【定跡データ辞書 ＆ 戦法道場進行 ＆ 軍師兵法伝授エンジン】
   ========================================================= */

/* =========================================================
   一、戦法定跡データ辞書（単一情報源：SSOT）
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
    aim: '銀を２六から２五、そして２四へと進出させ、歩と協力して敵陣を突破する！',
    // 手順ツリー（平手初期配置より開始）
    // 1.▲2六歩 2.△3四歩 3.▲2五歩 4.△3三角 5.▲3八銀 6.△8四歩 7.▲2七銀 8.△8五歩 9.▲2六銀 10.△8六歩 11.▲同歩 12.△同飛 13.▲1五銀 14.△8七歩 15.▲2四歩
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 7 }, to: { r: 5, c: 7 }, code: 'FU' }, // ▲2六歩
        guideText: 'まずは飛車の前の歩を進め、敵陣突破の道を切り開くのじゃ！',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // △3四歩
        enemyComment: '相手は角道を開けて参ったな。構わず飛車先を伸ばすべし！'
      },
      {
        player: { type: 'move', from: { r: 5, c: 7 }, to: { r: 4, c: 7 }, code: 'FU' }, // ▲2五歩
        guideText: '飛車先を伸ばし、相手に受ける手を強要するのじゃ！',
        enemyReply: { type: 'move', from: { r: 0, c: 7 }, to: { r: 1, c: 6 }, code: 'KA' }, // △3三角
        enemyComment: '相手は△3三角と受けてきた。ここで我が軍の銀を出陣させるぞ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 5 }, code: 'GI' }, // ▲3八銀
        guideText: '「銀は千鳥に歩け」。まずは銀を3八へ繰り出すべし！',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // △8四歩
        enemyComment: '敵も飛車先を伸ばしてきたが、我が攻め足の方が一歩速い！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 5 }, to: { r: 6, c: 6 }, code: 'GI' }, // ▲2七銀
        guideText: '銀を２七へ進め、棒銀の進軍ルートに乗せるのじゃ！',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // △8五歩
        enemyComment: '相手も8筋を進めてきた。恐れず銀を2六へと押し上げよ！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 6 }, to: { r: 5, c: 7 }, code: 'GI' }, // ▲2六銀
        guideText: '▲2六銀！ これぞ赤備えの槍先。いつでも2四から仕掛ける体制が整った！',
        enemyReply: { type: 'move', from: { r: 2, c: 5 }, to: { r: 3, c: 5 }, code: 'FU' }, // △4四歩
        enemyComment: '相手は△4四歩と角の退路を作った。ここが決断の刻、2筋を決壊させよ！'
      },
      {
        player: { type: 'move', from: { r: 4, c: 7 }, to: { r: 3, c: 7 }, code: 'FU' }, // ▲2四歩
        guideText: '天下分水嶺の一撃！ ▲２四歩の突き捨て！ 敵の防壁を真っ向粉砕せよ！',
        enemyReply: { type: 'move', from: { r: 2, c: 7 }, to: { r: 3, c: 7 }, code: 'FU', isCap: true }, // △同歩
        enemyComment: '相手が△同歩と取ったところ！ 迷わず▲同銀と踏み込むのじゃ！'
      },
      {
        player: { type: 'move', from: { r: 5, c: 7 }, to: { r: 3, c: 7 }, code: 'GI', isCap: true }, // ▲2四同銀
        guideText: '▲２四同銀！ 赤備え突入！ これにて棒銀の定跡急所は完全炸裂じゃ！',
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
    aim: '銀を3八〜4七〜3六と素早く前線へ運び、相手の布陣が完成する前に仕掛ける！',
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 7 }, to: { r: 5, c: 7 }, code: 'FU' }, // ▲2六歩
        guideText: 'まずは飛車先の歩を突いて間合いを詰めるべし！',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // △8四歩
        enemyComment: '相手も相掛かり・居飛車の構え。機先を制して角道を開けよ！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // ▲7六歩
        guideText: '▲７六歩！ 角道を開き、盤上全域に睨みを利かせるのじゃ！',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // △8五歩
        enemyComment: '相手が8筋を伸ばしてきた。ここは受ける手を急がず、銀を進軍させるぞ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 5 }, code: 'GI' }, // ▲3八銀
        guideText: '早繰り銀の初動！ 銀を3八へと滑り込ませよ！',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // △3四歩
        enemyComment: '相手も角道を開けてきた。銀を中央4七へ進めて早繰りの構えを作るのじゃ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 5 }, to: { r: 6, c: 4 }, code: 'GI' }, // ▲4七銀
        guideText: '▲４七銀！ 中央を厚くしつつ、3六への跳躍を狙うべし！',
        enemyReply: { type: 'move', from: { r: 0, c: 2 }, to: { r: 1, c: 3 }, code: 'GI' }, // △6二銀
        enemyComment: '敵が陣形を整える前に、銀を３六へ跳ね出せ！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 4 }, to: { r: 5, c: 5 }, code: 'GI' }, // ▲3六銀
        guideText: '▲３六銀！ 早繰り銀の陣容完成！ いつでも3五の歩を突いて仕掛けられるぞ！',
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
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 7 }, to: { r: 5, c: 7 }, code: 'FU' }, // ▲2六歩
        guideText: '竜の進撃！ 飛車先の歩を威風堂々と前進させよ！',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // △8四歩
        enemyComment: '相手も真っ向勝負！ 飛車先の歩を伸ばしてきたぞ！'
      },
      {
        player: { type: 'move', from: { r: 5, c: 7 }, to: { r: 4, c: 7 }, code: 'FU' }, // ▲2五歩
        guideText: '受けて立つのじゃ！ 更に歩を進めて先手を取れ！',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // △8五歩
        enemyComment: '両軍互いに一歩も引かぬ相掛かりの激突！ ここで歩を突き捨てて突破口を開く！'
      },
      {
        player: { type: 'move', from: { r: 4, c: 7 }, to: { r: 3, c: 7 }, code: 'FU' }, // ▲2四歩
        guideText: '▲２四歩！ 飛車先交換の電撃戦を仕掛けるのじゃ！',
        enemyReply: { type: 'move', from: { r: 2, c: 7 }, to: { r: 3, c: 7 }, code: 'FU', isCap: true }, // △同歩
        enemyComment: '相手が取ってきた！ 飛車で豪快に食らいつくべし！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 3, c: 7 }, code: 'HI', isCap: true }, // ▲2四同飛
        guideText: '▲２四同飛！ 敵陣の歩をかすめ取り、持ち駒に歩を収めたぞ！',
        enemyReply: { type: 'drop', to: { r: 2, c: 7 }, code: 'FU' }, // △2三歩打
        enemyComment: '相手は△2三歩と受けてきた。深追いせず飛車を元の位置（または2八）へ引き揚げよ！'
      },
      {
        player: { type: 'move', from: { r: 3, c: 7 }, to: { r: 5, c: 7 }, code: 'HI' }, // ▲2六飛
        guideText: '▲２六飛！ 浮き飛車に構え、横利きで自陣を守りつつ敵陣を牽制するのじゃ！',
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
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // ▲7六歩
        guideText: 'まずは角道を開いて相手の出方を伺うべし！',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // △3四歩
        enemyComment: '相手も角道を開けて参った。角交換を防ぐため、角道を止めるのじゃ！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 3 }, to: { r: 5, c: 3 }, code: 'FU' }, // ▲6六歩
        guideText: '▲６六歩！ これぞ四間飛車の要。角道をしっかり閉ざして守りを固める！',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // △8四歩
        enemyComment: '敵は居飛車の構え。いざ、飛車を6筋へと振る刻が参った！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 7, c: 3 }, code: 'HI' }, // ▲6八飛
        guideText: '▲６八飛！ 四間飛車の旗揚げ！ 盤上の中央を鉄壁に制圧するのじゃ！',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // △8五歩
        enemyComment: '敵が8筋を伸ばしてきた。ここは角を守るため銀を上がれ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 2 }, to: { r: 7, c: 2 }, code: 'GI' }, // ▲7八銀
        guideText: '▲７八銀！ 角の頭を銀でガッチリ補強。これで8筋の突破は完全に防いだぞ！',
        enemyReply: { type: 'move', from: { r: 0, c: 6 }, to: { r: 1, c: 7 }, code: 'GI' }, // △6二銀
        enemyComment: '陣形が安定した。ここから玉を右側へ避難させ、美濃囲いを築くのじゃ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 4 }, to: { r: 7, c: 5 }, code: 'OU' }, // ▲4八玉
        guideText: '▲４八玉！ 美濃囲いへの第一歩。戦火から玉を遠ざけるべし！',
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
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // ▲7六歩
        guideText: '天下の傾奇者、まずは豪快に角道を開けるぜ！',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // △3四歩
        enemyComment: '相手も角道を開けてきた。普通は角道を止めるが、ゴキゲンは中央の歩を突く！'
      },
      {
        player: { type: 'move', from: { r: 6, c: 4 }, to: { r: 5, c: 4 }, code: 'FU' }, // ▲5六歩
        guideText: '▲５六歩！ 中央制圧の狼煙！ 飛車を振るための道を切り開く！',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // △8四歩
        enemyComment: '相手が飛車先を突いてきた。いざ、飛車をド真ん中へ据えるぜ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 7, c: 4 }, code: 'HI' }, // ▲5八飛
        guideText: '▲５八飛！ ゴキゲン中飛車、見参！ 中央の圧力で相手を圧倒するのじゃ！',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // △8五歩
        enemyComment: '相手が8筋を突いてきた。ここで銀を5七へ向けて前進させるぞ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 5 }, code: 'GI' }, // ▲3八銀
        guideText: '▲３八銀！ 将来の▲５七銀を見据え、下陣の銀を立ち上がらせる！',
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
    moves: [
      {
        player: { type: 'move', from: { r: 6, c: 2 }, to: { r: 5, c: 2 }, code: 'FU' }, // ▲7六歩
        guideText: '風林火山・動かざること山の如し！ まずは角道を開けよ！',
        enemyReply: { type: 'move', from: { r: 2, c: 6 }, to: { r: 3, c: 6 }, code: 'FU' }, // △3四歩
        enemyComment: '相手も角道を開けて参った。ここは三間飛車の急所、7筋の歩を伸ばす！'
      },
      {
        player: { type: 'move', from: { r: 5, c: 2 }, to: { r: 4, c: 2 }, code: 'FU' }, // ▲7五歩
        guideText: '▲７五歩！ これぞ石田流の急所！ 飛車を浮き飛車にするスペースを作る！',
        enemyReply: { type: 'move', from: { r: 2, c: 1 }, to: { r: 3, c: 1 }, code: 'FU' }, // △8四歩
        enemyComment: '相手が8筋を突いてきた。いざ、飛車を7筋へ振り入れるぞ！'
      },
      {
        player: { type: 'move', from: { r: 7, c: 7 }, to: { r: 7, c: 2 }, code: 'HI' }, // ▲7八飛
        guideText: '▲７八飛！ 三間飛車の構え！ 7筋から火の如き猛攻を仕掛ける準備完了じゃ！',
        enemyReply: { type: 'move', from: { r: 3, c: 1 }, to: { r: 4, c: 1 }, code: 'FU' }, // △8五歩
        enemyComment: '相手が8五まで伸ばしてきた。ここは角を守るため銀を上がれ！'
      },
      {
        player: { type: 'move', from: { r: 8, c: 6 }, to: { r: 7, c: 5 }, code: 'GI' }, // ▲3八銀
        guideText: '▲３八銀！ 玉側の守りを固めつつ、相手の速攻に備えるべし！',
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

/* =========================================================
   三、平定進捗 ＆ LocalStorage永続化管理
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
  playUiClickSound();
  senpoClearedIds.clear();
  try {
    localStorage.removeItem('shogi_senpo_cleared');
  } catch (e) {}
  updateSenpoProgressUI();
  renderSenpoTacticsList();
  triggerCutin('戦法絵巻の記録を初期化いたし候', false);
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
   四、戦法道場モーダル・一覧制御
   ========================================================= */
function openSenpoShogiModal() {
  if (typeof initAudio === 'function') initAudio();
  playUiClickSound();
  loadSenpoClearedProgress();

  document.getElementById('senpo-modal').style.display = 'flex';
  document.getElementById('senpo-select-view').style.display = 'flex';
  document.getElementById('senpo-play-view').style.display = 'none';

  updateSenpoProgressUI();
  switchSenpoCategoryTab(currentSenpoCategory);
}

function closeSenpoShogiModal() {
  playUiClickSound();
  if (isSenpoActive) {
    isSenpoActive = false;
  }
  document.getElementById('senpo-modal').style.display = 'none';
}

function switchSenpoCategoryTab(cat) {
  playUiClickSound();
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

    // 武将データ取得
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
   五、戦法修練プレイ進行（道場盤面制御）
   ========================================================= */
function startSenpoTactics(tacticsId) {
  playUiClickSound();
  const tactics = SENPO_TACTICS_DATA.find(t => t.id === tacticsId);
  if (!tactics) return;

  currentSenpoTactics = tactics;
  currentSenpoStepIndex = 0;
  isSenpoActive = true;
  senpoMoveHistory = [];
  senpoSelectedPos = null;
  senpoValidMoves = [];

  // 平手初期配置の構築
  senpoBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
  senpoHands = { PLAYER: {}, AI: {} };

  senpoBoard[0] = [{code:'KY',owner:'AI'},{code:'KE',owner:'AI'},{code:'GI',owner:'AI'},{code:'KI',owner:'AI'},{code:'OU',owner:'AI'},{code:'KI',owner:'AI'},{code:'GI',owner:'AI'},{code:'KE',owner:'AI'},{code:'KY',owner:'AI'}];
  senpoBoard[1][1] = {code:'HI',owner:'AI'}; senpoBoard[1][7] = {code:'KA',owner:'AI'};
  for (let c = 0; c < 9; c++) senpoBoard[2][c] = {code:'FU',owner:'AI'};
  
  for (let c = 0; c < 9; c++) senpoBoard[6][c] = {code:'FU',owner:'PLAYER'};
  senpoBoard[7][1] = {code:'KA',owner:'PLAYER'}; senpoBoard[7][7] = {code:'HI',owner:'PLAYER'};
  senpoBoard[8] = [{code:'KY',owner:'PLAYER'},{code:'KE',owner:'PLAYER'},{code:'GI',owner:'PLAYER'},{code:'KI',owner:'PLAYER'},{code:'OU',owner:'PLAYER'},{code:'KI',owner:'PLAYER'},{code:'GI',owner:'PLAYER'},{code:'KE',owner:'PLAYER'},{code:'KY',owner:'PLAYER'}];

  // 画面切り替え
  document.getElementById('senpo-select-view').style.display = 'none';
  document.getElementById('senpo-play-view').style.display = 'flex';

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

  // ステップ高札の初期更新
  updateSenpoStepUI();
  renderSenpoBoard();
  renderSenpoHands();
  syncSenpoPieceScale();

  triggerCutin(`【${tactics.name}】の伝授を開帳！`, false);
}

function updateSenpoStepUI() {
  if (!currentSenpoTactics) return;

  const totalSteps = currentSenpoTactics.moves.length;
  const curStep = currentSenpoStepIndex + 1;

  const stepBadge = document.getElementById('senpo-step-target-badge');
  if (stepBadge) {
    stepBadge.textContent = `第${curStep}手 / 全${totalSteps}手`;
  }

  const stepData = currentSenpoTactics.moves[currentSenpoStepIndex];
  if (stepData) {
    setSenpoMemo(stepData.guideText, `【大局観】${currentSenpoTactics.aim}`, '指南伝授');
  }
}

function setSenpoMemo(line1, line2, statusTag = '兵法指南') {
  const l1 = document.getElementById('senpo-memo-line1');
  const l2 = document.getElementById('senpo-memo-line2');
  const st = document.getElementById('senpo-memo-status-tag');
  if (l1) l1.textContent = line1;
  if (l2) l2.textContent = line2;
  if (st) st.textContent = statusTag;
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
   六、戦法盤面レンダリング ＆ タップ着手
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

  // 2. 自軍の駒をクリックして選択
  if (piece && piece.owner === 'PLAYER') {
    playUiClickSound();
    senpoSelectedPos = { r, c };
    if (typeof getValidBoardMoves === 'function') {
      senpoValidMoves = getValidBoardMoves(r, c, 'PLAYER', senpoBoard);
    } else {
      senpoValidMoves = [];
    }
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
    playPieceSound();
    triggerCutin('定跡の手と異なります！ 再考されよ', false);
    setSenpoMemo('「待たれよ！ その手も一興なれど、定跡の急所とは異なる。軍師の指南をよく見られよ。」', `【急所の教え】${stepData.guideText}`, '一手再考');
    return;
  }

  // 正解着手の適用
  playPieceSound();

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
    setSenpoMemo(stepData.enemyComment, '敵軍が定跡通りに応手を指して参る…', '敵陣応手');
    setTimeout(() => {
      playPieceSound();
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

  triggerCutin(`【${currentSenpoTactics.name}】完全伝授！`, true);
  setSenpoMemo(`【皆伝達成】見事なり！ ${currentSenpoTactics.name}の定跡を完璧に体得いたし候！`, 'この兵法を実際の合戦でも存分に振るわれよ！', '免許皆伝');

  const nextBtn = document.getElementById('btn-senpo-next-tactics');
  if (nextBtn) nextBtn.style.display = 'inline-flex';
}

function undoSenpoMove() {
  if (senpoMoveHistory.length === 0) return;
  playUiClickSound();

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
  playUiClickSound();
  isSenpoActive = false;
  document.getElementById('senpo-select-view').style.display = 'flex';
  document.getElementById('senpo-play-view').style.display = 'none';
  renderSenpoTacticsList();
  updateSenpoProgressUI();
}

function goToNextSenpoTactics() {
  playUiClickSound();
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
  playUiClickSound();
  isSenpoGuideActive = !isSenpoGuideActive;
  const btn = document.getElementById('btn-senpo-guide-toggle');
  if (btn) {
    btn.textContent = isSenpoGuideActive ? '💡 指南光彩: 入' : '💡 指南光彩: 切';
  }
  renderSenpoBoard();
}

function toggleSenpoSpeech() {
  playUiClickSound();
  const l1 = document.getElementById('senpo-memo-line1')?.textContent || '';
  const l2 = document.getElementById('senpo-memo-line2')?.textContent || '';
  const speechText = `${l1} ${l2}`;

  if (window.VOICEVOX_ENGINE && typeof window.VOICEVOX_ENGINE.speakTextPipeline === 'function') {
    window.VOICEVOX_ENGINE.speakTextPipeline(speechText, 'guide');
  } else if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(speechText);
    u.lang = 'ja-JP';
    u.rate = 1.0;
    window.speechSynthesis.speak(u);
  }
}