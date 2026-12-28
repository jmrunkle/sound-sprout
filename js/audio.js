const PHONEME_FALLBACKS = {
  short_a: "aah",
  short_e: "eh",
  short_i: "ih",
  short_o: "aw",
  short_u: "uh",
  m: "mmm",
  s: "sss",
  t: "t",
  p: "p",
  n: "nnn",
  k: "k",
  c: "k",
  d: "d",
  g: "g",
  b: "b",
  h: "hhh",
  r: "rrr",
  f: "fff",
  l: "lll",
  w: "w",
  j: "j",
  v: "vvv",
  y: "y",
  z: "zzz",
  qu: "kw",
  x: "ks"
};

const AUDIO_TIMEOUT_MS = 3500;
const SEQUENCE_GAP_MS = 400;

let selectedVoice = null;
let activePlaybackId = 0;
let activeAudio = null;
let muted = false;
let sfxEnabled = true;
let audioCtx = null;

const missingUrls = new Set();

function hasSpeech() {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

function getEnglishVoices() {
  if (!hasSpeech()) return [];
  const all = window.speechSynthesis.getVoices() || [];
  const en = all.filter((v) => /^en[-_]/i.test(v.lang));
  return en.length ? en : all;
}

function pickBestVoice() {
  const voices = getEnglishVoices();
  if (!voices.length) return;

  const preferredPatterns = [
    /Google US English/i,
    /Microsoft Aria.*Natural/i,
    /Microsoft Jenny.*Natural/i,
    /Samantha/i,
    /en[-_]US/i
  ];

  selectedVoice = null;
  for (const pattern of preferredPatterns) {
    const match = voices.find((v) => pattern.test(v.name) || pattern.test(v.lang));
    if (match) {
      selectedVoice = match;
      break;
    }
  }
  if (!selectedVoice) selectedVoice = voices[0];
}

if (hasSpeech()) {
  pickBestVoice();
  try {
    window.speechSynthesis.onvoiceschanged = pickBestVoice;
  } catch {
    // Ignore environments where onvoiceschanged is read-only.
  }
}

function getAudioContext() {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function unlock() {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  if (hasSpeech() && !selectedVoice) {
    pickBestVoice();
  }
}

function stopActiveAudio() {
  if (activeAudio) {
    try {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // Ignore media stop errors.
    }
    activeAudio = null;
  }
}

function stopAll() {
  activePlaybackId += 1;
  stopActiveAudio();
  if (hasSpeech()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors.
    }
  }
}

function wait(ms, playbackId) {
  return new Promise((resolve) => {
    if (playbackId !== activePlaybackId) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    if (playbackId !== activePlaybackId) {
      clearTimeout(timer);
      resolve();
    }
  });
}

function speakTts(text, rate, playbackId, timeoutMs = AUDIO_TIMEOUT_MS) {
  return new Promise((resolve) => {
    const cleaned = String(text || "").trim();
    if (muted || !cleaned || !hasSpeech() || playbackId !== activePlaybackId) {
      resolve(false);
      return;
    }
    if (!selectedVoice) pickBestVoice();

    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };

    const timer = setTimeout(() => finish(true), timeoutMs);

    try {
      const utter = new SpeechSynthesisUtterance(cleaned);
      if (selectedVoice) utter.voice = selectedVoice;
      utter.lang = "en-US";
      utter.rate = rate;
      utter.pitch = 1.05;
      utter.onend = () => finish(true);
      utter.onerror = () => finish(false);
      window.speechSynthesis.speak(utter);
    } catch {
      finish(false);
    }
  });
}

function playMp3(url, playbackId) {
  return new Promise((resolve) => {
    if (muted || playbackId !== activePlaybackId || missingUrls.has(url)) {
      resolve(false);
      return;
    }

    let settled = false;
    let audio = null;

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (activeAudio === audio) {
        activeAudio = null;
      }
      resolve(ok);
    };

    const timer = setTimeout(() => {
      if (audio) {
        try {
          audio.pause();
        } catch {
          // Ignore pause errors on timeout.
        }
      }
      finish(false);
    }, AUDIO_TIMEOUT_MS);

    try {
      audio = new Audio(url);
      audio.preload = "auto";
      activeAudio = audio;
      audio.onended = () => finish(true);
      audio.onerror = () => {
        missingUrls.add(url);
        finish(false);
      };
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch((err) => {
          // Only mark missing if the browser reported a media load/source issue,
          // not a transient autoplay restriction or user interruption.
          if (err && (err.name === "NotSupportedError" || err.name === "MEDIA_ERR_SRC_NOT_SUPPORTED")) {
            missingUrls.add(url);
          }
          finish(false);
        });
      }
    } catch {
      missingUrls.add(url);
      finish(false);
    }
  });
}

