/**
 * Sound Sprout — Adaptive Bidirectional Paired-to-Split Letter Mastery Engine
 * Pure ES6 module with zero DOM dependencies.
 *
 * Directions:
 *   - "p2l": Phoneme -> Letter (hear a sound, pick the matching letter card)
 *   - "l2p": Letter -> Phoneme (see a letter, pick the matching sound box)
 *
 * Lifecycle:
 *   1. paired: Show Upper + Lower together ("M m").
 *      3 clean passes in a row in EACH direction -> split!
 *      (Any miss resets only that direction's paired streak.)
 *   2. split: Track Upper and Lower separately, in EACH direction.
 *      (Any miss resets only that (form, direction) streak.)
 *      2 clean passes in a row on Lowercase in BOTH directions unlocks
 *      whole-letter mastery + unique botanical flower!
 *   3. mastered: Flower stays permanently unlocked. Mixed review (~20%).
 *      If failed twice in a row, enters needsRelearning and returns to the
 *      in-progress set until passed twice in a row.
 *
 * Adaptive working set (2-4 in-progress sounds, starts at 3):
 *   - Based on the last 10 Sound Hunt first-try results:
 *       >= 60% -> 4 sounds
 *       <  40% -> 2 sounds
 *       else   -> 3 sounds
 *   - Mastering a sound automatically pulls in the next unmastered sound
 *     in Toddlers Can Read progression order.
 */

export const DIRECTIONS = ["p2l", "l2p"];
export const PAIRED_TARGET = 3;
export const SPLIT_TARGET = 2;
export const RELEARN_TARGET = 2;
export const RELEARN_MISS_TRIGGER = 2;

export const MIN_WORKING_SET = 2;
export const INITIAL_WORKING_SET = 3;
export const MAX_WORKING_SET = 4;

export const RECENT_WINDOW = 10;
export const EXPAND_THRESHOLD = 0.6;
export const SHRINK_THRESHOLD = 0.4;
export const IN_PROGRESS_RATIO = 0.8;

function clamp(value, max) {
  return Math.max(0, Math.min(max, Number(value) || 0));
}

export function createLetterProgress() {
  return {
    phase: "paired", // "paired" | "split" | "mastered"
    pairedStreakP2L: 0,
    pairedStreakL2P: 0,
    upperStreakP2L: 0,
    upperStreakL2P: 0,
    lowerStreakP2L: 0,
    lowerStreakL2P: 0,
    upperMastered: false,
    lowerMastered: false,
    mastered: false,
    needsRelearning: false,
    consecutiveMisses: 0,
    relearnStreak: 0,
    attempts: 0,
    passes: 0,
    recentAttempts: [],
    unlockedAt: null
  };
}

