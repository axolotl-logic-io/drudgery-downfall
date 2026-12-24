import type { Route } from "next";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

function essayPath({ grimoireId, essayId }: EssayAddress): Route {
  return grimoirePath(grimoireId, essayId);
}

function essayExportPath({ grimoireId, essayId }: EssayAddress): Route {
  return `${grimoirePath(grimoireId, essayId)}&export=1`;
}

function paragraphPath(
  { grimoireId, essayId }: EssayAddress,
  target: ParagraphTarget,
): Route {
  if ("id" in target) {
    return `${grimoirePath(grimoireId, essayId)}&paragraph=${target.id}`;
  }
  if (target.after !== undefined) {
    return `${grimoirePath(grimoireId, essayId)}&paragraph=new&after=${target.after}`;
  }
  if (target.inside !== undefined) {
    return `${grimoirePath(grimoireId, essayId)}&paragraph=new&inside=${target.inside}`;
  }
  return `${grimoirePath(grimoireId, essayId)}&paragraph=new`;
}

export { essayExportPath, essayPath, paragraphPath };
