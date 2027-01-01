import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { Label } from "@/domain/features/passages/label.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { GoalChoice } from "@/web/features/goals/goal-option.ts";

/** A goal that an essay or a Zotero List can move to. */
type MoveDestination = GoalChoice & { readonly id: GoalId };

interface LabelSettings {
  readonly goalId: GoalId;
  readonly labels: readonly Label[];
}

/** What the dialog that moves something to another goal needs. */
interface MoveSettings {
  readonly goalName: string;
  readonly destinations: readonly MoveDestination[];
}

interface EssaySettings extends MoveSettings {
  readonly essay: EssayAddress;
  readonly title: string;
  readonly wordGoal: number | null;
  readonly workDays: readonly number[];
}

interface ZoteroSettings extends MoveSettings {
  readonly goalId: GoalId;
  readonly zotero: Pick<ZoteroPassage, "passage" | "collectionName" | "checkable" | "workDays">;
}

type Settings = LabelSettings | EssaySettings | ZoteroSettings;

export type {
  EssaySettings,
  LabelSettings,
  MoveDestination,
  MoveSettings,
  Settings,
  ZoteroSettings,
};
