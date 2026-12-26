"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { draftOf } from "@/actions/shared/form-draft.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  nameReason,
  recordRefusedInput,
  requestedPlace,
} from "@/actions/shared/requested-action.ts";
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
import { recordAction } from "@/server/features/analytics/record-action.ts";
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

function nameTaken(
  t: Translate,
  { grimoireName, passageName }: PassageNameConflict,
): string {
  return t("passages.nameTaken", {
    grimoire: grimoireName,
    passage: passageName.trim(),
  });
}

async function connectZoteroAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  const t = await getTranslations();
  const draft = draftOf(form);
  return await refuseAppError(
    () =>
      recordAction(
        "zotero.connect",
        async (record): Promise<ZoteroFormState> => {
          record.at(requestedPlace(draft));
          const input = CONNECT_FORM.safeParse(draft);
          if (!input.success) {
            await recordRefusedInput(record, "invalid-input");
            return { error: t("grimoire.unavailable") };
          }
          const { grimoireId, section } = input.data;
          const user = await requireUser();
          record.by(user.id);
          if (!(await isGrimoireOwner(user.id, grimoireId))) {
            record.refused("missing");
            return { error: t("grimoire.unavailable") };
          }
          const started = await beginZoteroConnection(user.id, {
            siteName: t("site.name"),
            origin: linkOrigin(),
            grimoireId,
            section,
          });
          if (started.kind !== "authorize") {
            record.refused(started.kind);
            return {
              error:
                started.kind === "not-configured"
                  ? t("zotero.setup.notConfigured")
                  : t("zotero.setup.connectUnavailable"),
            };
          }
          record.saved();
          return redirect(started.url);
        },
      ),
    (error) => ({ error }),
    t("zotero.setup.connectUnsent"),
  );
}

async function createZoteroPassageAction(
  _previous: ZoteroFormState,
  form: FormData,
): Promise<ZoteroFormState> {
  const t = await getTranslations();
  const draft = draftOf(form);
  return await refuseAppError(
    () =>
      recordAction(
        "zotero.add-list",
        async (record): Promise<ZoteroFormState> => {
          record.at(requestedPlace(draft));
          const input = CREATE_FORM.safeParse(draft);
          if (!input.success) {
            await recordRefusedInput(record, "invalid-input");
            return { draft, error: t("grimoire.unavailable") };
          }
          const { grimoireId, collectionKey, checkable } = input.data;
          if (collectionKey === undefined) {
            await recordRefusedInput(record, "invalid-input");
            return { draft, error: t("zotero.setup.chooseCollection") };
          }
          const user = await requireUser();
          record.by(user.id);
          const outcome = await importZoteroCollection(user.id, grimoireId, {
            collectionKey,
            checkable,
          });
          if (outcome.kind === "added") {
            record.saved();
            record.at({ passageId: outcome.id });
            return redirect(grimoirePath(grimoireId, outcome.id));
          }
          if (outcome.kind !== "problem") {
            record.refused(outcome.kind);
            return {
              draft,
              error:
                outcome.kind === "missing"
                  ? t("grimoire.unavailable")
                  : nameTaken(t, outcome),
            };
          }
          const { problem } = outcome;
          record.refused(problem);
          if (problem === "access-ended") {
            return redirect(
              withOutcome(grimoirePath(grimoireId, "zotero"), problem),
            );
          }
          return {
            draft,
            error: t(`zotero.setup.importProblems.${problem}`, {
              max: MOST_ZOTERO_OBJECTS,
            }),
          };
        },
      ),
    (error) => ({ draft, error }),
    t("grimoireOverview.newPassage.failed"),
  );
}

async function saveZoteroPassageSettingsAction(
  form: FormData,
): Promise<PassageFormResult> {
  const t = await getTranslations();
  const draft = draftOf(form);
  return await refuseAppError(
    () =>
      recordAction(
        "zotero.change-list",
        async (record): Promise<PassageFormResult> => {
          record.at(requestedPlace(draft));
          const unavailable = t("zotero.settings.unavailable");
          const input = SETTINGS_FORM.safeParse(draft);
          if (!input.success) {
            await recordRefusedInput(record, "invalid-input");
            return { kind: "problem", draft, error: unavailable };
          }
          const { grimoireId, passageId, checkable, ...typed } = input.data;
          const name = PASSAGE_WORD.safeParse(typed.name);
          if (!name.success) {
            const problem = name.error.issues[0]?.message ?? "missing";
            await recordRefusedInput(record, nameReason(problem));
            return {
              kind: "name-problem",
              draft,
              nameProblem: t("passages.nameProblem", {
                problem,
                max: PASSAGE_WORD_MAX,
              }),
            };
          }
          const user = await requireUser();
          record.by(user.id);
          const outcome = await saveZoteroPassageSettings(
            user.id,
            { grimoireId, passageId },
            { name: name.data, checkable },
          );
          if (outcome === "saved") {
            return { kind: "saved" };
          }
          if (outcome === "missing") {
            record.refused("missing");
            return { kind: "problem", draft, error: unavailable };
          }
          record.refused("name-taken");
          return { kind: "problem", draft, error: nameTaken(t, outcome) };
        },
      ),
    (error) => ({ kind: "problem", draft, error }),
    t("passages.saveFailed"),
  );
}

async function disconnectZoteroAction(): Promise<
  ActionResult<DisconnectedZotero>
> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction(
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
      ),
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
