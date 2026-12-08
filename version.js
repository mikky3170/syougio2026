// [稼働Ver 作業版 Rev.8] Ver 1.1.3への正式昇格・御前試合AI同期・絵巻動的バッジ・盤面黄金比率調律の記録
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   バージョン管理・合戦更新絵巻統合モジュール (version.js)
   【単一情報源 (SSOT) 厳格運用モジュール】
   ========================================================= */

const APP_VERSION_CONFIG = {
  version: '1.1.3',
  buildName: '御前試合AI着手完全同期・合戦絵巻動的バッジ連動・タブレット盤面黄金比率調律 統合版',
  releaseDate: '2026-12-09',
  appTitle: '将棋王 2026 〜 天下統一・戦国決戦 〜',
  copyright: '© 2026 将棋王 決戦本部',
  changelog: [
    {
      version: '1.1.3',
      date: '2026-12-09',
      title: '御前試合AI着手完全同期・合戦絵巻動的バッジ連動・タブレット盤面適正化・ファビコン配備',
      summary: '御前試合における先手AI思考フリーズの根本解消、合戦絵巻タイトルバッジの完全動的連動化、勝敗と軍師総括の完全整合、タブレット中画面での盤面・駒台の重なり完全根絶、黄金駒SVGファビコン配備による404エラー完全消滅。',
      details: [
        '【御前試合AI着手フリーズ根本解消】御前試合（観戦モード）において、先手武将（明智光秀等）の手番判定ガードをステートマシンとして根本治療。思考完了ハンドラで先手・後手問わず確実に盤面へ着手を反映させ、思考タイマーが26秒等でスタックする不具合を根絶。さらに最大時間超過時に即時強制着手させるハードタイムアウト安全弁（8.5秒/2.5秒）を配備',
        '【合戦絵巻タイトル小判札バッジの完全動的連動】当局合戦絵巻モーダルの金タイトル内にある小判札バッジ（kifu-modal-status-badge）の動的更新ロジックを完全接続。対局中の戦況や終局時の勝敗・千日手に応じて【互角】【優勢】【勝勢】【大勝】【無念】等へリアルタイムかつ格調高く変色・連動化',
        '【勝敗結果と軍師総括テキストの100%完全整合】終局時に確定した正規の勝者フラグ（settledWinnerOwner）を一元保持し、勝利時は必ず「我が軍の快勝！」、敗戦時は「無念の本陣陥落…」と正しく一致するよう判定アルゴリズムを適正化。自軍勝利時に敗北セリフが誤表示される矛盾を解消',
        '【タブレット・PC盤面サイズの黄金比率自動収縮】中画面（iPad・タブレット等）において、盤面サイズ計算式を固定引き算から上下固定領域（約510px）を確実に除外した黄金比率へ刷新。中央対局場コンテナの自動収縮とアスペクト比保護（1:1）により、持ち駒台や武将パネルとの物理的重なりを完全根絶',
        '【軍令高札バッジの意匠規格化】御前試合時の表示を共通小判札バッジ規格（上段「公儀」／下段「観戦」）へ統一し、HTML・CSSセレクタのクラス名不一致を修復。文字の巨大化や下部見切れを完全解消',
        '【黄金将棋駒SVGインラインファビコン配備】index.html内にBase64/Data URI形式の安土桃山風将棋駒SVGアイコンを埋め込み、ブラウザによるfavicon.ico自動リクエストに伴う404 Not Foundエラーログを完全消滅',
        '【音声待機Promiseタイムアウト安全弁】万が一ブラウザの音声合成イベントがブロック・遅延しても、最大1.8秒で強制解決するPromise.race安全トラップを配備し、音声スタックによるゲーム進行の遅延を100%防止'
      ]
    },
    {
      version: '1.1.2',
      date: '2026-12-07',
      title: '盤面余白調律・駒文字適正化・合法手表示バグ根絶・対局音連動',
      summary: '将棋盤と駒台の余白適正化、駒文字の縮小と下部ゆとり確保、移動可能マス残存バグの完全解消、BGMと対局音声（駒音＋棋譜）の責務分離と連動化。',
      details: [
        '【将棋盤・駒台の隙間適正化】スマートフォン等の縦画面において、将棋盤と上下陣の持ち駒台の間に優雅な隙間（マージン）を設け、盤面サイズ計算式との連動により画面枠内への完璧な縦収まりを達成',
        '【駒文字の縮小・下部余白確保】将棋駒特有の五角形重心（上が狭く下が広い）に合わせて文字サイズを適正化し、下部パディングとオフセットを補正。底辺の文字詰まりを解消し伝統工芸駒の品格を付与',
        '【移動可能マス残存バグの根絶】着手確定時、対局終了時、待った、投了、成り選択等の全状態遷移において盤面選択状態（selectedPos）と移動可能マス（currentValidMoves）を100%確実に初期化する安全トラップを配備。持ち駒選択時に空きマス全域が緑に染まったまま残る不具合を解消',
        '【移動可能マスの意匠刷新】どの名盤テーマ（本榧・黒漆・神代杉）でも盤面木目と混同しない、金箔光彩と上品な中央マーカーによる高視認性ハイライトへ刷新',
        '【対局音響の責務分離と完全連動】「奏楽」ボタンを背景音楽（BGM）専用とし、「棋譜声」ボタンを「駒音（パシッ）＋公式棋譜読み上げ＋王手・勝利効果音」の対局音声として完全連動化。BGMを消しても盤上の駒音と読み上げが臨場感豊かに響く構造へ再編成'
      ]
    },
    {
      version: '1.1.1',
      date: '2026-12-07',
      title: '先手後手個別話者選定・盤面被り解消・音声着手同期（案C）統合',
      summary: '指南書内への「先手・後手・指南役」3系統VOICEVOX十傑話者設定の集約、盤面と駒台の被りおよびセリフ見切れの根本解消、読み上げ完了とAI着手の完全同期制御を実装。',
      details: [
        '【先手・後手・指南役 個別話者選定】VOICEVOX厳選十傑キャラクターの中から「指南役」「先手読み上げ」「後手読み上げ」を個別に任命できる専用設定UIを指南書モーダル内に新設。分かりにくかった「標準男声/女声」の表記を撤廃し、十傑キャラクターへ完全一本化（未接続時はキャラ属性に応じた安全フォールバックを自動適用）',
        '【盤面被り・セリフ見切れの根本解消】画面解像度やアスペクト比によって発生していた将棋盤と駒台の重なりを解消。武将パネルの高さ制限を見直し、武将の台詞が絶対に途切れないレスポンシブ配置を再構築',
        '【音声着手同期パイプライン（案C）】棋譜読み上げ発声関数にPromise完了ハンドラを組み込み、プレイヤー着手後のAI思考完了後も先手読み上げが終了するまでAIの着手を待機させる同期制御を確立。音声の重複や途切れを根絶し、テレビ棋戦のような格調高い合戦リズムを実現',
        '【単一情報源（SSOT）遵守】全UI・ヘッダー扁額・メタタグへのVer 1.1.1動的展開および更新履歴の差分追記を完了'
      ]
    },
    {
      version: '1.1.0',
      date: '2026-12-07',
      title: 'VOICEVOX十傑音曲・公式棋譜朗読・Gemini兵法調律基盤 統合',
      summary: '厳選十傑話者による高品位VOICEVOX音声合成を全面配備。公式棋譜発声、先行合成パイプライン朗読、Gemini戦国用語調律、PC/スマホ自動ハイブリッド判定を実装。',
      details: [
        '【VOICEVOX十傑話者選定】指南書朗読および公式棋譜発声において、戦国武将・語り部に相応しい厳選10名（青山龍星、玄野武宏、剣崎雌雄、白上虎太郎、四国めたん、春日部つむぎ、雨晴はう、波音リツ、冥鳴ひまり、ずんだもん）のキャラクターボイス切替機能を実装',
        '【公式棋譜読み上げ（独立案C採用）】指し手確定時に「▲７六歩」「△３四歩」等の公式将棋規則に則った正確な棋譜読み上げを発声。ヘッダーの独立ボタンによりBGMと棋譜読み上げの同時再生・個別ON/OFFを完全サポート',
        '【先行合成パイプライン朗読】指南書や軍師進言の長文を自然な文節で自動分割し、再生中に次文を非同期プリフェッチすることで息継ぎの詰まりのない流麗な音声再生を実現',
        '【Gemini API連携・戦国兵法調律】gemini-3.5-flash-lite（バックアップ: gemini-flash-lite-latest）と連携し、難読戦国漢字や将棋用語（玉飛接近すべからず、乾坤一擲等）の読み仮名・息継ぎ読点を高度に調律。内蔵辞書テーブルとの多重防壁を構築',
        '【環境自動判別ハイブリッド】PCローカル起動時はVOICEVOX連携がフル稼働し、外部公開環境やスマートフォンアクセス時は棋譜読み上げボタンの安全保護およびWeb Speech APIへの自動フォールバックを実行'
      ]
    },
    {
      version: '1.0.2',
      date: '2026-12-07',
      title: '環境非依存AI基盤統合・自律稼働アーキテクチャ確立',
      summary: 'ローカルファイル直開き（file:///）およびWebサーバー（HTTP/HTTPS）双方で完全動作するAIアダプター共通標準を確立。非同期タスク分離によるUI保護を実装。',
      details: [
        '【AIアダプター共通規格化】shogi_worker.jsをexternal_ai.jsと同一規格の「Worker優先 / ダイレクト非同期実行自動切替」ハイブリッド構造へ昇華',
        '【IIFEスコープ隔離】思考エンジン内部変数を即時関数で完全カプセル化し、メインスレッドの盤面データとの衝突・メモリ汚染を根絶',
        '【協調的非同期UI保護】メインスレッド直接実行時においてもsetTimeoutタスク分離を介して実行し、思案タイマー更新や高札描画フレームを確実に確保して画面フリーズを防止',
        '【環境フリー稼働】Web Worker生成が制限されるブラウザセキュリティ環境下でも、全対戦レベル（Lv.1〜10）および軍師進言が100%自動継続稼働する堅牢性を達成'
      ]
    },
    {
      version: '1.0.1',
      date: '2026-12-06',
      title: '陣容再編・音響音声モジュール分離とVOICEVOX受入基盤整備',
      summary: '将来のVOICEVOX高品位音声読み上げ連携を見据え、思考エンジンWorkerおよび音響音声工房を独立モジュールへ再編。保守性と拡張性を大幅に向上。',
      details: [
        '【モジュール再編】main.jsより音響・音声合成・演出基盤を「audio_manager.js」へ、通常対局AIエンジンを「shogi_worker.js」へ独立外出し',
        '【VOICEVOX受入基盤】棋譜読み上げおよび指南書朗読のVOICEVOXエンジン（HTTP API / キャラクターボイス連携）を受け入れる専用スロットをaudio_manager.js内に新設',
        '【実行環境耐性強化】Webサーバー環境（HTTP/HTTPS）およびローカルファイル（file:///）直開き双方に対応するWorker安全起動・フォールバック機構を整備',
        '【デグレード防止】既存の盤面制御・御前試合・対戦データ・UIデザイン・バージョン表示ロジックを100%完全維持'
      ]
    },
    {
      version: '1.0.0',
      date: '2026-12-06',
      title: '天下初陣・公式公開',
      summary: '「将棋王 2026 〜 天下統一・戦国決戦 〜」本陣初公開。戦国英傑たちとの白兵戦が開幕！',
      details: [
        '【天下統一モード】尾張・木下藤吉郎より江戸・徳川家康に至る戦国十将との国盗り合戦を実装',
        '【主役五傑＆専属軍師】真田幸村（真田昌幸）、前田慶次（奥村助右衛門）、伊達政宗（片倉小十郎）、直江兼続（上杉景勝）、本多忠勝（本多正信）の参陣',
        '【御前試合・武芸観戦】オープンソース思考エンジンWeb移植客分四英傑（蒲生氏郷、柳生石舟斎、黒田如水、初代名人・大橋宗桂）の観戦対戦モードを搭載',
        '【思考エンジン】通常対局（8.5秒熟慮）および早指し戦（2.5秒即断）の深さ制御・反復深化・静止探索エンジンの統合',
        '【三大名盤換装】本榧（金漆柾目）、黒漆塗（蒔絵金梨地）、神代杉（陣中深木）の着せ替えシステム実装',
        '【演出・音響】振り駒の儀、リアルタイム陣地争奪グラフ、公式KIF保存、Web Audio API/Web Speech APIによる臨場演出を配備'
      ]
    }
  ]
};

