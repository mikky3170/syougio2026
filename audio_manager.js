// [稼働Ver 作業版 Rev.5] BGM状態グローバル同期・全道場ボタン一括連動配備版
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   音響・演出・音声合成統括モジュール (audio_manager.js)
   【Web Audio API ＆ Web Speech API ＆ 祝勝花火 ＆ VOICEVOX統合連携】
   ========================================================= */

/* =========================================================
   音響エンジン ＆ Web Audio API 基盤
   ========================================================= */
let audioCtx = null;
let bgmEnabled = true;       // 背景音楽（BGM）独立フラグ：「♪ 奏楽」ボタンに対応
let gameAudioEnabled = true; // 対局音声（駒音＋棋譜読み上げ＋合戦SE）連動フラグ：「📣 棋譜声」ボタンと完全連動
let isPageHidden = false;
let realKomaAudioBuffer = null;
let realKomaAudioElement = null;

function preloadRealKomaSound() {
  try {
    realKomaAudioElement = new Audio('koma_sound.wav');
    realKomaAudioElement.preload = 'auto';
    realKomaAudioElement.volume = 0.95;
  } catch (e) {
    realKomaAudioElement = null;
  }

  const isLocalFileProtocol = (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:');

  if (!isLocalFileProtocol && window.fetch && (window.AudioContext || window.webkitAudioContext)) {
    fetch('koma_sound.wav')
      .then(res => {
        if (!res.ok) throw new Error('koma_sound fetch failed');
        return res.arrayBuffer();
      })
      .then(buf => {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        return audioCtx.decodeAudioData(buf);
      })
      .then(decoded => {
        realKomaAudioBuffer = decoded;
      })
      .catch(() => {
        realKomaAudioBuffer = null;
      });
  }
}
preloadRealKomaSound();

const bgmAudio = document.getElementById('bgm-audio');
if (bgmAudio) bgmAudio.volume = 0.35;

const BGM_TRACKS = {
  normal: 'nobunaga_song.mp3',
  rivalry: 'nobunaga_song.mp3',
  boss: 'nobunaga_song.mp3'
};
let currentBgmTrack = 'normal';

function updateWarlordBGM(level) {
  let targetTrack = 'normal';
  if (level >= 8) targetTrack = 'boss';
  else if (level >= 6) targetTrack = 'rivalry';

  if (currentBgmTrack === targetTrack) return;
  currentBgmTrack = targetTrack;

  if (bgmAudio && bgmEnabled && !isPageHidden) {
    bgmAudio.src = BGM_TRACKS[targetTrack] || 'nobunaga_song.mp3';
    bgmAudio.play().catch(() => {});
  }
}

function initAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended' && !isPageHidden) {
    audioCtx.resume().catch(() => {});
  }
  if (!isPageHidden && bgmEnabled) {
    startBgm();
  }
}

function startBgm() {
  if (!bgmEnabled || !bgmAudio || isPageHidden) return;
  bgmAudio.play().catch(() => {});
}

function pauseBgm() {
  if (bgmAudio) bgmAudio.pause();
}

/**
 * 全画面（本丸・戦法道場・城郭道場）の「♪ 奏楽」ボタンUIを一括完全同期
 */
function syncAllSoundButtonsUI() {
  const label = bgmEnabled ? '♪ 奏楽入' : '♪ 奏楽切';
  
  // 本丸ヘッダー
  const mainBtn = document.getElementById('sound-toggle');
  if (mainBtn) {
    mainBtn.textContent = label;
    mainBtn.classList.toggle('is-off', !bgmEnabled);
  }

  // 戦法絵巻道場
  const senpoBtn = document.getElementById('btn-senpo-bgm');
  if (senpoBtn) {
    senpoBtn.textContent = label;
    senpoBtn.classList.toggle('is-off', !bgmEnabled);
  }

  // 城郭囲い録道場
  const kakoiBtn = document.getElementById('btn-kakoi-bgm');
  if (kakoiBtn) {
    kakoiBtn.textContent = label;
    kakoiBtn.classList.toggle('is-off', !bgmEnabled);
  }
}

