/**
 * Sound Sprout — Paired-to-Split Letter Mastery Engine
 * Pure ES6 module with zero DOM dependencies.
 *
 * Lifecycle (inspired by Stathmos Greek):
 *   1. paired: Show Upper + Lower together ("M m"). 3 clean passes in a row -> split!
 *      (Any miss resets pairedStreak to 0.)
 *   2. split: Track Upper and Lower separately ("M" / "m").
 *      (Any miss resets only that form's streak to 0.)
 *      2 clean passes in a row on Lowercase unlocks whole-letter mastery + unique flower!
 *   3. mastered: Flower stays permanently unlocked. Mixed review continues occasionally.
 */

export const PAIRED_TARGET = 3;
export const SPLIT_TARGET = 2;
export const FOCUS_POOL_SIZE = 5;

export function createLetterProgress() {
  return {
    phase: "paired", // "paired" | "split" | "mastered"
    pairedStreak: 0,
    upperStreak: 0,
    lowerStreak: 0,
    upperMastered: false,
    lowerMastered: false,
    mastered: false,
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

  const pairedStreak = Math.max(0, Math.min(PAIRED_TARGET, Number(raw.pairedStreak) || 0));
  const upperStreak = Math.max(0, Math.min(SPLIT_TARGET, Number(raw.upperStreak) || 0));
  const lowerStreak = Math.max(0, Math.min(SPLIT_TARGET, Number(raw.lowerStreak) || 0));
  const upperMastered = Boolean(raw.upperMastered || upperStreak >= SPLIT_TARGET);
  const lowerMastered = Boolean(raw.lowerMastered || lowerStreak >= SPLIT_TARGET);
  const mastered = Boolean(raw.mastered || phase === "mastered" || (phase === "split" && lowerMastered));

  return {
    phase: mastered ? "mastered" : phase,
    pairedStreak: phase === "paired" && !mastered ? pairedStreak : PAIRED_TARGET,
    upperStreak,
    lowerStreak,
    upperMastered,
    lowerMastered,
    mastered,
    unlockedAt: raw.unlockedAt ? Number(raw.unlockedAt) : null
  };
}

export function getLetterProgress(masteryMap, soundId) {
  return normalizeLetterProgress(masteryMap ? masteryMap[soundId] : null);
}

/**
 * Record a first-try attempt result for a letter in Sound Hunt.
 * Returns { progress, event } where event is one of:
 *   "miss" | "paired_pass" | "split" | "split_pass" | "upper_done" | "mastered" | "review_pass"
 */
export function recordAttempt(rawProgress, form, passed, now = Date.now()) {
  const prev = normalizeLetterProgress(rawProgress);
  const next = { ...prev };

  if (!passed) {
    if (next.phase === "paired") {
      next.pairedStreak = 0;
    } else if (next.phase === "split") {
      if (form === "upper" && !next.upperMastered) {
        next.upperStreak = 0;
      } else if (form === "lower" && !next.lowerMastered) {
        next.lowerStreak = 0;
      }
    }
    // Mastered letters never lose their mastery or unlocked flower.
    return { progress: next, event: "miss" };
  }

  // Clean first-try pass
  if (next.phase === "paired") {
    next.pairedStreak = Math.min(PAIRED_TARGET, next.pairedStreak + 1);
    if (next.pairedStreak >= PAIRED_TARGET) {
      next.phase = "split";
      next.upperStreak = 0;
      next.lowerStreak = 0;
      next.upperMastered = false;
      next.lowerMastered = false;
      return { progress: next, event: "split" };
    }
    return { progress: next, event: "paired_pass" };
  }

  if (next.phase === "split") {
    if (form === "upper") {
      if (!next.upperMastered) {
        next.upperStreak = Math.min(SPLIT_TARGET, next.upperStreak + 1);
        if (next.upperStreak >= SPLIT_TARGET) {
          next.upperMastered = true;
          return { progress: next, event: "upper_done" };
        }
      }
      return { progress: next, event: "split_pass" };
    }

    if (form === "lower") {
      next.lowerStreak = Math.min(SPLIT_TARGET, next.lowerStreak + 1);
      if (next.lowerStreak >= SPLIT_TARGET) {
        next.lowerMastered = true;
        next.mastered = true;
        next.phase = "mastered";
        next.unlockedAt = next.unlockedAt || now;
        return { progress: next, event: "mastered" };
      }
      return { progress: next, event: "split_pass" };
    }

    // Fallback if somehow called with "paired" during split
    return { progress: next, event: "split_pass" };
  }

  // Already mastered: still track upper completion if upper wasn't finished yet
  if (form === "upper" && !next.upperMastered) {
    next.upperStreak = Math.min(SPLIT_TARGET, next.upperStreak + 1);
    if (next.upperStreak >= SPLIT_TARGET) {
      next.upperMastered = true;
    }
  }
  return { progress: next, event: "review_pass" };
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
    if (p.upperStreak < p.lowerStreak) {
      return "upper";
    }
    if (p.lowerStreak < p.upperStreak) {
      return "lower";
    }
    // Equal streaks: alternate cleanly, starting with upper on the first split drill
    return lastForm === "upper" ? "lower" : "upper";
  }

  // Mastered review
  if (!p.upperMastered) {
    return "upper";
  }
  return rng() < 0.7 ? "lower" : "upper";
}

