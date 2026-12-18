// The text of the Timer: its setup page, the running timer, and the page
// for a timer link that names no schedule.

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

export const TIMER_COPY = {
  heading: "Timer",
  panelLabel: "Timer panel",
  openPanel: "Open Timer panel",
  closePanel: "Close Timer panel",
  preferences: "Timer preferences",
  closePreferences: "Close timer preferences",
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
  setupTitle: pageTitle("Start new timer"),
  ownHeading: "Your timer",
  sharedHeading: "Shared timer",
  sharedTitle: pageTitle("Shared timer"),
  sharedWaiting: "This timer hasn’t started yet.",
  // A timer link's place in the trail when it names no schedule.
  unknownTrail: "Unknown timer",
  workLabel: "Work for",
  breakLabel: "Break for",
  minutesHint: "Choose a preset or enter the number of minutes",
  minutes: minutesLabel,
  start: "Start",
  startAgain: "Start again",
  startFailed: "Couldn't start the timer. Try again.",
  signInToStart: "Sign in to start your timer",
  startHint: "Starts a new schedule now, beginning with work.",
  joinGlobal: "Join global timer",
  joinGlobalHint:
    "Joins the schedule everyone with these durations shares. It is already running, so you may join partway through work or a break.",
  scheduleName: (workMinutes: number, breakMinutes: number): string =>
    `Work ${formatCount(workMinutes)} · Break ${formatCount(breakMinutes)}`,
  phase: (kind: keyof typeof PHASES): string => PHASES[kind],
  remainingLabel: "Time left",
  sprintsToday: "Today’s sprints",
  sprintWords,
  thisSprint: (words: number): string => `${sprintWords(words)} this sprint`,
  // What a screen reader hears once, as each phase begins.
  phaseStarted: (kind: keyof typeof PHASES): string => `${PHASES[kind]} time.`,
  startNewTimer: "Start new timer",
  // The Timer preferences group that holds Copy link and Make Stream URL.
  share: "Share",
  accountLinkHint: "This link follows the account’s current timer.",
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
  copyLink: "Copy link",
  // What Copy link reads for a moment after a copy.
  // What a screen reader hears after a copy.
  copied: "Link copied.",
  copyFailed: "The link couldn't be copied. Copy it from the address bar.",
  invalidHeading: "This isn't a timer link",
  invalid:
    "Personal timer links use the account’s address. Global timer links use the work and break lengths and a start of 0.",
  invalidAction: "Set up a timer",
} as const;
