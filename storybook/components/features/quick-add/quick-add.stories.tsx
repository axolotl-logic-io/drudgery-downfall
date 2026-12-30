import { fn, screen, within } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { type PlayContext, playOpen } from "#storybook/shared/play-open.ts";
import { GRIMOIRES } from "#storybook/shared/quick-add.ts";
import { t } from "#tests/shared/site-text.ts";
import type { QuickAddGrimoires, SavedQuickAdd } from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { QuickAdd } from "@/web/features/quick-add/quick-add.tsx";

const TEXT = "Renew library card";
const FIELD_GUIDE = /^Botanical Field Guide/u;
const WORD_COUNTS = /^Word Counts/u;

const open = playOpen("dialog");

function saveQuickAdd(): Promise<ActionResult<SavedQuickAdd>> {
  return Promise.resolve({ kind: "saved" });
}

function refuseQuickAdd(): Promise<ActionResult<SavedQuickAdd>> {
  return Promise.resolve({
    kind: "problem",
    text: t("quickAdd.passageUnavailable"),
  });
}

function offer(
  grimoires: QuickAddGrimoires["grimoires"],
): Promise<ActionResult<QuickAddGrimoires>> {
  return Promise.resolve({ kind: "saved", grimoires });
}

async function press({ userEvent }: PlayContext, name: string): Promise<void> {
  const dialog = within(screen.getByRole("dialog"));
  await userEvent.click(await dialog.findByRole("button", { name }));
}

async function choose({ userEvent }: PlayContext, name: RegExp | string): Promise<void> {
  await userEvent.click(await screen.findByRole("radio", { name }));
}

async function toGrimoires(context: PlayContext): Promise<void> {
  await open(context);
  await context.userEvent.type(
    await screen.findByRole("textbox", { name: t("taskWords.task") }),
    TEXT,
  );
  await press(context, t("quickAdd.toGrimoire"));
}

async function toPassages(context: PlayContext): Promise<void> {
  await toGrimoires(context);
  await press(context, t("quickAdd.toPassage"));
}

const meta = preview.meta({
  title: "components/features/quick-add/quick-add",
  component: QuickAdd,
  args: {
    loadAction: fn(() => offer(GRIMOIRES)),
    saveAction: fn(saveQuickAdd),
  },
  play: open,
});

export const TaskStep = meta.story({});

export const GrimoireStep = meta.story({ play: toGrimoires });

export const PassageStep = meta.story({ play: toPassages });

export const RepeatingTask = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await open(context);
    await choose(context, t("cadence.weekly.label"));
  },
});

export const TallyPassage = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await toGrimoires(context);
    await choose(context, FIELD_GUIDE);
    await press(context, t("quickAdd.toPassage"));
    await choose(context, WORD_COUNTS);
  },
});

export const NewPassage = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await toPassages(context);
    await choose(context, t("quickAdd.newPassage"));
  },
});

export const FirstPassage = meta.story({
  args: {
    loadAction: fn(() => offer(GRIMOIRES.map((grimoire) => ({ ...grimoire, passages: [] })))),
  },
  play: toPassages,
});

export const Saved = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await toPassages(context);
    await press(context, t("quickAdd.save"));
    await screen.findByText(t("quickAdd.savedToPassage", { passage: "Tasks", grimoire: "Life" }));
  },
});

export const Refused = meta.story({
  args: { saveAction: fn(refuseQuickAdd) },
  play: async (context: PlayContext): Promise<void> => {
    await toPassages(context);
    await press(context, t("quickAdd.save"));
    await screen.findByRole("alert");
  },
});

export const NoGrimoires = meta.story({
  args: {
    loadAction: fn(() => offer([])),
  },
});