export function normalizeLetterProgress(raw) {
  const base = createLetterProgress();
  if (!raw || typeof raw !== "object") return base;

  const phase =
    raw.phase === "mastered" || raw.phase === "split" || raw.phase === "paired"
      ? raw.phase
      : base.phase;

  // Backward-compatible migration from single-direction v1 fields
  const hasBidirectional =
    raw.pairedStreakP2L !== undefined ||
    raw.pairedStreakL2P !== undefined ||
    raw.lowerStreakP2L !== undefined ||
    raw.lowerStreakL2P !== undefined;

  let pairedStreakP2L = clamp(
    raw.pairedStreakP2L !== undefined ? raw.pairedStreakP2L : raw.pairedStreak,
    PAIRED_TARGET
  );
  let pairedStreakL2P = clamp(raw.pairedStreakL2P, PAIRED_TARGET);

  let upperStreakP2L = clamp(
    raw.upperStreakP2L !== undefined ? raw.upperStreakP2L : raw.upperStreak,
    SPLIT_TARGET
  );
  let upperStreakL2P = clamp(raw.upperStreakL2P, SPLIT_TARGET);

  let lowerStreakP2L = clamp(
    raw.lowerStreakP2L !== undefined ? raw.lowerStreakP2L : raw.lowerStreak,
    SPLIT_TARGET
  );
  let lowerStreakL2P = clamp(raw.lowerStreakL2P, SPLIT_TARGET);

  // Never revoke legacy mastered flowers
  const legacyMastered = Boolean(raw.mastered || phase === "mastered");
  if (legacyMastered && !hasBidirectional) {
    pairedStreakP2L = PAIRED_TARGET;
    pairedStreakL2P = PAIRED_TARGET;
    lowerStreakP2L = SPLIT_TARGET;
    lowerStreakL2P = SPLIT_TARGET;
    if (raw.upperMastered) {
      upperStreakP2L = SPLIT_TARGET;
      upperStreakL2P = SPLIT_TARGET;
    }
  }

  const upperMastered = Boolean(
    (upperStreakP2L >= SPLIT_TARGET && upperStreakL2P >= SPLIT_TARGET) ||
      (legacyMastered && !hasBidirectional && raw.upperMastered)
  );
  const lowerMastered = Boolean(
    (lowerStreakP2L >= SPLIT_TARGET && lowerStreakL2P >= SPLIT_TARGET) ||
      (legacyMastered && !hasBidirectional)
  );
  const mastered = Boolean(
    legacyMastered || (phase === "split" && lowerMastered)
  );

  // If previously split under v1, preserve split phase with p2l progress migrated
  const finalPhase = mastered ? "mastered" : phase;
  if (finalPhase !== "paired") {
    pairedStreakP2L = PAIRED_TARGET;
    pairedStreakL2P = PAIRED_TARGET;
  }

  const needsRelearning = mastered ? Boolean(raw.needsRelearning) : false;
  const consecutiveMisses = Math.max(0, Number(raw.consecutiveMisses) || 0);
  const relearnStreak = needsRelearning
    ? clamp(raw.relearnStreak, RELEARN_TARGET)
    : 0;
  const attempts = Math.max(0, Number(raw.attempts) || 0);
  const passes = Math.max(0, Math.min(attempts, Number(raw.passes) || 0));
  const recentAttempts = Array.isArray(raw.recentAttempts)
    ? raw.recentAttempts.map(Boolean).slice(-RECENT_WINDOW)
    : [];

  return {
    phase: finalPhase,
    pairedStreakP2L,
    pairedStreakL2P,
    upperStreakP2L,
    upperStreakL2P,
    lowerStreakP2L,
    lowerStreakL2P,
    upperMastered,
    lowerMastered,
    mastered,
    needsRelearning,
    consecutiveMisses,
    relearnStreak,
    attempts,
    passes,
    recentAttempts,
    unlockedAt: raw.unlockedAt ? Number(raw.unlockedAt) : null
  };
}

export function getLetterProgress(masteryMap, soundId) {
  return normalizeLetterProgress(masteryMap ? masteryMap[soundId] : null);
}

/**
 * Record a first-try attempt result for a letter in Sound Hunt / Sound Match.
 * Returns { progress, event } where event is one of:
 *   "miss" | "paired_pass" | "split" | "split_pass" | "upper_done" |
 *   "mastered" | "review_pass" | "relearn_entered" | "relearn_pass" | "relearn_complete"
 */
