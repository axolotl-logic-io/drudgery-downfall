"use client";

import { type JSX, useCallback } from "react";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import {
  discardZoteroChangesAction,
  removeZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { ConfirmDialog } from "@/components/base/confirm-dialog.tsx";
import type {
  Settings,
  ZoteroSettings,
} from "@/components/features/passages/passage-settings-contract.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

const ZOTERO: typeof ZOTERO_COPY.settings = ZOTERO_COPY.settings;

function SettingsConfirmation({
  label,
  copy,
  confirm,
  busy,
  tone,
}: {
  readonly label: string;
  readonly copy: {
    readonly title: string;
    readonly description: string;
    readonly confirm: string;
    readonly cancel: string;
  };
  readonly confirm: () => void;
  readonly busy: boolean;
  readonly tone?: "danger";
}): JSX.Element {
  return (
    <ConfirmDialog
      trigger={
        <Button className="justify-self-start" variant="link" disabled={busy}>
          {label}
        </Button>
      }
      title={copy.title}
      description={copy.description}
      confirmLabel={copy.confirm}
      cancelLabel={copy.cancel}
      tone={tone}
      onConfirm={confirm}
    />
  );
}

function RemoveEssay({ essay }: { readonly essay: EssayAddress }): JSX.Element {
  const { busy, request } = useRequest(PASSAGES_COPY.saveFailed);
  const remove = useCallback((): void => {
    // Once the essay is gone, Next opens the quest instead of an answer.
    reportAsyncEventFailure(
      request(async () => ({
        ok: false,
        message: await removeEssayAction(essay),
      })),
    );
  }, [essay, request]);
  return (
    <SettingsConfirmation
      label={ESSAY_COPY.removeEssay}
      copy={{
        title: ESSAY_COPY.removeEssay,
        description: ESSAY_COPY.removeConfirm,
        confirm: ESSAY_COPY.removeEssay,
        cancel: ESSAY_COPY.cancel,
      }}
      confirm={remove}
      busy={busy}
      tone="danger"
    />
  );
}

function RemoveZotero({
  questId,
  zotero: { list, pending },
}: ZoteroSettings): JSX.Element {
  const { busy, request } = useRequest(PASSAGES_COPY.saveFailed);
  const notify = useNotification();
  const discard = useCallback((): void => {
    reportAsyncEventFailure(
      request(async () => {
        const result = await discardZoteroChangesAction(questId, list.id);
        if (result.ok) {
          notify(result.message);
        }
        return result;
      }),
    );
  }, [list.id, notify, questId, request]);
  const remove = useCallback((): void => {
    reportAsyncEventFailure(
      request(() => removeZoteroPassageAction(questId, list.id)),
    );
  }, [list.id, questId, request]);
  return (
    <>
      {pending > 0 && (
        <SettingsConfirmation
          label={ZOTERO.discard}
          copy={ZOTERO.discardConfirm}
          confirm={discard}
          busy={busy}
        />
      )}
      <SettingsConfirmation
        label={ZOTERO.remove}
        copy={ZOTERO.removeConfirm}
        confirm={remove}
        busy={busy}
        tone="danger"
      />
    </>
  );
}

// The settings that remove an essay or a Zotero List passage. A list has
// none.
function PassageSettingsRemove({
  settings,
}: {
  readonly settings: Settings;
}): JSX.Element | null {
  let removal: JSX.Element;
  if ("essay" in settings) {
    removal = <RemoveEssay essay={settings.essay} />;
  } else if ("zotero" in settings) {
    removal = <RemoveZotero {...settings} />;
  } else {
    return null;
  }
  return <div className="flex flex-wrap items-center gap-3">{removal}</div>;
}

export { PassageSettingsRemove };
