import type { ZodError } from "zod";
import { nameReason } from "@/actions/shared/requested-action.ts";
import type { InvalidInput } from "@/actions/shared/user-action.ts";
import type { PassageNameConflict } from "@/domain/features/passages/passage.ts";
import type { Translate } from "@/i18n/translate.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";

function passageNameProblem(t: Translate, error: ZodError): InvalidInput {
  const problem = error.issues[0]?.message ?? "missing";
  return {
    text: t("passages.nameProblem", { problem, max: PASSAGE_WORD_MAX }),
    reason: nameReason(problem),
    field: "name",
  };
}

function nameTaken(
  t: Translate,
  { grimoireName, passageName }: Omit<PassageNameConflict, "kind">,
): string {
  return t("passages.nameTaken", { grimoire: grimoireName, passage: passageName.trim() });
}

export { nameTaken, passageNameProblem };
