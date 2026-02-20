import { useCallback, useEffect, useRef } from 'react';

/**
 * Warn the user before leaving the page when there are unsaved changes.
 * Uses the `beforeunload` browser event to intercept navigation.
 */
export function useUnsavedChangesWarning(hasUnsavedChanges: boolean) {
  const hasChangesRef = useRef(hasUnsavedChanges);
  hasChangesRef.current = hasUnsavedChanges;

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!hasChangesRef.current) return;
      e.preventDefault();
      // Modern browsers show a generic message regardless of returnValue
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);
}
