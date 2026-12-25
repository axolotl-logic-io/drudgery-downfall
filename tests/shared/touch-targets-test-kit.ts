// The controls on the page smaller than WCAG 2.2's 2.5.8 (Target Size
// (Minimum)) asks, with their sizes. Left out are those that it exempts or
// that are not targets:
// - A link in a sentence, where the line of text sets its size: an inline
//   link whose nearest block ancestor is a paragraph, list item or table cell
//   with other text.
// - Disabled controls, such as a task list's read-only checkboxes.
// - Hidden inputs that mirror a picker's value for a form.
// Call it once the page is still. Runs in the page, so it can use nothing from
// outside itself.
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

  // Brings a control whose layout the browser has deferred into view first.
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
  // One at a time, so that no scroll moves a control before it is measured.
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
