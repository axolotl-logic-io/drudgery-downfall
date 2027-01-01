import { t } from "#tests/shared/site-text.ts";
import { EVERY_DAY, NO_DAYS } from "@/shared/constants/schedules.ts";
import type { SampleGoal } from "./sample-goal.ts";
import { FLOOD_CHAPTER, FLOOD_READING, MAP_CHAPTER } from "./sample-thesis.ts";

const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKEND = [6, 7];
const RUN_DAYS = [2, 4, 6];
const TALK_DAYS = [3, 7];

const MAKE_PROGRESS = t("newGoal.habits.makeProgress");
const MAKE_EASIER = t("newGoal.habits.makeEasier");

/** A goal that is going well, with habits that are done on most days. */
const RACE: SampleGoal = {
  name: "Run the Lakeside 10K",
  motivation:
    "Last winter I got out of breath on the stairs at work. I want to feel strong again, and I want to cross the finish line beside my sister in the spring.",
  started: 84,
  isPinned: true,
  showsTallies: true,
  habits: [
    { text: MAKE_PROGRESS, hour: 18, phases: [{ from: 84, perDay: 0.7 }] },
    { text: MAKE_EASIER, hour: 21, phases: [{ from: 84, perDay: 0.4 }], today: 1 },
    {
      text: "Go for a run",
      schedule: { days: RUN_DAYS, aim: { times: 3, cadence: "weekly" } },
      hour: 7,
      phases: [
        { from: 82, perDay: 0.7 },
        { from: 45, perDay: 0.95 },
      ],
      today: 1,
    },
    {
      text: "Stretch for five minutes",
      schedule: { days: EVERY_DAY, aim: { times: 2, cadence: "daily" } },
      hour: 8,
      phases: [
        { from: 70, perDay: 1.1 },
        { from: 30, perDay: 1.9 },
      ],
      today: 1,
    },
    {
      text: "Do strength exercises",
      schedule: { days: [1, 3, 5, 7], aim: { times: 2, cadence: "weekly" } },
      hour: 17,
      phases: [{ from: 60, perDay: 0.55 }],
    },
  ],
  tasks: [
    { text: "Sign up for the race", days: EVERY_DAY, added: 20, done: 3 },
    { text: "Buy new running shoes", label: "Gear", days: [6], added: 12 },
    { text: "Ask the physiotherapist about my knee", days: WEEKDAYS, added: 4 },
    { text: "Find a flat route for the long run", days: [5], added: 2 },
  ],
  tallies: [
    {
      text: "Kilometres run",
      days: RUN_DAYS,
      phases: [
        { from: 82, perDay: 0.7 },
        { from: 45, perDay: 0.95 },
      ],
      amounts: ["3", "3.5", "5", "4", "4.5", "6.2"],
    },
    {
      text: "Glasses of water",
      days: EVERY_DAY,
      phases: [{ from: 40, perDay: 0.8 }],
      amounts: ["6", "7", "5", "8"],
    },
  ],
};

