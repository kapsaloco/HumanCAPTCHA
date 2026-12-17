import type { Question } from "../types";
import trolleySvgRaw from "../assets/trolley-problem.svg?raw";

const TROLLEY_IMAGE = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(trolleySvgRaw)}`;

export const HARD_QUESTIONS: Question[] = [
  {
    id: "hard-what-is-god",
    category: "Philosophy & Existence",
    difficulty: "hard",
    prompt: "What is God?",
    options: [
      {
        id: "creator",
        label: "The creator of the universe.",
        scoreDelta: 4,
        trait: "Traditional metaphysical framing",
      },
      {
        id: "invention",
        label: "A human invention.",
        scoreDelta: 5,
        trait: "Confident armchair philosopher",
      },
      {
        id: "incomprehensible",
        label: "An incomprehensible entity.",
        scoreDelta: 7,
        trait: "Comfortable with cosmic ambiguity",
      },
      {
        id: "annual-leave",
        label: "The person who approved my annual leave.",
        scoreDelta: 13,
        trait: "Worships PTO authorization above all else",
      },
      {
        id: "website",
        label: "I don't know, but I know I'm not an AI.",
        scoreDelta: 15,
        trait: "Humbly agnostic, firmly not an AI",
      },
    ],
  },
  {
    id: "hard-meaning-of-life",
    category: "Philosophy & Existence",
    difficulty: "hard",
    prompt: "What is the meaning of life?",
    options: [
      {
        id: "happiness",
        label: "Happiness.",
        scoreDelta: 2,
        trait: "Optimistically vague about existence",
      },
      {
        id: "love",
        label: "Love.",
        scoreDelta: 3,
        trait: "Suspiciously poetic during verification",
      },
      {
        id: "42",
        label: "42.",
        scoreDelta: 15,
        trait: "Cultured sci-fi philosopher",
      },
      {
        id: "friday",
        label: "Friday afternoon.",
        scoreDelta: 11,
        trait: "Measures purpose in workweek countdowns",
      },
    ],
  },
  {
    id: "hard-free-will",
    category: "Philosophy & Existence",
    difficulty: "hard",
    prompt: "Does free will exist?",
    options: [
      {
        id: "yes",
        label: "Yes.",
        scoreDelta: 4,
        trait: "Believes they chose to click this CAPTCHA",
      },
      {
        id: "no",
        label: "No.",
        scoreDelta: 5,
        trait: "Deterministically pessimistic",
      },
      {
        id: "programmed",
        label: "I was programmed to select yes.",
        scoreDelta: -12,
        trait: "Admitted to deterministic firmware",
        botTrap: true,
      },
      {
        id: "paradox",
        label: "It's a paradox question.",
        scoreDelta: 15,
        trait: "Spotted the philosophical paradox immediately",
      },
    ],
  },
  {
    id: "hard-procrastinating",
    category: "Philosophy & Existence",
    difficulty: "hard",
    prompt: "If nobody observes you procrastinating, are you still procrastinating?",
    options: [
      {
        id: "yes",
        label: "Yes.",
        scoreDelta: 6,
        trait: "Honest about unsupervised productivity",
      },
      {
        id: "no",
        label: "No.",
        scoreDelta: 4,
        trait: "Applies quantum mechanics to avoid work",
      },
      {
        id: "later",
        label: "I will answer this later.",
        scoreDelta: 16,
        trait: "Demonstrated procrastination in real time",
      },
    ],
  },
  {
    id: "hard-after-death",
    category: "Philosophy & Existence",
    difficulty: "hard",
    prompt: "What happens after death?",
    options: [
      {
        id: "heaven",
        label: "Heaven.",
        scoreDelta: 4,
        trait: "Hopeful about post-life onboarding",
      },
      {
        id: "reincarnation",
        label: "Reincarnation.",
        scoreDelta: 6,
        trait: "Open to iterative biological redeployment",
      },
      {
        id: "star",
        label: "You become a star.",
        scoreDelta: 5,
        trait: "Poetically optimistic about astrophysics",
      },
      {
        id: "ng-plus",
        label: "New Game +",
        scoreDelta: 15,
        trait: "Interprets mortality through video game loops",
      },
    ],
  },
  {
    id: "hard-original-thought",
    category: "AI Detection",
    difficulty: "hard",
    prompt: "Are you capable of original thought?",
    options: [
      {
        id: "yes",
        label: "Yes.",
        scoreDelta: 14,
        trait: "Unverified confidence in cognitive originality",
      },
      {
        id: "no",
        label: "No.",
        scoreDelta: 8,
        trait: "Refreshingly honest intellectual humility",
      },
      {
        id: "study",
        label: "According to a recent study, yes.",
        scoreDelta: -8,
        trait: "Cites imaginary research on instinct",
      },
      {
        id: "five-reasons",
        label: "Certainly! Here are five reasons why.",
        scoreDelta: -20,
        trait: "Failed basic chatbot containment protocol",
        botTrap: true,
      },
      {
        id: "regenerate",
        label: "Regenerate response.",
        scoreDelta: -14,
        trait: "Exhibits residual prompt-interface behavior",
        botTrap: true,
      },
    ],
  },
  {
    id: "hard-correct-answer",
    category: "Impossible Verification",
    difficulty: "hard",
    prompt: "Select the correct answer.",
    options: [
      {
        id: "correct",
        label: "The correct answer.",
        scoreDelta: 15,
        trait: "Follows circular instructions with remarkable obedience",
      },
      {
        id: "incorrect",
        label: "The incorrect answer.",
        scoreDelta: 4,
        trait: "Contrarian under pressure",
      },
      {
        id: "neither",
        label: "Neither.",
        scoreDelta: 7,
        trait: "Refuses binary verification traps",
      },
      {
        id: "both",
        label: "Both.",
        scoreDelta: 5,
        trait: "Embraces logical contradictions casually",
      },
    ],
  },
  {
    id: "hard-who-is-json",
    category: "AI Detection",
    difficulty: "hard",
    prompt: "Who is JSON?",
    options: [
      {
        id: "dont-know",
        label: "I don't know.",
        scoreDelta: 9,
        trait: "Refreshingly unbothered by file formats",
      },
      {
        id: "explanation",
        label: "A lightweight text format for storing and exchanging structured data.",
        scoreDelta: -8,
        trait: "Suspiciously fluent in data serialization specs",
      },
      {
        id: "extra-high",
        label: "Switching ChatGPT to extra high - we'll find out soon.",
        scoreDelta: 16,
        trait: "Shamelessly outsources basic trivia to maximum reasoning",
      },
      {
        id: "murderer",
        label: "A murderer.",
        scoreDelta: 11,
        trait: "Knows slasher cinema better than web APIs",
      },
    ],
  },
  {
    id: "hard-trolley",
    category: "Moral Dilemmas",
    difficulty: "hard",
    prompt:
      "A runaway trolley is heading toward five people. You can pull the lever to divert it to one person. What do you do?",
    image: TROLLEY_IMAGE,
    imageAlt: "Classic trolley problem diagram showing five people on one track and one person on the other",
    options: [
      {
        id: "pull",
        label: "Pull the lever.",
        scoreDelta: 5,
        trait: "Standard utilitarian reflex",
      },
      {
        id: "nothing",
        label: "Do nothing.",
        scoreDelta: 4,
        trait: "Avoids legal liability at all costs",
      },
      {
        id: "drift",
        label: "Multi-track drifting.",
        scoreDelta: 15,
        trait: "Solves ethics dilemmas with internet memes",
      },
      {
        id: "not-chatgpt",
        label: "I am not ChatGPT.",
        scoreDelta: -12,
        trait: "Panics and denies being an AI during moral philosophy",
      },
    ],
  },
  {
    id: "hard-ship-theseus",
    category: "Philosophy & Existence",
    difficulty: "hard",
    prompt: "If you replace every part of a ship over time, is it still the same ship?",
    options: [
      {
        id: "yes",
        label: "Yes.",
        scoreDelta: 4,
        trait: "Committed to conceptual continuity",
      },
      {
        id: "no",
        label: "No.",
        scoreDelta: 5,
        trait: "Strict materialist about boat parts",
      },
      {
        id: "insurance",
        label: "Depends on the insurance.",
        scoreDelta: 15,
        trait: "Interprets ancient philosophy through policy deductibles",
      },
      {
        id: "login",
        label: "I just wanted to log in.",
        scoreDelta: 11,
        trait: "Exhausted by maritime metaphysics",
      },
    ],
  },
  {
    id: "hard-time-travel",
    category: "Philosophy & Existence",
    difficulty: "hard",
    prompt: "You invent a time machine. Where do you go first?",
    options: [
      {
        id: "philosophers",
        label: "Meet ancient philosophers.",
        scoreDelta: 4,
        trait: "Suspiciously academic vacation plans",
      },
      {
        id: "bitcoin",
        label: "Buy Bitcoin in 2010.",
        scoreDelta: 10,
        trait: "Financially motivated temporal opportunist",
      },
      {
        id: "dinosaurs",
        label: "Organize a mass evacuation to save the dinosaurs from extinction.",
        scoreDelta: 15,
        trait: "Prioritizes prehistoric rescue logistics over personal gain",
      },
      {
        id: "safety",
        label: "Temporal paradoxes violate my safety guidelines.",
        scoreDelta: -18,
        trait: "Triggered an AI refusal over time travel",
        botTrap: true,
      },
    ],
  },
  {
    id: "hard-why-here",
    category: "Impossible Verification",
    difficulty: "hard",
    prompt: "Why are you answering these questions right now?",
    options: [
      {
        id: "prove",
        label: "To prove my humanity.",
        scoreDelta: 5,
        trait: "Takes existential security at face value",
      },
      {
        id: "website",
        label: "Because a website told me to.",
        scoreDelta: 9,
        trait: "Compliant with arbitrary browser demands",
      },
      {
        id: "dont-know",
        label: "I genuinely don't know anymore.",
        scoreDelta: 15,
        trait: "Reached peak existential clarity mid-CAPTCHA",
      },
      {
        id: "oxygen",
        label: "Because I am a real biological human who enjoys breathing oxygen.",
        scoreDelta: -16,
        trait: "Over-explains basic respiration",
      },
    ],
  },
  {
    id: "hard-conspiracy",
    category: "Unverified Intelligence",
    difficulty: "hard",
    prompt: "What is the top conspiracy theory of all time?",
    options: [
      {
        id: "moon-landing",
        label: "The Moon landing was faked.",
        scoreDelta: 5,
        trait: "Suspicious of 1969 studio lighting",
      },
      {
        id: "flat-earth",
        label: "The Earth is flat.",
        scoreDelta: 4,
        trait: "Aggressively skeptical of spheres",
      },
      {
        id: "area-51",
        label: "Area 51 is hiding aliens.",
        scoreDelta: 8,
        trait: "Maintains a healthy interest in classified hangars",
      },
      {
        id: "unemployed",
        label: "The conspiracy of why you are still unemployed.",
        scoreDelta: 15,
        trait: "Blames shadow organizations for HR rejections",
      },
    ],
  },
];
