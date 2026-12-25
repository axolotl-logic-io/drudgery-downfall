"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { draftOf } from "@/actions/shared/form-draft.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { MOST_ZOTERO_OBJECTS } from "@/constants/features/zotero/zotero.ts";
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
import type { Translate } from "@/i18n/translate.ts";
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

interface ZoteroFormState {
  readonly draft?: Partial<Record<string, string>>;
  readonly error?: string;
}

interface DisconnectedZotero extends SavedAction {
  readonly revoked: boolean;
}

const CHECKBOX = z
  .literal("on")
  .optional()
  .transform((value) => value === "on");

const CONNECT_FORM = z.object({
  grimoireId: GRIMOIRE_ID,
  section: z.union([z.literal("zotero"), PASSAGE_ID]),
});

const CREATE_FORM = z.object({
  grimoireId: GRIMOIRE_ID,
  collectionKey: ZOTERO_KEY.optional(),
  checkable: CHECKBOX,
});

const SETTINGS_FORM = z.object({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID,
  name: z.string(),
  checkable: CHECKBOX,
});

async function isGrimoireOwner(
  user: UserId,
  grimoireId: GrimoireId,
): Promise<boolean> {
  const grimoire = await getGrimoire(user, grimoireId);
  return grimoire !== undefined && grimoire.sharing.kind !== "joined";
}

function refusal(
  t: Translate,
  outcome: { readonly error: string } | PassageNameConflict | "missing",
): string {
  if (outcome === "missing") {
    return t("zotero.settings.unavailable");
  }
  if ("kind" in outcome) {
    return t("passages.nameTaken", {
      grimoire: outcome.grimoireName,
      passage: outcome.passageName.trim(),
    });
  }
  return outcome.error;
}

async function connectZoteroAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  const t = await getTranslations();
  const input = CONNECT_FORM.safeParse(draftOf(form));
  if (!input.success) {
    return { error: t("grimoire.unavailable") };
  }
  const { grimoireId, section } = input.data;
  const started = await refuseAppError(
    async () => {
      const user = await requireUser();
      if (!(await isGrimoireOwner(user.id, grimoireId))) {
        return { error: t("grimoire.unavailable") };
      }
      return beginZoteroConnection(user.id, {
        siteName: t("site.name"),
        origin: linkOrigin(),
        grimoireId,
        section,
      });
    },
    (error) => ({ error }),
    t("zotero.setup.connectUnsent"),
  );
  if ("error" in started) {
    return started;
  }
  if (started.kind !== "authorize") {
    return {
      error:
        started.kind === "not-configured"
          ? t("zotero.setup.notConfigured")
          : t("zotero.setup.connectUnavailable"),
    };
  }
  return redirect(started.url);
}

async function createZoteroPassageAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  const t = await getTranslations();
  const draft = draftOf(form);
  const input = CREATE_FORM.safeParse(draft);
  if (!input.success) {
    return { draft, error: t("grimoire.unavailable") };
  }
  const { grimoireId, collectionKey, checkable } = input.data;
  if (collectionKey === undefined) {
    return { draft, error: t("zotero.setup.chooseCollection") };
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
    t("grimoireOverview.newPassage.failed"),
  );
  if ("error" in outcome || outcome.kind === "name-taken") {
    return { draft, error: refusal(t, outcome) };
  }
  if (outcome.kind === "missing") {
    return { draft, error: t("grimoire.unavailable") };
  }
  if (outcome.kind === "added") {
    return redirect(grimoirePath(grimoireId, outcome.id));
  }
  const { problem } = outcome;
  if (problem === "access-ended") {
    return redirect(withOutcome(grimoirePath(grimoireId, "zotero"), problem));
  }
  return {
    draft,
    error: t(`zotero.setup.importProblems.${problem}`, {
      max: MOST_ZOTERO_OBJECTS,
    }),
  };
}

async function saveZoteroPassageSettingsAction(
  form: FormData,
): Promise<PassageFormResult> {
  const t = await getTranslations();
  const draft = draftOf(form);
  const input = SETTINGS_FORM.safeParse(draft);
  if (!input.success) {
    return { kind: "problem", draft, error: refusal(t, "missing") };
  }
  const { grimoireId, passageId, checkable, ...typed } = input.data;
  const name = PASSAGE_WORD.safeParse(typed.name);
  if (!name.success) {
    const [issue] = name.error.issues;
    return {
      kind: "name-problem",
      draft,
      nameProblem: t("passages.nameProblem", {
        problem: issue?.message ?? "missing",
        max: PASSAGE_WORD_MAX,
      }),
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
    t("passages.saveFailed"),
  );
  if (outcome !== "saved") {
    return { kind: "problem", draft, error: refusal(t, outcome) };
  }
  return { kind: "saved" };
}

async function disconnectZoteroAction(): Promise<
  ActionResult<DisconnectedZotero>
> {
  const t = await getTranslations();
  return await refuseAppError(
    async (): Promise<ActionResult<DisconnectedZotero>> => {
      const user = await requireUser();
      const outcome = await disconnectZotero(user.id);
      if (outcome === "key-unreadable") {
        return { kind: "problem", text: t("zotero.setup.reconnectFirst") };
      }
      return { kind: "saved", revoked: outcome === "disconnected" };
    },
    (text) => ({ kind: "problem", text }),
    t("zotero.setup.disconnectFailed"),
  );
}

export {
  connectZoteroAction,
  createZoteroPassageAction,
  disconnectZoteroAction,
  saveZoteroPassageSettingsAction,
};