async function playPhonemeInternal(phonemeId, ttsFallback, rate, playbackId) {
  if (muted || playbackId !== activePlaybackId) return;
  const url = `audio/phonemes/${phonemeId}.mp3`;
  const played = await playMp3(url, playbackId);
  if (!played && playbackId === activePlaybackId && !muted) {
    const fallbackText = ttsFallback || PHONEME_FALLBACKS[phonemeId] || phonemeId;
    await speakTts(fallbackText, rate, playbackId);
  }
}

async function playPromptInternal(promptId, ttsText, rate, playbackId, timeoutMs = AUDIO_TIMEOUT_MS) {
  if (muted || playbackId !== activePlaybackId) return;
  const url = `audio/prompts/${promptId}.mp3`;
  const played = await playMp3(url, playbackId);
  if (!played && playbackId === activePlaybackId && !muted) {
    await speakTts(ttsText || promptId, rate, playbackId, timeoutMs);
  }
}

async function playWrongLetterCoaching(wrongSound, targetSound, opts = {}) {
  unlock();
  stopAll();
  const playbackId = activePlaybackId;
  const pauseMs = opts.pauseMs ?? 1200;
  const onTargetStart = opts.onTargetStart;

  if (muted || playbackId !== activePlaybackId) return;
  await playPromptInternal("nice_try_that_letter", "Nice try! That letter makes the sound", 0.94, playbackId, 5500);
  if (muted || playbackId !== activePlaybackId) return;
  await wait(150, playbackId);
  if (muted || playbackId !== activePlaybackId) return;
  await playPhonemeInternal(wrongSound.phonemeId, wrongSound.tts, 0.85, playbackId);
  if (muted || playbackId !== activePlaybackId) return;
  await wait(pauseMs, playbackId);
  if (muted || playbackId !== activePlaybackId) return;

  if (typeof onTargetStart === "function") {
    try {
      onTargetStart();
    } catch {
      // Never block coaching audio if UI callback throws.
    }
  }

  await playPromptInternal("which_letter_makes", "Which letter makes the sound", 0.94, playbackId, 5500);
  if (muted || playbackId !== activePlaybackId) return;
  await wait(150, playbackId);
  if (muted || playbackId !== activePlaybackId) return;
  await playPhonemeInternal(targetSound.phonemeId, targetSound.tts, 0.85, playbackId);
}

async function playWrongBlendCoaching(wrongWord, targetWord, opts = {}) {
  unlock();
  stopAll();
  const playbackId = activePlaybackId;
  const pauseMs = opts.pauseMs ?? 900;
  const { onWrongPhonemeStep, onTargetStart, onTargetPhonemeStep } = opts;

  const safeCall = (fn, arg) => {
    if (typeof fn === "function") {
      try {
        fn(arg);
      } catch {
        // Never break coaching audio if UI callback throws.
      }
    }
  };

  if (muted || playbackId !== activePlaybackId) return;
  await playPromptInternal(`that_is_${wrongWord.word}`, `That is ${wrongWord.word}`, 0.92, playbackId, 4500);
  if (muted || playbackId !== activePlaybackId) return;
  await wait(320, playbackId);

  for (let i = 0; i < wrongWord.phonemes.length; i += 1) {
    if (muted || playbackId !== activePlaybackId) {
      safeCall(onWrongPhonemeStep, -1);
      return;
    }
    safeCall(onWrongPhonemeStep, i);
    await playPhonemeInternal(wrongWord.phonemes[i], wrongWord.tts[i], 0.84, playbackId);
    if (i < wrongWord.phonemes.length - 1 && playbackId === activePlaybackId) {
      await wait(340, playbackId);
    }
  }
  safeCall(onWrongPhonemeStep, -1);

  if (muted || playbackId !== activePlaybackId) return;
  await wait(pauseMs, playbackId);
  if (muted || playbackId !== activePlaybackId) return;

  safeCall(onTargetStart);
  await playPromptInternal("which_image_is", "Which image is", 0.94, playbackId, 4500);
  if (muted || playbackId !== activePlaybackId) return;
  await wait(180, playbackId);

  for (let i = 0; i < targetWord.phonemes.length; i += 1) {
    if (muted || playbackId !== activePlaybackId) {
      safeCall(onTargetPhonemeStep, -1);
      return;
    }
    safeCall(onTargetPhonemeStep, i);
    await playPhonemeInternal(targetWord.phonemes[i], targetWord.tts[i], 0.84, playbackId);
    if (i < targetWord.phonemes.length - 1 && playbackId === activePlaybackId) {
      await wait(380, playbackId);
    }
  }
  safeCall(onTargetPhonemeStep, -1);
}

async function playPhoneme(phonemeId, ttsFallback, opts = {}) {
  unlock();
  const { interrupt = true, rate = 0.86 } = opts;
  if (interrupt) {
    stopAll();
  }
  const playbackId = activePlaybackId;
  await playPhonemeInternal(phonemeId, ttsFallback, rate, playbackId);
}

