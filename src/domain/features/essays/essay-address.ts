import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface EssayAddress {
  readonly grimoireId: GrimoireId;
  readonly essayId: PassageId;
}

export type { EssayAddress };
