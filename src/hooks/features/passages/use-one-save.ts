import { useState } from "react";

type Save = () => Promise<boolean>;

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
