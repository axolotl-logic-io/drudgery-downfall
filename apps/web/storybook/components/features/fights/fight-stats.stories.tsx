import {
  FightHitPoints,
  FightStatSheet,
} from "@/components/features/fights/fight-stats.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { TROGLODYTE } from "../../../fixtures/monsters.ts";

const HIT_POINTS_LEFT = 9.5;

// What a fighter should know about a monster, and the meter of its hit
// points.
const meta = preview.meta({
  component: FightStatSheet,
  tags: ["autodocs"],
  args: { monster: TROGLODYTE },
});

export const StatSheet = meta.story({});

export const StatSheetWithHitPoints = meta.story({ args: { hitPoints: true } });

export const HitPoints = meta.story({
  render: () => (
    <FightHitPoints hitPointsLeft={HIT_POINTS_LEFT} monster={TROGLODYTE} />
  ),
});

export const FullHitPoints = meta.story({
  render: () => (
    <FightHitPoints hitPointsLeft={TROGLODYTE.hitPoints} monster={TROGLODYTE} />
  ),
});
