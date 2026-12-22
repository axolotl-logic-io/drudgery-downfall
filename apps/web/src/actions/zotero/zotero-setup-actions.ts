"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { draftOf } from "@/actions/shared/form-draft.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { PASSAGES_COPY } from "@/copy/passages.ts";
import { ZOTERO_COPY } from "@/copy/zotero.ts";
import { GRIMOIRE_ID, type GrimoireId, type UserId } from "@/domain/ids.ts";
import {
  PASSAGE_ID,
  PASSAGE_WORD,
  type PassageId,
  type PassageNameConflict,
} from "@/domain/passages/passage.ts";
import {
  CHECKMARK_TAG,
  SYNC_PROBLEM,
  type SyncProblem,
  ZOTERO_KEY,
} from "@/domain/zotero/zotero.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { linkOrigin } from "@/server/auth/emailed-link.ts";
import { getGrimoire } from "@/server/db/features/grimoires/grimoire-reads.ts";
import { saveZoteroPassageSettings } from "@/server/db/features/zotero/zotero-settings-writes.ts";
import {
  beginZoteroConnection,
  disconnectZotero,
} from "@/server/zotero/zotero-connection.ts";
import { importZoteroCollection } from "@/server/zotero/zotero-sync.ts";
import { grimoirePath } from "@/shared/paths/grimoire-path.ts";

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
  write: CHECKBOX,
});

const CREATE_FORM = z.object({
  questId: GRIMOIRE_ID,
  collectionKey: ZOTERO_KEY,
  checkable: CHECKBOX,
  tag: z.string().optional(),
});

const SETTINGS_FORM = z.object({
  questId: GRIMOIRE_ID,
  listId: PASSAGE_ID,
  name: PASSAGE_WORD,
  checkable: CHECKBOX,
  tag: z.string().optional(),
});

// Whether the user owns the quest: only its owner sets up its lists.
async function isGrimoireOwner(
  user: UserId,
  questId: GrimoireId,
): Promise<boolean> {
  const quest = await getGrimoire(user, questId);
  return quest !== undefined && quest.sharing.kind !== "joined";
}

// The tag a checkable form names, undefined when it isn't checkable, or
// null when it names none.
function tagOf(
  isCheckable: boolean,
  tag: string | undefined,
): string | undefined | null {
  if (!isCheckable) {
    return undefined;
  }
  return CHECKMARK_TAG.safeParse(tag).data ?? null;
}

// Sends the quest's owner to Zotero to approve access to their personal
// library, asking for permission to change it when write is on. Zotero
// sends them back to the section they came from.
async function connectZoteroAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  const user = await requireUser();
  const input = CONNECT_FORM.safeParse(draftOf(form));
  if (!input.success) {
    return { error: ZOTERO_COPY.settings.unavailable };
  }
  const { questId, section, write } = input.data;
  const started = await refuseAppError(
    async () => {
      if (!(await isGrimoireOwner(user.id, questId))) {
        return { error: ZOTERO_COPY.settings.unavailable };
      }
      return beginZoteroConnection(user.id, {
        origin: linkOrigin(),
        returnTo: grimoirePath(questId, section),
        write,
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
  const input = CREATE_FORM.safeParse(draft);
  if (!input.success) {
    return { draft, error: ZOTERO_COPY.setup.chooseCollection };
  }
  const { questId, collectionKey, checkable } = input.data;
  const checkmarkTag = tagOf(checkable, input.data.tag);
  if (checkmarkTag === null) {
    return { draft, error: ZOTERO_COPY.setup.tagProblem };
  }
  const outcome = await refuseAppError(
    async (): Promise<
      PassageId | PassageNameConflict | "missing" | SyncProblem
    > => {
      if (!(await isGrimoireOwner(user.id, questId))) {
        return "missing";
      }
      return importZoteroCollection(user.id, questId, {
        collectionKey,
        checkmarkTag,
      });
    },
    (error) => ({ draft, error }),
  );
  if (typeof outcome !== "string") {
    if ("kind" in outcome) {
      return { draft, error: PASSAGES_COPY.nameTaken(outcome) };
    }
    return outcome;
  }
  if (outcome === "missing") {
    return { draft, error: ZOTERO_COPY.settings.unavailable };
  }
  const problem = SYNC_PROBLEM.safeParse(outcome).data;
  if (problem !== undefined) {
    return { draft, error: ZOTERO_COPY.problems[problem] };
  }
  return redirect(grimoirePath(questId, outcome));
}

// What the settings form says about a value it can't save.
function settingsProblem({ issues }: z.ZodError): string {
  const [issue] = issues;
  const [field] = issue?.path ?? [];
  if (field === "questId" || field === "listId") {
    return ZOTERO_COPY.settings.unavailable;
  }
  if (issue !== undefined && field === "name") {
    return `${field} — ${issue.message}`;
  }
  return ZOTERO_COPY.setup.tagProblem;
}

// Saves the owner's list name and checkmark tag.
async function saveZoteroPassageSettingsAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  const user = await requireUser();
  const draft = draftOf(form);
  const input = SETTINGS_FORM.safeParse(draft);
  if (!input.success) {
    return { draft, error: settingsProblem(input.error) };
  }
  const { questId, listId, name, checkable } = input.data;
  const checkmarkTag = tagOf(checkable, input.data.tag);
  if (checkmarkTag === null) {
    return { draft, error: ZOTERO_COPY.setup.tagProblem };
  }
  const outcome = await refuseAppError(
    () =>
      saveZoteroPassageSettings(
        user.id,
        { questId, listId },
        { name, checkmarkTag },
      ),
    (error) => ({ draft, error }),
  );
  if (typeof outcome !== "string") {
    if ("kind" in outcome) {
      return { draft, error: PASSAGES_COPY.nameTaken(outcome) };
    }
    return outcome;
  }
  if (outcome === "missing") {
    return { draft, error: ZOTERO_COPY.settings.unavailable };
  }
  if (outcome === "pending") {
    return { draft, error: ZOTERO_COPY.settings.pending };
  }
  if (outcome === "needs-write") {
    return { draft, error: ZOTERO_COPY.setup.needsWrite };
  }
  return { saved: PASSAGES_COPY.saved };
}

// Ends the user's Zotero connection and revokes its key.
async function disconnectZoteroAction(): Promise<{
  readonly ok: boolean;
  readonly message?: string;
}> {
  const user = await requireUser();
  return await refuseAppError(
    async (): Promise<{ readonly ok: true }> => {
      await disconnectZotero(user.id);
      return { ok: true };
    },
    (message) => ({ ok: false, message }),
  );
}

export {
  connectZoteroAction,
  createZoteroPassageAction,
  disconnectZoteroAction,
  saveZoteroPassageSettingsAction,
};
