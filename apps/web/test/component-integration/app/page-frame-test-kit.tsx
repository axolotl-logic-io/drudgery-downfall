import type { JSX } from "react";

import { PageFrame } from "@/shared/presentation/page-frame.tsx";

function inPageFrame(content: JSX.Element): JSX.Element {
  return (
    <main className="flex flex-1 flex-col">
      <PageFrame>{content}</PageFrame>
    </main>
  );
}

export { inPageFrame };
