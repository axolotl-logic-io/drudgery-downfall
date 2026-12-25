import type {
  CircleTitleStart,
  RecordedEventKind,
} from "@/domain/features/experience/experience.ts";

const WORDS_PER_EXPERIENCE = 100;

const EVENT_KIND_WEIGHTS: Readonly<Record<RecordedEventKind, number>> = {
  adding: 1,
  "checking-off": 3,
  writing: 1,
};

// Each circle needs CIRCLE_STEP more experience than the one before it did:
// circle n starts at CIRCLE_STEP · n(n − 1) / 2.
const CIRCLE_STEP = 5;

// The circles that start a new title, from the first.
const CIRCLE_TITLES: readonly [CircleTitleStart, ...CircleTitleStart[]] = [
  { circle: 1, title: "Initiate" },
  { circle: 10, title: "Apprentice" },
  { circle: 20, title: "Practitioner" },
  { circle: 30, title: "Expert" },
  { circle: 40, title: "Master" },
  { circle: 60, title: "Pathfinder" },
  { circle: 80, title: "Grand Master" },
  { circle: 100, title: "Legendary" },
  { circle: 150, title: "Transcendent" },
];

export { CIRCLE_STEP, CIRCLE_TITLES, EVENT_KIND_WEIGHTS, WORDS_PER_EXPERIENCE };
