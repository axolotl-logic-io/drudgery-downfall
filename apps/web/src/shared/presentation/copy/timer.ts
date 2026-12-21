// The text of the Timer: its panel, the running timer, and the page for a
// timer link that names no schedule.

import { signedWords } from "@/shared/domain/essays/essay-words.ts";
import { MINUTES_PER_HOUR } from "@/shared/domain/timer/schedule.ts";
import { pageTitle } from "@/shared/presentation/copy/site.ts";
import { formatCount } from "./count.ts";

// A duration in minutes as an option names it, with its hours when it is
// whole hours.
function minutesLabel(minutes: number): string {
  if (minutes === 1) {
    return "1 minute";
  }
  const hours = minutes / MINUTES_PER_HOUR;
  if (hours === 1) {
    return `${formatCount(minutes)} minutes (1 hour)`;
  }
  if (Number.isInteger(hours)) {
    return `${formatCount(minutes)} minutes (${formatCount(hours)} hours)`;
  }
  return `${formatCount(minutes)} minutes`;
}

function sprintWords(words: number): string {
  let unit = "words";
  if (Math.abs(words) === 1) {
    unit = "word";
  }
  return `${signedWords(words)} ${unit}`;
}

const PHASES = { work: "Work", break: "Break" } as const;
const OPEN_PANEL = "Open Timer panel";
const START = "Start";

export const TIMER_COPY = {
  heading: "Timer",
  panelLabel: "Timer panel",
  openPanel: OPEN_PANEL,
  closePanel: "Close Timer panel",
  displayLabel: "Running timer",
  dial: {
    inscription: "TEMPUS · LABOR · QUIES",
    refrain: "AS THE HOUR TURNS, BEGIN AGAIN",
  },
  nextWithMinutes: (label: string, minutes: number): string =>
    `${label} ${formatCount(minutes)} min`,
  next: (kind: keyof typeof PHASES): string => `Next · ${PHASES[kind]}`,
  title: pageTitle("Timer"),
  panelLink: "Timer",
  runningTitle: pageTitle("Running timer"),
  sharedTitle: pageTitle("Shared timer"),
  idle: `To start a timer, select ${OPEN_PANEL}, then select ${START}.`,
  sharedWaiting: "This timer hasn’t started yet.",
  workLabel: "Work for",
  breakLabel: "Break for",
  minutes: minutesLabel,
  start: START,
  startAgain: "Start again",
  startFailed: "Couldn't start the timer. Try again.",
  phase: (kind: keyof typeof PHASES): string => PHASES[kind],
  remainingLabel: "Time left",
  sprintsToday: "Today’s sprints",
  sprintWords,
  thisSprint: (words: number): string => `${sprintWords(words)} this sprint`,
  // What a screen reader hears once, as each phase begins.
  phaseStarted: (kind: keyof typeof PHASES): string => `${PHASES[kind]} time.`,
  // The Timer panel group that holds Make Stream URL and Copy URL.
  share: "Share",
  // Copies the link to the user's own timer page for others to follow.
  copyTimerUrl: "Copy URL",
  copyTimerUrlFailed: (url: string): string =>
    `The URL couldn't be copied. Copy it from here: ${url}`,
  makeStreamUrl: "Make Stream URL",
  closeStreamUrl: "Close Make Stream URL",
  streamTheme: "Timer theme",
  streamUrl: "Stream URL",
  streamCopy: "Copy URL",
  streamCopyFailed:
    "The URL couldn't be copied. Select and copy it from the Stream URL field.",
  streamOpen: "Open shared timer",
  streamPreview: "Browser Source preview",
  streamHint:
    "This public link follows your current timer. Paste it into an OBS Browser Source or share it with anyone.",
  // What a screen reader hears after a copy.
  copied: "Link copied.",
  invalidHeading: "This isn't a timer link",
  invalid:
    "Personal timer links use the account’s address. Global timer links use the work and break lengths and a start of 0.",
} as const;