/**
 * 「♪ 奏楽」ボタンハンドラ：背景音楽（BGM）のON/OFF統括切替
 */
function toggleSound() {
  bgmEnabled = !bgmEnabled;
  syncAllSoundButtonsUI();

  if (bgmEnabled) {
    initAudio();
    playUiClickSound();
    startBgm();
  } else {
    pauseBgm();
  }
}

/**
 * BGM稼働状態のゲッター（グローバル公開）
 */
function isBgmActive() {
  return bgmEnabled;
}

/**
 * 対局音響（駒音・対局SE）が現在有効であるかを判定
 */
function isGameAudioActive() {
  // voicevox_manager.js の isKifuVoiceEnabled と双方向連動
  if (window.VOICEVOX_ENGINE && typeof window.VOICEVOX_ENGINE.isKifuVoiceEnabled === 'function') {
    return window.VOICEVOX_ENGINE.isKifuVoiceEnabled();
  }
  return gameAudioEnabled;
}

function setGameAudioEnabled(enabled) {
  gameAudioEnabled = !!enabled;
}

function handleVisibilityChange() {
  if (document.hidden) {
    isPageHidden = true;
    pauseBgm();
    stopGuideSpeech();
    if (typeof stopAutoReplay === 'function') stopAutoReplay();
    if (typeof stopTurnTimer === 'function') stopTurnTimer();
    if (typeof stopExhibitionTimer === 'function') stopExhibitionTimer();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.suspend().catch(() => {});
  } else {
    isPageHidden = false;
    if (bgmEnabled) {
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      startBgm();
    }
    const isOver = (typeof isGameOver !== 'undefined') ? isGameOver : true;
    const isRev = (typeof isReviewingPast === 'function') ? isReviewingPast() : false;
    const isExh = (typeof isExhibitionActive !== 'undefined') ? isExhibitionActive : false;
    const isAiTh = (typeof isAiThinking !== 'undefined') ? isAiThinking : false;

    if (!isOver && !isRev) {
      if (typeof resumeTurnTimer === 'function') resumeTurnTimer();
    } else if (!isOver && isExh && !isAiTh) {
      if (typeof scheduleNextExhibitionTurn === 'function') scheduleNextExhibitionTurn();
    }
  }
}
document.addEventListener('visibilitychange', handleVisibilityChange);
window.addEventListener('pagehide', () => {
  isPageHidden = true;
  pauseBgm();
  stopGuideSpeech();
  if (typeof stopAutoReplay === 'function') stopAutoReplay();
  if (typeof stopTurnTimer === 'function') stopTurnTimer();
  if (typeof stopExhibitionTimer === 'function') stopExhibitionTimer();
});
window.addEventListener('pageshow', () => {
  isPageHidden = false;
  if (bgmEnabled) startBgm();
});

/**
 * 乾いた重厚な駒音（パシッ）を確実に再生：対局音声フラグ連動
 */
function playPieceSound() {
  if (!isGameAudioActive() || isPageHidden) return;
  initAudio();

  // 1. Web Audio API バッファによる最高品質・低遅延再生
  if (audioCtx && realKomaAudioBuffer) {
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = realKomaAudioBuffer;
      src.connect(audioCtx.destination);
      src.start(0);
      return;
    } catch (e) {}
  }

  // 2. Audio要素によるリアル音源再生
  if (realKomaAudioElement) {
    try {
      realKomaAudioElement.currentTime = 0;
      const playPromise = realKomaAudioElement.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          playSynthesizedKomaSound();
        });
      }
      return;
    } catch (e) {}
  }

  // 3. Web Audio API による合成駒音（多重フォールバック）
  playSynthesizedKomaSound();
}

function playUiClickSound() {
  if (isPageHidden) return;
  initAudio();
  if (!audioCtx) return;

  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.038);

    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.038);

    osc.connect(g);
    g.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.038);
  } catch (e) {}
}

