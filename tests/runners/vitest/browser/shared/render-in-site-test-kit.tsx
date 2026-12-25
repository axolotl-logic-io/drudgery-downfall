import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { render } from "vitest-browser-react";
import { NotificationProvider } from "@/components/features/site/notification.tsx";

function renderInSite(ui: ReactNode): ReturnType<typeof render> {
  return render(ui, { wrapper: NotificationProvider });
}

async function errorPassedOn(
  ui: ReactNode,
  act: () => Promise<void>,
): Promise<unknown> {
  const passedOn = Promise.withResolvers<unknown>();
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container, { onUncaughtError: passedOn.resolve });
  root.render(<NotificationProvider>{ui}</NotificationProvider>);
  try {
    await act();
    return await passedOn.promise;
  } finally {
    root.unmount();
    container.remove();
  }
}

export { errorPassedOn, renderInSite };
