// [稼働Ver 作業版 Rev.1] 音響・効果音・演出・音声合成およびVOICEVOX受入基盤の独立モジュール新設
/* =========================================================
   将棋王 2026 〜 天下統一・戦国決戦 〜
   音響・演出・音声合成統括モジュール (audio_manager.js)
   【Web Audio API ＆ Web Speech API ＆ 祝勝花火 ＆ VOICEVOX受入基盤】
   ========================================================= */

/* =========================================================
   音響エンジン ＆ Web Audio API 基盤
   ========================================================= */
let audioCtx = null;
let soundEnabled = true;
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

  if (bgmAudio && soundEnabled && !isPageHidden) {
    bgmAudio.src = BGM_TRACKS[targetTrack] || 'nobunaga_song.mp3';
    bgmAudio.play().catch(() => {});
  }
}

function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended' && !isPageHidden) audioCtx.resume();
  if (!isPageHidden) startBgm();
}

function startBgm() {
  if (!soundEnabled || !bgmAudio || isPageHidden) return;
  bgmAudio.play().catch(() => {});
}

function pauseBgm() {
  if (bgmAudio) bgmAudio.pause();
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  const btn = document.getElementById('sound-toggle');
  if (btn) btn.textContent = `♪ ${soundEnabled ? '奏楽入' : '奏楽切'}`;
  if (soundEnabled) {
    initAudio();
    playUiClickSound();
    startBgm();
  } else {
    pauseBgm();
  }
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
    if (soundEnabled) {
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
  if (soundEnabled) startBgm();
});

function playPieceSound() {
  if (!soundEnabled || isPageHidden) return;
  initAudio();

  if (audioCtx && realKomaAudioBuffer) {
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = realKomaAudioBuffer;
      src.connect(audioCtx.destination);
      src.start(0);
      return;
    } catch (e) {}
  }

  if (realKomaAudioElement) {
    try {
      realKomaAudioElement.currentTime = 0;
      realKomaAudioElement.play().then(() => {}).catch(() => {
        playSynthesizedKomaSound();
      });
      return;
    } catch (e) {}
  }

  playSynthesizedKomaSound();
}

function playUiClickSound() {
  if (!soundEnabled || isPageHidden) return;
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
  if (!soundEnabled || isPageHidden) return;
  initAudio();
  if (!audioCtx) return;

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
}

function playVictorySound() {
  if (!soundEnabled || isPageHidden) return;
  initAudio();
  if (!audioCtx) return;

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
   音声合成朗読エンジン（Web Speech API ＆ 将来のVOICEVOX連携口）
   ========================================================= */
let guideVoiceGender = 'male';
let currentReadingCardId = null;

// 将来のVOICEVOX Engine連携用設定スロット
const VOICEVOX_CONFIG = {
  enabled: false, // 将来VOICEVOXサーバー接続時にtrueへ切り替え
  apiEndpoint: 'http://localhost:50021',
  speakerMap: {
    male: 13,    // 例: 青山龍星 / 冥鳴ひまり等の男性声話者ID
    female: 2,   // 例: 四国めたん / ノーマル
    kifu: 13     // 棋譜読み上げ専用話者
  }
};

function setGuideVoiceGender(gender) {
  playUiClickSound();
  guideVoiceGender = gender;
  const btnMale = document.getElementById('btn-voice-male');
  const btnFemale = document.getElementById('btn-voice-female');
  if (btnMale) btnMale.classList.toggle('active', gender === 'male');
  if (btnFemale) btnFemale.classList.toggle('active', gender === 'female');
  if (currentReadingCardId) {
    const cardId = currentReadingCardId;
    stopGuideSpeech();
    toggleCardSpeech(cardId);
  }
}

function stopGuideSpeech() {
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
  if (!('speechSynthesis' in window) && !VOICEVOX_CONFIG.enabled) {
    triggerCutin('音声指南は非対応の端末にござる');
    return;
  }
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

  // VOICEVOX拡張有効時の分岐スロット
  if (VOICEVOX_CONFIG.enabled) {
    playVoicevoxSpeech(speechText, guideVoiceGender, () => {
      if (currentReadingCardId === cardId) {
        cardEl.classList.remove('reading-active');
        if (btn) btn.innerHTML = '🔊 朗読';
        currentReadingCardId = null;
      }
    });
    return;
  }

  // 標準 Web Speech API による発声
  const uttr = new SpeechSynthesisUtterance(speechText);
  uttr.lang = 'ja-JP';

  const jaVoices = window.speechSynthesis.getVoices().filter(v => v.lang.startsWith('ja'));

  if (guideVoiceGender === 'female') {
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
 * 将来のVOICEVOX連携用API呼び出し基盤（受入準備完了）
 */
async function playVoicevoxSpeech(text, voiceType = 'male', onComplete = null) {
  try {
    const speakerId = VOICEVOX_CONFIG.speakerMap[voiceType] || 13;
    const queryUrl = `${VOICEVOX_CONFIG.apiEndpoint}/audio_query?text=${encodeURIComponent(text)}&speaker=${speakerId}`;
    const queryRes = await fetch(queryUrl, { method: 'POST' });
    if (!queryRes.ok) throw new Error('VOICEVOX audio_query failed');
    const queryJson = await queryRes.json();

    const synthUrl = `${VOICEVOX_CONFIG.apiEndpoint}/synthesis?speaker=${speakerId}`;
    const synthRes = await fetch(synthUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(queryJson)
    });
    if (!synthRes.ok) throw new Error('VOICEVOX synthesis failed');

    const audioBlob = await synthRes.blob();
    const audioUrl = URL.createObjectURL(audioBlob);
    const voiceAudio = new Audio(audioUrl);
    voiceAudio.onended = () => {
      URL.revokeObjectURL(audioUrl);
      if (typeof onComplete === 'function') onComplete();
    };
    voiceAudio.onerror = () => {
      URL.revokeObjectURL(audioUrl);
      if (typeof onComplete === 'function') onComplete();
    };
    voiceAudio.play();
  } catch (err) {
    if (typeof onComplete === 'function') onComplete();
  }
}

/**
 * 将来の棋譜読み上げ専用インターフェース
 */
function speakKifuMoveVoicevox(kifuMoveText) {
  if (!VOICEVOX_CONFIG.enabled || !soundEnabled || isPageHidden) return;
  const cleanKifuText = cleanSpeechText(kifuMoveText);
  playVoicevoxSpeech(cleanKifuText, 'kifu');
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
  window.updateWarlordBGM = updateWarlordBGM;
  window.playPieceSound = playPieceSound;
  window.playUiClickSound = playUiClickSound;
  window.playCheckSound = playCheckSound;
  window.playVictorySound = playVictorySound;
  window.triggerCutin = triggerCutin;
  window.launchFireworksCelebration = launchFireworksCelebration;
  window.setGuideVoiceGender = setGuideVoiceGender;
  window.stopGuideSpeech = stopGuideSpeech;
  window.toggleCardSpeech = toggleCardSpeech;
  window.cleanSpeechText = cleanSpeechText;
  window.VOICEVOX_CONFIG = VOICEVOX_CONFIG;
  window.playVoicevoxSpeech = playVoicevoxSpeech;
  window.speakKifuMoveVoicevox = speakKifuMoveVoicevox;
}