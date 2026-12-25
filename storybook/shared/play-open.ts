import type { StoryContext } from "@storybook/nextjs-vite";
import { screen } from "storybook/test";

type PlayContext = Pick<StoryContext, "canvas" | "userEvent">;

const ANY_NAME = /./u;

// A story's play function that presses its button, the one called name if it
// shows several, and waits for the dialog, menu or panel that opens.
function playOpen(
  opened: "alertdialog" | "complementary" | "dialog" | "menu",
  name: RegExp | string = ANY_NAME,
): (context: PlayContext) => Promise<void> {
  return async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name }));
    await screen.findByRole(opened);
  };
}

export type { PlayContext };
export { playOpen };