export function recordAttempt(rawProgress, form, passed, now = Date.now(), direction = "p2l") {
  const dir = direction === "l2p" ? "l2p" : "p2l";
  const prev = normalizeLetterProgress(rawProgress);
  const isPass = Boolean(passed);
  const next = {
    ...prev,
    attempts: prev.attempts + 1,
    passes: prev.passes + (isPass ? 1 : 0),
    recentAttempts: [...prev.recentAttempts, isPass].slice(-RECENT_WINDOW)
  };

  if (!isPass) {
    if (next.phase === "paired") {
      if (dir === "l2p") {
        next.pairedStreakL2P = 0;
      } else {
        next.pairedStreakP2L = 0;
      }
      next.consecutiveMisses += 1;
      return { progress: next, event: "miss" };
    }

    if (next.phase === "split") {
      if (form === "upper" && !next.upperMastered) {
        if (dir === "l2p") next.upperStreakL2P = 0;
        else next.upperStreakP2L = 0;
      } else if (form === "lower" && !next.lowerMastered) {
        if (dir === "l2p") next.lowerStreakL2P = 0;
        else next.lowerStreakP2L = 0;
      }
      next.consecutiveMisses += 1;
      return { progress: next, event: "miss" };
    }

    // Mastered phase: flower is NEVER revoked, but 2 misses in a row enters re-learning.
    if (next.needsRelearning) {
      next.relearnStreak = 0;
      next.consecutiveMisses += 1;
      return { progress: next, event: "miss" };
    }

    next.consecutiveMisses += 1;
    if (next.consecutiveMisses >= RELEARN_MISS_TRIGGER) {
      next.needsRelearning = true;
      next.relearnStreak = 0;
      return { progress: next, event: "relearn_entered" };
    }
    return { progress: next, event: "miss" };
  }

  // Clean first-try pass
  next.consecutiveMisses = 0;

  if (next.phase === "paired") {
    if (dir === "l2p") {
      next.pairedStreakL2P = Math.min(PAIRED_TARGET, next.pairedStreakL2P + 1);
    } else {
      next.pairedStreakP2L = Math.min(PAIRED_TARGET, next.pairedStreakP2L + 1);
    }

    if (next.pairedStreakP2L >= PAIRED_TARGET && next.pairedStreakL2P >= PAIRED_TARGET) {
      next.phase = "split";
      next.upperStreakP2L = 0;
      next.upperStreakL2P = 0;
      next.lowerStreakP2L = 0;
      next.lowerStreakL2P = 0;
      next.upperMastered = false;
      next.lowerMastered = false;
      return { progress: next, event: "split" };
    }
    return { progress: next, event: "paired_pass" };
  }

  if (next.phase === "split") {
    if (form === "upper") {
      if (!next.upperMastered) {
        if (dir === "l2p") {
          next.upperStreakL2P = Math.min(SPLIT_TARGET, next.upperStreakL2P + 1);
        } else {
          next.upperStreakP2L = Math.min(SPLIT_TARGET, next.upperStreakP2L + 1);
        }
        if (next.upperStreakP2L >= SPLIT_TARGET && next.upperStreakL2P >= SPLIT_TARGET) {
          next.upperMastered = true;
          return { progress: next, event: "upper_done" };
        }
      }
      return { progress: next, event: "split_pass" };
    }

    if (form === "lower") {
      if (dir === "l2p") {
        next.lowerStreakL2P = Math.min(SPLIT_TARGET, next.lowerStreakL2P + 1);
      } else {
        next.lowerStreakP2L = Math.min(SPLIT_TARGET, next.lowerStreakP2L + 1);
      }
      if (next.lowerStreakP2L >= SPLIT_TARGET && next.lowerStreakL2P >= SPLIT_TARGET) {
        next.lowerMastered = true;
        next.mastered = true;
        next.phase = "mastered";
        next.needsRelearning = false;
        next.relearnStreak = 0;
        next.unlockedAt = next.unlockedAt || now;
        return { progress: next, event: "mastered" };
      }
      return { progress: next, event: "split_pass" };
    }

    return { progress: next, event: "split_pass" };
  }

  // Mastered phase pass
  if (next.needsRelearning) {
    next.relearnStreak = Math.min(RELEARN_TARGET, next.relearnStreak + 1);
    if (next.relearnStreak >= RELEARN_TARGET) {
      next.needsRelearning = false;
      next.relearnStreak = 0;
      next.consecutiveMisses = 0;
      return { progress: next, event: "relearn_complete" };
    }
    return { progress: next, event: "relearn_pass" };
  }

  // Normal mastered review: finish upper mastery silently if not done yet
  if (form === "upper" && !next.upperMastered) {
    if (dir === "l2p") {
      next.upperStreakL2P = Math.min(SPLIT_TARGET, next.upperStreakL2P + 1);
    } else {
      next.upperStreakP2L = Math.min(SPLIT_TARGET, next.upperStreakP2L + 1);
    }
    if (next.upperStreakP2L >= SPLIT_TARGET && next.upperStreakL2P >= SPLIT_TARGET) {
      next.upperMastered = true;
    }
  }
  return { progress: next, event: "review_pass" };
}

/**
 * Compute adaptive working-set size (2-4) from the last 10 Sound Hunt results.
 */
