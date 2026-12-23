import type { StoryContext } from "@storybook/nextjs-vite";
import type { ComponentType, JSX } from "react";
import { expect, screen } from "storybook/test";
import { FieldHint } from "@/components/base/field-hint.tsx";
import {
  CheckmarksTitle,
  ConnectedStep,
  SetupStep,
} from "@/components/features/zotero/zotero-setup-steps.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import preview from "../../../../.storybook/preview.tsx";

const COPY: typeof ZOTERO_COPY.setup = ZOTERO_COPY.setup;
const HINT: JSX.Element = <FieldHint>{COPY.collectionHint}</FieldHint>;
const CHECKMARKS_TITLE: JSX.Element = <CheckmarksTitle />;
const USERNAME = "maren.ashford";

function listFrame(Story: ComponentType): JSX.Element {
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      <Story />
    </ol>
  );
}

// The numbered steps of Zotero setup.
const meta = preview.meta({
  component: SetupStep,
  tags: ["autodocs"],
  args: { numeral: "ii", state: "now", title: COPY.steps.collection },
  decorators: [listFrame],
});

export const Now = meta.story({ args: { children: HINT } });

export const Later = meta.story({
  args: { numeral: "iii", state: "later", title: CHECKMARKS_TITLE },
});

export const Connected = meta.story({
  render: () => <ConnectedStep username={USERNAME} />,
});

export const ConfirmDisconnect = meta.story({
  render: () => <ConnectedStep username={USERNAME} />,
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: COPY.steps.changeName }),
    );
    await expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      COPY.disconnectConfirm.description,
    );
  },
});

export const AllSteps = meta.story({
  render: () => (
    <>
      <ConnectedStep username={USERNAME} />
      <SetupStep numeral="ii" state="now" title={COPY.steps.collection}>
        {HINT}
      </SetupStep>
      <SetupStep numeral="iii" state="later" title={CHECKMARKS_TITLE} />
    </>
  ),
});