function playSynthesizedKomaSound() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;

  try {
    const clickSize = Math.floor(audioCtx.sampleRate * 0.0035);
    const clickBuffer = audioCtx.createBuffer(1, clickSize, audioCtx.sampleRate);
    const clickData = clickBuffer.getChannelData(0);
    for (let i = 0; i < clickSize; i++) {
      clickData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (clickSize * 0.28));
    }
    const clickNode = audioCtx.createBufferSource();
    clickNode.buffer = clickBuffer;

    const clickFilter = audioCtx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(4200, now);
    clickFilter.Q.setValueAtTime(2.8, now);

    const clickGain = audioCtx.createGain();
    clickGain.gain.setValueAtTime(0.95, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.0035);

    clickNode.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(audioCtx.destination);
    clickNode.start(now);

    const bodySize = Math.floor(audioCtx.sampleRate * 0.038);
    const bodyBuffer = audioCtx.createBuffer(1, bodySize, audioCtx.sampleRate);
    const bodyData = bodyBuffer.getChannelData(0);
    for (let i = 0; i < bodySize; i++) {
      bodyData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bodySize * 0.22));
    }
    const bodyNode = audioCtx.createBufferSource();
    bodyNode.buffer = bodyBuffer;

    const bodyFilter = audioCtx.createBiquadFilter();
    bodyFilter.type = 'bandpass';
    bodyFilter.frequency.setValueAtTime(210, now);
    bodyFilter.Q.setValueAtTime(3.5, now);

    const bodyGain = audioCtx.createGain();
    bodyGain.gain.setValueAtTime(0.75, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);

    bodyNode.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(audioCtx.destination);
    bodyNode.start(now);
  } catch (e) {}
}

function playCheckSound() {
  if (!isGameAudioActive() || isPageHidden) return;
  initAudio();
  if (!audioCtx) return;

  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.5);
    g.gain.setValueAtTime(0.7, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.55);
  } catch (e) {}
}

function playVictorySound() {
  if (!isGameAudioActive() || isPageHidden) return;
  initAudio();
  if (!audioCtx) return;

  try {
    const now = audioCtx.currentTime;
    const melody = [
      { f: 220, t: 0.0,  d: 0.18 },
      { f: 261, t: 0.16, d: 0.18 },
      { f: 293, t: 0.32, d: 0.22 },
      { f: 392, t: 0.52, d: 0.30 },
      { f: 440, t: 0.78, d: 0.75 }
    ];
    melody.forEach(m => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(m.f, now + m.t);
      g.gain.setValueAtTime(0.0, now + m.t);
      g.gain.linearRampToValueAtTime(0.25, now + m.t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + m.t + m.d);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(now + m.t);
      osc.stop(now + m.t + m.d);
    });
  } catch (e) {}
}

function triggerCutin(text, isSpecial = false, isRivalry = false) {
  playUiClickSound();
  const slot = document.getElementById('cutin-slot');
  const banner = document.getElementById('cutin-banner');
  const textEl = document.getElementById('cutin-text');
  if (!slot || !banner || !textEl) return;
  textEl.textContent = text;
  banner.classList.toggle('rivalry', isRivalry);
  slot.classList.add('cutin-active');
  setTimeout(() => slot.classList.remove('cutin-active'), isSpecial ? 3500 : (isRivalry ? 3000 : 1800));
}

/* =========================================================
   祝勝花火パーティクルエンジン
   ========================================================= */
const canvasCelebration = document.getElementById('celebration-canvas');
const ctxCelebration = canvasCelebration ? canvasCelebration.getContext('2d') : null;
let celebrationParticles = [];

function launchFireworksCelebration() {
  if (!canvasCelebration || !ctxCelebration) return;
  canvasCelebration.width = window.innerWidth;
  canvasCelebration.height = window.innerHeight;
  celebrationParticles = [];
  for (let i = 0; i < 90; i++) {
    celebrationParticles.push({
      x: canvasCelebration.width / 2,
      y: canvasCelebration.height * 0.4,
      vx: (Math.random() - 0.5) * 10,
      vy: (Math.random() - 0.5) * 10,
      col: ['#ffd700', '#ff3b30', '#ffffff', '#ff9500'][Math.floor(Math.random() * 4)],
      alpha: 1,
      size: Math.random() * 3 + 2
    });
  }

  let startTime = Date.now();
  function loop() {
    ctxCelebration.clearRect(0, 0, canvasCelebration.width, canvasCelebration.height);
    celebrationParticles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.08;
      p.alpha -= 0.015;
      if (p.alpha > 0) {
        ctxCelebration.fillStyle = p.col;
        ctxCelebration.globalAlpha = p.alpha;
        ctxCelebration.beginPath();
        ctxCelebration.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctxCelebration.fill();
      }
    });
    if (Date.now() - startTime < 3500) requestAnimationFrame(loop);
    else ctxCelebration.clearRect(0, 0, canvasCelebration.width, canvasCelebration.height);
  }
  loop();
}

