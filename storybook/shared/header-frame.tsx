import type { ComponentType, JSX } from "react";

function headerFrame(Story: ComponentType): JSX.Element {
  return (
    <header className="flex w-full min-w-0">
      <Story />
    </header>
  );
}

export { headerFrame };
