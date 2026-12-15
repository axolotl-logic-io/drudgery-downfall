"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type ChangeEvent,
  type JSX,
  type MouseEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { closePanelAround } from "@/components/close-panel-around.ts";
import { FormDialog } from "@/components/form-dialog.tsx";
import { editorFor } from "@/components/passage-changes.ts";
import {
  grimoireOption,
  usePassageDestination,
} from "@/components/passage-destination.ts";
import { SpellComposer } from "@/components/spell-composer.tsx";
import type { Refuse, SpellDraft } from "@/components/spell-draft.ts";
import { Button } from "@/components/ui/button.tsx";
import type { EditorOptions } from "@/components/ui/editable-list-contract.ts";
import { SelectField } from "@/components/ui/field.tsx";
import { Alert, Notice } from "@/components/ui/form-message.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/components/use-grimoire-action.ts";
import {
  checkQuickAddText,
  type QuickAddGrimoire,
  type QuickAddRequest,
} from "@/passages/quick-add.ts";
import { LIBRARY_PATH } from "@/routes.ts";
import { QUICK_ADD_COPY } from "@/ui/copy/quick-add.ts";

type SaveQuickAdd = (
  request: QuickAddRequest,
) => Promise<
  | { readonly kind: "saved" }
  | { readonly kind: "problem"; readonly text: string }
>;

const GRIMOIRE_PATH = /^\/grimoires\/(?<grimoireId>[^/]+)$/u;

// The quest Quick Add adds to: the quest whose page is open, if it is
// one of the offered quests, or else the newest.
function chosenGrimoire(
  quests: readonly QuickAddGrimoire[],
  pathname: string,
): string {
  const { grimoireId } = GRIMOIRE_PATH.exec(pathname)?.groups ?? {};
  if (
    quests.some((quest) => quest.id === grimoireId) &&
    grimoireId !== undefined
  ) {
    return grimoireId;
  }
  return quests[0]?.id ?? "";
}

// Whether a task is added checked off, as done already, which only a task
// list offers.
function QuickAddCheckedOff({
  checked,
  onChange,
}: {
  readonly checked: boolean;
  readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}): JSX.Element {
  const hintId = useId();
  return (
    <div className="flex flex-col gap-1">
      <label className="flex min-h-(--target-size) cursor-pointer items-center gap-2">
        <input
          aria-describedby={hintId}
          checked={checked}
          className="m-0 size-6 shrink-0 cursor-pointer accent-accent"
          name="checkedOff"
          onChange={onChange}
          type="checkbox"
        />
        <span>{QUICK_ADD_COPY.checkedOffLabel}</span>
      </label>
      <p className="text-muted text-sm" id={hintId}>
        {QUICK_ADD_COPY.checkedOffHint}
      </p>
    </div>
  );
}

// Add's label and Adding…, with its busy mark, in one cell: the button
// shows the one that fits its aria-busy, and keeps one width as it saves so
// nothing in it or beside it moves.
function AddLabel(): JSX.Element {
  return (
    <span className="grid justify-items-center">
      <span className="col-start-1 row-start-1 group-aria-busy/quick-add:invisible">
        {QUICK_ADD_COPY.save}
      </span>
      <span className="invisible col-start-1 row-start-1 inline-flex items-center gap-2 before:size-4 before:shrink-0 before:rounded-full before:border-2 before:border-current before:border-t-transparent group-aria-busy/quick-add:visible">
        {QUICK_ADD_COPY.saving}
      </span>
    </span>
  );
}

// The text to add and the list to add it to, in a quest Quick Add offers.
// Into a Dates list, Add moves on to the Date step, which asks for its day.
// Into a task list, the task can be added checked off.
// Saving shows where the text went beside the button and clears the text
// at once; a refusal brings the text back, unless a new one has been
// started, and says why.
function QuickAddForm({
  quests,
  questId,
  saveAction,
}: {
  readonly quests: readonly QuickAddGrimoire[];
  readonly questId: string;
  readonly saveAction: SaveQuickAdd;
}): JSX.Element {
  const {
    questId: chosenId,
    quest: chosen,
    scroll: chosenPassage,
    chooseGrimoire,
    passageField,
  } = usePassageDestination<
    QuickAddGrimoire["passages"][number],
    QuickAddGrimoire
  >(quests, questId);
  const { value: listId } = passageField;
  const today = chosen?.today;
  const passageKind = chosenPassage?.type;
  // Kept as the list changes, like the quest and list, and sent only into
  // a task list.
  const [checkedOff, setCheckedOff] = useState<boolean>(false);
  const addsCheckedOff = checkedOff && chosenPassage?.type === "task";
  const { run } = useGrimoireAction(saveAction, QUICK_ADD_COPY.failed);
  const report = useGrimoireActionNotification();
  useEffect(
    () => (): void => {
      report({});
    },
    [report],
  );
  const changeCheckedOff = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setCheckedOff(event.target.checked);
    },
    [],
  );
  const validate = useCallback(
    (text: string): ReturnType<EditorOptions["validate"]> => {
      const checked = checkQuickAddText(text);
      if ("problem" in checked) {
        return { problem: QUICK_ADD_COPY.problem(checked.problem) };
      }
      if (
        passageKind === "date" &&
        "problem" in editorFor("date").validate(text)
      ) {
        return { problem: QUICK_ADD_COPY.tooLongForPassage };
      }
      return { text };
    },
    [passageKind],
  );
  const save = useCallback(
    ({ text, day }: SpellDraft, refuse: Refuse): Promise<boolean> => {
      let request: QuickAddRequest = { questId: chosenId, listId, text };
      if (day !== undefined) {
        request = { ...request, day };
      }
      let savedTo = QUICK_ADD_COPY.savedToPassage;
      if (addsCheckedOff) {
        request = { ...request, checkedOff: true };
        savedTo = QUICK_ADD_COPY.savedCheckedOff;
      }
      report({});
      return run(request, {
        savedStatus: savedTo(chosen?.name ?? "", chosenPassage?.name ?? ""),
        formProblem: refuse,
        report,
      });
    },
    [addsCheckedOff, chosen, chosenId, chosenPassage, listId, report, run],
  );
  let date:
    | { today: QuickAddGrimoire["today"]; destination: string }
    | undefined;
  if (passageKind === "date" && today !== undefined) {
    date = { today, destination: listId };
  }
  return (
    <SpellComposer
      before={
        <>
          <SelectField
            label={QUICK_ADD_COPY.grimoireLabel}
            name="questId"
            onValueChange={chooseGrimoire}
            value={chosenId}
            options={quests.map((each) => grimoireOption(each))}
          />
          <SelectField
            label={QUICK_ADD_COPY.passageLabel}
            name="listId"
            {...passageField}
          />
        </>
      }
      field={{
        label: QUICK_ADD_COPY.textLabel(passageKind),
        hint: QUICK_ADD_COPY.textHint,
      }}
      multiline={true}
      after={
        passageKind === "task" && (
          <QuickAddCheckedOff
            checked={checkedOff}
            onChange={changeCheckedOff}
          />
        )
      }
      date={date}
      repeat={<AddLabel />}
      save={save}
      validate={validate}
    />
  );
}