/**
 * 画面全体へバージョン情報および天下更新絵巻を動的に展開する関数
 */
function renderAppVersionUI() {
  if (typeof document === 'undefined') return;

  // 1. HTMLメタタグの動的同期
  let metaVer = document.querySelector('meta[name="version"]');
  if (!metaVer) {
    metaVer = document.createElement('meta');
    metaVer.setAttribute('name', 'version');
    document.head.appendChild(metaVer);
  }
  metaVer.setAttribute('content', APP_VERSION_CONFIG.version);

  // 2. 最上部ヘッダー扁額のバージョン小判札スロットへの注入
  const headerVerSlot = document.getElementById('header-version-slot');
  if (headerVerSlot) {
    headerVerSlot.innerHTML = `<span class="header-version-pill" title="公開日: ${APP_VERSION_CONFIG.releaseDate}">Ver ${APP_VERSION_CONFIG.version}</span>`;
  }

  // 3. 指南書モーダル内の「天下合戦更新絵巻」カードへの注入
  const changelogSlot = document.getElementById('guide-changelog-slot');
  if (changelogSlot) {
    let changelogHtml = `
      <div class="guide-card-box changelog-highlight-box" id="guide-card-changelog">
        <div class="guide-card-header-row">
          <h4>📜 天下合戦更新絵巻（新着改修録）</h4>
          <span class="changelog-current-badge">現行：Ver ${APP_VERSION_CONFIG.version}</span>
        </div>
        <div class="changelog-entries-container">
    `;

    APP_VERSION_CONFIG.changelog.forEach((entry, idx) => {
      const isLatest = (idx === 0);
      changelogHtml += `
        <div class="changelog-entry-block ${isLatest ? 'entry-latest' : ''}">
          <div class="changelog-entry-header">
            <span class="changelog-tag-ver">Ver ${entry.version}</span>
            <span class="changelog-tag-title">${entry.title}</span>
            <span class="changelog-tag-date">📅 ${entry.date}</span>
          </div>
          <div class="changelog-entry-summary">${entry.summary}</div>
          <ul class="changelog-detail-list">
            ${entry.details.map(item => `<li>${item}</li>`).join('')}
          </ul>
        </div>
      `;
    });

    changelogHtml += `
        </div>
      </div>
    `;
    changelogSlot.innerHTML = changelogHtml;
  }
}

// グローバルスコープへの公開（ブラウザ・Worker双方に対応）
if (typeof window !== 'undefined') {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
  window.renderAppVersionUI = renderAppVersionUI;
}
if (typeof self !== 'undefined' && typeof window === 'undefined') {
  self.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}