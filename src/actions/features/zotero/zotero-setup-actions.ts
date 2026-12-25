"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { draftOf } from "@/actions/shared/form-draft.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import {
  PASSAGE_ID,
  PASSAGE_WORD,
  type PassageFormResult,
  type PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import { ZOTERO_KEY } from "@/domain/features/zotero/zotero.ts";
import type {
  ActionResult,
  SavedAction,
} from "@/domain/shared/action-result.ts";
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
  withOutcome,
} from "@/server/features/zotero/zotero-connection.ts";
import { saveZoteroPassageSettings } from "@/server/features/zotero/zotero-settings-writes.ts";
import { importZoteroCollection } from "@/server/features/zotero/zotero-sync.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

// What a Zotero form shows once it was sent: the values it was sent with,
// when they stay for another try, and what happened.
interface ZoteroFormState {
  readonly draft?: Partial<Record<string, string>>;
  readonly error?: string;
}

interface DisconnectedZotero extends SavedAction {
  // Whether Zotero confirmed that the key no longer works.
  readonly revoked: boolean;
}

const CHECKBOX = z
  .literal("on")
  .optional()
  .transform((value) => value === "on");

const CONNECT_FORM = z.object({
  grimoireId: GRIMOIRE_ID,
  // The section of the grimoire's page to come back to: setup or a passage.
  section: z.union([z.literal("zotero"), PASSAGE_ID]),
});

const CREATE_FORM = z.object({
  grimoireId: GRIMOIRE_ID,
  // Undefined while no collection is chosen.
  collectionKey: ZOTERO_KEY.optional(),
  checkable: CHECKBOX,
});

const SETTINGS_FORM = z.object({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID,
  name: z.string(),
  checkable: CHECKBOX,
});

// Whether the user owns the grimoire: only its owner connects Zotero from it.
async function isGrimoireOwner(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<boolean> {
  const grimoire = await getGrimoire(user, grimoireId);
  return grimoire !== undefined && grimoire.sharing.kind !== "joined";
}

// Why a passage wasn't added or saved: what an AppError says, the passage that
// has its name, or that it is gone.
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

// Sends the grimoire's owner to Zotero to approve access to their personal
// library. Zotero sends them back to the section they came from.
async function connectZoteroAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  const input = CONNECT_FORM.safeParse(draftOf(form));
  if (!input.success) {
    return { error: GRIMOIRE_COPY.unavailable };
  }
  const { grimoireId, section } = input.data;
  const started = await refuseAppError(
    async () => {
      const user = await requireUser();
      if (!(await isGrimoireOwner(user.id, grimoireId))) {
        return { error: GRIMOIRE_COPY.unavailable };
      }
      return beginZoteroConnection(user.id, {
        origin: linkOrigin(),
        grimoireId,
        section,
      });
    },
    (error) => ({ error }),
    ZOTERO_COPY.setup.connectFailed,
  );
  if ("error" in started) {
    return started;
  }
  if (started.kind !== "authorize") {
    return {
      error:
        started.kind === "not-configured"
          ? ZOTERO_COPY.setup.notConfigured
          : ZOTERO_COPY.setup.connectUnavailable,
    };
  }
  return redirect(started.url);
}

// Imports the chosen collection as a new passage at the end of the owner's
// grimoire, then opens it. A failed import keeps the choices for another try.
async function createZoteroPassageAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  const draft = draftOf(form);
  const input = CREATE_FORM.safeParse(draft);
  if (!input.success) {
    return { draft, error: GRIMOIRE_COPY.unavailable };
  }
  const { grimoireId, collectionKey, checkable } = input.data;
  if (collectionKey === undefined) {
    return { draft, error: ZOTERO_COPY.setup.chooseCollection };
  }
  const outcome = await refuseAppError(
    async () => {
      const user = await requireUser();
      return await importZoteroCollection(user.id, grimoireId, {
        collectionKey,
        checkable,
      });
    },
    (error) => ({ error }),
    GRIMOIRE_OVERVIEW_COPY.newPassage.failed,
  );
  if ("error" in outcome || outcome.kind === "name-taken") {
    return { draft, error: refusal(outcome) };
  }
  if (outcome.kind === "missing") {
    return { draft, error: GRIMOIRE_COPY.unavailable };
  }
  if (outcome.kind === "added") {
    return redirect(grimoirePath(grimoireId, outcome.id));
  }
  const { problem } = outcome;
  if (problem === "access-ended") {
    // Setup goes back to its first step, so the page says why, not this form.
    return redirect(withOutcome(grimoirePath(grimoireId, "zotero"), problem));
  }
  return { draft, error: ZOTERO_COPY.setup.importProblems[problem] };
}

// Saves the owner's passage name and whether the passage is checkable.
async function saveZoteroPassageSettingsAction(
  form: FormData,
): Promise<PassageFormResult> {
  const draft = draftOf(form);
  const input = SETTINGS_FORM.safeParse(draft);
  if (!input.success) {
    return { kind: "problem", draft, error: refusal("missing") };
  }
  const { grimoireId, passageId, checkable, ...typed } = input.data;
  const name = PASSAGE_WORD.safeParse(typed.name);
  if (!name.success) {
    const [issue] = name.error.issues;
    return {
      kind: "name-problem",
      draft,
      nameProblem: PASSAGES_COPY.nameProblem(issue?.message),
    };
  }
  const outcome = await refuseAppError(
    async () => {
      const user = await requireUser();
      return await saveZoteroPassageSettings(
        user.id,
        { grimoireId, passageId },
        { name: name.data, checkable },
      );
    },
    (error) => ({ error }),
    PASSAGES_COPY.saveFailed,
  );
  if (outcome !== "saved") {
    return { kind: "problem", draft, error: refusal(outcome) };
  }
  return { kind: "saved" };
}

// Ends the user's Zotero connection and revokes its key.
async function disconnectZoteroAction(): Promise<
  ActionResult<DisconnectedZotero>
> {
  return await refuseAppError(
    async (): Promise<ActionResult<DisconnectedZotero>> => {
      const user = await requireUser();
      const outcome = await disconnectZotero(user.id);
      if (outcome === "key-unreadable") {
        return { kind: "problem", text: ZOTERO_COPY.setup.reconnectFirst };
      }
      return { kind: "saved", revoked: outcome === "disconnected" };
    },
    (text) => ({ kind: "problem", text }),
    ZOTERO_COPY.setup.disconnectFailed,
  );
}

export {
  connectZoteroAction,
  createZoteroPassageAction,
  disconnectZoteroAction,
  saveZoteroPassageSettingsAction,
};
