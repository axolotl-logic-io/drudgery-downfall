import { type ReactNode, useState } from "react";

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
