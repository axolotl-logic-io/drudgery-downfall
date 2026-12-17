import type { ReactNode } from "react";
import { WORDS_PER_EXPERIENCE } from "@/essays/essay-words.ts";
import {
  countsWords,
  damageMultipliers,
  type Monster,
  SHORTFALL_WORDS_PER_DAMAGE,
  type Weakness,
} from "@/fights/monsters.ts";
import { formatAmount, formatCount } from "./count.ts";

const WEAKNESSES: Readonly<Record<Weakness, string>> = {
  "any-check-off": "Any check-off",
  "recurring-check-off": "Recurring task check-offs",
  "essay-words": "Essay words",
};

function weakness(monster: Monster): string {
  return WEAKNESSES[monster.weakness];
}

function hitBy(monster: Monster): string {
  return `Weak against ${weakness(monster).toLowerCase()}`;
}

function attackRules(monster: Monster): readonly string[] {
  const rules: string[] = [];
  if (monster.bite > 0) {
    rules.push(`Deals ${formatCount(monster.bite)} damage at midnight`);
  }
  if (monster.missedRecurring > 0) {
    rules.push(
      `Deals ${formatCount(monster.missedRecurring)} damage per missed recurring task`,
    );
  }
  const { wordShortfall } = monster;
  if (wordShortfall !== undefined) {
    const goal = formatCount(wordShortfall.goal);
    rules.push(
      `Deals 1 damage per ${formatCount(SHORTFALL_WORDS_PER_DAMAGE)} words below the daily goal of ${goal} (round up)`,
    );
  }
  return rules;
}

const REQUIRED_WORK: Readonly<Record<Weakness, string>> = {
  "any-check-off": "a task",
  "recurring-check-off": "a recurring task",
  "essay-words": "an essay",
};

function requiredWork(monster: Monster): string {
  return `Add ${REQUIRED_WORK[monster.weakness]} to an Active grimoire to fight the ${monster.name}.`;
}

function capacity(monster: Monster): string {
  if (countsWords(monster)) {
    const words =
      (monster.hitPoints * WORDS_PER_EXPERIENCE) /
      damageMultipliers(monster).words;
    return `${formatAmount(words)} words`;
  }
  return `${formatAmount(monster.hitPoints)} hit points`;
}

// Roman numerals for each digit of a circle below 100.
const NUMERAL_ONES = [
  "",
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
];
const NUMERAL_TENS = [
  "",
  "X",
  "XX",
  "XXX",
  "XL",
  "L",
  "LX",
  "LXX",
  "LXXX",
  "XC",
];
const DECIMAL_BASE = 10;

// A circle as a Roman numeral, as a tarot card numbers its arcana. A
// circle past the numerals shows as a number.
function circleNumeral(circle: number): string {
  const tens = NUMERAL_TENS[Math.floor(circle / DECIMAL_BASE)];
  const ones = NUMERAL_ONES[circle % DECIMAL_BASE];
  if (tens === undefined || ones === undefined) {
    return formatCount(circle);
  }
  return `${tens}${ones}`;
}

// A word for each way a fight ends, as its result shows it.
const OUTCOME_NAMES = {
  slaying: "Slain",
  defeated: "Defeated",
  fled: "Fled",
} as const;

type Outcome = keyof typeof OUTCOME_NAMES;

function resultSentence(outcome: Outcome, monster: string): string {
  if (outcome === "slaying") {
    return `The ${monster} was slain.`;
  }
  if (outcome === "fled") {
    return `You fled from the ${monster}.`;
  }
  return `The ${monster} defeated you.`;
}

const FIGHTS_COPY = {
  heading: "Badlands fight",
  resultHeading: "Fight result",
  badlands: "Badlands",
  healAction: "Check off a recurring task",
  choose: "Fight a monster",
  fight: "Fight",
  fightMonster: (monster: string): string => `Fight ${monster}`,
  hitBy,
  hitBySentence: (monster: Monster): string => `${hitBy(monster)}.`,
  attackRules,
  attackLabel: "Attack",
  requiredWork,
  countsWords,
  capacity,
  outOf: (total: number): string => `/ ${formatAmount(total)}`,
  hitPointsLabel: "Hit points",
  outcome: OUTCOME_NAMES,
  result: resultSentence,
  experienceGained: (amount: number): string =>
    `+${formatCount(amount)} experience`,
  healthLost: (amount: number): string => `−${formatCount(amount)} health`,
  effects: "Effects",
  meter: (monster: Monster): string => `${monster.name}’s hit points`,
  circle: (circle: number): string => `Circle ${formatCount(circle)}`,
  circleNumeral,
  turnOver: (monster: string): string => `Turn over the ${monster} card`,
  turnFaceUp: (monster: string): string => `Turn the ${monster} card face up`,
  fightingLabel: "In a fight",
  finishFightFirst: (monster: string): string =>
    `Finish your fight with the ${monster} first.`,
  monstersLabel: "Monsters",
  locked: "Locked",
  weakAgainstLabel: "Weak against",
  weakness,
  finishFight: (monster: string): string =>
    `Finish your fight with the ${monster} to choose another.`,
  fightOnHome: "View fight on Home",
  slain: (count: number): string => `Slain ${formatCount(count)}`,
  // The credit at the foot of the Badlands. The links need keys, because the
  // sentence comes back as a list.
  artCredit: (sourceLink: ReactNode, licenseLink: ReactNode): ReactNode[] => [
    "Monster art by Lorc, from ",
    sourceLink,
    ", ",
    licenseLink,
  ],
  artSource: "https://game-icons.net",
  artSourceName: "game-icons.net",
  artLicense: "CC BY 3.0",

  noHealth: "Heal by checking off recurring tasks to start a fight.",
  flee: "Flee",
  fled: (monster: string): string => `You fled from the ${monster}.`,
  fleeUndone: "Flee undone.",
  unavailable: "The fight changed or is unavailable. Try again.",
} as const;

export { FIGHTS_COPY };
