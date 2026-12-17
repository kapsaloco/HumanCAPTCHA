import type {
  AnswerRecord,
  Difficulty,
  HumanCaptchaResult,
  PublicQuestion,
  Question,
} from "../types";
import { DEFAULT_QUESTION_COUNT } from "../questions";

export type RandomFn = () => number;

function shuffle<T>(items: readonly T[], rng: RandomFn): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export class CaptchaSession {
  private difficulty: Difficulty;
  private questions: Question[] = [];
  private answers = new Map<string, AnswerRecord>();
  private currentIndex = 0;
  private attempts = 0;
  private lastResult: HumanCaptchaResult | null = null;
  private readonly rng: RandomFn;

  constructor(difficulty: Difficulty = "random", rng: RandomFn = Math.random) {
    this.difficulty = difficulty;
    this.rng = rng;
  }

  getDifficulty(): Difficulty {
    return this.difficulty;
  }

  setDifficulty(difficulty: Difficulty): void {
    this.difficulty = difficulty;
  }

  getAttempts(): number {
    return this.attempts;
  }

  getLastResult(): HumanCaptchaResult | null {
    return this.lastResult;
  }

  setLastResult(result: HumanCaptchaResult): void {
    this.lastResult = result;
  }

  startAttempt(pool: readonly Question[], requestedCount?: number): void {
    const targetCount = Math.max(
      1,
      Math.min(requestedCount ?? DEFAULT_QUESTION_COUNT, pool.length),
    );

    this.questions = shuffle(pool, this.rng)
      .slice(0, targetCount)
      .map((q) => ({
        ...q,
        options: shuffle(q.options, this.rng),
      }));
    this.answers.clear();
    this.currentIndex = 0;
    this.attempts += 1;
  }

  startServerAttempt(questions: readonly PublicQuestion[]): void {
    this.questions = questions.map((q) => ({
      ...q,
      options: q.options.map((opt) => ({ ...opt, scoreDelta: 0 })),
    }));
    this.answers.clear();
    this.currentIndex = 0;
    this.attempts += 1;
  }

  getQuestions(): readonly Question[] {
    return this.questions;
  }

  getCurrentIndex(): number {
    return this.currentIndex;
  }

  getTotalQuestions(): number {
    return this.questions.length;
  }

  getCurrentQuestion(): Question | undefined {
    return this.questions[this.currentIndex];
  }

  selectAnswer(optionId: string): AnswerRecord | null {
    const question = this.getCurrentQuestion();
    if (!question) {
      return null;
    }

    const option = question.options.find((opt) => opt.id === optionId);
    if (!option) {
      return null;
    }

    const record: AnswerRecord = {
      questionId: question.id,
      optionId: option.id,
      label: option.label,
      scoreDelta: option.scoreDelta,
      ...(option.trait !== undefined ? { trait: option.trait } : {}),
      ...(option.botTrap === true ? { botTrap: true } : {}),
    };

    this.answers.set(question.id, record);
    return record;
  }

  getSelectedOptionId(questionId?: string): string | undefined {
    const targetId = questionId ?? this.getCurrentQuestion()?.id;
    if (!targetId) {
      return undefined;
    }
    return this.answers.get(targetId)?.optionId;
  }

  canGoPrev(): boolean {
    return this.currentIndex > 0;
  }

  canGoNext(): boolean {
    return this.getSelectedOptionId() !== undefined;
  }

  isLastQuestion(): boolean {
    return this.questions.length > 0 && this.currentIndex === this.questions.length - 1;
  }

  prev(): boolean {
    if (!this.canGoPrev()) {
      return false;
    }
    this.currentIndex -= 1;
    return true;
  }

  next(): boolean {
    if (!this.canGoNext() || this.currentIndex >= this.questions.length - 1) {
      return false;
    }
    this.currentIndex += 1;
    return true;
  }

  getAnswers(): AnswerRecord[] {
    const ordered: AnswerRecord[] = [];
    for (const question of this.questions) {
      const answer = this.answers.get(question.id);
      if (answer) {
        ordered.push(answer);
      }
    }
    return ordered;
  }

  reset(): void {
    this.questions = [];
    this.answers.clear();
    this.currentIndex = 0;
    this.attempts = 0;
    this.lastResult = null;
  }
}
