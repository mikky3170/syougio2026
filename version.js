// [稼働Ver 作業版 Rev.1] GitHub初登録 Ver 1.0.0 一元管理・更新絵巻生成エンジンの新設
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   バージョン管理・合戦更新絵巻統合モジュール (version.js)
   【単一情報源 (SSOT) 厳格運用モジュール】
   ========================================================= */

const APP_VERSION_CONFIG = {
  version: '1.0.0',
  buildName: '天下初陣版',
  releaseDate: '2026-12-06',
  appTitle: '将棋王 2026 〜 天下統一・戦国決戦 〜',
  copyright: '© 2026 将棋王 決戦本部',
  changelog: [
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