// Every browser test, story and Playwright test ends with this check, at the
// width of the narrowest phone.

// The narrowest screen the site supports: WCAG 1.4.10 (Reflow) asks a page
// to fit 320 CSS px without scrolling sideways.
const NARROWEST_VIEWPORT = { width: 320, height: 640 };

// What a phone's user would have to scroll sideways to see, or never could:
// the page when it is wider than the screen, and each open dialog that is
// wider than itself, or, when it shows what hangs over its edge, than the
// screen. Names the elements that reach too far. Runs in the page, so it can
// use nothing from outside itself.
function sidewaysScrolls(): string[] {
  const Named = 3;
  const root = document.documentElement;
  function describe(element: Element): string {
    const right = Math.round(element.getBoundingClientRect().right);
    const classes = element.getAttribute("class") ?? "";
    return `<${element.localName} class="${classes}"> reaches ${right} px`;
  }
  // How far right box may reach.
  function edgeOf(box: Element): number {
    if (getComputedStyle(box).overflowX === "visible") {
      return root.clientWidth;
    }
    return box.getBoundingClientRect().left + box.clientLeft + box.clientWidth;
  }
  return [
    root,
    ...document.querySelectorAll(
      "dialog[open], [role=dialog], [role=alertdialog]",
    ),
  ].flatMap((box) => {
    const edge = edgeOf(box);
    const reach =
      box.getBoundingClientRect().left + box.clientLeft + box.scrollWidth;
    // Edges can fall between pixels, and scrollWidth is a whole number.
    if (reach < edge + 1) {
      return [];
    }
    const widest = [...box.querySelectorAll("*")]
      .filter((element) => element.getBoundingClientRect().right > edge)
      .slice(0, Named)
      .map(describe);
    return [
      [
        `${location.pathname} ${box.localName} reaches ${Math.round(reach)} px, past ${Math.round(edge)} px`,
        ...widest,
      ].join("\n  "),
    ];
  });
}

export { NARROWEST_VIEWPORT, sidewaysScrolls };
