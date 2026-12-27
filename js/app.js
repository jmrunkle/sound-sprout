import { AudioEngine } from "./audio.js";
import { startSoundHunt, startOralBlend, startWordSlider } from "./modes.js";
import { getFlowerMeta, renderFlowerSvg } from "./flowers.js";
import * as Mastery from "./mastery.js";

const STORAGE_KEY = "sound_sprout_progress_v1";
const FLOWER_COLORS = ["#F4C430", "#E57373", "#5DA9E9", "#BA68C8", "#FF8A65"];

function createDefaultState() {
  return {
    activeStage: 0, // 0: seed, 1: sprout, 2: bud, 3: bloom -> stored in bloomedFlowers
    bloomedFlowers: [],
    letterMastery: {},
    progression: {
      inProgressIds: [],
      targetSize: Mastery.INITIAL_WORKING_SET,
      recentHuntResults: []
    },
    stats: {
      huntCorrect: 0,
      blendCorrect: 0,
      sliderCorrect: 0,
      soundCounts: {}
    },
    settings: {
      huntChoices: 3,
      muted: false,
      sfx: true
    }
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    const letterMastery = {};
    if (parsed.letterMastery && typeof parsed.letterMastery === "object") {
      for (const [id, entry] of Object.entries(parsed.letterMastery)) {
        letterMastery[id] = Mastery.normalizeLetterProgress(entry);
      }
    }
    const recentHuntResults = Array.isArray(parsed.progression?.recentHuntResults)
      ? parsed.progression.recentHuntResults.map(Boolean).slice(-Mastery.RECENT_WINDOW)
      : [];
    const inProgressIds = Array.isArray(parsed.progression?.inProgressIds)
      ? parsed.progression.inProgressIds.filter((id) => typeof id === "string")
      : [];
    const targetSize = Mastery.computeTargetWorkingSize(recentHuntResults);
    return {
      activeStage: Number.isInteger(parsed.activeStage)
        ? Math.max(0, Math.min(2, parsed.activeStage))
        : def.activeStage,
      bloomedFlowers: Array.isArray(parsed.bloomedFlowers) ? parsed.bloomedFlowers : [],
      letterMastery,
      progression: {
        inProgressIds,
        targetSize,
        recentHuntResults
      },
      stats: {
        huntCorrect: Number(parsed.stats?.huntCorrect) || 0,
        blendCorrect: Number(parsed.stats?.blendCorrect) || 0,
        sliderCorrect: Number(parsed.stats?.sliderCorrect) || 0,
        soundCounts:
          parsed.stats?.soundCounts && typeof parsed.stats.soundCounts === "object"
            ? parsed.stats.soundCounts
            : {}
      },
      settings: {
        huntChoices: parsed.settings?.huntChoices === 2 ? 2 : 3,
        muted: Boolean(parsed.settings?.muted),
        sfx: parsed.settings?.sfx !== false
      }
    };
  } catch {
    return createDefaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}

/* Shared Inline SVG Builders */
function renderPlantSvg(stage = 0, petalColor = "#F4C430") {
  if (stage <= 0) {
    // Stage 0: Seed nestled in soil
    return `<svg viewBox="0 0 80 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="40" cy="84" rx="26" ry="8" fill="#5C4033" opacity="0.22"/>
      <ellipse cx="40" cy="76" rx="11" ry="14" transform="rotate(-18 40 76)" fill="#8D6E63" stroke="#5C4033" stroke-width="3"/>
      <path d="M36 69 Q42 74 44 82" stroke="#F4FAF3" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.55"/>
    </svg>`;
  }
  if (stage === 1) {
    // Stage 1: Tender green sprout
    return `<svg viewBox="0 0 80 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M40 88 Q40 68 40 56" stroke="#388E3C" stroke-width="5.5" stroke-linecap="round" fill="none"/>
      <path d="M40 64 C24 64 16 52 18 40 C30 39 40 49 40 64 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M40 60 C56 60 64 48 62 36 C50 35 40 45 40 60 Z" fill="#66BB6A" stroke="#388E3C" stroke-width="2.2" stroke-linejoin="round"/>
    </svg>`;
  }
  if (stage === 2) {
    // Stage 2: Leafy stem with emerging bud
    return `<svg viewBox="0 0 80 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M40 88 Q40 60 40 36" stroke="#388E3C" stroke-width="6" stroke-linecap="round" fill="none"/>
      <path d="M40 68 C22 68 14 55 16 44 C29 43 40 53 40 68 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M40 62 C58 62 66 49 64 38 C51 37 40 47 40 62 Z" fill="#66BB6A" stroke="#388E3C" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M29 36 C28 20 35 12 40 12 C45 12 52 20 51 36 C48 43 32 43 29 36 Z" fill="${petalColor}" stroke="#5C4033" stroke-width="2.5"/>
      <path d="M28 37 Q40 44 52 37 Q46 47 40 46 Q34 47 28 37 Z" fill="#4CAF50"/>
    </svg>`;
  }
  // Stage 3: Smiling blooming flower
  return `<svg viewBox="0 0 80 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M40 88 Q40 62 40 44" stroke="#388E3C" stroke-width="6.5" stroke-linecap="round" fill="none"/>
    <path d="M40 72 C22 72 15 60 17 50 C29 49 40 58 40 72 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M40 66 C58 66 65 54 63 44 C51 43 40 52 40 66 Z" fill="#66BB6A" stroke="#388E3C" stroke-width="2.2" stroke-linejoin="round"/>
    <g fill="${petalColor}" stroke="#5C4033" stroke-width="2">
      <circle cx="40" cy="14" r="10.5"/>
      <circle cx="56" cy="24" r="10.5"/>
      <circle cx="54" cy="41" r="10.5"/>
      <circle cx="26" cy="41" r="10.5"/>
      <circle cx="24" cy="24" r="10.5"/>
    </g>
    <circle cx="40" cy="29" r="12.5" fill="#FFF3C4" stroke="#5C4033" stroke-width="2.2"/>
    <circle cx="35.5" cy="27" r="1.9" fill="#5C4033"/>
    <circle cx="44.5" cy="27" r="1.9" fill="#5C4033"/>
    <path d="M35.5 32 Q40 36 44.5 32" stroke="#5C4033" stroke-width="2" fill="none" stroke-linecap="round"/>
  </svg>`;
}

function renderSunSvg() {
  return `<svg viewBox="0 0 96 96" width="84" height="84" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g stroke="#F4C430" stroke-width="6.5" stroke-linecap="round">
      <line x1="48" y1="6" x2="48" y2="17"/>
      <line x1="48" y1="79" x2="48" y2="90"/>
      <line x1="6" y1="48" x2="17" y2="48"/>
      <line x1="79" y1="48" x2="90" y2="48"/>
      <line x1="18" y1="18" x2="26" y2="26"/>
      <line x1="70" y1="70" x2="78" y2="78"/>
      <line x1="78" y1="18" x2="70" y2="26"/>
      <line x1="26" y1="70" x2="18" y2="78"/>
    </g>
    <circle cx="48" cy="48" r="24" fill="#F4C430" stroke="#5C4033" stroke-width="3"/>
    <circle cx="39" cy="44" r="3.2" fill="#5C4033"/>
    <circle cx="57" cy="44" r="3.2" fill="#5C4033"/>
    <circle cx="34" cy="52" r="3.5" fill="#E57373" opacity="0.45"/>
    <circle cx="62" cy="52" r="3.5" fill="#E57373" opacity="0.45"/>
    <path d="M38 54 Q48 63 58 54" stroke="#5C4033" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`;
}

function renderHomeSvg() {
  return `<svg viewBox="0 0 64 64" width="52" height="52" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M10 30 L32 10 L54 30" fill="none" stroke="#4CAF50" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="17" y="29" width="30" height="24" rx="5" fill="#FFF3C4" stroke="#5C4033" stroke-width="3.5"/>
    <path d="M32 51 Q32 42 32 39" stroke="#388E3C" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M32 42 C25 42 22 36 24 32 C29 32 32 36 32 42 Z" fill="#4CAF50"/>
    <path d="M32 40 C39 40 42 34 40 30 C35 30 32 34 32 40 Z" fill="#66BB6A"/>
  </svg>`;
}

function renderSpeakerSvg() {
  return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M12 24 H23 L37 12 V52 L23 40 H12 Z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    <path d="M44 23 Q52 32 44 41" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
    <path d="M51 15 Q63 32 51 49" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
  </svg>`;
}

function renderWateringCanSvg() {
  return `<svg viewBox="0 0 110 90" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M72 34 C94 26 102 52 78 60" fill="none" stroke="#5C4033" stroke-width="7" stroke-linecap="round"/>
    <path d="M72 34 C92 28 98 50 78 58" fill="none" stroke="#5DA9E9" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M34 52 L14 36 L10 43 L30 62 Z" fill="#5DA9E9" stroke="#5C4033" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="12" cy="40" rx="5" ry="9" transform="rotate(-38 12 40)" fill="#F4C430" stroke="#5C4033" stroke-width="2.5"/>
    <rect x="32" y="28" width="44" height="40" rx="10" fill="#5DA9E9" stroke="#5C4033" stroke-width="3.5"/>
    <circle cx="54" cy="48" r="9" fill="#F4C430" opacity="0.9"/>
  </svg>`;
}

function renderModeTileSvg(mode) {
  // Paired letters -> lowercase/uppercase split icon on Sound Hunt tile
  if (mode === "hunt") {
    return `<svg viewBox="0 0 180 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="12" y="22" width="96" height="96" rx="22" fill="#FFFFFF" stroke="#5DA9E9" stroke-width="6"/>
      <text x="60" y="88" text-anchor="middle" font-family="Andika, Century Gothic, Trebuchet MS, sans-serif" font-size="48" font-weight="700" fill="#5C4033">M m</text>
      <circle cx="136" cy="68" r="30" fill="#5DA9E9" stroke="#FFFFFF" stroke-width="5"/>
      <path d="M123 62 H130 L138 54 V82 L130 74 H123 Z" fill="#FFFFFF"/>
      <path d="M144 61 Q150 68 144 75" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
    </svg>`;
  }
  if (mode === "blend") {
    // 3 sound dots flowing into a cute picture card (cat)
    return `<svg viewBox="0 0 180 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="28" cy="70" r="11" fill="#F4C430" stroke="#5C4033" stroke-width="3"/>
      <circle cx="54" cy="70" r="11" fill="#4CAF50" stroke="#5C4033" stroke-width="3"/>
      <circle cx="80" cy="70" r="11" fill="#5DA9E9" stroke="#5C4033" stroke-width="3"/>
      <path d="M95 70 L107 70" stroke="#5C4033" stroke-width="4" stroke-linecap="round"/>
      <rect x="108" y="22" width="60" height="96" rx="20" fill="#FFFFFF" stroke="#F4C430" stroke-width="6"/>
      <polygon points="122,60 119,40 135,51" fill="#F4C430" stroke="#5C4033" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="154,60 157,40 141,51" fill="#F4C430" stroke="#5C4033" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="138" cy="72" r="20" fill="#F4C430" stroke="#5C4033" stroke-width="2.5"/>
      <circle cx="131" cy="69" r="2.8" fill="#5C4033"/>
      <circle cx="145" cy="69" r="2.8" fill="#5C4033"/>
      <polygon points="134,75 142,75 138,79" fill="#E57373"/>
    </svg>`;
  }
  // Word Slider: 3 stepping stone bubbles + ladybug gliding underneath
  return `<svg viewBox="0 0 180 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <line x1="34" y1="48" x2="146" y2="48" stroke="#C8E6C9" stroke-width="10" stroke-linecap="round"/>
    <circle cx="38" cy="48" r="22" fill="#FFF3C4" stroke="#4CAF50" stroke-width="5"/>
    <circle cx="90" cy="48" r="22" fill="#FFFFFF" stroke="#C8E6C9" stroke-width="5"/>
    <circle cx="142" cy="48" r="22" fill="#FFFFFF" stroke="#C8E6C9" stroke-width="5"/>
    <text x="38" y="59" text-anchor="middle" font-family="Andika, Century Gothic, Trebuchet MS, sans-serif" font-size="30" font-weight="700" fill="#5C4033">s</text>
    <text x="90" y="59" text-anchor="middle" font-family="Andika, Century Gothic, Trebuchet MS, sans-serif" font-size="30" font-weight="700" fill="#5C4033">a</text>
    <text x="142" y="59" text-anchor="middle" font-family="Andika, Century Gothic, Trebuchet MS, sans-serif" font-size="30" font-weight="700" fill="#5C4033">t</text>
    <rect x="24" y="96" width="132" height="14" rx="7" fill="#E5F0E3" stroke="#C8E6C9" stroke-width="3"/>
    <path d="M98 92 L112 103 L98 114" fill="none" stroke="#5C4033" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.5"/>
    <circle cx="52" cy="103" r="23" fill="#FFFFFF" stroke="#E57373" stroke-width="4"/>
    <path d="M40 97 L34 93 M39 105 L32 105 M40 112 L34 116 M64 97 L70 93 M65 105 L72 105 M64 112 L70 116" stroke="#5C4033" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M48 92 Q44 85 39 88 M56 92 Q60 85 65 88" stroke="#5C4033" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <ellipse cx="52" cy="104" rx="11.5" ry="12.5" fill="#E57373" stroke="#5C4033" stroke-width="2.2"/>
    <path d="M42.5 98 Q52 91 61.5 98 A11.5 12.5 0 0 0 42.5 98 Z" fill="#5C4033"/>
    <circle cx="49" cy="95" r="1.4" fill="#F4FAF3"/>
    <circle cx="55" cy="95" r="1.4" fill="#F4FAF3"/>
    <line x1="52" y1="97" x2="52" y2="116" stroke="#5C4033" stroke-width="2"/>
    <circle cx="47" cy="104" r="2.2" fill="#5C4033"/>
    <circle cx="57" cy="104" r="2.2" fill="#5C4033"/>
    <circle cx="48" cy="111" r="1.9" fill="#5C4033"/>
    <circle cx="56" cy="111" r="1.9" fill="#5C4033"/>
  </svg>`;
}

/* App State */
let data = { groups: [], sounds: [], words: [] };
let state = loadState();
let currentView = "hub";
let activeCleanup = null;
let resetArmedTimer = null;
let resetArmed = false;

const topLeft = document.getElementById("topLeft");
const topCenter = document.getElementById("topCenter");
const stage = document.getElementById("stage");
const celebrationLayer = document.getElementById("celebrationLayer");
const parentModal = document.getElementById("parentModal");

function syncAudioSettings() {
  AudioEngine.setMuted(state.settings.muted);
  AudioEngine.setSfxEnabled(state.settings.sfx);
}

function syncProgression() {
  if (!data.sounds.length) return;
  state.progression.targetSize = Mastery.computeTargetWorkingSize(
    state.progression.recentHuntResults
  );
  state.progression.inProgressIds = Mastery.syncInProgressSet(
    data.sounds,
    state.letterMastery,
    state.progression.inProgressIds,
    state.progression.targetSize
  );
}

function getIntroducedLetterSet() {
  const introduced = new Set(state.progression.inProgressIds);
  for (const s of data.sounds) {
    if (s.group === "group1") introduced.add(s.id); // Keep starter CVC words unlocked day 1
    if (Mastery.getLetterProgress(state.letterMastery, s.id).mastered) {
      introduced.add(s.id);
    }
  }
  return introduced;
}

function getActiveSounds() {
  const activeSet = new Set(state.progression.inProgressIds);
  return data.sounds.filter((s) => activeSet.has(s.id));
}

function getActiveOralWords() {
  const introduced = getIntroducedLetterSet();
  return data.words.filter(
    (w) => w.oralBlend && w.svg && w.letters.every((ltr) => introduced.has(ltr))
  );
}

function getActiveSliderWords() {
  const introduced = getIntroducedLetterSet();
  return data.words.filter((w) => w.slider && w.letters.every((ltr) => introduced.has(ltr)));
}

function getMasteredCount() {
  return data.sounds.filter((s) => Mastery.getLetterProgress(state.letterMastery, s.id).mastered).length;
}

function recordSoundAttempt(soundId, form, passed, direction = "p2l") {
  const prev = Mastery.getLetterProgress(state.letterMastery, soundId);
  const result = Mastery.recordAttempt(prev, form, passed, Date.now(), direction);
  state.letterMastery[soundId] = result.progress;
  state.progression.recentHuntResults = [
    ...state.progression.recentHuntResults,
    Boolean(passed)
  ].slice(-Mastery.RECENT_WINDOW);
  syncProgression();
  saveState();
  return result;
}

function showBloomToast(color) {
  const toast = document.createElement("div");
  toast.className = "bloom-toast";
  toast.innerHTML = renderPlantSvg(3, color);
  celebrationLayer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 1650);
}

function celebrateLetterSplit(sound) {
  const toast = document.createElement("div");
  toast.className = "split-toast";
  toast.innerHTML = `
    <div class="split-pair-stage">
      <span class="split-chip split-left">${sound.upper}</span>
      <span class="split-sprout">${renderPlantSvg(1)}</span>
      <span class="split-chip split-right">${sound.lower}</span>
    </div>
  `;
  celebrationLayer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 1950);
}

function celebrateLetterMastery(sound) {
  const meta = getFlowerMeta(sound.id);
  const confettiColors = ["#F4C430", "#E57373", "#5DA9E9", "#4CAF50", "#BA68C8", "#FF8A65", meta.color];
  const petals = Array.from({ length: 18 }, (_, i) => {
    const left = Math.round((i / 18) * 100 + (i % 3) * 2);
    const delay = (i * 0.08).toFixed(2);
    const dur = (1.9 + (i % 4) * 0.35).toFixed(2);
    const color = confettiColors[i % confettiColors.length];
    return `<span class="confetti-petal" style="left:${left}%;background:${color};animation-delay:${delay}s;animation-duration:${dur}s;"></span>`;
  }).join("");

  const overlay = document.createElement("div");
  overlay.className = "mastery-overlay";
  overlay.innerHTML = `
    <div class="confetti-field" aria-hidden="true">${petals}</div>
    <div class="mastery-card">
      <div class="mastery-sunburst" aria-hidden="true"></div>
      <div class="mastery-flower">${renderFlowerSvg(sound.id)}</div>
      <div class="mastery-letter-pill">
        <span>${sound.upper}</span>
        <span>${sound.lower}</span>
      </div>
    </div>
  `;
  celebrationLayer.appendChild(overlay);

  let closed = false;
  const dismiss = () => {
    if (closed) return;
    closed = true;
    overlay.classList.add("fade-out");
    setTimeout(() => overlay.remove(), 260);
  };

  setTimeout(() => {
    overlay.style.pointerEvents = "auto";
    overlay.addEventListener("click", dismiss, { once: true });
  }, 850);

  setTimeout(dismiss, 2750);
}

function updateTopBar(popPlant = false, flashBloom = false) {
  if (currentView === "hub") {
    topLeft.innerHTML = `
      <button type="button" class="sun-btn" id="btnSun" aria-label="Sun">
        ${renderSunSvg()}
      </button>
    `;
    const btnSun = document.getElementById("btnSun");
    btnSun.addEventListener("click", () => {
      AudioEngine.playSfx("sun");
      btnSun.classList.remove("twinkle");
      void btnSun.offsetWidth;
      btnSun.classList.add("twinkle");
    });

    topCenter.innerHTML = "";
    return;
  }

  topLeft.innerHTML = `
    <button type="button" class="home-btn" id="btnHome" aria-label="Garden Hub">
      ${renderHomeSvg()}
    </button>
  `;
  document.getElementById("btnHome").addEventListener("click", () => {
    AudioEngine.playSfx("step");
    navigate("hub");
  });

  const displayStage = flashBloom ? 3 : state.activeStage;
  const nextColor = FLOWER_COLORS[state.bloomedFlowers.length % FLOWER_COLORS.length];
  topCenter.innerHTML = `
    <div class="mini-progress-pill">
      <div class="mini-stage-plant ${popPlant ? "grow-pop" : ""}" id="miniStagePlant">
        ${renderPlantSvg(displayStage, nextColor)}
      </div>
      <div class="stage-dots" aria-hidden="true">
        ${[0, 1, 2]
          .map((i) => {
            const cls = flashBloom
              ? "stage-dot filled bloom"
              : i < state.activeStage
                ? "stage-dot filled"
                : "stage-dot";
            return `<span class="${cls}"></span>`;
          })
          .join("")}
      </div>
      <div class="bloom-counter-badge" aria-label="Flowers bloomed">
        <span>🌼</span>
        <span>${state.bloomedFlowers.length}</span>
      </div>
    </div>
  `;
}

function awardGrowth(modeKey, itemKey, opts = {}) {
  const { suppressBloomToast = false } = opts;
  if (modeKey === "hunt") state.stats.huntCorrect += 1;
  if (modeKey === "blend") state.stats.blendCorrect += 1;
  if (modeKey === "slider") state.stats.sliderCorrect += 1;
  if (itemKey) {
    state.stats.soundCounts[itemKey] = (state.stats.soundCounts[itemKey] || 0) + 1;
  }

  const nextStage = state.activeStage + 1;
  if (nextStage >= 3) {
    const color = FLOWER_COLORS[state.bloomedFlowers.length % FLOWER_COLORS.length];
    state.bloomedFlowers.push({ color, ts: Date.now() });
    state.activeStage = 0;
    saveState();
    updateTopBar(true, true);
    if (!suppressBloomToast) showBloomToast(color);
    setTimeout(() => {
      if (currentView !== "hub") updateTopBar(false, false);
    }, 1500);
  } else {
    state.activeStage = nextStage;
    saveState();
    updateTopBar(true, false);
  }
}

function renderPotSvg(label = "", isUnlocked = false) {
  const rimFill = isUnlocked ? "#D8835E" : "#C9A793";
  const bodyFill = isUnlocked ? "#C56F4B" : "#B7927C";
  const soilFill = isUnlocked ? "#5C4033" : "#7D5A4A";
  const textHtml = label
    ? `<text x="40" y="30" text-anchor="middle" font-family="Andika, Century Gothic, Trebuchet MS, sans-serif" font-size="16" font-weight="700" fill="#FFFDF6">${label}</text>`
    : "";
  return `<svg viewBox="0 0 80 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse cx="40" cy="8" rx="30" ry="5" fill="${soilFill}" />
    <path d="M13 13 L67 13 L60 35 Q59 38 55 38 L25 38 Q21 38 20 35 Z" fill="${bodyFill}" stroke="#5C4033" stroke-width="2.4" stroke-linejoin="round" />
    <rect x="8" y="6" width="64" height="9" rx="4.5" fill="${rimFill}" stroke="#5C4033" stroke-width="2.4" />
    <path d="M15 9.5 H65" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity="0.28" />
    ${textHtml}
  </svg>`;
}

function renderHub() {
  const masteredSounds = data.sounds
    .filter((s) => Mastery.getLetterProgress(state.letterMastery, s.id).mastered)
    .sort((a, b) => {
      const ta = state.letterMastery[a.id]?.unlockedAt || 0;
      const tb = state.letterMastery[b.id]?.unlockedAt || 0;
      return ta - tb;
    });
  const inProgressSounds = state.progression.inProgressIds
    .map((id) => data.sounds.find((s) => s.id === id))
    .filter((s) => s && !Mastery.getLetterProgress(state.letterMastery, s.id).mastered);
  const activeColor = FLOWER_COLORS[state.bloomedFlowers.length % FLOWER_COLORS.length];
  const masteredTotal = masteredSounds.length;

  const gardenItemsHtml = masteredSounds.length || inProgressSounds.length
    ? [
        ...masteredSounds.map(
          (s) => `
          <button
            type="button"
            class="garden-pot-slot garden-flower-btn flower-sway"
            data-sound-id="${s.id}"
            aria-label="${s.upper} ${s.lower} ${getFlowerMeta(s.id).name}"
          >
            <span class="pot-plant">${renderFlowerSvg(s.id)}</span>
            <span class="pot-base">${renderPotSvg(s.lower, true)}</span>
          </button>`
        ),
        ...inProgressSounds.map((s) => {
          const p = Mastery.getLetterProgress(state.letterMastery, s.id);
          const stageNum =
            p.phase === "split" ? 2 : p.pairedStreakP2L + p.pairedStreakL2P > 0 ? 1 : 0;
          return `<div class="garden-pot-slot is-growing" aria-hidden="true">
            <span class="pot-plant">${renderPlantSvg(stageNum, getFlowerMeta(s.id).color)}</span>
            <span class="pot-base">${renderPotSvg("", false)}</span>
          </div>`;
        })
      ].join("")
    : `<div class="garden-pot-slot is-growing">
        <span class="pot-plant">${renderPlantSvg(state.activeStage, activeColor)}</span>
        <span class="pot-base">${renderPotSvg("", false)}</span>
      </div>`;

  stage.innerHTML = `
    <div class="hub-view">
      <div class="mode-tiles">
        <button type="button" class="mode-tile tile-hunt" data-mode="hunt" aria-label="Sound Hunt">
          ${renderModeTileSvg("hunt")}
        </button>
        <button type="button" class="mode-tile tile-blend" data-mode="blend" aria-label="Oral Blend">
          ${renderModeTileSvg("blend")}
        </button>
        <button type="button" class="mode-tile tile-slider" data-mode="slider" aria-label="Word Slider">
          ${renderModeTileSvg("slider")}
        </button>
      </div>

      <div class="garden-bed" aria-label="Garden">
        <div class="garden-header">
          <div class="garden-count-pill" aria-label="${masteredTotal} of ${data.sounds.length} flowers unlocked">
            <span>🌸</span>
            <span>${masteredTotal}/${data.sounds.length}</span>
          </div>
        </div>
        <div class="garden-pots">
          ${gardenItemsHtml}
        </div>
        <div class="garden-soil"></div>
      </div>
    </div>
  `;

  stage.querySelectorAll(".mode-tile").forEach((btn) => {
    btn.addEventListener("click", () => {
      AudioEngine.unlock();
      AudioEngine.playSfx("step");
      navigate(btn.dataset.mode);
    });
  });

  stage.querySelectorAll(".garden-flower-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sound = data.sounds.find((s) => s.id === btn.dataset.soundId);
      if (!sound) return;
      AudioEngine.unlock();
      AudioEngine.playPhoneme(sound.phonemeId, sound.tts);
      btn.classList.remove("flower-pop");
      void btn.offsetWidth;
      btn.classList.add("flower-pop");
    });
  });
}

function createModeContext() {
  return {
    audio: AudioEngine,
    mastery: Mastery,
    allSounds: data.sounds,
    allWords: data.words,
    getActiveSounds,
    getActiveOralWords,
    getActiveSliderWords,
    getInProgressIds: () => state.progression.inProgressIds.slice(),
    getLetterMastery: () => state.letterMastery,
    recordSoundAttempt,
    celebrateLetterSplit,
    celebrateLetterMastery,
    getHuntChoices: () => state.settings.huntChoices,
    awardGrowth,
    svgs: {
      speaker: renderSpeakerSvg,
      wateringCan: renderWateringCanSvg,
      flower: renderFlowerSvg
    }
  };
}

function navigate(view) {
  if (typeof activeCleanup === "function") {
    activeCleanup();
    activeCleanup = null;
  }
  currentView = view;
  updateTopBar();

  if (view === "hub") {
    renderHub();
  } else if (view === "hunt") {
    activeCleanup = startSoundHunt(stage, createModeContext());
  } else if (view === "blend") {
    activeCleanup = startOralBlend(stage, createModeContext());
  } else if (view === "slider") {
    activeCleanup = startWordSlider(stage, createModeContext());
  }
}

/* Parent Corner Modal */
function renderRecentDots(recentAttempts) {
  if (!recentAttempts || !recentAttempts.length) return "";
  return `<div class="recent-dots" aria-hidden="true">${recentAttempts
    .slice(-5)
    .map((ok) => `<span class="recent-dot ${ok ? "ok" : "miss"}"></span>`)
    .join("")}</div>`;
}

function renderParentModal() {
  const statsEl = document.getElementById("parentStats");
  const stripEl = document.getElementById("parentGardenStrip");
  const inProgressEl = document.getElementById("parentInProgress");
  const paceEl = document.getElementById("parentPaceSummary");
  const muteBtn = document.getElementById("btnToggleMute");
  const sfxBtn = document.getElementById("btnToggleSfx");

  const masteredCount = getMasteredCount();
  const inProgressSet = new Set(state.progression.inProgressIds);
  const recentWindow = state.progression.recentHuntResults.slice(-Mastery.RECENT_WINDOW);
  const recentPasses = recentWindow.filter(Boolean).length;
  const recentText = recentWindow.length ? `${recentPasses}/${recentWindow.length}` : "—";

  statsEl.innerHTML = `
    <div class="stat-box">
      <div class="stat-num">${masteredCount}/${data.sounds.length}</div>
      <div class="stat-label">Flowers</div>
    </div>
    <div class="stat-box">
      <div class="stat-num">${state.progression.inProgressIds.length}</div>
      <div class="stat-label">In Progress</div>
    </div>
    <div class="stat-box">
      <div class="stat-num">${recentText}</div>
      <div class="stat-label">Last 10</div>
    </div>
    <div class="stat-box">
      <div class="stat-num">${state.stats.blendCorrect + state.stats.sliderCorrect}</div>
      <div class="stat-label">Words</div>
    </div>
  `;

  stripEl.className = "mastery-grid";
  stripEl.innerHTML = data.sounds
    .map((s) => {
      const p = Mastery.getLetterProgress(state.letterMastery, s.id);
      const isInProgress = inProgressSet.has(s.id);
      const activeCls = isInProgress ? " is-active" : "";
      const flower = getFlowerMeta(s.id);
      const recentMeta =
        p.attempts > 0
          ? `<div class="mastery-cell-attempts">${p.passes}/${p.attempts} ok</div>${renderRecentDots(p.recentAttempts)}`
          : `<div class="mastery-cell-meta muted">Not attempted</div>`;

      if (p.mastered) {
        return `<div class="mastery-cell is-mastered${p.needsRelearning ? " is-relearning" : ""}${activeCls}" title="${flower.name}">
          <div class="mastery-cell-flower">${renderFlowerSvg(s.id)}</div>
          <div class="mastery-cell-label">${s.upper} ${s.lower}</div>
          <div class="mastery-cell-meta">${p.needsRelearning ? `Review ${p.relearnStreak}/${Mastery.RELEARN_TARGET}` : flower.name}</div>
          ${recentMeta}
        </div>`;
      }
      if (p.phase === "split") {
        return `<div class="mastery-cell is-split${activeCls}">
          <div class="mastery-cell-label">${s.upper} ${s.lower}</div>
          <div class="mastery-cell-split-badges">
            <span class="mini-badge ${p.upperMastered ? "done" : "upper"}">${s.upper} ${p.upperStreakP2L}/${Mastery.SPLIT_TARGET}·${p.upperStreakL2P}/${Mastery.SPLIT_TARGET}</span>
            <span class="mini-badge lower">${s.lower} ${p.lowerStreakP2L}/${Mastery.SPLIT_TARGET}·${p.lowerStreakL2P}/${Mastery.SPLIT_TARGET}</span>
          </div>
          ${recentMeta}
        </div>`;
      }
      return `<div class="mastery-cell is-paired${activeCls}">
        <div class="mastery-cell-label">${s.upper} ${s.lower}</div>
        <div class="mastery-cell-meta">${p.attempts > 0 ? `👂${p.pairedStreakP2L}/${Mastery.PAIRED_TARGET} 👁${p.pairedStreakL2P}/${Mastery.PAIRED_TARGET}` : isInProgress ? "New · In Progress" : "Waiting"}</div>
        ${recentMeta}
      </div>`;
    })
    .join("");

  // In Progress Set chips
  const inProgressSounds = state.progression.inProgressIds
    .map((id) => data.sounds.find((s) => s.id === id))
    .filter(Boolean);

  if (inProgressSounds.length) {
    inProgressEl.innerHTML = inProgressSounds
      .map((s) => {
        const p = Mastery.getLetterProgress(state.letterMastery, s.id);
        let status = `👂${p.pairedStreakP2L}/${Mastery.PAIRED_TARGET} · 👁${p.pairedStreakL2P}/${Mastery.PAIRED_TARGET}`;
        let chipCls = "in-progress-chip";
        if (p.needsRelearning) {
          status = `Re-learn ${p.relearnStreak}/${Mastery.RELEARN_TARGET}`;
          chipCls += " relearning";
        } else if (p.phase === "split") {
          status = `${s.upper} ${p.upperStreakP2L}/${Mastery.SPLIT_TARGET}·${p.upperStreakL2P}/${Mastery.SPLIT_TARGET} | ${s.lower} ${p.lowerStreakP2L}/${Mastery.SPLIT_TARGET}·${p.lowerStreakL2P}/${Mastery.SPLIT_TARGET}`;
          chipCls += " split";
        }
        const attemptsText = p.attempts > 0 ? `${p.passes}/${p.attempts}` : "New";
        return `
          <div class="${chipCls}">
            <span class="ipc-letter">${s.upper} ${s.lower}</span>
            <span class="ipc-meta">${status} · ${attemptsText}</span>
          </div>
        `;
      })
      .join("");
  } else {
    inProgressEl.innerHTML = `<span class="panel-hint" style="margin:0;">All 26 sounds mastered! Reviewing mastered letters.</span>`;
  }

  const pct = recentWindow.length ? Math.round((recentPasses / recentWindow.length) * 100) : null;
  if (recentWindow.length < Mastery.RECENT_WINDOW) {
    paceEl.textContent = `Target set size: ${state.progression.targetSize} sounds (auto-adjusts 2–4 after 10 tries · ${recentWindow.length}/10 so far). Mix: ~80% in-progress / ~20% review.`;
  } else {
    paceEl.textContent = `Last 10 pass rate: ${pct}% → target set size ${state.progression.targetSize} (≥60% = 4, 40–59% = 3, <40% = 2). Mix: ~80% in-progress / ~20% review.`;
  }

  document.querySelectorAll("#parentChoiceToggle .seg-btn").forEach((btn) => {
    const count = Number(btn.dataset.choices);
    btn.classList.toggle("active", state.settings.huntChoices === count);
    btn.onclick = () => {
      state.settings.huntChoices = count;
      saveState();
      renderParentModal();
      if (currentView === "hunt") navigate("hunt");
    };
  });

  muteBtn.textContent = state.settings.muted ? "Mute All: On" : "Mute All: Off";
  muteBtn.classList.toggle("muted-on", state.settings.muted);
  sfxBtn.textContent = state.settings.sfx ? "Garden Chimes: On" : "Garden Chimes: Off";
  sfxBtn.classList.toggle("active", state.settings.sfx);
}

function openParentModal() {
  renderParentModal();
  document.getElementById("audioStatus").textContent = "";
  parentModal.classList.remove("hidden");
}

function closeParentModal() {
  parentModal.classList.add("hidden");
  resetArmed = false;
  clearTimeout(resetArmedTimer);
  const resetBtn = document.getElementById("btnResetGarden");
  resetBtn.classList.remove("armed");
  resetBtn.textContent = "Reset Garden";
}

function wireParentControls() {
  document.getElementById("btnParentCorner").addEventListener("click", openParentModal);
  document.getElementById("btnCloseParent").addEventListener("click", closeParentModal);
  parentModal.addEventListener("click", (e) => {
    if (e.target === parentModal) closeParentModal();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !parentModal.classList.contains("hidden")) {
      closeParentModal();
    }
  });

  document.getElementById("btnToggleMute").addEventListener("click", () => {
    state.settings.muted = !state.settings.muted;
    syncAudioSettings();
    saveState();
    renderParentModal();
  });

  document.getElementById("btnToggleSfx").addEventListener("click", () => {
    state.settings.sfx = !state.settings.sfx;
    syncAudioSettings();
    saveState();
    renderParentModal();
    if (state.settings.sfx && !state.settings.muted) {
      AudioEngine.playSfx("sun");
    }
  });

  document.getElementById("btnCheckAudio").addEventListener("click", async () => {
    const statusEl = document.getElementById("audioStatus");
    statusEl.textContent = "Checking audio...";
    const result = await AudioEngine.checkAudio();
    const mp3Text = result.mp3Ok ? "Phoneme MP3s: Ready" : "Phoneme MP3s: Missing (using TTS)";
    const ttsText = result.ttsOk ? "Speech Fallback: Available" : "Speech Fallback: Unavailable";
    const muteText = result.muted ? " · Currently Muted" : "";
    statusEl.textContent = `${mp3Text} · ${ttsText}${muteText}`;
  });

  const resetBtn = document.getElementById("btnResetGarden");
  resetBtn.addEventListener("click", () => {
    if (!resetArmed) {
      resetArmed = true;
      resetBtn.classList.add("armed");
      resetBtn.textContent = "Tap Again to Reset";
      clearTimeout(resetArmedTimer);
      resetArmedTimer = setTimeout(() => {
        resetArmed = false;
        resetBtn.classList.remove("armed");
        resetBtn.textContent = "Reset Garden";
      }, 4000);
      return;
    }

    const preservedSettings = state.settings;
    state = createDefaultState();
    state.settings = preservedSettings;
    syncProgression();
    saveState();
    resetArmed = false;
    clearTimeout(resetArmedTimer);
    resetBtn.classList.remove("armed");
    resetBtn.textContent = "Reset Garden";
    renderParentModal();
    updateTopBar();
    if (currentView === "hub") renderHub();
    if (currentView !== "hub") navigate(currentView);
  });
}

let deferredInstallPrompt = null;

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const isSecure =
    window.isSecureContext ||
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1";
  if (!isSecure) return;
  navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {
    // Gracefully ignore SW registration failures on restricted browsers.
  });
}

function wireInstallPrompt() {
  const installBtn = document.getElementById("btnInstallApp");
  if (!installBtn) return;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn.classList.remove("hidden");
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installBtn.classList.add("hidden");
  });

  installBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try {
      await deferredInstallPrompt.userChoice;
    } catch {
      // Ignore dismissed prompt errors.
    }
    deferredInstallPrompt = null;
    installBtn.classList.add("hidden");
  });
}

async function init() {
  syncAudioSettings();
  wireParentControls();
  wireInstallPrompt();
  registerServiceWorker();

  // Unlock Web Audio on first user interaction
  document.addEventListener("pointerdown", () => AudioEngine.unlock(), { once: true, passive: true });

  try {
    const res = await fetch("./data/sounds.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
    syncProgression();
    saveState();
  } catch (err) {
    console.error("Failed to load data/sounds.json:", err);
  }

  navigate("hub");
}

init();
