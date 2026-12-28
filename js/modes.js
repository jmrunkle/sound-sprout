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

/**
 * Select distractors that share the same letters in 2 of 3 positions (minimal pairs),
 * preferring distractors that differ at different positions so the learner must attend
 * to every sound in the word. Falls back cleanly to 1-match, then 0-match words.
 */
export function pickSimilarWordDistractors(target, pool, count = 2) {
  const candidates = pool.filter((w) => w.id !== target.id);
  const scored = candidates.map((w) => {
    let matches = 0;
    let diffPos = -1;
    const len = Math.min(target.letters.length, w.letters.length);
    for (let i = 0; i < len; i += 1) {
      if (target.letters[i] === w.letters[i]) {
        matches += 1;
      } else {
        diffPos = i;
      }
    }
    const isMinimalPair =
      target.letters.length === w.letters.length && matches === target.letters.length - 1;
    return { word: w, matches, diffPos, isMinimalPair };
  });

  const minimal = shuffle(scored.filter((s) => s.isMinimalPair));
  const oneMatch = shuffle(scored.filter((s) => !s.isMinimalPair && s.matches >= 1));
  const rest = shuffle(scored.filter((s) => !s.isMinimalPair && s.matches === 0));

  const picked = [];
  const usedDiffPos = new Set();

  // First pass: minimal pairs with distinct differing letter positions
  for (const item of minimal) {
    if (picked.length >= count) break;
    if (usedDiffPos.has(item.diffPos)) continue;
    picked.push(item.word);
    usedDiffPos.add(item.diffPos);
  }

  // Second pass: remaining minimal pairs, then 1-match, then any others
  for (const item of [...minimal, ...oneMatch, ...rest]) {
    if (picked.length >= count) break;
    if (picked.some((w) => w.id === item.word.id)) continue;
    picked.push(item.word);
  }

  return picked;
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

/**
 * Format the matching letter(s) for a phoneme ID in the given drill form.
 * Returns multiple matches when letters share a phoneme (e.g. c / k for "k").
 */
export function formatRevealedPhonemeLetters(phonemeId, allSounds, drillForm = "lower") {
  const matches = allSounds.filter((s) => s.phonemeId === phonemeId);
  const items = matches.length ? matches : [];

  const parts = items.map((s) => {
    if (drillForm === "paired") {
      return `<span class="revealed-pair"><span class="glyph-upper">${s.upper}</span><span class="glyph-lower">${s.lower}</span></span>`;
    }
    const glyph = drillForm === "upper" ? s.upper : s.lower;
    return `<span class="revealed-single">${glyph}</span>`;
  });

  const label = items
    .map((s) => (drillForm === "paired" ? `${s.upper} ${s.lower}` : drillForm === "upper" ? s.upper : s.lower))
    .join(" / ");

  return {
    html: parts.join('<span class="revealed-sep">/</span>'),
    isMulti: items.length > 1,
    isPaired: drillForm === "paired",
    label
  };
}

/**
 * Phoneme pairs that are too acoustically similar to appear together in the
 * same Sound Hunt (p2l) or Sound Match (l2p) exercise.
 * Same-phoneme letters (like c and k, both phonemeId "k") are always excluded.
 */
export const CONFUSABLE_PHONEME_PAIRS = [
  ["m", "n"],
  ["f", "v"],
  ["p", "b"],
  ["t", "d"],
  ["short_i", "short_e"]
];

export function arePhonemesConfusable(phonemeA, phonemeB) {
  if (phonemeA === phonemeB) return true;
  return CONFUSABLE_PHONEME_PAIRS.some(
    ([a, b]) => (phonemeA === a && phonemeB === b) || (phonemeA === b && phonemeB === a)
  );
}

export function pickSoundHuntCards(target, introducedPool, allSounds, desiredCount) {
  const chosen = [target];
  const conflictsWithChosen = (candidate) =>
    chosen.some((existing) => arePhonemesConfusable(existing.phonemeId, candidate.phonemeId));

  for (const item of shuffle(introducedPool)) {
    if (chosen.length >= desiredCount) break;
    if (conflictsWithChosen(item)) continue;
    chosen.push(item);
  }

  // Safety fallback if < 2 non-confusable introduced options exist (e.g. only m+n or c+k)
  if (chosen.length < 2) {
    for (const item of allSounds) {
      if (item.id === target.id || conflictsWithChosen(item)) continue;
      chosen.push(item);
      break;
    }
  }

  return shuffle(chosen);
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

    const desiredCount = Math.max(2, ctx.getHuntChoices());
    const cards = pickSoundHuntCards(target, introducedPool, ctx.allSounds, desiredCount);

    return { target, drillForm, drillDirection, progress, cards };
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
        if (locked || btn.disabled) return;
        const soundId = btn.dataset.soundId;
        const picked = cards.find((c) => c.id === soundId);
        if (!picked) return;

        if (picked.id === target.id) {
          handleCorrect(target, drillForm, "p2l", btn, streakWrap, roundHadMiss);
        } else {
          ctx.audio.playWrongLetterCoaching(picked, target, {
            pauseMs: 1200,
            onTargetStart: () => {
              if (!disposed && !locked) nudgeSpeaker();
            }
          });
          btn.disabled = true;
          btn.setAttribute("aria-disabled", "true");
          btn.classList.add("soft-dim", "eliminated");

          if (!roundHadMiss) {
            roundHadMiss = true;
            const { progress: nextProg } = ctx.recordSoundAttempt(target.id, drillForm, false, "p2l");
            currentProgress = nextProg;
            streakWrap.innerHTML = renderStreakIndicator(drillForm, "p2l", currentProgress);
          }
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
        if (locked || box.disabled) return;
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
          const dotsEl = box.querySelector(".sound-box-dots");
          const revealed = formatRevealedPhonemeLetters(picked.phonemeId, ctx.allSounds, drillForm);
          if (dotsEl) {
            const cls = [
              "sound-box-revealed",
              revealed.isMulti ? "is-multi" : "",
              revealed.isPaired ? "is-paired" : ""
            ]
              .filter(Boolean)
              .join(" ");
            dotsEl.outerHTML = `<span class="${cls}">${revealed.html}</span>`;
          }
          box.disabled = true;
          box.setAttribute("aria-disabled", "true");
          box.classList.add("is-revealed", "soft-dim", "eliminated");
          if (revealed.label) {
            box.setAttribute("aria-label", revealed.label);
          }
          if (col) col.classList.add("is-revealed-col");
          nudgeReplay();

          if (!roundHadMiss) {
            roundHadMiss = true;
            const { progress: nextProg } = ctx.recordSoundAttempt(target.id, drillForm, false, "l2p");
            currentProgress = nextProg;
            streakWrap.innerHTML = renderStreakIndicator(drillForm, "l2p", currentProgress);
          }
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

    // Prefer minimal-pair distractors from active words, then fill from all oral words
    const activeCandidates = activeWords.filter((w) => w.id !== target.id);
    const activeSimilar = pickSimilarWordDistractors(target, activeCandidates, 2);
    const fallbackPool = allOral.filter(
      (w) => w.id !== target.id && !activeSimilar.some((d) => d.id === w.id)
    );
    const extra =
      activeSimilar.length < 2
        ? pickSimilarWordDistractors(target, fallbackPool, 2 - activeSimilar.length)
        : [];
    const cards = shuffle([target, ...activeSimilar, ...extra]);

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
        if (locked || btn.disabled) return;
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
          btn.disabled = true;
          btn.setAttribute("aria-disabled", "true");
          btn.classList.add("soft-dim", "eliminated", "has-word-reveal");

          let letterEls = [];
          if (!btn.querySelector(".picture-word-reveal")) {
            btn.insertAdjacentHTML(
              "beforeend",
              `<span class="picture-word-reveal" aria-hidden="true">${picked.letters
                .map((ltr, i) => `<span class="reveal-ltr" data-ltr-idx="${i}">${ltr}</span>`)
                .join("")}</span>`
            );
          }
          letterEls = Array.from(btn.querySelectorAll(".reveal-ltr"));

          const highlightWrongLetter = (idx) => {
            letterEls.forEach((el, i) => {
              el.classList.toggle("is-speaking", i === idx);
            });
          };

          ctx.audio.playWrongBlendCoaching(picked, target, {
            pauseMs: 900,
            onWrongPhonemeStep: (stepIdx) => {
              if (!disposed) highlightWrongLetter(stepIdx);
            },
            onTargetStart: () => {
              if (!disposed && !locked) nudgeSpeaker();
            },
            onTargetPhonemeStep: (stepIdx) => {
              if (!disposed && !locked) highlightDot(stepIdx);
            }
          });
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
 * Mode 3: Word Match (Picture + Spoken Word -> Select Spelling)
 * Inverse of Oral Blend: shows the picture and speaks the word;
 * child selects the matching lowercase CVC spelling card.
 */
export function startWordMatch(container, ctx) {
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

    const activeCandidates = activeWords.filter((w) => w.id !== target.id);
    const activeSimilar = pickSimilarWordDistractors(target, activeCandidates, 2);
    const fallbackPool = allOral.filter(
      (w) => w.id !== target.id && !activeSimilar.some((d) => d.id === w.id)
    );
    const extra =
      activeSimilar.length < 2
        ? pickSimilarWordDistractors(target, fallbackPool, 2 - activeSimilar.length)
        : [];
    const cards = shuffle([target, ...activeSimilar, ...extra]);

    return { target, cards };
  }

  function renderRound() {
    if (disposed) return;
    locked = false;
    const { target, cards } = pickRound();

    container.innerHTML = `
      <div class="play-view wordmatch-view">
        <div class="wordmatch-prompt-row">
          <button
            type="button"
            class="wordmatch-picture-card"
            id="wordMatchPicture"
            aria-label="${target.word}"
          >${target.svg}</button>
          <button
            type="button"
            class="speaker-btn wordmatch-speaker"
            id="wordMatchSpeaker"
            aria-label="Play word"
          >${ctx.svgs.speaker()}</button>
        </div>
        <div class="cards-grid count-3" id="wordMatchCards">
          ${cards
            .map(
              (card) => `
              <button
                type="button"
                class="choice-card word-card"
                data-word-id="${card.id}"
                aria-label="${card.word}"
              >${card.word}</button>`
            )
            .join("")}
        </div>
      </div>
    `;

    const pictureBtn = container.querySelector("#wordMatchPicture");
    const speakerBtn = container.querySelector("#wordMatchSpeaker");

    const nudgeSpeaker = () => {
      speakerBtn.classList.remove("nudge");
      void speakerBtn.offsetWidth;
      speakerBtn.classList.add("nudge");
    };

    const playTargetWord = () => {
      ctx.audio.playWord(target.word);
    };

    pictureBtn.addEventListener("click", () => {
      if (locked) return;
      nudgeSpeaker();
      playTargetWord();
    });

    speakerBtn.addEventListener("click", () => {
      if (locked) return;
      nudgeSpeaker();
      playTargetWord();
    });

    container.querySelectorAll(".word-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (locked || btn.disabled) return;
        const wordId = btn.dataset.wordId;
        const picked = cards.find((c) => c.id === wordId);
        if (!picked) return;

        if (picked.id === target.id) {
          locked = true;
          btn.classList.add("celebrate");
          btn.insertAdjacentHTML("beforeend", renderSparkleBurst());
          pictureBtn.classList.add("celebrate");
          ctx.audio.playSfx("bloom");
          ctx.audio.playWord(target.word);
          ctx.awardGrowth("wordmatch", target.word);
          schedule(renderRound, 1850);
        } else {
          ctx.audio.playWord(picked.word);
          btn.disabled = true;
          btn.setAttribute("aria-disabled", "true");
          btn.classList.add("soft-dim", "eliminated");
          nudgeSpeaker();
        }
      });
    });

    playTargetWord();
  }

  renderRound();

  return () => {
    disposed = true;
    clearTimeout(roundTimer);
    ctx.audio.stopAll();
  };
}
