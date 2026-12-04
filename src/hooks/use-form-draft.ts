import { useCallback, useEffect, useRef, useState } from "react";

import { clearFileDrafts } from "./use-file-draft";

const PREFIX = "dayday.draft.";

/**
 * Keeps a form's in-progress values on this device so a dropped connection or reload loses nothing.
 * A draft is never a saved record: it is deleted only after the server confirms the save.
 * Never put passwords in a draft.
 */
export function useFormDraft<T extends object>(formKey: string, initial: T) {
  const storageKey = PREFIX + formKey;
  const [values, setValues] = useState<T>(initial);
  const [restored, setRestored] = useState(false);
  const initialRef = useRef(initial);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        setValues({ ...initialRef.current, ...JSON.parse(raw) });
        setRestored(true);
      }
    } catch {
      /* ignore corrupt drafts */
    }
  }, [storageKey]);

  const update = useCallback(
    (patch: Partial<T>) => {
      setValues((prev) => {
        const next = { ...prev, ...patch };
        try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* The current form stays editable if storage is unavailable. */ }
        return next;
      });
    },
    [storageKey],
  );

  const clear = useCallback(() => {
    localStorage.removeItem(storageKey);
    setValues(initialRef.current);
    setRestored(false);
  }, [storageKey]);

  const dirty = JSON.stringify(values) !== JSON.stringify(initialRef.current);
  return { values, update, clear, dirty, restored };
}

export function clearAllDrafts() {
  clearFileDrafts();
  if (typeof localStorage === "undefined") return;
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}
