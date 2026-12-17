export const VERSION = "1.1.0";

export const ACCENT_COLORS = [
  "blue",
  "black",
  "red",
  "green",
  "pink",
  "cyan",
  "orange",
] as const;

export { HumanCaptcha } from "./core/captcha";
export { autoMountCaptchas, getCaptchaInstance } from "./core/automount";
export { evaluateHumanity } from "./core/evaluator";
export { solveProofOfWork, verifyProofOfWork } from "./core/pow";
export { generateCertificateSvg } from "./ui/certificate";
export {
  ALL_QUESTIONS,
  DEFAULT_QUESTION_COUNT,
  DIFFICULTY_META,
  QUESTION_BANK,
} from "./questions";

export type {
  AccentColor,
  AnswerRecord,
  AntiBotOptions,
  ButtonStyle,
  CaptchaSecret,
  Difficulty,
  DisplayMode,
  HumanCaptchaError,
  HumanCaptchaOptions,
  HumanCaptchaResult,
  ImpossibleFinaleKind,
  LegalDocument,
  ProofOfWorkResult,
  PublicQuestion,
  PublicQuestionOption,
  Question,
  QuestionDifficulty,
  QuestionOption,
  ResolvedTheme,
  ServerChallenge,
  ServerChallengeMetadata,
  ServerVerifyResponse,
  ServerVerifySubmission,
  Theme,
  TokenStore,
  VerificationMethod,
  VerificationSignals,
  VerifiedTokenPayload,
  VerifyChallengeRejectReason,
  WidgetRadius,
  WidgetSize,
} from "./types";