/* =========================================================
   音声合成朗読エンジン（Web Speech API ＆ VOICEVOX統合連携）
   ========================================================= */
let currentReadingCardId = null;

// VOICEVOX Engine連携設定
const VOICEVOX_CONFIG = {
  enabled: true,
  apiEndpoint: 'http://127.0.0.1:50021'
};

function stopGuideSpeech() {
  if (typeof window !== 'undefined' && window.VOICEVOX_ENGINE) {
    window.VOICEVOX_ENGINE.stopPipelineReading();
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();

  if (currentReadingCardId) {
    const cardEl = document.getElementById(currentReadingCardId);
    if (cardEl) {
      cardEl.classList.remove('reading-active');
      const btn = cardEl.querySelector('.card-speech-btn');
      if (btn) btn.innerHTML = '🔊 朗読';
    }
    currentReadingCardId = null;
  }
}

function cleanSpeechText(rawText) {
  let text = rawText.replace(/🔊\s*朗読/g, '').replace(/⏹\s*停止/g, '').replace(/[⚜🪭📜🔰🔥🛡⚔👑🏯💡⚖▶◀⏭♪🎞☗☖]/g, '');
  text = text.replace(/７六歩/g, 'ななろくふ、').replace(/２六歩/g, 'にいろくふ、').replace(/４八銀/g, 'よんはちぎん、');
  text = text.replace(/６八玉/g, 'ろくはちぎょく、').replace(/２五歩/g, 'にすごふ、');
  text = text.replace(/Lv\.(\d+)/gi, 'レベル$1、');
  text = text.replace(/vs/gi, '、対、').replace(/【/g, '、').replace(/】/g, '、').replace(/・/g, '。').replace(/\s+/g, ' ').trim();
  return text;
}

function toggleCardSpeech(cardId) {
  if (currentReadingCardId === cardId) {
    stopGuideSpeech();
    return;
  }
  stopGuideSpeech();

  const cardEl = document.getElementById(cardId);
  if (!cardEl) return;
  const btn = cardEl.querySelector('.card-speech-btn');
  const speechText = cleanSpeechText(cardEl.innerText);
  if (!speechText) return;

  initAudio();
  currentReadingCardId = cardId;
  cardEl.classList.add('reading-active');
  if (btn) btn.innerHTML = '⏹ 停止';

  // 1. VOICEVOX疎通状態時は先行合成パイプライン朗読へディスパッチ（指南役話者を適用）
  if (window.VOICEVOX_ENGINE && window.VOICEVOX_ENGINE.isConnected()) {
    window.VOICEVOX_ENGINE.startPipelineReading(speechText, () => {
      if (currentReadingCardId === cardId) {
        cardEl.classList.remove('reading-active');
        if (btn) btn.innerHTML = '🔊 朗読';
        currentReadingCardId = null;
      }
    });
    return;
  }

  // 2. VOICEVOX未接続時は、選ばれている指南役の性別（男/女）に応じた標準音声へ安全自動フォールバック
  if (!('speechSynthesis' in window)) {
    triggerCutin('音声指南は非対応の端末にござる');
    cardEl.classList.remove('reading-active');
    if (btn) btn.innerHTML = '🔊 朗読';
    currentReadingCardId = null;
    return;
  }

  const uttr = new SpeechSynthesisUtterance(speechText);
  uttr.lang = 'ja-JP';

  const targetGender = (window.VOICEVOX_ENGINE && typeof window.VOICEVOX_ENGINE.getGuideSpeakerGender === 'function')
    ? window.VOICEVOX_ENGINE.getGuideSpeakerGender()
    : 'female';

  const jaVoices = window.speechSynthesis.getVoices().filter(v => v.lang.startsWith('ja'));

  if (targetGender === 'female') {
    const fNaturalVoice = jaVoices.find(v => /natural|neural|online|premium/i.test(v.name) && /female|kyoko|haruka|ayumi|sayaka|nanami|hikari/i.test(v.name));
    const fVoice = fNaturalVoice || jaVoices.find(v => /female|kyoko|haruka|ayumi|sayaka|nanami|hikari/i.test(v.name));
    if (fVoice) uttr.voice = fVoice;
    uttr.pitch = 1.12;
    uttr.rate = 0.98;
  } else {
    const mNaturalVoice = jaVoices.find(v => /natural|neural|online|premium/i.test(v.name) && /male|otoya|keita|ichiro|hattori|kenji/i.test(v.name));
    const mVoice = mNaturalVoice || jaVoices.find(v => /male|otoya|keita|ichiro|hattori|kenji/i.test(v.name));
    if (mVoice) uttr.voice = mVoice;
    uttr.pitch = 0.88;
    uttr.rate = 0.95;
  }

  const resetSpeechUI = () => {
    if (currentReadingCardId === cardId) {
      cardEl.classList.remove('reading-active');
      if (btn) btn.innerHTML = '🔊 朗読';
      currentReadingCardId = null;
    }
  };
  uttr.onend = resetSpeechUI;
  uttr.onerror = resetSpeechUI;
  window.speechSynthesis.speak(uttr);
}

/**
 * 棋譜読み上げ専用インターフェース（発声完了Promiseを返却）
 */
function speakKifuMoveVoicevox(kifuMoveText) {
  if (!isGameAudioActive()) return Promise.resolve();

  // VOICEVOXオンライン時はVOICEVOX発声へ
  if (window.VOICEVOX_ENGINE && window.VOICEVOX_ENGINE.isConnected() && typeof window.VOICEVOX_ENGINE.speakKifuMoveVoicevox === 'function') {
    return window.VOICEVOX_ENGINE.speakKifuMoveVoicevox(kifuMoveText);
  }

  // VOICEVOX未接続時はWeb Speech APIで代行発声（スマホ等の対局体験保護）
  if ('speechSynthesis' in window && kifuMoveText) {
    return new Promise((resolve) => {
      try {
        const cleanTxt = cleanSpeechText(kifuMoveText);
        const uttr = new SpeechSynthesisUtterance(cleanTxt);
        uttr.lang = 'ja-JP';
        uttr.rate = 1.05;
        uttr.pitch = 1.0;
        uttr.onend = () => resolve();
        uttr.onerror = () => resolve();
        window.speechSynthesis.speak(uttr);
      } catch (e) {
        resolve();
      }
    });
  }

  return Promise.resolve();
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

// グローバルスコープ公開
if (typeof window !== 'undefined') {
  window.initAudio = initAudio;
  window.startBgm = startBgm;
  window.pauseBgm = pauseBgm;
  window.toggleSound = toggleSound;
  window.isBgmActive = isBgmActive;
  window.syncAllSoundButtonsUI = syncAllSoundButtonsUI;
  window.isGameAudioActive = isGameAudioActive;
  window.setGameAudioEnabled = setGameAudioEnabled;
  window.updateWarlordBGM = updateWarlordBGM;
  window.playPieceSound = playPieceSound;
  window.playUiClickSound = playUiClickSound;
  window.playCheckSound = playCheckSound;
  window.playVictorySound = playVictorySound;
  window.triggerCutin = triggerCutin;
  window.launchFireworksCelebration = launchFireworksCelebration;
  window.stopGuideSpeech = stopGuideSpeech;
  window.toggleCardSpeech = toggleCardSpeech;
  window.cleanSpeechText = cleanSpeechText;
  window.VOICEVOX_CONFIG = VOICEVOX_CONFIG;
  window.speakKifuMoveVoicevox = speakKifuMoveVoicevox;
}