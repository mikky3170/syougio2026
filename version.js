// [稼働Ver 作業版 Rev.5] Ver 1.1.1への更新・先手後手個別話者選定および盤面レイアウト適正化・案C同期ウェイト統合履歴の追記
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   バージョン管理・合戦更新絵巻統合モジュール (version.js)
   【単一情報源 (SSOT) 厳格運用モジュール】
   ========================================================= */

const APP_VERSION_CONFIG = {
  version: '1.1.1',
  buildName: '先手後手個別話者配備・盤面レイアウト適正化・音声着手同期基盤 統合版',
  releaseDate: '2026-12-07',
  appTitle: '将棋王 2026 〜 天下統一・戦国決戦 〜',
  copyright: '© 2026 将棋王 決戦本部',
  changelog: [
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