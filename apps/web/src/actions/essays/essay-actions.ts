"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/auth/current-user.ts";
import {
  changeOutline,
  type OutlineResult,
  removeEssay,
  saveParagraph,
} from "@/essays/essay-store.ts";
import { OUTLINE_CHANGE } from "@/essays/outline.ts";
import { PARAGRAPH_WRITE, type ParagraphResult } from "@/essays/paragraph.ts";
import { GRIMOIRE_ID } from "@/ids.ts";
import { PASSAGE_ID } from "@/passages/passage.ts";
import { grimoirePath } from "@/routes.ts";
import { ESSAY_COPY } from "@/ui/copy/essay.ts";

const ADDRESS = z.object({ questId: GRIMOIRE_ID, essayId: PASSAGE_ID });
const REQUEST = ADDRESS.extend({ change: OUTLINE_CHANGE });

async function changeOutlineAction(
  request: unknown,
): Promise<OutlineResult | { readonly kind: "invalid" }> {
  const user = await requireUser();
  const input = REQUEST.safeParse(request).data;
  if (input === undefined) {
    return { kind: "invalid" };
  }
  return changeOutline(user.id, input, input.change);
}

async function removeEssayAction(request: unknown): Promise<string> {
  const user = await requireUser();
  const address = ADDRESS.safeParse(request).data;
  if (address === undefined || !(await removeEssay(user.id, address))) {
    return ESSAY_COPY.unavailable;
  }
  redirect(grimoirePath(address.questId));
}

async function saveParagraphAction(request: unknown): Promise<ParagraphResult> {
  const receivedAt = new Date();
  const user = await requireUser();
  const input = ADDRESS.extend({ change: PARAGRAPH_WRITE }).safeParse(
    request,
  ).data;
  if (input === undefined) {
    return { kind: "invalid" };
  }
  return saveParagraph(user.id, input, input.change, receivedAt);
}

export { changeOutlineAction, removeEssayAction, saveParagraphAction };