/** A goal that went well and has slowed down. */
const SPANISH: SampleGoal = {
  name: "Hold a conversation in Spanish",
  motivation:
    "Rosa and Luis next door speak Spanish at home. I want to talk with them at dinner without a phone between us.",
  started: 63,
  habits: [
    {
      text: MAKE_PROGRESS,
      hour: 19,
      phases: [
        { from: 63, perDay: 0.8 },
        { from: 20, perDay: 0.3 },
      ],
    },
    {
      text: "Put the flashcards beside the kettle",
      hour: 22,
      phases: [
        { from: 63, perDay: 0.7 },
        { from: 20, perDay: 0.2 },
      ],
    },
    {
      text: "Review ten flashcards",
      schedule: { days: EVERY_DAY, aim: { times: 3, cadence: "daily" } },
      hour: 9,
      phases: [
        { from: 60, perDay: 2.7 },
        { from: 20, perDay: 1.2 },
      ],
      today: 1,
    },
    {
      text: "Listen to a podcast in Spanish",
      schedule: { days: WEEKDAYS, aim: { times: 4, cadence: "weekly" } },
      hour: 8,
      phases: [
        { from: 56, perDay: 0.85 },
        { from: 20, perDay: 0.4 },
      ],
    },
    {
      text: "Talk with Rosa for 20 minutes",
      schedule: { days: TALK_DAYS, aim: { times: 1, cadence: "weekly" } },
      hour: 18,
      phases: [
        { from: 49, perDay: 0.5 },
        { from: 20, perDay: 0.25 },
      ],
    },
  ],
  tasks: [
    { text: "Put labels on things in the kitchen", days: WEEKEND, added: 30, done: 5 },
    { text: "Book a place in the evening class", days: [1], added: 15 },
    { text: "Take the grammar book back to the library", days: [6], added: 3 },
  ],
  tallies: [
    {
      text: "New words learned",
      days: NO_DAYS,
      phases: [
        { from: 60, perDay: 0.7 },
        { from: 20, perDay: 0.3 },
      ],
      amounts: ["8", "5", "10", "12"],
    },
  ],
};

/** A goal with essays and a Zotero list. */
const THESIS: SampleGoal = {
  name: "Finish my thesis on river floods",
  motivation:
    "I have worked on this for two years, and I want to graduate in June. The people who were left out of the town’s records should have their names in one.",
  started: 98,
  isPinned: true,
  habits: [
    { text: MAKE_PROGRESS, hour: 11, phases: [{ from: 98, perDay: 0.6 }] },
    { text: MAKE_EASIER, hour: 17, phases: [{ from: 98, perDay: 0.5 }] },
    {
      text: "Write for 25 minutes",
      schedule: { days: WEEKDAYS, aim: { times: 2, cadence: "daily" } },
      hour: 9,
      phases: [
        { from: 90, perDay: 1.3 },
        { from: 35, perDay: 2.1 },
      ],
      today: 2,
    },
    {
      text: "Meet with my adviser",
      schedule: { days: [4], aim: { times: 2, cadence: "monthly" } },
      hour: 14,
      phases: [{ from: 90, perDay: 0.5 }],
    },
    {
      text: "Back up the thesis",
      schedule: { days: [7], aim: { times: 1, cadence: "weekly" } },
      hour: 20,
      phases: [{ from: 90, perDay: 1 }],
      today: 1,
    },
  ],
  tasks: [
    { text: "Scan the mill’s wage list", label: "Archive", days: WEEKDAYS, added: 25, done: 2 },
    {
      text: "Ask the archive about the school’s attendance book",
      label: "Archive",
      days: [2],
      added: 9,
    },
    { text: "Redraw the map of the lowest street", label: "Maps", days: WEEKDAYS, added: 6 },
    { text: "Send Chapter 2 to my adviser", days: [5], added: 1 },
  ],
  tallies: [
    {
      text: "Pages read",
      days: WEEKDAYS,
      phases: [{ from: 80, perDay: 0.65 }],
      amounts: ["12", "20", "8", "31", "15"],
    },
  ],
  essays: [FLOOD_CHAPTER, MAP_CHAPTER],
  reading: FLOOD_READING,
};

