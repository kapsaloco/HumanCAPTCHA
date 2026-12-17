import type { Difficulty, Question, QuestionDifficulty } from "../types";
import { EASY_QUESTIONS } from "./easy";
import { MEDIUM_QUESTIONS } from "./medium";
import { HARD_QUESTIONS } from "./hard";
import { IMPOSSIBLE_QUESTIONS } from "./impossible";

export const DEFAULT_QUESTION_COUNT = 4;

export const DIFFICULTY_META: Record<
  Difficulty,
  { label: string; subtitle: string; description: string }
> = {
  random: {
    label: "Random",
    subtitle: "Don't Lie",
    description: "Random questions across easy, medium, and hard levels",
  },
  easy: {
    label: "Easy",
    subtitle: "Casual Human",
    description: "Everyday human behaviour · Minimal psychological damage",
  },
  medium: {
    label: "Medium",
    subtitle: "Certified Human",
    description: "Social & corporate scenarios · Moderate existential discomfort",
  },
  hard: {
    label: "Hard",
    subtitle: "Ranked Human",
    description: "Philosophy, paradoxes & unpredictable evaluation",
  },
  impossible: {
    label: "Impossible",
    subtitle: "Zero Survivors",
    description: "Designed to fail no matter what you pick",
  },
};

export const QUESTION_BANK: Record<QuestionDifficulty, Question[]> = {
  easy: EASY_QUESTIONS,
  medium: MEDIUM_QUESTIONS,
  hard: HARD_QUESTIONS,
  impossible: IMPOSSIBLE_QUESTIONS,
};

const STANDARD_QUESTIONS: readonly Question[] = [
  ...EASY_QUESTIONS,
  ...MEDIUM_QUESTIONS,
  ...HARD_QUESTIONS,
];

export const ALL_QUESTIONS: readonly Question[] = [
  ...STANDARD_QUESTIONS,
  ...IMPOSSIBLE_QUESTIONS,
];

const VALID_QUESTION_DIFFICULTIES = new Set<string>(["easy", "medium", "hard", "impossible"]);

export function sanitizeCustomQuestions(customQuestions?: readonly Question[]): Question[] {
  if (!Array.isArray(customQuestions) || customQuestions.length === 0) {
    return [];
  }

  const sanitized: Question[] = [];
  const seenQuestionIds = new Set<string>();

  for (const q of customQuestions) {
    if (
      !q ||
      typeof q !== "object" ||
      typeof q.id !== "string" ||
      !q.id.trim() ||
      q.id.trim().length > 64 ||
      typeof q.prompt !== "string" ||
      !q.prompt.trim() ||
      !Array.isArray(q.options) ||
      q.options.length === 0
    ) {
      continue;
    }

    const qId = q.id.trim();
    if (seenQuestionIds.has(qId)) {
      continue;
    }

    const seenOptionIds = new Set<string>();
    const options = [];
    for (const opt of q.options) {
      if (
        !opt ||
        typeof opt !== "object" ||
        typeof opt.id !== "string" ||
        !opt.id.trim() ||
        opt.id.trim().length > 64 ||
        typeof opt.label !== "string" ||
        !opt.label.trim() ||
        typeof opt.scoreDelta !== "number" ||
        !Number.isFinite(opt.scoreDelta)
      ) {
        continue;
      }
      const optId = opt.id.trim();
      if (seenOptionIds.has(optId)) {
        continue;
      }
      seenOptionIds.add(optId);
      options.push({
        id: optId,
        label: opt.label.trim(),
        scoreDelta: opt.scoreDelta,
        ...(typeof opt.trait === "string" && opt.trait.trim() ? { trait: opt.trait.trim() } : {}),
        ...(typeof opt.reaction === "string" && opt.reaction.trim()
          ? { reaction: opt.reaction.trim() }
          : {}),
        ...(opt.botTrap === true ? { botTrap: true } : {}),
      });
    }

    if (options.length === 0) {
      continue;
    }

    seenQuestionIds.add(qId);
    const qDiff: QuestionDifficulty =
      typeof q.difficulty === "string" && VALID_QUESTION_DIFFICULTIES.has(q.difficulty)
        ? (q.difficulty as QuestionDifficulty)
        : "medium";
    const category =
      typeof q.category === "string" && q.category.trim() ? q.category.trim() : "Custom Verification";

    sanitized.push({
      id: qId,
      category,
      difficulty: qDiff,
      prompt: q.prompt.trim(),
      ...(typeof q.image === "string" && q.image.trim() ? { image: q.image.trim() } : {}),
      ...(typeof q.imageAlt === "string" && q.imageAlt.trim() ? { imageAlt: q.imageAlt.trim() } : {}),
      options,
    });
  }

  return sanitized;
}

export function resolveQuestionPool(
  difficulty: Difficulty,
  questionIds?: readonly string[],
  customQuestions?: readonly Question[],
): { pool: Question[]; usingCustomSelection: boolean } {
  const customPool = sanitizeCustomQuestions(customQuestions);

  // Admin explicitly hand-picked specific built-in (or custom) question IDs
  if (questionIds && questionIds.length > 0) {
    const catalog = new Map<string, Question>();
    for (const question of ALL_QUESTIONS) {
      catalog.set(question.id, question);
    }
    for (const question of customPool) {
      catalog.set(question.id, question);
    }

    const selected: Question[] = [];
    const seen = new Set<string>();
    for (const id of questionIds) {
      if (seen.has(id)) {
        continue;
      }
      const match = catalog.get(id);
      if (match) {
        seen.add(id);
        selected.push(match);
      }
    }

    if (selected.length > 0) {
      return {
        pool: selected,
        usingCustomSelection: true,
      };
    }
  }

  // Host site supplied a custom question bank
  if (customPool.length > 0) {
    if (difficulty !== "random") {
      const matching = customPool.filter((q) => q.difficulty === difficulty);
      if (matching.length > 0) {
        return {
          pool: matching,
          usingCustomSelection: true,
        };
      }
    }
    return {
      pool: customPool,
      usingCustomSelection: true,
    };
  }

  if (
    difficulty === "random" ||
    !Object.prototype.hasOwnProperty.call(QUESTION_BANK, difficulty)
  ) {
    return {
      pool: [...STANDARD_QUESTIONS],
      usingCustomSelection: false,
    };
  }

  return {
    pool: [...QUESTION_BANK[difficulty]],
    usingCustomSelection: false,
  };
}
