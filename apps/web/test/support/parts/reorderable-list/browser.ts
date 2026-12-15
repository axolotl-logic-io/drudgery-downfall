function dropLineBelow(list: Element): Element | null {
  // The decorative drop line is hidden from the accessibility tree.
  return list.querySelector("[data-placement=after]");
}

export { dropLineBelow };
