// Runs in the page, so it can use nothing from outside itself.
async function smallTargets(): Promise<string[]> {
  const MinimumPx = 24;

  function isInline(element: Element): boolean {
    const { display } = getComputedStyle(element);
    return display.startsWith("inline") || display === "contents";
  }

  function blockAncestor(element: Element): Element | null {
    let ancestor = element.parentElement;
    while (ancestor !== null && isInline(ancestor)) {
      ancestor = ancestor.parentElement;
    }
    return ancestor;
  }

  function isInSentence(control: Element): boolean {
    const block = blockAncestor(control);
    return (
      control.localName === "a" &&
      isInline(control) &&
      block?.matches("p, li, td") === true &&
      block.textContent.trim() !== control.textContent.trim()
    );
  }

  function isTarget(control: Element): boolean {
    return (
      control.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      }) &&
      !control.matches(":disabled") &&
      !(
        control.ariaHidden === "true" &&
        control.getAttribute("tabindex") === "-1"
      ) &&
      !isInSentence(control)
    );
  }

  async function sizeOf(control: Element): Promise<DOMRect> {
    if (!control.checkVisibility({ contentVisibilityAuto: true })) {
      control.scrollIntoView({ block: "center" });
      await new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(resolve);
        });
      });
    }
    return control.getBoundingClientRect();
  }

  const targets = [
    ...document.querySelectorAll(
      "a[href], button, input, select, textarea, summary",
    ),
  ].filter(isTarget);
  const small = await Array.fromAsync(targets, async (control) => {
    const { width, height } = await sizeOf(control);
    if (width >= MinimumPx && height >= MinimumPx) {
      return [];
    }
    const name =
      control.getAttribute("aria-label") ??
      control.getAttribute("title") ??
      control.textContent.trim();
    return [
      `${location.pathname} ${control.localName} "${name}" is ${width}×${height} px`,
    ];
  });
  return small.flat();
}

export { smallTargets };
