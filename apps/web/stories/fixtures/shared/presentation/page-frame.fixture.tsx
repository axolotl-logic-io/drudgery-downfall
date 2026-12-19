import type { JSX } from "react";
import { inPageFrame } from "../../app/page-frame.fixture.tsx";

const COPY = { navigation: "Navigation", heading: "Page" };
function pageFrameFixture(): JSX.Element {
  return <h1>{COPY.heading}</h1>;
}

function pageFrameWithNavigationFixture({
  content,
}: {
  readonly content: JSX.Element;
}): JSX.Element {
  return (
    <>
      <header>
        <a href="/library">{COPY.navigation}</a>
      </header>
      {inPageFrame(content)}
    </>
  );
}

export { COPY, pageFrameFixture, pageFrameWithNavigationFixture };