async function playPrompt(promptId, ttsText, opts = {}) {
  unlock();
  const { interrupt = true, rate = 0.88 } = opts;
  if (interrupt) {
    stopAll();
  }
  const playbackId = activePlaybackId;
  await playPromptInternal(promptId, ttsText, rate, playbackId);
}

async function playWord(word, opts = {}) {
  return playPrompt(word, word, { rate: 0.86, ...opts });
}

async function playPhonemeSequence(items, onStep) {
  unlock();
  stopAll();
  const playbackId = activePlaybackId;
  const safeStep = (idx) => {
    if (typeof onStep === "function") {
      try {
        onStep(idx);
      } catch {
        // Never break audio sequence if UI callback throws.
      }
    }
  };

  for (let i = 0; i < items.length; i += 1) {
    if (playbackId !== activePlaybackId) {
      safeStep(-1);
      return;
    }
    const item = items[i];
    const phonemeId = typeof item === "string" ? item : item.phonemeId;
    const tts = typeof item === "string" ? PHONEME_FALLBACKS[item] || item : item.tts;

    safeStep(i);
    if (muted) {
      await wait(450, playbackId);
    } else {
      await playPhonemeInternal(phonemeId, tts, 0.82, playbackId);
    }

    if (i < items.length - 1 && playbackId === activePlaybackId) {
      await wait(SEQUENCE_GAP_MS, playbackId);
    }
  }

  if (playbackId === activePlaybackId) {
    safeStep(-1);
  }
}

function playTone(ctx, freq, startOffset, duration, type = "sine", peakGain = 0.09, slideToFreq = null) {
  const start = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideToFreq) {
    osc.frequency.exponentialRampToValueAtTime(slideToFreq, start + duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function playSfx(type) {
  if (muted || !sfxEnabled) return;
  unlock();
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (type === "water") {
      // Soft ascending droplet plinks
      playTone(ctx, 520, 0.0, 0.12, "sine", 0.08, 760);
      playTone(ctx, 640, 0.08, 0.12, "sine", 0.08, 920);
      playTone(ctx, 780, 0.17, 0.14, "sine", 0.07, 1120);
    } else if (type === "bloom") {
      // Warm major arpeggio chime
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        playTone(ctx, freq, idx * 0.085, 0.36, "triangle", 0.09);
      });
    } else if (type === "step") {
      // Gentle wooden marimba pop
      playTone(ctx, 392, 0.0, 0.09, "triangle", 0.06, 460);
    } else if (type === "sun") {
      // Cheerful two-note twinkle
      playTone(ctx, 659.25, 0.0, 0.16, "sine", 0.08);
      playTone(ctx, 987.77, 0.11, 0.24, "sine", 0.08);
    } else if (type === "split") {
      // Crisp 3-note sparkle when paired letter splits into upper + lower
      playTone(ctx, 659.25, 0.0, 0.18, "triangle", 0.09);
      playTone(ctx, 830.61, 0.09, 0.2, "triangle", 0.09);
      playTone(ctx, 987.77, 0.18, 0.34, "sine", 0.1);
    } else if (type === "mastery") {
      // Warm celebratory flower-unlock fanfare
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
      notes.forEach((freq, idx) => {
        playTone(ctx, freq, idx * 0.08, idx === notes.length - 1 ? 0.55 : 0.3, "triangle", 0.1);
      });
      playTone(ctx, 1318.5, 0.36, 0.48, "sine", 0.07);
    }
  } catch {
    // Ignore audio context scheduling errors.
  }
}

function setMuted(value) {
  muted = Boolean(value);
  if (muted) stopAll();
}

function setSfxEnabled(value) {
  sfxEnabled = Boolean(value);
}

function isMuted() {
  return muted;
}

function isSfxEnabled() {
  return sfxEnabled;
}

async function checkAudio() {
  unlock();
  const ttsOk = hasSpeech();
  let mp3Ok = false;

  try {
    const res = await fetch("audio/phonemes/m.mp3", { method: "GET", cache: "no-store" });
    mp3Ok = res.ok;
    if (mp3Ok) {
      missingUrls.delete("audio/phonemes/m.mp3");
    }
  } catch {
    mp3Ok = false;
  }

  if (!muted) {
    playSfx("sun");
    setTimeout(() => {
      playPhoneme("m", "mmm", { interrupt: true });
    }, 180);
  }

  return { mp3Ok, ttsOk, muted };
}

export const AudioEngine = {
  unlock,
  stopAll,
  playPhoneme,
  playPrompt,
  playWord,
  playPhonemeSequence,
  playWrongLetterCoaching,
  playWrongBlendCoaching,
  playSfx,
  setMuted,
  setSfxEnabled,
  isMuted,
  isSfxEnabled,
  checkAudio,
  PHONEME_FALLBACKS
};

export default AudioEngine;
