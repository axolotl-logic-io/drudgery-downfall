function slideFromNow(dialog: HTMLDialogElement | null): void {
  if (dialog === null || dialog.hasAttribute("data-slides")) {
    return;
  }
  dialog.setAttribute("data-slides", "");
  getComputedStyle(dialog).getPropertyValue("translate");
}

export { slideFromNow };
