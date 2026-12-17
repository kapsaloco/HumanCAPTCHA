import type { AnswerRecord, Difficulty, HumanCaptchaResult } from "../types";
import {
  FAILURE_CLASSIFICATIONS,
  FALLBACK_TRAITS,
  IMPOSSIBLE_CLASSIFICATIONS,
  SUCCESS_CLASSIFICATIONS,
} from "../comedy/classifications";
import {
  FAILURE_MESSAGES,
  FAILURE_VERDICTS,
  IMPOSSIBLE_FAILURE_MESSAGES,
  IMPOSSIBLE_FAILURE_VERDICTS,
  SUCCESS_VERDICTS,
} from "../comedy/messages";
import type { RandomFn } from "./session";

const DIFFICULTY_PROFILE: Record<
  Difficulty,
  { baseScore: number; passThreshold: number; variance: number; chaosFailChance: number }
> = {
  random: {
    baseScore: 46,
    passThreshold: 55,
    variance: 18,
    chaosFailChance: 0.1,
  },
  easy: {
    baseScore: 56,
    passThreshold: 48,
    variance: 14,
    chaosFailChance: 0.04,
  },
  medium: {
    baseScore: 46,
    passThreshold: 56,
    variance: 18,
    chaosFailChance: 0.1,
  },
  hard: {
    baseScore: 36,
    passThreshold: 64,
    variance: 22,
    chaosFailChance: 0.18,
  },
  impossible: {
    baseScore: 18,
    passThreshold: 101,
    variance: 12,
    chaosFailChance: 1,
  },
};

function pickOne<T>(items: readonly T[], rng: RandomFn): T {
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index]!;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function collectTraits(answers: readonly AnswerRecord[], rng: RandomFn): string[] {
  const seen = new Set<string>();
  const collected: string[] = [];

  for (const answer of answers) {
    if (answer.trait && !seen.has(answer.trait)) {
      seen.add(answer.trait);
      collected.push(answer.trait);
    }
  }

  // Ensure every report displays 3-4 distinct characteristics
  const targetCount = 4;
  const remaining = FALLBACK_TRAITS.filter((trait) => !seen.has(trait));
  while (collected.length < targetCount && remaining.length > 0) {
    const index = Math.min(remaining.length - 1, Math.floor(rng() * remaining.length));
    const [candidate] = remaining.splice(index, 1);
    if (candidate) {
      seen.add(candidate);
      collected.push(candidate);
    }
  }

  return collected.slice(0, targetCount);
}

export function evaluateHumanity(
  answers: readonly AnswerRecord[],
  difficulty: Difficulty,
  attempts: number,
  rng: RandomFn = Math.random,
  options?: { fairMode?: boolean },
): HumanCaptchaResult {
  const profile = DIFFICULTY_PROFILE[difficulty];
  const answerSum = answers.reduce((total, ans) => total + ans.scoreDelta, 0);
  const averageDelta = answers.length > 0 ? answerSum / answers.length : 0;

  // Map average answer delta (-20..+16) into a meaningful fictional swing
  const normalizedSwing = averageDelta * 2.1;
  const randomOffset = (rng() * 2 - 1) * profile.variance;
  const rawScore = profile.baseScore + normalizedSwing + randomOffset;
  const isImpossible = difficulty === "impossible";
  let humanityScore = isImpossible
    ? roundToOneDecimal(clamp(rawScore, 0.3, 39.9))
    : roundToOneDecimal(clamp(rawScore, 7.3, 98.9));

  const hasBotTrap = answers.some((ans) => ans.botTrap === true);
  const chaosTriggered = isImpossible
    ? true
    : options?.fairMode
      ? false
      : rng() < profile.chaosFailChance;
  const verified =
    !isImpossible && !hasBotTrap && humanityScore >= profile.passThreshold && !chaosTriggered;

  // Keep score visually coherent with pass/fail outcome
  if (hasBotTrap) {
    humanityScore = roundToOneDecimal(clamp(10 + rng() * 14.9, 8.4, 24.9));
  } else if (!verified && humanityScore >= profile.passThreshold) {
    humanityScore = roundToOneDecimal(clamp(profile.passThreshold - 6 - rng() * 14, 12.4, 49.8));
  }

  const traits = collectTraits(answers, rng);

  if (verified) {
    return {
      verified: true,
      humanityScore,
      classification: pickOne(SUCCESS_CLASSIFICATIONS, rng),
      difficulty,
      verificationMethod: "questionnaire",
      attempts,
      traits,
      verdict: pickOne(SUCCESS_VERDICTS, rng),
      disclaimer: "Fictional entertainment result",
    };
  }

  return {
    verified: false,
    humanityScore,
    classification: pickOne(
      isImpossible ? IMPOSSIBLE_CLASSIFICATIONS : FAILURE_CLASSIFICATIONS,
      rng,
    ),
    difficulty,
    verificationMethod: "questionnaire",
    attempts,
    traits,
    verdict: pickOne(isImpossible ? IMPOSSIBLE_FAILURE_VERDICTS : FAILURE_VERDICTS, rng),
    failureReason: pickOne(isImpossible ? IMPOSSIBLE_FAILURE_MESSAGES : FAILURE_MESSAGES, rng),
    disclaimer: "Fictional entertainment result",
  };
}
