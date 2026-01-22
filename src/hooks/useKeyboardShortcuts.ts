import { useEffect, useCallback } from "react";

interface ShortcutConfig {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  action: () => void;
  preventDefault?: boolean;
}

/**
 * Hook to handle keyboard shortcuts
 * @param shortcuts Array of shortcut configurations
 * @param enabled Whether the shortcuts are enabled
 */
export const useKeyboardShortcuts = (
  shortcuts: ShortcutConfig[],
  enabled: boolean = true
) => {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!enabled) return;

      for (const shortcut of shortcuts) {
        const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();
        const ctrlMatch = shortcut.ctrlKey ? (event.ctrlKey || event.metaKey) : true;
        const shiftMatch = shortcut.shiftKey ? event.shiftKey : !event.shiftKey || !shortcut.shiftKey;
        const altMatch = shortcut.altKey ? event.altKey : !event.altKey || !shortcut.altKey;

        // For Ctrl+Enter, we need exact match on modifiers
        if (shortcut.ctrlKey) {
          if (keyMatch && (event.ctrlKey || event.metaKey)) {
            if (shortcut.preventDefault !== false) {
              event.preventDefault();
            }
            shortcut.action();
            return;
          }
        } else if (keyMatch && ctrlMatch && shiftMatch && altMatch) {
          if (shortcut.preventDefault !== false) {
            event.preventDefault();
          }
          shortcut.action();
          return;
        }
      }
    },
    [shortcuts, enabled]
  );

  useEffect(() => {
    if (enabled) {
      document.addEventListener("keydown", handleKeyDown);
      return () => document.removeEventListener("keydown", handleKeyDown);
    }
  }, [handleKeyDown, enabled]);
};

/**
 * Hook for Ctrl+Enter form submission
 * @param onSubmit Function to call on Ctrl+Enter
 * @param enabled Whether the shortcut is enabled
 */
export const useCtrlEnterSubmit = (
  onSubmit: () => void,
  enabled: boolean = true
) => {
  useKeyboardShortcuts(
    [
      {
        key: "Enter",
        ctrlKey: true,
        action: onSubmit,
      },
    ],
    enabled
  );
};

/**
 * Hook for Escape to cancel/close
 * @param onEscape Function to call on Escape
 * @param enabled Whether the shortcut is enabled
 */
export const useEscapeKey = (
  onEscape: () => void,
  enabled: boolean = true
) => {
  useKeyboardShortcuts(
    [
      {
        key: "Escape",
        action: onEscape,
      },
    ],
    enabled
  );
};
