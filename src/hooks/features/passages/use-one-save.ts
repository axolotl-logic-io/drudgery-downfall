import { useState } from "react";

type Save = () => Promise<boolean>;

// Sends the save of a form that writes its own draft. sendOne resolves to
// whether it saved. The form sends nothing while saving is true, so a second
// press can't repeat the first.
function useOneSave(): {
  readonly saving: boolean;
  readonly sendOne: (save: Save) => Promise<boolean>;
} {
  const [saving, setSaving] = useState<boolean>(false);
  return {
    saving,
    sendOne: (save: Save): Promise<boolean> => {
      setSaving(true);
      return save().finally(() => {
        setSaving(false);
      });
    },
  };
}

export { useOneSave };
