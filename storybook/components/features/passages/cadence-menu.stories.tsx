import { createRef, type JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { playOpen } from "#storybook/shared/play-open.ts";
import { StoryState } from "#storybook/shared/story-state.tsx";
import { CadenceMenu } from "@/components/features/passages/cadence-menu.tsx";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";

// The menu that picks how often a task repeats, beside its own text field.
function cadenceMenu(
  cadence: Cadence | undefined,
  change: (next: Cadence | undefined) => void,
): JSX.Element {
  const inputRef = createRef<HTMLInputElement>();
  return (
    <div className="flex items-center gap-2">
      <input aria-label="Task" className="border p-1" ref={inputRef} />
      <CadenceMenu
        align="start"
        cadence={cadence}
        disabled={false}
        inputRef={inputRef}
        onChange={change}
        portal={true}
      />
    </div>
  );
}

// The menu that picks whether and how often a task repeats.
const meta = preview.meta({
  component: CadenceMenu,
  play: playOpen("menu"),
});

export const RepeatMenu = meta.story({
  render: () => (
    <StoryState<Cadence | undefined> initial={undefined} view={cadenceMenu} />
  ),
});
