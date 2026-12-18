import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";

// The essay a request means: the quest it sits in and its passage.
interface EssayAddress {
  readonly questId: GrimoireId;
  readonly essayId: PassageId;
}

export type { EssayAddress };
