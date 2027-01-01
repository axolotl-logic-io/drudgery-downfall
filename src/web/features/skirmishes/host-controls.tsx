"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useId, useOptimistic } from "react";
import { changeSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import { skirmishStreamPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import type {
  NamedFighter,
  SkirmishView,
  SkirmishViewer,
} from "@/shared/features/skirmishes/skirmish-view.ts";
import { Button } from "@/web/base/button.tsx";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { EmptyText } from "@/web/base/form-message.tsx";
import { Switch } from "@/web/base/switch.tsx";
import { useAction } from "@/web/shared/use-action.ts";

function ControlRow({
  title,
  hint,
  id,
  children,
}: {
  readonly title: string;
  readonly hint: string;
  readonly id?: string;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <li className="flex items-center gap-3 border-b border-line-row pb-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold" id={id}>
          {title}
        </p>
        <p className="text-sm text-muted">{hint}</p>
      </div>
      {children}
    </li>
  );
}

function NewFightersSwitch({
  view: { isOpen },
  viewer: { skirmish },
  titleId,
}: HostProps & { readonly titleId: string }): JSX.Element {
  const t = useTranslations();
  const { start } = useAction(t("skirmish.changeFailed"));
  const [shown, show] = useOptimistic(isOpen);
  return (
    <Switch
      aria-labelledby={titleId}
      checked={shown}
      onChange={({ currentTarget: { checked } }): void => {
        start(() => changeSkirmishAction({ kind: checked ? "open" : "close", skirmish }), {
          show: () => {
            show(checked);
          },
        });
      }}
    />
  );
}

function RemoveFighters({ others }: { readonly others: readonly NamedFighter[] }): JSX.Element {
  const t = useTranslations();
  const { start, busy } = useAction(t("skirmish.changeFailed"));
  if (others.length === 0) {
    return <EmptyText>{t("skirmish.nobodyToRemove")}</EmptyText>;
  }
  return (
    <ul>
      {others.map(({ id, nickname }) => (
        <li className="flex items-center gap-3 border-b border-line-row py-2" key={id}>
          <p className="min-w-0 flex-1 font-semibold wrap-anywhere">{nickname}</p>
          <Button
            aria-label={t("skirmish.removeNamed", { fighter: nickname })}
            busy={busy}
            onClick={(): void => {
              start(() => changeSkirmishAction({ kind: "remove", fighter: id }), {
                notice: t("skirmish.removed", { fighter: nickname }),
              });
            }}
            tone="danger"
            variant="secondary"
          >
            {t("skirmish.remove")}
          </Button>
        </li>
      ))}
    </ul>
  );
}

interface HostProps {
  readonly view: SkirmishView;
  readonly viewer: SkirmishViewer;
}

function HostControls({ view, viewer }: HostProps): JSX.Element {
  const t = useTranslations();
  const titleId = useId();
  return (
    <>
      <ul className="flex flex-col gap-3">
        <ControlRow
          hint={t("skirmish.newFightersHint")}
          id={titleId}
          title={t("skirmish.newFighters")}
        >
          <NewFightersSwitch titleId={titleId} view={view} viewer={viewer} />
        </ControlRow>
        <ControlRow hint={t("skirmish.streamViewHint")} title={t("skirmish.streamView")}>
          <a
            href={skirmishStreamPath(view.code)}
            rel="noopener"
            target="_blank"
            {...buttonAppearance({ variant: "secondary", label: t("skirmish.openStreamNamed") })}
          >
            {t("skirmish.openStream")}
          </a>
        </ControlRow>
        <ControlRow hint={t("skirmish.removeSomeoneHint")} title={t("skirmish.removeSomeone")}>
          <FormDialog
            closeLabel={t("skirmish.closeChoosePerson")}
            description={t("skirmish.removeSomeoneHint")}
            title={t("skirmish.removeSomeone")}
            trigger={<Button variant="secondary">{t("skirmish.choosePerson")}</Button>}
          >
            <RemoveFighters others={view.fighters.filter(({ isHost }) => !isHost)} />
          </FormDialog>
        </ControlRow>
      </ul>
      <p className="pt-3 text-sm text-muted">{t("skirmish.hostHint")}</p>
    </>
  );
}

export { HostControls };
