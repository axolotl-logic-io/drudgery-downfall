import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { TODAY } from "./passages.ts";

const THESIS_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000601");
const LIFE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000602");
const STARTED = new Date("2026-01-10T12:00:00Z");

// Two grimoires with recurring tasks of every cadence between them.
const STREAK_GRIMOIRES: readonly StreakGrimoire[] = [
  {
    grimoire: { id: THESIS_ID, name: "Thesis" },
    history: {
      today: TODAY,
      timeZone: "America/New_York",
      checkOffs: [
        {
          number: 1,
          dates: [
            "2026-04-06",
            "2026-04-07",
            "2026-04-08",
            "2026-04-10",
            "2026-04-11",
            TODAY,
          ],
        },
        {
          number: 2,
          dates: ["2026-03-09", "2026-03-16", "2026-03-23", "2026-03-30"],
        },
        {
          number: 3,
          dates: ["2026-02-05", "2026-03-04", "2026-04-03"],
        },
      ],
    },
    tasks: [
      {
        number: 1,
        text: "Draft 300 words",
        cadence: "daily",
        done: true,
        createdAt: STARTED,
        recurringSince: STARTED,
      },
      {
        number: 2,
        text: "Send weekly progress note",
        cadence: "weekly",
        done: false,
        createdAt: STARTED,
        recurringSince: STARTED,
      },
      {
        number: 3,
        text: "Back up Zotero library",
        cadence: "monthly",
        done: true,
        createdAt: STARTED,
        recurringSince: STARTED,
      },
    ],
  },
  {
    grimoire: { id: LIFE_ID, name: "Life" },
    history: {
      today: TODAY,
      timeZone: "America/New_York",
      checkOffs: [
        {
          number: 1,
          dates: ["2026-04-07", "2026-04-08", "2026-04-09", "2026-04-11"],
        },
      ],
    },
    tasks: [
      {
        number: 1,
        text: "Morning walk",
        cadence: "daily",
        done: false,
        createdAt: STARTED,
        recurringSince: STARTED,
      },
    ],
  },
];

export { STREAK_GRIMOIRES };
