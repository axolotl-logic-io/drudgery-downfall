import { z } from "zod";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";

const CONTROL_OR_LINE_BREAK = /[\p{Cc}\u2028\u2029]/u;

const GRIMOIRE_NAME = z
  .string()
  .trim()
  .min(1, { error: "missing" })
  .refine((name) => !CONTROL_OR_LINE_BREAK.test(name), { error: "multiLine" })
  // zod's own max counts code points.
  .refine((name) => name.length <= GRIMOIRE_NAME_MAX, {
    error: "tooLong",
  })
  .brand<"GrimoireName">();

type GrimoireName = z.infer<typeof GRIMOIRE_NAME>;

export type { GrimoireName };
export { GRIMOIRE_NAME };
