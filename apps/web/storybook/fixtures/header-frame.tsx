import type { ComponentType, JSX } from "react";

// A header's frame, so the band takes the header's full width.
function headerFrame(Story: ComponentType): JSX.Element {
  return (
    <header className="flex w-full min-w-0">
      <Story />
    </header>
  );
}

export { headerFrame };
