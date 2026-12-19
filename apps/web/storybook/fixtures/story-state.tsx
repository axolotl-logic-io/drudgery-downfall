import { type ReactNode, useState } from "react";

// Holds one value for a story, so a controlled component can change it. The
// story passes a top-level `view` function, which draws the component from
// the value and the setter.
function StoryState<T>({
  initial,
  view,
}: {
  readonly initial: T;
  readonly view: (value: T, change: (next: T) => void) => ReactNode;
}): ReactNode {
  const [value, setValue] = useState<T>(initial);
  return view(value, setValue);
}

export { StoryState };