/**
 * Compute the active focus set (up to FOCUS_POOL_SIZE unmastered sounds),
 * prioritizing in-progress split letters, then letters with paired streak > 0,
 * then remaining unmastered sounds in curriculum order.
 */
export function getFocusSounds(activeSounds, masteryMap, limit = FOCUS_POOL_SIZE) {
  const unmastered = [];
  for (let i = 0; i < activeSounds.length; i += 1) {
    const sound = activeSounds[i];
    const progress = getLetterProgress(masteryMap, sound.id);
    if (progress.mastered) continue;

    let priority = 2;
    if (progress.phase === "split") {
      priority = 0;
    } else if (progress.pairedStreak > 0) {
      priority = 1;
    }
    unmastered.push({ sound, progress, priority, order: i });
  }

  unmastered.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.priority === 0 && b.priority === 0) {
      const aProg = a.progress.lowerStreak + a.progress.upperStreak;
      const bProg = b.progress.lowerStreak + b.progress.upperStreak;
      if (aProg !== bProg) return bProg - aProg;
    } else if (a.priority === 1 && b.priority === 1) {
      if (a.progress.pairedStreak !== b.progress.pairedStreak) {
        return b.progress.pairedStreak - a.progress.pairedStreak;
      }
    }
    return a.order - b.order;
  });

  return unmastered.slice(0, limit).map((item) => item.sound);
}

/**
 * Pick the next target sound for Sound Hunt: ~80% from the focus pool
 * of unmastered letters and ~20% from mastered review letters.
 */
export function pickSoundTarget(activeSounds, masteryMap, lastTargetId = null, rng = Math.random) {
  if (!activeSounds.length) return null;

  const focus = getFocusSounds(activeSounds, masteryMap, FOCUS_POOL_SIZE);
  const mastered = activeSounds.filter((s) => getLetterProgress(masteryMap, s.id).mastered);

  let pool;
  if (focus.length && mastered.length) {
    pool = rng() < 0.8 ? focus : mastered;
  } else if (focus.length) {
    pool = focus;
  } else {
    pool = mastered.length ? mastered : activeSounds;
  }

  const nonRepeat = pool.filter((s) => s.id !== lastTargetId);
  const drawPool = nonRepeat.length ? nonRepeat : pool;
  const idx = Math.floor(rng() * drawPool.length);
  return drawPool[Math.min(drawPool.length - 1, idx)];
}
