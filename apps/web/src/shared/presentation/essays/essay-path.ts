import type { Route } from "next";
import type { EssayAddress } from "@/shared/domain/essays/essay-address.ts";
import type { ParagraphTarget } from "@/shared/domain/essays/paragraph.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";

function essayPath({ questId, essayId }: EssayAddress): Route {
  return grimoirePath(questId, essayId);
}

function essayExportPath({ questId, essayId }: EssayAddress): Route {
  return `${grimoirePath(questId, essayId)}&export=1`;
}

function paragraphPath(
  { questId, essayId }: EssayAddress,
  target: ParagraphTarget,
): Route {
  if ("id" in target) {
    return `${grimoirePath(questId, essayId)}&paragraph=${target.id}`;
  }
  if (target.after !== undefined) {
    return `${grimoirePath(questId, essayId)}&paragraph=new&after=${target.after}`;
  }
  if (target.inside !== undefined) {
    return `${grimoirePath(questId, essayId)}&paragraph=new&inside=${target.inside}`;
  }
  return `${grimoirePath(questId, essayId)}&paragraph=new`;
}

export { essayExportPath, essayPath, paragraphPath };
