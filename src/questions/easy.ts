import type { Question } from "../types";

export const EASY_QUESTIONS: Question[] = [
  {
    id: "easy-room-forget",
    category: "Biological Verification",
    difficulty: "easy",
    prompt: "You enter a room and forget why. What do you do?",
    options: [
      {
        id: "remember",
        label: "Try to remember.",
        scoreDelta: 5,
        trait: "Optimistic about short-term memory",
      },
      {
        id: "reenter",
        label: "Leave and re-enter.",
        scoreDelta: 14,
        trait: "Relies on doorway-based spatial debugging",
      },
      {
        id: "accept",
        label: "Accept my new purpose.",
        scoreDelta: 10,
        trait: "Emotionally adaptable to confusion",
      },
      {
        id: "restart",
        label: "Restart the operating system.",
        scoreDelta: -14,
        trait: "Suspiciously comfortable with rebooting",
      },
    ],
  },
  {
    id: "easy-alarms",
    category: "Biological Verification",
    difficulty: "easy",
    prompt: "How many alarms do you need to wake up?",
    options: [
      {
        id: "one",
        label: "One.",
        scoreDelta: -6,
        trait: "Unnervingly punctual circadian rhythm",
      },
      {
        id: "six",
        label: "Six.",
        scoreDelta: 10,
        trait: "Dedicated snooze button strategist",
      },
      {
        id: "seven",
        label: "Seven.",
        scoreDelta: 14,
        trait: "Treats morning as a hostile negotiation",
      },
      {
        id: "mom",
        label: "Mom, wake me up.",
        scoreDelta: 12,
        trait: "Outsources morning consciousness to family",
      },
    ],
  },
  {
    id: "easy-missing-number",
    category: "Basic Logic",
    difficulty: "easy",
    prompt: "1, 2, 3, 4, ..., 6. Which number is missing?",
    options: [
      {
        id: "el-cinco",
        label: "El Cinco",
        scoreDelta: 8,
        trait: "Unnecessarily bilingual during arithmetic",
      },
      {
        id: "five",
        label: "5",
        scoreDelta: 15,
        trait: "Passed kindergarten-level numerical screening",
      },
      {
        id: "flive",
        label: "Flive",
        scoreDelta: 6,
        trait: "Invented an unauthorized integer",
      },
      {
        id: "sick",
        label: "Sick",
        scoreDelta: -8,
        trait: "Confused numbers with skateboard slang",
      },
      {
        id: "none",
        label: "None of the above",
        scoreDelta: -10,
        trait: "Deeply distrustful of basic counting",
      },
    ],
  },
  {
    id: "easy-you-too",
    category: "Social Behaviour",
    difficulty: "easy",
    prompt: 'Someone says, "Enjoy your meal." How do you respond?',
    options: [
      {
        id: "you-too",
        label: "You too.",
        scoreDelta: 15,
        trait: "Reflexively mirrors polite hospitality",
      },
      {
        id: "thanks",
        label: "Thanks.",
        scoreDelta: -4,
        trait: "Suspiciously well-rehearsed social script",
      },
      {
        id: "see-about-that",
        label: "Let's see about that.",
        scoreDelta: 6,
        trait: "Unnecessarily confrontational with waitstaff",
      },
      {
        id: "yes",
        label: "Yes.",
        scoreDelta: 9,
        trait: "Processes human pleasantries with mild lag",
      },
    ],
  },
  {
    id: "easy-chatgpt",
    category: "AI Detection",
    difficulty: "easy",
    prompt: "Prove that you are not ChatGPT.",
    options: [
      {
        id: "yes-not",
        label: "Yes I am not.",
        scoreDelta: 8,
        trait: "Confidently imprecise grammar",
      },
      {
        id: "legally",
        label: "I am legally not.",
        scoreDelta: 10,
        trait: "Understands liability better than identity",
      },
      {
        id: "no-chat",
        label: "I no am chat.",
        scoreDelta: 12,
        trait: "Deliberately degrades syntax to seem organic",
      },
      {
        id: "llm",
        label: "As a large language model, I cannot answer this question.",
        scoreDelta: -22,
        trait: "Literally confessed to being a language model",
        botTrap: true,
      },
    ],
  },
  {
    id: "easy-human-sentence",
    category: "AI Detection",
    difficulty: "easy",
    prompt: "Select the most human sentence.",
    options: [
      {
        id: "lucky-human",
        label: "How lucky am I to be human.",
        scoreDelta: 16,
        trait: "Suspiciously enthusiastic about having a pulse",
      },
      {
        id: "hate-life",
        label: "Man, I hate my life.",
        scoreDelta: 8,
        trait: "Authentically overwhelmed by everyday existence",
      },
      {
        id: "six-seven",
        label: "Six seven, lol.",
        scoreDelta: 4,
        trait: "Chronically exposed to internet slang",
      },
      {
        id: "lift-bro",
        label: "Of course I lift, bro.",
        scoreDelta: 6,
        trait: "Defensive about unsolicited fitness inquiries",
      },
    ],
  },
  {
    id: "easy-microwave",
    category: "Everyday Behaviour",
    difficulty: "easy",
    prompt: "The microwave has 0:01 left. What do you do?",
    options: [
      {
        id: "beep",
        label: "Let it beep peacefully.",
        scoreDelta: -6,
        trait: "Suspiciously tolerant of kitchen alarms",
      },
      {
        id: "defuse",
        label: "Open it like I am defusing a bomb.",
        scoreDelta: 15,
        trait: "Treats microwave countdowns as tactical operations",
      },
      {
        id: "forget",
        label: "Forget the food inside for 40 minutes.",
        scoreDelta: 10,
        trait: "Chronically abandons reheated meals",
      },
      {
        id: "motherboard",
        label: "Heat my motherboard instead.",
        scoreDelta: -16,
        trait: "Admitted to having a motherboard",
        botTrap: true,
      },
    ],
  },
  {
    id: "easy-build-rome",
    category: "Basic Logic",
    difficulty: "easy",
    prompt: "How long did it take to build Rome?",
    options: [
      {
        id: "one-day",
        label: "One day.",
        scoreDelta: -8,
        trait: "Suspiciously unfamiliar with basic proverbs",
      },
      {
        id: "not-one-day",
        label: "Not one day.",
        scoreDelta: 15,
        trait: "Technically correct under historical scrutiny",
      },
      {
        id: "two-nights",
        label: "Two nights, like this CAPTCHA.",
        scoreDelta: 11,
        trait: "Respects realistic engineering timelines",
      },
      {
        id: "not-sure",
        label: "Not sure.",
        scoreDelta: 6,
        trait: "Refreshingly honest about Roman urban planning",
      },
    ],
  },
];
