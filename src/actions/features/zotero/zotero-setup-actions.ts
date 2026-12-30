"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { nameTaken, passageNameProblem } from "@/actions/features/passages/passage-name-problem.ts";
import { draftOf } from "@/actions/shared/form-draft.ts";
import { recordedAction } from "@/actions/shared/recorded-action.ts";
import {
  type InvalidInput,
  type UserAction,
  userFormAction,
} from "@/actions/shared/user-action.ts";
import { PASSAGE_ID, PASSAGE_WORD } from "@/domain/features/passages/passage.ts";
import { ZOTERO_KEY } from "@/domain/features/zotero/zotero.ts";
import type { DisconnectedZotero, ZoteroFormState } from "@/domain/features/zotero/zotero-setup.ts";
import type { ActionProblem, ActionResult } from "@/domain/shared/action-result.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { GRIMOIRE_ID, type GrimoireId, type UserId } from "@/domain/shared/ids.ts";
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
import { MOST_ZOTERO_OBJECTS } from "@/shared/constants/zotero.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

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
  collectionKey: ZOTERO_KEY,
  checkable: CHECKBOX,
});

const SETTINGS_FORM = z.object({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID,
  name: PASSAGE_WORD,
  checkable: CHECKBOX,
});

async function isGrimoireOwner(user: UserId, grimoireId: GrimoireId): Promise<boolean> {
  const grimoire = await getGrimoire(user, grimoireId);
  return grimoire !== undefined && grimoire.sharing.kind !== "joined";
}

const connectZotero: UserAction<FormData, ActionProblem> = userFormAction(
  {
    name: "zotero.connect",
    schema: CONNECT_FORM,
    failed: "zotero.setup.connectUnsent",
    invalid: "grimoire.unavailable",
  },
  async ({ t, user, record, refuse }, { grimoireId, section }) => {
    if (!(await isGrimoireOwner(user.id, grimoireId))) {
      return refuse("missing", t("grimoire.unavailable"));
    }
    const started = await beginZoteroConnection(user.id, {
      siteName: t("site.name"),
      origin: linkOrigin(),
      grimoireId,
      section,
    });
    if (started.kind === "authorize") {
      record.saved();
      return redirect(started.url);
    }
    return refuse(
      started.kind,
      started.kind === "not-configured"
        ? t("zotero.setup.notConfigured")
        : t("zotero.setup.connectUnavailable"),
    );
  },
);

async function connectZoteroAction(_previous: FormState, form: FormData): Promise<FormState> {
  return await connectZotero(form);
}

const createZoteroPassage: UserAction<FormData, ActionProblem> = userFormAction(
  {
    name: "zotero.add-list",
    schema: CREATE_FORM,
    failed: "grimoireOverview.newPassage.failed",
    invalid: (t: Translate, error: z.ZodError): InvalidInput => ({
      text:
        error.issues[0]?.path[0] === "collectionKey"
          ? t("zotero.setup.chooseCollection")
          : t("grimoire.unavailable"),
      reason: "invalid-input",
    }),
  },
  async ({ t, user, record, refuse }, { grimoireId, ...collection }) => {
    const outcome = await importZoteroCollection(user.id, grimoireId, collection);
    switch (outcome.kind) {
      case "saved":
        record.saved();
        record.at({ passageId: outcome.id });
        return redirect(grimoirePath(grimoireId, outcome.id));
      case "missing":
        return refuse("missing", t("grimoire.unavailable"));
      case "name-taken":
        return refuse("name-taken", nameTaken(t, outcome));
      default:
        break;
    }
    const { problem } = outcome;
    if (problem === "access-ended") {
      record.refused(problem);
      return redirect(withOutcome(grimoirePath(grimoireId, "zotero"), problem));
    }
    return refuse(
      problem,
      t(`zotero.setup.importProblems.${problem}`, { max: MOST_ZOTERO_OBJECTS }),
    );
  },
);

async function createZoteroPassageAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  return { ...(await createZoteroPassage(form)), draft: draftOf(form) };
}

const saveZoteroPassageSettingsAction: UserAction<FormData> = userFormAction(
  {
    name: "zotero.change-list",
    schema: SETTINGS_FORM,
    failed: "passages.saveFailed",
    invalid: (t: Translate, error: z.ZodError): InvalidInput =>
      error.issues[0]?.path[0] === "name"
        ? passageNameProblem(t, error)
        : { text: t("zotero.settings.unavailable"), reason: "invalid-input" },
  },
  async ({ t, user, refuse }, { grimoireId, passageId, ...settings }) => {
    const outcome = await saveZoteroPassageSettings(user.id, { grimoireId, passageId }, settings);
    switch (outcome.kind) {
      case "missing":
        return refuse("missing", t("zotero.settings.unavailable"));
      case "name-taken":
        return refuse("name-taken", nameTaken(t, outcome), "name");
      default:
        return { kind: "saved" };
    }
  },
);

async function disconnectZoteroAction(): Promise<ActionResult<DisconnectedZotero>> {
  const t = await getTranslations();
  return await recordedAction(
    "zotero.disconnect",
    async (record): Promise<ActionResult<DisconnectedZotero>> => {
      const user = await requireUser();
      record.by(user.id);
      const outcome = await disconnectZotero(user.id);
      if (outcome === "key-unreadable") {
        record.refused("key-unreadable");
        return { kind: "problem", text: t("zotero.setup.reconnectFirst") };
      }
      return { kind: "saved", revoked: outcome === "disconnected" };
    },
    t("zotero.setup.disconnectFailed"),
  );
}

export {
  connectZoteroAction,
  createZoteroPassageAction,
  disconnectZoteroAction,
  saveZoteroPassageSettingsAction,
};
