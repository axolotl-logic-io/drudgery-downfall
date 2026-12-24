import { createRef, type JSX } from "react";
import { CadenceMenu } from "@/components/features/passages/cadence-menu.tsx";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import preview from "../../../../.storybook/preview.tsx";
import { playOpen } from "../../../shared/play-open.ts";
import { StoryState } from "../../../shared/story-state.tsx";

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
        cadence={cadence}
        disabled={false}
        inputRef={inputRef}
        onChange={change}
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
