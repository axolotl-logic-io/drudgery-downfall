import type { Route } from "next";
import type { ReactNode } from "react";
import type { PinChanger } from "@/components/features/passages/passage-summary.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface PassageData {
  readonly grimoireId: GrimoireId;
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly moveGrimoires: readonly MoveGrimoire[];
  readonly tallies?: TallyGrimoire | undefined;
}

// Where a passage's tasks show, and what each place adds to them.
type PassageView =
  | { readonly view: "page" }
  | {
      readonly view: "grimoires";
      // The section's name, which tells it from another grimoire's passage of
      // the same name on the Grimoires page.
      readonly label: string;
      readonly heading?: boolean;
      readonly className?: string;
      readonly footer?: ReactNode;
    }
  | {
      readonly view: "matches";
      readonly query: string;
      readonly matches: readonly TaskId[];
    }
  | {
      readonly view: "pinned";
      readonly href: Route;
      readonly onPin: PinChanger;
    };

type PassageProps = PassageData & PassageView;

// The views that show a passage as a card, with an add button in place of
// the page's add box.
type PassageCard = PassageData &
  Extract<PassageView, { view: "pinned" | "grimoires" }>;

export type { PassageCard, PassageProps };
