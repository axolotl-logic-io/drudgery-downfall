import preview from "#.storybook/preview.tsx";
import { TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { FightHitPoints, FightStatSheet } from "@/web/features/fights/fight-stats.tsx";

const HIT_POINTS_LEFT = 9.5;

const meta = preview.meta({
  component: FightStatSheet,
  args: { mode: "correspondence", monster: TROGLODYTE },
});

export const StatSheet = meta.story({});

export const LiveStatSheet = meta.story({ args: { mode: "live" } });

export const StatSheetWithHitPoints = meta.story({ args: { hitPoints: true } });

export const HitPoints = meta.story({
  render: () => <FightHitPoints hitPointsLeft={HIT_POINTS_LEFT} monster={TROGLODYTE} />,
});

export const FullHitPoints = meta.story({
  render: () => <FightHitPoints hitPointsLeft={TROGLODYTE.hitPoints} monster={TROGLODYTE} />,
});
