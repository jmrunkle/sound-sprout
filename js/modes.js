function shuffle(list) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function renderSparkleBurst() {
  const stars = Array.from({ length: 5 }, (_, idx) => {
    const fill = idx % 2 === 0 ? "#F4C430" : "#5DA9E9";
    return `<svg class="sparkle-star" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="${fill}" stroke="#5C4033" stroke-width="1"/>
    </svg>`;
  }).join("");
  return `<div class="sparkle-burst" aria-hidden="true">${stars}</div>`;
}

function renderWateringOverlay(wateringCanSvg) {
  return `
    <div class="water-splash-fx" aria-hidden="true">${wateringCanSvg}</div>
    <div class="water-drops-fx" aria-hidden="true">
      <span class="water-drop"></span>
      <span class="water-drop"></span>
      <span class="water-drop"></span>
    </div>
  `;
}

function renderLadybugSvg() {
  return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M18 32 L8 26 M16 44 L5 44 M18 56 L8 62 M62 32 L72 26 M64 44 L75 44 M62 56 L72 62" stroke="#5C4033" stroke-width="4" stroke-linecap="round"/>
    <path d="M33 18 Q26 7 18 12 M47 18 Q54 7 62 12" stroke="#5C4033" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="40" cy="44" rx="24" ry="26" fill="#E57373" stroke="#5C4033" stroke-width="3.5"/>
    <path d="M19 30 Q40 16 61 30 A24 26 0 0 0 19 30 Z" fill="#5C4033"/>
    <circle cx="33" cy="24" r="3" fill="#F4FAF3"/>
    <circle cx="47" cy="24" r="3" fill="#F4FAF3"/>
    <line x1="40" y1="26" x2="40" y2="70" stroke="#5C4033" stroke-width="3.5"/>
    <circle cx="30" cy="42" r="4.5" fill="#5C4033"/>
    <circle cx="50" cy="42" r="4.5" fill="#5C4033"/>
    <circle cx="31" cy="56" r="4" fill="#5C4033"/>
    <circle cx="49" cy="56" r="4" fill="#5C4033"/>
  </svg>`;
}

function renderBeeSvg() {
  return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse cx="26" cy="24" rx="14" ry="10" transform="rotate(-24 26 24)" fill="#E3F2FD" stroke="#5DA9E9" stroke-width="3"/>
    <ellipse cx="54" cy="24" rx="14" ry="10" transform="rotate(24 54 24)" fill="#E3F2FD" stroke="#5DA9E9" stroke-width="3"/>
    <ellipse cx="40" cy="46" rx="26" ry="20" fill="#F4C430" stroke="#5C4033" stroke-width="3.5"/>
    <path d="M30 28 Q35 46 30 64 M46 27 Q51 46 46 65" stroke="#5C4033" stroke-width="6.5" fill="none" stroke-linecap="round"/>
    <circle cx="58" cy="42" r="3.6" fill="#5C4033"/>
    <path d="M56 50 Q60 54 64 50" stroke="#5C4033" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <polygon points="14,46 6,46 14,41" fill="#5C4033"/>
  </svg>`;
}

/**
 * Mode 1: Bidirectional Sound Hunt / Sound Match
 *
 *   - "p2l" (Phoneme -> Letter): hear a sound, tap the matching letter card.
 *   - "l2p" (Letter -> Phoneme): see a letter, listen to 2-3 sounds (auto-played
 *     in sequence, with a Play button underneath each box), tap the matching box.
 *
 * Letters begin paired (e.g. "M m") until 3 clean first-try passes in a row in
 * EACH direction. Then they split into separate Uppercase and Lowercase drills.
 * 2 clean first-try passes in a row on Lowercase in BOTH directions unlocks
 * the letter's unique botanical flower!
 */
