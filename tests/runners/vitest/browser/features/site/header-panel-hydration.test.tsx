import { Activity, type ComponentType, type JSX, lazy, Suspense } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useIsHydrated } from "@/web/base/use-hydrated.ts";
import {
  HeaderPanelControl,
  HeaderPanelProvider,
} from "@/web/features/site/header-panel-control.tsx";

// Time for React to hydrate what has loaded. Nothing on the page shows that it has.
const SETTLE_MS = 100;

function Header(): JSX.Element {
  return (
    <header>
      <HeaderPanelControl className="" />
    </header>
  );
}

function PageContent(): JSX.Element {
  const isHydrated = useIsHydrated();
  return <main>{isHydrated ? "Ready" : "Waiting"}</main>;
}

/** The site as Next builds it, with the page in an Activity. */
function site(SiteHeader: ComponentType, Content: ComponentType): JSX.Element {
  return (
    <HeaderPanelProvider>
      <Suspense>
        <SiteHeader />
      </Suspense>
      <Activity>
        <Content />
      </Activity>
    </HeaderPanelProvider>
  );
}

function loadLater(component: ComponentType): {
  readonly Component: ComponentType;
  readonly load: () => void;
} {
  const script = Promise.withResolvers<{ readonly default: ComponentType }>();
  return {
    Component: lazy(() => script.promise),
    load: () => script.resolve({ default: component }),
  };
}

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, SETTLE_MS);
  });
}

describe("the header's place for a panel", () => {
  test("keeps the HTML of a page whose script loads after the header's", async () => {
    const header = loadLater(Header);
    const content = loadLater(PageContent);
    const container = document.createElement("div");
    container.append(
      document.createRange().createContextualFragment(renderToString(site(Header, PageContent))),
    );
    document.body.append(container);
    const main = page.getByRole("main");
    const sent = main.element();

    const root = hydrateRoot(container, site(header.Component, content.Component));
    try {
      await settle();
      header.load();
      await settle();
      content.load();

      await expect.element(main).toHaveTextContent("Ready");
      expect(main.element()).toBe(sent);
    } finally {
      root.unmount();
      container.remove();
    }
  });
});
