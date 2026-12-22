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
import { grimoireOption } from "@/components/features/grimoires/grimoire-option.ts";
import type { EditorOptions } from "@/components/features/passages/editable-list-contract.ts";
import { TaskComposer } from "@/components/features/passages/task-composer.tsx";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import { Button } from "@/components/ui/button.tsx";
import { SelectField } from "@/components/ui/field.tsx";
import { FormDialog } from "@/components/ui/form-dialog.tsx";
import { Alert, Notice } from "@/components/ui/form-message.tsx";
import { Stack } from "@/components/ui/stack.tsx";
import { QUICK_ADD_COPY } from "@/copy/quick-add.ts";
import type {
  QuickAddGrimoire,
  QuickAddRequest,
} from "@/domain/passages/quick-add.ts";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/hooks/use-grimoire-action.ts";
import { usePassageDestination } from "@/hooks/use-passage-destination.ts";
import { GRIMOIRES_PATH } from "@/shared/constants/routes.ts";
import { checkQuickAddText } from "@/shared/rules/passages/quick-add.ts";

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

function validateQuickAdd(text: string): ReturnType<EditorOptions["validate"]> {
  const checked = checkQuickAddText(text);
  if ("problem" in checked) {
    return { problem: QUICK_ADD_COPY.problem(checked.problem) };
  }
  return checked;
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
    <Stack gap={1}>
      <label className="flex min-h-target cursor-pointer items-center gap-2">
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
      <p className="text-sm text-muted" id={hintId}>
        {QUICK_ADD_COPY.checkedOffHint}
      </p>
    </Stack>
  );
}

// The text to add and the list to add it to, in a quest Quick Add offers.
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
  const save = useCallback(
    ({ text }: TaskDraft, refuse: Refuse): Promise<boolean> => {
      let request: QuickAddRequest = { questId: chosenId, listId, text };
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
  return (
    <TaskComposer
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
        label: QUICK_ADD_COPY.textLabel,
        hint: QUICK_ADD_COPY.textHint,
      }}
      after={
        passageKind === "task" && (
          <QuickAddCheckedOff
            checked={checkedOff}
            onChange={changeCheckedOff}
          />
        )
      }
      repeat={{ save: QUICK_ADD_COPY.save, saving: QUICK_ADD_COPY.saving }}
      save={save}
      validate={validateQuickAdd}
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
  const isLoading = state === "loading";
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const openDialog = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      if (isLoading) {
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
        // The site panel (site-panel.tsx) is modal as a drawer over the page.
        // Closing the drawer gives focus back to its button, where closing
        // this dialog returns it. A docked panel stays open, and focus
        // returns to Quick Add, which a click doesn't focus in Safari.
        returnFocusRef.current = item;
        if (drawer?.matches(":modal") === true) {
          drawer.close();
          returnFocusRef.current = document.querySelector(
            `button[aria-controls="${CSS.escape(drawer.id)}"][data-opened]`,
          );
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
    [loadAction, isLoading, pathname],
  );
  const restoreFocus = useCallback(
    (): HTMLElement | true => returnFocusRef.current ?? true,
    [],
  );
  const closeDialog = useCallback((): void => {
    // Keep the dialog's content through its closing animation.
    if (typeof state === "object") {
      setState({ ...state, open: false });
    }
  }, [state]);
  const ready = typeof state === "object" && state.kind === "ready" && state;
  // Quick Add needs a grimoire with a passage to add to.
  let grimoires = 0;
  let passages = 0;
  if (ready) {
    grimoires = ready.quests.length;
    passages = ready.quests.reduce(
      (count, quest) => count + quest.passages.length,
      0,
    );
  }

  return (
    <>
      <Button
        busy={isLoading}
        className="w-full justify-start"
        onClick={openDialog}
        icon="plus"
      >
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
        {ready && grimoires === 0 && (
          <Notice>
            {QUICK_ADD_COPY.noGrimoires}{" "}
            <Link href={GRIMOIRES_PATH} onClick={closeDialog}>
              {QUICK_ADD_COPY.noGrimoiresLink}
            </Link>
          </Notice>
        )}
        {grimoires > 0 && passages === 0 && (
          <Notice>{QUICK_ADD_COPY.noPassages}</Notice>
        )}
        {ready && passages > 0 && (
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