/** A goal that other people work toward too. */
const GARDEN: SampleGoal = {
  name: "Grow vegetables for our street",
  motivation:
    "The corner lot was empty for years. We want every family on the street to have fresh vegetables, and a place to meet.",
  started: 70,
  showsTallies: true,
  isShared: true,
  habits: [
    {
      text: "Water the beds",
      schedule: { days: EVERY_DAY, aim: { times: 5, cadence: "weekly" } },
      hour: 7,
      phases: [{ from: 70, perDay: 0.8 }],
      people: ["owner", "Mabel", "Soos", "Mabel"],
    },
    {
      text: "Pull weeds",
      schedule: { days: WEEKEND, aim: { times: 1, cadence: "weekly" } },
      hour: 10,
      phases: [{ from: 63, perDay: 0.6 }],
      people: ["owner", "Soos"],
    },
    {
      text: "Turn the compost",
      schedule: { days: WEEKEND, aim: { times: 2, cadence: "monthly" } },
      hour: 11,
      phases: [{ from: 63, perDay: 0.3 }],
      people: ["Mabel", "owner"],
    },
  ],
  tasks: [
    { text: "Mend the gate", days: WEEKEND, added: 18, done: 6 },
    { text: "Order onion seeds", label: "Spring", days: WEEKDAYS, added: 8 },
    { text: "Ask the council for a second water barrel", days: [1, 2], added: 5 },
  ],
  tallies: [
    {
      text: "Kilograms picked",
      days: WEEKEND,
      phases: [{ from: 56, perDay: 0.8 }],
      amounts: ["1.2", "0.8", "2.5", "1.75"],
    },
  ],
};

/** A goal that is too new for averages. */
const CELLO: SampleGoal = {
  name: "Play the cello again",
  motivation:
    "I stopped when I was sixteen, and I still miss it. I want to play one song for my grandmother.",
  started: 4,
  habits: [
    { text: MAKE_PROGRESS, hour: 19, phases: [{ from: 4, perDay: 0.5 }] },
    { text: MAKE_EASIER, hour: 20, phases: [{ from: 4, perDay: 0.3 }] },
    {
      text: "Practise scales",
      schedule: { days: EVERY_DAY, aim: { times: 1, cadence: "daily" } },
      hour: 19,
      phases: [{ from: 3, perDay: 0.8 }],
    },
  ],
  tasks: [{ text: "Replace the A string", days: WEEKEND, added: 4 }],
};

const BOOKS: SampleGoal = {
  name: "Read the books that I already own",
  motivation: "I keep buying books and not opening them. I want to enjoy the ones that are here.",
  started: 120,
  ended: { status: "postponed", age: 31 },
  habits: [
    { text: MAKE_PROGRESS, hour: 21, phases: [{ from: 120, perDay: 0.4 }] },
    {
      text: "Read ten pages before bed",
      schedule: { days: EVERY_DAY, aim: { times: 4, cadence: "weekly" } },
      hour: 22,
      phases: [{ from: 118, perDay: 0.6 }],
    },
  ],
  tasks: [{ text: "Choose the next three books", days: WEEKEND, added: 40 }],
};

const SAVINGS: SampleGoal = {
  name: "Save three months of rent",
  motivation:
    "I want to be able to leave a job that is bad for me, and to sleep well when the car breaks down.",
  started: 210,
  ended: { status: "completed", age: 45 },
  habits: [
    {
      text: "Move money to savings on payday",
      schedule: { days: [5], aim: { times: 2, cadence: "monthly" } },
      hour: 12,
      phases: [{ from: 208, perDay: 0.5 }],
    },
    {
      text: "Cook dinner at home",
      schedule: { days: EVERY_DAY, aim: { times: 5, cadence: "weekly" } },
      hour: 18,
      phases: [{ from: 200, perDay: 0.75 }],
    },
  ],
  tasks: [
    { text: "Open a savings account", days: EVERY_DAY, added: 210, done: 206 },
    { text: "Cancel the subscriptions that I don’t use", days: EVERY_DAY, added: 190, done: 171 },
  ],
};

const JUGGLING: SampleGoal = {
  name: "Learn to juggle four balls",
  motivation: "It looked like fun at the summer fair.",
  started: 58,
  ended: { status: "deleted", age: 50 },
  habits: [{ text: MAKE_PROGRESS, hour: 16, phases: [{ from: 58, perDay: 0.4 }] }],
};

/** The goals that ended come first, so they leave room for five active ones. */
const SAMPLE_GOALS: readonly SampleGoal[] = [
  SAVINGS,
  BOOKS,
  JUGGLING,
  THESIS,
  RACE,
  GARDEN,
  SPANISH,
  CELLO,
];

export { SAMPLE_GOALS };
