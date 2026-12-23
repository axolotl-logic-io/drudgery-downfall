"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { draftOf } from "@/actions/shared/form-draft.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import {
  PASSAGE_ID,
  PASSAGE_WORD,
  type PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import { SYNC_PROBLEM, ZOTERO_KEY } from "@/domain/features/zotero/zotero.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import {
  GRIMOIRE_ID,
  type GrimoireId,
  type UserId,
} from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { linkOrigin } from "@/server/features/accounts/emailed-link.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import {
  beginZoteroConnection,
  disconnectZotero,
} from "@/server/features/zotero/zotero-connection.ts";
import { saveZoteroPassageSettings } from "@/server/features/zotero/zotero-settings-writes.ts";
import { importZoteroCollection } from "@/server/features/zotero/zotero-sync.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

// What a Zotero form shows once it was sent: the values it was sent with,
// when they stay for another try, and what happened.
interface ZoteroFormState {
  readonly draft?: Partial<Record<string, string>>;
  readonly error?: string;
  readonly saved?: string;
}

const CHECKBOX = z
  .literal("on")
  .optional()
  .transform((value) => value === "on");

const CONNECT_FORM = z.object({
  questId: GRIMOIRE_ID,
  // The section of the quest's page to come back to: setup or a list.
  section: z.union([z.literal("zotero"), PASSAGE_ID]),
});

const CREATE_FORM = z.object({
  questId: GRIMOIRE_ID,
  // Undefined while no collection is chosen.
  collectionKey: ZOTERO_KEY.optional(),
  checkable: CHECKBOX,
});

const SETTINGS_FORM = z.object({
  questId: GRIMOIRE_ID,
  listId: PASSAGE_ID,
  name: z.string(),
  checkable: CHECKBOX,
});

// Whether the user owns the quest: only its owner connects Zotero from it.
async function isGrimoireOwner(
  user: UserId,
  questId: GrimoireId,
): Promise<boolean> {
  const quest = await getGrimoire(user, questId);
  return quest !== undefined && quest.sharing.kind !== "joined";
}

// Why a list wasn't added or saved: what an AppError says, the list that has
// its name, or that it or its quest is gone.
function refusal(
  outcome: { readonly error: string } | PassageNameConflict | "missing",
): string {
  if (outcome === "missing") {
    return ZOTERO_COPY.settings.unavailable;
  }
  if ("kind" in outcome) {
    return PASSAGES_COPY.nameTaken(outcome);
  }
  return outcome.error;
}

// Sends the quest's owner to Zotero to approve access to their personal
// library. Zotero sends them back to the section they came from.
async function connectZoteroAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  const user = await requireUser();
  const { questId, section } = CONNECT_FORM.parse(draftOf(form));
  const started = await refuseAppError(
    async () => {
      if (!(await isGrimoireOwner(user.id, questId))) {
        return { error: ZOTERO_COPY.settings.unavailable };
      }
      return beginZoteroConnection(user.id, {
        origin: linkOrigin(),
        returnTo: grimoirePath(questId, section),
      });
    },
    (error) => ({ error }),
  );
  if ("error" in started) {
    return started;
  }
  if (started.kind !== "authorize") {
    return { error: ZOTERO_COPY.problems[started.kind] };
  }
  return redirect(started.url);
}

// Imports the chosen collection as a new list at the end of the owner's
// quest, then opens it. A failed import keeps the choices for another try.
async function createZoteroPassageAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  const user = await requireUser();
  const draft = draftOf(form);
  const { questId, collectionKey, checkable } = CREATE_FORM.parse(draft);
  if (collectionKey === undefined) {
    return { draft, error: ZOTERO_COPY.setup.chooseCollection };
  }
  const outcome = await refuseAppError(
    () =>
      importZoteroCollection(user.id, questId, { collectionKey, checkable }),
    (error) => ({ error }),
  );
  if (typeof outcome !== "string") {
    return { draft, error: refusal(outcome) };
  }
  if (outcome === "missing") {
    return { draft, error: refusal("missing") };
  }
  const problem = SYNC_PROBLEM.safeParse(outcome).data;
  if (problem !== undefined) {
    return { draft, error: ZOTERO_COPY.problems[problem] };
  }
  return redirect(grimoirePath(questId, outcome));
}

// Saves the owner's list name and whether the list is checkable.
async function saveZoteroPassageSettingsAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  const user = await requireUser();
  const draft = draftOf(form);
  const { questId, listId, checkable, ...typed } = SETTINGS_FORM.parse(draft);
  const name = PASSAGE_WORD.safeParse(typed.name);
  if (!name.success) {
    return { draft, error: `name — ${name.error.issues[0]?.message}` };
  }
  const outcome = await refuseAppError(
    () =>
      saveZoteroPassageSettings(
        user.id,
        { questId, listId },
        { name: name.data, checkable },
      ),
    (error) => ({ error }),
  );
  if (outcome !== "saved") {
    return { draft, error: refusal(outcome) };
  }
  return { saved: PASSAGES_COPY.saved };
}

// Ends the user's Zotero connection and revokes its key.
async function disconnectZoteroAction(): Promise<ActionResult> {
  const user = await requireUser();
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      await disconnectZotero(user.id);
      return { kind: "saved" };
    },
    (text) => ({ kind: "problem", text }),
  );
}

export {
  connectZoteroAction,
  createZoteroPassageAction,
  disconnectZoteroAction,
  saveZoteroPassageSettingsAction,
};