export function computeTargetWorkingSize(recentHuntResults = []) {
  const window = Array.isArray(recentHuntResults)
    ? recentHuntResults.slice(-RECENT_WINDOW)
    : [];
  if (window.length < RECENT_WINDOW) {
    return INITIAL_WORKING_SET;
  }
  const passes = window.filter(Boolean).length;
  const rate = passes / window.length;
  if (rate >= EXPAND_THRESHOLD) return MAX_WORKING_SET;
  if (rate < SHRINK_THRESHOLD) return MIN_WORKING_SET;
  return INITIAL_WORKING_SET;
}

/**
 * Rank progress weight for deferral when shrinking the working set:
 * lower score = less progress = safer to defer back to waiting queue.
 */
function progressWeight(p) {
  if (p.needsRelearning) return 1000 + p.relearnStreak;
  if (p.phase === "split") {
    return 100 + (p.lowerStreakP2L + p.lowerStreakL2P) * 10 + (p.upperStreakP2L + p.upperStreakL2P);
  }
  const pairedSum = p.pairedStreakP2L + p.pairedStreakL2P;
  if (pairedSum > 0) return 10 + pairedSum;
  if (p.attempts > 0) return 1;
  return 0;
}

/**
 * Synchronize the active in-progress sound IDs with mastery state and targetSize.
 * Preserves curriculum order and saved progress on deferred letters.
 */
export function syncInProgressSet(
  allSounds,
  masteryMap,
  currentInProgressIds = [],
  targetSize = INITIAL_WORKING_SET
) {
  const orderMap = new Map(allSounds.map((s, idx) => [s.id, idx]));
  const desired = Math.max(MIN_WORKING_SET, Math.min(MAX_WORKING_SET, Number(targetSize) || INITIAL_WORKING_SET));

  const needsWork = (id) => {
    const p = getLetterProgress(masteryMap, id);
    return !p.mastered || p.needsRelearning;
  };

  // 1. Keep valid in-progress IDs that still need work (deduplicated)
  const activeSet = [];
  const seen = new Set();
  for (const id of Array.isArray(currentInProgressIds) ? currentInProgressIds : []) {
    if (!orderMap.has(id) || seen.has(id) || !needsWork(id)) continue;
    activeSet.push(id);
    seen.add(id);
  }

  // 2. Always include any mastered sound currently flagged for re-learning
  for (const s of allSounds) {
    const p = getLetterProgress(masteryMap, s.id);
    if (p.needsRelearning && !seen.has(s.id)) {
      activeSet.push(s.id);
      seen.add(s.id);
    }
  }

  // 3. If shrinking above desired targetSize, defer lowest-progress non-relearning sound(s)
  while (activeSet.length > desired) {
    const deferrable = activeSet
      .map((id, idx) => ({
        id,
        idx,
        progress: getLetterProgress(masteryMap, id),
        order: orderMap.get(id)
      }))
      .filter((item) => !item.progress.needsRelearning);

    if (!deferrable.length) break;

    deferrable.sort((a, b) => {
      const wa = progressWeight(a.progress);
      const wb = progressWeight(b.progress);
      if (wa !== wb) return wa - wb;
      return b.order - a.order;
    });

    const removeId = deferrable[0].id;
    const removePos = activeSet.indexOf(removeId);
    if (removePos !== -1) {
      activeSet.splice(removePos, 1);
      seen.delete(removeId);
    }
  }

  // 4. If below desired targetSize, bring in previously started/deferred unmastered letters first,
  //    then brand-new letters in Toddlers Can Read curriculum order.
  if (activeSet.length < desired) {
    const candidates = allSounds
      .map((s, order) => ({
        id: s.id,
        order,
        progress: getLetterProgress(masteryMap, s.id)
      }))
      .filter((item) => !seen.has(item.id) && !item.progress.mastered);

    candidates.sort((a, b) => {
      const aStarted =
        a.progress.phase === "split" ||
        a.progress.pairedStreakP2L > 0 ||
        a.progress.pairedStreakL2P > 0 ||
        a.progress.attempts > 0
          ? 0
          : 1;
      const bStarted =
        b.progress.phase === "split" ||
        b.progress.pairedStreakP2L > 0 ||
        b.progress.pairedStreakL2P > 0 ||
        b.progress.attempts > 0
          ? 0
          : 1;
      if (aStarted !== bStarted) return aStarted - bStarted;
      return a.order - b.order;
    });

    for (const item of candidates) {
      if (activeSet.length >= desired) break;
      activeSet.push(item.id);
      seen.add(item.id);
    }
  }

  return activeSet;
}