export function startSoundHunt(container, ctx) {
  let disposed = false;
  let lastTargetId = null;
  let lastForm = null;
  let lastDirection = null;
  let roundTimer = null;
  let locked = false;

  const schedule = (fn, ms) => {
    clearTimeout(roundTimer);
    roundTimer = setTimeout(() => {
      if (!disposed) fn();
    }, ms);
  };

  function pickRound() {
    const masteryMap = ctx.getLetterMastery();
    const inProgressIds = ctx.getInProgressIds();
    const target =
      ctx.mastery.pickSoundTarget(ctx.allSounds, masteryMap, inProgressIds, lastTargetId) ||
      ctx.allSounds[0];
    const progress = ctx.mastery.getLetterProgress(masteryMap, target.id);
    const drillForm = ctx.mastery.pickDrillForm(progress, lastForm);
    const drillDirection = ctx.mastery.pickDrillDirection(progress, drillForm, lastDirection);
    lastTargetId = target.id;
    lastForm = drillForm;
    lastDirection = drillDirection;

    // Build distractor pool strictly from introduced sounds (in-progress + mastered)
    const inProgressSet = new Set(inProgressIds);
    const introducedPool = ctx.allSounds.filter((s) => {
      if (s.id === target.id) return false;
      if (inProgressSet.has(s.id)) return true;
      return ctx.mastery.getLetterProgress(masteryMap, s.id).mastered;
    });

    const uniquePhonemes = new Set([target.phonemeId, ...introducedPool.map((s) => s.phonemeId)]);
    const desiredCount = Math.min(ctx.getHuntChoices(), Math.max(2, uniquePhonemes.size));

    const chosen = [target];
    const usedPhonemes = new Set([target.phonemeId]);

    for (const item of shuffle(introducedPool)) {
      if (chosen.length >= desiredCount) break;
      if (usedPhonemes.has(item.phonemeId)) continue;
      chosen.push(item);
      usedPhonemes.add(item.phonemeId);
    }

    // Safety fallback if < 2 unique introduced phonemes exist (e.g. only c + k)
    if (chosen.length < 2) {
      for (const item of ctx.allSounds) {
        if (usedPhonemes.has(item.phonemeId)) continue;
        chosen.push(item);
        usedPhonemes.add(item.phonemeId);
        break;
      }
    }

    return { target, drillForm, drillDirection, progress, cards: shuffle(chosen) };
  }

  function formatCardContent(card, drillForm) {
    if (drillForm === "paired") {
      return `<span class="glyph-upper">${card.upper}</span><span class="glyph-lower">${card.lower}</span>`;
    }
    return drillForm === "upper" ? card.upper : card.lower;
  }

  function renderCaseSymbolSvg(isUpper) {
    if (isUpper) {
      return `<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <line x1="2" y1="16.5" x2="18" y2="16.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity="0.45"/>
        <rect x="4.5" y="3" width="11" height="12.5" rx="2.5" fill="currentColor"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
      <line x1="2" y1="16.5" x2="18" y2="16.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity="0.45"/>
      <rect x="6" y="8.5" width="8" height="7" rx="2.2" fill="currentColor"/>
    </svg>`;
  }

  function renderDirIconSvg(dir) {
    if (dir === "p2l") {
      // Tiny speaker icon (sound -> letter)
      return `<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
        <path d="M3 7.5H6L10.5 4V16L6 12.5H3Z" fill="currentColor"/>
        <path d="M13 7Q15.5 10 13 13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`;
    }
    // Tiny eye/card icon (letter -> sound)
    return `<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
      <rect x="3" y="3.5" width="14" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="1.9"/>
      <circle cx="10" cy="10" r="2.2" fill="currentColor"/>
    </svg>`;
  }

  function renderGenericFlowerSvg() {
    return `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <circle cx="12" cy="6.5" r="3.6" fill="#F4C430" stroke="#5C4033" stroke-width="1.2"/>
      <circle cx="17.2" cy="10.3" r="3.6" fill="#F4C430" stroke="#5C4033" stroke-width="1.2"/>
      <circle cx="15.2" cy="16.4" r="3.6" fill="#F4C430" stroke="#5C4033" stroke-width="1.2"/>
      <circle cx="8.8" cy="16.4" r="3.6" fill="#F4C430" stroke="#5C4033" stroke-width="1.2"/>
      <circle cx="6.8" cy="10.3" r="3.6" fill="#F4C430" stroke="#5C4033" stroke-width="1.2"/>
      <circle cx="12" cy="12" r="3.2" fill="#FFF3C4" stroke="#5C4033" stroke-width="1.2"/>
    </svg>`;
  }

  function renderSoundDotsSvg(count) {
    const cxList = count === 1 ? [36] : count === 2 ? [24, 48] : [18, 36, 54];
    const dots = cxList
      .map((cx) => `<circle cx="${cx}" cy="24" r="7" fill="currentColor"/>`)
      .join("");
    return `<svg viewBox="0 0 72 48" width="72" height="48" aria-hidden="true">${dots}</svg>`;
  }

  function renderMiniSpeakerSvg() {
    return `<svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
      <path d="M5 10.5H10L16 5.5V22.5L10 17.5H5Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M19.5 10Q23 14 19.5 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`;
  }

  function renderStreakIndicator(drillForm, drillDirection, progress) {
    if (progress.phase === "mastered" && progress.needsRelearning) {
      const filled = progress.relearnStreak;
      const total = ctx.mastery.RELEARN_TARGET;
      return `<div class="hunt-streak-bar is-relearning" aria-label="Re-learning progress">
        <span class="streak-flower-mini">${renderGenericFlowerSvg()}</span>
        ${Array.from({ length: total }, (_, i) => `<span class="streak-pip ${i < filled ? "filled" : ""}"></span>`).join("")}
      </div>`;
    }

    if (progress.phase === "mastered" && progress.upperMastered) {
      return `<div class="hunt-streak-bar is-mastered" aria-label="Mastered">
        <span class="streak-flower-mini">${renderGenericFlowerSvg()}</span>
      </div>`;
    }

    const isPaired = progress.phase === "paired";
    const isUpper = drillForm === "upper";
    const total = isPaired ? ctx.mastery.PAIRED_TARGET : ctx.mastery.SPLIT_TARGET;
    const p2lFilled = isPaired
      ? progress.pairedStreakP2L
      : isUpper
        ? progress.upperStreakP2L
        : progress.lowerStreakP2L;
    const l2pFilled = isPaired
      ? progress.pairedStreakL2P
      : isUpper
        ? progress.upperStreakL2P
        : progress.lowerStreakL2P;

    const caseBadge = isPaired
      ? ""
      : `<span class="streak-case-chip">${renderCaseSymbolSvg(isUpper)}</span>`;

    const barCls = isPaired
      ? "hunt-streak-bar is-paired hunt-streak-dual"
      : `hunt-streak-bar is-split hunt-streak-dual ${isUpper ? "form-upper" : "form-lower"}`;

    return `<div class="${barCls}" aria-label="${isPaired ? "Paired" : isUpper ? "Uppercase" : "Lowercase"} dual-direction progress">
      ${caseBadge}
      <span class="streak-dir-group ${drillDirection === "p2l" ? "is-active-dir" : ""}" aria-hidden="true">
        <span class="streak-dir-icon">${renderDirIconSvg("p2l")}</span>
        ${Array.from({ length: total }, (_, i) => `<span class="streak-pip ${i < p2lFilled ? "filled" : ""}"></span>`).join("")}
      </span>
      <span class="streak-dir-divider" aria-hidden="true"></span>
      <span class="streak-dir-group ${drillDirection === "l2p" ? "is-active-dir" : ""}" aria-hidden="true">
        <span class="streak-dir-icon">${renderDirIconSvg("l2p")}</span>
        ${Array.from({ length: total }, (_, i) => `<span class="streak-pip ${i < l2pFilled ? "filled" : ""}"></span>`).join("")}
      </span>
    </div>`;
  }

  function handleCorrect(target, drillForm, drillDirection, btn, streakWrap, roundHadMiss) {
    locked = true;
    btn.classList.add("celebrate");
    btn.insertAdjacentHTML("beforeend", renderWateringOverlay(ctx.svgs.wateringCan()));

    if (!roundHadMiss) {
      const { progress: nextProg, event } = ctx.recordSoundAttempt(
        target.id,
        drillForm,
        true,
        drillDirection
      );
      streakWrap.innerHTML = renderStreakIndicator(drillForm, drillDirection, nextProg);

      if (event === "split") {
        ctx.audio.playSfx("split");
        ctx.audio.playPhoneme(target.phonemeId, target.tts, { interrupt: false });
        ctx.awardGrowth("hunt", target.letter, { suppressBloomToast: true });
        ctx.celebrateLetterSplit(target);
        schedule(renderRound, 2000);
        return;
      }

      if (event === "mastered") {
        ctx.audio.playSfx("mastery");
        ctx.audio.playPhoneme(target.phonemeId, target.tts, { interrupt: false });
        ctx.awardGrowth("hunt", target.letter, { suppressBloomToast: true });
        ctx.celebrateLetterMastery(target);
        schedule(renderRound, 2900);
        return;
      }

      if (event === "relearn_complete") {
        ctx.audio.playSfx("bloom");
        ctx.audio.playPhoneme(target.phonemeId, target.tts, { interrupt: false });
        ctx.awardGrowth("hunt", target.letter);
        schedule(renderRound, 1750);
        return;
      }
    }

    ctx.audio.playSfx("water");
    ctx.audio.playPhoneme(target.phonemeId, target.tts);
    ctx.awardGrowth("hunt", target.letter);
    schedule(renderRound, 1650);
  }

  function renderP2LRound(target, drillForm, cards, initialProgress) {
    let roundHadMiss = false;
    let currentProgress = initialProgress;

    container.innerHTML = `
      <div class="play-view hunt-view">
        <div class="speaker-wrap">
          <button type="button" class="speaker-btn" id="huntSpeaker" aria-label="Play sound">
            ${ctx.svgs.speaker()}
          </button>
          <div id="huntStreakWrap">
            ${renderStreakIndicator(drillForm, "p2l", currentProgress)}
          </div>
        </div>
        <div class="cards-grid count-${cards.length}" id="huntCards">
          ${cards
            .map((card) => {
              const isDigraph = card.lower.length > 1;
              const cls = `choice-card letter-card form-${drillForm}${isDigraph ? " is-digraph" : ""}`;
              const label =
                drillForm === "paired"
                  ? `${card.upper} ${card.lower}`
                  : drillForm === "upper"
                    ? card.upper
                    : card.lower;
              return `
              <button
                type="button"
                class="${cls}"
                data-sound-id="${card.id}"
                aria-label="${label}"
              >${formatCardContent(card, drillForm)}</button>`;
            })
            .join("")}
        </div>
      </div>
    `;

    const speakerBtn = container.querySelector("#huntSpeaker");
    const streakWrap = container.querySelector("#huntStreakWrap");

    const nudgeSpeaker = () => {
      speakerBtn.classList.remove("nudge");
      void speakerBtn.offsetWidth;
      speakerBtn.classList.add("nudge");
    };

    const playTarget = () => {
      ctx.audio.playPhoneme(target.phonemeId, target.tts);
    };

    speakerBtn.addEventListener("click", () => {
      if (locked) return;
      nudgeSpeaker();
      playTarget();
    });

    container.querySelectorAll(".letter-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (locked) return;
        const soundId = btn.dataset.soundId;
        const picked = cards.find((c) => c.id === soundId);
        if (!picked) return;

        if (picked.id === target.id) {
          handleCorrect(target, drillForm, "p2l", btn, streakWrap, roundHadMiss);
        } else {
          ctx.audio.playPhoneme(picked.phonemeId, picked.tts);
          btn.classList.add("soft-dim");
          nudgeSpeaker();

          if (!roundHadMiss) {
            roundHadMiss = true;
            const { progress: nextProg } = ctx.recordSoundAttempt(target.id, drillForm, false, "p2l");
            currentProgress = nextProg;
            streakWrap.innerHTML = renderStreakIndicator(drillForm, "p2l", currentProgress);
          }

          setTimeout(() => {
            if (!disposed) btn.classList.remove("soft-dim");
          }, 900);
        }
      });
    });

    playTarget();
  }

  function renderL2PRound(target, drillForm, cards, initialProgress) {
    let roundHadMiss = false;
    let currentProgress = initialProgress;
    let playToken = 0;

    const isDigraph = target.lower.length > 1;
    const targetCls = `target-letter-display form-${drillForm}${isDigraph ? " is-digraph" : ""}`;
    const targetLabel =
      drillForm === "paired"
        ? `${target.upper} ${target.lower}`
        : drillForm === "upper"
          ? target.upper
          : target.lower;

    container.innerHTML = `
      <div class="play-view sound-match-view">
        <div class="sound-match-prompt">
          <div class="sound-match-top-row">
            <div class="${targetCls}" aria-label="${targetLabel}">
              ${formatCardContent(target, drillForm)}
            </div>
            <button type="button" class="speaker-btn sound-match-replay" id="matchReplayAll" aria-label="Play all sounds">
              ${ctx.svgs.speaker()}
            </button>
          </div>
          <div id="huntStreakWrap">
            ${renderStreakIndicator(drillForm, "l2p", currentProgress)}
          </div>
        </div>
        <div class="sound-match-grid count-${cards.length}" id="matchGrid">
          ${cards
            .map(
              (card, idx) => `
              <div class="sound-choice-col" data-col-idx="${idx}">
                <button
                  type="button"
                  class="choice-card sound-choice-box slot-${idx % 3}"
                  data-sound-id="${card.id}"
                  data-idx="${idx}"
                  aria-label="Choose sound ${idx + 1}"
                >
                  <span class="sound-box-dots">${renderSoundDotsSvg(idx + 1)}</span>
                  <span class="sound-box-wave" aria-hidden="true"></span>
                </button>
                <button
                  type="button"
                  class="sound-listen-btn"
                  data-sound-id="${card.id}"
                  data-idx="${idx}"
                  aria-label="Play sound ${idx + 1}"
                >
                  ${renderMiniSpeakerSvg()}
                </button>
              </div>`
            )
            .join("")}
        </div>
      </div>
    `;

    const replayBtn = container.querySelector("#matchReplayAll");
    const streakWrap = container.querySelector("#huntStreakWrap");
    const boxes = Array.from(container.querySelectorAll(".sound-choice-box"));

    const setPlayingIdx = (idx) => {
      boxes.forEach((box, i) => {
        box.classList.toggle("is-playing", i === idx);
      });
    };

    const nudgeReplay = () => {
      replayBtn.classList.remove("nudge");
      void replayBtn.offsetWidth;
      replayBtn.classList.add("nudge");
    };

    const playAllSequence = () => {
      if (disposed || locked) return;
      playToken += 1;
      const myToken = playToken;
      const items = cards.map((c) => ({ phonemeId: c.phonemeId, tts: c.tts }));
      ctx.audio.playPhonemeSequence(items, (stepIdx) => {
        if (disposed || locked || myToken !== playToken) return;
        setPlayingIdx(stepIdx);
      });
    };

    const playSingleOption = (idx) => {
      if (disposed || locked) return;
      const opt = cards[idx];
      if (!opt) return;
      playToken += 1;
      const myToken = playToken;
      setPlayingIdx(idx);
      ctx.audio.playPhoneme(opt.phonemeId, opt.tts).then(() => {
        if (!disposed && myToken === playToken) {
          setPlayingIdx(-1);
        }
      });
    };

    replayBtn.addEventListener("click", () => {
      if (locked) return;
      nudgeReplay();
      playAllSequence();
    });

    container.querySelectorAll(".sound-listen-btn").forEach((listenBtn) => {
      listenBtn.addEventListener("click", () => {
        if (locked) return;
        const idx = Number(listenBtn.dataset.idx);
        playSingleOption(idx);
      });
    });

    boxes.forEach((box) => {
      box.addEventListener("click", () => {
        if (locked) return;
        const soundId = box.dataset.soundId;
        const picked = cards.find((c) => c.id === soundId);
        if (!picked) return;

        playToken += 1;
        setPlayingIdx(-1);

        if (picked.id === target.id) {
          handleCorrect(target, drillForm, "l2p", box, streakWrap, roundHadMiss);
        } else {
          ctx.audio.playPhoneme(picked.phonemeId, picked.tts);
          const col = box.closest(".sound-choice-col");
          box.classList.add("soft-dim");
          if (col) col.classList.add("soft-dim");
          nudgeReplay();

          if (!roundHadMiss) {
            roundHadMiss = true;
            const { progress: nextProg } = ctx.recordSoundAttempt(target.id, drillForm, false, "l2p");
            currentProgress = nextProg;
            streakWrap.innerHTML = renderStreakIndicator(drillForm, "l2p", currentProgress);
          }

          setTimeout(() => {
            if (!disposed) {
              box.classList.remove("soft-dim");
              if (col) col.classList.remove("soft-dim");
            }
          }, 900);
        }
      });
    });

    // Auto-play 1 -> 2 -> 3 on round start
    playAllSequence();
  }

  function renderRound() {
    if (disposed) return;
    locked = false;
    const { target, drillForm, drillDirection, progress, cards } = pickRound();
    if (drillDirection === "l2p") {
      renderL2PRound(target, drillForm, cards, progress);
    } else {
      renderP2LRound(target, drillForm, cards, progress);
    }
  }

  renderRound();

  return () => {
    disposed = true;
    clearTimeout(roundTimer);
    ctx.audio.stopAll();
  };
}

