import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { render } from "vitest-browser-react";
import { NotificationProvider } from "@/components/features/site/notification.tsx";

// Renders a component under the provider that shows the site's notifications,
// as the root layout does.
function renderInSite(ui: ReactNode): ReturnType<typeof render> {
  return render(ui, { wrapper: NotificationProvider });
}

// Runs act on a component whose action answers with a redirect. Answers the
// error that goes on past the component, which is how Next gets the redirect.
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
