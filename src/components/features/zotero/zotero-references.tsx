"use client";

import { useTranslations } from "next-intl";
import {
  type JSX,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { changeZoteroReferenceAction } from "@/actions/features/zotero/zotero-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { FormStatus } from "@/components/base/form-message.tsx";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
import {
  PassageEmpty,
  PassageSection,
} from "@/components/features/passages/passage-heading.tsx";
import { REFERENCE_LIST } from "@/components/features/zotero/reference-classes.ts";
import { ReferenceRow } from "@/components/features/zotero/reference-row.tsx";
import {
  referencesInView,
  splitReferences,
} from "@/components/features/zotero/reference-view.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ReferenceChange } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

function FilterStatus({
  hidden,
  of,
  onClear,
}: {
  readonly hidden: number;
  readonly of: number;
  readonly onClear: () => void;
}): JSX.Element {
  const t = useTranslations();
  const text: string | undefined =
    hidden > 0 ? t("zotero.filters.hidden", { hidden, total: of }) : undefined;
  return (
    <FormStatus
      icon="search"
      actions={
        hidden > 0 && (
          <Button variant="secondary" onClick={onClear}>
            {t("zotero.filters.clear")}
          </Button>
        )
      }
    >
      {text}
    </FormStatus>
  );
}

function ZoteroReferences({
  grimoireId,
  passageId,
  label,
  references,
  showChange,
  checkable,
  search,
  hideChecked,
  onClearFilter,
}: {
  readonly grimoireId: GrimoireId;
  readonly passageId: PassageId;
  readonly label: string;
  readonly references: readonly ZoteroReference[];
  readonly showChange: (change: ReferenceChange) => void;
  readonly checkable: boolean;
  readonly search: string;
  readonly hideChecked: boolean;
  readonly onClearFilter: () => void;
}): JSX.Element {
  const t = useTranslations();
  const { request } = useRequest(t("zotero.list.changeFailed"));
  const [requestedFocus, setRequestedFocus] = useState<
    | {
        readonly change: Extract<ReferenceChange, { kind: "bury" }>;
        readonly targetId: string;
      }
    | undefined
  >(undefined);
  const targetRef = useRef<HTMLButtonElement>(null);
  const movedFocusRef = useRef<typeof requestedFocus>(undefined);
  const { searched, inView } = referencesInView(
    references,
    search,
    hideChecked,
  );
  const { open, buried } = splitReferences(inView);
  const save = useCallback(
    (change: ReferenceChange): Promise<boolean> =>
      request(
        () => changeZoteroReferenceAction(grimoireId, passageId, change),
        () => {
          showChange(change);
        },
      ),
    [passageId, grimoireId, request, showChange],
  );
  function edit(change: ReferenceChange): void {
    if (change.kind === "bury") {
      let targetId = change.id;
      if (change.buried) {
        const index = open.findIndex(({ id }) => id === change.id);
        targetId = (open[index + 1] ?? open[index - 1])?.id ?? change.id;
      }
      setRequestedFocus({ change, targetId });
    }
    reportAsyncEventFailure(save(change));
  }
  const move = useCallback(
    (id: string, before: string | undefined): Promise<boolean> =>
      save({ kind: "move", id, before }),
    [save],
  );
  let noMatch: ReactNode;
  if (searched.length === 0 && search.trim() !== "") {
    noMatch = (
      <PassageEmpty>
        {t("zotero.list.noMatch", { text: search.trim() })}
      </PassageEmpty>
    );
  }
  const onMove: typeof move | undefined =
    search.trim() !== "" || hideChecked ? undefined : move;
  const readyFocus: typeof requestedFocus =
    requestedFocus !== undefined &&
    references.some(
      (reference) =>
        reference.id === requestedFocus.change.id &&
        reference.buried === requestedFocus.change.buried,
    )
      ? requestedFocus
      : undefined;
  useEffect(() => {
    if (readyFocus !== undefined && readyFocus !== movedFocusRef.current) {
      movedFocusRef.current = readyFocus;
      targetRef.current?.focus({ preventScroll: readyFocus.change.buried });
    }
  }, [readyFocus]);
  function row(reference: ZoteroReference): JSX.Element {
    const actionsRef: Ref<HTMLButtonElement> =
      readyFocus?.targetId === reference.id ? targetRef : null;
    return (
      <ReferenceRow
        key={reference.id}
        reference={reference}
        checkable={checkable}
        actionsRef={actionsRef}
        onSave={edit}
      />
    );
  }
  return (
    <>
      <FilterStatus
        hidden={searched.length - inView.length}
        of={searched.length}
        onClear={onClearFilter}
      />
      {open.length > 0 && (
        <ReorderableList
          label={label}
          className={REFERENCE_LIST}
          onMove={onMove}
        >
          {open.map(row)}
        </ReorderableList>
      )}
      <div role="status" className="empty:sr-only">
        {noMatch}
      </div>
      {inView.length === 0 && searched.length > 0 && (
        <PassageEmpty>{t("zotero.filters.noMatch")}</PassageEmpty>
      )}
      {buried.length > 0 && (
        <PassageSection title={t("zotero.list.buried")} count={buried.length}>
          <ReorderableList
            label={t("zotero.list.buried")}
            className={REFERENCE_LIST}
          >
            {buried.map(row)}
          </ReorderableList>
        </PassageSection>
      )}
    </>
  );
}

export { ZoteroReferences };