/**
 * Mode 2: Oral Blend (Sound-Out Pictures)
 */
export function startOralBlend(container, ctx) {
  let disposed = false;
  let lastTargetId = null;
  let roundTimer = null;
  let locked = false;

  const schedule = (fn, ms) => {
    clearTimeout(roundTimer);
    roundTimer = setTimeout(() => {
      if (!disposed) fn();
    }, ms);
  };

  function pickRound() {
    const activeWords = ctx.getActiveOralWords();
    const allOral = ctx.allWords.filter((w) => w.oralBlend && w.svg);
    const targetPool = activeWords.length ? activeWords : allOral;

    const candidates = targetPool.filter((w) => w.id !== lastTargetId);
    const target = pickRandom(candidates.length ? candidates : targetPool);
    lastTargetId = target.id;

    // Prefer distractors from active groups, then fill from all oral words so there are always 3
    const distractorPool = shuffle(
      activeWords.filter((w) => w.id !== target.id)
    );
    const fallbackPool = shuffle(
      allOral.filter((w) => w.id !== target.id && !distractorPool.some((d) => d.id === w.id))
    );
    const combined = [...distractorPool, ...fallbackPool];
    const cards = shuffle([target, ...combined.slice(0, 2)]);

    return { target, cards };
  }

  function renderRound() {
    if (disposed) return;
    locked = false;
    const { target, cards } = pickRound();

    container.innerHTML = `
      <div class="play-view blend-view">
        <div class="speaker-wrap">
          <button type="button" class="speaker-btn" id="blendSpeaker" aria-label="Play segmented word">
            ${ctx.svgs.speaker()}
          </button>
          <div class="phoneme-dots" id="blendDots" aria-hidden="true">
            ${target.letters.map((_, i) => `<span class="phoneme-dot" data-dot="${i}"></span>`).join("")}
          </div>
        </div>
        <div class="cards-grid count-3" id="blendCards">
          ${cards
            .map(
              (card) => `
              <button
                type="button"
                class="choice-card picture-card"
                data-word-id="${card.id}"
                aria-label="${card.word}"
              >${card.svg}</button>`
            )
            .join("")}
        </div>
      </div>
    `;

    const speakerBtn = container.querySelector("#blendSpeaker");
    const dots = Array.from(container.querySelectorAll(".phoneme-dot"));

    const highlightDot = (idx) => {
      dots.forEach((dot, i) => {
        dot.classList.toggle("active", i === idx);
      });
    };

    const playTargetSequence = () => {
      const items = target.phonemes.map((phonemeId, idx) => ({
        phonemeId,
        tts: target.tts[idx]
      }));
      ctx.audio.playPhonemeSequence(items, (stepIdx) => {
        if (!disposed && !locked) highlightDot(stepIdx);
      });
    };

    const nudgeSpeaker = () => {
      speakerBtn.classList.remove("nudge");
      void speakerBtn.offsetWidth;
      speakerBtn.classList.add("nudge");
    };

    speakerBtn.addEventListener("click", () => {
      if (locked) return;
      nudgeSpeaker();
      playTargetSequence();
    });

    container.querySelectorAll(".picture-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (locked) return;
        const wordId = btn.dataset.wordId;
        const picked = cards.find((c) => c.id === wordId);
        if (!picked) return;

        if (picked.id === target.id) {
          locked = true;
          dots.forEach((d) => d.classList.add("active"));
          btn.classList.add("celebrate");
          btn.insertAdjacentHTML("beforeend", renderSparkleBurst());
          ctx.audio.playSfx("bloom");
          ctx.audio.playWord(target.word);
          ctx.awardGrowth("blend", target.word);
          schedule(renderRound, 1850);
        } else {
          ctx.audio.playWord(picked.word);
          btn.classList.add("soft-dim");
          nudgeSpeaker();
          setTimeout(() => {
            if (!disposed) btn.classList.remove("soft-dim");
          }, 900);
        }
      });
    });

    playTargetSequence();
  }

  renderRound();

  return () => {
    disposed = true;
    clearTimeout(roundTimer);
    ctx.audio.stopAll();
  };
}

