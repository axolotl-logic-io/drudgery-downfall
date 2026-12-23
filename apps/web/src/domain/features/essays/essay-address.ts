import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

// The essay a request means: the quest it sits in and its passage.
interface EssayAddress {
  readonly questId: GrimoireId;
  readonly essayId: PassageId;
}

export type { EssayAddress };
