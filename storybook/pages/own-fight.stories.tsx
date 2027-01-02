import preview from "#.storybook/preview.tsx";
import { ACTIVITY } from "#storybook/shared/home.ts";
import { HOME } from "#storybook/shared/home-breadcrumb.ts";
import { ownPanelPage } from "#storybook/shared/site-page.tsx";
import {
  CORRESPONDENCE_VIEW,
  GUEST,
  HOST,
  JUNIPER,
  MARLOW,
  MINOTAUR,
  ON_BREAK_VIEW,
  REMY,
  SKIRMISH_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { stopClock } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { FIGHTER_ID } from "@/domain/features/skirmishes/skirmish.ts";
import type { SkirmishFighter } from "@/shared/features/skirmishes/skirmish-view.ts";
import { OwnFight } from "@/web/features/skirmishes/own-fight.tsx";

/** In a live fight, the timer follows the fight. */
const LIVE = [
  ownPanelPage(HOME, { label: t("fights.heading") }),
  withTimer(SKIRMISH_VIEW.schedule, { followsFight: true }),
];

const OTHERS: readonly (readonly [name: string, health: number])[] = [
  ["Remy", 0],
  ["Alexandrina Konstantinopolska-Featherstonehaugh", 4],
  ["Juniper", 15],
  ["Wren", 22],
  ["Theodore the Unhurried", 38],
  ["Saffron", 45],
  ["Bo", 60],
  ["Ines", 72],
  ["Casimir", 80],
  ["Odette", 95],
  ["Pax", 100],
];

const MANY_FIGHTERS: readonly SkirmishFighter[] = [
  ...OTHERS.map(([name, health], index) => ({
    id: FIGHTER_ID.parse(`44444444-4444-4444-8444-${String(index).padStart(12, "0")}`),
    name,
    health,
    isHost: false,
  })),
  MARLOW,
];

const meta = preview.meta({
  component: OwnFight,
  parameters: { layout: "fullscreen" },
  beforeEach: stopClock,
  args: {
    skirmish: { view: SKIRMISH_VIEW, viewer: HOST },
    activity: ACTIVITY,
    timeZone: "UTC",
  },
});

/** One ally is dead, and another is low on health. */
export const Working = meta.story({ decorators: LIVE });

export const OnBreak = meta.story({
  decorators: [
    ownPanelPage(HOME, { label: t("fights.heading") }),
    withTimer(ON_BREAK_VIEW.schedule, { followsFight: true }),
  ],
  args: { skirmish: { view: ON_BREAK_VIEW, viewer: HOST } },
});

/** Its log has several days. It has no countdown, and the reader's own timer stays theirs. */
export const Correspondence = meta.story({
  decorators: [ownPanelPage(HOME, { label: t("fights.heading") }), withTimer()],
  args: { skirmish: { view: CORRESPONDENCE_VIEW, viewer: HOST } },
});

export const AsGuest = meta.story({
  decorators: LIVE,
  args: { skirmish: { view: SKIRMISH_VIEW, viewer: GUEST } },
});

export const Alone = meta.story({
  decorators: LIVE,
  args: {
    skirmish: {
      view: {
        ...SKIRMISH_VIEW,
        fighters: [MARLOW],
        log: SKIRMISH_VIEW.log.filter(
          (line) =>
            line.kind === "began" ||
            (line.kind === "attack" && line.died.length === 0) ||
            (line.kind === "damage" && line.fighters.every(({ id }) => id === MARLOW.id)),
        ),
      },
      viewer: HOST,
    },
  },
});

/** Everyone has all their health, so the list has no buttons. */
export const NobodyNeedsHelp = meta.story({
  decorators: LIVE,
  args: {
    skirmish: {
      view: {
        ...SKIRMISH_VIEW,
        fighters: [REMY, JUNIPER, MARLOW].map((fighter) => ({ ...fighter, health: 100 })),
        log: SKIRMISH_VIEW.log.slice(0, 4),
      },
      viewer: HOST,
    },
  },
});

/** Twelve fighters, one of them with a long name. The next attack would kill her. */
export const ManyFighters = meta.story({
  decorators: LIVE,
  args: { skirmish: { view: { ...SKIRMISH_VIEW, fighters: MANY_FIGHTERS }, viewer: HOST } },
});

/** Only writing hurts a daemon. */
export const WritingHurts = meta.story({
  decorators: LIVE,
  args: {
    skirmish: {
      view: { ...SKIRMISH_VIEW, monster: sampleMonster("daemon") },
      viewer: HOST,
    },
  },
});

export const YouAreDead = meta.story({
  decorators: LIVE,
  args: {
    skirmish: {
      view: {
        ...SKIRMISH_VIEW,
        fighters: [
          { ...MARLOW, health: 0 },
          { ...JUNIPER, health: 65 },
          { ...REMY, health: 90 },
        ],
      },
      viewer: HOST,
    },
  },
});

/** One ally won't survive the next attack. The reader has no potions. */
export const WithoutPotions = meta.story({
  decorators: LIVE,
  args: {
    skirmish: {
      view: {
        ...SKIRMISH_VIEW,
        fighters: [REMY, { ...JUNIPER, health: MINOTAUR.attack }, MARLOW],
      },
      viewer: HOST,
    },
    activity: { ...ACTIVITY, potions: { healing: 0, resurrection: 0 } },
  },
});
