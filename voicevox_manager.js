// [稼働Ver 作業版 Rev.13] Tailscale HTTPS環境における同一オリジン/voicevoxプロキシ自動解決＆Mixed Content根絶版
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   VOICEVOX音声統括 ＆ Gemini兵法調律モジュール (voicevox_manager.js)
   【厳選十傑話者 ＆ 先手後手個別朗読 ＆ 先行合成パイプライン ＆ Dual Hubスマホ音声認識 ＆ 軍師軍議API】
   ========================================================= */

(function(global) {
  'use strict';

  // =========================================================
  // 1. 定数・辞書データ定義
  // =========================================================

  const WARLORD_VOICES = [
    { id: 13, name: "青山龍星", role: "老軍師・歴戦の重臣", gender: "male", greeting: "我が策に応じよ。これより盤上の采配を執る！", sampleMove: "▲７六歩" },
    { id: 11, name: "玄野武宏", role: "豪胆なる若武者", gender: "male", greeting: "天下無双の槍働き、とくとご覧あれ！ 突撃ィ！", sampleMove: "▲２六歩" },
    { id: 29, name: "剣崎雌雄", role: "冷静沈着なる智将", gender: "male", greeting: "戦況はすでに我が掌中にあり。一手たりとも油断めさるな。", sampleMove: "▲６八銀" },
    { id: 32, name: "白上虎太郎", role: "気鋭の若殿", gender: "male", greeting: "我が初陣、義のために必ずや勝利を掴んでみせます！", sampleMove: "▲５八金右" },
    { id: 2,  name: "四国めたん", role: "気品ある姫武将", gender: "female", greeting: "皆の者、背筋を伸ばしなさい。優雅なる勝利を捧げますわ。", sampleMove: "▲２二角成" },
    { id: 8,  name: "春日部つむぎ", role: "語り部・兵法指南", gender: "female", greeting: "はーい！ 本日の指南絵巻を開くよ。しっかり聞いてね！", sampleMove: "△３四歩" },
    { id: 10, name: "雨晴はう", role: "楚々たる姫君・記録係", gender: "female", greeting: "合戦の記録、つつがなく認めてまいりますね。", sampleMove: "△同　銀" },
    { id: 9,  name: "波音リツ", role: "凛々しき女傑", gender: "female", greeting: "二手先を読めぬ者に、この陣を突破することなどできぬ！", sampleMove: "▲８二角成" },
    { id: 14, name: "冥鳴ひまり", role: "妖艶なる謀臣", gender: "female", greeting: "ふふっ、この罠に気づくかしら？ じっくり苦しみなさい。", sampleMove: "△５八金打" },
    { id: 3,  name: "ずんだもん", role: "本丸マスコット", gender: "female", greeting: "ぼくが将棋の勝ち方を教えてあげるのだ！ まかせるのだ！", sampleMove: "▲７八飛" }
  ];

  const SHOGI_WORD_DICTIONARY = [
    { p: /玉飛接近すべからず/g, r: "ぎょくひせっきんすべからず" },
    { p: /乾坤一擲/g, r: "けんこんいってき" },
    { p: /天下布武/g, r: "てんかふぶ" },
    { p: /鶴翼の陣/g, r: "かくよくのじん" },
    { p: /岐阜城/g, r: "ぎふじょう" },
    { p: /采配を執る/g, r: "さいはいをとる" },
    { p: /本陣/g, r: "ほんじん" },
    { p: /舟囲い/g, r: "ふながこい" },
    { p: /美濃囲い/g, r: "みのがこい" },
    { p: /美濃/g, r: "みの" },
    { p: /矢倉/g, r: "やぐら" },
    { p: /穴熊/g, r: "あなぐま" },
    { p: /歩兵/g, r: "ふひょう" },
    { p: /香車/g, r: "きょうしゃ" },
    { p: /桂馬/g, r: "けいま" },
    { p: /銀将/g, r: "ぎんしょう" },
    { p: /金将/g, r: "きんしょう" },
    { p: /飛車/g, r: "ひしゃ" },
    { p: /角行/g, r: "かくぎょう" },
    { p: /玉将/g, r: "ぎょくしょう" },
    { p: /王将/g, r: "おうしょう" },
    { p: /王手/g, r: "おうて" },
    { p: /詰み/g, r: "つみ" },
    { p: /千日手/g, r: "せんにちて" },
    { p: /打ち歩詰め/g, r: "うちふづめ" },
    { p: /二歩/g, r: "にふ" },
    { p: /合駒/g, r: "あいごま" },
    { p: /と金/g, r: "ときん" },
    { p: /成銀/g, r: "なりぎん" },
    { p: /成桂/g, r: "なりけい" },
    { p: /成香/g, r: "なりきょう" },
    { p: /龍王|竜王/g, r: "りゅうおう" },
    { p: /龍馬|竜馬/g, r: "りゅうま" },
    { p: /玉の守り/g, r: "ぎょくのまもり" },
    { p: /玉を/g, r: "ぎょくを" },
    { p: /玉は/g, r: "ぎょくは" },
    { p: /玉が/g, r: "ぎょくが" },
    { p: /玉に/g, r: "ぎょくに" }
  ];

  // =========================================================
  // 2. 状態管理（3系統話者保持 ＆ 音声認識 ＆ 軍議状態）
  // =========================================================

  let isConnected = false;
  let voicevoxVersion = '';

  // Gemini疎通状態管理（'none' | 'checking' | 'online' | 'error'）
  let geminiConnectionState = 'none';
  let geminiStatusMessage = '未設定（内蔵戦国辞書モード）';

  // Tailscale HTTPS環境およびローカルアクセス元ホスト自動検出による初期URL構築
  function detectDefaultBaseUrl() {
    try {
      const savedCustom = localStorage.getItem('shogi_voicevox_custom_url');
      if (savedCustom && savedCustom.trim()) {
        let u = savedCustom.trim();
        if (u.endsWith('/')) u = u.slice(0, -1);
        return u;
      }
      if (typeof window !== 'undefined' && window.location) {
        // HTTPS環境（Tailscale Serve等）の場合、ブラウザのMixed Content遮断を避けるため同一オリジンの /voicevox を自動採用
        if (window.location.protocol === 'https:') {
          return `${window.location.origin}/voicevox`;
        }
        const host = window.location.hostname;
        if (host !== 'localhost' && host !== '127.0.0.1' && host !== '') {
          return `http://${host}:50021`;
        }
      }
    } catch (e) {}
    return 'http://127.0.0.1:50021';
  }

  let apiBaseUrl = detectDefaultBaseUrl();

  // 3系統の厳選話者ID（初期設定）
  let speakerRoles = {
    guide: 8,   // 兵法指南の語り部: 春日部つむぎ
    sente: 11,  // 先手読み上げ: 玄野武宏 (豪胆な若武者)
    gote: 2     // 後手読み上げ: 四国めたん (気品ある姫武将)
  };
  let currentActiveTabRole = 'guide'; // UI上で現在編集中の役割タブ

  let isKifuVoiceEnabled = true; // 棋譜声・対局音声（駒音＋棋譜）連動フラグ

  let currentAudio = null;
  let isPipelineReading = false;
  let pipelineAbortController = null;

  // Dual Hub 音声認識状態管理（二重フラグ ＆ Promise同期待機アーキテクチャ）
  let speechRecognizer = null;
  let isRecordingVoice = false;
  let isStoppingVoice = false;
  let voiceStopResolver = null;
  let voiceRecordedTranscript = '';
  let voiceInterimTranscript = '';

  // 外部通知用コールバック保持
  let activeSpeechResultCallback = null;
  let activeSpeechErrorCallback = null;
  let activeSpeechEndCallback = null;

  // 話速・音高・抑揚の標準パラメータ
  const voiceParams = {
    speed: 1.05,
    pitch: 0.00,
    intonation: 1.10
  };

  // LocalStorageからの話者設定読み込み
  function loadSavedSpeakerRoles() {
    try {
      const saved = localStorage.getItem('shogi_voicevox_roles');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.guide) speakerRoles.guide = parsed.guide;
        if (parsed.sente) speakerRoles.sente = parsed.sente;
        if (parsed.gote) speakerRoles.gote = parsed.gote;
      }
    } catch (e) {}
  }
  loadSavedSpeakerRoles();

  function saveSpeakerRoles() {
    try {
      localStorage.setItem('shogi_voicevox_roles', JSON.stringify(speakerRoles));
    } catch (e) {}
  }

  // =========================================================
  // 3. 通信・接続確認（Tailscale HTTPSプロキシ動的自動判定対応）
  // =========================================================

  function getApiBaseUrl() {
    return apiBaseUrl;
  }

  function setApiBaseUrl(url) {
    if (!url) return;
    if (url.endsWith('/')) url = url.slice(0, -1);
    apiBaseUrl = url;
    try {
      localStorage.setItem('shogi_voicevox_custom_url', url);
    } catch (e) {}
  }

  async function checkVoicevoxConnection() {
    const candidateEndpoints = [];

    // 0. HTTPS環境の場合（Tailscale Serve / リバースプロキシ）、同一オリジンの /voicevox を最優先候補
    if (typeof window !== 'undefined' && window.location && window.location.protocol === 'https:') {
      candidateEndpoints.push(`${window.location.origin}/voicevox`);
    }

    // 1. 手動指定URL（LocalStorage保存値）
    try {
      const customUrl = localStorage.getItem('shogi_voicevox_custom_url');
      if (customUrl && customUrl.trim()) {
        let cu = customUrl.trim();
        if (cu.endsWith('/')) cu = cu.slice(0, -1);
        if (!candidateEndpoints.includes(cu)) candidateEndpoints.push(cu);
      }
    } catch (e) {}

    // 2. ブラウザアクセス元ホスト（Tailscale IP / プライベートLAN IP）※非HTTPS時のみ
    if (typeof window !== 'undefined' && window.location && window.location.protocol !== 'https:' && window.location.hostname) {
      const host = window.location.hostname;
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        const remoteHostUrl = `http://${host}:50021`;
        if (!candidateEndpoints.includes(remoteHostUrl)) candidateEndpoints.push(remoteHostUrl);
      }
    }

    // 3. 現在設定中のURL
    if (apiBaseUrl && !candidateEndpoints.includes(apiBaseUrl)) {
      candidateEndpoints.push(apiBaseUrl);
    }

    // 4. ローカルフォールバック（※非HTTPS時のみ）
    if (typeof window === 'undefined' || window.location.protocol !== 'https:') {
      if (!candidateEndpoints.includes('http://127.0.0.1:50021')) candidateEndpoints.push('http://127.0.0.1:50021');
      if (!candidateEndpoints.includes('http://localhost:50021')) candidateEndpoints.push('http://localhost:50021');
    }

    for (const url of candidateEndpoints) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);
        const res = await fetch(`${url}/version`, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (res.ok) {
          voicevoxVersion = await res.json();
          apiBaseUrl = url;
          isConnected = true;
          updateVoicevoxUIState(true);
          return true;
        }
      } catch (e) {}
    }
    isConnected = false;
    voicevoxVersion = '';
    updateVoicevoxUIState(false);
    return false;
  }

  function updateVoicevoxUIState(online) {
    const statusLamp = document.getElementById('voicevox-status-lamp');
    const statusText = document.getElementById('voicevox-status-text');
    const kifuBtn = document.getElementById('kifu-voice-toggle');

    if (statusLamp) {
      statusLamp.className = online ? 'status-lamp online' : 'status-lamp offline';
    }
    if (statusText) {
      if (online) {
        let connType = '交信良好（VOICEVOX';
        try {
          if (typeof window !== 'undefined' && window.location && window.location.protocol === 'https:') {
            connType = '遠隔交信良好（Tailscale HTTPSプロキシ';
          } else {
            const u = new URL(apiBaseUrl);
            if (u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') {
              connType = '遠隔交信良好（Tailscale/LAN接続';
            }
          }
        } catch (e) {}

        statusText.innerText = `${connType} Ver ${voicevoxVersion} 稼働中）`;
      } else {
        statusText.innerText = `VOICEVOX未接続（PCローカル外：標準音声・駒音連動モード）`;
      }
    }
    if (kifuBtn) {
      kifuBtn.disabled = false;
      if (online) {
        kifuBtn.title = "対局音声（駒音＋VOICEVOX公式棋譜）の入切";
        kifuBtn.innerHTML = isKifuVoiceEnabled ? '📣 棋譜声入' : '📣 棋譜声切';
      } else {
        kifuBtn.title = "対局音声（駒音＋標準棋譜朗読）の入切";
        kifuBtn.innerHTML = isKifuVoiceEnabled ? '📣 棋譜声入' : '📣 棋譜声切';
      }
    }
  }

  // =========================================================
  // 4. 将棋・戦国用語調律 ＆ 公式棋譜正規構文パース
  // =========================================================

  function convertKifuToVoicevoxText(rawKifu) {
    if (!rawKifu) return { text: "", isSente: true };

    let s = rawKifu.trim();
    let isSente = true;
    let prefix = "";

    if (s.startsWith("▲") || s.startsWith("☗")) {
      isSente = true;
      prefix = "センテ、";
      s = s.slice(1).trim();
    } else if (s.startsWith("△") || s.startsWith("☖")) {
      isSente = false;
      prefix = "ゴテ、";
      s = s.slice(1).trim();
    }

    const sujiKanaMap = {
      "１": "イチ", "２": "ニイ", "３": "サン", "４": "ヨン", "５": "ゴー",
      "６": "ロク", "７": "ナナ", "８": "ハチ", "９": "キュウ",
      "1": "イチ", "2": "ニイ", "3": "サン", "4": "ヨン", "5": "ゴー",
      "6": "ロク", "7": "ナナ", "8": "ハチ", "9": "キュウ"
    };

    const danKanaMap = {
      "一": "イチ", "二": "ニイ", "三": "サン", "四": "ヨン", "五": "ゴー",
      "六": "ロク", "七": "ナナ", "八": "ハチ", "九": "キュウ",
      "1": "イチ", "2": "ニイ", "3": "サン", "4": "ヨン", "5": "ゴー",
      "6": "ロク", "7": "ナナ", "8": "ハチ", "9": "キュウ",
      "１": "イチ", "２": "ニイ", "３": "サン", "４": "ヨン", "５": "ゴー",
      "６": "ロク", "７": "ナナ", "８": "ハチ", "９": "キュウ"
    };

    const pieceTokenList = [
      { key: "成香", kana: "ナリキョウ" },
      { key: "成桂", kana: "ナリケイ" },
      { key: "成銀", kana: "ナリギン" },
      { key: "竜王", kana: "リュウ" },
      { key: "龍王", kana: "リュウ" },
      { key: "竜馬", kana: "ウマ" },
      { key: "龍馬", kana: "ウマ" },
      { key: "と金", kana: "トキン" },
      { key: "と",   kana: "ト" },
      { key: "竜",   kana: "リュウ" },
      { key: "龍",   kana: "リュウ" },
      { key: "馬",   kana: "ウマ" },
      { key: "飛車", kana: "ひしゃ" },
      { key: "飛",   kana: "ひしゃ" },
      { key: "角行", kana: "カク" },
      { key: "角",   kana: "カク" },
      { key: "金将", kana: "キン" },
      { key: "金",   kana: "キン" },
      { key: "銀将", kana: "ギン" },
      { key: "銀",   kana: "ギン" },
      { key: "桂馬", kana: "ケイ" },
      { key: "桂",   kana: "ケイ" },
      { key: "香車", kana: "キョウ" },
      { key: "香",   kana: "キョウ" },
      { key: "歩兵", kana: "フ" },
      { key: "歩",   kana: "フ" },
      { key: "玉将", kana: "ギョク" },
      { key: "王将", kana: "オウ" },
      { key: "玉",   kana: "ギョク" },
      { key: "王",   kana: "オウ" }
    ];

    let placeKana = "";
    let restStr = s;

    const douMatch = restStr.match(/^同\s*[\u3000]?/);
    if (douMatch) {
      placeKana = "オナジク";
      restStr = restStr.slice(douMatch[0].length);
    } else {
      const coordMatch = restStr.match(/^([１-９1-9])([一二三四五六七八九1-9１-９])/);
      if (coordMatch) {
        const sujiChar = coordMatch[1];
        const danChar = coordMatch[2];
        const sujiK = sujiKanaMap[sujiChar] || "ナナ";
        const danK = danKanaMap[danChar] || "ロク";
        placeKana = `${sujiK}${danK}`;
        restStr = restStr.slice(coordMatch[0].length);
      }
    }

    let pieceKana = "";
    for (const item of pieceTokenList) {
      if (restStr.startsWith(item.key)) {
        pieceKana = item.kana;
        restStr = restStr.slice(item.key.length);
        break;
      }
    }
    if (!pieceKana) {
      for (const item of pieceTokenList) {
        const idx = restStr.indexOf(item.key);
        if (idx !== -1) {
          pieceKana = item.kana;
          restStr = restStr.slice(0, idx) + restStr.slice(idx + item.key.length);
          break;
        }
      }
    }

    let posKana = "";
    if (restStr.includes("引")) { posKana += "ヒク"; }
    else if (restStr.includes("寄")) { posKana += "ヨル"; }
    else if (restStr.includes("上")) { posKana += "アガル"; }
    else if (restStr.includes("直")) { posKana += "スグ"; }
    else if (restStr.includes("右")) { posKana += "ミギ"; }
    else if (restStr.includes("左")) { posKana += "ヒダリ"; }

    let uchiKana = "";
    if (restStr.includes("打")) { uchiKana = "ウチ"; }

    let promoteKana = "";
    if (restStr.includes("不成")) {
      promoteKana = "ナラズ";
    } else if (restStr.includes("成")) {
      promoteKana = "ナリ";
    }

    const moveCore = `${placeKana}${pieceKana}${posKana}${uchiKana}${promoteKana}`;

    return {
      text: `${prefix}${moveCore}`,
      isSente: isSente
    };
  }

  function convertTextWithLocalDictionary(text) {
    if (!text) return "";
    let res = text;
    SHOGI_WORD_DICTIONARY.forEach(item => {
      res = res.replace(item.p, item.r);
    });
    return res;
  }

  // =========================================================
  // 5. Gemini API連携・戦国兵法調律 ＆ 疎通検証 ＆ 軍師軍議API
  // =========================================================

  function getStoredGeminiApiKey() {
    try {
      return localStorage.getItem('shogi_gemini_api_key') || '';
    } catch (e) {
      return '';
    }
  }

  function setStoredGeminiApiKey(key) {
    try {
      localStorage.setItem('shogi_gemini_api_key', key.trim());
    } catch (e) {}
  }

  function updateGeminiStatusUI(state, message) {
    geminiConnectionState = state;
    geminiStatusMessage = message || '';

    const lamp = document.getElementById('gemini-status-lamp');
    const txt = document.getElementById('gemini-status-text');

    if (lamp) {
      lamp.className = `status-lamp ${state}`;
    }
    if (txt) {
      txt.textContent = geminiStatusMessage;
    }
  }

  /**
   * Gemini API 疎通テスト（極小トークン検証・規定モデル固定）
   * 第1優先: gemini-3.5-flash-lite, 第2優先: gemini-flash-lite-latest
   */
  async function testGeminiConnection(keyToTest = null) {
    const key = (typeof keyToTest === 'string') ? keyToTest.trim() : getStoredGeminiApiKey();

    if (!key) {
      updateGeminiStatusUI('none', '未設定（内蔵戦国辞書モード）');
      return { success: false, state: 'none', message: 'APIキーが未入力にござる' };
    }

    updateGeminiStatusUI('checking', '交信検証中（Gemini 3.5 Flash Lite）…');

    const models = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
    let lastErrorMsg = '通信遮断';

    for (const model of models) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: "ping" }] }],
            generationConfig: { maxOutputTokens: 2 }
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const successMsg = `交信良好（Gemini 3.5 Flash Lite 稼働中）`;
          updateGeminiStatusUI('online', successMsg);
          return { success: true, state: 'online', message: successMsg };
        } else if (res.status === 400 || res.status === 403) {
          lastErrorMsg = `認証失敗（APIキー無効 HTTP ${res.status}）`;
          break;
        } else {
          lastErrorMsg = `交信不成立（HTTP ${res.status}）`;
        }
      } catch (err) {
        lastErrorMsg = (err.name === 'AbortError') ? '交信時間超過（タイムアウト）' : '通信網遮断（ネットワーク障害）';
      }
    }

    updateGeminiStatusUI('error', `接続失敗（${lastErrorMsg}）`);
    return { success: false, state: 'error', message: lastErrorMsg };
  }

  async function tuneReadingTextWithGemini(srcText) {
    if (!srcText || !srcText.trim()) return '';

    const apiKey = getStoredGeminiApiKey();
    if (!apiKey) {
      return convertTextWithLocalDictionary(srcText);
    }

    const prompt = `あなたは安土桃山時代の戦国武将・兵法指南に精通した音声演出エンジニアです。
以下の将棋・歴史テキストを、VOICEVOX音声合成エンジンが完璧なイントネーションと自然な息継ぎで朗読できるように調律してください。

【厳格な変換規則】
1. 難読漢字、歴史用語、将棋用語をすべて現代仮名遣いの【ひらがな】に開いてください。
2. 音声合成が息継ぎ（ポーズ）を入れるべき自然な文節の区切りに、読点「、」を入れてください。
3. 余計な解説、挨拶、マークダウン記法は一切含めず、調律後の平仮名テキストのみを出力してください。

対象テキスト:
${srcText}`;

    const models = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];

    for (const model of models) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 1000 }
          })
        });

        if (res.ok) {
          const data = await res.json();
          const tuned = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
          if (tuned) return tuned;
        }
      } catch (e) {}
    }

    return convertTextWithLocalDictionary(srcText);
  }

  /**
   * Dual Hub方式：AIによる音声入力フィラー除去 ＆ 自然な句読点付与
   */
  async function formatVoiceTextWithAI(rawText) {
    if (!rawText || !rawText.trim()) return '';
    const cleanRaw = rawText.trim();

    const apiKey = getStoredGeminiApiKey();
    if (!apiKey) {
      // API未設定時はローカル正規表現フォールバック
      return cleanRaw
        .replace(/^(あのー|あの|えーっと|えっと|えー|そのー|その|まー|まあ)\s*/g, '')
        .replace(/\s+(あのー|あの|えーっと|えっと|えー|そのー|その)\s+/g, ' ');
    }

    const prompt = `以下の音声認識テキストから、「えー」「あのー」「えっと」などの不要なフィラーを取り除き、文意を損なわずに1文単位で自然な句読点（、。）を付与して整形してください。出力は整形後のテキストのみを返してください。\n\n音声テキスト:\n${cleanRaw}`;

    const models = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];

    for (const model of models) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.1, maxOutputTokens: 200 }
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          const formatted = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
          if (formatted) return formatted;
        }
      } catch (e) {}
    }

    return cleanRaw;
  }

  /**
   * 軍師深掘り兵法解説API（Gemini規定モデル固定）
   * 思考エンジンが弾き出したPV（読み筋）や狙いを元に、戦国軍師口調で深掘り理由を生成
   */
  async function askStrategistTacticsAdvice(ctx) {
    const apiKey = getStoredGeminiApiKey();
    if (!apiKey) {
      return {
        success: false,
        text: `「大名様、此度は【${ctx.moveTxt}】が急所にござる。敵陣の隙を突き、盤上の主導権を握る一手。次に攻め手を繋ぐ足掛かりとして最適に候！」`
      };
    }

    const prompt = `あなたは安土桃山時代の戦国武将【${ctx.strategistName}】です。主君（プレイヤー）に仕える専属名軍師として振る舞ってください。

【戦況と探索AIの計算事実】
・対戦相手: ${ctx.enemyName} (Lv.${ctx.level})
・現在の形勢: ${ctx.situationDesc} (兵力差: ${ctx.troopsDiff})
・探索AI推奨の最善手: 【${ctx.moveTxt}】 (${ctx.tacticTitle})
・手の属性: ${ctx.moveDetails}
・先読み・狙い筋: ${ctx.pvDesc || '盤上の要衝を制し、次手以降の攻防の厚みを築く構え'}

【軍師への下問】
主君（プレイヤー）に、なぜこの手を指すべきなのか、一見疑問に思える点（駒を捨てる意味や守りの意図）も含め、その本質的な狙いと次の構想を熱く説いてください。

【制約事項】
1. 挨拶や前置きは省き、軍師としての風格あるセリフ（「〜にござる」「〜されよ」「我が大名様」等）で2〜3文程度（120〜180文字以内）で簡潔・明快に語ること。
2. 将棋の専門用語を分かりやすく比喩を交えて説くこと。
3. 出力にはマークダウン記号（*や#）を入れず、そのまま音声朗読できる流麗な日本語にすること。`;

    const models = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];

    for (const model of models) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 7000);

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 250 }
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
          if (reply) return { success: true, text: reply };
        }
      } catch (e) {}
    }

    return {
      success: false,
      text: `「大名様、此度は【${ctx.moveTxt}】が急所にござる。敵陣の隙を突き、盤上の主導権を握る一手。次に攻め手を繋ぐ足掛かりとして最適に候！」`
    };
  }

  /**
   * 軍師との双方向軍議（追加質問回答）API（Gemini規定モデル固定）
   */
  async function askStrategistFollowUpQuestion(ctx, userQuery, dialogueHistory = []) {
    const apiKey = getStoredGeminiApiKey();
    if (!apiKey) {
      return {
        success: false,
        text: `「大名様のご下問、もっともにござる！ されど我が軍の布陣は盤石。もし相手がそのように動けば、間髪容れず反撃の好機が巡り申す！」`
      };
    }

    const historyPrompt = dialogueHistory.map(h => `${h.role === 'user' ? '主君' : ctx.strategistName}: ${h.text}`).join('\n');

    const prompt = `あなたは安土桃山時代の戦国武将【${ctx.strategistName}】です。主君（プレイヤー）と陣中で軍議を開いております。

【現在の局面】
・対戦相手: ${ctx.enemyName}
・直前の推奨手: 【${ctx.moveTxt}】
・形勢: ${ctx.situationDesc}

【これまでの軍議の流れ】
${historyPrompt}

【主君からの新たな下問（質問）】
「${userQuery}」

【軍師の返答の掟】
1. 主君の懸念（「相手がこう来たら？」「駒を損しないか？」等）に真摯に答え、将棋の論理に基づいて安心させよ。
2. 軍師としての風格（「〜にござる」「案ずることはござらぬ」「その時は〜」等）で、2〜3文程度（120〜160文字以内）で端的に応えよ。
3. 余計な前置きやマークダウン記法（*など）は一切入れず、そのまま音声合成できる綺麗なテキストのみを出力せよ。`;

    const models = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];

    for (const model of models) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 7000);

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.35, maxOutputTokens: 250 }
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
          if (reply) return { success: true, text: reply };
        }
      } catch (e) {}
    }

    return {
      success: false,
      text: `「大名様のご下問、もっともにござる！ されど我が軍の布陣は盤石。もし相手がそのように動けば、間髪容れず反撃の好機が巡り申す！」`
    };
  }

  // =========================================================
  // 6. 音声合成Blob生成 ＆ 単発再生（完了Promise返却）
  // =========================================================

  async function synthesizeVoicevoxBlob(text, speakerId, signal) {
    const baseUrl = getApiBaseUrl();
    const sanitizedText = convertTextWithLocalDictionary(text);

    const queryUrl = `${baseUrl}/audio_query?text=${encodeURIComponent(sanitizedText)}&speaker=${speakerId}`;
    const queryRes = await fetch(queryUrl, { method: "POST", signal });
    if (!queryRes.ok) throw new Error(`Query failed: ${queryRes.status}`);
    const queryJson = await queryRes.json();

    queryJson.speedScale = voiceParams.speed;
    queryJson.pitchScale = voiceParams.pitch;
    queryJson.intonationScale = voiceParams.intonation;

    const synthUrl = `${baseUrl}/synthesis?speaker=${speakerId}`;
    const synthRes = await fetch(synthUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(queryJson),
      signal
    });
    if (!synthRes.ok) throw new Error(`Synthesis failed: ${synthRes.status}`);

    return await synthRes.blob();
  }

  async function requestVoicevoxSpeech(text, speakerId) {
    if (!text || text.trim() === "" || !isConnected) return Promise.resolve();
    stopAllAudio();

    try {
      const blob = await synthesizeVoicevoxBlob(text, speakerId);
      const audioUrl = URL.createObjectURL(blob);

      return new Promise((resolve) => {
        currentAudio = new Audio(audioUrl);
        currentAudio.onended = () => {
          URL.revokeObjectURL(audioUrl);
          currentAudio = null;
          resolve();
        };
        currentAudio.onerror = () => {
          URL.revokeObjectURL(audioUrl);
          currentAudio = null;
          resolve();
        };
        currentAudio.play().catch(() => resolve());
      });
    } catch (e) {
      return Promise.resolve();
    }
  }

  // =========================================================
  // 7. 先行合成パイプライン朗読エンジン（指南書用：指南役話者を適用）
  // =========================================================

  function splitTextIntoSentences(rawText) {
    if (!rawText) return [];
    const parts = rawText.split(/([。！？\n]+)/);
    const sentences = [];
    for (let i = 0; i < parts.length; i += 2) {
      const text = parts[i] ? parts[i].trim() : "";
      const punct = parts[i + 1] ? parts[i + 1].trim() : "";
      const combined = text + (punct ? punct : "");
      if (combined.length > 0) {
        sentences.push(combined);
      }
    }
    return sentences;
  }

  async function startPipelineReading(fullText, onComplete = null) {
    if (!fullText || !fullText.trim() || !isConnected) return false;

    stopAllAudio();
    isPipelineReading = true;
    pipelineAbortController = new AbortController();

    const sentences = splitTextIntoSentences(fullText);
    if (sentences.length === 0) {
      isPipelineReading = false;
      if (typeof onComplete === 'function') onComplete();
      return false;
    }

    const speakerId = speakerRoles.guide || 8;

    try {
      let nextBlobPromise = synthesizeVoicevoxBlob(sentences[0], speakerId, pipelineAbortController.signal);
      let currentBlob = await nextBlobPromise;

      for (let i = 0; i < sentences.length; i++) {
        if (!isPipelineReading) break;

        const audioUrl = URL.createObjectURL(currentBlob);
        currentAudio = new Audio(audioUrl);

        if (i + 1 < sentences.length) {
          nextBlobPromise = synthesizeVoicevoxBlob(sentences[i + 1], speakerId, pipelineAbortController.signal);
        } else {
          nextBlobPromise = null;
        }

        await new Promise((resolve) => {
          currentAudio.onended = () => {
            URL.revokeObjectURL(audioUrl);
            currentAudio = null;
            resolve();
          };
          currentAudio.onerror = () => {
            URL.revokeObjectURL(audioUrl);
            currentAudio = null;
            resolve();
          };
          currentAudio.play().catch(() => resolve());
        });

        if (!isPipelineReading) break;

        if (nextBlobPromise) {
          currentBlob = await nextBlobPromise;
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.warn("Pipeline reading error...", err);
      }
    } finally {
      isPipelineReading = false;
      pipelineAbortController = null;
      if (typeof onComplete === 'function') onComplete();
    }

    return true;
  }

  function stopPipelineReading() {
    stopAllAudio();
  }

  function stopAllAudio() {
    isPipelineReading = false;
    if (pipelineAbortController) {
      pipelineAbortController.abort();
      pipelineAbortController = null;
    }
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  // =========================================================
  // 8. 棋譜読み上げ発声
  // =========================================================

  function speakKifuMoveVoicevox(rawKifuText) {
    if (!isKifuVoiceEnabled || !isConnected || !rawKifuText) return Promise.resolve();

    const parsed = convertKifuToVoicevoxText(rawKifuText);
    if (!parsed.text) return Promise.resolve();

    const speakerId = parsed.isSente ? speakerRoles.sente : speakerRoles.gote;

    stopAllAudio();
    return requestVoicevoxSpeech(parsed.text, speakerId);
  }

  function toggleKifuVoice() {
    isKifuVoiceEnabled = !isKifuVoiceEnabled;
    const btn = document.getElementById('kifu-voice-toggle');
    if (btn) {
      btn.innerHTML = isKifuVoiceEnabled ? '📣 棋譜声入' : '📣 棋譜声切';
    }
    if (typeof playUiClickSound === 'function') playUiClickSound();
    if (typeof triggerCutin === 'function') {
      const modeDesc = isConnected ? '駒音＋VOICEVOX公式棋譜' : '駒音＋標準棋譜朗読';
      triggerCutin(`対局音声（${modeDesc}）：【${isKifuVoiceEnabled ? '入' : '切'}】`, false);
    }
  }

  // =========================================================
  // 9. Dual Hub 方式 Web Speech API 音声認識エンジン（4大設計パターン）
  // =========================================================

  function isSpeechRecognitionSupported() {
    if (typeof window === 'undefined') return false;
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  /**
   * Dual Hub 音声入力開始セッション
   */
  function startSpeechRecognitionSession(onInterimUpdate, onErrorCallback) {
    if (!isSpeechRecognitionSupported()) {
      if (typeof onErrorCallback === 'function') onErrorCallback('NOT_SUPPORTED');
      return false;
    }

    // 既に録音中なら重複起動防止
    if (isRecordingVoice) return true;

    stopAllAudio(); // 録音開始時は必ず音声を完全消音（マイク衝突を根絶）

    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      speechRecognizer = new SpeechRecognition();

      // 【ポイント3】continuous=true, interimResults=true によるリアルタイム合算
      speechRecognizer.continuous = true;
      speechRecognizer.interimResults = true;
      speechRecognizer.lang = 'ja-JP';
      speechRecognizer.maxAlternatives = 1;

      // セッション状態初期化
      isRecordingVoice = true;
      isStoppingVoice = false;
      voiceStopResolver = null;
      voiceRecordedTranscript = '';
      voiceInterimTranscript = '';

      speechRecognizer.onresult = (event) => {
        let interim = '';
        let finals = '';
        for (let i = 0; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finals += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        voiceRecordedTranscript = finals;
        voiceInterimTranscript = interim;

        // 確定分＋暫定分をリアルタイムにUIへ通知
        const combined = (finals + (interim ? ' ' + interim : '')).trim();
        if (typeof onInterimUpdate === 'function') {
          onInterimUpdate(combined);
        }
      };

      speechRecognizer.onerror = (event) => {
        // no-speech等で切れても、録音中であれば自動再接続ループに任せる
        if (event.error === 'no-speech' && isRecordingVoice && !isStoppingVoice) {
          return;
        }
        if (typeof onErrorCallback === 'function' && !isStoppingVoice) {
          onErrorCallback(event.error);
        }
      };

      // 【ポイント1】勝手な切断を防ぐ「onend 自動再接続ループ」
      speechRecognizer.onend = () => {
        if (voiceStopResolver) {
          voiceStopResolver();
          voiceStopResolver = null;
        } else if (isRecordingVoice && !isStoppingVoice) {
          try {
            speechRecognizer.start();
          } catch (e) {
            // 再起動待機
          }
        }
      };

      speechRecognizer.start();
      return true;
    } catch (err) {
      isRecordingVoice = false;
      isStoppingVoice = false;
      speechRecognizer = null;
      if (typeof onErrorCallback === 'function') onErrorCallback('START_FAILED');
      return false;
    }
  }

  /**
   * Dual Hub 音声入力停止 ＆ 【ポイント2】Promise同期フラッシュ待機
   */
  async function stopSpeechRecognitionSession() {
    if (!isRecordingVoice || isStoppingVoice) {
      return (voiceRecordedTranscript + (voiceInterimTranscript ? ' ' + voiceInterimTranscript : '')).trim();
    }

    // 【ポイント4】二重フラグ管理：意図した停止フラグを立てて再接続を抑止
    isStoppingVoice = true;

    // 【最重要ポイント2】ブラウザが最後の発話を確定させてonendが発火するまで待機
    await new Promise((resolve) => {
      voiceStopResolver = resolve;
      try {
        if (speechRecognizer) speechRecognizer.stop();
        else resolve();
      } catch (e) {
        resolve();
      }
      // タイムアウト保険（1.5秒待っても来なければ強制回収）
      setTimeout(resolve, 1500);
    });

    isRecordingVoice = false;
    isStoppingVoice = false;
    voiceStopResolver = null;
    speechRecognizer = null;

    // 確定分＋暫定分を結合（語尾まで100%回収）
    const rawText = (voiceRecordedTranscript + (voiceInterimTranscript ? ' ' + voiceInterimTranscript : '')).trim();

    // AIによるフィラー除去 ＆ 句読点整形を実行
    if (rawText) {
      return await formatVoiceTextWithAI(rawText);
    }
    return '';
  }

  /**
   * 陣中軍議（shogi_battle.js）連携用 アダプター関数群
   * startSpeechRecognition(onResultCallback, onErrorCallback, onEndCallback)
   */
  function startSpeechRecognition(onResult, onError, onEnd) {
    activeSpeechResultCallback = onResult;
    activeSpeechErrorCallback = onError;
    activeSpeechEndCallback = onEnd;

    return startSpeechRecognitionSession(
      (text) => {
        if (typeof activeSpeechResultCallback === 'function') {
          // 逐次認識中コールバック（第二引数 isFinal は通常認識中として false）
          activeSpeechResultCallback(text, false);
        }
      },
      (err) => {
        if (typeof activeSpeechErrorCallback === 'function') {
          activeSpeechErrorCallback(err);
        }
      }
    );
  }

  async function stopSpeechRecognition() {
    const finalText = await stopSpeechRecognitionSession();
    if (typeof activeSpeechResultCallback === 'function' && finalText) {
      // 最終確定テキストを通知（isFinal = true）
      activeSpeechResultCallback(finalText, true);
    }
    if (typeof activeSpeechEndCallback === 'function') {
      activeSpeechEndCallback();
    }
    activeSpeechResultCallback = null;
    activeSpeechErrorCallback = null;
    activeSpeechEndCallback = null;
    return finalText;
  }

  function isSpeechRecognitionActive() {
    return isRecordingVoice;
  }

  function forceAbortSpeechRecognition() {
    isRecordingVoice = false;
    isStoppingVoice = false;
    if (voiceStopResolver) {
      voiceStopResolver();
      voiceStopResolver = null;
    }
    if (speechRecognizer) {
      try { speechRecognizer.abort(); } catch (e) {}
      speechRecognizer = null;
    }
    activeSpeechResultCallback = null;
    activeSpeechErrorCallback = null;
    activeSpeechEndCallback = null;
  }

  // =========================================================
  // 10. 軍師音声朗読エンジン（VOICEVOX 優先 / Web Speech フォールバック）
  // =========================================================

  function speakStrategistSpeech(text, onComplete = null) {
    if (!text || !text.trim()) return Promise.resolve();
    stopAllAudio();

    if (isConnected) {
      const strategistSpeakerId = 13; // 青山龍星 (老軍師)
      return requestVoicevoxSpeech(text, strategistSpeakerId).then(() => {
        if (typeof onComplete === 'function') onComplete();
      });
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      return new Promise((resolve) => {
        const uttr = new SpeechSynthesisUtterance(text);
        uttr.lang = 'ja-JP';
        uttr.rate = 1.05;
        uttr.pitch = 0.95;

        uttr.onend = () => {
          if (typeof onComplete === 'function') onComplete();
          resolve();
        };
        uttr.onerror = () => {
          if (typeof onComplete === 'function') onComplete();
          resolve();
        };

        window.speechSynthesis.speak(uttr);
      });
    }

    if (typeof onComplete === 'function') onComplete();
    return Promise.resolve();
  }

  // =========================================================
  // 11. 話者設定UI連携（指南役 / 先手 / 後手）
  // =========================================================

  function getSpeakerRoles() {
    return speakerRoles;
  }

  function getSpeakerById(id) {
    return WARLORD_VOICES.find(v => v.id === id) || WARLORD_VOICES[0];
  }

  function getGuideSpeakerGender() {
    const s = getSpeakerById(speakerRoles.guide);
    return s.gender || 'male';
  }

  function switchVoiceRoleTab(role) {
    currentActiveTabRole = role;
    document.querySelectorAll('.voice-role-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.id === `btn-role-tab-${role}`);
    });
    updateVoiceConfigPreviewUI();
    renderVoicevoxCardsUI();
    if (typeof playUiClickSound === 'function') playUiClickSound();
  }

  function selectSpeakerForCurrentRole(id) {
    speakerRoles[currentActiveTabRole] = id;
    saveSpeakerRoles();
    updateVoiceConfigPreviewUI();
    renderVoicevoxCardsUI();
    if (typeof playUiClickSound === 'function') playUiClickSound();

    const charData = getSpeakerById(id);
    if (typeof triggerCutin === 'function') {
      const roleName = currentActiveTabRole === 'guide' ? '指南役' : (currentActiveTabRole === 'sente' ? '先手読み上げ' : '後手読み上げ');
      triggerCutin(`【${roleName}】に【${charData.name}】を任命！`, false);
    }
  }

  function updateVoiceConfigPreviewUI() {
    const roleLabelDisp = document.getElementById('voice-role-label-disp');
    const speakerNameDisp = document.getElementById('voice-speaker-name-disp');
    if (!roleLabelDisp || !speakerNameDisp) return;

    const currentId = speakerRoles[currentActiveTabRole];
    const speaker = getSpeakerById(currentId);

    const roleTitles = {
      guide: '【指南の語り部】',
      sente: '【先手読み上げ役】',
      gote: '【後手読み上げ役】'
    };

    roleLabelDisp.textContent = roleTitles[currentActiveTabRole] || '【語り手】';
    speakerNameDisp.textContent = `${speaker.name} (${speaker.role})`;
  }

  function renderVoicevoxCardsUI() {
    const container = document.getElementById('voicevox-char-grid');
    if (!container) return;

    container.innerHTML = '';
    const currentSelectedId = speakerRoles[currentActiveTabRole];

    WARLORD_VOICES.forEach(v => {
      const card = document.createElement('div');
      card.className = `voicevox-char-card ${v.id === currentSelectedId ? 'active' : ''}`;
      card.innerHTML = `
        <div class="voicevox-char-role">${v.role.split('・')[0]}</div>
        <div class="voicevox-char-name">${v.name}</div>
      `;
      card.onclick = () => selectSpeakerForCurrentRole(v.id);
      container.appendChild(card);
    });
  }

  function playCurrentVoiceSample() {
    if (!isConnected) {
      if (typeof triggerCutin === 'function') {
        triggerCutin('VOICEVOX接続時のみ試聴可能にござる', true);
      }
      return;
    }
    const currentId = speakerRoles[currentActiveTabRole];
    const speaker = getSpeakerById(currentId);
    const sampleText = `${speaker.name}に候。${speaker.greeting}`;
    requestVoicevoxSpeech(sampleText, currentId);
  }

  // =========================================================
  // 12. 公開インターフェース
  // =========================================================

  const VOICEVOX_ENGINE = {
    WARLORD_VOICES,
    SHOGI_WORD_DICTIONARY,
    isConnected: () => isConnected,
    isKifuVoiceEnabled: () => isKifuVoiceEnabled,
    toggleKifuVoice,
    checkVoicevoxConnection,
    getApiBaseUrl,
    setApiBaseUrl,
    getStoredGeminiApiKey,
    setStoredGeminiApiKey,
    testGeminiConnection,
    updateGeminiStatusUI,
    tuneReadingTextWithGemini,
    formatVoiceTextWithAI,
    askStrategistTacticsAdvice,
    askStrategistFollowUpQuestion,
    convertKifuToVoicevoxText,
    convertTextWithLocalDictionary,
    requestVoicevoxSpeech,
    startPipelineReading,
    stopPipelineReading,
    stopAllAudio,
    speakKifuMoveVoicevox,
    isSpeechRecognitionSupported,
    startSpeechRecognitionSession,
    stopSpeechRecognitionSession,
    startSpeechRecognition,
    stopSpeechRecognition,
    isSpeechRecognitionActive,
    forceAbortSpeechRecognition,
    speakStrategistSpeech,
    getSpeakerRoles,
    getSpeakerById,
    getGuideSpeakerGender,
    switchVoiceRoleTab,
    selectSpeakerForCurrentRole,
    updateVoiceConfigPreviewUI,
    renderVoicevoxCardsUI,
    playCurrentVoiceSample
  };

  global.VOICEVOX_ENGINE = VOICEVOX_ENGINE;
  global.toggleKifuVoice = toggleKifuVoice;
  global.switchVoiceRoleTab = switchVoiceRoleTab;
  global.playCurrentVoiceSample = playCurrentVoiceSample;
  global.testGeminiConnection = testGeminiConnection;

})(typeof window !== 'undefined' ? window : this);