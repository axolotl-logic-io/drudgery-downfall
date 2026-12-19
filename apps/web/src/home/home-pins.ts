import type { ReactNode } from "react";
import { z } from "zod";
import { type ListPin, PIN_EDGE } from "@/lists/list-pin-layout.ts";

// Home's own sections, which the user pins and arranges like a grimoire's
// passages: the user's health and experience, their Fight card, a grid of
// streaks for each cadence, and Coming Up.
const HOME_SECTION = z.enum([
  "vitals",
  "fight",
  "daily",
  "weekly",
  "monthly",
  "coming-up",
]);

type HomeSection = z.infer<typeof HOME_SECTION>;
type HomePin = ListPin<HomeSection>;

const HOME_PINS = z.array(
  z.object({ id: HOME_SECTION, row: z.number().int().nullable() }),
);

// A pin or a move, as withPinChange applies it.
const HOME_PIN_CHANGE = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pin"), id: HOME_SECTION, pinned: z.boolean() }),
  z
    .object({
      kind: z.literal("move"),
      id: HOME_SECTION,
      target: HOME_SECTION.optional(),
      edge: PIN_EDGE.optional(),
    })
    .refine(({ target, edge }) => edge === undefined || target !== undefined),
]);

type HomePinChange = z.infer<typeof HOME_PIN_CHANGE>;

// A Home section's card body, and its size.
interface HomeSectionView {
  readonly body: ReactNode;
  readonly size: string;
}

// The user's saved pins. Nothing is pinned until the user pins it.
function homePins(saved: unknown): readonly HomePin[] {
  return HOME_PINS.safeParse(saved).data ?? [];
}

export type { HomePin, HomePinChange, HomeSection, HomeSectionView };
export { HOME_PIN_CHANGE, HOME_SECTION, homePins };
