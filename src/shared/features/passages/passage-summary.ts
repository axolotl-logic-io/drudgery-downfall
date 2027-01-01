import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { outlineSummary } from "@/shared/features/essays/outline.ts";
import type { goalPath } from "@/shared/features/goals/goal-path.ts";

type PassageContent =
  | { readonly kind: "list"; readonly contents: readonly Task[] }
  | {
      readonly kind: "essay";
      readonly essay: ReturnType<typeof outlineSummary>;
    };

interface PassageSummary {
  readonly passage: Passage;
  readonly href: ReturnType<typeof goalPath>;
  readonly content: PassageContent;
}

export type { PassageContent, PassageSummary };