type QuickAddReply =
  | {
      readonly kind: "ready";
      readonly quests: readonly QuickAddGrimoire[];
      readonly questId: string;
    }
  | { readonly kind: "failed"; readonly message: string };

// The site panel's Quick Add item and its dialog. Choosing the item loads the
// user's Active quests while the item shows it is busy, then closes the
// panel's drawer and opens a modal dialog, whole, with a choice of those
// quests and the text to add. Saving clears the text and keeps the quest
// chosen, ready for the next one. Closing the dialog returns focus to the
// panel's button, or to Quick Add in a docked panel. Saving makes no model
// request.
function QuickAdd({
  loadAction,
  saveAction,
}: {
  readonly loadAction: () => Promise<readonly QuickAddGrimoire[]>;
  readonly saveAction: SaveQuickAdd;
}): JSX.Element {
  const pathname = usePathname();
  const [state, setState] = useState<
    "closed" | "loading" | (QuickAddReply & { readonly open: boolean })
  >("closed");
  const loading = state === "loading";
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const openDialog = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      if (loading) {
        return;
      }
      const item = event.currentTarget;
      const drawer = item.closest("dialog");
      function show(result: QuickAddReply): void {
        // Closing the drawer while the quests load leaves Quick Add shut.
        if (drawer !== null && !drawer.open) {
          setState("closed");
          return;
        }
        // Closing the site panel's drawer gives focus back to its button,
        // where closing this dialog returns it. A docked panel stays open,
        // and focus returns to Quick Add, which a click doesn't focus in
        // Safari.
        returnFocusRef.current = item;
        if (closePanelAround(item)) {
          const { activeElement } = document;
          if (activeElement instanceof HTMLElement) {
            returnFocusRef.current = activeElement;
          }
        }
        setState({ ...result, open: true });
      }
      setState("loading");
      loadAction()
        .then((quests) => {
          show({
            kind: "ready",
            quests,
            questId: chosenGrimoire(quests, pathname),
          });
        })
        .catch(() => {
          show({
            kind: "failed",
            message: QUICK_ADD_COPY.failed,
          });
        });
    },
    [loadAction, loading, pathname],
  );
  const restoreFocus = useCallback((event: Event): void => {
    event.preventDefault();
    returnFocusRef.current?.focus();
  }, []);
  const closeDialog = useCallback((): void => {
    // Keep the dialog's content through its closing animation.
    if (typeof state === "object") {
      setState({ ...state, open: false });
    }
  }, [state]);
  const ready = typeof state === "object" && state.kind === "ready" && state;

  return (
    <>
      <Button
        aria-busy={loading}
        className="w-full justify-start"
        onClick={openDialog}
      >
        <Icon name="plus" />
        {QUICK_ADD_COPY.panelItem}
      </Button>
      <FormDialog
        title={QUICK_ADD_COPY.heading}
        closeLabel={QUICK_ADD_COPY.close}
        description={QUICK_ADD_COPY.intro}
        trigger={null}
        open={typeof state === "object" && state.open}
        onOpenChange={closeDialog}
        onCloseAutoFocus={restoreFocus}
      >
        {ready && ready.quests.length === 0 && (
          <Notice>
            {QUICK_ADD_COPY.noGrimoires}{" "}
            <Link href={LIBRARY_PATH} onClick={closeDialog}>
              {QUICK_ADD_COPY.noGrimoiresLink}
            </Link>
          </Notice>
        )}
        {ready && ready.quests.length > 0 && (
          <QuickAddForm
            questId={ready.questId}
            quests={ready.quests}
            saveAction={saveAction}
          />
        )}
        {typeof state === "object" && state.kind === "failed" && (
          <Alert>{state.message}</Alert>
        )}
      </FormDialog>
    </>
  );
}

export { QuickAdd };
