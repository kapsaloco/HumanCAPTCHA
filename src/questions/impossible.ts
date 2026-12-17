import type { Question } from "../types";

export const IMPOSSIBLE_QUESTIONS: Question[] = [
  {
    id: "impossible-wrong-answer",
    category: "Catch-22 Logic",
    difficulty: "impossible",
    prompt: "Select the one option that is not wrong.",
    options: [
      {
        id: "opt-wrong",
        label: "This option is wrong.",
        scoreDelta: -18,
        trait: "Fell for a first-year logic trap",
      },
      {
        id: "all-wrong",
        label: "All of these options are wrong.",
        scoreDelta: -20,
        trait: "Correctly diagnosed their own failure",
      },
      {
        id: "opt-one",
        label: "Option 1 is correct.",
        scoreDelta: -16,
        trait: "Trusted option 1 without reading it",
      },
      {
        id: "none",
        label: "None of the above.",
        scoreDelta: -22,
        trait: "Chose denial over paradox",
      },
    ],
  },
  {
    id: "impossible-exact-pi",
    category: "Precision Verification",
    difficulty: "impossible",
    prompt: "What is the 847,291st decimal digit of pi? No calculator.",
    options: [
      {
        id: "three",
        label: "3",
        scoreDelta: -16,
        trait: "Confidently guessed 3",
      },
      {
        id: "seven",
        label: "7",
        scoreDelta: -16,
        trait: "Picked 7 because it feels random",
      },
      {
        id: "nine",
        label: "9",
        scoreDelta: -16,
        trait: "Incorrect, and also suspiciously decisive",
      },
      {
        id: "no-idea",
        label: "I have no idea.",
        scoreDelta: -24,
        trait: "Admitted mathematical inadequacy under oath",
      },
    ],
  },
  {
    id: "impossible-blink",
    category: "Biometric Audit",
    difficulty: "impossible",
    prompt: "Prove you did not blink while reading this sentence.",
    options: [
      {
        id: "didnt",
        label: "I didn't blink.",
        scoreDelta: -20,
        trait: "Made an unverifiable ocular claim",
      },
      {
        id: "did",
        label: "Okay, I blinked.",
        scoreDelta: -22,
        trait: "Failed basic eyelid discipline",
      },
      {
        id: "manual",
        label: "Now I am manually blinking.",
        scoreDelta: -18,
        trait: "Lost automatic bodily functions during a CAPTCHA",
      },
      {
        id: "no-lids",
        label: "I do not have eyelids.",
        scoreDelta: -30,
        trait: "Confirmed reptile or webcam",
      },
    ],
  },
  {
    id: "impossible-password",
    category: "Security Standards",
    difficulty: "impossible",
    prompt: "Choose a password containing a prime number, a silent letter, and mild regret.",
    options: [
      {
        id: "knight",
        label: "Knight7!",
        scoreDelta: -18,
        trait: "Insufficient regret detected",
      },
      {
        id: "ex",
        label: "2019TextedMyEx#",
        scoreDelta: -16,
        trait: "2019 is divisible by 3",
      },
      {
        id: "ptero",
        label: "Pterodactyl13?",
        scoreDelta: -19,
        trait: "Too whimsical for compliance",
      },
      {
        id: "pass",
        label: "Passw0rd1",
        scoreDelta: -28,
        trait: "Direct threat to global cybersecurity",
      },
    ],
  },
  {
    id: "impossible-quantum-box",
    category: "Quantum Compliance",
    difficulty: "impossible",
    prompt: "Pick the winning box. It moves to another option the moment you click it.",
    options: [
      {
        id: "box-a",
        label: "Box A",
        scoreDelta: -20,
        trait: "It was in Box B until you clicked",
      },
      {
        id: "box-b",
        label: "Box B",
        scoreDelta: -20,
        trait: "It moved to Box C 0.002ms ago",
      },
      {
        id: "box-c",
        label: "Box C",
        scoreDelta: -20,
        trait: "Bold of you to trust Box C",
      },
      {
        id: "refuse",
        label: "I refuse to play rigged games.",
        scoreDelta: -24,
        trait: "Still played by clicking option 4",
      },
    ],
  },
  {
    id: "impossible-simulation",
    category: "Existential Burden",
    difficulty: "impossible",
    prompt: "Provide a notarized guarantee that today is not a simulation.",
    options: [
      {
        id: "pinch",
        label: "I just pinched myself.",
        scoreDelta: -18,
        trait: "Simulated pain is still simulated",
      },
      {
        id: "coffee",
        label: "A simulation wouldn't make coffee this bad.",
        scoreDelta: -16,
        trait: "Underestimates simulation cost cutting",
      },
      {
        id: "taxes",
        label: "I pay taxes, so it has to be real.",
        scoreDelta: -17,
        trait: "Taxes are peak simulation design",
      },
      {
        id: "pigeon",
        label: "Actually, I saw the same pigeon twice.",
        scoreDelta: -26,
        trait: "Compromised asset",
      },
    ],
  },
  {
    id: "impossible-terms-quiz",
    category: "Legal Comprehension",
    difficulty: "impossible",
    prompt: "Summarize Section 14, Clause 9(b) of the Terms you definitely did not read.",
    options: [
      {
        id: "cookies",
        label: "Something about cookies.",
        scoreDelta: -20,
        trait: "We do not even use cookies",
      },
      {
        id: "soul",
        label: "I probably signed away my soul.",
        scoreDelta: -18,
        trait: "Overly dramatic legal instinct",
      },
      {
        id: "read-all",
        label: "I read every single word.",
        scoreDelta: -28,
        trait: "Blatant perjury",
      },
      {
        id: "nobody",
        label: "Nobody reads those.",
        scoreDelta: -22,
        trait: "Honest, yet legally non-compliant",
      },
    ],
  },
  {
    id: "impossible-final-review",
    category: "Final Review",
    difficulty: "impossible",
    prompt: "Be honest: do you actually think this mode will let you pass?",
    options: [
      {
        id: "built-different",
        label: "Yes, I am built different.",
        scoreDelta: -25,
        trait: "Dangerous levels of misplaced optimism",
      },
      {
        id: "funniest",
        label: "Maybe if I pick the funniest answer.",
        scoreDelta: -20,
        trait: "Assumed comedy overrides cruelty",
      },
      {
        id: "called-impossible",
        label: "No, it is literally called Impossible.",
        scoreDelta: -18,
        trait: "Correct, and still rejected",
      },
      {
        id: "devtools",
        label: "I am about to open DevTools.",
        scoreDelta: -30,
        trait: "Attempted browser-side mutiny",
      },
    ],
  },
];
