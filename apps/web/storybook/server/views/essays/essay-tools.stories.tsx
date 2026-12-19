import { EssayTools } from "@/server/views/essays/essay-tools.tsx";
import type { EssayToolsView } from "@/shared/domain/essays/essay-words.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import preview from "../../../../.storybook/preview.tsx";
import { ADDRESS } from "../../../fixtures/essays.ts";

const TODAY = "2026-12-19";
const ESSAY_ID = PASSAGE_ID.parse("22222222-2222-4222-8222-222222222702");
const WORD_GOAL = 1000;
const GOAL_WORDS = 1000;
const DRAFT_WORDS = 640;
const DRAFT_PARAGRAPHS = 6;
const GOAL_PARAGRAPHS = 10;
const OVER_GOAL_WORDS = 1215;
const SHORT_WORDS = 12;
const LOSS_WORDS = -180;
const PARAGRAPH_ONLY = 1;

// Seven days of totals, oldest first. The tools show the newest day first.
const WEEK_DAYS: EssayToolsView["days"] = [
  { date: "2026-12-13", total: 310 },
  { date: "2026-12-14", total: 0 },
  { date: "2026-12-15", total: 220 },
  { date: "2026-12-16", total: LOSS_WORDS },
  { date: "2026-12-17", total: 95 },
  { date: "2026-12-18", total: 150 },
  { date: "2026-12-19", total: 80 },
];

const DRAFT_VIEW: EssayToolsView = {
  id: ESSAY_ID,
  title: "Chapter Two Draft",
  count: DRAFT_WORDS,
  wordGoal: null,
  paragraphCount: DRAFT_PARAGRAPHS,
  days: WEEK_DAYS,
  today: TODAY,
};

// The panel beside an essay: its word count, its goal, the words written
// each day, and a link to export the essay.
const meta = preview.meta({
  title: "Views/Essays/Essay Tools",
  component: EssayTools,
  tags: ["autodocs"],
  args: {
    address: ADDRESS,
    view: DRAFT_VIEW,
  },
});

export const WithoutGoal = meta.story({});

export const WithGoal = meta.story({
  args: {
    view: {
      ...DRAFT_VIEW,
      wordGoal: WORD_GOAL,
      paragraphCount: GOAL_PARAGRAPHS,
      count: DRAFT_WORDS,
    },
  },
});

export const GoalReached = meta.story({
  args: {
    view: {
      ...DRAFT_VIEW,
      wordGoal: WORD_GOAL,
      count: GOAL_WORDS,
      paragraphCount: GOAL_PARAGRAPHS,
    },
  },
});

export const GoalPassed = meta.story({
  args: {
    view: {
      ...DRAFT_VIEW,
      wordGoal: WORD_GOAL,
      count: OVER_GOAL_WORDS,
      paragraphCount: GOAL_PARAGRAPHS,
    },
  },
});

export const SingleWord = meta.story({
  args: {
    view: {
      ...DRAFT_VIEW,
      count: 1,
      paragraphCount: PARAGRAPH_ONLY,
      days: [{ date: TODAY, total: 1 }],
    },
  },
});

export const ShortDraft = meta.story({
  args: {
    view: {
      ...DRAFT_VIEW,
      count: SHORT_WORDS,
      paragraphCount: PARAGRAPH_ONLY,
      days: [{ date: TODAY, total: SHORT_WORDS }],
    },
  },
});
