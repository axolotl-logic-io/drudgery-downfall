"use client";

import { type JSX, useEffect } from "react";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import { removeZoteroPassageAction } from "@/actions/features/zotero/zotero-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { ConfirmDialog } from "@/components/base/confirm-dialog.tsx";
import { announceOn } from "@/components/features/passages/arrival-note.ts";
import type {
  Settings,
  ZoteroSettings,
} from "@/components/features/passages/passage-settings-contract.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const ZOTERO: typeof ZOTERO_COPY.settings = ZOTERO_COPY.settings;

function SettingsConfirmation({
  label,
  copy,
  onConfirm,
  busy,
}: {
  readonly label: string;
  readonly copy: {
    readonly title: string;
    readonly description: string;
    readonly confirm: string;
    readonly cancel: string;
  };
  readonly onConfirm: () => void;
  readonly busy: boolean;
}): JSX.Element {
  return (
    <ConfirmDialog
      trigger={
        <Button
          className="justify-self-start"
          variant="link"
          tone="danger"
          busy={busy}
        >
          {label}
        </Button>
      }
      title={copy.title}
      description={copy.description}
      confirmLabel={copy.confirm}
      cancelLabel={copy.cancel}
      tone="danger"
      onConfirm={onConfirm}
    />
  );
}

// Hears when a removal starts and stops.
interface Removing {
  readonly onBusy: (busy: boolean) => void;
}

function useRemoval(onBusy: Removing["onBusy"]): ReturnType<typeof useRequest> {
  const removal = useRequest(PASSAGES_COPY.saveFailed);
  const { busy } = removal;
  useEffect(() => {
    onBusy(busy);
    return (): void => {
      onBusy(false);
    };
  }, [busy, onBusy]);
  return removal;
}

function RemoveEssay({
  essay,
  onBusy,
}: Removing & { readonly essay: EssayAddress }): JSX.Element {
  const { busy, request } = useRemoval(onBusy);
  function remove(): void {
    // Once the essay is gone, Next opens the grimoire instead of an answer.
    reportAsyncEventFailure(
      request(() =>
        announceOn(grimoirePath(essay.grimoireId), PASSAGES_COPY.removed, () =>
          removeEssayAction(essay),
        ),
      ),
    );
  }
  return (
    <SettingsConfirmation
      label={ESSAY_COPY.removeEssay}
      copy={{
        title: ESSAY_COPY.removeTitle,
        description: ESSAY_COPY.removeConfirm,
        confirm: ESSAY_COPY.removeEssay,
        cancel: ESSAY_COPY.cancel,
      }}
      onConfirm={remove}
      busy={busy}
    />
  );
}

function RemoveZotero({
  grimoireId,
  zotero: { passage },
  onBusy,
}: Removing & ZoteroSettings): JSX.Element {
  const { busy, request } = useRemoval(onBusy);
  function remove(): void {
    reportAsyncEventFailure(
      request(() =>
        announceOn(grimoirePath(grimoireId), ZOTERO.removed, () =>
          removeZoteroPassageAction(grimoireId, passage.id),
        ),
      ),
    );
  }
  return (
    <SettingsConfirmation
      label={ZOTERO.remove}
      copy={ZOTERO.removeConfirm}
      onConfirm={remove}
      busy={busy}
    />
  );
}

// The settings that remove an essay or a Zotero List passage. A passage of
// tasks or tallies has none.
function PassageSettingsRemove({
  settings,
  onBusy,
}: Removing & {
  readonly settings: Settings;
}): JSX.Element | null {
  let removal: JSX.Element;
  if ("essay" in settings) {
    removal = <RemoveEssay essay={settings.essay} onBusy={onBusy} />;
  } else if ("zotero" in settings) {
    removal = <RemoveZotero {...settings} onBusy={onBusy} />;
  } else {
    return null;
  }
  return <div className="flex flex-wrap items-center gap-3">{removal}</div>;
}

export { PassageSettingsRemove };
