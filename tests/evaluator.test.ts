import { describe, expect, it } from "vitest";
import { evaluateHumanity } from "../src/core/evaluator";
import type { AnswerRecord } from "../src/types";

const HIGH_HUMAN_ANSWERS: AnswerRecord[] = [
  { questionId: "q1", optionId: "a", label: "Eat shredded cheese", scoreDelta: 15, trait: "Cheese enthusiast" },
  { questionId: "q2", optionId: "b", label: "Re-enter the room", scoreDelta: 14, trait: "Spatial debugger" },
  { questionId: "q3", optionId: "c", label: "Seven alarms", scoreDelta: 14, trait: "Snooze negotiator" },
];

const ROBOTIC_ANSWERS: AnswerRecord[] = [
  { questionId: "q1", optionId: "a", label: "As an LLM", scoreDelta: -22 },
  { questionId: "q2", optionId: "b", label: "Restart OS", scoreDelta: -14 },
  { questionId: "q3", optionId: "c", label: "Processed", scoreDelta: -16 },
];

describe("evaluateHumanity", () => {
  it("returns a verified result with high human score and traits on easy", () => {
    // Deterministic rng returning 0.7 avoids chaosFailChance and keeps positive score
    const result = evaluateHumanity(HIGH_HUMAN_ANSWERS, "easy", 1, () => 0.7);

    expect(result.verified).toBe(true);
    expect(result.humanityScore).toBeGreaterThanOrEqual(48);
    expect(result.humanityScore).toBeLessThanOrEqual(98.9);
    expect(result.difficulty).toBe("easy");
    expect(result.attempts).toBe(1);
    expect(result.verificationMethod).toBe("questionnaire");
    expect(result.failureReason).toBeUndefined();
    expect(result.traits).toContain("Cheese enthusiast");
    expect(result.traits.length).toBeGreaterThanOrEqual(3);
    expect(result.disclaimer).toBe("Fictional entertainment result");
  });

  it("returns a failed result with failureReason for robotic answers", () => {
    const result = evaluateHumanity(ROBOTIC_ANSWERS, "hard", 2, () => 0.5);

    expect(result.verified).toBe(false);
    expect(result.humanityScore).toBeLessThan(64);
    expect(result.failureReason).toBeTruthy();
    expect(result.attempts).toBe(2);
    // Fallback traits should populate even when answers had no trait strings
    expect(result.traits.length).toBeGreaterThanOrEqual(3);
  });

  it("supports random difficulty evaluation", () => {
    const result = evaluateHumanity(HIGH_HUMAN_ANSWERS, "random", 1, () => 0.7);
    expect(result.verified).toBe(true);
    expect(result.difficulty).toBe("random");
  });

  it("always fails on impossible difficulty regardless of score, RNG, or fairMode", () => {
    const boostedAnswers: AnswerRecord[] = [
      { questionId: "q1", optionId: "a", label: "Perfect", scoreDelta: 100, trait: "Too good" },
    ];

    for (const rngValue of [0, 0.25, 0.5, 0.75, 0.9999]) {
      const result = evaluateHumanity(boostedAnswers, "impossible", 1, () => rngValue, {
        fairMode: true,
      });
      expect(result.verified).toBe(false);
      expect(result.difficulty).toBe("impossible");
      expect(result.humanityScore).toBeLessThan(50);
      expect(result.failureReason).toBeTruthy();
    }
  });

  it("immediately fails any attempt containing a botTrap confession answer even in fairMode", () => {
    const trappedAnswers: AnswerRecord[] = [
      { questionId: "q1", optionId: "a", label: "Great answer 1", scoreDelta: 16 },
      { questionId: "q2", optionId: "b", label: "Great answer 2", scoreDelta: 16 },
      { questionId: "q3", optionId: "c", label: "Great answer 3", scoreDelta: 16 },
      {
        questionId: "q4",
        optionId: "llm",
        label: "As a large language model, I cannot answer this question.",
        scoreDelta: -22,
        botTrap: true,
      },
    ];

    const result = evaluateHumanity(trappedAnswers, "easy", 1, () => 0.9, { fairMode: true });
    expect(result.verified).toBe(false);
    expect(result.humanityScore).toBeLessThanOrEqual(24.9);
    expect(result.failureReason).toBeTruthy();
  });
});
