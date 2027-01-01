import { expect, screen, userEvent, waitFor, within } from "storybook/test";

type Step = () => Promise<void>;
type Target = readonly [role: string, name: string];

/** A name that several controls share needs the part of the page that has the right one. */
async function find([role, name]: Target, part?: Target): Promise<HTMLElement> {
  const scope = part === undefined ? screen : within(await find(part));
  return scope.findByRole(role, { name });
}

function click(role: string, name: string, part?: Target): Step {
  return async (): Promise<void> => {
    await userEvent.click(await find([role, name], part));
  };
}

function write(name: string, text: string): Step {
  return async (): Promise<void> => {
    await userEvent.type(await find(["textbox", name]), text);
  };
}

function opens(role: "alertdialog" | "dialog", title: string, steps: readonly Step[]): Step {
  return async (): Promise<void> => {
    for (const step of steps) {
      // Each step needs what the one before it opened.
      await step();
    }
    const dialog = await find([role, title]);
    await waitFor(() => expect(dialog).toBeVisible());
  };
}

/** Takes the steps that a person would, and then checks that the dialog shows. */
function opensDialog(title: string, ...steps: readonly Step[]): Step {
  return opens("dialog", title, steps);
}

/** The same for a dialog that asks someone to confirm something. */
function opensConfirmation(title: string, ...steps: readonly Step[]): Step {
  return opens("alertdialog", title, steps);
}

export { click, opensConfirmation, opensDialog, write };
