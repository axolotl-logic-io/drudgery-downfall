const NARROWEST_VIEWPORT = { width: 320, height: 640 };

// Runs in the page, so it can use nothing from outside itself.
function sidewaysScrolls(): string[] {
  const Named = 3;
  const root = document.documentElement;
  function describe(element: Element): string {
    const right = Math.round(element.getBoundingClientRect().right);
    const classes = element.getAttribute("class") ?? "";
    return `<${element.localName} class="${classes}"> reaches ${right} px`;
  }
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