/**
 * Choose which form ("paired" | "upper" | "lower") to drill for a letter.
 */
export function pickDrillForm(rawProgress, lastForm = null, rng = Math.random) {
  const p = normalizeLetterProgress(rawProgress);

  if (p.phase === "paired") {
    return "paired";
  }

  if (p.phase === "split") {
    if (p.upperMastered) {
      return "lower";
    }
    const upperSum = p.upperStreakP2L + p.upperStreakL2P;
    const lowerSum = p.lowerStreakP2L + p.lowerStreakL2P;
    if (upperSum < lowerSum) return "upper";
    if (lowerSum < upperSum) return "lower";
    return lastForm === "upper" ? "lower" : "upper";
  }

  // Mastered & re-learning: drill lowercase to rebuild core reading fluency
  if (p.needsRelearning) {
    return "lower";
  }

  // Mastered review
  if (!p.upperMastered) {
    return "upper";
  }
  return rng() < 0.7 ? "lower" : "upper";
}

/**
 * Choose which direction ("p2l" | "l2p") to drill for a given letter & form.
 */
export function pickDrillDirection(rawProgress, form = "paired", lastDirection = null, rng = Math.random) {
  const p = normalizeLetterProgress(rawProgress);

  if (p.phase === "paired") {
    const p2lDone = p.pairedStreakP2L >= PAIRED_TARGET;
    const l2pDone = p.pairedStreakL2P >= PAIRED_TARGET;
    if (p2lDone && !l2pDone) return "l2p";
    if (l2pDone && !p2lDone) return "p2l";
    if (p.pairedStreakP2L < p.pairedStreakL2P) return "p2l";
    if (p.pairedStreakL2P < p.pairedStreakP2L) return "l2p";
    return lastDirection === "p2l" ? "l2p" : "p2l";
  }

  if (p.phase === "split") {
    const sP2L = form === "upper" ? p.upperStreakP2L : p.lowerStreakP2L;
    const sL2P = form === "upper" ? p.upperStreakL2P : p.lowerStreakL2P;
    const p2lDone = sP2L >= SPLIT_TARGET;
    const l2pDone = sL2P >= SPLIT_TARGET;
    if (p2lDone && !l2pDone) return "l2p";
    if (l2pDone && !p2lDone) return "p2l";
    if (sP2L < sL2P) return "p2l";
    if (sL2P < sP2L) return "l2p";
    return lastDirection === "p2l" ? "l2p" : "p2l";
  }

  // Mastered review or re-learning: alternate cleanly so both directions stay sharp
  if (lastDirection === "p2l") return "l2p";
  if (lastDirection === "l2p") return "p2l";
  return rng() < 0.5 ? "p2l" : "l2p";
}

/**
 * Pick the next target sound for Sound Hunt / Sound Match:
 *   ~80% from inProgressIds, ~20% from mastered (non-relearning) review sounds.
 */
export function pickSoundTarget(
  allSounds,
  masteryMap,
  inProgressIds = [],
  lastTargetId = null,
  rng = Math.random
) {
  if (!allSounds.length) return null;

  const inProgressSet = new Set(inProgressIds);
  const inProgressPool = allSounds.filter((s) => inProgressSet.has(s.id));
  const reviewPool = allSounds.filter((s) => {
    if (inProgressSet.has(s.id)) return false;
    const p = getLetterProgress(masteryMap, s.id);
    return p.mastered && !p.needsRelearning;
  });

  let pool;
  if (inProgressPool.length && reviewPool.length) {
    pool = rng() < IN_PROGRESS_RATIO ? inProgressPool : reviewPool;
  } else if (inProgressPool.length) {
    pool = inProgressPool;
  } else if (reviewPool.length) {
    pool = reviewPool;
  } else {
    pool = allSounds;
  }

  const nonRepeat = pool.filter((s) => s.id !== lastTargetId);
  const drawPool = nonRepeat.length ? nonRepeat : pool;
  const idx = Math.floor(rng() * drawPool.length);
  return drawPool[Math.min(drawPool.length - 1, idx)];
}