/**
 * Mode 3: Word Slider ("Keep Your Motor Running" CVC Blending)
 */
export function startWordSlider(container, ctx) {
  let disposed = false;
  let lastWordId = null;
  let roundTimer = null;
  let useBee = false;
  let activeKeyHandler = null;

  const schedule = (fn, ms) => {
    clearTimeout(roundTimer);
    roundTimer = setTimeout(() => {
      if (!disposed) fn();
    }, ms);
  };

  function pickWord() {
    const active = ctx.getActiveSliderWords();
    const fallback = ctx.allWords.filter((w) => w.slider && w.groups.includes("group1"));
    const pool = active.length ? active : fallback;
    const candidates = pool.filter((w) => w.id !== lastWordId);
    const chosen = pickRandom(candidates.length ? candidates : pool);
    lastWordId = chosen.id;
    return chosen;
  }

  function renderRound() {
    if (disposed) return;
    if (activeKeyHandler) {
      window.removeEventListener("keydown", activeKeyHandler);
      activeKeyHandler = null;
    }

    const word = pickWord();
    const bugIsBee = useBee;
    useBee = !useBee;
    const n = word.letters.length;

    let dragging = false;
    let completed = false;
    let progress = 0;
    let activeIdx = -1;
    let highestVisited = 0;

    container.innerHTML = `
      <div class="play-view slider-view">
        <div class="slider-top-row">
          <button type="button" class="speaker-btn slider-speaker-mini" id="sliderSpeaker" aria-label="Play word sounds">
            ${ctx.svgs.speaker()}
          </button>
          ${
            word.svg
              ? `<div class="slider-picture-reveal" id="sliderPicture" aria-hidden="true">${word.svg}</div>`
              : ""
          }
        </div>

        <div class="slider-board" id="sliderBoard">
          <div class="bubbles-row" id="bubblesRow">
            <div class="bubbles-connector" aria-hidden="true">
              <div class="bubbles-connector-fill" id="connectorFill"></div>
            </div>
            ${word.letters
              .map(
                (ltr, i) => `
                <button
                  type="button"
                  class="stone-bubble ${i === 0 ? "visited" : ""}"
                  data-idx="${i}"
                  aria-label="${ltr}"
                >${ltr}</button>`
              )
              .join("")}
          </div>

          <div class="drag-track-area" id="dragTrack" role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="${word.word}">
            <div class="drag-track-rail">
              <div class="drag-track-progress" id="trackProgress"></div>
              <div class="track-chevrons" aria-hidden="true">
                <span class="track-chevron"></span>
                <span class="track-chevron"></span>
                <span class="track-chevron"></span>
                <span class="track-chevron"></span>
              </div>
            </div>
            <div class="drag-bug idle-wiggle ${bugIsBee ? "bee-theme" : ""}" id="dragBug">
              ${bugIsBee ? renderBeeSvg() : renderLadybugSvg()}
            </div>
          </div>
        </div>
      </div>
    `;

    const board = container.querySelector("#sliderBoard");
    const bubbles = Array.from(container.querySelectorAll(".stone-bubble"));
    const connectorFill = container.querySelector("#connectorFill");
    const track = container.querySelector("#dragTrack");
    const trackProgress = container.querySelector("#trackProgress");
    const bug = container.querySelector("#dragBug");
    const speakerBtn = container.querySelector("#sliderSpeaker");
    const pictureReveal = container.querySelector("#sliderPicture");

    function getMaxTravel() {
      return Math.max(1, track.clientWidth - bug.offsetWidth);
    }

    function applyVisualProgress(t) {
      progress = Math.max(0, Math.min(1, t));
      const x = progress * getMaxTravel();
      bug.style.transform = `translate(${x}px, -50%)`;
      const pct = `${(progress * 100).toFixed(1)}%`;
      trackProgress.style.width = pct;
      connectorFill.style.width = pct;
      track.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
    }

    function activateBubble(idx, playSound = true) {
      const clamped = Math.max(0, Math.min(n - 1, idx));
      if (clamped > highestVisited) highestVisited = clamped;

      bubbles.forEach((b, i) => {
        b.classList.toggle("active", i === clamped);
        b.classList.toggle("visited", i <= highestVisited);
      });

      if (playSound && clamped !== activeIdx) {
        activeIdx = clamped;
        ctx.audio.playPhoneme(word.phonemes[clamped], word.tts[clamped]);
      } else {
        activeIdx = clamped;
      }
    }

    function completeWord() {
      if (completed || disposed) return;
      completed = true;
      dragging = false;
      bug.classList.remove("dragging", "idle-wiggle");
      applyVisualProgress(1);

      bubbles.forEach((b) => {
        b.classList.remove("active");
        b.classList.add("visited", "blended");
      });

      board.classList.add("completed");
      board.insertAdjacentHTML("beforeend", renderSparkleBurst());
      if (pictureReveal) {
        pictureReveal.classList.add("shown");
      }

      ctx.audio.playSfx("bloom");
      ctx.audio.playWord(word.word);
      ctx.awardGrowth("slider", word.word);
      schedule(renderRound, 2150);
    }

    function updateFromProgress(t) {
      if (completed) return;
      // Prevent jumping straight to the right edge in one accidental tap before visiting prior letters
      const zoneIdx = Math.min(n - 1, Math.floor(t * n));
      const maxAllowedZone = Math.min(n - 1, highestVisited + 1);

      if (zoneIdx > maxAllowedZone && dragging) {
        // Guide steadily through intermediate letters without skipping
        const steppedT = (maxAllowedZone + 0.5) / n;
        applyVisualProgress(steppedT);
        activateBubble(maxAllowedZone, true);
        return;
      }

      applyVisualProgress(t);
      if (zoneIdx !== activeIdx) {
        activateBubble(zoneIdx, true);
      }

      if (highestVisited >= n - 1 && t >= 0.9) {
        completeWord();
      }
    }

    function pointerToProgress(clientX) {
      const rect = track.getBoundingClientRect();
      const bugW = bug.offsetWidth || 96;
      const maxTravel = Math.max(1, rect.width - bugW);
      const raw = (clientX - rect.left - bugW / 2) / maxTravel;
      return Math.max(0, Math.min(1, raw));
    }

    const onPointerDown = (e) => {
      if (completed) return;
      ctx.audio.unlock();
      dragging = true;
      bug.classList.add("dragging");
      bug.classList.remove("idle-wiggle");
      try {
        track.setPointerCapture(e.pointerId);
      } catch {
        // Ignore browsers that reject capture on synthetic events.
      }
      const t = pointerToProgress(e.clientX);
      // Allow starting smoothly from where the user grabs, or gently from the beginning
      const targetIdx = Math.min(n - 1, Math.floor(t * n));
      if (targetIdx <= highestVisited + 1) {
        updateFromProgress(t);
      } else {
        ctx.audio.playSfx("step");
        activateBubble(highestVisited, true);
      }
    };

    const onPointerMove = (e) => {
      if (!dragging || completed) return;
      e.preventDefault();
      const t = pointerToProgress(e.clientX);
      updateFromProgress(t);
    };

    const onPointerUp = (e) => {
      if (!dragging) return;
      dragging = false;
      bug.classList.remove("dragging");
      try {
        if (track.hasPointerCapture(e.pointerId)) {
          track.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors.
      }
      // Keep the bug right where the toddler reached so they can resume without frustration.
      if (!completed && progress < 0.9) {
        bug.classList.add("idle-wiggle");
      }
    };

    track.addEventListener("pointerdown", onPointerDown);
    track.addEventListener("pointermove", onPointerMove);
    track.addEventListener("pointerup", onPointerUp);
    track.addEventListener("pointercancel", onPointerUp);

    // Sequential bubble taps (great for young toddlers & tablets)
    bubbles.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        if (completed) return;
        ctx.audio.unlock();
        if (idx <= highestVisited + 1) {
          const snapT = n === 1 ? 1 : idx / (n - 1);
          applyVisualProgress(Math.min(idx === n - 1 ? 0.95 : snapT, 0.96));
          activateBubble(idx, true);
          if (idx === n - 1) {
            setTimeout(() => completeWord(), 380);
          }
        } else {
          // Gently play that tapped letter's sound while keeping progress intact
          ctx.audio.playPhoneme(word.phonemes[idx], word.tts[idx]);
        }
      });
    });

    // Speaker replays segmented sounds slowly in sequence
    speakerBtn.addEventListener("click", () => {
      if (completed) return;
      const items = word.phonemes.map((phonemeId, idx) => ({
        phonemeId,
        tts: word.tts[idx]
      }));
      ctx.audio.playPhonemeSequence(items, (stepIdx) => {
        if (disposed || completed) return;
        bubbles.forEach((b, i) => {
          b.classList.toggle("active", i === stepIdx);
        });
      });
    });

    // Keyboard support for Chromebooks (Left/Right arrows step across the word)
    activeKeyHandler = (e) => {
      if (disposed || completed) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const nextIdx = Math.min(n - 1, activeIdx < 0 ? 0 : activeIdx + 1);
        const snapT = n === 1 ? 1 : nextIdx / (n - 1);
        applyVisualProgress(nextIdx === n - 1 ? 0.95 : snapT);
        activateBubble(nextIdx, true);
        if (nextIdx === n - 1) {
          setTimeout(() => completeWord(), 380);
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prevIdx = Math.max(0, activeIdx <= 0 ? 0 : activeIdx - 1);
        const snapT = n === 1 ? 0 : prevIdx / (n - 1);
        applyVisualProgress(snapT);
        activateBubble(prevIdx, true);
      }
    };
    window.addEventListener("keydown", activeKeyHandler);

    // Subtle welcome phoneme hint on the first bubble after layout settles
    applyVisualProgress(0);
    setTimeout(() => {
      if (!disposed && !completed && activeIdx === -1) {
        activateBubble(0, true);
      }
    }, 240);
  }

  renderRound();

  return () => {
    disposed = true;
    clearTimeout(roundTimer);
    if (activeKeyHandler) {
      window.removeEventListener("keydown", activeKeyHandler);
      activeKeyHandler = null;
    }
    ctx.audio.stopAll();
  };
}
