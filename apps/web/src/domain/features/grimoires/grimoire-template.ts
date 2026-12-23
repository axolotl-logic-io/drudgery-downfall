import { z } from "zod";
import type { StartingPassage } from "@/domain/features/passages/passage.ts";

const GRIMOIRE_TEMPLATE_ID = z.enum(["starter", "blank"]);
type GrimoireTemplateId = z.infer<typeof GRIMOIRE_TEMPLATE_ID>;

interface GrimoireTemplate {
  readonly id: GrimoireTemplateId;
  readonly passages: readonly StartingPassage[];
}

export type { GrimoireTemplate, GrimoireTemplateId };
export { GRIMOIRE_TEMPLATE_ID };
